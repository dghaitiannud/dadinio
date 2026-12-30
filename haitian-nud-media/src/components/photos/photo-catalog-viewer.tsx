import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "wouter";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "framer-motion";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  Grid2x2,
  Layers,
  Lock,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import {
  togglePhotoLike,
  toggleSyncedPhotoFavorite,
  type CatalogPhotoItem,
  type PhotoCatalogSummary,
} from "@/lib/cloud-library";
import { registerPhotoView } from "@/lib/supabase-db";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Button } from "@/components/ui/button";
import {
  AnimatedBookmarkIcon,
  AnimatedDownloadIcon,
  AnimatedHeartIcon,
  AnimatedShareIcon,
} from "@/components/motion/animated-icons";
import { DiscreteTabs, MOTION_SPRINGS } from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

const API_BASE = "https://api.haitiannud.com";

function resolveProxiedImage(rawUrl: string): string {
  if (!rawUrl) return "";
  if (rawUrl.startsWith("/") || rawUrl.includes("/api/proxy/image")) return rawUrl;
  return `${API_BASE}/api/proxy/image?url=${encodeURIComponent(rawUrl)}`;
}

interface PhotoCatalogViewerProps {
  catalog: PhotoCatalogSummary;
  initialPhotos: CatalogPhotoItem[];
  otherCatalogs?: PhotoCatalogSummary[];
  initialIndex?: number;
}

/**
 * Dual-experience Photo Catalog Viewer:
 * - Mobile (<1024px): Full-viewport 3D Swipeable Card Deck (useLayouts Coverflow/Stack pattern)
 *   with horizontal drag, tilted peeking side cards, double-tap like, and Liquid Glass action dock
 *   (including WCAG 2.5.7 Prev/Next tap buttons).
 * - Desktop (>=1024px): Studio Gallery with instant toggle between Coverflow Cinema Deck
 *   (clickable angled side cards + bottom thumbnail filmstrip + keyboard shortcuts + 320px right sidebar)
 *   and Masonry Contact Sheet Grid.
 */
