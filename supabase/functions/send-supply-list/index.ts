/**
 * send-supply-list — PUBLIC (no caller authentication, on purpose).
 *
 * The optional "Email me this supply list" on /result (BOARD_DECISIONS 3.2).
 * Input: `{ email, country, householdSize, market }`, nothing else
 * (docs/data-inventory.md, `leads`). It stores email, country and household
 * size in `leads` and emails the generic list for that household size in the
 * market's units. No other answer is known here, so none can be sent.
 *
 * Abuse: the content is fixed and one address gets at most one list in 24
 * hours; a repeat after an accepted send answers
 * `{ ok: true, sent: false, reason: "recent" }`. A failed send does not count.
 * `sent: true` only when Resend accepted the email.
 */
import { createClient } from "@supabase/supabase-js";
import { DEFAULT_FROM, sendWithResend, supplyListEmail } from "../_shared/redFolder.ts";
import { RESEND_AFTER_MS, parseSupplyListRequest } from "./request.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const request = parseSupplyListRequest(await req.json().catch(() => null));
  if (!request) return json({ ok: false, error: "invalid" }, 400);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const appUrl = Deno.env.get("APP_URL");
  if (!supabaseUrl || !serviceKey || !appUrl) {
    console.error("[send-supply-list] missing configuration");
    return json({ ok: false, error: "unavailable" }, 503);
  }
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  try {
    const since = new Date(Date.now() - RESEND_AFTER_MS).toISOString();
    const { count } = await db.from("leads").select("id", { count: "exact", head: true }).eq("email", request.email).gte("emailed_at", since);
    if ((count ?? 0) > 0) return json({ ok: true, sent: false, reason: "recent" }, 200);

    const { data: lead, error } = await db
      .from("leads")
      .insert({ email: request.email, country: request.country, household_size: request.householdSize })
      .select("id")
      .single();
    if (error || !lead) throw new Error(error?.message ?? "lead not stored");

    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) {
      console.error("[send-supply-list] RESEND_API_KEY missing: list not sent");
      return json({ ok: true, sent: false, reason: "unavailable" }, 200);
    }
    const email = supplyListEmail({ market: request.market, people: request.householdSize, appUrl });
    const sent = await sendWithResend(fetch, resendKey, { from: Deno.env.get("RESEND_FROM") ?? DEFAULT_FROM, to: request.email, email });
    if (sent) await db.from("leads").update({ emailed_at: new Date().toISOString() }).eq("id", lead.id);
    else console.error("[send-supply-list] not accepted by Resend");
    return json({ ok: true, sent, ...(sent ? {} : { reason: "unavailable" }) }, 200);
  } catch (error) {
    console.error("[send-supply-list] error", error instanceof Error ? error.message : "unknown");
    return json({ ok: false, error: "unavailable" }, 502);
  }
});
