# Kamothe Cricket Association — Phase-wise Build Plan

## Summary & recommended stack

Build a mobile-first responsive web application for one association, with permanent KCA player identities, captain-managed teams, seasonal KPL auction enrolment, admin verification, payments, and auditability.

- **Frontend/API:** Next.js (latest stable) + TypeScript + App Router + Tailwind CSS + shadcn/ui. It supports full Node deployment for application APIs and payment webhooks. [Next.js deployment docs](https://nextjs.org/docs/app/getting-started/deploying)
- **Data, auth, files:** Supabase: Postgres, mobile-OTP authentication, private Storage buckets, SQL migrations, and Row Level Security (RLS). RLS must protect every browser-accessible table and uploaded document. [Supabase RLS docs](https://supabase.com/docs/guides/database/postgres/row-level-security)
- **Forms/validation:** React Hook Form + Zod.
- **Payments:** Razorpay Standard Checkout, with signed server-side webhook verification; retain an admin-recorded cash/bank-transfer fallback. [Razorpay web payments docs](https://razorpay.com/docs/payments/payment-gateway/)
- **Deployment/operations:** Vercel for Next.js, managed Supabase project, Sentry error monitoring, and GitHub Actions for lint/type/test/build checks.
- **Testing:** Vitest for domain logic and Playwright for end-to-end user/admin journeys.

## Phase 0 — Product foundation

- Define association roles: `player`, `captain`, `admin`; an admin is a pre-approved account and cannot be self-assigned.
- Establish the permanent identity rule: only a verified player receives an immutable public KCA ID such as `KCA-000001`.
- Confirm that v1’s “KPL auction” is **auction enrolment and eligibility management**, not a live bidding/auctioneer system.
- Create the core data model: users, player profiles, verification reviews, private documents, teams, team memberships, seasons, tournament requirements, auction entries, payments, announcements, site settings, notifications, and immutable audit events.
- Write a privacy policy and consent screen. Never store a full Aadhaar number; use a protected document upload and, if necessary, only the last four digits for manual comparison. Retain private documents for two years after the player’s last active season, then purge them while retaining the non-sensitive player record.

## Phase 1 — Platform, access, and public site

- Scaffold the Next.js application, environment configuration, SQL migrations, design system, responsive navigation, and baseline accessibility.
- Implement mobile-number OTP sign-in, account session handling, role guards, and an admin bootstrap process.
- Build public pages: association home, registration entry point, news, committee details, contact details, and footer content managed by admins.
- Configure secure storage buckets for residence/identity proofs and tournament documents; allow only the document owner and authorized admins to access them.
- Add audit logging for sign-ins, role changes, player review decisions, payment status changes, team changes, and season configuration.

## Phase 2 — Player registry and KCA identity

- Build the player registration flow: first/last name, date of birth/age validation, mobile number, optional email, shirt size, primary category (`batter`, `bowler`, `all-rounder`), residence proof, consent, and registration fee.
- Support application states: `draft`, `submitted`, `payment_pending`, `under_review`, `needs_changes`, `verified`, `rejected`.
- Create Razorpay orders server-side, verify payment signatures and webhooks, record provider references idempotently, and support an admin-recorded offline payment with receipt/reference details.
- Build the player dashboard for profile edits, application status, private notifications, payment history, documents, and the verified digital KCA card.
- Generate a printable/downloadable card with a QR link to a privacy-safe public verification page that confirms KCA ID validity and player name only.

## Phase 3 — One-time team registration

- Allow only a verified player to become a captain and create a permanent association team after paying the configurable team registration fee.
- Let captains search and invite verified KCA players; a player must accept an invitation before becoming a team member.
- Prevent duplicate active membership unless an admin approves a transfer; preserve the historic team-membership record.
- Provide captain views for team profile, roster, invitations, payment status, and applicable season/auction entries.
- Give admins approval controls, roster visibility, team status management, and a read-only history of changes.

## Phase 4 — Seasonal KPL auction enrolment

- Let admins create a season with registration window, fees, eligibility rules, required documents, approved player categories, and shirt-size options.
- Let a logged-in verified player enrol in an open season, select or update their preferred playing category and shirt size, upload season-specific documents, and pay the season fee.
- Let admins review eligibility, approve/reject enrolments, export the final eligible-player list, and enable/close auction entry for each season.
- Provide players and captains a season dashboard showing eligibility, payment, document, and approval status.
- Keep the actual auction outcome outside v1; add it later as a separate module that consumes the approved player pool.

## Phase 5 — Admin operations, reporting, and launch readiness

- Deliver an admin dashboard for player/team/season queues, document review, payment reconciliation, announcements, committee/contact editing, and audit filtering by monthly, yearly, and all-time ranges.
- Add searchable tables, CSV exports for verified players, teams, season enrolments, and payments.
- Enforce server-side authorization for every mutation; never trust browser role claims or payment success redirects.
- Add rate limits for OTP, uploads, and payment initiation; validate uploads by type and size; use signed URLs for private proofs.
- Configure backups, secrets rotation, monitoring alerts, production environment variables, and an administrator runbook for verification, refunds, rejected payments, and document deletion.

## Key interfaces and acceptance tests

- Core server interfaces: registration submission, document upload, player-review decision, team invitation/acceptance, season enrolment, Razorpay order creation, Razorpay webhook processing, offline-payment recording, and public KCA-ID verification.
- Test mobile OTP login; player registration; duplicate-phone prevention; document-access isolation; admin approval/rejection; KCA-ID immutability; captain invitation acceptance; conflicting team membership; Razorpay success/failure/duplicate-webhook handling; offline payment approval; season deadline and eligibility rules; audit-log completeness; and QR verification privacy.
- Run unit tests for all status transitions and fee calculations, integration tests for RLS policies and payment webhooks, and Playwright tests for player, captain, and admin workflows on mobile and desktop.

## Assumptions

- v1 is for Kamothe Cricket Association only, uses Indian mobile numbers and INR, and is a responsive web app rather than native mobile apps.
- Players receive one lifetime KCA ID after verification; teams are permanent association identities, while participation and auction enrolment are season-specific.
- Notifications are in-app only in v1; WhatsApp/SMS, umpire/scorer registration, fixtures, live scoring, and public statistics are later phases.
