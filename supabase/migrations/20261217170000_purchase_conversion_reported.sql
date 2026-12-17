-- Privacy-first purchase measurement (docs/data-inventory.md 1).
--
-- red-folder-webhook reports each paid Red Folder once: a purchase event to
-- Plausible, and to the Meta Conversions API when the buyer allowed ad
-- measurement. Stripe retries a webhook, and checkout.session.completed and
-- async_payment_succeeded can both arrive, so the webhook first sets this
-- column where it is still empty; only the call that set it sends anything.
-- It holds a time, nothing about the buyer.

alter table public.purchases add column conversion_reported_at timestamptz;
