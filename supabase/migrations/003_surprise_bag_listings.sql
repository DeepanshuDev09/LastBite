alter table public.listings
  add column if not exists listing_type text;

alter table public.listings
  add column if not exists contents_summary text;

alter table public.listings
  add column if not exists original_value integer;

update public.listings
set listing_type = 'regular'
where listing_type is null;

alter table public.listings
  alter column listing_type set default 'regular';

alter table public.listings
  alter column listing_type set not null;

alter table public.listings drop constraint if exists listings_listing_type_check;
alter table public.listings
  add constraint listings_listing_type_check
  check (listing_type in ('regular', 'surprise_bag'));

alter table public.listings drop constraint if exists listings_surprise_bag_fields_check;
alter table public.listings
  add constraint listings_surprise_bag_fields_check
  check (
    listing_type = 'regular'
    or (
      nullif(btrim(contents_summary), '') is not null
      and original_value is not null
      and original_value >= price
    )
  ) not valid;

create or replace function public.validate_listing_rules()
returns trigger
language plpgsql
as $$
declare
  validate_dates boolean;
begin
  if new.title is null or length(btrim(new.title)) = 0 or length(btrim(new.title)) > 120 then
    raise exception 'Food name must be between 1 and 120 characters';
  end if;
  if new.quantity is null or new.quantity < 0 or (tg_op = 'INSERT' and new.quantity < 1) then
    raise exception 'Enter at least one portion';
  end if;
  if new.price is null or new.price < 40 then
    raise exception 'Listing price must be at least ₹40 in whole rupees';
  end if;
  if new.food_type is null or new.food_type not in ('veg', 'non-veg', 'egg', 'not specified') then
    raise exception 'Food type must be veg, non-veg, egg, or not specified';
  end if;
  if tg_op = 'INSERT' and new.food_type = 'not specified' then
    raise exception 'Food type is required';
  end if;
  if new.listing_type is null or new.listing_type not in ('regular', 'surprise_bag') then
    raise exception 'Listing type must be regular or surprise_bag';
  end if;
  if new.listing_type = 'surprise_bag' then
    if new.contents_summary is null or length(btrim(new.contents_summary)) = 0 or length(btrim(new.contents_summary)) > 500 then
      raise exception 'Enter a surprise bag contents summary between 1 and 500 characters';
    end if;
    if new.original_value is null or new.original_value < new.price then
      raise exception 'Surprise bag original value must be at least the flat selling price';
    end if;
    if new.taste_available then
      raise exception 'Surprise bags cannot offer tasting';
    end if;
  end if;
  if new.prepared_at is null or new.consume_by is null or new.pickup_deadline is null then
    raise exception 'Prepared-at, pickup-deadline, and consume-by times are required';
  end if;
  if new.consume_by < new.pickup_deadline + interval '1 hour' then
    raise exception 'Consume-by must be at least 1 hour after pickup deadline';
  end if;
  if new.prepared_at > new.consume_by then
    raise exception 'Prepared at must be before consume-by';
  end if;
  if tg_op = 'INSERT' then
    validate_dates := true;
  else
    validate_dates :=
      new.prepared_at is distinct from old.prepared_at
      or new.pickup_deadline is distinct from old.pickup_deadline
      or new.consume_by is distinct from old.consume_by;
  end if;
  if validate_dates then
    if new.prepared_at > now() then
      raise exception 'Prepared at cannot be in the future';
    end if;
    if new.pickup_deadline <= now() then
      raise exception 'Pickup deadline must be in the future';
    end if;
    if new.consume_by <= now() then
      raise exception 'Consume-by must be in the future';
    end if;
  end if;
  if new.photo_path is not null then
    if auth.uid() is not null
      and strpos(new.photo_path, auth.uid()::text || '/') <> 1 then
      raise exception 'Listing photos must be stored in a folder named with the seller user id';
    end if;
    if lower(new.photo_path) !~ '[.](jpg|jpeg|png|webp)$'
      or new.photo_path ~ '[[:space:]]' then
      raise exception 'Listing photo must be a JPG, PNG or WebP image';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists listings_validate_rules on public.listings;
create trigger listings_validate_rules
before insert or update on public.listings
for each row execute function public.validate_listing_rules();

