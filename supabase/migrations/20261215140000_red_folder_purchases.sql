-- Conversion sprint C10 (docs/BOARD_DECISIONS.md 3.5, 3.6;
-- docs/data-inventory.md 1). Server side of the Red Folder purchase.
--
-- purchases: written and read only by verify-purchase (service role).
-- survey_answers: the two one-click questions on /success; a visitor may
--   add one answer per question to a purchase, nobody but the service role
--   may read them.
-- waitlist: /continuity/waitlist; insert only.
-- leads: from now on written by send-supply-list (service role), which
--   also emails the list; the browser no longer inserts directly.

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  email text not null
    check (char_length(email) <= 320 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  stripe_session_id text not null unique check (stripe_session_id ~ '^cs_(test|live)_[A-Za-z0-9]{10,200}$'),
  paid_at timestamptz not null,
  unlock_token text not null unique check (unlock_token ~ '^[A-Za-z0-9_-]{43}$'),
  market text not null check (market in ('nl', 'uk', 'us')),
  -- When Resend accepted the receipt; null until then, so a failed send is retried.
  receipt_sent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.purchases enable row level security;
revoke all on public.purchases from anon, authenticated;
-- No policy: only the service role (verify-purchase) reads or writes.

create table public.survey_answers (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  question text not null check (question in ('compiler', 'continuity')),
  answer text not null check (answer in ('yes', 'no')),
  created_at timestamptz not null default now(),
  unique (purchase_id, question)
);

alter table public.survey_answers enable row level security;
revoke all on public.survey_answers from anon, authenticated;
grant insert (purchase_id, question, answer) on public.survey_answers to anon, authenticated;

create policy "A buyer can answer the two /success questions"
  on public.survey_answers for insert
  to anon, authenticated
  with check (true);
-- The purchase id is a random uuid the buyer gets from verify-purchase; the
-- foreign key refuses any other. No select, update or delete policy.

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null
    check (char_length(email) <= 320 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  source text not null check (source in ('continuity')),
  created_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;
grant insert (email, source) on public.waitlist to anon, authenticated;

create policy "Anyone can join the continuity waitlist"
  on public.waitlist for insert
  to anon, authenticated
  with check (true);

-- leads: the browser no longer writes; send-supply-list does, with the service role.
drop policy "Anyone can leave their email for the supply list" on public.leads;
revoke insert on public.leads from anon, authenticated;
-- When Resend accepted the list: only an accepted send counts as "already
-- emailed" for the one-per-day limit.
alter table public.leads add column emailed_at timestamptz;
create index leads_email_emailed_at on public.leads (email, emailed_at);
