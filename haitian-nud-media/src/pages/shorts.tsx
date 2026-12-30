import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Bell, Clapperboard, Play, Sparkles, Star } from "lucide-react";
import { getVideos, type Video } from "@/lib/supabase-db";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Dedicated /shorts page linked from the Liquid Glass Bottom Nav and Desktop Header.
 * Displays short-form vertical clips when available, and a clean upcoming roadmap
 * screen ready for the full vertical Shorts feed rollout.
 */
export function ShortsPage() {
  const { t, i18n } = useTranslation();
  const [shorts, setShorts] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getVideos()
      .then((list) => {
        if (!active) return;
        const shortClips = list.filter((v) => v.durationSec > 0 && v.durationSec <= 120);
        setShorts(shortClips);
      })
      .catch(() => {
        if (active) setShorts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1360px] px-4 pb-32 pt-8 sm:px-6 md:pb-20 md:pt-12">
      <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-vip-border bg-vip-subtle px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-vip">
            <Clapperboard className="h-3.5 w-3.5" />
            <span>{t("shorts.coming_soon", { defaultValue: "Bientôt disponible" })}</span>
          </div>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight md:text-4xl">
            {t("nav.shorts", { defaultValue: "Shorts" })}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            {t("shorts.page_subtitle", {
              defaultValue:
                "Un flux vertical rapide en 9:16 pour découvrir les extraits exclusifs et les créateurs en quelques secondes.",
            })}
          </p>
        </div>

        <Link href="/account?tab=settings">
          <Button variant="outline" className="h-10 rounded-full px-5 text-xs font-semibold">
            <Bell className="h-3.5 w-3.5" />
            {t("shorts.notify_me", { defaultValue: "Activer les alertes de lancement" })}
          </Button>
        </Link>
      </header>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[9/16] w-full rounded-2xl" />
          ))}
        </div>
      ) : shorts.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {shorts.map((video) => (
            <Link
              key={video.id}
              href={`/watch/${video.id}`}
              className="group relative block overflow-hidden rounded-2xl border border-border bg-surface-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="relative aspect-[9/16] w-full overflow-hidden bg-surface-2">
                <img
                  src={video.thumbnailUrl || "/logo.jpg"}
                  alt={video.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/15" />

                {video.isVip && (
                  <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-vip px-2 py-0.5 text-[10px] font-bold text-vip-foreground">
                    <Star className="h-2.5 w-2.5 fill-current" /> VIP
                  </span>
                )}

                <span className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md">
                  <Play className="h-3.5 w-3.5 fill-current" />
                </span>

                <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                  <h2 className="line-clamp-2 text-sm font-semibold leading-snug">{video.title}</h2>
                  <p className="mt-1 text-xs tabular-nums text-white/70">
                    {t("{{views}} vues", {
                      count: video.views,
                      views: video.views.toLocaleString(i18n.language),
                    })}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="mx-auto flex max-w-lg flex-col items-center rounded-3xl border border-border bg-surface-1 px-6 py-16 text-center">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-vip-border bg-vip-subtle text-vip">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl font-semibold tracking-tight">
            {t("shorts.empty_title", { defaultValue: "Le flux Shorts arrive très prochainement" })}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            {t("shorts.empty_desc", {
              defaultValue:
                "Notre équipe prépare la nouvelle expérience vidéo verticale plein écran. En attendant, explorez nos vidéos complètes et les nouveaux catalogues photos.",
            })}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/">
              <Button className="h-11 rounded-full px-6">{t("common.home")}</Button>
            </Link>
            <Link href="/photos">
              <Button variant="outline" className="h-11 rounded-full px-6">
                {t("nav.photos", { defaultValue: "Photos" })}
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
