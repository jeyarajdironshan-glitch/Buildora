# Buildora

**Imagine. Design. Build.**

Buildora is a full-stack, trilingual (**English**, **Sinhala / සිංහල**, **Tamil / தமிழ்**) residential house design, UDA compliance, cost estimation, and verified construction marketplace platform built for Sri Lanka.

---

## Features

- **Role-Based Onboarding & Authentication** — Email/Password, Google Sign-In, password reset, and dedicated Homeowner (`customer`) and Construction Company (`company`) flows powered by Firebase Authentication and synced to PostgreSQL.
- **Trilingual Interface (`EN` / `සිංහල` / `தமிழ்`)** — Instant language switching across navigation, authentication, directory filters, and planning workflows, with Light Mode as the default theme and optional Dark Mode toggle.
- **Brief Parsing & Voice Input** — Structured room, storey, and finish extraction from text or voice descriptions using the Google Gemini API.
- **4-Strategy Floor Plan Generator & 2D Editor** — Generates *Linear Flow*, *Side Zoning*, *Garden Court*, and *Service Front* layouts tailored to plot dimensions, with drag/resize editing, snapping, perches/sq.ft/m² unit conversion, and overlap/setback warnings.
- **Interactive 3D House & Apartment Studio** — Built with Three.js, React Three Fiber, and Drei for exploring facade styles, roof/wall/floor materials, elevations, and multi-storey concepts.
- **UDA Gazette 2235/54 Compliance Checker** — Preliminary guidance covering minimum plot area, road widths, setbacks, plot coverage caps, ceiling heights, light/ventilation ratios, and apartment requirements (lift, fire sump, STP, parking tiers).
- **Interactive Google Maps Plot Picker** — Select plot coordinates, search places, and inspect nearby amenities with automatic Google Places API (New) fallback.
- **Quantity-Based LKR Cost Estimator** — Itemized structural, finishing, and MEP cost estimates adjusted by finish tier and regional multipliers across all 25 Sri Lankan districts.
- **SLIA & CIDA Professional Directory** — Searchable directory filtered by role (Architects / Contractors), verification status, specialty, district, and rating.
- **Verified Contractor Marketplace & Admin Panel** — Homeowners publish projects for quotation; admin-verified companies review plans and submit LKR bids & timelines; admins review uploaded registration proofs and contact messages.
- **Authenticated Document Vault** — Stores company verification files and project documents in PostgreSQL with owner/admin access checks via `/api/documents`.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript 5.8, Vite 8, TanStack Router, TanStack Query, Tailwind CSS v4, Radix UI, Lucide React |
| **3D, Maps & Charts** | Three.js, React Three Fiber, Drei, `@vis.gl/react-google-maps`, Recharts |
| **Backend** | TanStack Start (28 server functions + 5 REST API routes), Nitro, Node 22, Zod |
| **Database** | PostgreSQL with Drizzle ORM (Cloud SQL / Supabase compatible) |
| **Auth** | Firebase Authentication & Firebase Admin SDK |
| **External APIs** | Google Gemini API (`@google/genai`), Google Maps Platform |
| **Testing** | Vitest 4, Testing Library |
| **Hosting** | Vercel (`NITRO_PRESET=vercel`) |

---

## Database Schema

Defined in `src/db/schema.ts` (6 relational tables + 1 enum):

- `app_role` (enum): `'admin' | 'customer' | 'company'`
- `profiles`: User and company profiles, district, service districts, language preference, registration number, verification document reference, and verification status
- `user_roles`: Unique role assignments per profile
- `projects`: Saved house/apartment projects storing land data, requirements, finishes, generated plans, selected plan index, LKR estimate, and file paths
- `quotations`: Contractor bids submitted by verified companies (amount in LKR, duration, notes, status)
- `documents`: Uploaded verification and project files with MIME type, size, and owner reference
- `contact_messages`: Public contact form inquiries reviewed in the Admin Panel

