alter table public.profiles
  add column if not exists shop_latitude double precision,
  add column if not exists shop_longitude double precision;

alter table public.profiles
  drop constraint if exists profiles_shop_location_coordinates_check;

alter table public.profiles
  add constraint profiles_shop_location_coordinates_check
  check (
    (shop_latitude is null and shop_longitude is null)
    or (
      shop_latitude is not null
      and shop_longitude is not null
      and shop_latitude between -90 and 90
      and shop_longitude between -180 and 180
    )
  );

create or replace function public.set_seller_shop_location(
  p_latitude double precision,
  p_longitude double precision
)
returns table (
  shop_latitude double precision,
  shop_longitude double precision
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_seller_profile(auth.uid()) then
    raise exception 'Only a seller can update a shop location';
  end if;
  if (p_latitude is null) <> (p_longitude is null) then
    raise exception 'Provide both map coordinates or clear both';
  end if;
  if p_latitude is not null and (
    p_latitude not between -90 and 90
    or p_longitude not between -180 and 180
  ) then
    raise exception 'Shop coordinates are outside the valid map range';
  end if;

  update public.profiles as seller
  set shop_latitude = p_latitude,
      shop_longitude = p_longitude
  where seller.id = auth.uid()
  returning seller.shop_latitude, seller.shop_longitude
  into shop_latitude, shop_longitude;

  return next;
end;
$$;

create or replace function public.get_available_seller_listings()
returns table (
  seller_id uuid,
  shop_name text,
  shop_latitude double precision,
  shop_longitude double precision,
  listing_id uuid,
  listing_title text,
  quantity integer
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    seller.id,
    seller.shop_name,
    seller.shop_latitude,
    seller.shop_longitude,
    listing.id,
    listing.title,
    listing.quantity
  from public.listings as listing
  join public.profiles as seller on seller.id = listing.seller_id
  where seller.role = 'seller'
    and seller.shop_latitude is not null
    and seller.shop_longitude is not null
    and listing.quantity > 0
    and listing.pickup_deadline > now()
    and listing.consume_by > now();
$$;

revoke all on function public.set_seller_shop_location(double precision, double precision) from public;
revoke all on function public.get_available_seller_listings() from public;
grant execute on function public.set_seller_shop_location(double precision, double precision) to authenticated;
grant execute on function public.get_available_seller_listings() to anon, authenticated;

notify pgrst, 'reload schema';