drop function if exists public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean);
drop function if exists public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean, text);
drop function if exists public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean, text, text);
drop function if exists public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean, text, text, text, text, integer);

create or replace function public.create_listing(
  p_title text,
  p_quantity integer,
  p_price integer,
  p_prepared_at timestamptz,
  p_consume_by timestamptz,
  p_pickup_deadline timestamptz,
  p_allergens text[],
  p_taste_available boolean,
  p_photo_path text,
  p_food_type text,
  p_listing_type text,
  p_contents_summary text,
  p_original_value integer
)
returns public.listings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  seller_id uuid := auth.uid();
  normalized_food_type text := lower(btrim(coalesce(p_food_type, '')));
  normalized_listing_type text := lower(btrim(coalesce(p_listing_type, 'regular')));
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
  if normalized_food_type not in ('veg', 'non-veg', 'egg') then
    raise exception 'Food type is required: choose veg, non-veg, or egg';
  end if;
  if normalized_listing_type not in ('regular', 'surprise_bag') then
    raise exception 'Listing type must be regular or surprise_bag';
  end if;
  if normalized_listing_type = 'surprise_bag' then
    if p_contents_summary is null or length(btrim(p_contents_summary)) = 0 or length(btrim(p_contents_summary)) > 500 then
      raise exception 'Enter a surprise bag contents summary between 1 and 500 characters';
    end if;
    if p_original_value is null or p_original_value < p_price then
      raise exception 'Surprise bag original value must be at least the flat selling price';
    end if;
    if p_taste_available then
      raise exception 'Surprise bags cannot offer tasting';
    end if;
  end if;
  if p_photo_path is not null then
    if strpos(p_photo_path, seller_id::text || '/') <> 1 then
      raise exception 'Listing photos must be stored in a folder named with the seller user id';
    end if;
    if lower(p_photo_path) !~ '[.](jpg|jpeg|png|webp)$'
      or p_photo_path ~ '[[:space:]]' then
      raise exception 'Listing photo must be a JPG, PNG or WebP image';
    end if;
  end if;

  insert into public.listings (
    seller_id, title, quantity, price, prepared_at, consume_by,
    pickup_deadline, allergens, taste_available, photo_path, food_type,
    listing_type, contents_summary, original_value
  ) values (
    seller_id, btrim(p_title), p_quantity, p_price, p_prepared_at, p_consume_by,
    p_pickup_deadline,
    array(
      select btrim(input.allergen)
      from unnest(coalesce(p_allergens, '{}'::text[])) as input(allergen)
      where input.allergen is not null and btrim(input.allergen) <> ''
    ),
    case when normalized_listing_type = 'surprise_bag' then false else p_taste_available end,
    p_photo_path,
    normalized_food_type,
    normalized_listing_type,
    case when normalized_listing_type = 'surprise_bag' then btrim(p_contents_summary) else null end,
    case when normalized_listing_type = 'surprise_bag' then p_original_value else null end
  )
  returning * into created_listing;

  return created_listing;
end;
$$;

drop function if exists public.calculate_listing_price(integer, timestamptz, timestamptz, timestamptz);
drop function if exists public.calculate_listing_price(integer, timestamptz, timestamptz, timestamptz, text);

create or replace function public.calculate_listing_price(
  p_price integer,
  p_created_at timestamptz,
  p_pickup_deadline timestamptz,
  p_at timestamptz,
  p_listing_type text
)
returns integer
language sql
immutable
as $$
  select case
    when p_listing_type = 'surprise_bag' then p_price
    else (
      with discount_progress as (
        select case
          when p_pickup_deadline <= p_created_at then 1::numeric
          else greatest(
            0::numeric,
            least(
              1::numeric,
              extract(epoch from (p_at - p_created_at))
              / extract(epoch from (p_pickup_deadline - p_created_at))
            )
          )
        end as progress
      )
      select round(p_price * (1 - (30 + progress * 20) / 100))::integer
      from discount_progress
    )
  end;
$$;

create or replace function public.enforce_demo_booking_rules()
returns trigger
language plpgsql
as $$
declare
  deadline timestamptz;
  available_for_taste boolean;
  listing_type text;
  taste_bookings_today integer;
