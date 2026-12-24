# SEO Project CRM

Kartic's personal CRM for managing 7–8 SEO projects, their tasks, a daily
work log (with date and time) and month-end reports — all in one place.
The entire interface is in professional English.

- **Login first:** the site opens on the login page. On first use, you set up
  your Login ID and password; the dashboard opens only after login.
- **Dashboard:** all projects, pending / in-progress / done counts, today's
  work, and tasks that need attention (stuck or overdue).
- **Projects:** add / edit / delete (name, website, client, location, notes,
  assigned date). The assigned date is shown on project cards, the dashboard,
  the project page and in reports.
- **Project Sheets & Links:** inside each project, save all work sheet URLs
  with a title and a note on what each link is for; open or copy them in one
  click.
- **About the Project:** business details, notes, external information, and
  multiple IDs & passwords (WordPress, GBP, Search Console, …). Passwords are
  stored encrypted (AES-256-GCM, key derived from `SESSION_SECRET`), never in
  plain text, and shown masked with an eye toggle and copy buttons.
- **Tasks:** add tasks one by one inside each project — status
  Pending → In Progress → Done/Approved (can be moved back), priority,
  due date, notes/link. Built-in SEO categories: Website Audit, Keyword
  Research, Location Page, Content, On-Page SEO, Technical SEO, Backlinks,
  Ranking Check, GBP Post, GBP Optimisation, Other.
- **Daily Work Log:** "+ Add Work" — select the project and category,
  describe the work completed, and pick the work date and time (India time;
  defaults to today/now, and a past date can be chosen to add a missed day's
  work — future dates are not allowed). Filter by project and date, search,
  edit/delete (the date/time can also be changed while editing).
- **Reports:** select a project (or All Projects) and a date range (presets:
  This Month, Last Month, Last 30 Days, or a custom From–To range) to
  generate a professional English report with a visual summary (stat cards,
  category bar chart), date-wise work details table, completed tasks and
  pending work. **Download PDF**, **Download DOC** (Word/Google Docs), or
  **Copy Report** to paste it anywhere.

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
| `SESSION_SECRET` | Secret key used to sign login sessions. Use a long random string, e.g. generated with `openssl rand -hex 32`. **Always set this in production.** If it is not set, the app derives a secret from `DATABASE_URL` (sessions still work, but a separate secret is safer). |

Both are listed in `.env.example`. For local development, create `.env.local`.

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
5. **Deploy.** Open the site link — the login page will appear. Set up your
   Login ID and password on first use, and the dashboard will open.

After that, every push to GitHub will deploy a new version on Vercel
automatically. Data remains safe in Neon.

## Important notes

- This is a **single-user** app — only one Login ID is created (during
  first-time setup). The password is stored hashed (scrypt), never in
  plain text.
- If you forget the password, delete the row in the `users` table in the
  Neon database and run setup again (projects, tasks and logs remain safe).
  Keep your password recorded somewhere safe.
- All dates and times are shown in **Asia/Kolkata (IST)**.
