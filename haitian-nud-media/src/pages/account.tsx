import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth, getPendingFriendInvite } from "@/lib/auth-context";
import { buildLoginUrl, getCurrentRelativeUrl } from "@/lib/auth-redirect";
import { useSupportModal } from "@/lib/support-modal-context";
import { Link, Redirect, useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { format } from "date-fns";
import { useDateLocale } from "@/lib/date-locale";
import {
  Shield,
  Star,
  LogOut,
  BellOff,
  BellRing,
  Trash2,
  Radio,
  Mail,
  ArrowUpRight,
  Bookmark,
  Loader2,
  Download,
  History,
  Crown,
  Settings,
  HelpCircle,
  ChevronRight,
  LayoutGrid,
  SunMoon,
  Images,
  Film,
  FileText,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { type WatchEntry } from "@/lib/local-store";
import {
  clearSyncedWatchHistory,
  fetchSyncedFavorites,
  fetchSyncedPhotoFavorites,
  fetchSyncedWatchHistory,
  toggleSyncedFavorite,
  toggleSyncedPhotoFavorite,
  type FavoriteEntry,
  type PhotoFavoriteEntry,
} from "@/lib/cloud-library";
import { listOfflineVideos } from "@/lib/offline-store";
import { listMyTickets, createTicket, type SupportTicket } from "@/lib/supabase-db";
import { useSiteSettings } from "@/lib/site-settings";
import { PwaInstallButton } from "@/components/pwa-install";
import {
  isPushSupported,
  getPushPermission,
  subscribeToPush,
  unsubscribeFromPush,
  getCurrentSubscription,
  type PushPermission,
} from "@/lib/push-notifications";
import { supabase, LIVE_ADMIN_EMAIL } from "@/lib/supabase";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import {
  ActiveDevicesCard,
  FriendProfileCard,
  PendingFriendInviteBanner,
  ReferralStatsCard,
} from "@/components/account/vip-features-cards";
import {
  DiscreteTabs,
  ThemeToggleButton,
  VerticalTabs,
} from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

const NEWSLETTER_API_BASE = "https://api.haitiannud.com";

type AccountSection = "overview" | "favorites" | "history" | "membership" | "settings" | "support";

export function Account() {
  const dateLocale = useDateLocale();
  const { t } = useTranslation();
  const search = useSearch();
  const { openSupport } = useSupportModal();
  const {
    isSignedIn,
    isLoading: authLoading,
    appUser,
    session,
    signOut,
    isAdmin,
    isVip,
    hasOwnVip,
    hasSharedVip,
    sharedVipExpiresAt,
    sharedVipOwnerEmail,
    refreshUser,
  } = useAuth();
  const { settings } = useSiteSettings();

  const pendingFriendInvite = getPendingFriendInvite();
  const initialSection = useMemo<AccountSection>(() => {
    const param = new URLSearchParams(search).get("tab");
    if (param === "favorites") return "favorites";
    if (param === "history") return "history";
    if (param === "membership") return "membership";
    if (param === "settings") return "settings";
    if (param === "support") return "support";
    return pendingFriendInvite ? "membership" : "overview";
  }, [search, pendingFriendInvite]);

  const [activeSection, setActiveSection] = useState<AccountSection>(initialSection);
  const [favoriteFilter, setFavoriteFilter] = useState<"videos" | "photos">("videos");

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [ticketPending, setTicketPending] = useState(false);

  const [history, setHistory] = useState<WatchEntry[]>([]);
  const [favorites, setFavorites] = useState<FavoriteEntry[]>([]);
  const [photoFavorites, setPhotoFavorites] = useState<PhotoFavoriteEntry[]>([]);
  const [offlineCount, setOfflineCount] = useState<number>(0);

  const [displayName, setDisplayName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [ownedFriendSummary, setOwnedFriendSummary] = useState<{
    friend_email: string;
    friend_name: string | null;
    status: "pending" | "active";
  } | null>(null);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    void fetchSyncedWatchHistory(session?.access_token).then(setHistory);
    void fetchSyncedFavorites(session?.access_token).then(setFavorites);
    void fetchSyncedPhotoFavorites(session?.access_token).then(setPhotoFavorites);
    listOfflineVideos()
      .then((list) => setOfflineCount(list.length))
      .catch(() => setOfflineCount(0));
  }, [session?.access_token]);

  useEffect(() => {
    if (!hasOwnVip || !session?.access_token) {
      setOwnedFriendSummary(null);
      return;
    }
    let cancelled = false;
    fetch(`${NEWSLETTER_API_BASE}/api/vip/friend-profile`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${session.access_token}` },
    })
      .then((res) => res.json().catch(() => null))
      .then((data) => {
        if (!cancelled && data?.ok) {
          setOwnedFriendSummary(data.ownedSeat ?? null);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [hasOwnVip, session?.access_token]);

  useEffect(() => {
    if (appUser?.displayName) setDisplayName(appUser.displayName);
  }, [appUser?.displayName]);

  useEffect(() => {
    if (appUser?.id) {
      setIsLoadingTickets(true);
      listMyTickets(appUser.id)
        .then(setTickets)
        .finally(() => setIsLoadingTickets(false));
    }
  }, [appUser?.id]);

  if (authLoading) {
    return (
      <div className="flex min-h-[70vh] w-full items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isSignedIn) {
    const nextPath = pendingFriendInvite
      ? `/account?friend_invite=${encodeURIComponent(pendingFriendInvite)}`
      : getCurrentRelativeUrl();
    return <Redirect to={buildLoginUrl(nextPath)} />;
  }

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !message || !appUser?.id) return;
    setTicketPending(true);
    try {
      await createTicket(appUser.id, subject, message);
      setSubject("");
      setMessage("");
      toast.success(t("Message envoyé au support"));
      const updated = await listMyTickets(appUser.id);
      setTickets(updated);
    } catch (err: any) {
      toast.error(err?.message || t("Erreur d'envoi"));
    } finally {
      setTicketPending(false);
    }
  };

  const referralBase = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/g, "")}`;
  const referralLink = appUser?.id ? `${referralBase}/?ref=${appUser.id}` : referralBase;

  const saveDisplayName = async () => {
    if (!displayName.trim() || !appUser?.id) return;
    setSavingName(true);
    try {
      const { error } = await supabase
        .from("users")
        .update({ display_name: displayName.trim() })
        .eq("id", appUser.id);
      if (error) throw error;
      await refreshUser();
      toast.success(t("Nom mis à jour"));
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setSavingName(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    window.location.href = import.meta.env.BASE_URL || "/";
  };

  const effectiveEndsAtRaw = hasOwnVip
    ? appUser?.subscriptionEndsAt
    : hasSharedVip
    ? sharedVipExpiresAt
    : appUser?.subscriptionEndsAt;
  const endsAt = effectiveEndsAtRaw ? new Date(effectiveEndsAtRaw) : null;
  const daysLeft = endsAt ? Math.max(0, Math.ceil((endsAt.getTime() - Date.now()) / 86400000)) : null;
  const initial = (appUser?.displayName || appUser?.email || "U").charAt(0).toUpperCase();
  const totalFavoritesCount = favorites.length + photoFavorites.length;

  const navItems: {
    id: AccountSection;
    label: string;
    icon: ReactNode;
    badge?: number;
  }[] = [
    {
      id: "overview",
      label: t("account.overview", { defaultValue: "Vue d'ensemble" }),
      icon: <LayoutGrid className="h-4 w-4" />,
    },
    {
      id: "favorites",
      label: t("account.favorites"),
      icon: <Bookmark className="h-4 w-4" />,
      badge: totalFavoritesCount > 0 ? totalFavoritesCount : undefined,
    },
    {
      id: "history",
      label: t("account.history"),
      icon: <History className="h-4 w-4" />,
      badge: history.length > 0 ? history.length : undefined,
    },
    {
      id: "membership",
      label: t("account.membership_devices", { defaultValue: "VIP & Appareils" }),
      icon: <Crown className="h-4 w-4" />,
    },
    {
      id: "settings",
      label: t("account.settings"),
      icon: <Settings className="h-4 w-4" />,
    },
    {
      id: "support",
      label: t("account.support"),
      icon: <HelpCircle className="h-4 w-4" />,
      badge: tickets.filter((tk) => tk.status === "open").length || undefined,
    },
  ];

  const groupClass = "divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface-1";
  const groupTitle = "mb-2 px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground";

  /* ============================================================================
   * SHARED SUB-PANELS
   * ========================================================================== */

  const VipHeroCard = (
    <section
      className={cn(
        "rounded-2xl border p-5 sm:p-6",
        isVip ? "border-vip-border bg-vip-subtle" : "border-border bg-surface-1"
      )}
    >
      {isVip ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {hasSharedVip && !hasOwnVip
                  ? t("account.friend_shared_active_title")
                  : t("account.active_sub")}
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
                {daysLeft !== null ? t("account.days_left", { days: daysLeft }) : t("À vie")}
              </p>
              {endsAt && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("account.expires_at")} {format(endsAt, t("date.long"), { locale: dateLocale })}
                </p>
              )}
              {hasSharedVip && !hasOwnVip && sharedVipOwnerEmail && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("account.friend_shared_active_desc", { owner: sharedVipOwnerEmail })}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/vip-catalog">
                <Button variant="outline" size="sm" className="h-10 rounded-full px-5">
                  {t("account.vip_catalog", { defaultValue: "Catalogue VIP" })}
                </Button>
              </Link>
              <Link href="/plans">
                <Button variant="vip" size="sm" className="h-10 rounded-full px-5">
                  {hasSharedVip && !hasOwnVip ? t("account.become_vip_now") : t("account.extend")}
                </Button>
              </Link>
            </div>
          </div>

          {hasOwnVip && ownedFriendSummary && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5 text-xs">
              <span className="text-muted-foreground">
                {t("account.friend_section_title")} :{" "}
                <strong className="text-foreground">
                  {ownedFriendSummary.friend_name || ownedFriendSummary.friend_email}
                </strong>
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  ownedFriendSummary.status === "active"
                    ? "bg-emerald-500/15 text-emerald-500"
                    : "bg-vip-subtle text-vip"
                )}
              >
                {ownedFriendSummary.status === "active"
                  ? t("account.friend_status_accepted")
                  : t("account.friend_status_not_accepted")}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {t("account.plan")}
            </p>
            <p className="mt-1 font-display text-2xl font-semibold tracking-tight">
              {t("account.free_member")}
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              {t("account.free_plan_benefits_hint")}
            </p>
          </div>
          <Link href="/plans">
            <Button variant="vip" className="h-11 w-full rounded-full px-6 sm:w-auto">
              <Crown className="h-4 w-4" />
              {t("account.become_vip_now")}
            </Button>
          </Link>
        </div>
      )}
    </section>
  );

  /* Quick 2-column action tiles (Reference mobile layout: Favoris + Téléchargements) */
  const QuickActionTiles = (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={() => setActiveSection("favorites")}
        className="group flex flex-col justify-between rounded-2xl border border-border bg-surface-1 p-4 text-left transition-colors hover:border-border-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center justify-between">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-2 text-foreground group-hover:bg-surface-3">
            <Bookmark className="h-4 w-4" />
          </span>
          <span className="text-lg font-semibold tabular-nums text-foreground">
            {totalFavoritesCount}
          </span>
        </div>
        <div className="mt-4">
          <div className="text-sm font-semibold text-foreground">{t("account.favorites")}</div>
          <div className="text-xs text-muted-foreground">
            {t("account.favorites_videos_photos", { defaultValue: "Vidéos & photos" })}
          </div>
        </div>
      </button>

      <Link
        href="/downloads"
        className="group flex flex-col justify-between rounded-2xl border border-border bg-surface-1 p-4 text-left transition-colors hover:border-border-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center justify-between">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-2 text-foreground group-hover:bg-surface-3">
            <Download className="h-4 w-4" />
          </span>
          <span className="text-lg font-semibold tabular-nums text-foreground">
            {offlineCount}
          </span>
        </div>
        <div className="mt-4">
          <div className="text-sm font-semibold text-foreground">{t("common.downloads")}</div>
          <div className="text-xs text-muted-foreground">
            {t("account.offline_library", { defaultValue: "Mode hors ligne" })}
          </div>
        </div>
      </Link>
    </div>
  );

  const FavoritesPanel = (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">{t("account.favorites_title")}</h2>
        <DiscreteTabs
          items={[
            { id: "videos", label: t("Vidéo"), icon: <Film className="h-3.5 w-3.5" />, badge: favorites.length },
            { id: "photos", label: t("Photos"), icon: <Images className="h-3.5 w-3.5" />, badge: photoFavorites.length },
          ]}
          value={favoriteFilter}
          onChange={setFavoriteFilter}
          layoutId="account-favorites-filter"
        />
      </div>

      {favoriteFilter === "videos" ? (
        favorites.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
            {t("account.favorites_empty")}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {favorites.map((fav) => (
              <div
                key={fav.id}
                className="flex items-center gap-3 rounded-2xl border border-border bg-surface-1 p-2.5 transition-colors hover:border-border-strong"
              >
                <Link href={`/watch/${fav.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <img src={fav.thumbnailUrl} alt="" className="h-14 w-24 shrink-0 rounded-lg bg-surface-2 object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-1 text-sm font-medium">{fav.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {format(new Date(fav.savedAt), t("date.datetime"), { locale: dateLocale })}
                    </div>
                  </div>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={async () => {
                    await toggleSyncedFavorite(fav, session?.access_token);
                    setFavorites((prev) => prev.filter((item) => item.id !== fav.id));
                    toast.success(t("account.favorite_removed"));
                  }}
                  aria-label={t("account.favorite_remove")}
                  className="h-8 w-8 shrink-0 rounded-full text-vip hover:text-destructive"
                >
                  <Bookmark className="h-4 w-4 fill-current" />
                </Button>
              </div>
            ))}
          </div>
        )
      ) : photoFavorites.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
          {t("account.photo_favorites_empty", { defaultValue: "Aucune photo ou catalogue enregistré en favori." })}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photoFavorites.map((fav) => (
            <div
              key={`${fav.targetType}-${fav.targetId}`}
              className="group relative overflow-hidden rounded-2xl border border-border bg-surface-1"
            >
              <Link href={fav.slug ? `/photos/${fav.slug}` : "/photos"} className="block">
                <div className="aspect-[3/4] w-full overflow-hidden bg-surface-2">
                  {fav.thumbnailUrl && (
                    <img
                      src={fav.thumbnailUrl}
                      alt={fav.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-semibold">{fav.title}</p>
                  {fav.subtitle && (
                    <p className="truncate text-xs text-muted-foreground">{fav.subtitle}</p>
                  )}
                </div>
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await toggleSyncedPhotoFavorite(
                    {
                      targetType: fav.targetType,
                      targetId: fav.targetId,
                      title: fav.title,
                      subtitle: fav.subtitle,
                      thumbnailUrl: fav.thumbnailUrl,
                      slug: fav.slug,
                    },
                    session?.access_token
                  );
                  setPhotoFavorites((prev) =>
                    prev.filter((i) => !(i.targetType === fav.targetType && i.targetId === fav.targetId))
                  );
                  toast.success(t("account.favorite_removed"));
                }}
                aria-label={t("account.favorite_remove")}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-vip backdrop-blur-md transition-colors hover:bg-destructive hover:text-white"
              >
                <Bookmark className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const HistoryPanel = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">{t("Historique de lecture")}</h2>
        {history.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              await clearSyncedWatchHistory(session?.access_token);
              setHistory([]);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive hover:underline"
          >
            <Trash2 className="h-3.5 w-3.5" /> {t("Vider")}
          </button>
        )}
      </div>
      {history.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
          {t("Aucune vidéo consultée récemment.")}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {history.map((h) => (
            <Link
              key={h.id}
              href={`/watch/${h.id}`}
              className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface-1 p-2.5 transition-colors hover:border-border-strong"
            >
              <img src={h.thumbnailUrl} alt="" className="h-14 w-24 shrink-0 rounded-lg bg-surface-2 object-cover" />
              <div className="min-w-0 flex-1">
                <div className="line-clamp-1 text-sm font-medium">{h.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {format(new Date(h.watchedAt), t("date.datetime"), { locale: dateLocale })}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );

  const MembershipPanel = (
    <div className="space-y-7">
      {VipHeroCard}
      <div>
        <h2 className={groupTitle}>{t("account.friend_section_title")}</h2>
        <FriendProfileCard accessToken={session?.access_token} onSeatChange={setOwnedFriendSummary} />
      </div>
      <div>
        <h2 className={groupTitle}>{t("devices.section_title")}</h2>
        <ActiveDevicesCard accessToken={session?.access_token} />
      </div>
      <div>
        <h2 className={groupTitle}>{t("Parrainez vos proches")}</h2>
        <ReferralStatsCard accessToken={session?.access_token} referralLink={referralLink} />
      </div>
    </div>
  );

  const SettingsPanel = (
    <div className="space-y-7">
      <div>
        <h2 className={groupTitle}>{t("Profil")}</h2>
        <div className={groupClass}>
          <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:gap-6">
            <Label htmlFor="display-name" className="w-32 shrink-0 text-sm text-muted-foreground">
              {t("account.display_name")}
            </Label>
            <div className="flex flex-1 gap-2">
              <Input
                id="display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-10 bg-background"
              />
              <Button
                onClick={saveDisplayName}
                disabled={savingName || !displayName.trim()}
                className="h-10 rounded-full px-5"
              >
                {t("common.save")}
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:gap-6">
            <Label className="w-32 shrink-0 text-sm text-muted-foreground">{t("account.email")}</Label>
            <span className="truncate text-sm">{appUser?.email}</span>
          </div>
          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <span className="flex items-center gap-2.5 text-sm font-medium">
              <SunMoon className="h-4 w-4 text-muted-foreground" />
              {t("account.appearance", { defaultValue: "Apparence" })}
            </span>
            <ThemeToggleButton
              showLabel
              darkLabel={t("account.theme_dark", { defaultValue: "Sombre" })}
              lightLabel={t("account.theme_light", { defaultValue: "Clair" })}
            />
          </div>
        </div>
      </div>

      <div>
        <h2 className={groupTitle}>{t("Langue d'affichage")}</h2>
        <div className="rounded-2xl border border-border bg-surface-1 p-5">
          <p className="mb-4 text-xs text-muted-foreground">
            {t("Choisissez la langue de l'interface pour personnaliser votre navigation.")}
          </p>
          <LanguageSwitcher />
        </div>
      </div>

      <div>
        <h2 className={groupTitle}>{t("Notifications Push")}</h2>
        <PushNotificationCard userId={isAdmin ? "admin" : appUser?.id} />
      </div>

      <div>
        <h2 className={groupTitle}>{t("account.newsletter_section")}</h2>
        <NewsletterCard accessToken={session?.access_token} />
      </div>

      <div>
        <h2 className={groupTitle}>{t("Application Mobile")}</h2>
        <div className="rounded-2xl border border-border bg-surface-1 p-5">
          <p className="mb-4 text-xs text-muted-foreground">
            {t("Installez l'application sur votre écran d'accueil pour un accès plus rapide.")}
          </p>
          <PwaInstallButton variant="card" />
        </div>
      </div>
    </div>
  );

  const SupportPanel = (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface-1 p-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-display text-base font-semibold">
            {t("support.assistant_cta_title", { defaultValue: "Assistant virtuel Dafca 24/7" })}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("support.assistant_cta_desc", {
              defaultValue: "Obtenez une réponse immédiate sur vos paiements, votre pass VIP ou votre compte.",
            })}
          </p>
        </div>
        <Button onClick={() => openSupport("assistant")} className="h-10 shrink-0 rounded-full px-5">
          {t("support.open_assistant", { defaultValue: "Ouvrir l'assistant" })}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-5">
          <div>
            <h2 className={groupTitle}>{t("support.direct_channels")}</h2>
            <div className={groupClass}>
              {settings.support_whatsapp_url && (
                <a
                  href={settings.support_whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-5 py-3.5 text-sm transition-colors hover:bg-surface-2"
                >
                  <div>
                    <div className="font-medium">WhatsApp</div>
                    {settings.support_whatsapp_phone && (
                      <div className="text-xs text-muted-foreground">{settings.support_whatsapp_phone}</div>
                    )}
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </a>
              )}
              {settings.support_telegram_url && (
                <a
                  href={settings.support_telegram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-5 py-3.5 text-sm transition-colors hover:bg-surface-2"
                >
                  <span className="font-medium">Telegram</span>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </a>
              )}
              {settings.support_email && (
                <a
                  href={`mailto:${settings.support_email}`}
                  className="flex items-center justify-between px-5 py-3.5 text-sm transition-colors hover:bg-surface-2"
                >
                  <div>
                    <div className="font-medium">Email</div>
                    <div className="text-xs text-muted-foreground">{settings.support_email}</div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </a>
              )}
            </div>
          </div>

          <div>
            <h2 className={groupTitle}>{t("account.contact_support")}</h2>
            <form onSubmit={handleSupportSubmit} className="space-y-4 rounded-2xl border border-border bg-surface-1 p-5">
              <div className="space-y-1.5">
                <Label htmlFor="subject" className="text-xs text-muted-foreground">{t("common.subject")}</Label>
                <Input id="subject" placeholder={t("Sujet...")} value={subject} onChange={(e) => setSubject(e.target.value)} className="h-10 bg-background" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="message" className="text-xs text-muted-foreground">{t("common.message")}</Label>
                <Textarea id="message" placeholder={t("Votre message...")} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="resize-none bg-background" />
              </div>
              <Button type="submit" disabled={ticketPending || !subject || !message} className="h-10 w-full rounded-full font-semibold">
                {ticketPending ? t("Envoi...") : t("Envoyer")}
              </Button>
            </form>
          </div>
        </div>

        <div>
          <h2 className={groupTitle}>{t("Mes Demandes")}</h2>
          <div className="max-h-[460px] space-y-3 overflow-y-auto">
            {isLoadingTickets ? (
              <div className="py-8 text-center text-sm text-muted-foreground">{t("common.loading")}</div>
            ) : tickets && tickets.length > 0 ? (
              tickets.map((ticket) => (
                <div key={ticket.id} className="space-y-2 rounded-2xl border border-border bg-surface-1 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-semibold">{ticket.subject}</h3>
                    <Badge
                      variant={ticket.status === "open" ? "secondary" : ticket.status === "answered" ? "default" : "outline"}
                      className="shrink-0 rounded-full text-[11px]"
                    >
                      {ticket.status === "open" ? t("Ouvert") : ticket.status === "answered" ? t("Répondu") : t("Fermé")}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{ticket.message}</p>
                  {ticket.reply && (
                    <div className="rounded-xl bg-surface-2 p-3 text-xs">
                      <span className="mb-0.5 block font-semibold">{t("Support :")}</span>
                      {ticket.reply}
                    </div>
                  )}
                  <div className="text-[11px] text-muted-foreground">
                    {format(new Date(ticket.createdAt), t("date.datetime"), { locale: dateLocale })}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
                {t("Aucune demande envoyée.")}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const OverviewPanel = (
    <div className="space-y-6">
      {QuickActionTiles}
      {VipHeroCard}

      {/* Mobile Grouped Menu List (Reference mobile sheet aesthetic) */}
      <div className="space-y-5 lg:hidden">
        <div>
          <h2 className={groupTitle}>{t("account.library_group", { defaultValue: "Bibliothèque & Compte" })}</h2>
          <div className={groupClass}>
            <button
              type="button"
              onClick={() => setActiveSection("history")}
              className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-surface-2"
            >
              <span className="flex items-center gap-3">
                <History className="h-4 w-4 text-muted-foreground" />
                <span>{t("account.history")}</span>
              </span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="tabular-nums">{history.length}</span>
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection("membership")}
              className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-surface-2"
            >
              <span className="flex items-center gap-3">
                <Smartphone className="h-4 w-4 text-muted-foreground" />
                <span>{t("account.membership_devices", { defaultValue: "VIP, Profil Ami & Appareils" })}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection("settings")}
              className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-surface-2"
            >
              <span className="flex items-center gap-3">
                <Settings className="h-4 w-4 text-muted-foreground" />
                <span>{t("account.settings")}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        <div>
          <h2 className={groupTitle}>{t("account.help_legal_group", { defaultValue: "Assistance & Légal" })}</h2>
          <div className={groupClass}>
            <button
              type="button"
              onClick={() => openSupport("assistant")}
              className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-surface-2"
            >
              <span className="flex items-center gap-3">
                <HelpCircle className="h-4 w-4 text-vip" />
                <span>{t("support.help_center", { defaultValue: "Centre d'aide & Assistant Dafca" })}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection("support")}
              className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-surface-2"
            >
              <span className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span>{t("Mes Demandes")}</span>
              </span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="tabular-nums">{tickets.length}</span>
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>

            <Link
              href="/legal"
              className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-surface-2"
            >
              <span className="flex items-center gap-3">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span>{t("legal.terms")}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </div>
        </div>

        <Button
          variant="outline"
          onClick={handleLogout}
          className="h-12 w-full rounded-2xl border-border text-sm font-medium text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="h-4 w-4" />
          {t("nav.logout")}
        </Button>
      </div>

      {/* Desktop Overview extras */}
      <div className="hidden space-y-6 lg:block">
        <div>
          <h2 className={groupTitle}>{t("Parrainez vos proches")}</h2>
          <ReferralStatsCard accessToken={session?.access_token} referralLink={referralLink} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1200px] px-4 pb-32 pt-6 sm:px-6 md:pb-20 md:pt-10">
      {/* Alerts: Pending Friend Invite or VIP Downgrade */}
      {pendingFriendInvite && (
        <PendingFriendInviteBanner accessToken={session?.access_token} className="mb-6" />
      )}

      {!isVip && appUser?.vipDowngradedReason && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-vip-border bg-vip-subtle p-4 text-sm"
        >
          <div className="font-semibold text-foreground">{t("account.vip_downgraded_title")}</div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {t("account.vip_downgraded_reason_label")}{" "}
            <span className="font-medium text-foreground">{appUser.vipDowngradedReason}</span>
          </p>
          {appUser.vipDowngradedAt && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              {format(new Date(appUser.vipDowngradedAt), "dd/MM/yyyy HH:mm")}
            </p>
          )}
        </div>
      )}

      {/* Mobile Compact Profile Header + Section Back Navigation */}
      <div className="mb-6 lg:hidden">
        {activeSection !== "overview" ? (
          <button
            type="button"
            onClick={() => setActiveSection("overview")}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ChevronRight className="h-4 w-4 rotate-180" />
            <span>{t("common.account")}</span>
          </button>
        ) : (
          <header className="flex items-center gap-4 rounded-2xl border border-border bg-surface-1 p-4">
            <Avatar className={cn("h-14 w-14 shrink-0", isVip && "ring-2 ring-vip ring-offset-2 ring-offset-surface-1")}>
              <AvatarFallback className="bg-surface-2 text-lg font-semibold text-foreground">
                {initial}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-display text-xl font-semibold tracking-tight">
                  {appUser?.displayName || t("Utilisateur")}
                </h1>
                {isVip ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-vip px-2 py-0.5 text-[10px] font-bold text-vip-foreground">
                    <Star className="h-2.5 w-2.5 fill-current" />
                    {hasSharedVip && !hasOwnVip ? t("account.friend_vip_badge") : "VIP"}
                  </span>
                ) : (
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {t("account.free_member")}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{appUser?.email}</p>
              {(isAdmin || appUser?.email === LIVE_ADMIN_EMAIL) && (
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium">
                  {isAdmin && (
                    <a
                      href="https://admin.haitiannud.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-foreground hover:underline"
                    >
                      <Shield className="h-3 w-3" /> Admin
                    </a>
                  )}
                  <a
                    href="https://admin.haitiannud.com/live"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-live hover:underline"
                  >
                    <Radio className="h-3 w-3" /> {t("Studio Live")}
                  </a>
                </div>
              )}
            </div>
          </header>
        )}
      </div>

      {/* Desktop 2-Column Layout (Sidebar + Active Panel) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-5">
            {/* Compact Profile Identity */}
            <div className="rounded-2xl border border-border bg-surface-1 p-4">
              <div className="flex items-center gap-3">
                <Avatar className={cn("h-12 w-12 shrink-0", isVip && "ring-2 ring-vip ring-offset-2 ring-offset-surface-1")}>
                  <AvatarFallback className="bg-surface-2 text-base font-semibold text-foreground">
                    {initial}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <h1 className="truncate font-display text-base font-semibold">
                    {appUser?.displayName || t("Utilisateur")}
                  </h1>
                  <p className="truncate text-xs text-muted-foreground">{appUser?.email}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {isVip ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-vip px-2.5 py-0.5 text-[11px] font-bold text-vip-foreground">
                    <Star className="h-3 w-3 fill-current" />
                    {hasSharedVip && !hasOwnVip ? t("account.friend_vip_badge") : "VIP"}
                  </span>
                ) : (
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {t("account.free_member")}
                  </span>
                )}
                {isAdmin && (
                  <a
                    href="https://admin.haitiannud.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:bg-surface-2"
                  >
                    <Shield className="h-3 w-3" /> Admin
                  </a>
                )}
                {(isAdmin || appUser?.email === LIVE_ADMIN_EMAIL) && (
                  <a
                    href="https://admin.haitiannud.com/live"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-live/30 px-2.5 py-0.5 text-[11px] font-medium text-live hover:bg-live/10"
                  >
                    <Radio className="h-3 w-3" /> Live
                  </a>
                )}
              </div>
            </div>

            <VerticalTabs
              items={navItems}
              value={activeSection}
              onChange={setActiveSection}
              layoutId="account-desktop-sidebar"
            />

            <div className="border-t border-border pt-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                <span>{t("nav.logout")}</span>
              </button>
            </div>
          </div>
        </aside>

        <section className="min-w-0">
          {activeSection === "overview" && OverviewPanel}
          {activeSection === "favorites" && FavoritesPanel}
          {activeSection === "history" && HistoryPanel}
          {activeSection === "membership" && MembershipPanel}
          {activeSection === "settings" && SettingsPanel}
          {activeSection === "support" && SupportPanel}
        </section>
      </div>
    </div>
  );
}

function PushNotificationCard({ userId }: { userId?: string }) {
  const { t } = useTranslation();
  const [permission, setPermission] = useState<PushPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const supported = isPushSupported();

  useEffect(() => {
    if (!supported) return;
    setPermission(getPushPermission());
    getCurrentSubscription().then((sub) => setSubscribed(!!sub));
  }, [supported]);

  const handleToggle = async () => {
    setLoading(true);
    try {
      if (subscribed) {
        const ok = await unsubscribeFromPush();
        if (ok) {
          setSubscribed(false);
          setPermission(getPushPermission());
          toast.success(t("Notifications désactivées"));
        } else {
          toast.error(t("Impossible de désactiver"));
        }
      } else {
        const ok = await subscribeToPush(userId);
        if (ok) {
          setSubscribed(true);
          setPermission("granted");
          toast.success(t("Notifications activées !"));
        } else if (getPushPermission() === "denied") {
          toast.error(t("Notifications bloquées dans votre navigateur"));
        } else {
          toast.error(t("Impossible d'activer les notifications"));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  if (!supported) {
    return (
      <div className="rounded-2xl border border-border bg-surface-1 p-5">
        <p className="text-sm text-muted-foreground">{t("account.push_not_supported")}</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-surface-1 p-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {subscribed ? (
              <BellRing className="h-4 w-4 shrink-0 text-vip" />
            ) : (
              <BellOff className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <div>
              <div className="text-sm font-medium">{subscribed ? t("Activées") : t("Désactivées")}</div>
              <div className="line-clamp-1 text-xs text-muted-foreground">
                {subscribed ? t("Alertes nouveautés") : t("Activer pour recevoir les alertes")}
              </div>
            </div>
          </div>
          <Switch checked={subscribed} onCheckedChange={handleToggle} disabled={loading || permission === "denied"} />
        </div>
        {permission === "denied" && (
          <p className="rounded-lg bg-destructive/10 p-2.5 text-xs text-destructive">
            {t("Autorisez les notifications dans les réglages de votre navigateur.")}
          </p>
        )}
      </div>
    </div>
  );
}

function NewsletterCard({ accessToken }: { accessToken?: string }) {
  const { t, i18n } = useTranslation();
  const [subscribed, setSubscribed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!accessToken) {
      setLoaded(true);
      return;
    }

    fetch(`${NEWSLETTER_API_BASE}/api/newsletter/status`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.ok === true) {
          setSubscribed(data.subscribed === true);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  const handleToggle = async (nextChecked: boolean) => {
    if (!accessToken || saving) return;
    setSaving(true);
    try {
      const endpoint = nextChecked
        ? `${NEWSLETTER_API_BASE}/api/newsletter/subscribe`
        : `${NEWSLETTER_API_BASE}/api/newsletter/unsubscribe`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(
          nextChecked
            ? {
                locale: (i18n.language || "fr").split("-")[0],
                source: "account",
              }
            : {}
        ),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.ok !== true) {
        throw new Error(payload?.error || t("account.newsletter_error_toast"));
      }

      setSubscribed(nextChecked);
      toast.success(
        nextChecked
          ? t("account.newsletter_subscribed_toast")
          : t("account.newsletter_unsubscribed_toast")
      );
    } catch (err: any) {
      toast.error(err?.message || t("account.newsletter_error_toast"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-surface-1 p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Mail className={cn("h-4 w-4 shrink-0", subscribed ? "text-vip" : "text-muted-foreground")} />
          <div>
            <div className="text-sm font-medium">{t("account.newsletter_toggle_label")}</div>
            <div className="text-xs text-muted-foreground">
              {subscribed ? t("account.newsletter_subscribed_desc") : t("account.newsletter_unsubscribed_desc")}
            </div>
          </div>
        </div>
        <Switch
          checked={subscribed}
          onCheckedChange={handleToggle}
          disabled={!loaded || saving || !accessToken}
          aria-label={t("account.newsletter_toggle_label")}
        />
      </div>
    </div>
  );
}
