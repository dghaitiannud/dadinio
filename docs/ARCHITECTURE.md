# Architecture Frontend — HAITIAN NUD (`haitian-nud-media`)

Ce document décrit l'organisation technique de l'application frontend, son routage, ses contextes globaux, ses règles d'accès VIP et ses interactions avec Supabase et l'API Node.js (`https://api.haitiannud.com`).

## 1. Vue d'ensemble des couches

```text
Browser / PWA (Service Worker public/sw.js + IndexedDB offline-store)
  └── React 19 + Wouter Router (src/App.tsx)
        ├── Providers globaux :
        │     ThemeProvider -> MotionConfig -> TooltipProvider -> AuthProvider
        │     -> SiteSettingsProvider -> SupportModalProvider -> QueryClientProvider
        ├── Layouts :
        │     AuthLayout  (/login, /forgot-password, /reset-password — sans header/footer/bottom-nav)
        │     Layout      (Header + Command Search + SupportDialog + BottomNav Liquid Glass + Footer)
        └── Services de données :
              ├── Supabase Client (src/lib/supabase.ts, supabase-db.ts) : Auth, catalogues, profils, RLS
              └── API Node.js (https://api.haitiannud.com) : paiements, médias sociaux, VIP, admin, emails
```

## 2. Table des routes

Définie dans `haitian-nud-media/src/App.tsx`.

| Route | Composant | Accès | Description |
| --- | --- | --- | --- |
| `/` | `Home` | Public | Accueil éditorial, vidéos récentes, rayon Shorts horizontal, aperçu catalogues photos |
| `/shorts` | `ShortsPage` | Public | Flux vertical dédié au format Shorts |
| `/photos` | `PhotosPage` | Public | Grille des catalogues photos groupés par créateur/modèle |
| `/photos/:slug` | `PhotoCatalogDetailPage` | Public | Visionneuse de catalogue (Deck tactile 3D sur mobile, Studio + filmstrip sur desktop) |
| `/vip-catalog` | `VipCatalog` | Public (filtré VIP) | Catalogue dédié aux contenus VIP |
| `/watch/:id` | `Watch` | Public (gating VIP) | Lecteur vidéo hybride HLS/MP4, tiroir paramètres en portail, commentaires, vidéos similaires (« À suivre ») |
| `/search` | `SearchRedirect` | Public | Redirection de compatibilité vers `/` avec ouverture automatique de la recherche instantanée unifiée (`Cmd/Ctrl + K`) |
| `/plans` | `Plans` | Public | Offres VIP (Découverte 7j, Mensuel, Trimestriel, Annuel) et tunnel MonCash/NatCash/Tranzak |
| `/tranzak-checkout` | `TranzakCheckout` | Authentifié | Initialisation et suivi de paiement Tranzak |
| `/payment/return` | `PaymentReturn` | Public | Page de retour après paiement en ligne |
| `/payment/cancel` | `PaymentCancel` | Public | Page d'annulation de paiement |
| `/account` | `Account` | Authentifié | Espace membre (statut VIP, profil ami, historique, favoris, appareils, newsletter, sécurité) |
| `/downloads` | `DownloadsPage` | Public (gating VIP) | Gestion des téléchargements et lecture hors ligne (IndexedDB) |
| `/live` | `Live` | Authentifié | Flux en direct (`@mux/mux-player-react`) |
| `/admin` | `Admin` | Admin uniquement | Console d'administration multi-onglets (desktop + mobile) |
| `/admin-live` | `AdminLive` | Admin autorisé | Gestion des diffusions live |
| `/login` | `LoginPage` | Standalone (`AuthLayout`) | Connexion / inscription avec préservation du paramètre `?next=` |
| `/forgot-password` | `ForgotPasswordPage` | Standalone (`AuthLayout`) | Demande de réinitialisation de mot de passe |
| `/reset-password` | `ResetPasswordPage` | Standalone (`AuthLayout`) | Définition d'un nouveau mot de passe |
| `/legal` | `Legal` | Public | Mentions légales, confidentialité et conditions d'utilisation |

Convention de nommage : aucune route ni redirection `/vip` ne doit être ajoutée ; les routes officielles sont `/plans` (abonnement) et `/vip-catalog` (catalogue VIP).

## 3. Navigation et ergonomie

- **Mobile (`< 768px`)** : barre inférieure flottante Liquid Glass (`src/components/bottom-nav.tsx`) à 4 onglets (`Accueil`, `Shorts`, `Photos`, `Compte`). La page `/plans` reste volontairement masquée de la barre de navigation et accessible via les appels à l'action et liens directs.
- **Desktop (`>= 768px`)** : barre supérieure épurée (`src/components/header.tsx`) avec recherche rapide (`Cmd/Ctrl + K` via `src/components/global-command-search.tsx`), accès rapide au centre de support (`SupportDialog`), menu compte compact en `Popover` (statut VIP, langue, thème, accès compte/admin/déconnexion).
- **Support centralisé** : le bouton flottant persistant a été retiré au profit d'un modal `SupportDialog` (`src/components/support-dialog.tsx`) piloté par `SupportModalProvider` (`src/lib/support-modal-context.tsx`), réunissant l'assistant IA, les liens dynamiques WhatsApp/Telegram (`site_settings`) et les tickets support.