begin
  if new.status = 'reserved' then
    select pickup_deadline, taste_available, listing_type
    into deadline, available_for_taste, listing_type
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
      if listing_type = 'surprise_bag' then
        raise exception 'Surprise bags cannot offer tasting';
      end if;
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

create or replace function public.reserve_listing(
  p_listing_id uuid,
  p_wants_taste boolean
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_customer_id uuid := auth.uid();
  customer_role text;
  listing public.listings;
  reserved_booking public.bookings;
  pickup_code text;
  reservation_time timestamptz := now();
  expires_at timestamptz;
  taste_bookings_today integer;
  locked_price integer;
  code_attempt integer;
begin
  if v_customer_id is null then
    raise exception 'Sign in as a customer to reserve food';
  end if;

  select role into customer_role
  from public.profiles
  where id = v_customer_id
  for update;
  if customer_role is distinct from 'customer' then
    raise exception 'Only a customer can reserve food';
  end if;
  if p_wants_taste is null then
    raise exception 'Taste preference must be specified';
  end if;

  perform public.expire_bookings();

  select available_listing.* into listing
  from public.listings as available_listing
  where available_listing.id = p_listing_id
  for update;

  if not found then
    raise exception 'This listing is no longer available';
  end if;
  if listing.consume_by <= reservation_time then
    raise exception 'This listing is no longer available';
  end if;
  if listing.pickup_deadline <= reservation_time then
    raise exception 'The pickup deadline has passed';
  end if;
  if listing.quantity < 1 then
    raise exception 'No portions are left to reserve';
  end if;
  if listing.listing_type = 'surprise_bag' and p_wants_taste then
    raise exception 'Surprise bags cannot offer tasting';
  end if;
  if p_wants_taste and not listing.taste_available then
    raise exception 'Tasting is not available for this listing';
  end if;

  if p_wants_taste then
    select count(*) into taste_bookings_today
    from public.bookings as existing_booking
    where existing_booking.customer_id = v_customer_id
      and existing_booking.wants_taste
      and (existing_booking.created_at at time zone 'Asia/Kolkata')::date =
          (reservation_time at time zone 'Asia/Kolkata')::date;
    if taste_bookings_today >= 2 then
      raise exception 'Daily taste booking limit reached (2 per customer, India time)';
    end if;
  end if;

  locked_price := public.calculate_listing_price(
    listing.price,
    listing.created_at,
    listing.pickup_deadline,
    reservation_time,
    listing.listing_type
  );
  expires_at := least(reservation_time + interval '20 minutes', listing.pickup_deadline);

  update public.listings
  set quantity = quantity - 1
  where id = listing.id and quantity > 0;
  if not found then
    raise exception 'No portions are left to reserve';
  end if;

  for code_attempt in 1..20 loop
    pickup_code := lpad(floor(random() * 1000000)::integer::text, 6, '0');
    begin
      insert into public.bookings (
        listing_id, customer_id, pickup_code, locked_price, token_amount,
        listing_title, wants_taste, status, created_at, expires_at
      ) values (
        listing.id, v_customer_id, pickup_code, locked_price, 10,
        listing.title, p_wants_taste, 'reserved', reservation_time, expires_at
      )
      returning * into reserved_booking;
      return reserved_booking;
    exception when unique_violation then
      if code_attempt = 20 then
        raise exception 'Could not generate a unique pickup code. Please try again.';
      end if;
    end;
  end loop;

  raise exception 'Could not create the reservation';
end;
$$;

revoke all on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean) from public;
revoke all on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean, text) from public;
revoke all on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean, text, text) from public;
revoke all on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean, text, text, text, text, integer) from public;
grant execute on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean, text, text, text, text, integer) to authenticated;

revoke all on function public.calculate_listing_price(integer, timestamptz, timestamptz, timestamptz) from public;
revoke all on function public.calculate_listing_price(integer, timestamptz, timestamptz, timestamptz, text) from public;
grant execute on function public.calculate_listing_price(integer, timestamptz, timestamptz, timestamptz, text) to anon, authenticated;

notify pgrst, 'reload schema';
