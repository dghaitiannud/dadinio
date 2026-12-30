import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "wouter";
import { Search, Images } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import {
  fetchPhotoCatalogDetail,
  fetchPhotoCatalogs,
  type CatalogPhotoItem,
  type PhotoCatalogSummary,
} from "@/lib/cloud-library";
import { PhotoCatalogCard } from "@/components/photos/photo-catalog-card";
import { PhotoCatalogViewer } from "@/components/photos/photo-catalog-viewer";
import { DiscreteTabs } from "@/components/motion/primitives";
import { Skeleton } from "@/components/ui/skeleton";

type CatalogFilter = "all" | "popular" | "vip" | "favorites";

export function PhotosPage() {
  const { t } = useTranslation();
  const { isSignedIn, isVip, session } = useAuth();
  const [catalogs, setCatalogs] = useState<PhotoCatalogSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>("all");

  const isUserVip = isSignedIn && isVip;

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPhotoCatalogs({ token: session?.access_token, isUserVip })
      .then((list) => {
        if (active) setCatalogs(list);
      })
      .catch(() => {
        if (active) setCatalogs([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.access_token, isUserVip]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = catalogs.filter((c) => {
      if (filter === "vip" && !c.isVip) return false;
      if (filter === "favorites" && !c.isFavorited) return false;
      if (q && !c.personName.toLowerCase().includes(q) && !c.bio.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (filter === "popular") {
      list = [...list].sort((a, b) => b.totalViews + b.totalLikes * 5 - (a.totalViews + a.totalLikes * 5));
    }
    return list;
  }, [catalogs, filter, query]);

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1360px] px-4 pb-32 pt-8 sm:px-6 md:pb-20 md:pt-12">
      <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vip">
            {t("photos.eyebrow", { defaultValue: "CATALOGUES PHOTOS" })}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight md:text-4xl">
            {t("photos.page_title", { defaultValue: "Collections par modèle" })}
          </h1>
          <p className="mt-2 max-w-lg text-sm text-muted-foreground">
            {t("photos.page_subtitle", {
              defaultValue: "Choisissez un catalogue pour feuilleter l'intégralité des photos sous forme de cartes interactives.",
            })}
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("photos.search_placeholder", { defaultValue: "Filtrer un catalogue..." })}
            aria-label={t("photos.search_placeholder", { defaultValue: "Filtrer un catalogue..." })}
            className="h-11 w-full rounded-full border border-input bg-surface-1 pl-10 pr-4 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-foreground"
          />
        </div>
      </header>

      <div className="mb-8 overflow-x-auto pb-1 no-scrollbar">
        <DiscreteTabs
          items={[
            { id: "all", label: t("photos.filter_all", { defaultValue: "Tous" }) },
            { id: "popular", label: t("photos.filter_popular", { defaultValue: "Populaires" }) },
            { id: "vip", label: "VIP" },
            { id: "favorites", label: t("account.favorites") },
          ]}
          value={filter}
          onChange={setFilter}
          layoutId="photos-catalog-filter"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] w-full rounded-2xl" />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((catalog) => (
            <PhotoCatalogCard key={catalog.id} catalog={catalog} isUserVip={isUserVip} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-3xl border border-dashed border-border py-20 text-center">
          <Images className="mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {t("Aucune photo disponible pour l'instant.")}
          </p>
        </div>
      )}
    </div>
  );
}

export function PhotoCatalogDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { isSignedIn, isVip, session } = useAuth();
  const [catalog, setCatalog] = useState<PhotoCatalogSummary | null>(null);
  const [photos, setPhotos] = useState<CatalogPhotoItem[]>([]);
  const [otherCatalogs, setOtherCatalogs] = useState<PhotoCatalogSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const isUserVip = isSignedIn && isVip;

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    Promise.all([
      fetchPhotoCatalogDetail(slug, { token: session?.access_token, isUserVip }),
      fetchPhotoCatalogs({ token: session?.access_token, isUserVip }),
    ])
      .then(([detail, all]) => {
        if (!active) return;
        if (detail) {
          setCatalog(detail.catalog);
          setPhotos(detail.photos);
        } else {
          setCatalog(null);
          setPhotos([]);
        }
        setOtherCatalogs(all.filter((c) => c.slug !== slug));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, session?.access_token, isUserVip]);

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-[1360px] items-center justify-center px-6 py-12">
        <Skeleton className="aspect-[3/4] w-full max-w-[360px] rounded-3xl" />
      </div>
    );
  }

  if (!catalog) {
    return <PhotosPage />;
  }

  return (
    <PhotoCatalogViewer
      catalog={catalog}
      initialPhotos={photos}
      otherCatalogs={otherCatalogs}
    />
  );
}
