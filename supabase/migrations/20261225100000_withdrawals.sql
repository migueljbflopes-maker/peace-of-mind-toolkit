-- The withdrawal function of EU Directive 2011/83, article 11a (in force since
-- 19 June 2026): what a buyer sent from /withdraw, and when
-- (docs/data-inventory.md 1).
--
-- Written and read only by withdraw-purchase (service role). The row is the
-- record of the statement and its time, and limits how many emails are sent.

create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  email text not null
    check (char_length(email) <= 320 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  submitted_at timestamptz not null default now(),
  -- When Resend accepted the notice to us; null: read the statement here.
  notified_at timestamptz,
  -- When Resend accepted the confirmation to the buyer.
  confirmed_at timestamptz
);

create index withdrawals_email_submitted_at on public.withdrawals (email, submitted_at);
create index withdrawals_submitted_at on public.withdrawals (submitted_at);

alter table public.withdrawals enable row level security;
revoke all on public.withdrawals from anon, authenticated;
-- No policy: only the service role (withdraw-purchase) reads or writes.
