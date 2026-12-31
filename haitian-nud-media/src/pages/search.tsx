import { useTranslation } from "react-i18next";
import { useState, useEffect, useMemo } from "react";
import { getVideos, type Video } from "@/lib/supabase-db";
import { fetchPhotoCatalogs, type PhotoCatalogSummary } from "@/lib/cloud-library";
import { useAuth } from "@/lib/auth-context";
import { VideoCard } from "@/components/video-card";
import { PhotoCatalogCard } from "@/components/photos/photo-catalog-card";
import { Search as SearchIcon, Loader2 } from "lucide-react";

export function Search() {
  const { t } = useTranslation();
  const { isSignedIn, isVip, session } = useAuth();
  const searchParams = new URLSearchParams(window.location.search);
  const initialQuery = searchParams.get("q") || "";

  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [videos, setVideos] = useState<Video[]>([]);
  const [catalogs, setCatalogs] = useState<PhotoCatalogSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const isUserVip = isSignedIn && isVip;

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      const newUrl = new URL(window.location.href);
      if (query) {
        newUrl.searchParams.set("q", query);
      } else {
        newUrl.searchParams.delete("q");
      }
      window.history.replaceState({}, "", newUrl.toString());
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    Promise.all([
      getVideos(debouncedQuery ? { q: debouncedQuery } : undefined).catch(() => []),
      fetchPhotoCatalogs({ token: session?.access_token, isUserVip }).catch(() => []),
    ]).then(([vids, cats]) => {
      if (!active) return;
      setVideos(vids);
      setCatalogs(cats);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [debouncedQuery, session?.access_token, isUserVip]);

  const matchingCatalogs = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return catalogs.slice(0, 5);
    return catalogs.filter(
      (c) => c.personName.toLowerCase().includes(q) || c.bio.toLowerCase().includes(q)
    );
  }, [catalogs, debouncedQuery]);

  return (
    <div className="mx-auto min-h-[80vh] w-full max-w-[1360px] px-4 pb-32 pt-10 sm:px-6 md:pt-14">
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-5xl">
          {t("Rechercher")}
        </h1>
        <div className="relative mt-6">
          <SearchIcon className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            aria-label={t("Rechercher")}
            placeholder={t("search.quick_placeholder", {
              defaultValue: "Rechercher vidéos, catalogues photos...",
            })}
            className="h-13 w-full rounded-full border border-input bg-surface-1 pl-12 pr-6 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/65 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring/25"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-12">
          {matchingCatalogs.length > 0 && (
            <section>
              <h2 className="mb-5 font-display text-2xl font-semibold tracking-tight">
                {t("photos.home_section_title", { defaultValue: "Catalogues Photos" })}
              </h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
                {matchingCatalogs.map((cat) => (
                  <PhotoCatalogCard key={cat.id} catalog={cat} isUserVip={isUserVip} />
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="mb-5 font-display text-2xl font-semibold tracking-tight">
              {debouncedQuery
                ? t('Résultats pour "{{debouncedQuery}}"', { debouncedQuery })
                : t("Toutes les vidéos")}
            </h2>

            {videos && videos.length > 0 ? (
              <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
                {videos.map((video) => (
                  <VideoCard key={video.id} video={video} />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border py-20 text-center text-sm text-muted-foreground">
                {t("search.no_results", { defaultValue: "Aucun résultat trouvé." })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
