# LastBite rules

- Sign in with Supabase Auth using email and password.
- Self-service signup is for customers and sellers. Sellers provide a shop name and FSSAI number.
- NGO accounts are provisioned by an administrator; users cannot change their profile role.
- Profiles use the same UUID as `auth.users.id`.
- `/customer`, `/seller`, and `/ngo` areas require a matching signed-in role.
- Listing creation runs through `public.create_listing`; the seller ID comes from `auth.uid()`.
- Sellers can manage only their own listings. Customers cannot create listings.
- Money is in whole rupees. One booking = 1 unit. Token = ₹10, part of the price.
- Listing price must be at least ₹40.
- Discount is 30% at listing time, rising evenly to 50% at pickup_deadline.
- consume_by is at least 1 hour after pickup_deadline.
- A booking holds for 20 minutes, never past pickup_deadline.
- Max 2 taste bookings per customer per day (India time).
- Booking status: reserved, completed, declined, expired.
- Food past consume_by is never shown or donated.
