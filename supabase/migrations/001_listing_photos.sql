create extension if not exists pgcrypto;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-photos',
  'listing-photos',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

alter table public.listings
  add column if not exists photo_path text;

alter table public.listings drop constraint if exists listings_photo_path_format_check;
alter table public.listings
  add constraint listings_photo_path_format_check
  check (
    photo_path is null
    or (
      photo_path !~ '[[:space:]]'
      and photo_path ~ '^[^/]+/[^/]+[.](jpg|jpeg|png|webp)$'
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

create or replace function public.create_listing(
  p_title text,
  p_quantity integer,
  p_price integer,
  p_prepared_at timestamptz,
  p_consume_by timestamptz,
  p_pickup_deadline timestamptz,
  p_allergens text[],
  p_taste_available boolean,
  p_photo_path text default null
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
    pickup_deadline, allergens, taste_available, photo_path
  ) values (
    seller_id, btrim(p_title), p_quantity, p_price, p_prepared_at, p_consume_by,
    p_pickup_deadline,
    array(
      select btrim(input.allergen)
      from unnest(coalesce(p_allergens, '{}'::text[])) as input(allergen)
      where input.allergen is not null and btrim(input.allergen) <> ''
    ),
    p_taste_available,
    p_photo_path
  )
  returning * into created_listing;

  return created_listing;
end;
$$;

drop policy if exists "Listing photos are publicly readable" on storage.objects;
drop policy if exists "Sellers upload listing photos" on storage.objects;
drop policy if exists "Sellers update their listing photos" on storage.objects;
drop policy if exists "Sellers delete their listing photos" on storage.objects;

create policy "Listing photos are publicly readable"
on storage.objects for select
to public
using (bucket_id = 'listing-photos');

create policy "Sellers upload listing photos"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'seller'
  )
);

create policy "Sellers update their listing photos"
on storage.objects for update
to authenticated
using (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'seller'
  )
)
with check (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'seller'
  )
);

create policy "Sellers delete their listing photos"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'seller'
  )
);

revoke all on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean) from public;
revoke all on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean, text) from public;
grant execute on function public.create_listing(text, integer, integer, timestamptz, timestamptz, timestamptz, text[], boolean, text) to authenticated;

notify pgrst, 'reload schema';
