-- ROAM Budget schema. Requires PostgreSQL 15 or later (Supabase default).
--
-- Ownership: every row carries user_id, row level security limits each user to
-- their own rows, and composite foreign keys stop a row from pointing at
-- another user's trip, booking or expense even if an id is guessed.
-- Money is stored as integer minor units, and exchange rates as decimal text,
-- so no value passes through floating point on its way to the app.

create table public.trips (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  destination text not null check (char_length(destination) between 1 and 80),
  start_date date not null,
  end_date date not null,
  home_currency text not null check (home_currency ~ '^[A-Z]{3}$'),
  budget_minor bigint not null check (budget_minor between 1 and 100000000000),
  category_budgets jsonb not null default '{}' check (jsonb_typeof(category_budgets) = 'object'),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  check (end_date >= start_date),
  unique (id, user_id)
);

create table public.bookings (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  trip_id uuid not null,
  type text not null check (type in ('flight', 'stay', 'activity', 'transport', 'other')),
  title text not null check (char_length(title) between 1 and 120),
  provider text not null default '' check (char_length(provider) <= 120),
  reference text not null default '' check (char_length(reference) <= 60),
  start_date date not null,
  end_date date,
  amount_minor bigint not null check (amount_minor between 0 and 100000000000),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null check (status in ('confirmed', 'pending', 'cancelled')),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  foreign key (trip_id, user_id) references public.trips (id, user_id) on delete cascade,
  unique (id, trip_id, user_id)
);

create table public.transactions (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  trip_id uuid not null,
  kind text not null check (kind in ('expense', 'refund')),
  merchant text not null check (char_length(merchant) between 1 and 120),
  category text not null check (category in (
    'flights', 'accommodation', 'visa', 'insurance', 'transport', 'food', 'activities', 'shopping', 'connectivity', 'other'
  )),
  amount_minor bigint not null check (amount_minor between 1 and 100000000000),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  fx_rate text not null check (fx_rate ~ '^\d{1,9}(\.\d{1,10})?$' and fx_rate ~ '[1-9]'),
  date date not null,
  payment_method text not null check (payment_method in ('card', 'cash', 'bank_transfer')),
  status text not null check (status in ('settled', 'pending')),
  notes text not null default '' check (char_length(notes) <= 1000),
  refund_of_id uuid,
  booking_id uuid,
  source text not null check (source in ('manual', 'csv', 'gmail_sample', 'bank_sample', 'gmail', 'bank')),
  external_id text check (char_length(external_id) <= 200),
  created_at timestamptz not null default now(),
  check (refund_of_id is null or kind = 'refund'),
  check (refund_of_id is distinct from id),
  unique (id, trip_id, user_id),
  foreign key (trip_id, user_id) references public.trips (id, user_id) on delete cascade,
  foreign key (refund_of_id, trip_id, user_id) references public.transactions (id, trip_id, user_id) on delete cascade,
  foreign key (booking_id, trip_id, user_id) references public.bookings (id, trip_id, user_id) on delete set null (booking_id)
);

-- Pairs the user confirmed are separate payments.
create table public.dismissed_pairs (
  user_id uuid not null default auth.uid(),
  trip_id uuid not null,
  a uuid not null,
  b uuid not null,
  primary key (a, b),
  check (a < b),
  foreign key (a, trip_id, user_id) references public.transactions (id, trip_id, user_id) on delete cascade,
  foreign key (b, trip_id, user_id) references public.transactions (id, trip_id, user_id) on delete cascade
);

-- Encrypted provider credentials. Only the server's service role may touch this table.
create table public.integration_connections (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('gmail', 'bank')),
  encrypted_credentials text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, provider)
);

create index trips_user_idx on public.trips (user_id);
create index bookings_user_idx on public.bookings (user_id);
create index bookings_trip_idx on public.bookings (trip_id);
create index transactions_user_idx on public.transactions (user_id);
create index transactions_trip_date_idx on public.transactions (trip_id, date);
create index transactions_refund_idx on public.transactions (refund_of_id) where refund_of_id is not null;
create index transactions_booking_idx on public.transactions (booking_id) where booking_id is not null;
create index dismissed_pairs_user_idx on public.dismissed_pairs (user_id);
create index dismissed_pairs_b_idx on public.dismissed_pairs (b);

-- Saved rates convert into the home currency, so it cannot change under them.
create function public.lock_home_currency() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.home_currency <> old.home_currency
     and exists (select 1 from public.transactions t where t.trip_id = new.id) then
    raise exception 'home currency is fixed once a trip has transactions' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger trips_lock_home_currency before update on public.trips
for each row execute function public.lock_home_currency();

-- Refunds may not exceed their expense. Locking the expense keeps that true
-- when two requests record refunds at the same moment.
create function public.check_refund_total() returns trigger
language plpgsql set search_path = '' as $$
declare
  expense_id uuid := coalesce(new.refund_of_id, new.id);
  expense public.transactions;
  refunded bigint;
begin
  select * into expense from public.transactions where id = expense_id for update;
  if not found then
    return null;
  end if;
  if exists (
    select 1 from public.transactions r
    where r.refund_of_id = expense_id and (r.currency <> expense.currency or expense.kind <> 'expense')
  ) then
    raise exception 'a refund must match the currency of an expense' using errcode = 'check_violation';
  end if;
  select coalesce(sum(r.amount_minor), 0) into refunded from public.transactions r where r.refund_of_id = expense_id;
  if refunded > expense.amount_minor then
    raise exception 'refunds exceed the original expense' using errcode = 'check_violation';
  end if;
  return null;
end $$;

create constraint trigger transactions_check_refund_total
after insert or update on public.transactions
deferrable initially deferred
for each row execute function public.check_refund_total();

-- Access ---------------------------------------------------------------------

alter table public.trips enable row level security;
alter table public.bookings enable row level security;
alter table public.transactions enable row level security;
alter table public.dismissed_pairs enable row level security;
alter table public.integration_connections enable row level security;

revoke all on public.trips, public.bookings, public.transactions, public.dismissed_pairs, public.integration_connections
  from public, anon, authenticated;
grant select, insert, update, delete on public.trips, public.bookings, public.transactions, public.dismissed_pairs
  to authenticated;
grant select, insert, update, delete on public.integration_connections to service_role;

create policy "Owners manage their trips" on public.trips for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owners manage their bookings" on public.bookings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owners manage their transactions" on public.transactions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owners manage their dismissed pairs" on public.dismissed_pairs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- integration_connections has no policy on purpose: browsers and user sessions get nothing.
