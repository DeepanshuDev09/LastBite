insert into public.users (id, name, phone, role, fssai_number) values
  ('10000000-0000-4000-8000-000000000001', 'Maya''s Kitchen', '9000000001', 'seller', '11223344556677'),
  ('10000000-0000-4000-8000-000000000002', 'Aarav', '9000000002', 'customer', null),
  ('10000000-0000-4000-8000-000000000003', 'Diya', '9000000003', 'customer', null),
  ('10000000-0000-4000-8000-000000000004', 'ShareShelf NGO', '9000000004', 'ngo', null)
on conflict (id) do update set
  name = excluded.name,
  phone = excluded.phone,
  role = excluded.role,
  fssai_number = excluded.fssai_number;

insert into public.listings (
  id, seller_id, title, quantity, price, created_at, prepared_at,
  consume_by, pickup_deadline, allergens, taste_available
) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Paneer tikka lunch bowl', 6, 180, now(), now() - interval '1 hour', now() + interval '5 hours', now() + interval '1 hour', array['dairy'], true),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Fresh masala dosa pack', 4, 120, now(), now() - interval '45 minutes', now() + interval '6 hours', now() + interval '2 hours', array['gluten'], true),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'Seasonal veg pulao', 8, 150, now(), now() - interval '30 minutes', now() + interval '7 hours', now() + interval '3 hours', '{}'::text[], false),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'Chocolate banana loaf', 3, 100, now(), now() - interval '20 minutes', now() + interval '8 hours', now() + interval '4 hours', array['gluten', 'dairy'], true),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'Homestyle rajma chawal', 5, 160, now(), now() - interval '15 minutes', now() + interval '9 hours', now() + interval '5 hours', '{}'::text[], false)
on conflict (id) do update set
  seller_id = excluded.seller_id,
  title = excluded.title,
  quantity = excluded.quantity,
  price = excluded.price,
  created_at = excluded.created_at,
  prepared_at = excluded.prepared_at,
  consume_by = excluded.consume_by,
  pickup_deadline = excluded.pickup_deadline,
  allergens = excluded.allergens,
  taste_available = excluded.taste_available;