Tables are bootstrapped automatically on first database connection (or you can apply `supabase/schema.sql` directly in PostgreSQL).

---

## Project Structure

```text
├── public/                 # Static icons, logos, and active facade images
├── src/
│   ├── assets/             # Hero and construction stage photography
│   ├── components/
│   │   ├── app/            # Studio modules (3D viewer, 2D editor, UDA panel, Maps, Marketplace, Admin)
│   │   ├── site/           # Public header, theme/language switchers, showcase sections
│   │   └── ui/             # Reusable accessible UI primitives
│   ├── db/                 # Drizzle schema and PostgreSQL pool with failover support
│   ├── lib/
│   │   ├── buildora/       # Core domain engines (planner, cost, UDA rules, styles, diagram, units)
│   │   ├── voice/          # Voice transcription and narration utilities
│   │   └── *.functions.ts  # Type-safe server functions
│   └── routes/
│       ├── _authenticated/ # Protected dashboard and project workspace routes
│       └── api/            # REST endpoints (/api/auth, /api/documents, /api/health, /api/transcribe, /api/walkthrough-voice)
├── supabase/               # SQL schema reference
├── package.json
├── vercel.json
└── vite.config.ts
```

---

## Local Development

### Prerequisites

- **Node.js 24.12+ (or 26.x)**
- **npm**
- A PostgreSQL database (local or hosted)
- A Firebase project configured for Authentication

### Install & Run

```sh
npm install --legacy-peer-deps
npm run dev
```

Open `http://localhost:3000`.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server on port `3000` |
| `npm run build` | Build the production bundle |
| `npm run preview` | Preview the production build locally on port `3000` |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Run the Vitest unit test suite |

---

## Environment Variables

Configure these variables in your local `.env` or hosting provider (never commit secrets to Git):

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` / `SUPABASE_DB_URL` / `POSTGRES_URL` | Yes | PostgreSQL connection string (`postgresql://...`) |
| `AUTH_SESSION_SECRET` | Yes | Random 32+ character secret used for session signing |
| `GEMINI_API_KEY` | Optional | Enables brief parsing, plan review, rate lookup, and voice features |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional | Enables interactive Google Maps plot picking and Places search |

---

## Deployment (Vercel)

1. Push the repository to GitHub:
   ```sh
   git add .
   git commit -m "Update Buildora"
   git push origin main
   ```
2. Import `jeyarajdironshan-glitch/Buildora` in [Vercel](https://vercel.com/new). Vercel automatically reads `vercel.json` (`npm install --legacy-peer-deps` and `NITRO_PRESET=vercel npm run build`) using Node 22.
3. Link your PostgreSQL database (for example, via Vercel Marketplace → Supabase or by setting `SUPABASE_DB_URL` / `DATABASE_URL` in **Project Settings → Environment Variables**).
4. Add `AUTH_SESSION_SECRET` and any optional API keys (`GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`) in **Project Settings → Environment Variables**.
5. In your **Firebase Console → Authentication → Settings → Authorized domains**, add your deployed Vercel domain so Google Sign-In works in production.
6. Deploy and visit `https://<your-domain>/api/health` to verify it returns `{"ok":true,"database":"connected"}`.

---

## Testing

Run the automated test suite covering domain planning, UDA compliance rules, cost estimation, unit conversion, localization, theme defaults, authentication helpers, and 3D geometry:

```sh
npm test
```

Latest verified run: **23/23 test files passed (102/102 tests passed)**.

---

## Author

**Jeyaraj Dironshan**
GitHub: [github.com/jeyarajdironshan-glitch/Buildora](https://github.com/jeyarajdironshan-glitch/Buildora)

---

## Note on UDA Guidance

Compliance checks encode thresholds from Sri Lankan UDA Gazette 2235/54 as *preliminary planning guidance*. Final statutory approvals must be submitted through a chartered SLIA architect and the relevant local authority.
