create or replace function public.get_customer_dashboard_metrics()
returns table (
  meals_purchased bigint,
  savings bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_customer_id uuid := auth.uid();
begin
  if v_customer_id is null
    or not exists (
      select 1 from public.profiles
      where id = v_customer_id and role = 'customer'
    ) then
    raise exception 'Only a customer can view customer dashboard metrics';
  end if;

  return query
  select
    count(*)::bigint,
    coalesce(sum(greatest(coalesce(listing.original_value, listing.price) - booking.locked_price, 0)), 0)::bigint
  from public.bookings booking
  join public.listings listing on listing.id = booking.listing_id
  where booking.customer_id = v_customer_id
    and booking.status = 'completed';
end;
$$;

create or replace function public.get_seller_dashboard_metrics()
returns table (
  listing_count bigint,
  meals_sold bigint,
  meals_donated bigint,
  revenue bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_seller_id uuid := auth.uid();
begin
  if v_seller_id is null or not public.is_seller_profile(v_seller_id) then
    raise exception 'Only a seller can view seller dashboard metrics';
  end if;

  return query
  select
    (select count(*) from public.listings listing where listing.seller_id = v_seller_id)::bigint,
    (select count(*) from public.bookings booking
      join public.listings listing on listing.id = booking.listing_id
      where listing.seller_id = v_seller_id and booking.status = 'completed')::bigint,
    coalesce((select sum(donation.quantity) from public.donations donation
      join public.listings listing on listing.id = donation.listing_id
      where listing.seller_id = v_seller_id and donation.status = 'collected'), 0)::bigint,
    coalesce((select sum(booking.locked_price) from public.bookings booking
      join public.listings listing on listing.id = booking.listing_id
      where listing.seller_id = v_seller_id and booking.status = 'completed'), 0)::bigint;
end;
$$;

revoke all on function public.get_customer_dashboard_metrics() from public;
revoke all on function public.get_seller_dashboard_metrics() from public;
grant execute on function public.get_customer_dashboard_metrics() to authenticated;
grant execute on function public.get_seller_dashboard_metrics() to authenticated;

notify pgrst, 'reload schema';
