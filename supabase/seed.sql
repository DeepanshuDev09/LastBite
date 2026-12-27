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
