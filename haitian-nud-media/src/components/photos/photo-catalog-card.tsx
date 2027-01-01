import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Eye, Heart, Images, Lock, Star } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import {
  toggleSyncedPhotoFavorite,
  type PhotoCatalogSummary,
} from "@/lib/cloud-library";
import { AnimatedBookmarkIcon } from "@/components/motion/animated-icons";
import { cn } from "@/lib/utils";

interface PhotoCatalogCardProps {
  catalog: PhotoCatalogSummary;
  isUserVip: boolean;
  className?: string;
}

/**
 * Portrait 3:4 stacked card representing a person's complete photo catalog (e.g. "Dafca").
 * Visually signals a multi-photo deck with subtle layered backing cards.
 */
export function PhotoCatalogCard({
  catalog,
  isUserVip,
  className,
}: PhotoCatalogCardProps) {
  const { t, i18n } = useTranslation();
  const { isSignedIn, session } = useAuth();
  const [favorited, setFavorited] = useState(catalog.isFavorited);
  const [busy, setBusy] = useState(false);

  const locked = catalog.isVip && !isUserVip;
  const coverUrl = catalog.coverImageUrl || catalog.previewUrls[0] || "";
  const initial = (catalog.personName || "C").charAt(0).toUpperCase();

  const handleToggleFav = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isSignedIn) {
      toast.error(t("watch.login_for_favorites"));
      return;
    }
    if (busy) return;
    setBusy(true);
    const optimistic = !favorited;
    setFavorited(optimistic);
    try {
      const next = await toggleSyncedPhotoFavorite(
        {
          targetType: "catalog",
          targetId: catalog.id,
          title: catalog.personName,
          subtitle: t("photos.catalog_count", {
            count: catalog.photoCount,
            defaultValue: `${catalog.photoCount} photos`,
          }),
          thumbnailUrl: coverUrl,
          slug: catalog.slug,
        },
        session?.access_token
      );
      setFavorited(next);
      toast.success(
        next ? t("watch.favorite_added") : t("account.favorite_removed")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Link
      href={`/photos/${encodeURIComponent(catalog.slug)}`}
      className={cn(
        "group relative block pt-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background rounded-2xl",
        className
      )}
    >
      {/* Subtle stacked deck backing cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0.5 h-6 rounded-t-2xl border border-border/70 bg-surface-2/80 transition-transform duration-300 group-hover:-translate-y-0.5"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-2 top-1.5 h-6 rounded-t-2xl border border-border bg-surface-1 transition-transform duration-300 group-hover:-translate-y-0.5"
      />

      {/* Main 3:4 Portrait Cover */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-border bg-surface-2 shadow-md transition-transform duration-300 ease-out group-hover:-translate-y-1">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={catalog.personName}
            loading="lazy"
            decoding="async"
            className={cn(
              "h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]",
              locked && "scale-110 select-none blur-xl"
            )}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-surface-2 via-surface-1 to-background text-muted-foreground">
            {locked ? <Lock className="h-7 w-7 text-vip" /> : <Images className="h-7 w-7" />}
          </div>
        )}

        {/* Readability vignette */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/20" />

        {/* Top Badges */}
        <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {catalog.isVip && (
              <span className="inline-flex items-center gap-1 rounded-full bg-vip px-2 py-0.5 text-[10px] font-bold text-vip-foreground shadow-sm">
                <Star className="h-2.5 w-2.5 fill-current" />
                VIP
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/60 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-md">
              <Images className="h-2.5 w-2.5" />
              {catalog.photoCount}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleFav}
            aria-label={favorited ? t("account.favorite_remove") : t("watch.favorite")}
            aria-pressed={favorited}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80",
              favorited && "border-vip/50 bg-black/75 text-vip"
            )}
          >
            <AnimatedBookmarkIcon
              active={favorited}
              size={16}
              strokeColor={favorited ? "#F5C451" : "#FFFFFF"}
            />
          </button>
        </div>

        {/* Center Lock Curtain for non-VIP */}
        {locked && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-white">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/60 backdrop-blur-md">
              <Lock className="h-4 w-4 text-vip" />
            </span>
            <span className="mt-2 rounded-full bg-vip px-2.5 py-0.5 text-[10px] font-bold text-vip-foreground">
              {t("photos.vip_collection", { defaultValue: "Catalogue VIP" })}
            </span>
          </div>
        )}

        {/* Bottom Identity & Stats */}
        <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/25 bg-black/60 text-xs font-semibold">
              {catalog.avatarUrl && !locked ? (
                <img src={catalog.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                initial
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-base font-semibold leading-tight text-white">
                {catalog.personName}
              </h3>
              <div className="mt-0.5 flex items-center gap-2.5 text-[11px] tabular-nums text-white/75">
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3 w-3" />
                  {catalog.totalViews.toLocaleString(i18n.language)}
                </span>
                {catalog.totalLikes > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-3 w-3" />
                    {catalog.totalLikes.toLocaleString(i18n.language)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
