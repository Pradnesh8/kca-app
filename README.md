# Kamothe Cricket Association

Phase 0, Phase 1 and Phase 2 implementation for the KCA player and seasonal tournament registry.

## What is implemented

- Responsive public site with home, news, committee and contact pages.
- Full mobile OTP sign-in with an OTP confirmation screen.
- Player registration with date-of-birth validation, consent, private document upload, progress states and payment history.
- Supabase browser/server helpers, session-refresh proxy and server-controlled mutations.
- Razorpay order creation plus signature-verified, idempotent webhook processing; an admin-only offline-payment endpoint is included for cash or bank transfers.
- Admin review API which issues a permanent KCA ID only after a paid application is verified.
- Printable KCA card with a QR code and a privacy-safe public KCA ID verification page.
- Phase 0 schema plus Phase 2 RLS hardening, audit events, payment ownership and private Storage policies.

Team roster, seasonal KPL entry and the visual admin dashboard are reserved for Phases 3–5.

## Run locally

1. Install Node.js 20+ and pnpm.
2. Copy `.env.example` to `.env.local` and add Supabase values to enable real OTP and registration APIs. Without them, the sign-in flow opens a local preview dashboard.
3. Run `pnpm install` and `pnpm dev`.
4. Open `http://localhost:3000`.

Apply the SQL migrations in order: `supabase/migrations/0001_initial_schema.sql`, then `supabase/migrations/0002_phase_2_player_registry.sql`. Create the `player-documents` Storage bucket and keep it private.

For live payment testing, add Razorpay test-mode keys and configure a webhook for `POST /api/payments/razorpay/webhook`. Payment success redirects are never trusted: only the verified webhook marks a payment paid and moves a player to review.

To bootstrap the first administrator, create and verify the account through Supabase Auth, then assign the role from the SQL editor (never from the browser):

```sql
update public.profiles set role = 'admin' where mobile = '+91XXXXXXXXXX';
```
