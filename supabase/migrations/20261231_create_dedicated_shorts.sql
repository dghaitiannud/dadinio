CREATE TABLE IF NOT EXISTS public.shorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  thumbnail_url TEXT,
  video_url TEXT,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  likes_count INTEGER NOT NULL DEFAULT 0,
  is_vip BOOLEAN NOT NULL DEFAULT false,
  published BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.short_likes (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  short_id UUID NOT NULL REFERENCES public.shorts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, short_id)
);

CREATE TABLE IF NOT EXISTS public.short_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  short_id UUID NOT NULL REFERENCES public.shorts(id) ON DELETE CASCADE,
  title TEXT,
  thumbnail_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, short_id)
);

CREATE TABLE IF NOT EXISTS public.short_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  short_id UUID NOT NULL REFERENCES public.shorts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  anonymous BOOLEAN NOT NULL DEFAULT false,
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.short_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  short_id UUID NOT NULL REFERENCES public.shorts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shorts_feed
  ON public.shorts (published, display_order DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_short_likes_short
  ON public.short_likes (short_id);
CREATE INDEX IF NOT EXISTS idx_short_favorites_user
  ON public.short_favorites (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_short_comments_short
  ON public.short_comments (short_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_short_views_short
  ON public.short_views (short_id, created_at DESC);

ALTER TABLE public.shorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.short_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.short_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.short_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.short_views ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "shorts_public_read" ON public.shorts;
CREATE POLICY "shorts_public_read" ON public.shorts
  FOR SELECT USING (published = true);

DROP POLICY IF EXISTS "shorts_admin_all" ON public.shorts;
CREATE POLICY "shorts_admin_all" ON public.shorts
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid() AND users.is_admin = true
    )
  );

DROP POLICY IF EXISTS "short_likes_select" ON public.short_likes;
CREATE POLICY "short_likes_select" ON public.short_likes
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "short_likes_insert_own" ON public.short_likes;
CREATE POLICY "short_likes_insert_own" ON public.short_likes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "short_likes_delete_own" ON public.short_likes;
CREATE POLICY "short_likes_delete_own" ON public.short_likes
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "short_favorites_select_own" ON public.short_favorites;
CREATE POLICY "short_favorites_select_own" ON public.short_favorites
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "short_favorites_insert_own" ON public.short_favorites;
CREATE POLICY "short_favorites_insert_own" ON public.short_favorites
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "short_favorites_delete_own" ON public.short_favorites;
CREATE POLICY "short_favorites_delete_own" ON public.short_favorites
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "short_comments_public_read" ON public.short_comments;
CREATE POLICY "short_comments_public_read" ON public.short_comments
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "short_comments_insert_own" ON public.short_comments;
CREATE POLICY "short_comments_insert_own" ON public.short_comments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "short_comments_delete_own" ON public.short_comments;
CREATE POLICY "short_comments_delete_own" ON public.short_comments
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "short_comments_admin_all" ON public.short_comments;
CREATE POLICY "short_comments_admin_all" ON public.short_comments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid() AND users.is_admin = true
    )
  );

CREATE OR REPLACE VIEW public.short_catalog
 WITH (security_barrier = true)
 AS
 SELECT
   s.id,
   s.title,
   s.description,
   s.thumbnail_url,
   CASE
     WHEN s.is_vip IS NOT TRUE
       OR EXISTS (
         SELECT 1
         FROM public.users u
         WHERE u.id = auth.uid()
           AND COALESCE(u.blocked, false) IS false
           AND (
             u.is_admin IS true
             OR (
               u.plan = 'vip'
               AND (u.subscription_ends_at IS NULL OR u.subscription_ends_at > now())
             )
           )
       )
     THEN s.video_url
     ELSE NULL
   END AS video_url,
   s.duration_sec,
   s.views,
   s.likes_count,
   s.is_vip,
   s.published,
   s.display_order,
   s.created_at,
   s.updated_at
 FROM public.shorts s
 WHERE s.published IS TRUE OR public.is_admin();

REVOKE ALL ON TABLE public.shorts FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id, title, description, thumbnail_url, duration_sec, views, likes_count,
  is_vip, published, display_order, created_at, updated_at
) ON TABLE public.shorts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.shorts TO authenticated;

REVOKE ALL ON public.short_catalog FROM PUBLIC;
GRANT SELECT ON public.short_catalog TO anon, authenticated;
