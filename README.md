# Teli ThreadFlow Payroll

Independent workforce and payroll SaaS. Phases 2–4 are implemented: account/subscription foundations, employee profiles and logins, effective work rates, work approvals and attendance, advances, piece-rate settlements and salary payment history. Daily/monthly salary calculations are disabled by agreement. Messaging remains Phase 5.

## Run locally

Requires Node 22.17+ and PostgreSQL 16+. Run `npm ci`.
Set DATABASE_URL and the SMTP/PUBLIC_URL values from `.env.example` in your process environment. `.env.example` is a reference; environment files are not loaded automatically.

1. `npm run db:migrate` applies versioned migrations.
2. Set OWNER_EMAIL and OWNER_PASSWORD, then run `npm run owner:create` once. Use at least ten password characters. Remove these bootstrap values afterwards.
3. `npm run build` creates the frontend.
4. `npm start` serves API and frontend on http://127.0.0.1:8012.
5. During frontend development, run `npm run dev` alongside `npm start`. Open http://127.0.0.1:4022; Vite proxies API calls to backend port 8012. UI port 4022 is strict, so a port conflict produces an error instead of choosing another port. For local email links set PUBLIC_URL=http://127.0.0.1:4022 (or http://127.0.0.1:8012 when serving the built UI).

Registration does not require SMTP or email verification. It saves the entered email and awaits Application Owner approval before login and trial activation. SMTP is only needed for email-based password recovery and notifications.

Production hosting, DNS, HTTPS and live SMTP credentials remain deployment configuration. Keep the API behind your HTTPS reverse proxy. The application binds to loopback by default.

## Verification

`npm run check`, `npm run build`, `npm run format:check`.
Set TEST_DATABASE_URL to a dedicated PostgreSQL instance and run `npm test` and `npm run test:browser`.
Browser tests use installed Chrome; BROWSER_PATH can select another Chromium executable. Tests create isolated random schemas and drop only those schemas during cleanup.

See docs/phase4-status.md, docs/phase4-testing.md, docs/api.md and docs/testing.md.

## Existing code references

Reference root: ../garment-erp. Payroll-owned components adapt School application visual conventions and ERP table/form patterns. Reuse inventory: docs/reuse.md. Employee, work-entry, rate and attendance patterns have been adapted into Payroll-owned screens and tenant-scoped APIs. Piece-rate settlements, explicit advance allocations and salary payments now have dedicated immutable server-side ledgers.
