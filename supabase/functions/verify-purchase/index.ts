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
 * The answer is `{ ok, purchaseId, market, unlockToken?, receiptSent? }`;
 * never the email. `receiptSent` is true only once Resend accepted the
 * receipt, so /success claims an email only then.
 * The unlock is decided here, never from a query parameter alone.
 */
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { DEFAULT_FROM, newUnlockToken, purchaseEmail, sendWithResend } from "../_shared/redFolder.ts";
import { paidRedFolderSession, parseVerifyRequest, unlockUrl } from "./purchase.ts";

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
      const { data } = await db.from("purchases").select("id, market").eq("unlock_token", request.token).maybeSingle();
      return data ? json({ ok: true, purchaseId: data.id, market: data.market }, 200) : json(NOT_UNLOCKED, 404);
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const paid = paidRedFolderSession(await stripe.checkout.sessions.retrieve(request.sessionId));
    if (!paid) return json(NOT_UNLOCKED, 402);

    // One row per session, whoever gets here first.
    await db.from("purchases").upsert(
      {
        email: paid.email,
        stripe_session_id: request.sessionId,
        paid_at: paid.paidAt.toISOString(),
        unlock_token: newUnlockToken(),
        market: paid.market,
      },
      { onConflict: "stripe_session_id", ignoreDuplicates: true },
    );
    const { data: row, error } = await db
      .from("purchases")
      .select("id, unlock_token, market, receipt_sent_at")
      .eq("stripe_session_id", request.sessionId)
      .single();
    if (error || !row) throw new Error("purchase not stored");

    let receiptSent = !!row.receipt_sent_at;
    if (!row.receipt_sent_at) {
      // Claim the send first, so two tabs never send two receipts.
      const { data: claimed } = await db
        .from("purchases")
        .update({ receipt_sent_at: new Date().toISOString() })
        .eq("id", row.id)
        .is("receipt_sent_at", null)
        .select("id");
      const resendKey = Deno.env.get("RESEND_API_KEY");
      if (claimed?.length && resendKey) {
        const email = purchaseEmail({ ...paid, unlockUrl: unlockUrl(appUrl, row.unlock_token, row.market) });
        const sent = await sendWithResend(fetch, resendKey, { from: Deno.env.get("RESEND_FROM") ?? DEFAULT_FROM, to: paid.email, email });
        receiptSent = sent;
        if (!sent) {
          console.error("[verify-purchase] receipt not accepted by Resend");
          await db.from("purchases").update({ receipt_sent_at: null }).eq("id", row.id);
        }
      } else if (claimed?.length) {
        console.error("[verify-purchase] RESEND_API_KEY missing: receipt not sent");
        await db.from("purchases").update({ receipt_sent_at: null }).eq("id", row.id);
      }
    }

    return json({ ok: true, purchaseId: row.id, market: row.market, unlockToken: row.unlock_token, receiptSent }, 200);
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "resource_missing") return json(NOT_UNLOCKED, 404);
    console.error("[verify-purchase] error", error instanceof Error ? error.message : "unknown");
    return json({ ok: false, error: "unavailable" }, 502);
  }
});
