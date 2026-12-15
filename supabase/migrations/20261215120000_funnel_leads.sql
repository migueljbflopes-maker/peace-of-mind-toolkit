-- Conversion sprint C5 (docs/BOARD_DECISIONS.md 3.2, docs/data-inventory.md 1):
-- the optional "Email me this supply list" on /result. A visitor with no
-- account may add a row; nobody but the service role may read one.
-- Only email, country and household size are stored: no other answer.

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null
    check (char_length(email) <= 320 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  country text not null check (country ~ '^[A-Z]{2}$'),
  household_size smallint not null check (household_size between 1 and 12),
  created_at timestamptz not null default now()
);

alter table public.leads enable row level security;

revoke all on public.leads from anon, authenticated;
grant insert (email, country, household_size) on public.leads to anon, authenticated;

create policy "Anyone can leave their email for the supply list"
  on public.leads for insert
  to anon, authenticated
  with check (true);
-- No select, update or delete policy: rows are read with the service role only.
