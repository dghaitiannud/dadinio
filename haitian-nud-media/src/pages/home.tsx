import { useTranslation } from "react-i18next";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getVideos, getBannerVideo } from "@/lib/supabase-db";
import { fetchPhotoCatalogs } from "@/lib/cloud-library";
import { VideoCard } from "@/components/video-card";
import { PhotoCatalogCard } from "@/components/photos/photo-catalog-card";
import { ShortsShelf } from "@/components/shorts/shorts-shelf";
import { Button } from "@/components/ui/button";
import { useLocation, Link } from "wouter";
import { Play, ChevronDown, ChevronUp } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

type SortMode = "recent" | "views";

const INITIAL_VIDEO_COUNT = 8;

function extractViews(item: any): number {
  if (!item) return 0;
  const val = item.views ?? item.totalViews ?? item.views_count ?? 0;
  const parsed = parseInt(String(val), 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function timeOf(item: any): number {
  return new Date(item.created_at || item.createdAt || 0).getTime();
}

function VideoGridSkeleton({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </>
  );
}

function PhotoCatalogSkeleton({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="aspect-[3/4] w-full rounded-2xl" />
      ))}
    </>
  );
}

export function Home() {
  const { t } = useTranslation();
  const { isSignedIn, isVip, session } = useAuth();
  const [, setLocation] = useLocation();
  const [sortBy, setSortBy] = useState<SortMode>("recent");
  const [showAllVideos, setShowAllVideos] = useState(false);

  const isUserVip = isSignedIn && isVip;

  const { data: bannerVideoUrl = "" } = useQuery({
    queryKey: ["banner-video"],
    queryFn: () => getBannerVideo().catch(() => ""),
    staleTime: 10 * 60 * 1000,
  });

  const { data: allVideos = [], isLoading: isLoadingVideos } = useQuery({
    queryKey: ["videos", "all"],
    queryFn: () => getVideos(),
    staleTime: 3 * 60 * 1000,
  });

  const { data: photoCatalogs = [], isLoading: isLoadingPhotos } = useQuery({
    queryKey: ["photo-catalogs", isUserVip, Boolean(session?.access_token)],
    queryFn: () => fetchPhotoCatalogs({ token: session?.access_token, isUserVip }),
    staleTime: 3 * 60 * 1000,
  });

  const sortedVideos = useMemo(() => {
    return [...allVideos].sort((a, b) =>
      sortBy === "views" ? extractViews(b) - extractViews(a) : timeOf(b) - timeOf(a)
    );
  }, [allVideos, sortBy]);

  const visibleVideos = showAllVideos
    ? sortedVideos
    : sortedVideos.slice(0, INITIAL_VIDEO_COUNT);
  const hasMoreVideos = sortedVideos.length > INITIAL_VIDEO_COUNT;

  const featuredCatalogs = useMemo(() => photoCatalogs.slice(0, 5), [photoCatalogs]);

  const emptyClass =
    "col-span-full rounded-2xl border border-dashed border-border py-20 text-center text-sm text-muted-foreground";
  const videoGrid = "grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-6";
  const catalogGrid = "grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5";

  return (
    <div className="flex min-h-screen flex-col">
      {/* ================= HERO ================= */}
      <section className="relative isolate w-full overflow-hidden bg-[#09090b]">
        {bannerVideoUrl && (
          <video
            src={bannerVideoUrl}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            controls={false}
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-75"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#09090b] via-black/45 to-black/15" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/75 via-transparent to-transparent" />

        <div className="mx-auto flex min-h-[360px] w-full max-w-[1360px] flex-col justify-end px-4 pb-10 pt-20 sm:px-6 md:min-h-[460px] md:pb-14">
          <h1 className="font-display text-5xl font-bold tracking-tight text-white sm:text-6xl md:text-7xl">
            HAITIAN NUD
          </h1>
          <p className="mt-3 max-w-md text-sm text-white/75 sm:text-base md:text-lg">
            {t("Découvrez les contenus les plus exclusifs et récents de la plateforme en haute définition.")}
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              onClick={() => setLocation("/vip-catalog")}
              className="h-12 rounded-full bg-white px-7 text-sm font-semibold text-black hover:bg-white/90 sm:text-base"
            >
              <Play className="h-4 w-4 fill-current" />
              {t("Regarder maintenant")}
            </Button>
            {!isUserVip && (
              <Button
                size="lg"
                variant="outline"
                onClick={() => setLocation("/plans")}
                className="h-12 rounded-full border-white/25 bg-white/10 px-7 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/20 hover:text-white sm:text-base"
              >
                {t("nav.become_vip")}
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* ================= EDITORIAL DISCOVERY FEED ================= */}
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-14 px-4 pb-32 pt-10 sm:px-6 md:pb-20">
        {/* 1. Videos (Single unified feed with Recent / Most Viewed sort & inline expand) */}
        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
              {sortBy === "recent" ? t("Nouvelles vidéos") : t("Plus vues")}
            </h2>

            <div className="inline-flex items-center rounded-full border border-border bg-surface-1 p-1">
              {(["recent", "views"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortBy(mode)}
                  aria-pressed={sortBy === mode}
                  className={cn(
                    "rounded-full px-3.5 py-1 text-xs font-semibold transition-colors sm:text-sm",
                    sortBy === mode
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {mode === "recent" ? t("Récentes") : t("Plus vues")}
                </button>
              ))}
            </div>
          </div>

          <div className={videoGrid}>
            {isLoadingVideos ? (
              <VideoGridSkeleton count={8} />
            ) : visibleVideos.length > 0 ? (
              visibleVideos.map((v, idx) => (
                <VideoCard key={v.id} video={v} priority={idx < 4} />
              ))
            ) : (
              <div className={emptyClass}>{t("Aucune nouvelle vidéo pour le moment.")}</div>
            )}
          </div>

          {!isLoadingVideos && hasMoreVideos && (
            <div className="mt-8 flex justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAllVideos((prev) => !prev)}
                className="h-11 rounded-full border-border px-7 text-sm font-semibold hover:bg-surface-2"
              >
                {showAllVideos ? (
                  <>
                    <ChevronUp className="mr-1.5 h-4 w-4" />
                    {t("home.show_less", { defaultValue: "Afficher moins" })}
                  </>
                ) : (
                  <>
                    <ChevronDown className="mr-1.5 h-4 w-4" />
                    {t("home.show_all_videos", {
                      count: sortedVideos.length,
                      defaultValue: `Voir toutes les vidéos (${sortedVideos.length})`,
                    })}
                  </>
                )}
              </Button>
            </div>
          )}
        </section>

        {/* 2. Horizontal Shorts Shelf */}
        <div className="[content-visibility:auto] [contain-intrinsic-size:0_380px]">
          <ShortsShelf videos={allVideos} />
        </div>

        {/* 3. Curated Photo Catalogs Preview (Full catalog browsing lives on /photos) */}
        <section className="[content-visibility:auto] [contain-intrinsic-size:0_420px]">
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
              {t("photos.home_section_title", { defaultValue: "Catalogues Photos" })}
            </h2>
            <Link
              href="/photos"
              className="text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              {t("Voir tout")}
            </Link>
          </div>
          <div className={catalogGrid}>
            {isLoadingPhotos ? (
              <PhotoCatalogSkeleton count={5} />
            ) : featuredCatalogs.length > 0 ? (
              featuredCatalogs.map((catalog) => (
                <PhotoCatalogCard
                  key={catalog.id}
                  catalog={catalog}
                  isUserVip={isUserVip}
                />
              ))
            ) : (
              <div className={emptyClass}>{t("Aucune photo disponible pour l'instant.")}</div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
