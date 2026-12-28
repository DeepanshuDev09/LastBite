create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  complaint_type text check (complaint_type in ('freshness', 'quantity', 'taste', 'other')),
  comment text,
  created_at timestamptz not null default now(),
  check (comment is null or length(btrim(comment)) <= 1000),
  unique (booking_id)
);

alter table public.ratings drop constraint if exists ratings_complaint_type_is_not_null_check;

create table if not exists public.seller_flags (
  seller_id uuid primary key references public.profiles(id) on delete cascade,
  flagged boolean not null default false,
  freshness_complaints_30d integer not null default 0,
  freshness_customers_30d integer not null default 0,
  flagged_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists seller_flagged boolean not null default false;
alter table public.profiles add column if not exists seller_flagged_at timestamptz;

create index if not exists ratings_seller_created_idx
  on public.ratings(seller_id, created_at desc);
create index if not exists ratings_freshness_window_idx
  on public.ratings(seller_id, complaint_type, created_at)
  where complaint_type = 'freshness';

alter table public.ratings enable row level security;
alter table public.seller_flags enable row level security;
revoke all on public.ratings, public.seller_flags from anon, authenticated;

create or replace function public.recalculate_seller_freshness_flag(p_seller_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_customer_count integer;
  v_complaint_count integer;
  v_was_flagged boolean;
  v_flagged_at timestamptz;
begin
  select count(distinct r.customer_id), count(*)
  into v_customer_count, v_complaint_count
  from public.ratings r
  where r.seller_id = p_seller_id
    and r.complaint_type = 'freshness'
    and r.created_at >= now() - interval '30 days';

  select flagged, flagged_at
  into v_was_flagged, v_flagged_at
  from public.seller_flags
  where seller_id = p_seller_id;

  if v_customer_count >= 3 then
    insert into public.seller_flags (
      seller_id, flagged, freshness_complaints_30d,
      freshness_customers_30d, flagged_at, updated_at
    ) values (
      p_seller_id, true, coalesce(v_complaint_count, 0),
      coalesce(v_customer_count, 0), coalesce(v_flagged_at, now()), now()
    )
    on conflict (seller_id) do update
    set flagged = true,
        freshness_complaints_30d = excluded.freshness_complaints_30d,
        freshness_customers_30d = excluded.freshness_customers_30d,
        flagged_at = coalesce(v_flagged_at, now()),
        updated_at = now();

    update public.profiles
    set seller_flagged = true,
        seller_flagged_at = coalesce(seller_flagged_at, now())
    where id = p_seller_id;
  else
    insert into public.seller_flags (
      seller_id, flagged, freshness_complaints_30d,
      freshness_customers_30d, updated_at
    ) values (
      p_seller_id, false, coalesce(v_complaint_count, 0),
      coalesce(v_customer_count, 0), now()
    )
    on conflict (seller_id) do update
    set flagged = false,
        freshness_complaints_30d = excluded.freshness_complaints_30d,
        freshness_customers_30d = excluded.freshness_customers_30d,
        updated_at = now();

    update public.profiles
    set seller_flagged = false
    where id = p_seller_id;
  end if;
end;
$$;

create or replace function public.submit_booking_rating(
  p_booking_id uuid,
  p_rating integer,
  p_complaint_type text default null,
  p_comment text default null
)
returns public.ratings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_customer_id uuid := auth.uid();
  v_booking public.bookings;
  v_seller_id uuid;
  v_complaint_type text := lower(btrim(coalesce(p_complaint_type, '')));
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_rating public.ratings;
begin
  if v_customer_id is null then
    raise exception 'Sign in as a customer to submit a rating';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = v_customer_id and role = 'customer'
  ) then
    raise exception 'Only a customer can submit a rating';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5';
  end if;
  if v_complaint_type = '' then
    v_complaint_type := null;
  elsif v_complaint_type not in ('freshness', 'quantity', 'taste', 'other') then
    raise exception 'Complaint type must be freshness, quantity, taste, or other';
  end if;
  if v_comment is not null and length(v_comment) > 1000 then
    raise exception 'Comment must be 1000 characters or fewer';
  end if;

  select booking.* into v_booking
  from public.bookings booking
  where booking.id = p_booking_id
    and booking.customer_id = v_customer_id
  for update;

  if not found then
    raise exception 'Completed booking not found for this customer';
  end if;
  if v_booking.status <> 'completed' then
    raise exception 'You can rate only a completed booking';
  end if;
  if exists (select 1 from public.ratings where booking_id = p_booking_id) then
    raise exception 'This booking has already been rated';
  end if;

  select listing.seller_id
  into v_seller_id
  from public.listings listing
  where listing.id = v_booking.listing_id;

  insert into public.ratings (
    booking_id, customer_id, seller_id, rating, complaint_type, comment
  ) values (
    p_booking_id, v_customer_id, v_seller_id, p_rating,
    v_complaint_type, v_comment
  )
  returning * into v_rating;

  perform public.recalculate_seller_freshness_flag(v_seller_id);
  return v_rating;
end;
$$;

create or replace function public.submit_rating(
  p_booking_id uuid,
  p_rating integer,
  p_complaint_type text default null,
  p_comment text default null
)
returns public.ratings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  return public.submit_booking_rating(p_booking_id, p_rating, p_complaint_type, p_comment);
end;
$$;

create or replace function public.get_my_booking_rating(p_booking_id uuid)
returns table (
  id uuid,
  booking_id uuid,
  rating integer,
  complaint_type text,
  comment text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_customer_id uuid := auth.uid();
begin
  if v_customer_id is null then
    raise exception 'Sign in to view your rating';
  end if;
  return query
  select r.id, r.booking_id, r.rating, r.complaint_type, r.comment, r.created_at
  from public.ratings r
  where r.booking_id = p_booking_id
    and r.customer_id = v_customer_id;
end;
$$;

create or replace function public.get_seller_ratings(p_seller_id uuid default null)
returns table (
  id uuid,
  booking_id uuid,
  listing_title text,
  rating integer,
  complaint_type text,
  comment text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_seller_id uuid := coalesce(p_seller_id, auth.uid());
begin
  if v_seller_id is null
    or not public.is_seller_profile(v_seller_id)
    or auth.uid() is distinct from v_seller_id then
    raise exception 'Only the seller can view their ratings';
  end if;

  return query
  select r.id, r.booking_id, b.listing_title, r.rating,
         r.complaint_type, r.comment, r.created_at
  from public.ratings r
  join public.bookings b on b.id = r.booking_id
  where r.seller_id = v_seller_id
  order by r.created_at desc;
end;
$$;

create or replace function public.get_seller_rating_summary(p_seller_id uuid default null)
returns table (
  average_rating numeric,
  rating_count bigint,
  flagged boolean,
  flagged_at timestamptz,
  freshness_complaints_30d integer,
  freshness_customers_30d integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_seller_id uuid := coalesce(p_seller_id, auth.uid());
begin
  if v_seller_id is null
    or not public.is_seller_profile(v_seller_id)
    or auth.uid() is distinct from v_seller_id then
    raise exception 'Only the seller can view their rating summary';
  end if;

  perform public.recalculate_seller_freshness_flag(v_seller_id);

  return query
  select
    round(avg(r.rating)::numeric, 2) as average_rating,
    count(r.id) as rating_count,
    coalesce(sf.flagged, false) as flagged,
    sf.flagged_at,
    coalesce(sf.freshness_complaints_30d, 0),
    coalesce(sf.freshness_customers_30d, 0)
  from public.seller_flags sf
  left join public.ratings r
    on r.seller_id = v_seller_id
  where sf.seller_id = v_seller_id;
end;
$$;

revoke all on function public.recalculate_seller_freshness_flag(uuid) from public;
revoke all on function public.submit_booking_rating(uuid, integer, text, text) from public;
revoke all on function public.submit_rating(uuid, integer, text, text) from public;
revoke all on function public.get_my_booking_rating(uuid) from public;
revoke all on function public.get_seller_ratings(uuid) from public;
revoke all on function public.get_seller_rating_summary(uuid) from public;

grant execute on function public.submit_booking_rating(uuid, integer, text, text) to authenticated;
grant execute on function public.submit_rating(uuid, integer, text, text) to authenticated;
grant execute on function public.get_my_booking_rating(uuid) to authenticated;
grant execute on function public.get_seller_ratings(uuid) to authenticated;
grant execute on function public.get_seller_rating_summary(uuid) to authenticated;

notify pgrst, 'reload schema';
