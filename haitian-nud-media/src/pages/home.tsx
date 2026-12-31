import { useTranslation } from "react-i18next";
import { useState, useEffect, useMemo } from "react";
import { getVideos, getBannerVideo, type Video } from "@/lib/supabase-db";
import { fetchPhotoCatalogs, type PhotoCatalogSummary } from "@/lib/cloud-library";
import { VideoCard } from "@/components/video-card";
import { PhotoCatalogCard } from "@/components/photos/photo-catalog-card";
import { ShortsShelf } from "@/components/shorts/shorts-shelf";
import { DiscreteTabs } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { useLocation, Link } from "wouter";
import { Play } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

type TabId = "all" | "video" | "photo";

function extractViews(item: any): number {
  if (!item) return 0;
  const val = item.views ?? item.totalViews ?? item.views_count ?? 0;
  const parsed = parseInt(String(val), 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function timeOf(item: any): number {
  return new Date(item.created_at || item.createdAt || 0).getTime();
}

function SectionHeader({ title, href, more }: { title: string; href?: string; more?: string }) {
  return (
    <div className="mb-5 flex items-baseline justify-between gap-4">
      <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">{title}</h2>
      {href && more && (
        <Link
          href={href}
          className="text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          {more}
        </Link>
      )}
    </div>
  );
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
  const [activeTab, setActiveTab] = useState<TabId>("all");
  const [allVideos, setAllVideos] = useState<Video[]>([]);
  const [photoCatalogs, setPhotoCatalogs] = useState<PhotoCatalogSummary[]>([]);
  const [bannerVideoUrl, setBannerVideoUrl] = useState<string>("");
  const [isLoadingVideos, setIsLoadingVideos] = useState(true);
  const [isLoadingPhotos, setIsLoadingPhotos] = useState(true);
  const [sortBy, setSortBy] = useState<"recent" | "views">("recent");

  const isUserVip = isSignedIn && isVip;

  useEffect(() => {
    setIsLoadingVideos(true);
    getBannerVideo()
      .then((url) => setBannerVideoUrl(url))
      .catch((err) => console.warn("Erreur bannière:", err));

    getVideos()
      .then((v) => setAllVideos(v))
      .catch((err) => {
        console.error("Erreur chargement vidéos:", err);
        setAllVideos([]);
      })
      .finally(() => setIsLoadingVideos(false));
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoadingPhotos(true);
    fetchPhotoCatalogs({ token: session?.access_token, isUserVip })
      .then((list) => {
        if (active) setPhotoCatalogs(list);
      })
      .catch((err) => {
        console.error("Erreur chargement catalogues photo:", err);
        if (active) setPhotoCatalogs([]);
      })
      .finally(() => {
        if (active) setIsLoadingPhotos(false);
      });
    return () => {
      active = false;
    };
  }, [session?.access_token, isUserVip]);

  const sortItems = <T,>(items: T[]): T[] =>
    [...items].sort((a, b) =>
      sortBy === "views" ? extractViews(b) - extractViews(a) : timeOf(b) - timeOf(a)
    );

  const sortedVideos = useMemo(() => sortItems(allVideos || []), [allVideos, sortBy]);
  const sortedCatalogs = useMemo(() => sortItems(photoCatalogs), [photoCatalogs, sortBy]);
  const newestVideos = useMemo(
    () => [...(allVideos || [])].sort((a, b) => timeOf(b) - timeOf(a)),
    [allVideos]
  );
  const mostViewedVideos = useMemo(
    () => [...(allVideos || [])].sort((a, b) => extractViews(b) - extractViews(a)),
    [allVideos]
  );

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
            controls={false}
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-75"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#09090b] via-black/45 to-black/15" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/75 via-transparent to-transparent" />

        <div className="mx-auto flex min-h-[380px] w-full max-w-[1360px] flex-col justify-end px-4 pb-10 pt-20 sm:px-6 md:min-h-[480px] md:pb-14">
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

      {/* ================= STICKY TABS & SORT ================= */}
      <div className="sticky top-14 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl md:top-16">
        <div className="mx-auto flex w-full max-w-[1360px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          <DiscreteTabs
            items={[
              { id: "all", label: t("Accueil") },
              { id: "video", label: t("Vidéo") },
              { id: "photo", label: t("Photo") },
            ]}
            value={activeTab}
            onChange={setActiveTab}
            layoutId="home-feed-tabs"
          />

          {activeTab !== "all" && (
            <div className="flex items-center gap-4 text-xs sm:text-sm">
              {(["recent", "views"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSortBy(s)}
                  aria-pressed={sortBy === s}
                  className={cn(
                    "font-medium transition-colors focus-visible:outline-none focus-visible:underline",
                    sortBy === s ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {s === "recent" ? t("Récentes") : t("Plus vues")}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ================= FEED CONTENT ================= */}
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-14 px-4 pb-32 pt-10 sm:px-6 md:pb-20">
        {activeTab === "all" && (
          <>
            {/* 1. Latest Videos */}
            <section>
              <SectionHeader title={t("Nouvelles vidéos")} href="/search" more={t("Voir tout")} />
              <div className={videoGrid}>
                {isLoadingVideos ? (
                  <VideoGridSkeleton count={4} />
                ) : newestVideos.length > 0 ? (
                  newestVideos.slice(0, 4).map((v) => <VideoCard key={v.id} video={v} />)
                ) : (
                  <div className={emptyClass}>{t("Aucune nouvelle vidéo pour le moment.")}</div>
                )}
              </div>
            </section>

            {/* 2. Horizontal Shorts Shelf (replaces former Pass VIP Exclusif banner) */}
            <ShortsShelf videos={allVideos} />

            {/* 3. Most Viewed Videos */}
            {(isLoadingVideos || mostViewedVideos.length > 4) && (
              <section>
                <SectionHeader title={t("Plus vues")} href="/search" more={t("Voir tout")} />
                <div className={videoGrid}>
                  {isLoadingVideos ? (
                    <VideoGridSkeleton count={4} />
                  ) : (
                    mostViewedVideos.slice(0, 8).map((v) => <VideoCard key={v.id} video={v} />)
                  )}
                </div>
              </section>
            )}

            {/* 4. Person-Based Photo Catalogs (Stacked 3:4 Portrait Cards) */}
            <section>
              <SectionHeader
                title={t("photos.home_section_title", { defaultValue: "Catalogues Photos" })}
                href="/photos"
                more={t("Voir tout")}
              />
              <div className={catalogGrid}>
                {isLoadingPhotos ? (
                  <PhotoCatalogSkeleton count={5} />
                ) : photoCatalogs.length > 0 ? (
                  photoCatalogs.slice(0, 10).map((catalog) => (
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
          </>
        )}

        {activeTab === "video" && (
          <section>
            <SectionHeader title={t("Galerie vidéo")} />
            <div className={videoGrid}>
              {isLoadingVideos ? (
                <VideoGridSkeleton count={8} />
              ) : sortedVideos.length > 0 ? (
                sortedVideos.map((v) => <VideoCard key={v.id} video={v} />)
              ) : (
                <div className={emptyClass}>{t("Aucune vidéo disponible.")}</div>
              )}
            </div>
          </section>
        )}

        {activeTab === "photo" && (
          <section>
            <SectionHeader
              title={t("photos.home_section_title", { defaultValue: "Catalogues Photos" })}
              href="/photos"
              more={t("Voir tout")}
            />
            <div className={catalogGrid}>
              {isLoadingPhotos ? (
                <PhotoCatalogSkeleton count={8} />
              ) : sortedCatalogs.length > 0 ? (
                sortedCatalogs.map((catalog) => (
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
        )}
      </div>
    </div>
  );
}
