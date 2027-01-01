import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import {
  Activity,
  ChevronRight,
  CreditCard,
  Crown,
  ExternalLink,
  Film,
  Globe,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Search,
  SlidersHorizontal,
  Sun,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth-context";
import { PRIMARY_ADMIN_DOMAIN, PUBLIC_SITE_URL } from "@/lib/domain-guard";
import { cn } from "@/lib/utils";
import { AdminCommandPalette, type AdminNavTarget } from "./admin-command-palette";
import { TasksPopover, type TopbarActivityItem } from "./tasks-popover";

export type AdminSection =
  | "dashboard"
  | "payments"
  | "members"
  | "content"
  | "live"
  | "communications"
  | "settings"
  | "logs";

interface NavItemConfig {
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
  badgeTone?: "vip" | "neutral" | "live";
  group: "operations" | "platform" | "system";
}

interface AdminShellProps {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection, subTab?: string) => void;
  badges: { pendingReceipts: number; openTickets: number };
  recentActivity: TopbarActivityItem[];
  liveActive?: boolean;
  isFullAdmin: boolean;
  children: ReactNode;
}

const LANGUAGES = [
  { code: "fr", label: "Français", short: "FR" },
  { code: "ht", label: "Kreyòl", short: "HT" },
  { code: "en", label: "English", short: "EN" },
  { code: "es", label: "Español", short: "ES" },
] as const;

