# Microcredit Loan Management System

Production-oriented microcredit platform — Next.js 15 + TypeScript + Tailwind + Supabase.

## Loan Rules (Fixed)

| Parameter | Value |
|-----------|--------|
| Interest | Flat **20%** of Principal |
| Tenure | **12 weeks** |
| Repayment | Weekly |
| Weekly Installment | `(Principal × 1.20) / 12` |
| Deposit | **10%** of Principal (held as collateral, refundable) |

Examples: 1000→100/wk • 2000→200/wk • 3000→300/wk • 5000→500/wk

## Features

### Authentication
- Supabase Auth (email/password)
- Sign up with role selection
- Protected dashboard routes
- Auto profile creation via database trigger
- Sign out

### Clients & KYC
- Register clients
- KYC status workflow
- Document upload (Supabase Storage – bucket: `kyc-documents`)
- Client detail page

### Loans
- Loan application with live calculation
- Guarantor capture
- Approval workflow
- Disbursement (collect 10% deposit → create loan + 12-week schedule)
- Loan detail page (schedule + transaction history)
- Record weekly payments
- Outstanding balance tracking

### Other
- SMS service (Twilio / Africa’s Talking / console fallback)
- Role helpers (admin, officer, collector, client)
- Audit logging
- Transaction ledger
- Responsive mobile-first UI

## Setup

```bash
npm install
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
```

1. Create a Supabase project
2. Run `supabase/migrations/001_initial_schema.sql` in the SQL Editor
3. Create a **private** Storage bucket named `kyc-documents`
4. (Optional) Add Twilio or Africa’s Talking keys for SMS

```bash
npm run dev
```

Open http://localhost:3000 → Sign up → use the dashboard.

## Deploy (Netlify)

This repository includes `netlify.toml` configured for Next.js 15 (`@netlify/plugin-nextjs`, Node 20, `npm run build`, publish `.next`).

1. Connect the GitHub repo in Netlify (**Build command**: `npm run build`, **Publish directory**: `.next` — auto-loaded from `netlify.toml`).
2. Add environment variables in **Netlify → Site configuration → Environment variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Trigger a deploy.

> Note: Ensure email signups are enabled in Supabase Auth if using `/signup`, and add your Netlify site URL (e.g. `https://your-site.netlify.app/**`) to Supabase **Authentication → URL Configuration → Redirect URLs**.

## Project Structure

```
src/
├── app/dashboard/     # Clients, Loans, Repayments, Reports
├── components/        # Forms, UI, Documents, Layout
├── lib/
│   ├── actions/       # Server actions (auth, clients, loans, documents)
│   ├── calculations/  # Loan math engine
│   ├── sms/           # SMS provider abstraction
│   ├── supabase/      # Browser + server clients
│   └── validations/   # Zod schemas
└── types/
supabase/migrations/   # Full schema + RLS + auth trigger
```

## Security Notes

- Money calculations are always re-validated on the server
- Row Level Security enabled on all tables
- KYC documents stored in a private bucket with signed URLs
- Audit log for critical actions

## License

Private / Internal use.
