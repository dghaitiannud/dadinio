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
├── haitian-nud-media/              # Application web Vite (racine Vercel)
│   ├── public/                     # Assets statiques, manifest PWA et Service Worker
│   ├── scripts/                    # Vérification i18n et transcodage HLS/MP4 (FFmpeg)
│   ├── src/
│   │   ├── components/             # Composants métier, motion, player, photos, admin, ui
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
└── package.json                    # Scripts racine proxy vers haitian-nud-media/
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
# 1. Installer les dépendances de l'application web
npm run install:web

# 2. Copier la configuration d'environnement publique
cp haitian-nud-media/.env.example haitian-nud-media/.env.local
# Renseigner VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY

# 3. Démarrer le serveur de développement Vite
npm run dev
```

### Commandes disponibles depuis la racine

| Commande | Action |
| --- | --- |
| `npm run install:web` | Installe les dépendances dans `haitian-nud-media/` |
| `npm run dev` | Lance le serveur de développement Vite (`--host 0.0.0.0`) |
| `npm run typecheck` | Vérifie les types TypeScript (`tsc --noEmit`) |
| `npm run i18n:check` | Contrôle la parité des clés de traduction (`fr`, `ht`, `en`, `es`) |
| `npm run build` | Génère le bundle de production dans `haitian-nud-media/dist/public` |
| `npm run preview` | Prévisualise le build de production en local |
| `npm run transcode -- <video> [sortie]` | Encode une vidéo en MP4 FastStart + HLS multi-débit via FFmpeg |

## Documentation

- [Architecture frontend et contrats API](docs/ARCHITECTURE.md)
- [Système de design (Design System v2)](docs/DESIGN_SYSTEM.md)
- [Guide de déploiement Vercel et PWA](docs/DEPLOYMENT.md)
- [Workflow d'internationalisation (FR / HT / EN / ES)](docs/I18N.md)
- [Scripts SQL Supabase et durcissement](supabase/README.md)
