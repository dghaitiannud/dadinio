import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Lock,
  Repeat,
  SlidersHorizontal,
} from "lucide-react";
import { QualityLevel } from "./types";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Switch } from "@/components/ui/switch";
import { AnimatedSettingsIcon } from "@/components/motion/animated-icons";
import { MOTION_EASE } from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

interface PlayerSettingsProps {
  showSettingsMenu: boolean;
  setShowSettingsMenu: (val: boolean) => void;
  streamType: "mp4" | "hls";
  levels: QualityLevel[];
  currentQualityIndex: number;
  autoTargetHeight: number | null;
  changeQuality: (idx: number) => void;
  playbackSpeed: number;
  changeSpeed: (speed: number) => void;
  isLooping?: boolean;
  onToggleLoop?: (loop: boolean) => void;
  isVip: boolean;
  maxFreeHeight: number;
  onRequestUpgrade?: () => void;
}

type SettingsScreen = "root" | "quality" | "speed";
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

/**
 * Portal-mounted Video Player Settings (Mobile Vaul Drawer + Desktop Radix Popover).
 * Solves the mobile overflow clipping bug inside the 16:9 overflow-hidden player container
 * using a compact 2-level YouTube-style drill-down navigation.
 */
export function PlayerSettings({
  showSettingsMenu,
  setShowSettingsMenu,
  streamType,
  levels,
  currentQualityIndex,
  autoTargetHeight,
  changeQuality,
  playbackSpeed,
  changeSpeed,
  isLooping = false,
  onToggleLoop,
  isVip,
  maxFreeHeight,
  onRequestUpgrade,
}: PlayerSettingsProps) {
  const { t } = useTranslation();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [screen, setScreen] = useState<SettingsScreen>("root");

  useEffect(() => {
    if (!showSettingsMenu) {
      const timer = setTimeout(() => setScreen("root"), 180);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [showSettingsMenu]);

  const hasQualityOptions = streamType === "hls" && levels.length > 0;
  const hasLockedLevels = !isVip && levels.some((lvl) => lvl.height > maxFreeHeight);

  const currentQualityLabel = (() => {
    if (!hasQualityOptions) return "MP4";
    if (currentQualityIndex === -1) {
      return autoTargetHeight
        ? t("Auto ({{autoTargetHeight}}p)", { autoTargetHeight })
        : t("Auto (Débit)");
    }
    const found = levels.find((l) => l.id === currentQualityIndex);
    return found?.label || t("Auto (Débit)");
  })();

  const currentSpeedLabel = playbackSpeed === 1 ? t("Normal (1x)") : `${playbackSpeed}x`;

  const menuContent = (
    <div className="overflow-hidden">
      <AnimatePresence mode="wait" initial={false}>
        {screen === "root" && (
          <motion.div
            key="root"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.16, ease: MOTION_EASE.enter }}
            className="space-y-1 p-2"
          >
            {hasQualityOptions && (
              <button
                type="button"
                onClick={() => setScreen("quality")}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-center gap-3 font-medium text-foreground">
                  <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
                  <span>{t("Résolution")}</span>
                </span>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="max-w-[120px] truncate">{currentQualityLabel}</span>
                  <ChevronRight className="h-4 w-4" />
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setScreen("speed")}
              className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-3 font-medium text-foreground">
                <Gauge className="h-4 w-4 text-muted-foreground" />
                <span>{t("Vitesse")}</span>
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span>{currentSpeedLabel}</span>
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>

            {onToggleLoop && (
              <div className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm">
                <span className="flex items-center gap-3 font-medium text-foreground">
                  <Repeat className="h-4 w-4 text-muted-foreground" />
                  <span>{t("player.loop", { defaultValue: "Lecture en boucle" })}</span>
                </span>
                <Switch
                  checked={isLooping}
                  onCheckedChange={onToggleLoop}
                  aria-label={t("player.loop", { defaultValue: "Lecture en boucle" })}
                />
              </div>
            )}
          </motion.div>
        )}

        {screen === "quality" && (
          <motion.div
            key="quality"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.16, ease: MOTION_EASE.enter }}
            className="flex flex-col"
          >
            <div className="flex items-center gap-2 border-b border-border px-2 py-2">
              <button
                type="button"
                onClick={() => setScreen("root")}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-2"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>{t("Résolution")}</span>
              </button>
            </div>

            <div
              role="radiogroup"
              aria-label={t("Résolution")}
              className="max-h-[46dvh] space-y-0.5 overflow-y-auto overscroll-contain p-2 md:max-h-[280px]"
            >
              <button
                type="button"
                role="radio"
                aria-checked={currentQualityIndex === -1}
                onClick={() => changeQuality(-1)}
                className={cn(
                  "flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-surface-2",
                  currentQualityIndex === -1 ? "bg-surface-2 font-semibold text-foreground" : "text-muted-foreground"
                )}
              >
                <span>
                  {autoTargetHeight
                    ? t("Auto ({{autoTargetHeight}}p)", { autoTargetHeight })
                    : t("Auto (Débit)")}
                </span>
                {currentQualityIndex === -1 && <Check className="h-4 w-4 text-vip" />}
              </button>

              {[...levels]
                .sort((a, b) => b.height - a.height)
                .map((lvl) => {
                  const locked = !isVip && lvl.height > maxFreeHeight;
                  const active = currentQualityIndex === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => changeQuality(lvl.id)}
                      className={cn(
                        "flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-surface-2",
                        locked
                          ? "text-muted-foreground/80"
                          : active
                          ? "bg-surface-2 font-semibold text-foreground"
                          : "text-foreground/90"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span className="tabular-nums">{lvl.label}</span>
                        {lvl.height >= 1080 && (
                          <span className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-foreground">
                            Full HD
                          </span>
                        )}
                      </span>
                      {locked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-vip-subtle px-2 py-0.5 text-[10px] font-semibold text-vip">
                          <Lock className="h-3 w-3" /> VIP
                        </span>
                      ) : (
                        active && <Check className="h-4 w-4 text-vip" />
                      )}
                    </button>
                  );
                })}

              {hasLockedLevels && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsMenu(false);
                    onRequestUpgrade?.();
                  }}
                  className="mt-2 w-full rounded-xl border border-vip-border bg-vip-subtle px-3 py-2.5 text-left text-xs font-medium text-vip transition-colors hover:bg-vip/20"
                >
                  {t("player.hd_vip_hint")}
                </button>
              )}
            </div>
          </motion.div>
        )}

        {screen === "speed" && (
          <motion.div
            key="speed"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.16, ease: MOTION_EASE.enter }}
            className="flex flex-col"
          >
            <div className="flex items-center gap-2 border-b border-border px-2 py-2">
              <button
                type="button"
                onClick={() => setScreen("root")}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-2"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>{t("Vitesse")}</span>
              </button>
            </div>

            <div
              role="radiogroup"
              aria-label={t("Vitesse")}
              className="max-h-[46dvh] space-y-0.5 overflow-y-auto overscroll-contain p-2 md:max-h-[280px]"
            >
              {SPEEDS.map((s) => {
                const active = playbackSpeed === s;
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => changeSpeed(s)}
                    className={cn(
                      "flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-surface-2",
                      active ? "bg-surface-2 font-semibold text-foreground" : "text-foreground/90"
                    )}
                  >
                    <span className="tabular-nums">
                      {s === 1 ? t("Normal (1x)") : `${s}x`}
                    </span>
                    {active && <Check className="h-4 w-4 text-vip" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  const triggerButton = (
    <button
      type="button"
      onClick={() => setShowSettingsMenu(!showSettingsMenu)}
      aria-label={t("player.settings", { defaultValue: "Paramètres de lecture" })}
      aria-expanded={showSettingsMenu}
      aria-haspopup="dialog"
      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white/90 shadow-lg backdrop-blur-md transition-colors hover:bg-black/85 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vip"
    >
      <AnimatedSettingsIcon size={18} strokeColor="#FFFFFF" interaction="hover" />
    </button>
  );

  if (isDesktop) {
    return (
      <div className="absolute right-3 top-3 z-30">
        <Popover open={showSettingsMenu} onOpenChange={setShowSettingsMenu}>
          <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={8}
            collisionPadding={12}
            className="w-64 overflow-hidden rounded-2xl border border-border-strong bg-popover/95 p-0 shadow-2xl backdrop-blur-xl"
          >
            {menuContent}
          </PopoverContent>
        </Popover>
      </div>
    );
  }

  return (
    <div className="absolute right-3 top-3 z-30">
      {triggerButton}
      <Drawer open={showSettingsMenu} onOpenChange={setShowSettingsMenu}>
        <DrawerContent className="max-h-[75dvh] rounded-t-[24px] border-border-strong bg-popover pb-safe">
          <DrawerHeader className="border-b border-border px-5 pb-3 pt-2 text-left">
            <DrawerTitle className="font-display text-base font-semibold">
              {t("player.settings", { defaultValue: "Paramètres de lecture" })}
            </DrawerTitle>
          </DrawerHeader>
          <div className="pb-4">{menuContent}</div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}