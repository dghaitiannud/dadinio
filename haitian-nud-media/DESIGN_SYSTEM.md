# DESIGN SYSTEM — HAITIANNUD (v2.0)

> **Statut** : Spécification de référence prête pour implémentation dans `haitian-nud-media` (`Tailwind CSS v4` + `shadcn/ui new-york` + `Framer Motion v12` + `useLayouts` + `MicroInteractions UI` + `useAnimations` + chorégraphies `Screenrove Motion`).
> **Standard** : Plateforme média internationale premium — sobre, rapide, tactile, accessible **WCAG 2.2 AA**, sans emojis, 100 % multilingue (`fr`, `ht`, `en`, `es`).

---

## 1. Direction Artistique & Principes Fondateurs

### Identité : *Obsidian Cinema & Editorial Clarity*
HAITIANNUD adopte une esthétique de galerie cinéma contemporaine inspirée des standards internationaux (Apple TV+, MUBI, YouTube Dark, Stripe Checkout) :

1. **Le contenu média règne** : les surfaces de l'interface restent neutres (noir obsidienne profond `#09090B` par défaut, blanc éditorial `#FAFAFA` en mode clair) pour ne jamais concurrencer les couleurs des vidéos et photographies.
2. **Hiérarchie monochrome + accent VIP discipliné** :
   - Les actions primaires standards utilisent le contraste monochrome pur (blanc sur noir en Dark Mode, noir sur blanc en Light Mode — en harmonie totale avec les templates emails HAITIANNUD).
   - Le **Champagne Gold (`#EAB308` / `#F5C451`)** est un **token sémantique exclusivement réservé à l'écosystème VIP** (badges VIP, anneau d'avatar membre VIP, badge économie `-22 %`, actions de déblocage Premium).
   - Retrait définitif du bleu électrique (`#1E66FF`) et du cyan (`#0BAAC8`) hérités de l'ancien `index.css`.
