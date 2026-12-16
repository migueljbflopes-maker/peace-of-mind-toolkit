/**
 * verify-purchase — PUBLIC (no caller authentication, on purpose).
 *
 * The visitor has no account (docs/BOARD_DECISIONS.md 3.5). What authorizes
 * an unlock is a secret only the buyer has:
 * - `{ "session_id": "cs_…" }` (from /success): the session is fetched from
 *   Stripe with our secret key and must be a paid, complete Red Folder
 *   session. The first time, a row is written to `purchases` (email,
 *   session id, paid_at, unlock token, market) and Resend sends the receipt
 *   with the unlock link, once. Never the PDF, never an answer.
 * - `{ "token": "…" }` (from /unlock): the 256-bit random token from that
 *   email must match a purchase.
 * The answer is `{ ok, purchaseId, market, unlockToken?, receiptSent?,
 * paidAt, editableUntil, canEdit }`; never the email. `editableUntil` is the
 * payment (the Checkout Session's creation) + EDIT_WINDOW_DAYS: until then
 * the buyer may edit and download again for free; after it `canEdit` is
 * false and the app shows the paywall again (owner decision 2026-12-16). `receiptSent` is true only once Resend accepted the
 * receipt, so /success claims an email only then.
 * The unlock is decided here, never from a query parameter alone.
 * red-folder-webhook delivers the same purchase when the buyer never reaches
 * /success; both go through _shared/fulfillRedFolder.ts, so one row and one
 * receipt per session whichever runs first.
 */
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { DEFAULT_FROM, newUnlockToken, sendWithResend } from "../_shared/redFolder.ts";
import { fulfillRedFolder, supabasePurchaseStore } from "../_shared/fulfillRedFolder.ts";
import { editWindow, paidRedFolderSession, parseVerifyRequest } from "./purchase.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const NOT_UNLOCKED = { ok: false, error: "not_unlocked" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const request = parseVerifyRequest(await req.json().catch(() => null));
  if (request.kind === "invalid") return json(NOT_UNLOCKED, 400);

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const appUrl = Deno.env.get("APP_URL");
  if (!stripeKey || !supabaseUrl || !serviceKey || !appUrl) {
    console.error("[verify-purchase] missing configuration");
    return json({ ok: false, error: "unavailable" }, 503);
  }
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  try {
    if (request.kind === "token") {
      const { data } = await db.from("purchases").select("id, market, paid_at").eq("unlock_token", request.token).maybeSingle();
      return data
        ? json({ ok: true, purchaseId: data.id, market: data.market, ...editWindow(new Date(data.paid_at), new Date()) }, 200)
        : json(NOT_UNLOCKED, 404);
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const paid = paidRedFolderSession(await stripe.checkout.sessions.retrieve(request.sessionId));
    if (!paid) return json(NOT_UNLOCKED, 402);

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("RESEND_FROM") ?? DEFAULT_FROM;
    const delivery = await fulfillRedFolder(supabasePurchaseStore(db), request.sessionId, paid, {
      appUrl,
      newUnlockToken,
      sendEmail: resendKey ? (to, email) => sendWithResend(fetch, resendKey, { from, to, email }) : null,
      log: (message) => console.error(`[verify-purchase] ${message}`),
    });

    return json({ ok: true, ...delivery, ...editWindow(paid.paidAt, new Date()) }, 200);
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "resource_missing") return json(NOT_UNLOCKED, 404);
    console.error("[verify-purchase] error", error instanceof Error ? error.message : "unknown");
    return json({ ok: false, error: "unavailable" }, 502);
  }
});
