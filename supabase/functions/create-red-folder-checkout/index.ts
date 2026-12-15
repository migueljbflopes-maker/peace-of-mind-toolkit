/**
 * create-red-folder-checkout — PUBLIC (no caller authentication, on purpose).
 *
 * It accepts no input and returns the URL of a Stripe Checkout Session for
 * one fixed price (secret STRIPE_PRICE_ID_PREMIUM). A caller can do nothing
 * with it but open a payment page for that price, so there is nothing to
 * authorize: the visitor has no account (docs/BOARD_DECISIONS.md 3.4). The
 * request body is ignored and nothing about the caller is stored or logged.
 */
import Stripe from "stripe";
import { checkoutSessionParams } from "./session.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const priceId = Deno.env.get("STRIPE_PRICE_ID_PREMIUM");
  const appUrl = Deno.env.get("APP_URL");
  if (!stripeKey || !priceId || !appUrl) {
    console.error("[create-red-folder-checkout] missing configuration");
    return json({ error: "Checkout is not available right now." }, 503);
  }

  try {
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const session = await stripe.checkout.sessions.create(checkoutSessionParams({ priceId, appUrl }));
    if (!session.url) throw new Error("no session url");
    return json({ url: session.url }, 200);
  } catch (error) {
    console.error("[create-red-folder-checkout] stripe error", error instanceof Error ? error.message : "unknown");
    return json({ error: "Checkout is not available right now." }, 502);
  }
});
