/**
 * withdraw-purchase: PUBLIC (no caller authentication, on purpose).
 *
 * The withdrawal function EU law asks of a web shop (Directive 2011/83/EU,
 * article 11a): a buyer has no account, and asking for a secret would put
 * the right behind the receipt email. Input `{ name, email }`, sent by
 * /withdraw after "Confirm withdrawal".
 *
 * It refunds nothing and changes no purchase. It records the statement,
 * emails us what to refund, and confirms receipt to the address given. The
 * answer never says whether that address bought anything or withdrew before.
 * At most 3 statements per address a day and 40 an hour in all send emails;
 * past that the page asks the buyer to email us.
 */
import { createClient } from "@supabase/supabase-js";
import { DEFAULT_FROM, sendWithResend } from "../_shared/redFolder.ts";
import { parseWithdrawal, withdraw, type WithdrawalStore } from "./withdraw.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const withdrawal = parseWithdrawal(await req.json().catch(() => null));
  if (!withdrawal) return json({ ok: false, error: "invalid" }, 400);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!supabaseUrl || !serviceKey || !resendKey) {
    console.error("[withdraw-purchase] missing configuration");
    return json({ ok: false, error: "unavailable" }, 503);
  }
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const must = <T>(r: { data: T; error: { message: string } | null }): T => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };

  const store: WithdrawalStore = {
    async count(since, email) {
      let query = db.from("withdrawals").select("id", { count: "exact", head: true }).gte("submitted_at", since.toISOString());
      if (email) query = query.eq("email", email);
      const { count, error } = await query;
      // Without a count there is no limit: refuse rather than send.
      if (error || count === null) throw new Error(error?.message ?? "no count");
      return count;
    },
    async insert(w, at) {
      const row = must(await db.from("withdrawals").insert({ ...w, submitted_at: at.toISOString() }).select("id").single());
      return row!.id;
    },
    async mark(id, column, at) {
      must(await db.from("withdrawals").update({ [column]: at.toISOString() }).eq("id", id));
    },
    async purchases(email) {
      // Stripe keeps the case the buyer typed: match without it, with LIKE's own signs escaped, then compare exactly.
      const pattern = email.replace(/[\\%_]/g, (c) => `\\${c}`);
      const rows = must(await db.from("purchases").select("email, stripe_session_id, paid_at, market").ilike("email", pattern).order("paid_at", { ascending: false }).limit(20)) ?? [];
      return rows.filter((r) => r.email.trim().toLowerCase() === email);
    },
  };

  try {
    const from = Deno.env.get("RESEND_FROM") ?? DEFAULT_FROM;
    const answer = await withdraw(withdrawal, {
      store,
      send: (to, email) => sendWithResend(fetch, resendKey, { from, to, email }),
      now: new Date(),
      log: (message) => console.error(`[withdraw-purchase] ${message}`),
    });
    return json(answer, answer.ok ? 200 : 502);
  } catch (error) {
    console.error("[withdraw-purchase] error", error instanceof Error ? error.message : "unknown");
    return json({ ok: false, error: "unavailable" }, 502);
  }
});
