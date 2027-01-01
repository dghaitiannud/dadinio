import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Clapperboard, Play, Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface ShortItem {
  id: string;
  title: string;
  thumbnailUrl: string;
  views: number;
  isVip: boolean;
}

export function ShortsShelf({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const [shorts, setShorts] = useState<ShortItem[]>([]);

  useEffect(() => {
    let active = true;
    fetch("https://api.haitiannud.com/api/shorts", { headers: { Accept: "application/json" } })
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.ok && data.tableReady) {
          setShorts(Array.isArray(data.shorts) ? data.shorts : []);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className={cn("w-full", className)}>
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface-1">
            <Clapperboard className="h-4 w-4" />
          </span>
          <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
            {t("nav.shorts", { defaultValue: "Shorts" })}
          </h2>
        </div>
        <Link href="/shorts" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          {t("Voir tout")}
        </Link>
      </div>

      {shorts.length ? (
        <div className="-mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 no-scrollbar sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 xl:grid-cols-6">
          {shorts.slice(0, 8).map((short) => (
            <Link
              key={short.id}
              href="/shorts"
              className="group relative block w-[154px] shrink-0 snap-start overflow-hidden rounded-2xl border border-border bg-surface-1 sm:w-[176px] lg:w-auto"
            >
              <div className="relative aspect-[9/16] overflow-hidden bg-surface-2">
                <img
                  src={short.thumbnailUrl || "/logo.jpg"}
                  alt={short.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/10" />
                {short.isVip && (
                  <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-vip px-2 py-0.5 text-[10px] font-bold text-vip-foreground">
                    <Star className="h-2.5 w-2.5 fill-current" /> VIP
                  </span>
                )}
                <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white">
                  <Play className="h-3.5 w-3.5 fill-current" />
                </span>
                <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                  <h3 className="line-clamp-2 text-sm font-semibold">{short.title}</h3>
                  <p className="mt-1 text-[11px] text-white/70">
                    {short.views.toLocaleString(i18n.language)} {t("vues")}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Link
          href="/shorts"
          className="flex min-h-24 items-center justify-between rounded-2xl border border-border bg-surface-1 px-5"
        >
          <div>
            <p className="font-semibold">{t("shorts.empty_title")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("Aucun Short publié pour le moment")}</p>
          </div>
          <Clapperboard className="h-5 w-5 text-muted-foreground" />
        </Link>
      )}
    </section>
  );
}
