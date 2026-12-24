/**
 * create-red-folder-checkout — PUBLIC (no caller authentication, on purpose).
 *
 * Its input is the market, the price the page showed, whether the
 * immediate-delivery box was ticked and the visit's attribution
 * (`{ "market": "uk", "amount": 25, "currency": "GBP", "consent": true,
 * "attribution": { "ad_consent": false, "utm_source": "..." } }`; an unknown
 * market is "nl"). An optional `from` ("landing") only changes the page that
 * cancelling returns to. The attribution, a masked IP and the user agent of this
 * request go into the session metadata for purchase measurement
 * (_shared/adMeasurement.ts, docs/data-inventory.md 1); fbc, fbp and the
 * user agent for Meta only when ad_consent is true. It refuses (409) when the Stripe price differs from the price
 * shown. It returns the URL of a Stripe Checkout Session for that
 * market's fixed price (secrets STRIPE_PRICE_ID_NL, _UK, _US). A caller can
 * do nothing with it but open a payment page for one of those prices, so
 * there is nothing to authorize: the visitor has no account
 * (docs/BOARD_DECISIONS.md 3.4). Nothing about the caller is logged.
 */
import Stripe from "stripe";
import { PRICE_SECRET, marketOf } from "../_shared/redFolder.ts";
import { checkoutSessionParams, consentOf, fromLandingOf, priceMatches, shownPriceOf } from "./session.ts";
import { cleanAttribution, clientIp, measurementMetadata } from "../_shared/adMeasurement.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const body = await req.json().catch(() => ({}));
  const market = marketOf((body as { market?: unknown } | null)?.market);
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const priceId = Deno.env.get(PRICE_SECRET[market]);
  const appUrl = Deno.env.get("APP_URL");
  if (!stripeKey || !priceId || !appUrl) {
    console.error("[create-red-folder-checkout] missing configuration");
    return json({ error: "Checkout is not available right now." }, 503);
  }

  try {
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const price = await stripe.prices.retrieve(priceId);
    if (!priceMatches(price, shownPriceOf(body))) {
      console.error("[create-red-folder-checkout] shown price differs from the Stripe price", market);
      return json({ error: "price_mismatch" }, 409);
    }
    const measurement = measurementMetadata(cleanAttribution((body as { attribution?: unknown } | null)?.attribution), {
      ip: clientIp(req.headers),
      ua: req.headers.get("user-agent"),
    });
    const session = await stripe.checkout.sessions.create(
      checkoutSessionParams({ priceId, appUrl, market, consent: consentOf(body), fromLanding: fromLandingOf(body), measurement }),
    );
    if (!session.url) throw new Error("no session url");
    return json({ url: session.url }, 200);
  } catch (error) {
    console.error("[create-red-folder-checkout] stripe error", error instanceof Error ? error.message : "unknown");
    return json({ error: "Checkout is not available right now." }, 502);
  }
});
