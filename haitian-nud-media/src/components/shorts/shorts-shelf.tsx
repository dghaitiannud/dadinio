import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Clapperboard, Play, Sparkles, Star } from "lucide-react";
import type { Video } from "@/lib/supabase-db";
import { cn } from "@/lib/utils";

interface ShortsShelfProps {
  videos?: Video[];
  className?: string;
}

/**
 * Horizontal Shorts Shelf (9:16 vertical cards) replacing the former
 * "Pass VIP Exclusif" banner on the Home page.
 * Displays short-form vertical previews when available and clean upcoming
 * editorial cards ready for the Shorts feature rollout.
 */
export function ShortsShelf({ videos = [], className }: ShortsShelfProps) {
  const { t, i18n } = useTranslation();

  // Select short videos (<= 120s) or top fresh previews for the horizontal rail
  const shortCandidates = useMemo(() => {
    const shortOnes = videos.filter((v) => v.durationSec > 0 && v.durationSec <= 120);
    return shortOnes.slice(0, 8);
  }, [videos]);

  const teaserCards = [
    {
      id: "teaser-1",
      title: t("shorts.teaser_1_title", { defaultValue: "Extraits exclusifs en 9:16" }),
      tag: t("shorts.coming_soon", { defaultValue: "Bientôt" }),
    },
    {
      id: "teaser-2",
      title: t("shorts.teaser_2_title", { defaultValue: "Coulisses des créateurs" }),
      tag: t("shorts.coming_soon", { defaultValue: "Bientôt" }),
    },
    {
      id: "teaser-3",
      title: t("shorts.teaser_3_title", { defaultValue: "Sélection rapide Full HD" }),
      tag: t("shorts.coming_soon", { defaultValue: "Bientôt" }),
    },
    {
      id: "teaser-4",
      title: t("shorts.teaser_4_title", { defaultValue: "Moments forts du Direct" }),
      tag: t("shorts.coming_soon", { defaultValue: "Bientôt" }),
    },
    {
      id: "teaser-5",
      title: t("shorts.teaser_5_title", { defaultValue: "Nouveautés chaque semaine" }),
      tag: t("shorts.coming_soon", { defaultValue: "Bientôt" }),
    },
  ];

  const hasShortClips = shortCandidates.length > 0;

  return (
    <section className={cn("w-full", className)}>
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface-1 text-foreground">
            <Clapperboard className="h-4 w-4" />
          </span>
          <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
            {t("nav.shorts", { defaultValue: "Shorts" })}
          </h2>
          <span className="rounded-full border border-vip-border bg-vip-subtle px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-vip">
            {hasShortClips
              ? t("shorts.badge_new", { defaultValue: "Nouveau" })
              : t("shorts.coming_soon", { defaultValue: "Bientôt" })}
          </span>
        </div>

        <Link
          href="/shorts"
          className="text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          {t("Voir tout")}
        </Link>
      </div>

      {/* Horizontal Scrollable Rail on Mobile / 5-6 col Grid on Desktop */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 no-scrollbar sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:px-0 xl:grid-cols-6">
        {hasShortClips
          ? shortCandidates.map((video) => (
              <Link
                key={video.id}
                href={`/watch/${video.id}`}
                className="group relative block w-[154px] shrink-0 snap-start overflow-hidden rounded-2xl border border-border bg-surface-1 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-[176px] lg:w-auto"
              >
                <div className="relative aspect-[9/16] w-full overflow-hidden bg-surface-2">
                  <img
                    src={video.thumbnailUrl || "/logo.jpg"}
                    alt={video.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/15" />

                  {video.isVip && (
                    <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-vip px-2 py-0.5 text-[10px] font-bold text-vip-foreground">
                      <Star className="h-2.5 w-2.5 fill-current" /> VIP
                    </span>
                  )}

                  <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md">
                    <Play className="h-3.5 w-3.5 fill-current" />
                  </span>

                  <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                    <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-white sm:text-sm">
                      {video.title}
                    </h3>
                    <p className="mt-1 text-[11px] tabular-nums text-white/70">
                      {t("{{views}} vues", {
                        count: video.views,
                        views: video.views.toLocaleString(i18n.language),
                      })}
                    </p>
                  </div>
                </div>
              </Link>
            ))
          : teaserCards.map((card, idx) => (
              <Link
                key={card.id}
                href="/shorts"
                className="group relative block w-[154px] shrink-0 snap-start overflow-hidden rounded-2xl border border-border bg-surface-1 outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring sm:w-[176px] lg:w-auto"
              >
                <div className="relative flex aspect-[9/16] w-full flex-col justify-between overflow-hidden bg-gradient-to-b from-surface-2 via-surface-1 to-[#09090b] p-3.5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-vip/10 blur-2xl transition-opacity group-hover:opacity-100"
                  />

                  <div className="relative z-10 flex items-center justify-between">
                    <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground backdrop-blur-sm">
                      {card.tag}
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-muted-foreground/70">
                      0{idx + 1}
                    </span>
                  </div>

                  <div className="relative z-10 flex flex-1 items-center justify-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-2/80 text-muted-foreground transition-transform duration-300 group-hover:scale-105 group-hover:text-vip">
                      <Sparkles className="h-4 w-4" />
                    </span>
                  </div>

                  <div className="relative z-10">
                    <p className="text-xs font-semibold leading-snug text-foreground sm:text-sm">
                      {card.title}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {t("shorts.format_vertical", { defaultValue: "Format vertical 9:16" })}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
      </div>
    </section>
  );
}