## 4. Modules fonctionnels clés

### 4.1 Authentification et redirections (`src/lib/auth-context.tsx`, `src/components/protected-route.tsx`, `src/lib/auth-redirect.ts`)

- `RequireAuth` attend explicitement la fin de l'hydratation de session (`isLoading === false`) avant toute redirection.
- En cas d'accès non authentifié à une route protégée (ex. `/account?friend_invite=...`), l'utilisateur est redirigé vers `/login?next=<encoded_path>`, puis renvoyé automatiquement vers la destination initiale après connexion.
- Les comptes bloqués (`blocked = true`) se voient interdire la connexion avec affichage explicite du motif de blocage.
- Gestion des appareils actifs via `src/lib/device-session.ts` et invitations de profil ami dans `src/components/account/vip-features-cards.tsx` (expiration alignée sur le parrain VIP ; les invités VIP bénéficient des avantages VIP hors capacité de ré-inviter).

### 4.2 Lecteur vidéo hybride (`src/components/player/`)

- `hybrid-video-player.tsx` : sélection automatique HLS (`hls.js`) ou MP4 progressif selon le navigateur et le flux.
- `player-settings.tsx` : panneau de paramètres (qualité, vitesse de lecture, mode économie de données) rendu via `createPortal` en tiroir compact (`vaul` / sheet responsive) pour éviter tout débordement vertical sur mobile.
- Gating VIP : restriction de qualité et affichage publicitaire (`src/components/ad-overlay.tsx`) pour les comptes gratuits ; Full HD, sans publicité, lecture fluide et téléchargements hors ligne débloqués pour les comptes VIP actifs (payants ou invités).

### 4.3 Catalogues photos (`src/components/photos/`)

- `photo-catalog-card.tsx` : cartes de couverture groupées par modèle/créateur (compteur de photos, accès direct `/photos/:slug`).
- `photo-catalog-viewer.tsx` :
  - **Mobile** : deck interactif gestuel avec swipe gauche/droite (Framer Motion), actions flottantes (like, favori, partage).
  - **Desktop** : studio plein format avec navigation clavier (flèches gauche/droite, `Echap`), bande pellicule (filmstrip) en bas et panneau latéral de métadonnées/interactions.
- Synchronisation des likes et favoris via `src/lib/cloud-library.ts` (API `samoentrepreneur/api` + persistance locale de repli).

### 4.4 Paramètres dynamiques du site (`src/lib/site-settings.tsx`)

- Charge `GET https://api.haitiannud.com/api/public/site-settings` avec cache client et valeurs de repli sûres.
- Alimente dynamiquement la page `/plans`, le footer (`src/components/footer.tsx`) et le modal `SupportDialog` (WhatsApp, Telegram, email support, réseaux sociaux, bannières).

### 4.5 Console d'administration autonome (`admin/` — `https://admin.haitiannud.com`)

La console d'administration a été extraite dans son propre projet Vite autonome à la racine du dépôt (`admin/`), strictement accessible sur `admin.haitiannud.com` (aucune route `/admin` ni `/admin-live` n'est exposée sur `www.haitiannud.com`) :

- `AdminShell` (`admin/src/components/layout/admin-shell.tsx`) : barre latérale pliable (`256px` / `72px` rail compact), topbar avec recherche globale `Cmd+K`, centre **Tâches & Activité** en temps réel, sélecteur thème (Obsidian Dark / Editorial Light) et langue (`FR/HT/EN/ES`)
- `DashboardTab` : accueil éditorial, file d'actions prioritaires (reçus VIP en attente, tickets ouverts, expirations 7j), KPIs tabulaires et activité récente
- `PaymentsHubTab` / `VipRequestsTab` : validation/refus des reçus MonCash/NatCash avec motif obligatoire + réconciliation Tranzak
- `UsersTab` : annuaire membres, VIP payants et invités, attribution/rétrogradation VIP, blocage/déblocage avec motif, export CSV/JSON
- `ContentHubTab` / `VideosTab` / `PhotosTab` / `AdsTab` / `BannerTab` / `LiveStudioTab` : vidéos MP4→HLS SSE, catalogues photos, publicités, bannière d'accueil et Studio Live Mux
- `NewsletterHubTab` / `TicketsTab` / `AlertsTab` : campagnes newsletter multilingues, boîte de réception tickets et notifications push
- `SiteSettingsTab` : édition à chaud de `site_settings` par onglets thématiques (`PUT /api/admin/site-settings`)
- `LogsTab` : journal d'audit admin, logs emails, rétention VIP et exports CSV/JSON (`GET /api/admin/export`)

### 4.6 PWA et mode hors ligne

- `public/sw.js` : Service Worker (cache réseau d'abord avec fallback cache statique `haitiannud-v4`, réception des Web Push). Les appels `/api/`, `supabase` et `api.haitiannud.com` ne sont jamais mis en cache par le Service Worker.
- `src/lib/offline-store.ts` : stockage IndexedDB des médias téléchargés pour les comptes VIP actifs.