3. **Verre liquide maîtrisé (Liquid Glass)** : utilisé ponctuellement pour les contrôles flottants au-dessus du média (Bottom Nav mobile, barre d'actions du deck photo, pilules lecteur), jamais abusivement sur les cartes de formulaire.
4. **Mouvement physique, jamais gratuit** : chaque transition répond à une intention spatiale (glissement de pilule, physique du deck 3D, tiroir de réglages). Zéro clignotement promotionnel (`animate-bounce`, `animate-spin` décoratif, halos néon).
5. **Zéro emoji dans l'interface** : uniquement des icônes vectorielles cohérentes (`lucide-react` trait `1.75px` et micro-icônes animées `useAnimations`).

---

## 2. Architecture des Tokens en 3 Couches

Le système repose sur une séparation stricte **Primitives -> Sémantiques -> Composants**, intégrée dans `src/index.css` avec `@theme inline` (Tailwind CSS v4) et les variables attendues par `shadcn/ui`.

```
+-------------------------------------------------------------------+
| Couche 3 : Component Tokens  (--nav-glass-bg, --deck-card-radius) |
+-------------------------------------------------------------------+
| Couche 2 : Semantic Tokens   (--background, --vip, --surface-2)   |
+-------------------------------------------------------------------+
| Couche 1 : Primitive Tokens  (--hn-obsidian-950, --hn-gold-400)   |
+-------------------------------------------------------------------+
```

### 2.1 Couche 1 — Primitive Tokens (Valeurs brutes immuables)

```css
:root {
  /* Neutres Obsidian (sans dominante bleu-nuit) */
  --hn-neutral-0:   #FFFFFF;
  --hn-neutral-50:  #FAFAFA;
  --hn-neutral-100: #F4F4F5;
  --hn-neutral-200: #E4E4E7;
  --hn-neutral-300: #D4D4D8;
  --hn-neutral-400: #A1A1AA;
  --hn-neutral-500: #71717A;
  --hn-neutral-600: #52525B;
  --hn-neutral-700: #3F3F46;
  --hn-neutral-800: #27272A;
  --hn-neutral-900: #18181B;
  --hn-neutral-925: #111114;
  --hn-neutral-950: #09090B;
  --hn-neutral-1000:#000000;

  /* Accent VIP Champagne Gold */
  --hn-gold-300:    #FDE047;
  --hn-gold-400:    #F5C451;
  --hn-gold-500:    #D9A126;
  --hn-gold-600:    #A67710;

  /* États sémantiques */
  --hn-red-500:     #EF4444;
  --hn-red-600:     #DC2626;
  --hn-green-500:   #10B981;
  --hn-green-600:   #059669;
  --hn-amber-500:   #F59E0B;
  --hn-rose-500:    #F43F5E; /* Like / Coeur actif */

  /* Échelle d'espacement (base 4px) */
  --space-1: 0.25rem;  /*  4px */
  --space-2: 0.5rem;   /*  8px */
  --space-3: 0.75rem;  /* 12px */
  --space-4: 1rem;     /* 16px */
  --space-5: 1.25rem;  /* 20px */
  --space-6: 1.5rem;   /* 24px */
  --space-8: 2rem;     /* 32px */
  --space-10: 2.5rem;  /* 40px */
  --space-12: 3rem;    /* 48px */
  --space-16: 4rem;    /* 64px */

  /* Rayons de courbure */
  --radius-xs:   0.375rem; /*  6px - badges, chips compacts */
  --radius-sm:   0.5rem;   /*  8px - boutons compacts */
  --radius-md:   0.75rem;  /* 12px - inputs, items de menu */
  --radius-lg:   1rem;     /* 16px - cartes standard */
  --radius-xl:   1.25rem;  /* 20px - modales, cartes médias */
  --radius-2xl:  1.5rem;   /* 24px - deck photo, récapitulatifs */
  --radius-full: 9999px;   /* capsules, avatars, Liquid Glass nav */

  /* Z-index normalisés (anti-collision) */
  --z-base:     0;
  --z-sticky:   30;  /* barres d'onglets collantes */
  --z-header:   40;  /* header desktop & mobile */
  --z-nav:      50;  /* Bottom Nav Liquid Glass */
  --z-popover:  60;  /* Popover Compte, PlayerSettings desktop */
  --z-drawer:   70;  /* Vaul Drawers (PlayerSettings mobile, Support mobile) */
  --z-modal:    80;  /* Dialogs, Photo Viewer plein écran */
  --z-overlay:  100; /* AgeGate, DeviceLimitOverlay */
  --z-toast:    110; /* Sonner toasts */
}
```

### 2.2 Couche 2 — Semantic Tokens (Obsidian Dark par défaut + Editorial Light)

```css
/* Mode Sombre (Défaut plateforme — classe .dark sur <html>) */
.dark {
  --background:            #09090B;
  --surface-1:             #111114; /* Cartes, groupes Account */
  --surface-2:             #18181C; /* Popovers, menus, états survol */
  --surface-3:             #222228; /* Inputs actifs, chips sélectionnés */

  --foreground:            #FAFAFA;
  --foreground-secondary:  #D4D4D8;
  --muted:                 #18181C;
  --muted-foreground:      #A1A1AA; /* Contraste >= 7.2:1 sur #09090B */

  --card:                  #111114;
  --card-foreground:       #FAFAFA;
  --popover:               #141418;
  --popover-foreground:    #FAFAFA;

  /* Primaire monochrome pur (haute lisibilité) */
  --primary:               #FAFAFA;
  --primary-foreground:    #09090B;

  --secondary:             #1E1E24;
  --secondary-foreground:  #FAFAFA;
  --accent:                #1E1E24;
  --accent-foreground:     #FAFAFA;

  /* Token dédié VIP */
  --vip:                   #F5C451;
  --vip-hover:             #FDE047;
  --vip-foreground:        #09090B;
  --vip-subtle:            rgba(245, 196, 81, 0.14);
  --vip-border:            rgba(245, 196, 81, 0.32);

  /* États */
  --destructive:           #EF4444;
  --destructive-foreground:#FFFFFF;
  --success:               #10B981;
  --warning:               #F59E0B;
  --like:                  #F43F5E;
  --live:                  #EF4444;

  /* Bordures & Focus */
  --border:                rgba(255, 255, 255, 0.09);
  --border-strong:         rgba(255, 255, 255, 0.16);
  --input:                 rgba(255, 255, 255, 0.12);
  --ring:                  #FAFAFA;
  --ring-vip:              #F5C451;
}

/* Mode Clair Éditorial (optionnel via sélecteur Apparence) */
:root {
  --background:            #FAFAFA;
  --surface-1:             #FFFFFF;
  --surface-2:             #F4F4F5;
  --surface-3:             #E4E4E7;

  --foreground:            #09090B;
  --foreground-secondary:  #3F3F46;
  --muted:                 #F4F4F5;
  --muted-foreground:      #52525B; /* Contraste >= 7.0:1 sur #FAFAFA */

  --card:                  #FFFFFF;
  --card-foreground:       #09090B;
  --popover:               #FFFFFF;
  --popover-foreground:    #09090B;

  --primary:               #09090B;
  --primary-foreground:    #FAFAFA;

  --secondary:             #F4F4F5;
  --secondary-foreground:  #09090B;
  --accent:                #F4F4F5;
  --accent-foreground:     #09090B;

  --vip:                   #D9A126;
  --vip-hover:             #C48F1A;
  --vip-foreground:        #09090B;
  --vip-subtle:            rgba(217, 161, 38, 0.14);
  --vip-border:            rgba(217, 161, 38, 0.35);

  --destructive:           #DC2626;
  --destructive-foreground:#FFFFFF;
  --success:               #059669;
  --warning:               #D97706;
  --like:                  #E11D48;
  --live:                  #DC2626;

  --border:                rgba(9, 9, 11, 0.09);
  --border-strong:         rgba(9, 9, 11, 0.18);
  --input:                 rgba(9, 9, 11, 0.14);
  --ring:                  #09090B;
  --ring-vip:              #D9A126;
}
```

### 2.3 Couche 3 — Component Tokens & Recette Liquid Glass

```css
.dark {
  /* Liquid Glass (Bottom Nav + Docks flottants média) */
  --glass-bg:              rgba(18, 18, 22, 0.72);
  --glass-bg-fallback:     rgba(18, 18, 22, 0.96);
  --glass-border:          rgba(255, 255, 255, 0.14);
  --glass-specular:        inset 0 1px 0 rgba(255, 255, 255, 0.20),
                           inset 0 -1px 0 rgba(255, 255, 255, 0.05);
  --glass-shadow:          0 14px 36px rgba(0, 0, 0, 0.55);
  --glass-active-pill:     rgba(255, 255, 255, 0.14);
  --glass-active-border:   rgba(255, 255, 255, 0.10);
  --glass-blur:            24px;
  --glass-saturate:        180%;

  /* Cartes Catalogue Photo */
  --catalog-radius:        1.25rem;
  --deck-card-radius:      1.5rem;
  --deck-shadow:           0 24px 60px rgba(0, 0, 0, 0.65);

  /* Conteneurs d'action */
  --control-height-sm:     2.25rem; /* 36px */
  --control-height-md:     2.75rem; /* 44px - cible tactile minimale */
  --control-height-lg:     3rem;    /* 48px - Auth & CTA principal */
}

:root {
  --glass-bg:              rgba(255, 255, 255, 0.78);
  --glass-bg-fallback:     rgba(255, 255, 255, 0.96);
  --glass-border:          rgba(9, 9, 11, 0.10);
  --glass-specular:        inset 0 1px 0 rgba(255, 255, 255, 0.90);
  --glass-shadow:          0 12px 32px rgba(9, 9, 11, 0.12);
  --glass-active-pill:     rgba(9, 9, 11, 0.08);
  --glass-active-border:   rgba(9, 9, 11, 0.06);
  --glass-blur:            24px;
  --glass-saturate:        160%;
}
```

> [!NOTE]
> **Règle Liquid Glass sur appareils contraints** : utiliser `@supports (backdrop-filter: blur(1px))` pour activer le flou et basculer sur `--glass-bg-fallback` sinon. Ne jamais imbriquer deux couches `backdrop-filter` l'une dans l'autre (coût GPU élevé sur mobile Android/iOS).

---

## 3. Système Typographique

Correction de l'incohérence existante (`--app-font-serif` pointait vers `Inter Tight`). Nous renommons proprement les familles en `--font-display`, `--font-sans` et `--font-mono` tout en gardant un alias de transition pour `font-serif` pendant la migration.

| Rôle | Police | Graisses | Taille / Interligne | Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display Hero** | `Inter Tight` | `600`, `700` | `clamp(2.25rem, 5vw, 4rem)` / `1.05` | `-0.03em` | Titre Hero Accueil uniquement |
| **Page Title (H1)** | `Inter Tight` | `600` | `clamp(1.75rem, 3vw, 2.5rem)` / `1.15` | `-0.025em` | Titres de pages (`/plans`, `/account`, `/photos`, `/login`) |
| **Section Title (H2)** | `Inter Tight` | `600` | `1.375rem` – `1.75rem` / `1.2` | `-0.02em` | Sections Accueil (*Nouvelles vidéos*, *Shorts*, *Catalogues Photos*) |
| **Card Title (H3)** | `Inter` | `600` | `0.9375rem` (`15px`) / `1.35` | `-0.01em` | Titres vidéo, noms de modèles/catalogues (`Dafca`) |
| **Body** | `Inter` | `400`, `500` | `0.875rem` – `0.9375rem` (`14–15px`) / `1.55` | `0` | Descriptions, réponses Assistant Dafca, FAQ, paramètres |
| **Caption / Meta** | `Inter` | `400`, `500` | `0.75rem` (`12px`) / `1.4` | `0.005em` | Vues, dates relatives, compteurs de photos (`18 photos`) |
| **Micro Label** | `Inter` | `600` | `0.625rem` – `0.6875rem` (`10–11px`) / `1.2` | `0.02em` | Libellés Bottom Nav, badges `VIP`, `Full HD`, `12:45` |
| **Tabular Numbers** | `Inter` (`font-variant-numeric: tabular-nums`) | `500`, `600` | Selon rôle | `0` | **Obligatoire** sur tous les prix (`3 000 HTG`, `\$23`), durées vidéo, compteurs likes/vues et index deck (`3 / 18`) |

---

## 4. Grille, Conteneurs & Breakpoints Responsive

| Breakpoint | Plage | Layout Shell | Grille Vidéos | Grille Catalogues Photo (`3:4`) | Rail Shorts (`9:16`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Mobile** | `< 768px` | Header `56px` + Liquid Glass Bottom Nav (`pb-28` sur `<main>`) | `1` colonne (ou `2` sur recherche) | `2` colonnes (`gap-3`) / Rail horizontal Accueil | Scroll horizontal `snap-x` (`148px` par carte) |
| **Tablet** | `768px – 1023px` | Header `64px` (Bottom Nav masquée), Popover Compte | `2` ou `3` colonnes (`gap-5`) | `3` colonnes (`gap-4`) | `4` cartes visibles |
| **Desktop** | `1024px – 1279px` | Header `64px` (`max-w-7xl px-6`), Popover Compte + `Cmd+K` | `4` colonnes (`gap-6`) | `4` colonnes (`gap-5`) | `5` cartes visibles |
| **Wide** | `>= 1280px` | Header `64px` (`max-w-[1360px] px-8`) | `4` colonnes (`gap-6`) | `5` colonnes (`gap-6`) | `6` cartes visibles |

- **Pages Auth (`/login`, `/forgot-password`, `/reset-password`)** : conteneur plein écran `min-h-[100dvh]`, zéro padding réservé à la Bottom Nav, split `50/50` dès `lg:`.
- **Page Watch (`/watch/:id`)** : `1` colonne mobile (lecteur bord à bord `rounded-none sm:rounded-2xl` pour maximiser la largeur d'écran), grille `minmax(0, 1fr) 360px` dès `lg:`.
- **Page Photo Catalog Viewer (`/photos/:slug`)** : plein écran `100dvh` sur mobile (Deck 3D swipeable), vue Studio `minmax(0, 1fr) 320px` sur desktop (Coverflow + Filmstrip ou Planche Contact).

---

## 5. Inventaire des Composants (shadcn/ui + Domaine HAITIANNUD)

### 5.1 Primitives shadcn/ui (`src/components/ui/`, style `new-york`)

| Composant shadcn/ui | Variants / Règles HAITIANNUD | Usages clés |
| :--- | :--- | :--- |
| **Button** | `primary` (monochrome pur), `vip` (Champagne Gold `--vip` texte noir), `secondary`, `ghost`, `outline`, `destructive` · Tailles `sm (36px)`, `md (44px)`, `lg (48px)`, `icon (44px)` · Rayons `rounded-full` pour CTA principaux, `rounded-xl` pour actions utilitaires | Partout |
| **Input / Textarea** | Hauteur `48px` (`h-12`) en Auth/Checkout, `44px` ailleurs, fond `--surface-1`, bordure `--input`, focus propre sans halo jaune sur les formulaires non-VIP | Login, Account, SupportDialog, Admin |
| **Dialog** | Desktop modals (`rounded-2xl`, `bg-popover`, overlay `bg-black/75 backdrop-blur-sm`) | `SupportDialog` (desktop), éditions rapides, confirmations |
| **Drawer (`vaul`)** | Mobile bottom sheets (`rounded-t-[24px]`, poignée `36x4px`, `max-h-[85dvh]`, `pb-safe`) | `PlayerSettings` (mobile), `SupportDialog` (mobile), filtres mobile |
| **Popover / DropdownMenu** | Surface `--surface-2`, bordure `--border-strong`, `rounded-2xl`, `collisionPadding={12}` | `AccountPopover` (desktop), `PlayerSettings` (desktop), sélecteur langue |
| **Tabs** | Style pilule segmentée (`Discrete Tabs`) ou liste verticale (`Vertical Tabs`) | `SupportDialog`, `Account` desktop, `Home` filtres |
| **Command** | Modale raccourci `Cmd+K` / `Ctrl+K` | Recherche globale Desktop (Vidéos + Catalogues Photos + Pages) |
| **Badge** | `vip` (`--vip` / `--vip-subtle`), `live` (`--live`), `neutral` (`--surface-2`), `outline` | Cartes vidéo, catalogues photos, statut compte, Shorts *Bientôt* |
| **Accordion** | Séparateurs fins `border-border/60`, transition hauteur fluide | FAQ intégrée dans `SupportDialog` |
| **Switch** | Piste neutre `--surface-3`, état actif `--primary` (ou `--vip` sur options VIP) | Newsletter, Push, Boucle lecteur, Thème |
| **Skeleton** | Shimmer subtil `--surface-2`, ratio strictement identique au composant réel (`aspect-video`, `aspect-[3/4]`, `aspect-[9/16]`) | Zéro CLS lors des chargements réseau |
| **Sonner (Toaster)** | Position `top-center` sur mobile (pour ne jamais heurter la Bottom Nav Liquid Glass), `bottom-right` sur desktop | Retours Like, Favori, Copie, Paiement, Erreurs |

### 5.2 Composants Métier HAITIANNUD (Architecture Cible)

| Composant | Rôle & Spécification | Bibliothèques associées |
| :--- | :--- | :--- |
| **`LiquidGlassBottomNav`** | Capsule flottante mobile 5 onglets (`Accueil`, `Shorts`, `Photos`, `En direct`, `Compte`), pilule active `layoutId` ressort, safe-area | `framer-motion`, pattern **useLayouts** (`Floating Capsule Dock` / `Bottom Menu`) |
| **`DesktopHeader` + `AccountPopover`** | Barre `64px` épurée, bouton recherche `Cmd+K`, icône `?` Support, avatar avec popover groupé (statut, bibliothèque, thème, langue, aide, déconnexion) | shadcn `Popover`, `Command`, **MicroInteractions UI** (`Theme Toggle`) |
| **`AuthSplitLayout`** | Layout autonome plein écran sans Header/Footer/BottomNav pour `/login`, `/forgot-password`, `/reset-password` | shadcn `Input`, `Button`, **useLayouts** (`Discrete Tabs`) |
| **`AccountHub`** | Mobile : header profil + 2 tuiles rapides (`Favoris` / `Téléchargements`) + listes groupées iOS. Desktop : `Vertical Tabs` sidebar + panneau | shadcn `Switch`, `Select`, `Avatar`, **useLayouts** (`Vertical Tabs`, `Invite Friend Card`) |
| **`PhotoCatalogCard`** | Carte portrait `3:4` avec illusion de pile arrière, avatar + nom de la personne (`Dafca`), badge compteur photos, badge VIP, bouton Favori | shadcn `Badge`, **useAnimations** (`bookmark`) |
| **`PhotoSwipeDeck` (Mobile)** | Deck 3D swipeable gauche/droite plein écran, cartes voisines inclinées, double-tap Like, barre d'actions Liquid Glass (`Précédent`, `Like`, `Favori`, `Full HD VIP`, `Suivant`) | `framer-motion`, **useLayouts** (`Coverflow Drag`, `Rolling Card Stack`), **useAnimations** (`heart`, `bookmark`, `share`, `download`) |
| **`PhotoStudioViewer` (Desktop)** | Vue hybride avec toggle `Deck Coverflow + Filmstrip` / `Planche Contact Masonry`, raccourcis clavier (`← → L F G Esc`) et panneau latéral droit `320px` | `framer-motion`, shadcn `ScrollArea`, **useAnimations** (`heart`, `bookmark`) |
| **`ShortsShelf` + `ShortsPage`** | Rail horizontal `9:16` sur l'Accueil (remplace bannière VIP) + page `/shorts` prête pour le feed vertical | `embla-carousel-react`, shadcn `Badge`, `Button` |
| **`SupportDialog`** | Modale unifiée (Dialog desktop / Drawer mobile) 3 onglets : *Assistant IA Dafca*, *Ticket*, *Contacts directs & FAQ* (`site_settings`) | shadcn `Dialog`, `Drawer`, `Tabs`, `Accordion` |
| **`PlayerSettingsSheet`** | Portal hors lecteur (`overflow-hidden`), Drawer Vaul 2 niveaux sur mobile (`max-h-[70dvh]`) / Popover Radix sur desktop, compatible plein écran | shadcn `Drawer`, `Popover`, **useAnimations** (`settings`, `lock`) |
| **`PlanCheckoutFlow`** | Sélecteur 4 formules (`role="radiogroup"`), stepper animé, barre sticky mobile `Continuer`, suivi Tranzak temps réel | shadcn `RadioGroup`, **MicroInteractions UI** (`Stepper`), **useLayouts** (`Transaction Status`, `Status Button`) |

---

## 6. Système Motion & Micro-Interactions

### 6.1 Tokens de Mouvement (Framer Motion + CSS)

| Token | Paramètres | Usage |
| :--- | :--- | :--- |
| **`spring.snappy`** | `{ type: "spring", stiffness: 420, damping: 32, mass: 0.8 }` | Pilule active Bottom Nav Liquid Glass, bascule `Discrete Tabs`, bouton tactile |
| **`spring.deck`** | `{ type: "spring", stiffness: 280, damping: 26, mass: 0.9 }` | Relâchement et passage de carte dans le Deck Photo 3D |
| **`spring.sheet`** | `{ type: "spring", stiffness: 320, damping: 34 }` | Ouverture/fermeture Drawer mobile (`PlayerSettings`, `SupportDialog`) |
| **`ease.enter`** | `[0.22, 1, 0.36, 1]` · `220ms` | Entrée Dialog, Popover, changement d'onglet |
| **`ease.exit`** | `[0.4, 0, 1, 1]` · `150ms` | Sortie rapide (toujours plus courte que l'entrée — standard Screenrove) |
| **`ease.micro`** | `[0.2, 0, 0, 1]` · `120ms` | Hover subtil, pression bouton (`active:scale-[0.97]`) |

### 6.2 Cartographie des 4 Bibliothèques Motion

1. **useLayouts** (`uselayouts.com`) : installé sélectivement composant par composant via CLI shadcn dans `src/components/motion/` (code source détenu localement, zéro dépendance opaque) :
   - Deck Photo : `Coverflow Drag` / `Rolling Card Stack`
   - Navigation : `Floating Capsule Dock` (Liquid Glass), `Discrete Tabs`, `Vertical Tabs`
   - Paiement & VIP : `Transaction Status`, `Status Button`, `Invite Friend Card`
2. **MicroInteractions UI** (`microinteractionsui.com`) :
   - `Stepper` d'abonnement (`/plans`)
   - `Theme Toggle` (Sombre / Clair avec rotation morphique soleil/lune)
   - États interactifs `Input` & `Button`
3. **useAnimations** (`react-useanimations`) :
   - Importation individuelle par icône uniquement (`import heart from "react-useanimations/lib/heart"`) pour garder le bundle léger.
   - Règle d'activation : **déclenchement sur interaction utilisateur uniquement** (clic Like/Favori, ouverture Paramètres, clic Télécharger) — jamais en boucle infinie sur les cartes statiques.
4. **Screenrove Motion** (`screenrove.com/motion`) :
   - Référentiel de chorégraphie appliqué à nos parcours :
     - **Drill-down 2 niveaux** (`PlayerSettings`) : translation X `±24px` + fade `180ms` entre vue racine et sous-vue Qualité/Vitesse.
     - **Confirmation non bloquante** : feedback optimiste immédiat sur Like / Favori / Copie, avec retour arrière automatique en cas d'erreur API.
     - **Actions destructives** (vider l'historique, révoquer un profil ami, déconnexion) : confirmation dédiée (`AlertDialog` / `Alert Drawer`) avec bouton destructif isolé.

### 6.3 Règles Strictes de Performance & Reduced Motion
- **Propriétés animées autorisées** : `transform` (`translate`, `scale`, `rotate`) et `opacity` uniquement. Interdiction d'animer `height`, `width`, `top`, `left` ou `backdrop-filter` à 60 fps.
- **Clés stables** : chaque carte du Deck Photo est identifiée par `photo.id` (jamais par son index de tableau).
- **Respect système** : `<MotionConfig reducedMotion="user">` au niveau racine d'`App.tsx` + media query CSS `@media (prefers-reduced-motion: reduce)` désactivant les translations et remplaçant les springs par des fondus courts (`120ms`).

---

## 7. Accessibilité (WCAG 2.2 AA — Non Négociable)

| Critère | Règle appliquée dans le Design System |
| :--- | :--- |
| **Contraste texte (1.4.3)** | Minimum `4.5:1` pour tout texte normal, `3:1` pour les titres larges et composants graphiques — vérifié en mode Obsidian Dark ET en mode Clair, y compris sur les surfaces Liquid Glass. |
| **Cibles tactiles (2.5.8)** | Minimum `44x44px` sur tous les boutons interactifs mobile (`48x48px` sur la Bottom Nav, les champs Auth et les actions du Deck Photo). |
| **Mouvements par glissement (2.5.7)** | Tout geste swipe/drag (Deck Photo, Vaul Drawer, Carousels) dispose systématiquement d'une alternative en 1 clic/tap (boutons `Précédent` / `Suivant` / `Fermer`). |
| **Focus clavier (2.4.7 / 2.4.11)** | Anneau double contraste (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`), jamais `outline: none` sans remplaçant. |
| **Authentification accessible (3.3.8)** | Jamais de blocage du copier-coller dans les champs mot de passe ; `autocomplete` conforme HTML5. |
| **Sémantique & Lecteurs d'écran** | Un seul `<h1>` par page ; `aria-current="page"` sur la navigation active ; `aria-live="polite"` pour l'index du deck photo et les messages du chat Dafca ; `alt` descriptif sur les photos de catalogue (et `alt=""` sur les icônes purement décoratives). |

---

## 8. Charte Éditoriale, Multilingue & Gouvernance

1. **4 langues natives obligatoires** : toute nouvelle clé UI (`bottom_nav.*`, `photos.catalog.*`, `shorts.*`, `support_modal.*`, `account.*`, `player.settings.*`) doit exister dans `fr`, `ht`, `en` et `es` (aucune chaîne en dur en français ou en créole dans les composants JSX).
2. **Zéro lien `/vip`** : toutes les redirections d'abonnement pointent vers `/plans`, le catalogue exclusif vers `/vip-catalog`, le compte vers `/account`, les catalogues photos vers `/photos` (et `/photos/:slug`), les shorts vers `/shorts`.
3. **Zéro emoji** dans l'interface, les toasts, les titres de sections, les boutons et les messages d'erreur.
4. **Données dynamiques depuis `site_settings`** : aucun numéro WhatsApp, lien Telegram, email support ou réseau social codé en dur — tous les points d'entrée (Modale Support, Page `/plans`, Footer) consomment `useSiteSettings()`.
5. **Zéro faux compte à rebours ni faux compteur** : les likes et favoris reflètent l'état réel persisté en base, et la date d'expiration VIP est calculée sur les durées officielles réelles (`7j`, `30j`, `90j`, `365j`).
