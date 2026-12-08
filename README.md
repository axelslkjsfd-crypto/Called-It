# Called It

Make friend bets official: propose a bet in a private group, lock the terms when it's accepted,
settle the result (with a group vote if it's disputed), and keep track of who owes who.

**Live app:** https://called-it-taupe.vercel.app

The app never holds or moves money. "Pay with Venmo" only opens Venmo with the amount filled in.

Made for MIS325.

## Stack

- Next.js (App Router), TypeScript, Tailwind
- Supabase: login, Postgres with Row Level Security, photo storage
- Vercel hosting

## Run it yourself

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Supabase project URL and publishable key.
3. In Supabase's SQL Editor, run each file in `supabase/migrations/` in order.
4. `npm run dev`

`supabase/seed_demo.sql` adds demo data.
