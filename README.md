# Affinexa

Course packages + single-level affiliate platform. Static site (GitHub Pages) with Supabase for login, database and payment logic.

## Setup

1. **Supabase project** → SQL Editor → paste all of `supabase/schema.sql` → Run. (Safe to run again; it only adds what is missing.)
2. **config.js** → put your Project URL and `anon` public key (Project Settings → API).
3. **Auth URLs** → Authentication → URL Configuration:
   - Site URL: your GitHub Pages URL, e.g. `https://USERNAME.github.io/affinexa/`
   - Redirect URLs: the same URL.
4. **Make yourself admin**: sign up on the site, then run in SQL Editor:
   ```sql
   update public.profiles set role = 'admin', status = 'active' where email = 'you@example.com';
   ```
5. **Razorpay**: Admin → Settings → save Key ID and Key Secret → *Switch to LIVE payments*.
   Until then the site is in **demo mode** (a test button activates packages without money).

## How it works

- Pages: `index.html` + `assets/*.js` (hash routes like `#/user/dashboard`).
- Security: every table has Row Level Security. Money logic (orders, payment verification, commissions, withdrawals) runs inside Postgres functions, so members cannot edit their own balance, package or role.
- Commission: only the direct referrer earns, a fixed amount per package (set in Admin → Packages). Upgrades pay the difference.
- Razorpay secret lives in `private.secrets`, which browsers cannot read.

## Before launch

- Turn off demo mode.
- Replace the legal page text (Terms / Privacy / Refund) with text reviewed by your lawyer/CA.
- Replace sample community links and trainings in Admin → Member Content.
