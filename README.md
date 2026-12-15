# Buildora — Architectural Floor Plan & 3D Studio

Buildora is a full-stack architectural floor plan, apartment planning, structural compliance, and interactive 3D studio built with React, TanStack Start, Nitro, Three.js, Drizzle ORM, and Tailwind CSS.

## Local Development

```sh
npm install --legacy-peer-deps
npm run dev
```

Open `http://localhost:3000`.

## Upload to GitHub & Publish on Vercel

### 1. Push your project to GitHub

Use AI Studio's **Save to GitHub** button at the top, or download the project and push from your computer:

```sh
git init
git add .
git commit -m "Deploy Buildora to Vercel with Supabase"
git branch -M main
git remote add origin https://github.com/jeyarajdironshan-glitch/Buildora.git
git push -u origin main
```

### 2. Import into Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import `jeyarajdironshan-glitch/Buildora`.
2. Vercel automatically reads `vercel.json` (`npm install --legacy-peer-deps` and `NITRO_PRESET=vercel npm run build`) and builds with Node 22.
3. Connect your **Supabase PostgreSQL database**:
   - **Option A (Recommended)**: In Vercel → **Integrations / Marketplace** → install **Supabase** and link your project (this injects `POSTGRES_URL`), **or**
   - **Option B**: In [Supabase Dashboard](https://supabase.com/dashboard) → **Connect** → copy the **Session/Transaction Pooler** `postgresql://...` string and add it in Vercel **Project Settings → Environment Variables** as `SUPABASE_DB_URL` (or `DATABASE_URL`).
   - All tables are created automatically on the first request (or you can optionally run `supabase/schema.sql` in the Supabase SQL Editor).
4. Add the remaining environment variables in Vercel **Project Settings → Environment Variables**:
   - `AUTH_SESSION_SECRET` — any random 32+ character string
   - `GEMINI_API_KEY` *(optional)* — from [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
   - `VITE_GOOGLE_MAPS_API_KEY` *(optional)* — from Google Cloud Console (Maps JavaScript API)
   - *(You do **not** need `LOVABLE_API_KEY`.)*
5. Enable **Google Sign-In** for your Vercel URL:
   - Open [Firebase Console](https://console.firebase.google.com/) for project `impressive-chemist-cq7xb` → **Authentication** → **Settings** → **Authorized domains**.
   - Click **Add domain** and add your Vercel domain (for example `your-app.vercel.app`).
6. Click **Deploy**, then open `https://<your-vercel-domain>/api/health` to confirm it returns `{"ok":true,"database":"connected"}`.
