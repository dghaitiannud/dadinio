import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

export function AnniversaryOverlay() {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);
  const [years, setYears] = useState(1);

  useEffect(() => {
    const now = new Date();
    const month = now.getMonth(); // 7 = August
    const date = now.getDate();
    const year = now.getFullYear();

    const isFirstWeekOfAugust = month === 7 && date >= 1 && date <= 7;
    if (!isFirstWeekOfAugust) return;

    const currentAge = year - 2025;
    setYears(currentAge > 0 ? currentAge : 1);

    const hasClosedToday = localStorage.getItem(`anniversary_dismissed_${year}_${date}`);
    if (!hasClosedToday) {
      setIsVisible(true);
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (!prefersReduced) {
        void import("canvas-confetti").then(({ default: confetti }) => {
          confetti({
            particleCount: 36,
            spread: 60,
            origin: { y: 0.15 },
            colors: ["#F5C451", "#FDE047", "#FAFAFA"],
          });
        });
      }
    }
  }, []);

  const handleClose = () => {
    const now = new Date();
    localStorage.setItem(`anniversary_dismissed_${now.getFullYear()}_${now.getDate()}`, "true");
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed left-1/2 top-4 z-[100] w-[92%] max-w-lg -translate-x-1/2 animate-page-fade">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-vip-border bg-popover/95 px-4 py-3 text-foreground shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-vip-subtle text-vip">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight">
              {t("anniversary.title", {
                years,
                defaultValue: `HAITIAN NUD célèbre ses ${years} an(s)`,
              })}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("anniversary.subtitle", {
                defaultValue: "Merci à toute la communauté pour votre fidélité.",
              })}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleClose}
          aria-label={t("Fermer")}
          className="h-8 w-8 shrink-0 rounded-full"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}