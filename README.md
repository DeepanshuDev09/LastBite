# LastBite

Neighbourhood surplus food marketplace demo built with React, Vite, and Supabase. The demo includes seeded seller/customer/NGO switching, discounted listings, taste-before-pay reservations, and donation-safe food visibility. Booking interactions are kept in browser storage; the Supabase client is read-only.

## Start locally

1. Install dependencies with `npm install`.
2. For a live Supabase project, copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and the public anon/publishable key. Leave both blank to use the built-in demo listings.
3. Run `npm run dev` and open the local URL.

## Set up Supabase

In the Supabase SQL Editor, run `supabase/schema.sql`, then `supabase/seed.sql`. The schema intentionally grants the browser read access only; there are no direct client write policies. Demo data is not suitable for production.

See [docs/RULES.md](docs/RULES.md) for the business rules.
