# Guide de déploiement — Vercel, Supabase et PWA

## 1. Déploiement Frontend sur Vercel

Le projet Vercel **haitiannud** (`www.haitiannud.com`, `haitiannud.com`) est lié au dépôt GitHub `dghaitiannud/dadinio`.

### Configuration requise du projet Vercel

| Paramètre | Valeur attendue |
| --- | --- |
| **Root Directory** | `haitian-nud-media` |
| **Framework Preset** | `Vite` |
| **Build Command** | `vite build --config vite.config.ts` (défini dans `haitian-nud-media/vercel.json`) |
| **Output Directory** | `dist/public` |
| **Node.js Version** | `24.x` (compatible `22.x+`) |

### Règles de routage et cache (`haitian-nud-media/vercel.json`)

- **SPA Rewrite** : toute route hors `/api/*` est réécrite vers `/index.html` pour le routage client `wouter`.
- **Assets immuables** : `/assets/*` est servi avec `Cache-Control: public, max-age=31536000, immutable`.
- **Service Worker** : `/sw.js` est servi avec `Cache-Control: no-cache, no-store, must-revalidate` et `Service-Worker-Allowed: /`.

## 1.2 Déploiement Panel Admin sur Vercel (`admin.haitiannud.com`)

Créer un second projet Vercel lié au même dépôt `dghaitiannud/dadinio` et y attacher le sous-domaine `admin.haitiannud.com` :

| Paramètre | Valeur attendue |
| --- | --- |
| **Root Directory** | `admin` |
| **Framework Preset** | `Vite` |
| **Build Command** | `vite build --config vite.config.ts` (défini dans `admin/vercel.json`) |
| **Output Directory** | `dist/public` |
| **Domaine personnalisé** | `admin.haitiannud.com` |
| **Variables requises** | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ADMIN_ALLOWED_HOSTS=admin.haitiannud.com` |

- `admin/vercel.json` applique automatiquement `X-Robots-Tag: noindex, nofollow, noarchive`, `X-Frame-Options: DENY` et `Referrer-Policy: no-referrer`.
- Le garde de domaine (`admin/src/lib/domain-guard.ts`) bloque l'interface en production sur tout nom d'hôte différent de `admin.haitiannud.com`.
- Les routes `/admin` et `/admin-live` sont totalement retirées du site public (`haitian-nud-media/`).

## 2. Variables d'environnement frontend

Seules les variables préfixées `VITE_` sont exposées au bundle navigateur. Ne jamais placer de clé `service_role`, secret SMTP/Resend, clé privée VAPID ou `INTERNAL_MAIL_SECRET` dans ce dépôt ou dans les variables `VITE_*`.

| Variable | Obligatoire | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Oui | URL publique de l'instance Supabase |
| `VITE_SUPABASE_ANON_KEY` | Oui | Clé publique `anon` Supabase (protégée par RLS) |
| `VITE_MAINTENANCE_MODE` | Non (`false`) | Flag compilé au build : passer à `true` puis redéployer pour afficher l'écran de maintenance (`MaintenanceWindow`) |

Référence : `haitian-nud-media/.env.example`.

## 3. Contrôles pré-déploiement (CI locale)

Avant de fusionner une Pull Request vers `main`, exécuter depuis la racine du dépôt :

```bash
npm run typecheck
npm run i18n:check
npm run build
```

Les trois commandes doivent retourner le code de sortie `0`.

## 4. Base de données Supabase

Les scripts SQL d'initialisation et de sécurité du frontend se trouvent dans [`supabase/`](../supabase/README.md).
Les migrations applicatives serveur (`email_logs`, `retention_notifications_log`, `newsletter_subscribers`, `site_settings`, `admin_activity_logs`, `media_likes`, `media_favorites`, etc.) sont versionnées et appliquées depuis le dépôt backend `samoentrepreneur/api`.

## 5. Mise à jour du Service Worker (PWA)

Si une mise à jour modifie des fichiers statiques critiques dans `haitian-nud-media/public/` :

1. Incrémenter la constante `CACHE_NAME` dans `haitian-nud-media/public/sw.js` (ex. `haitiannud-v4` -> `haitiannud-v5`).
2. Vérifier que les appels vers `/api/`, `supabase` et `api.haitiannud.com` restent exclus du cache.
3. Redéployer sur Vercel (`vercel.json` garantit l'absence de cache HTTP sur `/sw.js`).
