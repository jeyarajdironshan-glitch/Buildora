# Buildora — Architectural Floor Plan & 3D Studio

Buildora is a full-stack architectural floor plan, apartment planning, structural compliance, and interactive 3D studio built with React, TanStack Start, Nitro, Three.js, and Tailwind CSS.

## Local Development

```sh
npm install --legacy-peer-deps
npm run dev
```

Open `http://localhost:3000`.

## Publish to Vercel via GitHub

### 1. Push this project to GitHub

```sh
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 2. Option A — Deploy directly in Vercel (Recommended)

1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Vercel automatically reads `vercel.json` and builds using Nitro's Vercel preset (`NITRO_PRESET=vercel npm run build`).
3. Connect your **Supabase PostgreSQL database** (or Neon/Vercel Postgres):
   - **Option 1 (Easiest)**: In Vercel → **Integrations / Marketplace** → install **Supabase** and link your Supabase project (this automatically sets `POSTGRES_URL` and database variables), OR
   - **Option 2 (Manual)**: In [Supabase Dashboard](https://supabase.com/dashboard) → click **Connect** → copy the **Session pooler** or **Transaction pooler** URI (`postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`) and add it in Vercel **Project Settings → Environment Variables** as `SUPABASE_DB_URL` or `DATABASE_URL`.
   - Required/recommended variables (see `.env.example`):
     - `SUPABASE_DB_URL` or `DATABASE_URL` (required for user profiles, auth, and projects)
     - `AUTH_SESSION_SECRET` (random 32+ character string for signed auth cookies)
     - `GEMINI_API_KEY` (if using Gemini features)
     - `VITE_GOOGLE_MAPS_API_KEY` (if using site map lookup)
   - *(Optional)* The app automatically creates all tables on first request, or you can run `supabase/schema.sql` once in the **Supabase SQL Editor**.
4. Enable **Google Sign-In on your Vercel domain**:
   - Open [Firebase Console](https://console.firebase.google.com/) for project `impressive-chemist-cq7xb` → **Authentication** → **Settings** → **Authorized domains**.
   - Click **Add domain** and add your deployed Vercel domain (e.g. `your-app.vercel.app`, and any custom domain).
5. Click **Deploy**. Every future `git push` to `main` automatically deploys to production.

### 3. Option B — Deploy via GitHub Actions

`.github/workflows/deploy-vercel.yml` runs TypeScript checks, unit tests, and deploys automatically on every push or pull request to `main`.

To enable automated deploys in GitHub Actions, add these three secrets under **GitHub Repo -> Settings -> Secrets and variables -> Actions**:

- `VERCEL_TOKEN` (from Vercel Account Settings -> Tokens)
- `VERCEL_ORG_ID` (from Vercel Team/Account Settings or `.vercel/project.json` after running `vercel link`)
- `VERCEL_PROJECT_ID` (from Vercel Project Settings or `.vercel/project.json` after running `vercel link`)
