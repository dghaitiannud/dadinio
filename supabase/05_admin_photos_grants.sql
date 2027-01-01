-- HAITIAN NUD - Admin Photo Catalogs & Photos Column Grants
-- Idempotent migration to run after:
--   1. supabase/03_security_hardening.sql
--   2. API migration 20261230_photo_catalogs_and_likes.sql (public.photo_catalogs + catalog_id/sort_order/likes_count)
--
-- Fixes column-level privilege mismatch where 03_security_hardening.sql revoked table-level
-- INSERT/UPDATE/SELECT on public.photos before catalog_id, sort_order, and likes_count existed.
-- RLS (public.is_admin()) continues to restrict all writes strictly to active administrators.

BEGIN;

-- 1. Ensure photo_catalogs table and photos extension columns exist safely
CREATE TABLE IF NOT EXISTS public.photo_catalogs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  person_name text NOT NULL,
  avatar_url text,
  cover_image_url text,
  bio text,
  is_vip boolean NOT NULL DEFAULT false,
  published boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.photos
  ADD COLUMN IF NOT EXISTS catalog_id uuid REFERENCES public.photo_catalogs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS likes_count integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_photos_catalog_sort
  ON public.photos (catalog_id, sort_order ASC, created_at DESC);

-- 2. Extend column-level grants on public.photos for catalog management (RLS still enforces is_admin())
GRANT SELECT (
  id,
  title,
  description,
  category,
  views,
  is_vip,
  published,
  created_at,
  catalog_id,
  sort_order,
  likes_count
) ON TABLE public.photos TO anon, authenticated;

GRANT INSERT (
  title,
  description,
  image_url,
  category,
  views,
  is_vip,
  published,
  catalog_id,
  sort_order
) ON TABLE public.photos TO authenticated;

GRANT UPDATE (
  title,
  description,
  image_url,
  category,
  is_vip,
  published,
  catalog_id,
  sort_order
) ON TABLE public.photos TO authenticated;

GRANT DELETE ON TABLE public.photos TO authenticated;

-- 3. Allow authenticated admins to manage photo_catalogs via RLS when needed
ALTER TABLE public.photo_catalogs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'photo_catalogs'
      AND policyname = 'photo_catalogs_public_read'
  ) THEN
    CREATE POLICY photo_catalogs_public_read ON public.photo_catalogs
      FOR SELECT USING (published = true OR public.is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'photo_catalogs'
      AND policyname = 'photo_catalogs_admin_all'
  ) THEN
    CREATE POLICY photo_catalogs_admin_all ON public.photo_catalogs
      FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;
END $$;

GRANT SELECT ON public.photo_catalogs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.photo_catalogs TO authenticated;

-- 4. Update photo_catalog view to expose catalog_id, sort_order, and likes_count
--    while preserving strict VIP masking on image_url.
CREATE OR REPLACE VIEW public.photo_catalog
WITH (security_barrier = TRUE)
AS
SELECT
  p.id,
  p.title,
  p.description,
  CASE
    WHEN p.is_vip IS NOT TRUE
      OR EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.id = auth.uid()
          AND COALESCE(u.blocked, FALSE) IS FALSE
          AND (
            u.is_admin IS TRUE
            OR (
              u.plan = 'vip'
              AND (u.subscription_ends_at IS NULL OR u.subscription_ends_at > now())
            )
          )
      )
    THEN p.image_url
    ELSE NULL
  END AS image_url,
  p.category,
  p.views,
  p.is_vip,
  p.published,
  p.created_at,
  p.catalog_id,
  p.sort_order,
  p.likes_count
FROM public.photos p
WHERE p.published IS TRUE OR public.is_admin();

REVOKE ALL ON public.photo_catalog FROM PUBLIC;
GRANT SELECT ON public.photo_catalog TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
