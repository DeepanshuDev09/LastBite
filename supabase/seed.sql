-- Create the NGO account in Supabase Auth first, then replace this email.
do $$
declare
  ngo_email text := 'ngo@example.com';
  ngo_user_id uuid;
begin
  select id into ngo_user_id
  from auth.users
  where email = ngo_email;

  if ngo_user_id is null then
    raise exception 'Create the NGO auth user and set ngo_email in supabase/seed.sql before running this seed';
  end if;

  update public.profiles
  set display_name = 'ShareShelf NGO',
      role = 'ngo',
      shop_name = null,
      fssai_number = null
  where id = ngo_user_id;

  if not found then
    raise exception 'No profile exists for the NGO auth user';
  end if;
end;
$$;

do $$
declare
  demo_seller_id uuid;
begin
  select id into demo_seller_id
  from public.profiles
  where role = 'seller'
  order by created_at
  limit 1;

  if demo_seller_id is null then
    raise notice 'No seller profile found; create a seller account and rerun this seed to add the price demo listing';
  else
    insert into public.listings (
      seller_id, title, quantity, price, prepared_at, consume_by,
      pickup_deadline, allergens, taste_available
    )
    select
      demo_seller_id, '10-minute price demo', 5, 200, now(),
      now() + interval '70 minutes', now() + interval '10 minutes',
      array['dairy']::text[], false
    where not exists (
      select 1
      from public.listings
      where seller_id = demo_seller_id
        and title = '10-minute price demo'
        and pickup_deadline > now()
    );
  end if;
end;
$$;
