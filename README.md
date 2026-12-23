# SEO Project CRM

Kartic's personal CRM for managing 7–8 SEO projects, their tasks, a daily
work log (with date and time) and month-end reports — all in one place.
The entire interface is in professional English.

- **Login first:** the site opens on the login page. On first use, you set up
  your account with your email address and password; the dashboard opens only
  after login. Password fields have an eye icon to show/hide the password.
- **Forgot password:** use "Forgot password?" on the login page, enter your
  account email, and a password reset link (valid for 30 minutes, single use)
  is emailed to you. This requires Resend to be connected (see
  `RESEND_API_KEY` below).
- **Dashboard:** all projects, pending / in-progress / done counts, today's
  work, and tasks that need attention (stuck or overdue).
- **Projects:** add / edit / delete (name, website, client, location, notes).
- **Tasks:** add tasks one by one inside each project — status
  Pending → In Progress → Done/Approved (can be moved back), priority,
  due date, notes/link. Built-in SEO categories: Website Audit, Keyword
  Research, Location Page, Content, On-Page SEO, Technical SEO, Backlinks,
  Ranking Check, GBP Post, GBP Optimisation, Other.
- **Daily Work Log:** "+ Add Today's Work" — select the project and category,
  describe the work completed, and the date/time (India time) is recorded
  automatically. Filter by project and date, search, edit/delete.
- **Monthly Report:** select a project and month to generate a professional
  English report with date-wise work details, a category summary and
  completed tasks. Use **Copy Report** to paste it anywhere, or
  **Download** (.md).

Tech: Next.js (App Router) + Neon Postgres. Mobile responsive — updates can
be made from a phone.

---

## Running locally (development)

```bash
npm install
npm run dev
```

Then open `http://localhost:3000` in your browser. On first use, the account
setup form will appear.

> **Local data:** if `DATABASE_URL` is not set, the app stores data in a
> local JSON file (`data/db.json`) so local testing works.
> **In production (Vercel) this file is not permanent** — Neon Postgres
> (`DATABASE_URL`) must be connected there, otherwise data will be lost.

Smoke test (server must be running, on a fresh/empty database):

```bash
npm run build && npm start   # in one terminal
npm run smoke                # in another terminal
```

## Environment variables (set on Vercel)

| Variable | Description |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string. Set automatically when Neon storage is added on Vercel. **Required in production** — permanent data is stored here. Tables are created automatically on first use. |
| `RESEND_API_KEY` | Resend API key used to send password reset emails. **Required for the Forgot Password feature.** On Vercel, connect Resend (Marketplace/Integrations) or create a key at resend.com and add it here. Without it, reset requests are accepted but no email is sent. |
| `EMAIL_FROM` | Optional sender for reset emails, e.g. `SEO Project CRM <noreply@yourdomain.com>`. Defaults to `SEO Project CRM <onboarding@resend.dev>`. Note: Resend's shared `onboarding@resend.dev` sender can only deliver to the Resend account owner's email address until you verify your own domain in Resend — verify a domain and set `EMAIL_FROM` to an address on it for unrestricted delivery. |
| `SESSION_SECRET` | Secret key used to sign login sessions. Use a long random string, e.g. generated with `openssl rand -hex 32`. **Always set this in production.** If it is not set, the app derives a secret from `DATABASE_URL` (sessions still work, but a separate secret is safer). |

All are listed in `.env.example`. For local development, create `.env.local`.

## Deployment (GitHub → Vercel)

1. **Create a new GitHub repository** (empty, without a README) and push this
   code to it:
   ```bash
   git remote add origin https://github.com/<username>/<repo>.git
   git push -u origin main
   ```
2. On **Vercel**, go to **Add New → Project** and import the GitHub
   repository. The framework will be detected as **Next.js** automatically.
   Do not deploy yet — complete the steps below first, or deploy and then
   redeploy after setting the environment variables.
3. In the Vercel project, open the **Storage** tab →
   **Create Database → Neon** (Postgres) and connect it to the project.
   This sets `DATABASE_URL` automatically.
4. Under **Settings → Environment Variables**, add `SESSION_SECRET`
   (a long random string, for both Production and Preview).
4b. Connect **Resend** for password reset emails: in the Vercel project,
   open **Integrations/Marketplace → Resend** and connect it (this sets
   `RESEND_API_KEY`), or create an API key at resend.com and add
   `RESEND_API_KEY` manually. Optionally verify your domain in Resend and
   set `EMAIL_FROM`.
5. **Deploy.** Open the site link — the login page will appear. Set up your
   email address and password on first use, and the dashboard will open.

After that, every push to GitHub will deploy a new version on Vercel
automatically. Data remains safe in Neon.

## Important notes

- This is a **single-user** app — only one account (email + password) is
  created during first-time setup. The password is stored hashed (scrypt),
  never in plain text. Password reset tokens are stored only as SHA-256
  hashes, expire after 30 minutes and can be used once.
- If you forget the password, use "Forgot password?" on the login page
  (requires `RESEND_API_KEY`, see above). As a last resort, delete the row
  in the `users` table in the Neon database and run setup again (projects,
  tasks and logs remain safe).
- All dates and times are shown in **Asia/Kolkata (IST)**.