export function AdminShell({
  activeSection,
  onSelectSection,
  badges,
  recentActivity,
  liveActive = false,
  isFullAdmin,
  children,
}: AdminShellProps) {
  const { t, i18n } = useTranslation();
  const { appUser, signOut } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarFilter, setSidebarFilter] = useState("");
  const [langOpen, setLangOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navItems: NavItemConfig[] = useMemo(() => {
    if (!isFullAdmin) {
      return [
        {
          id: "live",
          label: t("Studio Live"),
          icon: Radio,
          badgeTone: "live",
          group: "platform",
        },
      ];
    }

    return [
      {
        id: "dashboard",
        label: t("admin.nav_dashboard"),
        icon: LayoutDashboard,
        group: "operations",
      },
      {
        id: "payments",
        label: t("admin.nav_payments"),
        icon: CreditCard,
        badge: badges.pendingReceipts > 0 ? badges.pendingReceipts : undefined,
        badgeTone: "vip",
        group: "operations",
      },
      {
        id: "members",
        label: t("admin.nav_members"),
        icon: Users,
        group: "operations",
      },
      {
        id: "content",
        label: t("admin.nav_content"),
        icon: Film,
        group: "platform",
      },
      {
        id: "live",
        label: t("Studio Live"),
        icon: Radio,
        badgeTone: "live",
        group: "platform",
      },
      {
        id: "communications",
        label: t("admin.nav_communications"),
        icon: Mail,
        badge: badges.openTickets > 0 ? badges.openTickets : undefined,
        badgeTone: "neutral",
        group: "platform",
      },
      {
        id: "settings",
        label: t("admin.site_settings_tab"),
        icon: SlidersHorizontal,
        group: "system",
      },
      {
        id: "logs",
        label: t("admin.nav_logs"),
        icon: Activity,
        group: "system",
      },
    ];
  }, [isFullAdmin, t, badges.pendingReceipts, badges.openTickets]);

  const filteredNavItems = useMemo(() => {
    const q = sidebarFilter.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [navItems, sidebarFilter]);

  const groupedNav = useMemo(() => {
    const groups: Array<{ key: NavItemConfig["group"]; label: string; items: NavItemConfig[] }> = [
      {
        key: "operations",
        label: t("admin.nav_group_operations", { defaultValue: "Opérations" }),
        items: filteredNavItems.filter((i) => i.group === "operations"),
      },
      {
        key: "platform",
        label: t("admin.nav_group_platform", { defaultValue: "Plateforme" }),
        items: filteredNavItems.filter((i) => i.group === "platform"),
      },
      {
        key: "system",
        label: t("admin.nav_group_system", { defaultValue: "Système" }),
        items: filteredNavItems.filter((i) => i.group === "system"),
      },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [filteredNavItems, t]);

  const currentNav = navItems.find((i) => i.id === activeSection) || navItems[0];
  const currentLang = (i18n.resolvedLanguage || i18n.language || "fr").slice(0, 2).toUpperCase();
  const displayName = appUser?.displayName || appUser?.email?.split("@")[0] || "Admin";
  const initials = displayName.slice(0, 2).toUpperCase();

  const handleNavClick = (section: AdminSection, subTab?: string) => {
    onSelectSection(section, subTab);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCommandNavigate = (target: AdminNavTarget) => {
    handleNavClick(target.section as AdminSection, target.subTab);
  };

  const renderSidebarBody = (isRail: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[var(--admin-sidebar-bg)]">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Brand header (Circle + Google Workspace inspired) */}
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-border px-4",
            isRail ? "justify-center px-2" : "justify-between"
          )}
        >
          <button
            type="button"
            onClick={() => handleNavClick(isFullAdmin ? "dashboard" : "live")}
            className={cn(
              "flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-none",
              isRail && "justify-center"
            )}
          >
            <img
              src="/logo.jpg"
              alt="HAITIAN NUD"
              className="h-8 w-8 shrink-0 rounded-lg border border-border object-cover"
            />
            {!isRail && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-display text-[15px] font-bold tracking-tight text-foreground">
                    HAITIAN NUD
                  </span>
                  <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    Admin
                  </span>
                </div>
                <div className="truncate text-[11px] text-muted-foreground">{PRIMARY_ADMIN_DOMAIN}</div>
              </div>
            )}
          </button>
        </div>

        {/* Sidebar quick filter (inspired by admin.png) */}
        {!isRail && isFullAdmin && (
          <div className="px-3.5 pb-2 pt-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={sidebarFilter}
                onChange={(e) => setSidebarFilter(e.target.value)}
                placeholder={t("admin.sidebar_search_placeholder", { defaultValue: "Filtrer le menu..." })}
                aria-label={t("admin.sidebar_search_placeholder", { defaultValue: "Filtrer le menu" })}
                className="h-9 w-full rounded-xl border border-border bg-surface-1 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-border-strong focus-visible:outline-none"
              />
            </div>
          </div>
        )}

        {/* Navigation groups */}
        <nav
          aria-label={t("Panneau d'Administration")}
          className={cn(
            "flex-1 overflow-y-auto py-3",
            isRail ? "space-y-2 px-2" : "space-y-5 px-3"
          )}
        >
          {groupedNav.map((group) => (
            <div key={group.key} className="space-y-1">
              {!isRail && (
                <div className="px-2.5 pb-1 text-[11px] font-medium text-muted-foreground/80">
                  {group.label}
                </div>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activeSection;

                  const btn = (
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex w-full items-center rounded-xl text-sm transition-colors",
                        isRail
                          ? "h-10 justify-center px-0"
                          : "justify-between gap-2.5 px-3 py-2.5 text-left",
                        active
                          ? "bg-surface-2 font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--border)]"
                          : "font-medium text-muted-foreground hover:bg-surface-2/60 hover:text-foreground"
                      )}
                    >
                      <span className={cn("flex min-w-0 items-center", !isRail && "gap-2.5")}>
                        <Icon
                          className={cn(
                            "h-[18px] w-[18px] shrink-0 transition-colors",
                            item.id === "live" && liveActive
                              ? "text-live"
                              : active
                                ? "text-foreground"
                                : "text-muted-foreground group-hover:text-foreground"
                          )}
                          strokeWidth={active ? 2 : 1.75}
                        />
                        {!isRail && <span className="truncate">{item.label}</span>}
                      </span>

                      {!isRail && item.id === "live" && liveActive && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-live/15 px-2 py-0.5 text-[10px] font-semibold text-live">
                          <span className="h-1.5 w-1.5 rounded-full bg-live" />
                          LIVE
                        </span>
                      )}

                      {!isRail && item.badge !== undefined && (
                        <span
                          className={cn(
                            "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                            item.badgeTone === "vip"
                              ? "bg-vip-subtle text-vip"
                              : "bg-surface-3 text-foreground"
                          )}
                        >
                          {item.badge}
                        </span>
                      )}

                      {isRail && item.badge !== undefined && (
                        <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-vip" />
                      )}
                    </button>
                  );

                  return (
                    <li key={item.id}>
                      {isRail ? (
                        <Tooltip delayDuration={150}>
                          <TooltipTrigger asChild>{btn}</TooltipTrigger>
                          <TooltipContent side="right" className="text-xs font-medium">
                            {item.label}
                            {item.badge !== undefined ? ` (${item.badge})` : ""}
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        btn
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Sidebar Footer — Profile & Sign Out (inspired by admin.png) */}
      <div className={cn("shrink-0 border-t border-border", isRail ? "p-2" : "p-3.5")}>
        {!isRail ? (
          <div className="space-y-3">
            <a
              href={PUBLIC_SITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <span>{t("admin.view_public_site", { defaultValue: "Site public" })}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-1 px-2.5 py-2">
              <Avatar className="h-9 w-9 shrink-0 border border-border">
                <AvatarFallback className="bg-surface-2 text-xs font-semibold text-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">{displayName}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {isFullAdmin
                    ? t("admin.role_admin", { defaultValue: "Compte Admin" })
                    : t("admin.role_live_admin", { defaultValue: "Opérateur Live" })}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void signOut()}
              className="h-9 w-full justify-center gap-2 rounded-xl border-border text-xs font-medium text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t("admin.sign_out", { defaultValue: "Déconnexion" })}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => void signOut()}
                  aria-label={t("admin.sign_out", { defaultValue: "Déconnexion" })}
                  className="h-9 w-9 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                {t("admin.sign_out", { defaultValue: "Déconnexion" })}
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#admin-main" className="skip-link">
        {t("admin.skip_to_content", { defaultValue: "Aller au contenu principal" })}
      </a>

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "sticky top-0 hidden h-screen shrink-0 border-r border-border transition-[width] duration-200 lg:block",
            collapsed ? "w-[72px]" : "w-[256px]"
          )}
        >
          {renderSidebarBody(collapsed)}
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sticky Top Utility Bar (Google Workspace + Circle inspired) */}
          <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-[var(--admin-topbar-bg)] px-4 backdrop-blur-md lg:px-6">
            {/* Left: Drawer trigger + Rail toggle + Current path */}
            <div className="flex min-w-0 items-center gap-2.5">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("admin.open_menu", { defaultValue: "Ouvrir le menu" })}
                    className="h-9 w-9 rounded-xl lg:hidden"
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[272px] p-0">
                  <SheetHeader className="sr-only">
                    <SheetTitle>{t("Panneau d'Administration")}</SheetTitle>
                  </SheetHeader>
                  {renderSidebarBody(false)}
                </SheetContent>
              </Sheet>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setCollapsed((c) => !c)}
                aria-label={
                  collapsed
                    ? t("admin.expand_sidebar", { defaultValue: "Déplier le menu" })
                    : t("admin.collapse_sidebar", { defaultValue: "Réduire le menu" })
                }
                className="hidden h-9 w-9 rounded-xl text-muted-foreground hover:bg-surface-2 hover:text-foreground lg:inline-flex"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.75} />
                ) : (
                  <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.75} />
                )}
              </Button>

              <div className="hidden items-center gap-1.5 text-sm sm:flex">
                <span className="text-muted-foreground">Admin</span>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
                <span className="truncate font-medium text-foreground">{currentNav?.label}</span>
              </div>
            </div>

            {/* Center: Global Command Search Bar (Google Workspace inspired) */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex h-10 w-full max-w-md items-center justify-between gap-3 rounded-full border border-border bg-surface-1 px-4 text-left text-sm text-muted-foreground transition-colors hover:border-border-strong hover:bg-surface-2/60"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate text-xs sm:text-sm">
                  {t("admin.topbar_search_placeholder", {
                    defaultValue: "Rechercher membres, paiements, réglages...",
                  })}
                </span>
              </span>
              <kbd className="hidden shrink-0 rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-block">
                ⌘K
              </kbd>
            </button>

            {/* Right: VIP Pending Pill + Tasks Popover + Theme + Lang + Avatar */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              {isFullAdmin && badges.pendingReceipts > 0 && activeSection !== "payments" && (
                <button
                  type="button"
                  onClick={() => handleNavClick("payments", "receipts")}
                  className="hidden items-center gap-1.5 rounded-full border border-vip-border bg-vip-subtle px-3 py-1.5 text-xs font-semibold text-vip transition-colors hover:bg-vip/20 md:inline-flex"
                >
                  <Crown className="h-3.5 w-3.5" />
                  <span className="tabular-nums">{badges.pendingReceipts}</span>
                  <span>VIP</span>
                </button>
              )}

              {isFullAdmin && (
                <TasksPopover
                  recentActivity={recentActivity}
                  onOpenLogs={() => handleNavClick("logs")}
                />
              )}

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                aria-label={
                  resolvedTheme === "dark"
                    ? t("admin.switch_light_mode", { defaultValue: "Passer en mode clair" })
                    : t("admin.switch_dark_mode", { defaultValue: "Passer en mode sombre" })
                }
                className="h-9 w-9 rounded-full text-muted-foreground hover:bg-surface-2 hover:text-foreground"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} />
                ) : (
                  <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                )}
              </Button>

              <Popover open={langOpen} onOpenChange={setLangOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t("admin.change_language", { defaultValue: "Changer la langue" })}
                    className="h-9 gap-1 rounded-full px-2.5 text-xs font-semibold text-muted-foreground hover:bg-surface-2 hover:text-foreground"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>{currentLang}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-40 rounded-xl border-border-strong bg-popover p-1">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        void i18n.changeLanguage(lang.code);
                        setLangOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors",
                        currentLang === lang.short
                          ? "bg-surface-2 text-foreground font-semibold"
                          : "text-muted-foreground hover:bg-surface-2/60 hover:text-foreground"
                      )}
                    >
                      <span>{lang.label}</span>
                      <span className="font-mono text-[10px] opacity-70">{lang.short}</span>
                    </button>
                  ))}
                </PopoverContent>
              </Popover>

              <Popover open={profileOpen} onOpenChange={setProfileOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label={displayName}
                    className="ml-0.5 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-xs font-semibold text-foreground transition-colors hover:border-border-strong"
                  >
                    {initials}
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="w-60 rounded-2xl border-border-strong bg-popover p-2 shadow-[var(--admin-shadow-md)]"
                >
                  <div className="border-b border-border px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
                    <p className="truncate text-xs text-muted-foreground">{appUser?.email}</p>
                  </div>
                  <div className="pt-1.5">
                    <a
                      href={PUBLIC_SITE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-2"
                    >
                      <span>{t("admin.open_public_site", { defaultValue: "Ouvrir www.haitiannud.com" })}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void signOut();
                      }}
                      className="mt-0.5 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t("admin.sign_out", { defaultValue: "Déconnexion" })}</span>
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </header>

          {/* Main Workspace Canvas */}
          <main id="admin-main" tabIndex={-1} className="flex-1 px-4 py-6 focus:outline-none lg:px-8 lg:py-8">
            <div className="mx-auto w-full max-w-[1320px] animate-admin-enter">{children}</div>
          </main>
        </div>
      </div>

      <AdminCommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onNavigate={handleCommandNavigate}
        isFullAdmin={isFullAdmin}
      />
    </div>
  );
}
