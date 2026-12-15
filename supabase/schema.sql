-- Buildora Supabase Database Schema, Triggers, Backfill, RLS Policies, and Storage Setup
-- Run this entire script once in your Supabase Dashboard -> SQL Editor.
-- Safe to re-run (idempotent).

-- 1. Role enum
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

-- 2. Tables
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  bio text,
  company_name text,
  district text,
  full_name text,
  language text,
  phone text,
  registration_number text,
  service_districts text[],
  verification_doc text,
  verification_status text NOT NULL DEFAULT 'none',
  verified boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'New Home',
  status text NOT NULL DEFAULT 'draft',
  land jsonb NOT NULL DEFAULT '{}'::jsonb,
  requirements jsonb NOT NULL DEFAULT '{}'::jsonb,
  finishes jsonb NOT NULL DEFAULT '{}'::jsonb,
  plans jsonb NOT NULL DEFAULT '[]'::jsonb,
  selected_plan integer DEFAULT 0,
  estimate jsonb,
  files text[] NOT NULL DEFAULT '{}'::text[]
);

CREATE TABLE IF NOT EXISTS public.quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  duration_months integer,
  notes text,
  status text NOT NULL DEFAULT 'submitted'
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_owner_id ON public.projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
CREATE INDEX IF NOT EXISTS idx_quotations_project_id ON public.quotations(project_id);
CREATE INDEX IF NOT EXISTS idx_quotations_company_id ON public.quotations(company_id);

-- 3. Helper functions & triggers
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_projects_updated_at ON public.projects;
CREATE TRIGGER set_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.app_role;
  v_service_districts text[];
  v_verified boolean;
  v_ver_status text;
BEGIN
  v_role := CASE
    WHEN COALESCE(NEW.raw_user_meta_data->>'account_type', '') = 'company'
      THEN 'company'::public.app_role
    ELSE 'customer'::public.app_role
  END;

  v_service_districts := CASE
    WHEN jsonb_typeof(NEW.raw_user_meta_data->'service_districts') = 'array'
      THEN ARRAY(SELECT jsonb_array_elements_text(NEW.raw_user_meta_data->'service_districts'))
    ELSE NULL
  END;

  v_verified := (v_role = 'company');
  v_ver_status := CASE WHEN v_role = 'company' THEN 'approved' ELSE 'none' END;

  INSERT INTO public.profiles (
    id,
    full_name,
    phone,
    company_name,
    registration_number,
    district,
    service_districts,
    language,
    verified,
    verification_status
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'company_name',
    NEW.raw_user_meta_data->>'registration_number',
    NEW.raw_user_meta_data->>'district',
    v_service_districts,
    COALESCE(NEW.raw_user_meta_data->>'language', 'English'),
    v_verified,
    v_ver_status
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, v_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "profiles_select_access" ON public.profiles;
CREATE POLICY "profiles_select_access" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    auth.uid() = id
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(id, 'company')
  );

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR (
      auth.uid() = id
      AND (
        verified = false
        OR (public.has_role(auth.uid(), 'company') AND verification_status <> 'rejected')
      )
    )
  );

-- User roles policies
DROP POLICY IF EXISTS "user_roles_select_own_or_admin" ON public.user_roles;
CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "user_roles_admin_manage" ON public.user_roles;
CREATE POLICY "user_roles_admin_manage" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Projects policies
DROP POLICY IF EXISTS "projects_select_access" ON public.projects;
CREATE POLICY "projects_select_access" ON public.projects
  FOR SELECT TO authenticated
  USING (
    auth.uid() = owner_id
    OR public.has_role(auth.uid(), 'admin')
    OR (status = 'published' AND public.has_role(auth.uid(), 'company'))
  );

