import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "wouter";
import {
  Search,
  HelpCircle,
  LogOut,
  User,
  Crown,
  Bookmark,
  Download,
  History,
  Shield,
  Radio,
  Globe,
  SunMoon,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { buildLoginUrl, getCurrentRelativeUrl } from "@/lib/auth-redirect";
import { useSupportModal } from "@/lib/support-modal-context";
import { LIVE_ADMIN_EMAIL } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ThemeToggleButton } from "@/components/motion/primitives";
import { PwaInstallButton } from "@/components/pwa-install";
import { cn } from "@/lib/utils";

const LANGUAGES = [
  { code: "fr", label: "FR" },
  { code: "ht", label: "HT" },
  { code: "en", label: "EN" },
  { code: "es", label: "ES" },
] as const;

export function Header({ onOpenSearch }: { onOpenSearch?: () => void }) {
  const { t, i18n } = useTranslation();
  const { isSignedIn, isVip, isAdmin, appUser, signOut } = useAuth();
  const { openSupport } = useSupportModal();
  const [location, setLocation] = useLocation();
  const [popoverOpen, setPopoverOpen] = useState(false);

  const basePath = import.meta.env.BASE_URL.replace(/\/$/g, "");
  const loginHref = buildLoginUrl(getCurrentRelativeUrl());
  const currentLang = (i18n.language || "fr").split("-")[0];
  const initial = (appUser?.displayName || appUser?.email || "U").charAt(0).toUpperCase();
  const canAccessLiveStudio = isAdmin || appUser?.email === LIVE_ADMIN_EMAIL;

  useEffect(() => {
    setPopoverOpen(false);
  }, [location]);

  const handleLogout = async () => {
    setPopoverOpen(false);
    await signOut();
    window.location.href = basePath || "/";
  };

  const handleLangChange = (code: string) => {
    i18n.changeLanguage(code);
    try {
      localStorage.setItem("i18nextLng", code);
    } catch {
      // ignore
    }
  };

  const navItems = [
    { href: "/", label: t("common.home"), match: (loc: string) => loc === "/" },
    { href: "/shorts", label: t("nav.shorts", { defaultValue: "Shorts" }), match: (loc: string) => loc.startsWith("/shorts") },
    { href: "/photos", label: t("nav.photos", { defaultValue: "Photos" }), match: (loc: string) => loc === "/photos" || loc.startsWith("/photos/") },
    {
      href: "/live",
      label: t("common.live"),
      match: (loc: string) => loc.startsWith("/live"),
      isLive: true,
    },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 w-full max-w-[1360px] items-center justify-between gap-3 px-4 md:h-16 md:px-6">
        {/* Left: Brand + Desktop Navigation */}
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img
              src={`${basePath}/logo.jpg`}
              alt="HAITIAN NUD"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-border"
            />
            <span className="font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
              HAITIAN NUD
            </span>
          </Link>

          <nav
            aria-label={t("footer.navigation")}
            className="hidden items-center gap-1 md:flex"
          >
            {navItems.map((item) => {
              const active = item.match(location);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-surface-2 text-foreground"
                      : "text-muted-foreground hover:bg-surface-2/60 hover:text-foreground"
                  )}
                >
                  {item.isLive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-live" aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Search, Support, VIP CTA, Account Popover */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Desktop Cmd+K Search Trigger */}
          <button
            type="button"
            onClick={() => (onOpenSearch ? onOpenSearch() : setLocation("/search"))}
            aria-label={t("common.search")}
            className="hidden h-9 w-56 items-center justify-between rounded-full border border-border bg-surface-1 px-3.5 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t("search.quick_placeholder", { defaultValue: "Rechercher vidéos, photos..." })}</span>
            </span>
            <kbd className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ⌘K
            </kbd>
          </button>

          {/* Mobile & Tablet Search icon */}
          <button
            type="button"
            onClick={() => (onOpenSearch ? onOpenSearch() : setLocation("/search"))}
            aria-label={t("common.search")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            <Search className="h-5 w-5" />
          </button>

          {/* Support / Help Center Trigger (replaces floating chatbot) */}
          <button
            type="button"
            onClick={() => openSupport("assistant")}
            aria-label={t("support.help_center", { defaultValue: "Centre d'aide" })}
            title={t("support.help_center", { defaultValue: "Centre d'aide" })}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HelpCircle className="h-5 w-5" />
          </button>

          <div className="hidden xl:block">
            <PwaInstallButton />
          </div>

          {/* Discreet VIP CTA when not VIP (direct access without cluttering Bottom Nav) */}
          {!isVip && (
            <Link
              href="/plans"
              className="hidden h-9 items-center gap-1.5 rounded-full bg-vip px-4 text-xs font-semibold text-vip-foreground transition-colors hover:bg-vip-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vip sm:inline-flex"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>{t("nav.become_vip")}</span>
            </Link>
          )}

          {/* Signed-in Account Popover (YouTube-inspired Desktop + Quick Mobile Menu) */}
          {isSignedIn ? (
            <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={t("common.account")}
                  className="rounded-full p-0.5 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Avatar
                    className={cn(
                      "h-8 w-8 sm:h-9 sm:w-9",
                      isVip && "ring-2 ring-vip ring-offset-2 ring-offset-background"
                    )}
                  >
                    <AvatarFallback className="bg-surface-2 text-xs font-semibold text-foreground sm:text-sm">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </PopoverTrigger>

              <PopoverContent
                align="end"
                sideOffset={10}
                className="w-[300px] overflow-hidden rounded-2xl border border-border-strong bg-popover p-0 shadow-2xl"
              >
                {/* Identity Header */}
                <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
                  <Avatar
                    className={cn(
                      "h-10 w-10 shrink-0",
                      isVip && "ring-2 ring-vip ring-offset-2 ring-offset-popover"
                    )}
                  >
                    <AvatarFallback className="bg-surface-2 text-sm font-semibold text-foreground">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {appUser?.displayName || t("Utilisateur")}
                      </p>
                      {isVip && (
                        <span className="shrink-0 rounded-full bg-vip px-1.5 py-0.5 text-[10px] font-bold text-vip-foreground">
                          VIP
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{appUser?.email}</p>
                    <Link
                      href="/account"
                      onClick={() => setPopoverOpen(false)}
                      className="mt-1 inline-flex items-center gap-0.5 text-xs font-medium text-vip hover:underline"
                    >
                      {t("account.view_profile", { defaultValue: "Afficher votre compte" })}
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>

                {/* Group 1: Membership & Admin */}
                <div className="border-b border-border py-1.5">
                  <Link
                    href="/plans"
                    onClick={() => setPopoverOpen(false)}
                    className="flex items-center justify-between px-4 py-2 text-sm text-foreground transition-colors hover:bg-surface-2"
                  >
                    <span className="flex items-center gap-3">
                      <Crown className="h-4 w-4 text-vip" />
                      <span>
                        {isVip
                          ? t("account.manage_vip", { defaultValue: "Mon abonnement VIP" })
                          : t("nav.become_vip")}
                      </span>
                    </span>
                    {!isVip && (
                      <span className="rounded-full bg-vip-subtle px-2 py-0.5 text-[10px] font-semibold text-vip">
                        VIP
                      </span>
                    )}
                  </Link>

                  {isVip && (
                    <Link
                      href="/vip-catalog"
                      onClick={() => setPopoverOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 text-sm text-foreground transition-colors hover:bg-surface-2"
                    >
                      <Sparkles className="h-4 w-4 text-muted-foreground" />
                      <span>{t("account.vip_catalog", { defaultValue: "Catalogue VIP" })}</span>
                    </Link>
                  )}

                  {isAdmin && (
                    <a
                      href="https://admin.haitiannud.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setPopoverOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 text-sm text-foreground transition-colors hover:bg-surface-2"
                    >
                      <Shield className="h-4 w-4 text-muted-foreground" />
                      <span>Admin</span>
                    </a>
                  )}

                  {canAccessLiveStudio && (
                    <a
                      href="https://admin.haitiannud.com/live"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setPopoverOpen(false)}
                      className="flex items-center gap-3 px-4 py-2 text-sm text-foreground transition-colors hover:bg-surface-2"
                    >
                      <Radio className="h-4 w-4 text-live" />
                      <span>{t("Studio Live")}</span>
                    </a>
                  )}
                </div>

                {/* Group 2: Library */}
                <div className="border-b border-border py-1.5">
                  <Link
                    href="/account?tab=favorites"
                    onClick={() => setPopoverOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground transition-colors hover:bg-surface-2"
                  >
                    <Bookmark className="h-4 w-4 text-muted-foreground" />
                    <span>{t("account.favorites")}</span>
                  </Link>
                  <Link
                    href="/downloads"
                    onClick={() => setPopoverOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground transition-colors hover:bg-surface-2"
                  >
                    <Download className="h-4 w-4 text-muted-foreground" />
                    <span>{t("common.downloads")}</span>
                  </Link>
                  <Link
                    href="/account?tab=history"
                    onClick={() => setPopoverOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground transition-colors hover:bg-surface-2"
                  >
                    <History className="h-4 w-4 text-muted-foreground" />
                    <span>{t("account.history")}</span>
                  </Link>
                </div>

                {/* Group 3: Quick Preferences (Theme & Language) */}
                <div className="border-b border-border px-4 py-2.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2.5 text-sm text-foreground">
                      <SunMoon className="h-4 w-4 text-muted-foreground" />
                      <span>{t("account.appearance", { defaultValue: "Apparence" })}</span>
                    </span>
                    <ThemeToggleButton
                      showLabel
                      darkLabel={t("account.theme_dark", { defaultValue: "Sombre" })}
                      lightLabel={t("account.theme_light", { defaultValue: "Clair" })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2.5 text-sm text-foreground">
                      <Globe className="h-4 w-4 text-muted-foreground" />
                      <span>{t("account.language_short", { defaultValue: "Langue" })}</span>
                    </span>
                    <div className="inline-flex rounded-full border border-border bg-surface-1 p-0.5">
                      {LANGUAGES.map((l) => (
                        <button
                          key={l.code}
                          type="button"
                          onClick={() => handleLangChange(l.code)}
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors",
                            currentLang === l.code
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Group 4: Support & Sign Out */}
                <div className="py-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPopoverOpen(false);
                      openSupport("assistant");
                    }}
                    className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-foreground transition-colors hover:bg-surface-2"
                  >
                    <HelpCircle className="h-4 w-4 text-muted-foreground" />
                    <span>{t("support.help_center", { defaultValue: "Centre d'aide & Assistant" })}</span>
                  </button>
                  <Link
                    href="/account"
                    onClick={() => setPopoverOpen(false)}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-foreground transition-colors hover:bg-surface-2"
                  >
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>{t("account.settings")}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{t("nav.logout")}</span>
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          ) : (
            <Link href={loginHref}>
              <Button size="sm" variant="default" className="h-9 rounded-full px-4 text-xs font-semibold">
                {t("nav.login")}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
