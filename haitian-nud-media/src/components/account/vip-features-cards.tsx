import { useEffect, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Check,
  Copy,
  Gift,
  Laptop,
  Lock,
  RefreshCw,
  Share2,
  Smartphone,
  Tablet,
  Trash2,
  Tv,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useAuth,
  getPendingFriendInvite,
  clearPendingFriendInvite,
} from "@/lib/auth-context";
import { getOrCreateDeviceId } from "@/lib/device-session";

const API_BASE = "https://api.haitiannud.com";

export function PendingFriendInviteBanner({
  accessToken,
  onAccepted,
  className,
}: {
  accessToken?: string;
  onAccepted?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const { refreshUser } = useAuth();
  const [token, setToken] = useState<string | null>(() => getPendingFriendInvite());
  const [accepting, setAccepting] = useState(false);

  if (!token) return null;

  const cleanupToken = () => {
    clearPendingFriendInvite();
    setToken(null);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("friend_invite")) {
        url.searchParams.delete("friend_invite");
        window.history.replaceState({}, "", `${url.pathname}${url.search}`);
      }
    } catch {
      // ignore
    }
  };

  const handleAccept = async () => {
    if (!accessToken || !token) return;
    setAccepting(true);
    try {
      const res = await fetch(`${API_BASE}/api/vip/friend-profile/accept`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || t("Erreur"));
      }
      toast.success(t("account.friend_invite_accepted"));
      cleanupToken();
      await refreshUser();
      onAccepted?.();
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className={`rounded-2xl border border-amber-400/50 bg-amber-400/10 p-4 sm:p-5 ${className || ""}`.trim()}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">
            {t("account.friend_pending_invite_title")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("account.friend_pending_invite_desc")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            disabled={accepting || !accessToken}
            onClick={handleAccept}
            className="rounded-full bg-amber-400 text-black hover:bg-amber-300"
          >
            {t("account.friend_accept_btn")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={accepting}
            onClick={cleanupToken}
            className="rounded-full text-xs text-muted-foreground"
          >
            {t("Fermer")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 1. VIP FRIEND PROFILE CARD
 * ========================================================================== */

interface OwnedFriendSeat {
  id: string;
  friend_email: string;
  friend_name: string | null;
  status: "pending" | "active";
  created_at: string;
  accepted_at: string | null;
  shared_expires_at?: string | null;
}

export function FriendProfileCard({
  accessToken,
  onSeatChange,
}: {
  accessToken?: string;
  onSeatChange?: (seat: OwnedFriendSeat | null) => void;
}) {
  const { t } = useTranslation();
  const { appUser, hasOwnVip, hasSharedVip, sharedVipOwnerEmail, sharedVipExpiresAt } = useAuth();

  const [ownedSeat, setOwnedSeat] = useState<OwnedFriendSeat | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [friendEmail, setFriendEmail] = useState("");
  const [friendName, setFriendName] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadSeat = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/vip/friend-profile`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        const seat: OwnedFriendSeat | null = data.ownedSeat ?? null;
        setOwnedSeat(seat);
        setInviteUrl(data.inviteUrl ?? null);
        onSeatChange?.(seat);
      }
    } finally {
      setLoading(false);
      setLoadedOnce(true);
    }
  }, [accessToken, onSeatChange]);

  useEffect(() => {
    void loadSeat();
  }, [loadSeat]);

  const handleCreateSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !friendEmail.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/vip/friend-profile`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          friendEmail: friendEmail.trim(),
          friendName: friendName.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || t("Erreur"));
      }
      toast.success(t("account.friend_invite_sent"));
      setFriendEmail("");
      setFriendName("");
      await loadSeat();
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async () => {
    if (!accessToken) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/vip/friend-profile`, {
        method: "DELETE",
        headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error(t("Erreur"));
      toast.success(t("account.friend_revoked"));
      setOwnedSeat(null);
      setInviteUrl(null);
      onSeatChange?.(null);
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setSubmitting(false);
    }
  };

  const copyInviteLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success(t("Lien copié"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("Impossible de copier"));
    }
  };

  const ownerExpiryRaw = ownedSeat?.shared_expires_at ?? appUser?.subscriptionEndsAt ?? null;
  const ownerExpiryLabel = ownerExpiryRaw ? format(new Date(ownerExpiryRaw), "dd/MM/yyyy") : null;
  const sharedExpiryLabel = sharedVipExpiresAt ? format(new Date(sharedVipExpiresAt), "dd/MM/yyyy") : null;

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
      {hasSharedVip && !hasOwnVip ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
            <div className="font-semibold text-foreground">{t("account.friend_shared_active_title")}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("account.friend_shared_active_desc", { owner: sharedVipOwnerEmail || "VIP" })}
            </p>
            {sharedExpiryLabel && (
              <p className="mt-1.5 text-xs font-medium text-foreground">
                {t("account.friend_shared_expires_same", { date: sharedExpiryLabel })}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-muted/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <p className="text-xs text-muted-foreground">
                {t("account.friend_shared_cannot_invite")}
              </p>
            </div>
            <Link href="/plans" className="shrink-0">
              <Button size="sm" variant="outline" className="rounded-full text-xs">
                {t("nav.become_vip")}
              </Button>
            </Link>
          </div>
        </div>
      ) : !hasOwnVip ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <div>
              <p className="text-sm font-medium">{t("account.friend_vip_only_title")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("account.friend_vip_only_desc")}
              </p>
            </div>
          </div>
          <Link href="/plans">
            <Button size="sm" className="rounded-full bg-amber-400 text-black hover:bg-amber-300">
              {t("nav.become_vip")}
            </Button>
          </Link>
        </div>
      ) : !loadedOnce && loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          <span>{t("common.loading")}</span>
        </div>
      ) : ownedSeat ? (
        <div className="space-y-3">
          <div
            className={`rounded-xl border p-4 ${
              ownedSeat.status === "active"
                ? "border-emerald-500/35 bg-emerald-500/10"
                : "border-amber-400/40 bg-amber-400/10"
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {ownedSeat.friend_name || ownedSeat.friend_email}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      ownedSeat.status === "active"
                        ? "bg-emerald-500/20 text-emerald-500"
                        : "bg-amber-400/25 text-amber-500"
                    }`}
                  >
                    {ownedSeat.status === "active"
                      ? t("account.friend_status_accepted")
                      : t("account.friend_status_not_accepted")}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{ownedSeat.friend_email}</p>
                <p className="pt-1 text-xs text-foreground">
                  {ownedSeat.status === "active"
                    ? ownerExpiryLabel
                      ? t("account.friend_accepted_detail_with_date", { date: ownerExpiryLabel })
                      : t("account.friend_accepted_detail")
                    : t("account.friend_pending_detail")}
                </p>
                {ownedSeat.status === "active" && ownedSeat.accepted_at && (
                  <p className="text-[11px] text-muted-foreground">
                    {t("account.friend_accepted_on", {
                      date: format(new Date(ownedSeat.accepted_at), "dd/MM/yyyy HH:mm"),
                    })}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {ownedSeat.status === "pending" && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={loading || submitting}
                    onClick={() => void loadSeat()}
                    className="rounded-full text-xs"
                  >
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                    {t("Actualiser")}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={handleRevoke}
                  className="w-fit rounded-full text-destructive hover:text-destructive"
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  {ownedSeat.status === "active"
                    ? t("account.friend_revoke_btn")
                    : t("account.friend_cancel_invite_btn")}
                </Button>
              </div>
            </div>
          </div>

          {inviteUrl && ownedSeat.status === "pending" && (
            <div className="flex gap-2">
              <Input value={inviteUrl} readOnly className="h-9 bg-background font-mono text-xs" />
              <Button variant="outline" size="sm" onClick={copyInviteLink} className="h-9 rounded-full px-3">
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleCreateSeat} className="space-y-3">
          <p className="text-xs text-muted-foreground">{t("account.friend_create_desc")}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="friend-name" className="text-xs">{t("account.friend_name_label")}</Label>
              <Input
                id="friend-name"
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder={t("account.friend_name_placeholder")}
                className="h-9 bg-background"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="friend-email" className="text-xs">{t("account.friend_email_label")}</Label>
              <Input
                id="friend-email"
                type="email"
                required
                value={friendEmail}
                onChange={(e) => setFriendEmail(e.target.value)}
                placeholder="ami@email.com"
                className="h-9 bg-background"
              />
            </div>
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={submitting || loading || !friendEmail.trim()}
            className="rounded-full bg-amber-400 text-black hover:bg-amber-300"
          >
            <UserPlus className="mr-1.5 h-3.5 w-3.5" />
            {t("account.friend_invite_btn")}
          </Button>
        </form>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. ACTIVE DEVICES CARD (Free: 1, VIP: 5)
 * ========================================================================== */

interface UserDeviceRow {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceType: string;
  lastSeenAt: string;
}

export function ActiveDevicesCard({ accessToken }: { accessToken?: string }) {
  const { t } = useTranslation();
  const [devices, setDevices] = useState<UserDeviceRow[]>([]);
  const [limit, setLimit] = useState(1);
  const [loading, setLoading] = useState(false);
  const currentDeviceId = getOrCreateDeviceId();

  const loadDevices = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/devices`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setDevices(Array.isArray(data.devices) ? data.devices : []);
        setLimit(Number(data.limit) || 1);
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadDevices();
  }, [loadDevices]);

  const disconnectDevice = async (deviceId: string) => {
    if (!accessToken) return;
    try {
      const res = await fetch(`${API_BASE}/api/devices/${encodeURIComponent(deviceId)}`, {
        method: "DELETE",
        headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error(t("Erreur"));
      toast.success(t("devices.disconnected_ok"));
      await loadDevices();
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    }
  };

  const renderDeviceIcon = (type: string) => {
    switch (type) {
      case "mobile":
        return <Smartphone className="h-4 w-4 text-muted-foreground" />;
      case "tablet":
        return <Tablet className="h-4 w-4 text-muted-foreground" />;
      case "tv":
        return <Tv className="h-4 w-4 text-muted-foreground" />;
      default:
        return <Laptop className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">
            {t("devices.count_label", { count: devices.length, limit })}
          </p>
          <p className="text-xs text-muted-foreground">{t("devices.section_desc")}</p>
        </div>
        <Button variant="outline" size="sm" onClick={loadDevices} disabled={loading} className="rounded-full">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {devices.length > 0 && (
        <div className="divide-y divide-border rounded-xl border border-border">
          {devices.map((d) => {
            const isCurrent = d.deviceId === currentDeviceId;
            return (
              <div key={d.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="flex min-w-0 items-center gap-3">
                  {renderDeviceIcon(d.deviceType)}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{d.deviceName}</span>
                      {isCurrent && (
                        <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-500">
                          {t("devices.this_device")}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {format(new Date(d.lastSeenAt), "dd/MM/yyyy HH:mm")}
                    </div>
                  </div>
                </div>
                {!isCurrent && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => disconnectDevice(d.deviceId)}
                    className="h-8 text-xs text-destructive"
                  >
                    {t("devices.disconnect_btn")}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. REFERRAL STATS & SHARE CARD
 * ========================================================================== */

export function ReferralStatsCard({
  accessToken,
  referralLink,
}: {
  accessToken?: string;
  referralLink: string;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [stats, setStats] = useState({
    totalInvited: 0,
    totalRewarded: 0,
    totalBonusDays: 0,
    rewardDaysPerInvite: 3,
  });

  useEffect(() => {
    if (!accessToken) return;
    fetch(`${API_BASE}/api/referrals/me`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok) {
          setStats({
            totalInvited: Number(data.totalInvited) || 0,
            totalRewarded: Number(data.totalRewarded) || 0,
            totalBonusDays: Number(data.totalBonusDays) || 0,
            rewardDaysPerInvite: Number(data.rewardDaysPerInvite) || 3,
          });
        }
      })
      .catch(() => undefined);
  }, [accessToken]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      toast.success(t("Lien copié"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("Impossible de copier"));
    }
  };

  const shareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "HAITIAN NUD",
          text: t("account.referral_share_text"),
          url: referralLink,
        });
      } catch {
        // cancelled
      }
    } else {
      await copyLink();
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <Gift className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
        <p className="text-sm text-muted-foreground">
          {t("account.referral_reward_desc", { days: stats.rewardDaysPerInvite })}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-border bg-muted/20 p-3 text-center">
          <div className="font-serif text-xl font-semibold tabular-nums">{stats.totalInvited}</div>
          <div className="text-[11px] text-muted-foreground">{t("account.referral_invited")}</div>
        </div>
        <div className="rounded-xl border border-border bg-muted/20 p-3 text-center">
          <div className="font-serif text-xl font-semibold tabular-nums">{stats.totalRewarded}</div>
          <div className="text-[11px] text-muted-foreground">{t("account.referral_rewarded")}</div>
        </div>
        <div className="rounded-xl border border-border bg-muted/20 p-3 text-center">
          <div className="font-serif text-xl font-semibold tabular-nums text-amber-500">
            +{stats.totalBonusDays}j
          </div>
          <div className="text-[11px] text-muted-foreground">{t("account.referral_bonus_days")}</div>
        </div>
      </div>

      <div className="flex gap-2">
        <Input value={referralLink} readOnly className="h-10 bg-background font-mono text-xs" />
        <Button
          variant="outline"
          onClick={copyLink}
          aria-label={t("Lien copié")}
          className="h-10 w-10 shrink-0 rounded-full p-0"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
        </Button>
      </div>
      <Button onClick={shareLink} variant="secondary" className="h-10 w-full rounded-full">
        <Share2 className="mr-2 h-4 w-4" /> {t("Partager le lien")}
      </Button>
    </div>
  );
}