DROP POLICY IF EXISTS "projects_insert_own" ON public.projects;
CREATE POLICY "projects_insert_own" ON public.projects
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "projects_update_own_or_admin" ON public.projects;
CREATE POLICY "projects_update_own_or_admin" ON public.projects
  FOR UPDATE TO authenticated
  USING (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "projects_delete_own_or_admin" ON public.projects;
CREATE POLICY "projects_delete_own_or_admin" ON public.projects
  FOR DELETE TO authenticated
  USING (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'));

-- Quotations policies
DROP POLICY IF EXISTS "quotations_select_access" ON public.quotations;
CREATE POLICY "quotations_select_access" ON public.quotations
  FOR SELECT TO authenticated
  USING (
    auth.uid() = company_id
    OR public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "quotations_insert_verified_company" ON public.quotations;
CREATE POLICY "quotations_insert_verified_company" ON public.quotations
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = company_id
    AND public.has_role(auth.uid(), 'company')
    AND EXISTS (
      SELECT 1 FROM public.profiles pr
      WHERE pr.id = auth.uid() AND pr.verified = true
    )
  );

DROP POLICY IF EXISTS "quotations_update_access" ON public.quotations;
CREATE POLICY "quotations_update_access" ON public.quotations
  FOR UPDATE TO authenticated
  USING (
    auth.uid() = company_id
    OR public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = company_id
    OR public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "quotations_delete_company_or_admin" ON public.quotations;
CREATE POLICY "quotations_delete_company_or_admin" ON public.quotations
  FOR DELETE TO authenticated
  USING (auth.uid() = company_id OR public.has_role(auth.uid(), 'admin'));

-- Contact messages policies
DROP POLICY IF EXISTS "contact_messages_insert_any" ON public.contact_messages;
CREATE POLICY "contact_messages_insert_any" ON public.contact_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "contact_messages_select_admin" ON public.contact_messages;
CREATE POLICY "contact_messages_select_admin" ON public.contact_messages
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 5. Storage bucket ("documents") and policies
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "documents_insert_own" ON storage.objects;
CREATE POLICY "documents_insert_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "documents_select_own_or_admin" ON storage.objects;
CREATE POLICY "documents_select_own_or_admin" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'admin')
    )
  );

DROP POLICY IF EXISTS "documents_delete_own_or_admin" ON storage.objects;
CREATE POLICY "documents_delete_own_or_admin" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'admin')
    )
  );

-- 6. Backfill any existing users in auth.users and grant permission to registered companies
INSERT INTO public.profiles (
  id,
  full_name,
  phone,
  company_name,
  registration_number,
  district,
  service_districts,
  language,
  verified,
  verification_status
)
SELECT
  u.id,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
  u.raw_user_meta_data->>'phone',
  u.raw_user_meta_data->>'company_name',
  u.raw_user_meta_data->>'registration_number',
  u.raw_user_meta_data->>'district',
  CASE
    WHEN jsonb_typeof(u.raw_user_meta_data->'service_districts') = 'array'
      THEN ARRAY(SELECT jsonb_array_elements_text(u.raw_user_meta_data->'service_districts'))
    ELSE NULL
  END,
  COALESCE(u.raw_user_meta_data->>'language', 'English'),
  (COALESCE(u.raw_user_meta_data->>'account_type', '') = 'company'),
  CASE
    WHEN COALESCE(u.raw_user_meta_data->>'account_type', '') = 'company' THEN 'approved'
    ELSE 'none'
  END
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT
  u.id,
  CASE
    WHEN COALESCE(u.raw_user_meta_data->>'account_type', '') = 'company'
      THEN 'company'::public.app_role
    ELSE 'customer'::public.app_role
  END
FROM auth.users u
ON CONFLICT (user_id, role) DO NOTHING;

UPDATE public.profiles p
SET verified = true,
    verification_status = 'approved'
FROM public.user_roles ur
WHERE ur.user_id = p.id
  AND ur.role = 'company'
  AND p.verification_status <> 'rejected';

-- Optional: Grant admin access to your own account after signing up (replace with your email):
-- INSERT INTO public.user_roles (user_id, role)
-- SELECT id, 'admin'::public.app_role
-- FROM auth.users
-- WHERE email = 'your-admin-email@example.com'
-- ON CONFLICT (user_id, role) DO NOTHING;
