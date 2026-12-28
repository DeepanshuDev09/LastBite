# LastBite

LastBite helps neighbourhood kitchens share fresh surplus meals with customers and local NGOs. The app uses React, Vite, and Supabase Auth/Postgres.

## Start locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `WEBSITE_LINK`. The website link is the confirmation-email redirect URL. Never use a service-role or secret key in the browser.
3. Run `npm run dev` and open the local URL. Restart Vite after changing environment values.

## Supabase setup

1. In Supabase **Authentication → Providers**, enable Email sign-in. Choose whether email confirmation is required for your project. Add the exact `WEBSITE_LINK` value to **Authentication → URL Configuration → Redirect URLs**.
2. In the SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql). It creates Auth-linked profiles, role-scoped RLS, `public.create_listing`, and the transactional reservation, expiry, pricing, and pickup-verification functions.
3. Configure `.env.local`, then sign up through the app as a customer or seller. Seller signup requires a shop name and FSSAI number. The database creates the profile from the Auth signup metadata; the role cannot be changed through the app.
4. Run [`supabase/migrations/001_listing_photos.sql`](./supabase/migrations/001_listing_photos.sql) in the Supabase SQL Editor. It creates the public `listing-photos` Storage bucket, size/MIME limits, ownership RLS policies, the listing `photo_path` column, and the updated `create_listing` function.
5. Run [`supabase/migrations/002_listing_food_type.sql`](./supabase/migrations/002_listing_food_type.sql). It adds the listing `food_type` field, safely sets old listings to `not specified`, validates seller choices, and replaces `create_listing` with the new 10-parameter signature.
6. Run [`supabase/migrations/003_surprise_bag_listings.sql`](./supabase/migrations/003_surprise_bag_listings.sql). It adds regular/surprise-bag listing types, bag contents and original value, flat surprise-bag pricing, and tasting restrictions.
7. Run [`supabase/migrations/004_customer_ratings.sql`](./supabase/migrations/004_customer_ratings.sql). It adds one-time completed-booking ratings, optional complaint/comment data, anonymous seller rating views, and a 30-day freshness complaint flag.
8. Run [`supabase/migrations/005_real_dashboard_metrics.sql`](./supabase/migrations/005_real_dashboard_metrics.sql). It adds role-scoped dashboard metrics calculated from completed bookings and collected donations.
9. Run [`supabase/migrations/006_seller_shop_locations.sql`](./supabase/migrations/006_seller_shop_locations.sql). It adds seller shop coordinates and role-checked location functions used by the OpenStreetMap browse map. Sellers set their pin under **Shop location**; customer location is used only in the current browser session for distance sorting and is not stored.
10. To provision the NGO account, create its email/password user in **Authentication → Users**. Do not set `role=ngo` in user metadata. Replace `ngo@example.com` in [`supabase/seed.sql`](./supabase/seed.sql) with that account's email, then run the seed SQL. It promotes only that Auth-linked profile to NGO and creates a 10-minute price-demo listing for the first seller profile.

For existing Milestone 1/2 databases, rerun `schema.sql` to migrate listing, booking, and donation ownership references to profiles. Legacy demo user rows remain locked from client access; listings without a real seller profile are excluded from Browse.

If login reports that `public.profiles` is missing from the schema cache, run the full `supabase/schema.sql` in the SQL Editor. It creates/backfills profiles and requests a PostgREST schema-cache reload. If the table already exists, the SQL Editor can run `NOTIFY pgrst, 'reload schema';` by itself.

Customer bookings are stored in Supabase. `reserve_listing` locks a listing row, validates current stock and rules, calculates and stores the locked price, decrements quantity, and creates the booking in one transaction. `expire_bookings` expires timed-out holds and restores each reserved portion only once. Browse, listing detail, booking pages, and seller reservations run expiry before loading/reserving. Sellers complete reservations through the ownership-checked `verify_pickup_code` function. Taste decisions use `decline_taste_booking` to record the reason, mark the mock-token refund, and restore stock once; ordinary declines use `set_booking_status`. Listing quantity is the remaining stock count.

