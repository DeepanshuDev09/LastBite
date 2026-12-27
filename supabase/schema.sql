create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  phone text not null unique,
  role text not null check (role in ('seller', 'customer', 'ngo')),
  fssai_number text
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.users(id) on delete restrict,
  title text not null check (length(trim(title)) > 0),
  quantity integer not null check (quantity > 0),
  price integer not null check (price >= 40),
  created_at timestamptz not null default now(),
  prepared_at timestamptz not null,
  consume_by timestamptz not null,
  pickup_deadline timestamptz not null,
  allergens text[] not null default '{}',
  taste_available boolean not null default false,
  check (consume_by >= pickup_deadline + interval '1 hour'),
  check (prepared_at <= consume_by)
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  customer_id uuid not null references public.users(id) on delete restrict,
  pickup_code text not null check (pickup_code ~ '^[0-9]{6}$'),
  locked_price integer not null check (locked_price >= 10),
  token_amount integer not null default 10 check (token_amount = 10 and locked_price >= token_amount),
  wants_taste boolean not null default false,
  status text not null default 'reserved' check (status in ('reserved', 'completed', 'declined', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  ngo_id uuid not null references public.users(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null default 'pending' check (status in ('pending', 'collected', 'cancelled')),
  collected_at timestamptz,
  check (status <> 'collected' or collected_at is not null)
);

create or replace function public.enforce_demo_booking_rules()
returns trigger
language plpgsql
as $$
declare
  deadline timestamptz;
  available_for_taste boolean;
  taste_bookings_today integer;
begin
  if new.status = 'reserved' then
    select pickup_deadline, taste_available into deadline, available_for_taste
    from public.listings
    where id = new.listing_id;

    if deadline is null or new.created_at >= deadline then
      raise exception 'Cannot reserve after the pickup deadline';
    end if;
    if new.expires_at <= new.created_at then
      raise exception 'A booking hold must expire after it is created';
    end if;
    if new.expires_at > new.created_at + interval '20 minutes' or new.expires_at > deadline then
      raise exception 'A booking hold cannot exceed 20 minutes or the pickup deadline';
    end if;
    if new.wants_taste then
      if not coalesce(available_for_taste, false) then
        raise exception 'Tasting is not available for this listing';
      end if;
      select count(*) into taste_bookings_today
      from public.bookings
      where customer_id = new.customer_id
        and wants_taste
        and (created_at at time zone 'Asia/Kolkata')::date = (new.created_at at time zone 'Asia/Kolkata')::date;
      if taste_bookings_today >= 2 then
        raise exception 'Daily taste booking limit reached (2 per customer, India time)';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_enforce_demo_rules on public.bookings;
create trigger bookings_enforce_demo_rules
before insert or update of listing_id, created_at, expires_at, status on public.bookings
for each row execute function public.enforce_demo_booking_rules();

create or replace function public.enforce_demo_donation_rules()
returns trigger
language plpgsql
as $$
declare
  safe_until timestamptz;
  pickup_by timestamptz;
  ngo_role text;
begin
  select consume_by, pickup_deadline into safe_until, pickup_by from public.listings where id = new.listing_id;
  select role into ngo_role from public.users where id = new.ngo_id;
  if safe_until is null or safe_until <= now() then
    raise exception 'Food past consume-by cannot be donated';
  end if;
  if pickup_by is null or pickup_by > now() then
    raise exception 'Food cannot be donated before the pickup deadline';
  end if;
  if ngo_role is distinct from 'ngo' then
    raise exception 'Donations must be assigned to an NGO user';
  end if;
  if new.collected_at is not null and new.collected_at > safe_until then
    raise exception 'Food cannot be collected after consume-by';
  end if;
  return new;
end;
$$;

drop trigger if exists donations_enforce_demo_rules on public.donations;
create trigger donations_enforce_demo_rules
before insert or update on public.donations
for each row execute function public.enforce_demo_donation_rules();

alter table public.users enable row level security;
alter table public.listings enable row level security;
alter table public.bookings enable row level security;
alter table public.donations enable row level security;

drop policy if exists "DEMO ONLY: users readable by all" on public.users;
create policy "DEMO ONLY: users readable by all"
on public.users for select
using (true);

drop policy if exists "DEMO ONLY: safe listings readable by all" on public.listings;
create policy "DEMO ONLY: safe listings readable by all"
on public.listings for select
using (consume_by > now());

drop policy if exists "DEMO ONLY: bookings readable by all" on public.bookings;
create policy "DEMO ONLY: bookings readable by all"
on public.bookings for select
using (true);

drop policy if exists "DEMO ONLY: current safe donations readable by all" on public.donations;
create policy "DEMO ONLY: current safe donations readable by all"
on public.donations for select
using (
  exists (
    select 1
    from public.listings
    where listings.id = donations.listing_id
      and listings.consume_by > now()
  )
);

revoke all on public.users, public.listings, public.bookings, public.donations from anon, authenticated;
grant select on public.users, public.listings, public.bookings, public.donations to anon, authenticated;
