create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) > 0),
  role text not null check (role in ('seller', 'customer', 'ngo')),
  shop_name text,
  fssai_number text,
  created_at timestamptz not null default now(),
  check (
    (role = 'seller' and nullif(trim(shop_name), '') is not null and nullif(trim(fssai_number), '') is not null)
    or (role <> 'seller' and shop_name is null and fssai_number is null)
  )
);

create or replace function public.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requested_role text := coalesce(new.raw_user_meta_data->>'role', 'customer');
  requested_shop text := nullif(btrim(new.raw_user_meta_data->>'shop_name'), '');
  requested_fssai text := nullif(btrim(new.raw_user_meta_data->>'fssai_number'), '');
  display_name text;
begin
  if requested_role not in ('customer', 'seller') then
    raise exception 'Sign-up is available for customers and sellers only';
  end if;
  if requested_role = 'seller' and (requested_shop is null or requested_fssai is null) then
    raise exception 'Sellers must provide a shop name and FSSAI number';
  end if;

  display_name := case when requested_role = 'seller'
    then requested_shop
    else coalesce(nullif(btrim(new.raw_user_meta_data->>'display_name'), ''), split_part(coalesce(new.email, ''), '@', 1), 'Customer')
  end;

  insert into public.profiles (id, display_name, role, shop_name, fssai_number)
  values (
    new.id,
    display_name,
    requested_role,
    case when requested_role = 'seller' then requested_shop else null end,
    case when requested_role = 'seller' then requested_fssai else null end
  );
  return new;
end;
$$;

drop trigger if exists auth_user_profile_created on auth.users;
create trigger auth_user_profile_created
after insert on auth.users
for each row execute function public.create_profile_for_auth_user();

insert into public.profiles (id, display_name, role, shop_name, fssai_number)
select
  auth_user.id,
  case when auth_user.raw_user_meta_data->>'role' = 'seller'
    then nullif(btrim(auth_user.raw_user_meta_data->>'shop_name'), '')
    else coalesce(nullif(btrim(auth_user.raw_user_meta_data->>'display_name'), ''), split_part(coalesce(auth_user.email, ''), '@', 1), 'Customer')
  end,
  coalesce(auth_user.raw_user_meta_data->>'role', 'customer'),
  case when auth_user.raw_user_meta_data->>'role' = 'seller'
    then nullif(btrim(auth_user.raw_user_meta_data->>'shop_name'), '')
    else null
  end,
  case when auth_user.raw_user_meta_data->>'role' = 'seller'
    then nullif(btrim(auth_user.raw_user_meta_data->>'fssai_number'), '')
    else null
  end
from auth.users as auth_user
where coalesce(auth_user.raw_user_meta_data->>'role', 'customer') in ('customer', 'seller')
  and not exists (select 1 from public.profiles where id = auth_user.id);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete restrict,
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

alter table public.listings drop constraint if exists listings_seller_id_fkey;
alter table public.listings drop constraint if exists listings_seller_profile_fkey;
alter table public.listings
  add constraint listings_seller_profile_fkey
  foreign key (seller_id) references public.profiles(id) on delete restrict not valid;

create or replace function public.validate_listing_rules()
returns trigger
language plpgsql
as $$
begin
  if new.title is null or length(btrim(new.title)) = 0 or length(btrim(new.title)) > 120 then
    raise exception 'Food name must be between 1 and 120 characters';
  end if;
  if new.quantity is null or new.quantity < 1 then
    raise exception 'Enter at least one portion';
  end if;
  if new.price is null or new.price < 40 then
    raise exception 'Listing price must be at least ₹40 in whole rupees';
  end if;
  if new.prepared_at is null or new.consume_by is null or new.pickup_deadline is null then
    raise exception 'Prepared-at, pickup-deadline, and consume-by times are required';
  end if;
  if new.prepared_at > now() then
    raise exception 'Prepared at cannot be in the future';
  end if;
  if new.pickup_deadline <= now() then
    raise exception 'Pickup deadline must be in the future';
  end if;
  if new.consume_by <= now() then
    raise exception 'Consume-by must be in the future';
  end if;
  if new.consume_by < new.pickup_deadline + interval '1 hour' then
    raise exception 'Consume-by must be at least 1 hour after pickup deadline';
  end if;
  if new.prepared_at > new.consume_by then
    raise exception 'Prepared at must be before consume-by';
  end if;
  return new;
end;
$$;

drop trigger if exists listings_validate_rules on public.listings;
create trigger listings_validate_rules
before insert or update on public.listings
for each row execute function public.validate_listing_rules();

create or replace function public.is_seller_profile(profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = profile_id and role = 'seller'
  );
$$;

drop function if exists public.create_listing(uuid, text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean);
create or replace function public.create_listing(
  p_title text,
  p_quantity integer,
  p_price integer,
  p_prepared_at timestamptz,
  p_consume_by timestamptz,
  p_pickup_deadline timestamptz,
  p_allergens text[],
  p_taste_available boolean
)
returns public.listings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  seller_id uuid := auth.uid();
  created_listing public.listings;
