# SEO Project CRM

Kartic ka personal CRM — SEO job ke 7–8 projects, unke tasks, daily work log
(date + time ke saath) aur month-end report, sab ek jagah.

- **Login first:** site khulte hi login page aata hai. Pehli baar apna Login ID
  aur Password set karna hota hai; dashboard sirf login ke baad khulta hai.
- **Dashboard:** saare projects, pending / in-progress / done counts, aaj ka
  kaam, aur atke hue (stuck/overdue) tasks.
- **Projects:** add / edit / delete (naam, website, client, location, notes).
- **Tasks:** har project ke andar ek-ek karke task add karo — status
  Pending → In Progress → Done/Approved (wapas bhi kar sakte ho), priority,
  due date, notes/link. Ready-made SEO categories: Website Audit, Keyword
  Research, Location Page, Content, On-Page SEO, Technical SEO, Backlinks,
  Ranking Check, GBP Post, GBP Optimisation, Other.
- **Daily Work Log:** "+ Aaj ka kaam" — project + category chuno, kya kiya
  likho, date/time (India time) apne aap lag jata hai. Project aur date se
  filter, search, edit/delete.
- **Monthly Report:** project + month chuno — date-wise kaam, category-wise
  summary aur done tasks ke saath professional English report ready.
  **Copy** button se copy karke kahin bhi paste karo, ya **Download** (.md).

Tech: Next.js (App Router) + Neon Postgres. Mobile responsive hai — phone se
bhi update kar sakte ho.

---

## Local par chalana (development)

```bash
npm install
npm run dev
```

Phir browser me `http://localhost:3000` kholo. Pehli baar Login ID + Password
set karne ka form aayega.

> **Local data:** agar `DATABASE_URL` set nahi hai to app ek local JSON file
> (`data/db.json`) me data rakhta hai, taaki local testing chal sake.
> **Production (Vercel) par ye file permanent nahi hoti** — wahan Neon
> Postgres (`DATABASE_URL`) zaroor lagana hai, warna data udd jayega.

Smoke test (server chalu hona chahiye, fresh/empty DB par):

```bash
npm run build && npm start   # ek terminal me
npm run smoke                # dusre terminal me
```

## Environment variables (Vercel par set karne hain)

| Variable | Kya hai |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string. Vercel me Neon storage add karne par ye apne aap set ho jata hai. **Production me zaroori hai** — permanent data isi me rahega. Tables pehle use par apne aap ban jati hain. |
| `SESSION_SECRET` | Login session sign karne ki secret key. Lambi random string rakho, e.g. `openssl rand -hex 32` se banao. **Production me zaroor set karo.** Agar set na ho to app `DATABASE_URL` se secret derive kar leta hai (sessions chalte rahenge, lekin alag secret rakhna zyada safe hai). |

`.env.example` me dono diye hain. Local ke liye `.env.local` bana sakte ho.

## Deploy karna (GitHub → Vercel)

1. **GitHub par naya repository banao** (empty, bina README ke) aur is code ko
   push karo:
   ```bash
   git remote add origin https://github.com/<username>/<repo>.git
   git push -u origin main
   ```
2. **Vercel** me jao → **Add New → Project** → wahi GitHub repo import karo.
   Framework apne aap **Next.js** detect ho jayega. Abhi deploy mat karo —
   pehle neeche wale steps, ya deploy karke baad me env set karke redeploy karo.
3. Vercel project me **Storage** tab → **Create Database → Neon** (Postgres)
   → project se connect karo. Isse `DATABASE_URL` apne aap set ho jayega.
4. **Settings → Environment Variables** me `SESSION_SECRET` add karo
   (lambi random string, Production + Preview dono ke liye).
5. **Deploy** karo. Deploy ke baad site ka link kholo — login page aayega,
   pehli baar apna Login ID aur Password set karo, phir dashboard khul jayega.

Bas — uske baad jab bhi GitHub par push karoge, Vercel apne aap naya version
deploy kar dega. Data Neon me safe rahega.

## Dhyaan dene wali baatein

- Ye **single-user** app hai — sirf ek Login ID banta hai (pehli baar setup
  me). Password hashed (scrypt) store hota hai, plain text kabhi nahi.
- Password bhool jao to Neon database me `users` table ki row delete karke
  dobara setup karna hoga (projects/tasks/logs safe rahenge). Isliye password
  kahin safe likh kar rakho.
- Saari dates/times **Asia/Kolkata (IST)** me dikhte hain.
