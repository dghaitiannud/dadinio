# HAITIAN NUD Media — Frontend (`dadinio`)

Application web progressive (PWA) de la plateforme **HAITIAN NUD** (`https://www.haitiannud.com`), conçue avec React 19, TypeScript, Vite 7, Tailwind CSS v4, shadcn/ui, Framer Motion et Supabase.

## Structure du dépôt

Le répertoire `haitian-nud-media/` constitue la racine applicative configurée sur Vercel (`Root Directory: haitian-nud-media`). Ne pas renommer ni déplacer ce dossier sans mettre à jour la configuration du projet Vercel.

```text
.
├── docs/                           # Documentation technique et système de design
│   ├── ARCHITECTURE.md             # Architecture frontend, routes, états et flux API
│   ├── DEPLOYMENT.md               # Déploiement Vercel, variables d'environnement et PWA
│   ├── DESIGN_SYSTEM.md            # Tokens de design, surfaces, typographie et motion
│   └── I18N.md                     # Convention multilingue FR / HT / EN / ES
├── supabase/                       # Scripts SQL d'initialisation et de durcissement
│   ├── README.md                   # Ordre d'exécution et prérequis Postgres/Storage
│   ├── 01_schema.sql               # Schéma relationnel initial
│   ├── 02_setup.sql                # Bootstrap complet initial (environnement vierge)
│   ├── 03_security_hardening.sql   # Politiques RLS et fonctions SECURITY DEFINER
│   └── 04_storage_hardening.sql    # Durcissement des buckets Supabase Storage
├── admin/                          # Console d'administration autonome (admin.haitiannud.com)
│   ├── public/                     # Logo, favicon et robots.txt (Disallow: /)
│   ├── scripts/                    # Vérification i18n (fr, ht, en, es)
│   ├── src/
│   │   ├── components/             # AdminShell, TasksPopover, CommandPalette, vues métier, ui
│   │   ├── lib/                    # DomainGuard (admin.haitiannud.com), Auth, Supabase, SSE, Tasks
│   │   ├── locales/                # Dictionnaires de traduction (fr, ht, en, es)
│   │   ├── pages/                  # Login admin, Reset password, DomainBlocked, AccessDenied
│   │   ├── App.tsx                 # Routeur admin + garde de domaine
│   │   └── index.css               # Tokens Design System v2 (Obsidian Dark + Editorial Light)
│   ├── .env.example                # Variables publiques (VITE_SUPABASE_*, VITE_ADMIN_ALLOWED_HOSTS)
│   ├── package.json                # Dépendances et scripts admin
│   ├── vercel.json                 # Rewrites SPA + en-têtes noindex / sécurité
│   └── vite.config.ts              # Configuration Vite + Tailwind v4
├── haitian-nud-media/              # Application web publique Vite (racine Vercel www.haitiannud.com)
│   ├── public/                     # Assets statiques, manifest PWA et Service Worker
│   ├── scripts/                    # Vérification i18n et transcodage HLS/MP4 (FFmpeg)
│   ├── src/
│   │   ├── components/             # Composants métier, motion, player, photos, ui
│   │   ├── hooks/                  # Hooks personnalisés
│   │   ├── lib/                    # Contextes auth/settings/support, Supabase, offline IndexedDB
│   │   ├── locales/                # Dictionnaires de traduction (fr, ht, en, es)
│   │   ├── pages/                  # Vues applicatives (wouter)
│   │   ├── App.tsx                 # Routeur principal et layouts (Layout / AuthLayout)
│   │   ├── i18n.ts                 # Configuration i18next
│   │   ├── index.css               # Tokens CSS et styles globaux Tailwind v4
│   │   └── main.tsx                # Point d'entrée React
│   ├── .env.example                # Exemple de variables publiques autorisées
│   ├── components.json             # Configuration shadcn/ui
│   ├── package.json                # Dépendances et scripts applicatifs
│   ├── tsconfig.json               # Configuration TypeScript
│   ├── vercel.json                 # Rewrites SPA et en-têtes de cache Vercel
│   └── vite.config.ts              # Configuration Vite + Tailwind v4
└── package.json                    # Scripts racine proxy vers haitian-nud-media/ et admin/
```

## Pile technique

- **Interface** : React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4, shadcn/ui (Radix UI, Vaul, cmdk, Sonner)
- **Animations et micro-interactions** : Framer Motion (`MotionConfig reducedMotion="user"`), `react-useanimations` + `lottie-web`, Lucide React
- **Routage et données** : `wouter`, `@tanstack/react-query`, `@supabase/supabase-js`
- **Lecteur vidéo et live** : `hls.js` (streaming adaptatif hybride HLS/MP4), `@mux/mux-player-react`
- **Internationalisation** : `i18next`, `react-i18next`, `i18next-browser-languagedetector` (`fr`, `ht`, `en`, `es`)
- **Backend associé** : API Node.js / PM2 (`https://api.haitiannud.com`, dépôt `samoentrepreneur/api`) et Supabase self-hosted

## Démarrage rapide

### Prérequis

- Node.js 22+ (24 recommandé pour alignement Vercel)
- npm 10+

### Installation et développement local

```bash
# 1. Installer les dépendances de l'application web publique et/ou de l'admin
npm run install:web
npm run install:admin

# 2. Copier la configuration d'environnement publique
cp haitian-nud-media/.env.example haitian-nud-media/.env.local
cp admin/.env.example admin/.env.local
# Renseigner VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY

# 3. Démarrer le serveur de développement Vite
npm run dev        # Site public (port 5173)
npm run dev:admin  # Panel admin (port 5174)
```

### Commandes disponibles depuis la racine

| Commande | Action |
| --- | --- |
| `npm run install:web` | Installe les dépendances dans `haitian-nud-media/` |
| `npm run install:admin` | Installe les dépendances dans `admin/` |
| `npm run dev` | Lance le serveur de développement Vite du site public |
| `npm run dev:admin` | Lance le serveur de développement Vite du panel admin |
| `npm run typecheck` | Vérifie les types TypeScript de `haitian-nud-media/` |
| `npm run typecheck:admin` | Vérifie les types TypeScript de `admin/` |
| `npm run i18n:check` | Contrôle la parité des clés de traduction (`haitian-nud-media/`) |
| `npm run i18n:check:admin` | Contrôle la parité des clés de traduction (`admin/`) |
| `npm run build` | Génère le bundle de production dans `haitian-nud-media/dist/public` |
| `npm run build:admin` | Génère le bundle de production dans `admin/dist/public` |
| `npm run preview` | Prévisualise le build du site public en local |
| `npm run preview:admin` | Prévisualise le build du panel admin en local |
| `npm run transcode -- <video> [sortie]` | Encode une vidéo en MP4 FastStart + HLS multi-débit via FFmpeg |

## Documentation

- [Architecture frontend et contrats API](docs/ARCHITECTURE.md)
- [Système de design (Design System v2)](docs/DESIGN_SYSTEM.md)
- [Guide de déploiement Vercel et PWA](docs/DEPLOYMENT.md)
- [Workflow d'internationalisation (FR / HT / EN / ES)](docs/I18N.md)
- [Scripts SQL Supabase et durcissement](supabase/README.md)