export function PhotoCatalogViewer({
  catalog,
  initialPhotos,
  otherCatalogs = [],
  initialIndex = 0,
}: PhotoCatalogViewerProps) {
  const { t, i18n } = useTranslation();
  const { isSignedIn, isVip, session } = useAuth();
  const [, setLocation] = useLocation();
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const [photos, setPhotos] = useState<CatalogPhotoItem[]>(initialPhotos);
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, initialPhotos.length - 1))
  );
  const [direction, setDirection] = useState<1 | -1>(1);
  const [desktopMode, setDesktopMode] = useState<"deck" | "grid">("deck");
  const [catalogFavorited, setCatalogFavorited] = useState(catalog.isFavorited);
  const [doubleTapBurst, setDoubleTapBurst] = useState(false);

  const viewedRef = useRef<Set<string>>(new Set());
  const lastTapRef = useRef<number>(0);

  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-260, 0, 260], [-11, 0, 11]);
  const dragOpacity = useTransform(dragX, [-280, 0, 280], [0.72, 1, 0.72]);

  useEffect(() => {
    setPhotos(initialPhotos);
    setIndex(Math.min(Math.max(0, initialIndex), Math.max(0, initialPhotos.length - 1)));
    setCatalogFavorited(catalog.isFavorited);
  }, [catalog.id, catalog.isFavorited, initialPhotos, initialIndex]);

  const activePhoto = photos[index] || null;
  const prevPhoto = index > 0 ? photos[index - 1] : null;
  const nextPhoto = index < photos.length - 1 ? photos[index + 1] : null;
  const isUserVip = isSignedIn && isVip;

  // Register unique photo view when active card changes
  useEffect(() => {
    if (!activePhoto || activePhoto.locked) return;
    if (viewedRef.current.has(activePhoto.id)) return;
    viewedRef.current.add(activePhoto.id);
    void registerPhotoView(activePhoto.id);
  }, [activePhoto?.id, activePhoto?.locked]);

  const goPrev = useCallback(() => {
    if (index <= 0) return;
    setDirection(-1);
    setIndex((i) => Math.max(0, i - 1));
  }, [index]);

  const goNext = useCallback(() => {
    if (index >= photos.length - 1) return;
    setDirection(1);
    setIndex((i) => Math.min(photos.length - 1, i + 1));
  }, [index, photos.length]);

  const goToIndex = useCallback(
    (target: number) => {
      if (target < 0 || target >= photos.length) return;
      setDirection(target >= index ? 1 : -1);
      setIndex(target);
      setDesktopMode("deck");
    },
    [index, photos.length]
  );

  const handleLikePhoto = useCallback(
    async (targetPhoto: CatalogPhotoItem) => {
      if (!isSignedIn) {
        toast.error(t("photos.login_to_like", { defaultValue: "Connectez-vous pour aimer cette photo." }));
        return;
      }
      const optimisticLiked = !targetPhoto.isLiked;
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === targetPhoto.id
            ? {
                ...p,
                isLiked: optimisticLiked,
                likesCount: Math.max(0, p.likesCount + (optimisticLiked ? 1 : -1)),
              }
            : p
        )
      );
      const res = await togglePhotoLike(targetPhoto.id, session?.access_token);
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === targetPhoto.id
            ? {
                ...p,
                isLiked: res.liked,
                likesCount: res.likesCount !== null ? res.likesCount : p.likesCount,
              }
            : p
        )
      );
    },
    [isSignedIn, session?.access_token, t]
  );

  const handleFavoritePhoto = useCallback(
    async (targetPhoto: CatalogPhotoItem) => {
      if (!isSignedIn) {
        toast.error(t("watch.login_for_favorites"));
        return;
      }
      const optimistic = !targetPhoto.isFavorited;
      setPhotos((prev) =>
        prev.map((p) => (p.id === targetPhoto.id ? { ...p, isFavorited: optimistic } : p))
      );
      const next = await toggleSyncedPhotoFavorite(
        {
          targetType: "photo",
          targetId: targetPhoto.id,
          title: targetPhoto.title || catalog.personName,
          subtitle: catalog.personName,
          thumbnailUrl: targetPhoto.imageUrl || catalog.coverImageUrl,
          slug: catalog.slug,
        },
        session?.access_token
      );
      setPhotos((prev) =>
        prev.map((p) => (p.id === targetPhoto.id ? { ...p, isFavorited: next } : p))
      );
      toast.success(next ? t("watch.favorite_added") : t("account.favorite_removed"));
    },
    [catalog.coverImageUrl, catalog.personName, catalog.slug, isSignedIn, session?.access_token, t]
  );

  const handleFavoriteCatalog = async () => {
    if (!isSignedIn) {
      toast.error(t("watch.login_for_favorites"));
      return;
    }
    const optimistic = !catalogFavorited;
    setCatalogFavorited(optimistic);
    const next = await toggleSyncedPhotoFavorite(
      {
        targetType: "catalog",
        targetId: catalog.id,
        title: catalog.personName,
        subtitle: t("photos.catalog_count", {
          count: photos.length,
          defaultValue: `${photos.length} photos`,
        }),
        thumbnailUrl: catalog.coverImageUrl,
        slug: catalog.slug,
      },
      session?.access_token
    );
    setCatalogFavorited(next);
    toast.success(next ? t("watch.favorite_added") : t("account.favorite_removed"));
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${catalog.personName} — HAITIAN NUD`,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success(t("Lien copié"));
    } catch {
      toast.error(t("Impossible de copier le lien"));
    }
  };

  const handleDownloadHd = (photo: CatalogPhotoItem) => {
    if (!isUserVip) {
      toast.info(t("photos.vip_hd_only", { defaultValue: "Téléchargement Full HD réservé aux membres VIP." }));
      setLocation("/plans");
      return;
    }
    if (!photo.imageUrl) return;
    const proxied = resolveProxiedImage(photo.imageUrl);
    const a = document.createElement("a");
    a.href = proxied;
    a.download = `${catalog.slug}-${index + 1}.jpg`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Keyboard shortcuts on Desktop (Arrows, L, F, G, Escape)
  useEffect(() => {
    if (!isDesktop) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "g" || e.key === "G") {
        setDesktopMode((m) => (m === "deck" ? "grid" : "deck"));
      } else if ((e.key === "l" || e.key === "L") && activePhoto) {
        void handleLikePhoto(activePhoto);
      } else if ((e.key === "f" || e.key === "F") && activePhoto) {
        void handleFavoritePhoto(activePhoto);
      } else if (e.key === "Escape") {
        setLocation("/photos");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePhoto, goNext, goPrev, handleFavoritePhoto, handleLikePhoto, isDesktop, setLocation]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const swipeThreshold = 62;
    const velocityThreshold = 420;
    if (info.offset.x < -swipeThreshold || info.velocity.x < -velocityThreshold) {
      if (index < photos.length - 1) {
        goNext();
      }
    } else if (info.offset.x > swipeThreshold || info.velocity.x > velocityThreshold) {
      if (index > 0) {
        goPrev();
      }
    }
    dragX.set(0);
  };

  const handleCardTap = () => {
    if (!activePhoto || activePhoto.locked) return;
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      if (!activePhoto.isLiked) {
        void handleLikePhoto(activePhoto);
      }
      setDoubleTapBurst(true);
      setTimeout(() => setDoubleTapBurst(false), 600);
    }
    lastTapRef.current = now;
  };

  if (!activePhoto) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <p className="text-sm text-muted-foreground">
          {t("Aucune photo disponible pour l'instant.")}
        </p>
        <Link href="/photos">
          <Button variant="outline" className="mt-5 rounded-full">
            {t("photos.back_to_catalogs", { defaultValue: "Retour aux catalogues" })}
          </Button>
        </Link>
      </div>
    );
  }

  const activeImageSrc = activePhoto.imageUrl ? resolveProxiedImage(activePhoto.imageUrl) : "";

  /* ============================================================================
   * MOBILE VIEW: FULLSCREEN 3D SWIPEABLE CARD DECK
   * ========================================================================== */
  if (!isDesktop) {
    return (
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={catalog.personName}
        className="relative flex min-h-[calc(100dvh-56px)] w-full flex-col justify-between overflow-hidden bg-[#09090b] px-4 pb-6 pt-3 text-white select-none"
      >
        {/* Subtle ambient tint from active card */}
        {activeImageSrc && !activePhoto.locked && (
          <img
            src={activeImageSrc}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-20 blur-3xl transition-opacity duration-500"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-black/40 to-black/90" />

        {/* Screen-reader live announcement */}
        <div className="sr-only" aria-live="polite">
          {t("photos.slide_announcement", {
            current: index + 1,
            total: photos.length,
            person: catalog.personName,
            defaultValue: `Photo ${index + 1} sur ${photos.length} — ${catalog.personName}`,
          })}
        </div>

        {/* Top Progress Bars + Person Header */}
        <div className="relative z-20 space-y-3">
          {photos.length > 1 && (
            <div className="flex gap-1">
              {photos.slice(0, 24).map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  aria-label={`Photo ${idx + 1}`}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/20"
                >
                  <span
                    className={cn(
                      "block h-full rounded-full transition-all duration-300",
                      idx <= index ? "w-full bg-white" : "w-0 bg-transparent"
                    )}
                  />
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href="/photos"
                aria-label={t("photos.back_to_catalogs", { defaultValue: "Retour aux catalogues" })}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur-md"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/10 text-xs font-semibold">
                {catalog.avatarUrl && !activePhoto.locked ? (
                  <img src={resolveProxiedImage(catalog.avatarUrl)} alt="" className="h-full w-full object-cover" />
                ) : (
                  catalog.personName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-semibold leading-tight">
                  {catalog.personName}
                </h1>
                <p className="text-[11px] tabular-nums text-white/65">
                  {index + 1} / {photos.length}
                  {activePhoto.title ? ` · ${activePhoto.title}` : ""}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleFavoriteCatalog}
              aria-label={t("photos.save_catalog", { defaultValue: "Sauvegarder le catalogue" })}
              aria-pressed={catalogFavorited}
              className={cn(
                "flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3 text-xs font-medium backdrop-blur-md",
                catalogFavorited && "border-vip/50 text-vip"
              )}
            >
              <AnimatedBookmarkIcon
                active={catalogFavorited}
                size={16}
                strokeColor={catalogFavorited ? "#F5C451" : "#FFFFFF"}
              />
              <span className="hidden xs:inline">{t("photos.album", { defaultValue: "Album" })}</span>
            </button>
          </div>
        </div>

        {/* Center 3D Swipeable Card Stage */}
        <div className="relative z-10 my-4 flex flex-1 items-center justify-center">
          {/* Peeking Previous Card */}
          {prevPhoto && (
            <div
              onClick={goPrev}
              aria-hidden="true"
              className="pointer-events-auto absolute left-0 top-1/2 aspect-[3/4] w-[72%] max-w-[300px] -translate-x-[58%] -translate-y-1/2 -rotate-6 scale-[0.86] cursor-pointer overflow-hidden rounded-3xl border border-white/10 bg-zinc-900 opacity-45 shadow-2xl transition-opacity hover:opacity-65"
            >
              {prevPhoto.imageUrl && !prevPhoto.locked && (
                <img
                  src={resolveProxiedImage(prevPhoto.imageUrl)}
                  alt=""
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          )}

          {/* Peeking Next Card */}
          {nextPhoto && (
            <div
              onClick={goNext}
              aria-hidden="true"
              className="pointer-events-auto absolute right-0 top-1/2 aspect-[3/4] w-[72%] max-w-[300px] translate-x-[58%] -translate-y-1/2 rotate-6 scale-[0.86] cursor-pointer overflow-hidden rounded-3xl border border-white/10 bg-zinc-900 opacity-45 shadow-2xl transition-opacity hover:opacity-65"
            >
              {nextPhoto.imageUrl && !nextPhoto.locked && (
                <img
                  src={resolveProxiedImage(nextPhoto.imageUrl)}
                  alt=""
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          )}

          {/* Active Draggable Card */}
          <AnimatePresence mode="popLayout" custom={direction} initial={false}>
            <motion.div
              key={activePhoto.id}
              custom={direction}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.65}
              onDragEnd={handleDragEnd}
              onClick={handleCardTap}
              style={{ x: dragX, rotate: dragRotate, opacity: dragOpacity }}
              initial={{ x: direction * 220, opacity: 0, scale: 0.92, rotate: direction * 6 }}
              animate={{ x: 0, opacity: 1, scale: 1, rotate: 0 }}
              exit={{ x: direction * -220, opacity: 0, scale: 0.9, rotate: direction * -8 }}
              transition={MOTION_SPRINGS.deck}
              className="relative z-20 aspect-[3/4] w-full max-w-[340px] cursor-grab overflow-hidden rounded-[26px] border border-white/15 bg-zinc-950 shadow-[0_24px_60px_rgba(0,0,0,0.7)] active:cursor-grabbing"
            >
              {activePhoto.locked ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-zinc-900 to-black px-6 text-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-vip-border bg-vip-subtle text-vip">
                    <Lock className="h-6 w-6" />
                  </div>
                  <p className="font-display text-xl font-semibold text-white">
                    {t("Contenu VIP Exclusif")}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {t("photos.vip_card_desc", {
                      defaultValue: "Débloquez l'intégralité des photos Full HD de ce catalogue avec le Pass VIP.",
                    })}
                  </p>
                  <Button
                    variant="vip"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLocation("/plans");
                    }}
                    className="mt-6 h-11 rounded-full px-6"
                  >
                    <Crown className="h-4 w-4" />
                    {t("Devenir VIP pour débloquer")}
                  </Button>
                </div>
              ) : (
                <>
                  <img
                    src={activeImageSrc}
                    alt={activePhoto.title || catalog.personName}
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent p-4 pt-12">
                    <div className="flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        {activePhoto.title && (
                          <p className="truncate text-sm font-semibold text-white">
                            {activePhoto.title}
                          </p>
                        )}
                        <p className="mt-0.5 flex items-center gap-2 text-[11px] tabular-nums text-white/70">
                          <span className="inline-flex items-center gap-1">
                            <Eye className="h-3 w-3" />
                            {activePhoto.views.toLocaleString(i18n.language)}
                          </span>
                          {activePhoto.isVip && (
                            <span className="rounded-full bg-vip px-1.5 py-0.2 text-[9px] font-bold text-vip-foreground">
                              FULL HD VIP
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Double-tap heart burst feedback */}
              <AnimatePresence>
                {doubleTapBurst && (
                  <motion.div
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1.15, opacity: 1 }}
                    exit={{ scale: 1.4, opacity: 0 }}
                    transition={{ duration: 0.35 }}
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  >
                    <div className="rounded-full bg-black/45 p-5 backdrop-blur-md">
                      <AnimatedHeartIcon active size={44} fillColor="#F43F5E" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom Liquid Glass Action Dock (with WCAG 2.5.7 Prev/Next Tap Alternatives) */}
        <div className="relative z-20 mx-auto flex w-full max-w-[360px] flex-col items-center gap-2 pb-safe">
          <p className="text-[11px] text-white/50">
            {t("photos.swipe_hint", { defaultValue: "Glissez à gauche ou à droite pour feuilleter" })}
          </p>
          <div className="liquid-glass flex w-full items-center justify-between rounded-full px-2 py-1.5">
            <button
              type="button"
              onClick={goPrev}
              disabled={index === 0}
              aria-label={t("photos.prev", { defaultValue: "Photo précédente" })}
              className="flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 disabled:opacity-30"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => void handleLikePhoto(activePhoto)}
              aria-label={t("J'aime")}
              aria-pressed={activePhoto.isLiked}
              className={cn(
                "flex h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold tabular-nums transition-colors hover:bg-white/10",
                activePhoto.isLiked ? "text-like" : "text-white"
              )}
            >
              <AnimatedHeartIcon
                active={activePhoto.isLiked}
                size={20}
                strokeColor={activePhoto.isLiked ? "#F43F5E" : "#FFFFFF"}
              />
              <span>{activePhoto.likesCount}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleFavoritePhoto(activePhoto)}
              aria-label={t("watch.favorite")}
              aria-pressed={activePhoto.isFavorited}
              className="flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
            >
              <AnimatedBookmarkIcon
                active={activePhoto.isFavorited}
                size={20}
                strokeColor={activePhoto.isFavorited ? "#F5C451" : "#FFFFFF"}
              />
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={t("Partager")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
            >
              <AnimatedShareIcon size={19} strokeColor="#FFFFFF" interaction="click-replay" />
            </button>

            <button
              type="button"
              onClick={() => handleDownloadHd(activePhoto)}
              aria-label={t("Télécharger")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
            >
              {isUserVip ? (
                <AnimatedDownloadIcon size={19} strokeColor="#FFFFFF" interaction="click-replay" />
              ) : (
                <Lock className="h-4 w-4 text-vip" />
              )}
            </button>

            <button
              type="button"
              onClick={goNext}
              disabled={index >= photos.length - 1}
              aria-label={t("photos.next", { defaultValue: "Photo suivante" })}
              className="flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 disabled:opacity-30"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
   * DESKTOP VIEW: DUAL-MODE STUDIO GALLERY (COVERFLOW DECK + CONTACT SHEET GRID)
   * ========================================================================== */
  return (
    <div className="mx-auto min-h-[calc(100dvh-64px)] w-full max-w-[1360px] px-6 pb-16 pt-6">
      {/* Studio Toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/photos"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface-1 px-4 text-sm font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t("photos.all_catalogs", { defaultValue: "Tous les catalogues" })}</span>
          </Link>
          <span className="text-sm tabular-nums text-muted-foreground">
            {catalog.personName} · {index + 1} / {photos.length}
          </span>
        </div>

        <DiscreteTabs
          items={[
            {
              id: "deck",
              label: t("photos.mode_deck", { defaultValue: "Deck Cinéma" }),
              icon: <Layers className="h-3.5 w-3.5" />,
            },
            {
              id: "grid",
              label: t("photos.mode_grid", { defaultValue: "Planche Contact" }),
              icon: <Grid2x2 className="h-3.5 w-3.5" />,
            },
          ]}
          value={desktopMode}
          onChange={setDesktopMode}
          layoutId="desktop-photo-mode"
        />
      </div>

      {desktopMode === "deck" ? (
        <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-8">
          {/* Left/Center: Coverflow Cinema Stage + Filmstrip */}
          <div className="flex min-w-0 flex-col gap-5">
            <div className="relative flex h-[640px] items-center justify-center overflow-hidden rounded-3xl border border-border bg-[#09090b] px-16">
              {activeImageSrc && !activePhoto.locked && (
                <img
                  src={activeImageSrc}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-15 blur-3xl"
                />
              )}

              {/* Clickable Previous Side Card */}
              {prevPhoto && (
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label={t("photos.prev", { defaultValue: "Photo précédente" })}
                  className="group relative z-10 -mr-10 aspect-[3/4] h-[400px] -rotate-3 overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 opacity-55 shadow-2xl transition-all duration-300 hover:-translate-x-2 hover:opacity-90"
                >
                  {prevPhoto.imageUrl && !prevPhoto.locked ? (
                    <img
                      src={resolveProxiedImage(prevPhoto.imageUrl)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Lock className="h-5 w-5 text-vip" />
                    </div>
                  )}
                </button>
              )}

              {/* Active Center Photo */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activePhoto.id}
                  initial={{ opacity: 0, scale: 0.96, x: direction * 36 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.96, x: direction * -36 }}
                  transition={{ duration: 0.22 }}
                  className="relative z-20 flex h-[560px] w-full max-w-[440px] items-center justify-center overflow-hidden rounded-3xl border border-white/15 bg-black shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
                >
                  {activePhoto.locked ? (
                    <div className="flex h-full w-full flex-col items-center justify-center px-8 text-center text-white">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-vip-border bg-vip-subtle text-vip">
                        <Lock className="h-6 w-6" />
                      </div>
                      <h2 className="font-display text-2xl font-semibold">
                        {t("Contenu VIP Exclusif")}
                      </h2>
                      <p className="mt-2 text-sm text-zinc-400">
                        {t("photos.vip_card_desc", {
                          defaultValue: "Débloquez l'intégralité des photos Full HD de ce catalogue avec le Pass VIP.",
                        })}
                      </p>
                      <Button variant="vip" onClick={() => setLocation("/plans")} className="mt-6 rounded-full px-7">
                        <Crown className="h-4 w-4" />
                        {t("Devenir VIP pour débloquer")}
                      </Button>
                    </div>
                  ) : (
                    <img
                      src={activeImageSrc}
                      alt={activePhoto.title || catalog.personName}
                      className="h-full w-full object-contain"
                    />
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Clickable Next Side Card */}
              {nextPhoto && (
                <button
                  type="button"
                  onClick={goNext}
                  aria-label={t("photos.next", { defaultValue: "Photo suivante" })}
                  className="group relative z-10 -ml-10 aspect-[3/4] h-[400px] rotate-3 overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 opacity-55 shadow-2xl transition-all duration-300 hover:translate-x-2 hover:opacity-90"
                >
                  {nextPhoto.imageUrl && !nextPhoto.locked ? (
                    <img
                      src={resolveProxiedImage(nextPhoto.imageUrl)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Lock className="h-5 w-5 text-vip" />
                    </div>
                  )}
                </button>
              )}

              {/* Left/Right Navigation Chevrons */}
              <button
                type="button"
                onClick={goPrev}
                disabled={index === 0}
                aria-label={t("photos.prev", { defaultValue: "Photo précédente" })}
                className="liquid-glass absolute left-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white transition-transform hover:scale-105 disabled:opacity-25"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                disabled={index >= photos.length - 1}
                aria-label={t("photos.next", { defaultValue: "Photo suivante" })}
                className="liquid-glass absolute right-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white transition-transform hover:scale-105 disabled:opacity-25"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            {/* Bottom Filmstrip Thumbnails */}
            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
              {photos.map((p, idx) => {
                const active = idx === index;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => goToIndex(idx)}
                    aria-label={`Photo ${idx + 1}`}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border transition-all",
                      active
                        ? "border-vip ring-2 ring-vip/50"
                        : "border-border opacity-60 hover:opacity-100"
                    )}
                  >
                    {p.imageUrl && !p.locked ? (
                      <img
                        src={resolveProxiedImage(p.imageUrl)}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-surface-2">
                        <Lock className="h-3.5 w-3.5 text-vip" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Studio Sidebar (320px) */}
          <aside className="space-y-5">
            <div className="rounded-2xl border border-border bg-surface-1 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2 text-base font-semibold">
                  {catalog.avatarUrl && !activePhoto.locked ? (
                    <img src={resolveProxiedImage(catalog.avatarUrl)} alt="" className="h-full w-full object-cover" />
                  ) : (
                    catalog.personName.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="truncate font-display text-xl font-semibold">{catalog.personName}</h1>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {t("photos.catalog_count", {
                      count: photos.length,
                      defaultValue: `${photos.length} photos`,
                    })}
                  </p>
                </div>
              </div>

              {catalog.bio && (
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{catalog.bio}</p>
              )}

              <Button
                variant={catalogFavorited ? "vip" : "outline"}
                onClick={handleFavoriteCatalog}
                className="mt-4 h-10 w-full rounded-full text-xs"
              >
                <AnimatedBookmarkIcon active={catalogFavorited} size={16} strokeColor="currentColor" />
                <span>
                  {catalogFavorited
                    ? t("photos.catalog_saved", { defaultValue: "Catalogue en favori" })
                    : t("photos.save_catalog", { defaultValue: "Suivre ce catalogue" })}
                </span>
              </Button>
            </div>

            {/* Active Photo Actions */}
            <div className="rounded-2xl border border-border bg-surface-1 p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="truncate text-sm font-semibold">
                    {activePhoto.title || `${catalog.personName} #${index + 1}`}
                  </h2>
                  {activePhoto.isVip && (
                    <span className="rounded-full bg-vip-subtle px-2 py-0.5 text-[10px] font-semibold text-vip">
                      VIP HD
                    </span>
                  )}
                </div>
                {activePhoto.description && (
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {activePhoto.description}
                  </p>
                )}
                <p className="mt-2 flex items-center gap-3 text-xs tabular-nums text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />
                    {activePhoto.views.toLocaleString(i18n.language)}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={() => void handleLikePhoto(activePhoto)}
                  aria-pressed={activePhoto.isLiked}
                  className={cn(
                    "h-10 rounded-xl",
                    activePhoto.isLiked && "border-like/40 bg-like/10 text-like"
                  )}
                >
                  <AnimatedHeartIcon active={activePhoto.isLiked} size={18} />
                  <span className="tabular-nums">{activePhoto.likesCount}</span>
                </Button>

                <Button
                  variant="outline"
                  onClick={() => void handleFavoritePhoto(activePhoto)}
                  aria-pressed={activePhoto.isFavorited}
                  className={cn(
                    "h-10 rounded-xl",
                    activePhoto.isFavorited && "border-vip-border bg-vip-subtle text-vip"
                  )}
                >
                  <AnimatedBookmarkIcon active={activePhoto.isFavorited} size={18} />
                  <span>{activePhoto.isFavorited ? t("watch.favorited") : t("watch.favorite")}</span>
                </Button>
              </div>

              <div className="flex gap-2">
                <Button
                  variant={isUserVip ? "default" : "vip"}
                  onClick={() => handleDownloadHd(activePhoto)}
                  className="h-10 flex-1 rounded-xl text-xs font-semibold"
                >
                  {isUserVip ? (
                    <AnimatedDownloadIcon size={16} strokeColor="currentColor" interaction="hover" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isUserVip
                      ? t("photos.download_hd", { defaultValue: "Télécharger Full HD" })
                      : t("photos.unlock_hd", { defaultValue: "Débloquer Full HD" })}
                  </span>
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleShare}
                  aria-label={t("Partager")}
                  className="h-10 w-10 shrink-0 rounded-xl"
                >
                  <AnimatedShareIcon size={17} interaction="hover" />
                </Button>
              </div>

              <p className="border-t border-border pt-3 text-[11px] text-muted-foreground">
                {t("photos.keyboard_shortcuts", {
                  defaultValue: "Raccourcis : ← → naviguer · L aimer · F favori · G grille",
                })}
              </p>
            </div>

            {/* Other Catalogs */}
            {otherCatalogs.length > 0 && (
              <div className="rounded-2xl border border-border bg-surface-1 p-4">
                <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-vip" />
                  {t("photos.more_catalogs", { defaultValue: "Autres catalogues" })}
                </h3>
                <div className="space-y-2">
                  {otherCatalogs.slice(0, 4).map((c) => (
                    <Link
                      key={c.id}
                      href={`/photos/${encodeURIComponent(c.slug)}`}
                      className="flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-surface-2"
                    >
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                        {c.coverImageUrl && (
                          <img
                            src={resolveProxiedImage(c.coverImageUrl)}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{c.personName}</p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          {c.photoCount} photos
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      ) : (
        /* Mode 2: Masonry Contact Sheet Grid */
        <div className="columns-2 gap-4 space-y-4 md:columns-3 xl:columns-4">
          {photos.map((p, idx) => (
            <div
              key={p.id}
              className="group relative break-inside-avoid overflow-hidden rounded-2xl border border-border bg-surface-1"
            >
              <button
                type="button"
                onClick={() => goToIndex(idx)}
                className="block w-full text-left"
              >
                {p.locked ? (
                  <div className="flex aspect-[3/4] w-full flex-col items-center justify-center bg-surface-2 p-4 text-center">
                    <Lock className="h-5 w-5 text-vip" />
                    <span className="mt-2 text-xs font-semibold text-vip">VIP</span>
                  </div>
                ) : (
                  <img
                    src={resolveProxiedImage(p.imageUrl)}
                    alt={p.title || catalog.personName}
                    loading="lazy"
                    className="w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                )}
              </button>

              <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                <span className="truncate text-xs font-medium text-foreground">
                  {p.title || `#${idx + 1}`}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleLikePhoto(p)}
                    aria-label={t("J'aime")}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-full px-2 text-xs transition-colors hover:bg-surface-2",
                      p.isLiked ? "text-like" : "text-muted-foreground"
                    )}
                  >
                    <AnimatedHeartIcon active={p.isLiked} size={15} />
                    <span className="tabular-nums">{p.likesCount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleFavoritePhoto(p)}
                    aria-label={t("watch.favorite")}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface-2"
                  >
                    <AnimatedBookmarkIcon active={p.isFavorited} size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