begin
  if seller_id is null then
    raise exception 'Sign in as a seller to create a listing';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = seller_id and role = 'seller'
  ) then
    raise exception 'Only a seller can create a listing';
  end if;
  if p_taste_available is null then
    raise exception 'Taste availability must be specified';
  end if;

  insert into public.listings (
    seller_id, title, quantity, price, prepared_at, consume_by,
    pickup_deadline, allergens, taste_available
  ) values (
    seller_id, btrim(p_title), p_quantity, p_price, p_prepared_at, p_consume_by,
    p_pickup_deadline,
    array(
      select btrim(input.allergen)
      from unnest(coalesce(p_allergens, '{}'::text[])) as input(allergen)
      where input.allergen is not null and btrim(input.allergen) <> ''
    ),
    p_taste_available
  )
  returning * into created_listing;

  return created_listing;
end;
$$;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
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
  ngo_id uuid not null references public.profiles(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null default 'pending' check (status in ('pending', 'collected', 'cancelled')),
  collected_at timestamptz,
  check (status <> 'collected' or collected_at is not null)
);

alter table public.bookings drop constraint if exists bookings_customer_id_fkey;
alter table public.bookings drop constraint if exists bookings_customer_profile_fkey;
alter table public.bookings
  add constraint bookings_customer_profile_fkey
  foreign key (customer_id) references public.profiles(id) on delete restrict not valid;
alter table public.donations drop constraint if exists donations_ngo_id_fkey;
alter table public.donations drop constraint if exists donations_ngo_profile_fkey;
alter table public.donations
  add constraint donations_ngo_profile_fkey
  foreign key (ngo_id) references public.profiles(id) on delete restrict not valid;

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
  select role into ngo_role from public.profiles where id = new.ngo_id;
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

alter table public.listings enable row level security;
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
alter table public.donations enable row level security;

do $$
begin
  if to_regclass('public.users') is not null then
    execute 'alter table public.users enable row level security';
    execute 'drop policy if exists "DEMO ONLY: users readable by all" on public.users';
    execute 'revoke all on public.users from anon, authenticated';
  end if;
end;
$$;

drop policy if exists "DEMO ONLY: safe listings readable by all" on public.listings;
drop policy if exists "Safe listings are public" on public.listings;
drop policy if exists "Sellers read their listings" on public.listings;
drop policy if exists "Sellers update their listings" on public.listings;
drop policy if exists "Sellers delete their listings" on public.listings;
create policy "Safe listings are public"
on public.listings for select to anon, authenticated
using (consume_by > now() and public.is_seller_profile(seller_id));

create policy "Sellers read their listings"
on public.listings for select to authenticated
using (
  seller_id = auth.uid()
  and public.is_seller_profile(auth.uid())
);

create policy "Sellers update their listings"
on public.listings for update to authenticated
using (
  seller_id = auth.uid()
  and public.is_seller_profile(auth.uid())
)
with check (
  seller_id = auth.uid()
  and public.is_seller_profile(auth.uid())
);

create policy "Sellers delete their listings"
on public.listings for delete to authenticated
using (
  seller_id = auth.uid()
  and public.is_seller_profile(auth.uid())
);

drop policy if exists "DEMO ONLY: bookings readable by all" on public.bookings;
drop policy if exists "Customers read their bookings" on public.bookings;
drop policy if exists "Sellers read bookings for their listings" on public.bookings;
create policy "Customers read their bookings"
on public.bookings for select to authenticated
using (customer_id = auth.uid());

create policy "Sellers read bookings for their listings"
on public.bookings for select to authenticated
using (
  exists (
    select 1 from public.listings
    where listings.id = bookings.listing_id and listings.seller_id = auth.uid()
  )
);

drop policy if exists "DEMO ONLY: current safe donations readable by all" on public.donations;
drop policy if exists "NGOs read their donations" on public.donations;
create policy "NGOs read their donations"
on public.donations for select to authenticated
using (
  ngo_id = auth.uid()
  and exists (select 1 from public.profiles where id = auth.uid() and role = 'ngo')
);

drop policy if exists "Users read their own profile" on public.profiles;
create policy "Users read their own profile"
on public.profiles for select to authenticated
using (id = auth.uid());

revoke all on public.profiles, public.listings, public.bookings, public.donations from anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.listings to anon, authenticated;
grant update, delete on public.listings to authenticated;
grant select on public.bookings, public.donations to authenticated;
revoke all on function public.create_profile_for_auth_user() from public;
revoke all on function public.validate_listing_rules() from public;
revoke all on function public.is_seller_profile(uuid) from public;
revoke all on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean) from public;
grant execute on function public.is_seller_profile(uuid) to anon, authenticated;
grant execute on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean) to authenticated;
