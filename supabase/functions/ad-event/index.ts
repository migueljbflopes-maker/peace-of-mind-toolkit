/**
 * ad-event — PUBLIC (no JWT, on purpose). It is how /preview reports
 * ViewContent and InitiateCheckout to the Meta Conversions API, for a
 * visitor who chose "Allow ad measurement" (docs/data-inventory.md 1).
 * There is no Meta script in the browser: this function is the only path.
 *
 * Nothing to authorize: the visitor has no account, and the function can do
 * nothing but forward one of two fixed events about our own /preview page to
 * our own Meta dataset. What limits it:
 *   - Origin must be APP_URL's (403 otherwise). That stops other sites'
 *     pages, not a script outside a browser, which can send any Origin:
 *     the worst it can do is add fake events to our own Meta dataset, so
 *     the limits below bound that, and nothing is read or returned;
 *   - the body is at most 2 KB and holds only event_name (ViewContent or
 *     InitiateCheckout), event_id, fbp, fbc, and value and currency for
 *     InitiateCheckout; any other key refuses the request (400);
 *   - a valid fbp is required: without consent the page has none;
 *   - 20 requests per address per 10 minutes, counted in memory (429);
 *   - the page URL sent to Meta is fixed here, never taken from the browser.
 *
 * Secrets: META_PIXEL_ID and META_CAPI_TOKEN (without them nothing is sent),
 * META_TEST_EVENT_CODE (optional), META_GRAPH_VERSION (default v22.0),
 * APP_URL. Meta's answer is never passed on: the page always gets 204 and
 * never waits for it. Nothing about the caller is stored or logged.
 */
import { handleAdEvent, memoryRateLimiter } from "./handler.ts";

const allow = memoryRateLimiter();

const cors = {
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};

Deno.serve((req) =>
  handleAdEvent(req, {
    env: (name) => Deno.env.get(name),
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    allow,
    cors,
  }),
);
