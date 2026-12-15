# C15 acceptance (2026-12-15)

What was checked before production, how, and what only the owner can do.

## Verified here

| Check | How | Result |
|---|---|---|
| No builder answer leaves the browser | `e2e/acceptance.spec.ts`: one visitor goes landing → check → result (supply-list email) → folder (every text field gets its own marker) → preview → checkout → success → survey → continuity → waitlist. Every request to any host is recorded. | No marker in any URL or body |
| The 11 events of BOARD_DECISIONS §6, each with `market` | Same test, listening to the in-page `amiready:track` event that `track()` dispatches next to the Plausible call | All 11 fire, all with `market: "nl"`; `skipped: "true"` on a skipped section; `purchase` carries the price |
| What Plausible and Google receive | `src/analytics/*.test.ts*` | Path without query, UTM only, no same-site referrer, no session id or token |
| Design system | `npm run visual-audit` (1440×900 and 375×812, 13 screens) | 0 defects after 3 rounds |
| Lighthouse mobile on `/` | Lighthouse 12, mobile, production build served with brotli (as Cloudflare does) | Performance 83–87, Accessibility 94, Best practices 96 (the one console error is the blocked Supabase host in this sandbox). Without compression: 80 |
| `npm run verify` | typecheck, unit, build, e2e | Passing |

The landing's first download dropped from about 316 kB to 212 kB (gzip) by
loading every non-landing route on demand. The rest of the main chunk is the
legacy providers (auth, entitlements, vault key), which stay as they are
during the sprint.

## Not verified here

- The events in the Plausible dashboard itself: Plausible is only on when
  the production build sets `VITE_PLAUSIBLE_DOMAIN`, and Plausible ignores
  localhost.
- The backend e2e project (`npm run test:e2e:backend`): it needs Docker.
- Receipt emails: Resend sends from am-i-ready.com only after its DNS records exist.
