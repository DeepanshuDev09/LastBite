# LastBite

LastBite helps neighbourhood kitchens share fresh surplus meals with customers and local NGOs. The app uses React, Vite, and Supabase Auth/Postgres.

## Start locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `WEBSITE_LINK`. The website link is the confirmation-email redirect URL. Never use a service-role or secret key in the browser.
3. Run `npm run dev` and open the local URL. Restart Vite after changing environment values.

## Supabase setup

1. In Supabase **Authentication → Providers**, enable Email sign-in. Choose whether email confirmation is required for your project. Add the exact `WEBSITE_LINK` value to **Authentication → URL Configuration → Redirect URLs**.
2. In the SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql). It creates Auth-linked profiles, role-scoped RLS, `public.create_listing`, and the transactional reservation/expiry functions.
3. Configure `.env.local`, then sign up through the app as a customer or seller. Seller signup requires a shop name and FSSAI number. The database creates the profile from the Auth signup metadata; the role cannot be changed through the app.
4. To provision the NGO account, create its email/password user in **Authentication → Users**. Do not set `role=ngo` in user metadata. Replace `ngo@example.com` in [`supabase/seed.sql`](./supabase/seed.sql) with that account's email, then run the seed SQL. It promotes only that Auth-linked profile to NGO.

For existing Milestone 1/2 databases, rerun `schema.sql` to migrate listing, booking, and donation ownership references to profiles. Legacy demo user rows remain locked from client access; listings without a real seller profile are excluded from Browse.

If login reports that `public.profiles` is missing from the schema cache, run the full `supabase/schema.sql` in the SQL Editor. It creates/backfills profiles and requests a PostgREST schema-cache reload. If the table already exists, the SQL Editor can run `NOTIFY pgrst, 'reload schema';` by itself.

Customer bookings are stored in Supabase. `reserve_listing` locks a listing row, validates current stock and rules, decrements quantity, and creates the booking in one transaction. `expire_bookings` expires timed-out holds and restores each reserved portion only once. Browse, listing detail, booking pages, and seller reservations run expiry before loading/reserving. Sellers can complete or decline their own reservations through `set_booking_status`; a decline restores stock. Listing quantity is the remaining stock count.

Food photography uses Unsplash image URLs under the [Unsplash License](https://unsplash.com/license); the UI falls back to a coloured image surface if a photo cannot load.

## Listing validation

The browser calls `public.create_listing` without a seller ID. The function derives ownership from `auth.uid()`, checks the caller's seller profile, and validates the listing rules before writing. Direct inserts are not granted to browser roles. Sellers can read, update, and delete only their own listings; customers can read only safe listings.

The server checks a non-empty food name (up to 120 characters), positive whole portions, a whole-rupee price of at least ₹40, a prepared time that is not in the future, a future pickup deadline and consume-by time, and consume-by at least one hour after pickup. These checks also run on listing updates.

## Manual test cases

1. **Customer cannot open seller pages:** create and log in as a customer, then visit `/seller`, `/seller/listings`, and `/seller/listings/new` directly. Each path must redirect to `/customer`; seller navigation and forms must not appear.
2. **Customer cannot create a listing:** while signed in as a customer, attempt the SQL RPC test below using that customer's Auth UUID. It must report `Only a seller can create a listing`. A direct insert into `public.listings` must be denied to browser roles.
3. **Seller can create a listing:** sign in as a seller, create a valid listing, and confirm it appears in **My listings** and customer Browse.
4. **Invalid listing is rejected:** as a seller, try price ₹39, quantity 0, a past pickup deadline, a future prepared time, or consume-by less than one hour after pickup. The form/database must report an error and no listing should be added.
5. **Seller ownership is isolated:** log in as Seller A and confirm their own listings appear in **My listings**. A seller cannot update or delete Seller B's rows; matching another seller's listing ID in an update/delete affects zero rows under RLS.
6. **NGO signup is blocked:** customer/seller signup are the only options. NGO access works only for the account provisioned through the Supabase dashboard and seed step.
7. **Customer booking and allergens:** sign in as a customer, open a listing, confirm allergens are visible before the reserve button, then reserve. Confirm the booking shows a unique six-digit pickup code, locked price, expiry, and a clearly labelled mock ₹10 token. No real payment is taken.
8. **Last-unit concurrency:** create a listing with quantity 1 and sign in as two different customers in separate browser sessions. Have both reserve that listing at nearly the same time. Exactly one reservation succeeds; the other receives a stock/availability error. Confirm the booking table has one new reserved row and the listing quantity is 0. Refresh Browse; the sold-out listing must not appear.
9. **Expiry/restock once:** reserve one portion and wait until its hold expires (up to 20 minutes, or sooner if pickup deadline arrives). Load My Bookings to trigger expiry. The booking should be `expired`, the UI should explain mock-token forfeiture for a no-show, and quantity should increase by one. Reload My Bookings/Browse several times; the status and quantity must not change again.
10. **Taste limit:** make two taste reservations for the same customer on the same India-time day. A third taste reservation must be rejected with the daily limit error.
11. **Seller reservation controls:** sign in as the listing's seller and confirm its database-backed reservation appears in **Reservations**. Completing a booking consumes the reserved unit; declining it restores one unit. A different seller must not see or change that booking.

Use this SQL to verify that a customer role cannot invoke listing creation. Replace the UUID, then run the whole block in the Supabase SQL Editor:

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'CUSTOMER_AUTH_UUID', true);
do $$
begin
  perform public.create_listing(
    'Customer must not create',
    1,
    100,
    now() - interval '10 minutes',
    now() + interval '4 hours',
    now() + interval '1 hour',
    '{}'::text[],
    false
  );
  raise exception 'TEST FAILED: customer created a listing';
exception
  when raise_exception then
    if sqlerrm = 'Only a seller can create a listing' then
      raise notice 'PASS: customer listing creation was rejected';
    else
      raise;
    end if;
end;
$$;
rollback;
```

To inspect reservation/restock results in the SQL Editor:

```sql
select id, title, quantity
from public.listings
order by created_at desc
limit 10;

select id, listing_title, status, pickup_code, token_amount, locked_price, expires_at
from public.bookings
order by created_at desc
limit 10;
```

See [`docs/RULES.md`](./docs/RULES.md) for the business rules.
