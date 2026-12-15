import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.ts";

declare global {
  var _postgresPool: Pool | undefined;
  var _postgresSchemaReady: Promise<void> | undefined;
}

function resolveDatabaseUrl(): string | undefined {
  const direct =
    process.env.SUPABASE_DB_URL?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim() ||
    process.env.POSTGRES_URL_NON_POOLING?.trim() ||
    process.env.NEON_DATABASE_URL?.trim();
  if (direct) return direct;

  for (const [key, val] of Object.entries(process.env)) {
    if (!val) continue;
    if ((key.endsWith("_DATABASE_URL") || key.endsWith("_POSTGRES_URL")) && /^postgres(ql)?:\/\//i.test(val.trim())) {
      return val.trim();
    }
  }
  return undefined;
}

function shouldUseSsl(connectionString?: string): boolean {
  if (process.env.SQL_SSL === "true") return true;
  if (process.env.SQL_SSL === "false" && !connectionString) return false;
  if (!connectionString) {
    return Boolean(process.env.POSTGRES_HOST && !process.env.SQL_HOST);
  }
  if (/[?&]sslmode=disable\b/i.test(connectionString)) return false;
  if (/[?&]sslmode=(require|verify-ca|verify-full)/i.test(connectionString)) return true;
  try {
    const parsed = new URL(connectionString);
    return parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1";
  } catch {
    return true;
  }
}

const BOOTSTRAP_SCHEMA_SQL = `
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'app_role'
  ) THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'customer', 'company');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id text PRIMARY KEY,
  app_id text,
  email text,
  password_hash text,
  full_name text,
  phone text,
  company_name text,
  registration_number text,
  district text,
  service_districts text[],
  bio text,
  language text,
  verification_doc text,
  verification_status text NOT NULL DEFAULT 'none',
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS app_id text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS password_hash text;

CREATE INDEX IF NOT EXISTS profiles_app_id_idx ON public.profiles (app_id);
CREATE INDEX IF NOT EXISTS profiles_email_idx ON public.profiles (email);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS user_roles_user_id_role_idx ON public.user_roles (user_id, role);

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'New Home',
  status text NOT NULL DEFAULT 'draft',
  land jsonb NOT NULL DEFAULT '{}'::jsonb,
  requirements jsonb NOT NULL DEFAULT '{}'::jsonb,
  finishes jsonb NOT NULL DEFAULT '{}'::jsonb,
  plans jsonb NOT NULL DEFAULT '[]'::jsonb,
  selected_plan integer DEFAULT 0,
  estimate jsonb,
  files text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  company_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount double precision NOT NULL,
  duration_months integer,
  notes text,
  status text NOT NULL DEFAULT 'submitted',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  path text NOT NULL UNIQUE,
  owner_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  content_type text NOT NULL,
  size_bytes integer NOT NULL,
  data_base64 text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
`;

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = resolveDatabaseUrl();
    const useSsl = shouldUseSsl(connectionString);
    const poolMax = process.env.VERCEL ? 5 : 10;

    const rawPool = new Pool(
      connectionString
        ? {
            connectionString,
            ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
            max: poolMax,
            idleTimeoutMillis: 20000,
            connectionTimeoutMillis: 20000,
          }
        : {
            host: process.env.SQL_HOST || process.env.POSTGRES_HOST,
            user: process.env.SQL_USER || process.env.POSTGRES_USER,
            password: process.env.SQL_PASSWORD || process.env.POSTGRES_PASSWORD,
            database: process.env.SQL_DB_NAME || process.env.POSTGRES_DATABASE,
            ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
            max: poolMax,
            idleTimeoutMillis: 20000,
            connectionTimeoutMillis: 20000,
          },
    );

    rawPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });

    const rawQuery = rawPool.query.bind(rawPool) as (...args: unknown[]) => Promise<unknown>;
    const rawConnect = rawPool.connect.bind(rawPool) as (...args: unknown[]) => Promise<unknown>;

    const ensureSchema = () => {
      if (!global._postgresSchemaReady) {
        global._postgresSchemaReady = (async () => {
          const client = (await rawConnect()) as {
            query: (sql: string) => Promise<{ rows?: Array<{ ready?: boolean }> }>;
            release: (err?: unknown) => void;
          };
          let queryErr: unknown;
          try {
            const check = await client.query(
              `SELECT
                to_regclass('public.profiles') IS NOT NULL
                AND to_regclass('public.user_roles') IS NOT NULL
                AND to_regclass('public.projects') IS NOT NULL
                AND to_regclass('public.quotations') IS NOT NULL
                AND to_regclass('public.contact_messages') IS NOT NULL
                AND to_regclass('public.documents') IS NOT NULL AS ready`,
            );
            if (!check.rows?.[0]?.ready) {
              await client.query(BOOTSTRAP_SCHEMA_SQL);
            }
          } catch (err) {
            queryErr = err;
            global._postgresSchemaReady = undefined;
            throw err;
          } finally {
            client.release(queryErr);
          }
        })();
      }
      return global._postgresSchemaReady;
    };

    rawPool.query = (async (...args: unknown[]) => {
      await ensureSchema();
      return rawQuery(...args);
    }) as typeof rawPool.query;

    rawPool.connect = (async (...args: unknown[]) => {
      await ensureSchema();
      return rawConnect(...args);
    }) as typeof rawPool.connect;

    global._postgresPool = rawPool;
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
