-- Buildora PostgreSQL / Supabase Database Schema
-- Matches src/db/schema.ts (used by Drizzle ORM & Firebase/Buildora Auth).
-- Safe to run in Supabase SQL Editor (idempotent), though the app also
-- auto-creates any missing tables on first connection.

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

CREATE INDEX IF NOT EXISTS projects_owner_id_idx ON public.projects (owner_id);
CREATE INDEX IF NOT EXISTS projects_status_idx ON public.projects (status);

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

CREATE INDEX IF NOT EXISTS quotations_project_id_idx ON public.quotations (project_id);
CREATE INDEX IF NOT EXISTS quotations_company_id_idx ON public.quotations (company_id);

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
