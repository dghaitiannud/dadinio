import { useTranslation } from "react-i18next";
import { useState, useEffect } from "react";
import { getVideos, type Video } from "@/lib/supabase-db";
import { fetchPhotoCatalogs, type PhotoCatalogSummary } from "@/lib/cloud-library";
import { VideoCard } from "@/components/video-card";
import { PhotoCatalogCard } from "@/components/photos/photo-catalog-card";
import { DiscreteTabs } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useAuth } from "@/lib/auth-context";
import { buildLoginUrl } from "@/lib/auth-redirect";
import { Lock, Loader2, Crown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type CatalogTab = "all-vip" | "video-vip" | "photo-vip";

export function VipCatalog() {
  const { t } = useTranslation();
  const { isSignedIn, isVip, isLoading: authLoading, session } = useAuth();
  const [activeTab, setActiveTab] = useState<CatalogTab>("all-vip");
  const [vipVideos, setVipVideos] = useState<Video[]>([]);
  const [vipCatalogs, setVipCatalogs] = useState<PhotoCatalogSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const isAccessGranted = isSignedIn && isVip;

  useEffect(() => {
    if (authLoading || !isAccessGranted) return;

    let active = true;
    async function loadVipContent() {
      setIsLoading(true);
      try {
        const [catalogsList, videosList] = await Promise.all([
          fetchPhotoCatalogs({ token: session?.access_token, isUserVip: true }),
          (async () => {
            if (session?.access_token) {
              const res = await fetch("https://api.haitiannud.com/api/vip/media/catalog?vipOnly=true", {
                headers: {
                  Accept: "application/json",
                  Authorization: `Bearer ${session.access_token}`,
                },
              });
              const data = await res.json().catch(() => null);
              if (res.ok && data?.ok && Array.isArray(data.videos)) {
                return data.videos.map((v: any) => ({
                  id: v.id,
                  title: v.title || "",
                  description: v.description || "",
                  thumbnailUrl: v.thumbnail_url || "",
                  videoUrl: v.video_url || "",
                  category: v.category || "Général",
                  durationSec: v.duration_sec || 0,
                  views: Number(v.views) || 0,
                  isVip: Boolean(v.is_vip),
                  published: v.published ?? true,
                  createdAt: v.created_at || new Date().toISOString(),
                })) as Video[];
              }
            }
            const all = await getVideos();
            return all.filter((v) => v.isVip);
          })(),
        ]);

        if (!active) return;
        setVipVideos(videosList);
        setVipCatalogs(catalogsList.filter((c) => c.isVip));
      } catch (error) {
        console.error("Erreur lors du chargement du catalogue VIP :", error);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadVipContent();
    return () => {
      active = false;
    };
  }, [authLoading, isAccessGranted, session?.access_token]);

  if (authLoading) {
    return (
      <div className="flex min-h-[70vh] w-full items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAccessGranted) {
    return (
      <div className="mx-auto flex min-h-[80vh] max-w-md flex-col items-center justify-center px-5 text-center">
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-vip text-vip-foreground">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
          {t("Espace Privé VIP")}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {!isSignedIn
            ? t("Vous devez vous connecter à votre compte et détenir un pass VIP pour accéder à cet espace exclusif.")
            : t("Cet espace regroupe l'intégralité de nos contenus exclusifs. Vous devez posséder un compte VIP actif pour y accéder.")}
        </p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Link href={!isSignedIn ? buildLoginUrl("/vip-catalog") : "/plans"}>
            <Button variant="vip" size="lg" className="w-full rounded-full px-8">
              <Crown className="h-4 w-4" />
              {!isSignedIn ? t("Se connecter") : t("Devenir Membre VIP")}
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" size="lg" className="w-full rounded-full px-8">
              {t("watch.back_home")}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1360px] px-4 pb-32 pt-8 sm:px-6 md:pb-20 md:pt-12">
      <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vip">
            HAITIAN NUD VIP
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight md:text-4xl">
            {t("Espace Privé VIP")}
          </h1>
        </div>
        <DiscreteTabs
          items={[
            { id: "all-vip", label: t("Tout le contenu") },
            { id: "video-vip", label: t("Vidéos Exclusives") },
            { id: "photo-vip", label: t("Galerie Photo Privée") },
          ]}
          value={activeTab}
          onChange={setActiveTab}
          layoutId="vip-catalog-tabs"
        />
      </header>

      <div className="space-y-12">
        {(activeTab === "all-vip" || activeTab === "video-vip") && (
          <section>
            <h2 className="mb-5 font-display text-2xl font-semibold tracking-tight">
              {t("Vidéos Exclusives")}
            </h2>
            <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="aspect-video w-full rounded-2xl" />
                ))
              ) : vipVideos.length > 0 ? (
                vipVideos.map((v) => <VideoCard key={v.id} video={v} />)
              ) : (
                <div className="col-span-full rounded-2xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
                  {t("Aucune vidéo disponible.")}
                </div>
              )}
            </div>
          </section>
        )}

        {(activeTab === "all-vip" || activeTab === "photo-vip") && (
          <section>
            <h2 className="mb-5 font-display text-2xl font-semibold tracking-tight">
              {t("Galerie Photo Privée")}
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="aspect-[3/4] w-full rounded-2xl" />
                ))
              ) : vipCatalogs.length > 0 ? (
                vipCatalogs.map((cat) => (
                  <PhotoCatalogCard key={cat.id} catalog={cat} isUserVip />
                ))
              ) : (
                <div className="col-span-full rounded-2xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
                  {t("Aucune photo disponible pour l'instant.")}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
