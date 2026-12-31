# Scripts SQL Supabase (`supabase/`)

Ce dossier regroupe les scripts SQL de base liés au frontend **HAITIAN NUD** (schéma initial, politiques RLS et durcissement Storage).

## Ordre d'exécution (environnement neuf uniquement)

Ne pas ré-exécuter `01_schema.sql` ou `02_setup.sql` sur une base de production déjà initialisée.

| Ordre | Fichier | Rôle | Contexte d'exécution |
| --- | --- | --- | --- |
| 1 | `01_schema.sql` | Tables relationnelles initiales (`users`, `videos`, `comments`, `downloads`, `views`, etc.) | SQL Editor Supabase (base vierge) |
| 2 | `02_setup.sql` | Bootstrap complet initial et permissions de base | SQL Editor Supabase (alternative à `01_schema.sql` sur base vierge) |
| 3 | `03_security_hardening.sql` | Politiques RLS strictes, fonction `public.is_admin()`, fonctions `SECURITY DEFINER`, durcissement des vues et compteurs | SQL Editor Supabase (appliquer une fois après le bootstrap) |
| 4 | `04_storage_hardening.sql` | Passage du bucket `vip-proofs` en privé et politiques d'accès propriétaire/admin sur `storage.objects` | Base Postgres locale en tant que `supabase_admin` après `03_security_hardening.sql` |
| 5 | `05_admin_photos_grants.sql` | Droits colonnes `catalog_id`, `sort_order`, `likes_count` sur `public.photos`, RLS admin sur `public.photo_catalogs` et mise à jour de la vue `public.photo_catalog` | SQL Editor Supabase après `03_security_hardening.sql` et la migration API `20261230_photo_catalogs_and_likes.sql` |

## Migrations backend complémentaires

Les tables métier ajoutées ultérieurement côté API (`email_logs`, `retention_notifications_log`, `retention_offers`, `newsletter_subscribers`, `site_settings`, `admin_activity_logs`, `vip_friend_invites`, `user_devices`, `media_likes`, `media_favorites`, etc.) sont gérées dans le dépôt backend `samoentrepreneur/api`.