Guests can browse active listings and view their details at `/browse` without an account. Guest pages are read-only; reservations and all role areas still require the appropriate signed-in account.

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
8. **Double-click and last-unit concurrency:** with at least 2 portions available, double-click **Reserve** once in one customer tab. Only one booking should be created and quantity should decrease by one. Then create a listing with quantity 1 and have two different customers in separate browser sessions reserve at nearly the same time. Exactly one reservation succeeds; the other receives a stock/availability error. Confirm there is one new reserved row and quantity is 0; the sold-out listing must not appear in Browse.
9. **Expiry/restock once:** reserve one portion and wait until its hold expires (up to 20 minutes, or sooner if pickup deadline arrives). Load My Bookings to trigger expiry. The booking should be `expired`, the UI should explain mock-token forfeiture for a no-show, and quantity should increase by one. Trigger two authenticated loads at the same time immediately after expiry, then reload My Bookings/Browse several times; status must remain `expired` and quantity must only increase once. After pickup closes, confirm that restored portion appears for NGO donation while still before consume-by.
10. **Taste limit:** make two taste reservations for the same customer on the same India-time day. A third taste reservation must be rejected with the daily limit error, without reducing listing quantity or creating a booking.
11. **Seller reservation controls:** sign in as the listing's seller and confirm its database-backed reservation appears in **Reservations**. Complete through **Verify pickup** with its valid code; this consumes the reserved unit. Declining through **Reservations** restores one unit. A different seller must not see or change that booking.
12. **Price demo:** run `supabase/seed.sql` after provisioning the NGO and creating at least one seller profile, then open the `10-minute price demo` listing. Its formula values are ₹140 at creation (30% off ₹200), ₹120 at 5 minutes (40% off), and ₹100 at the 10-minute deadline (50% off; the listing is no longer reservable at that boundary). Reserve around minute 5 and confirm the booking's `locked_price` is ₹120; the saved booking price must remain ₹120 even as the on-screen listing price continues to fall.
13. **Pickup code verification:** as the listing's seller, enter a valid active code in **Verify pickup**. Confirm the listing title, locked price, ₹10 mock token, and balance (`locked_price - token_amount`) appear before completion. Complete it and confirm the booking status is `completed`. Try a wrong code, that used code, an expired code, and a code belonging to another seller; each must be rejected, must not change another booking, and must not expose another seller's booking.
14. **Guest browsing:** while signed out, use **Visit as guest** from the landing page or either customer/seller signup form. `/browse` and listing details should load, while reserve controls are replaced with login/signup links. Direct visits to `/customer`, `/seller`, and `/ngo` must still require login and the matching role.
15. **Taste decision near the deadline:** reserve a taste-enabled listing whose pickup deadline is a few minutes away. Before the deadline/hold expiry, decline it with a reason; confirm `token_refunded` is true, the reason is saved, quantity increases once, and the portion appears in Browse only while pickup remains open. In a separate run, let the hold reach its deadline; it should expire (token forfeited), restore quantity once, and become NGO-eligible rather than browseable.
16. **NGO claim:** with unsold stock after pickup closes and before consume_by, confirm it appears on Donations. Claim it and confirm one pending claim records the quantity while listing stock becomes zero. Mark it collected; repeat the claim/collection action or use a second session and confirm no duplicate claim or collection is created. Confirm stock released after the deadline also appears as a donation candidate.
17. **Past consume-by:** let a test listing pass its consume-by time. It must be absent from customer Browse and NGO candidates, and an NGO claim attempt must fail with a food-safety error.

Verify the database price calculation against expected values:

```sql
select
  public.calculate_listing_price(
    200,
    '2026-01-01 00:00:00+00'::timestamptz,
    '2026-01-01 00:10:00+00'::timestamptz,
    '2026-01-01 00:00:00+00'::timestamptz
  ) as at_start, -- 140
  public.calculate_listing_price(
    200,
    '2026-01-01 00:00:00+00'::timestamptz,
    '2026-01-01 00:10:00+00'::timestamptz,
    '2026-01-01 00:05:00+00'::timestamptz
  ) as at_five_minutes, -- 120
  public.calculate_listing_price(
    200,
    '2026-01-01 00:00:00+00'::timestamptz,
    '2026-01-01 00:10:00+00'::timestamptz,
    '2026-01-01 00:10:00+00'::timestamptz
  ) as at_deadline; -- 100
```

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
