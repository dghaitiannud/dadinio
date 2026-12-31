import { Link } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { Play, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { type Video } from "@/lib/supabase-db";
import { useDateLocale } from "@/lib/date-locale";
import { Skeleton } from "@/components/ui/skeleton";

interface RelatedVideosProps {
  relatedVideos: Video[];
  isLoading?: boolean;
  categoryLabel?: string;
}

function formatDuration(durationSec: number): string {
  const safe = Math.max(0, Math.floor(durationSec || 0));
  const mins = Math.floor(safe / 60);
  const secs = (safe % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

export function RelatedVideos({
  relatedVideos,
  isLoading = false,
  categoryLabel,
}: RelatedVideosProps) {
  const { t, i18n } = useTranslation();
  const dateLocale = useDateLocale();

  return (
    <aside
      aria-labelledby="watch-related-heading"
      className="min-w-0 lg:sticky lg:top-20 lg:self-start"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="watch-related-heading"
            className="font-display text-lg font-semibold tracking-tight md:text-xl"
          >
            {t("watch.up_next", { defaultValue: "À suivre" })}
          </h2>
          {categoryLabel && (
            <p className="truncate text-xs text-muted-foreground">{categoryLabel}</p>
          )}
        </div>
        {!isLoading && relatedVideos.length > 0 && (
          <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface-1 px-2 text-xs font-semibold tabular-nums text-muted-foreground">
            {relatedVideos.length}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex gap-3 p-1.5">
              <Skeleton className="aspect-video w-[148px] shrink-0 rounded-xl lg:w-[164px]" />
              <div className="flex-1 space-y-2 py-1">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : relatedVideos.length > 0 ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:max-h-[calc(100vh-7.5rem)] lg:grid-cols-1 lg:overflow-y-auto lg:pr-1 no-scrollbar">
          {relatedVideos.map((vid) => (
            <Link
              key={vid.id}
              href={`/watch/${vid.id}`}
              className="group flex gap-3 rounded-xl border border-transparent p-1.5 transition-colors hover:border-border/80 hover:bg-surface-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {/* 16:9 Thumbnail */}
              <div className="relative aspect-video w-[148px] shrink-0 overflow-hidden rounded-xl border border-border/60 bg-surface-2 lg:w-[164px]">
                <img
                  src={vid.thumbnailUrl || "/logo.jpg"}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />

                {/* Subtle hover play veil */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover:bg-black/30">
                  <span className="flex h-8 w-8 scale-90 items-center justify-center rounded-full bg-black/70 text-white opacity-0 backdrop-blur-sm transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
                    <Play className="h-3.5 w-3.5 translate-x-0.5 fill-current" />
                  </span>
                </div>

                {vid.isVip && (
                  <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-vip px-1.5 py-0.5 text-[9px] font-bold text-vip-foreground shadow-sm">
                    <Star className="h-2.5 w-2.5 fill-current" />
                    VIP
                  </span>
                )}

                {vid.durationSec > 0 && (
                  <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-sm">
                    {formatDuration(vid.durationSec)}
                  </span>
                )}
              </div>

              {/* Video Metadata */}
              <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                <div>
                  <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-vip">
                    {vid.title}
                  </h3>
                  {vid.category && (
                    <p className="mt-1 truncate text-[11px] font-medium text-muted-foreground">
                      {vid.category}
                    </p>
                  )}
                </div>

                <p className="mt-1.5 truncate text-[11px] tabular-nums text-muted-foreground/85">
                  {t("{{views}} vues", {
                    count: vid.views,
                    views: vid.views.toLocaleString(i18n.language),
                  })}
                  {" · "}
                  {formatDistanceToNow(new Date(vid.createdAt), {
                    addSuffix: true,
                    locale: dateLocale,
                  })}
                </p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-surface-1/30 px-5 py-10 text-center text-sm text-muted-foreground">
          {t("watch.no_similar_videos")}
        </div>
      )}
    </aside>
  );
}
