/**
 * red-folder-webhook — PUBLIC (no JWT, on purpose): Stripe calls it, and
 * every request is authorized by its Stripe signature, checked against
 * STRIPE_RED_FOLDER_WEBHOOK_SECRET before anything is read. An unsigned or
 * wrongly signed request gets 400 and changes nothing.
 *
 * Delivers a paid Red Folder purchase (docs/BOARD_DECISIONS.md 3.5) when the
 * buyer never reaches /success: closed tab, lost network, or a delayed
 * payment method. It writes the same row and sends the same receipt as
 * verify-purchase, through the same code (_shared/fulfillRedFolder.ts), so a
 * buyer who also reaches /success still gets one row and one email.
 *
 * The Stripe endpoint is subscribed only to the events in event.ts. Events of
 * the old purchase flow are acknowledged and left to the legacy
 * stripe-webhook. Answers 500 when the purchase could not be stored or the
 * receipt was not accepted, so Stripe retries; delivery is idempotent.
 *
 * After delivery it reports the purchase once per session (conversion.ts):
 * to Plausible always (PLAUSIBLE_DOMAIN), and to the Meta Conversions API
 * only when the buyer allowed ad measurement (META_PIXEL_ID,
 * META_CAPI_TOKEN). That never changes the answer Stripe gets.
 * Nothing about the buyer is logged.
 */
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { DEFAULT_FROM, newUnlockToken, sendWithResend } from "../_shared/redFolder.ts";
import { fulfillRedFolder, supabasePurchaseStore } from "../_shared/fulfillRedFolder.ts";
import { webhookAction } from "./event.ts";
import { claimConversion, reportConversion } from "./conversion.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, stripe-signature",
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_RED_FOLDER_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const appUrl = Deno.env.get("APP_URL");
  if (!stripeKey || !webhookSecret || !supabaseUrl || !serviceKey || !appUrl) {
    console.error("[red-folder-webhook] missing configuration");
    return json({ error: "unavailable" }, 503);
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return json({ error: "missing signature" }, 400);
  const body = await req.text();
  const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret, undefined, Stripe.createSubtleCryptoProvider());
  } catch {
    return json({ error: "invalid signature" }, 400);
  }

  const action = webhookAction(event);
  if (action.kind === "ignore") return json({ received: true, ignored: action.reason }, 200);
  if (action.kind === "payment_failed") {
    console.error("[red-folder-webhook] delayed payment failed", action.sessionId);
    return json({ received: true }, 200);
  }

  try {
    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("RESEND_FROM") ?? DEFAULT_FROM;
    const delivery = await fulfillRedFolder(supabasePurchaseStore(db), action.sessionId, action.paid, {
      appUrl,
      newUnlockToken,
      sendEmail: resendKey ? (to, email) => sendWithResend(fetch, resendKey, { from, to, email }) : null,
      log: (message) => console.error(`[red-folder-webhook] ${message}`),
    });
    await reportConversion(action.session, action.paid.market, {
      claim: claimConversion(db, action.sessionId),
      env: (name) => Deno.env.get(name),
      fetch: (input, init) => fetch(input, init),
      now: () => Date.now(),
      log: (message) => console.error(`[red-folder-webhook] ${message}`),
    });
    if (!delivery.receiptSent) return json({ error: "receipt not sent" }, 500);
    return json({ received: true }, 200);
  } catch (error) {
    console.error("[red-folder-webhook] error", error instanceof Error ? error.message : "unknown");
    return json({ error: "unavailable" }, 500);
  }
});
