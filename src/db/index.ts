import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.ts";

declare global {
  var _postgresPool: Pool | undefined;
  var _postgresSchemaReady: Promise<void> | undefined;
}

function isPostgresUrl(value: string | undefined): value is string {
  return Boolean(value && /^postgres(ql)?:\/\//i.test(value.trim()));
}

function resolveDatabaseUrl(): string | undefined {
  const candidates = [
    process.env.SUPABASE_DB_URL,
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.NEON_DATABASE_URL,
  ];
  for (const raw of candidates) {
    if (isPostgresUrl(raw)) return raw.trim();
  }

  for (const [key, val] of Object.entries(process.env)) {
    if ((key.endsWith("_DATABASE_URL") || key.endsWith("_POSTGRES_URL")) && isPostgresUrl(val)) {
      return val.trim();
    }
  }
  return undefined;
}

function hasCloudSqlConfig(): boolean {
  return Boolean(
    (process.env.SQL_HOST?.trim() || process.env.POSTGRES_HOST?.trim()) &&
      (process.env.SQL_USER?.trim() || process.env.POSTGRES_USER?.trim()) &&
      (process.env.SQL_DB_NAME?.trim() || process.env.POSTGRES_DATABASE?.trim()),
  );
}

function shouldUseSsl(connectionString?: string): boolean {
  const socketHost = process.env.SQL_HOST?.trim() || process.env.POSTGRES_HOST?.trim() || "";
  if (!connectionString && socketHost.startsWith("/")) {
    return false;
  }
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

function isUnreachableNetworkError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = "code" in err ? String((err as { code: unknown }).code ?? "") : "";
  const msg = "message" in err ? String((err as { message: unknown }).message ?? "") : "";
  return (
    ["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH"].includes(code) ||
    /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|timeout expired|does not support SSL/i.test(msg)
  );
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

function buildRawPool(connectionString: string | undefined, poolMax: number): Pool {
  const useSsl = shouldUseSsl(connectionString);
  const rawPool = new Pool(
    connectionString
      ? {
          connectionString,
          ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
          max: poolMax,
          idleTimeoutMillis: 20000,
          connectionTimeoutMillis: 8000,
        }
      : {
          host: process.env.SQL_HOST?.trim() || process.env.POSTGRES_HOST?.trim(),
          user: process.env.SQL_USER?.trim() || process.env.POSTGRES_USER?.trim(),
          password: process.env.SQL_PASSWORD || process.env.POSTGRES_PASSWORD,
          database: process.env.SQL_DB_NAME?.trim() || process.env.POSTGRES_DATABASE?.trim(),
          ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
          max: poolMax,
          idleTimeoutMillis: 20000,
          connectionTimeoutMillis: 20000,
        },
  );
  rawPool.on("error", (err) => {
    console.error("Unexpected error on idle SQL pool client:", err);
  });
  return rawPool;
}

async function ensureSchemaOnPool(targetPool: Pool): Promise<void> {
  const client = await targetPool.connect();
  let queryErr: unknown;
  try {
    const check = await client.query<{ ready?: boolean }>(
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
    throw err;
  } finally {
    client.release(queryErr ? (errOrUndefined(queryErr) as Error | undefined) : undefined);
  }
}

function errOrUndefined(err: unknown): Error | undefined {
  return err instanceof Error ? err : undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const poolMax = process.env.VERCEL ? 5 : 10;
    const primaryUrl = resolveDatabaseUrl();
    const canFallbackToCloudSql = Boolean(primaryUrl && hasCloudSqlConfig());

    let activePool = buildRawPool(primaryUrl, poolMax);
    let activeQuery = activePool.query.bind(activePool) as (...args: unknown[]) => Promise<unknown>;
    let activeConnect = activePool.connect.bind(activePool) as (...args: unknown[]) => Promise<unknown>;
    let usingFallback = false;

    const ensureSchema = () => {
      if (!global._postgresSchemaReady) {
        global._postgresSchemaReady = (async () => {
          try {
            const client = (await activeConnect()) as {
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
              throw err;
            } finally {
              client.release(queryErr);
            }
          } catch (err) {
            if (!usingFallback && canFallbackToCloudSql && isUnreachableNetworkError(err)) {
              console.warn("Primary database URL unreachable; falling back to local Cloud SQL socket.");
              const oldPool = activePool;
              oldPool.end().catch(() => {});
              activePool = buildRawPool(undefined, poolMax);
              activeQuery = activePool.query.bind(activePool) as (...args: unknown[]) => Promise<unknown>;
              activeConnect = activePool.connect.bind(activePool) as (...args: unknown[]) => Promise<unknown>;
              usingFallback = true;
              await ensureSchemaOnPool(activePool);
              return;
            }
            global._postgresSchemaReady = undefined;
            throw err;
          }
        })();
      }
      return global._postgresSchemaReady;
    };

    const proxyPool = Object.create(activePool) as Pool;

    proxyPool.query = (async (...args: unknown[]) => {
      await ensureSchema();
      return activeQuery(...args);
    }) as typeof proxyPool.query;

    proxyPool.connect = (async (...args: unknown[]) => {
      await ensureSchema();
      return activeConnect(...args);
    }) as typeof proxyPool.connect;

    global._postgresPool = proxyPool;
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
