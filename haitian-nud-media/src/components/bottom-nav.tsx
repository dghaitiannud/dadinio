import { useTranslation } from "react-i18next";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { Home, Clapperboard, Images, Radio, User } from "lucide-react";
import { MOTION_SPRINGS } from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

interface NavItem {
  id: string;
  href: string;
  labelKey: string;
  fallbackLabel: string;
  icon: typeof Home;
  match: (loc: string) => boolean;
  isLive?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "home",
    href: "/",
    labelKey: "common.home",
    fallbackLabel: "Accueil",
    icon: Home,
    match: (loc) => loc === "/",
  },
  {
    id: "shorts",
    href: "/shorts",
    labelKey: "nav.shorts",
    fallbackLabel: "Shorts",
    icon: Clapperboard,
    match: (loc) => loc.startsWith("/shorts"),
  },
  {
    id: "photos",
    href: "/photos",
    labelKey: "nav.photos",
    fallbackLabel: "Photos",
    icon: Images,
    match: (loc) => loc === "/photos" || loc.startsWith("/photos/"),
  },
  {
    id: "live",
    href: "/live",
    labelKey: "common.live",
    fallbackLabel: "Direct",
    icon: Radio,
    match: (loc) => loc.startsWith("/live"),
    isLive: true,
  },
  {
    id: "account",
    href: "/account",
    labelKey: "common.account",
    fallbackLabel: "Compte",
    icon: User,
    match: (loc) => loc.startsWith("/account") || loc.startsWith("/downloads"),
  },
];

/**
 * Floating Liquid Glass Pill Bottom Navigation (Mobile only).
 * - VIP route (/plans) is intentionally excluded from the bottom navigation.
 * - Replaced VIP slot with Shorts and promoted Photos to first-class navigation.
 * - Downloads & Favorites are promoted as top quick-tiles inside /account.
 */
export function BottomNav() {
  const { t } = useTranslation();
  const [location] = useLocation();

  // Hide inside fullscreen photo catalog viewer on mobile (e.g. /photos/dafca)
  if (/^\/photos\/.+/.test(location)) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-safe-offset z-50 flex justify-center px-3 md:hidden">
      <nav
        aria-label={t("nav.mobile_navigation", { defaultValue: "Navigation principale" })}
        className="liquid-glass pointer-events-auto flex w-full max-w-[392px] items-center justify-between gap-0.5 rounded-full p-1.5"
      >
        {NAV_ITEMS.map((item) => {
          const active = item.match(location);
          const Icon = item.icon;
          const label = t(item.labelKey, { defaultValue: item.fallbackLabel });

          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[48px] flex-1 flex-col items-center justify-center rounded-full px-1 py-1.5 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "text-foreground"
                  : "text-foreground/60 hover:text-foreground/90"
              )}
            >
              {active && (
                <motion.span
                  layoutId="liquid-nav-active-pill"
                  transition={MOTION_SPRINGS.snappy}
                  className="liquid-glass-active-pill absolute inset-0 rounded-full"
                />
              )}

              <span className="relative z-10 flex items-center justify-center">
                <Icon
                  className={cn(
                    "h-[20px] w-[20px] transition-transform duration-150",
                    active ? "scale-105" : "scale-100",
                    item.isLive && active && "text-live"
                  )}
                  strokeWidth={active ? 2.25 : 1.75}
                />
                {item.isLive && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-live ring-2 ring-background/80"
                  />
                )}
              </span>

              <span
                className={cn(
                  "relative z-10 mt-0.5 max-w-full truncate text-[10px] leading-tight tracking-tight",
                  active ? "font-semibold" : "font-medium"
                )}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
