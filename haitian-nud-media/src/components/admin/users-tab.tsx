import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Download,
  ArrowDownCircle,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { format } from "date-fns";
import type { AdminUser } from "@/lib/supabase-db";
import { useAuth } from "@/lib/auth-context";
import { downloadAdminExport, type AdminExportFormat } from "./admin-export";

const API_BASE = "https://api.haitiannud.com";
const PAGE_SIZE = 50;

type MemberFilter = "all" | "vip" | "vip_shared" | "vip_expired" | "expiring" | "free" | "blocked";

interface InvitedFriendSummary {
  seatId: string;
  friendUserId: string | null;
  friendEmail: string;
  friendName: string | null;
  status: "pending" | "active";
  createdAt: string;
  acceptedAt: string | null;
}

interface ExtendedAdminUser extends AdminUser {
  effectivePlan?: "vip" | "free";
  isSharedVip?: boolean;
  sharedVipSeatId?: string | null;
  sharedVipOwnerId?: string | null;
  sharedVipOwnerEmail?: string | null;
  sharedVipExpiresAt?: string | null;
  sharedVipAcceptedAt?: string | null;
  invitedFriend?: InvitedFriendSummary | null;
  blockedReason?: string | null;
  blockedAt?: string | null;
  vipDowngradedReason?: string | null;
  vipDowngradedAt?: string | null;
}

interface MemberCounts {
  all: number;
  vip: number;
  vip_shared: number;
  vip_expired: number;
  expiring: number;
  free: number;
  blocked: number;
}

interface PaginationState {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function getVipState(u: ExtendedAdminUser): "vip_active" | "vip_shared" | "vip_expired" | "free" {
  if (u.isSharedVip) return "vip_shared";
  if (u.plan !== "vip") return "free";
  if (!u.subscriptionEndsAt) return "vip_active";
  return new Date(u.subscriptionEndsAt).getTime() > Date.now() ? "vip_active" : "vip_expired";
}

export function UsersTab({ token = "" }: { token?: string }) {
  const { t } = useTranslation();
  const { appUser, session } = useAuth();
  const effectiveToken = token || session?.access_token || "";

  const [users, setUsers] = useState<ExtendedAdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<AdminExportFormat | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState<MemberFilter>("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationState>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [counts, setCounts] = useState<MemberCounts>({
    all: 0,
    vip: 0,
    vip_shared: 0,
    vip_expired: 0,
    expiring: 0,
    free: 0,
    blocked: 0,
  });

  // Moderation & VIP management modals
  const [blockTarget, setBlockTarget] = useState<ExtendedAdminUser | null>(null);
  const [blockReason, setBlockReason] = useState("");
  const [blockPending, setBlockPending] = useState<string | null>(null);

  const [downgradeTarget, setDowngradeTarget] = useState<ExtendedAdminUser | null>(null);
  const [downgradeReason, setDowngradeReason] = useState("");
  const [downgradePending, setDowngradePending] = useState(false);

  const [grantTarget, setGrantTarget] = useState<ExtendedAdminUser | null>(null);
  const [grantDays, setGrantDays] = useState<number>(30);
  const [grantReason, setGrantReason] = useState("");
  const [grantPending, setGrantPending] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadUsers = useCallback(async () => {
    if (!effectiveToken) return;
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const params = new URLSearchParams({
        filter,
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (debouncedSearch) {
        params.set("search", debouncedSearch);
      }

      const response = await fetch(`${API_BASE}/api/admin/users?${params.toString()}`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${effectiveToken}`,
        },
        signal: controller.signal,
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("Erreur au chargement"));
      }

      setUsers(Array.isArray(data.users) ? data.users : []);
      if (data.pagination) {
        setPagination({
          page: Number(data.pagination.page) || 1,
          limit: Number(data.pagination.limit) || PAGE_SIZE,
          total: Number(data.pagination.total) || 0,
          totalPages: Math.max(1, Number(data.pagination.totalPages) || 1),
        });
      }
      if (data.counts) {
        setCounts({
          all: Number(data.counts.all) || 0,
          vip: Number(data.counts.vip) || 0,
          vip_shared: Number(data.counts.vip_shared) || 0,
          vip_expired: Number(data.counts.vip_expired) || 0,
          expiring: Number(data.counts.expiring) || 0,
          free: Number(data.counts.free) || 0,
          blocked: Number(data.counts.blocked) || 0,
        });
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      toast.error(err?.message || t("Erreur au chargement"));
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [effectiveToken, filter, debouncedSearch, page, t]);

  useEffect(() => {
    loadUsers();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadUsers]);

  const handleFilterChange = (nextFilter: MemberFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  const handleExport = async (fmt: AdminExportFormat) => {
    if (!effectiveToken || exporting) return;
    setExporting(fmt);
    try {
      await downloadAdminExport(effectiveToken, {
        dataset: "users",
        format: fmt,
        filter,
        search: debouncedSearch,
      });
      toast.success(t("admin.export_success"));
    } catch (err: any) {
      toast.error(err?.message || t("admin.export_error"));
    } finally {
      setExporting(null);
    }
  };

  const submitBlockChange = async (target: ExtendedAdminUser, nextBlocked: boolean, reason?: string) => {
    if (!appUser || !effectiveToken) return;
    if (appUser.id === target.id) {
      toast.error(t("admin.members_cannot_block_self"));
      return;
    }

    setBlockPending(target.id);
    try {
      const response = await fetch(`${API_BASE}/api/admin/users/${encodeURIComponent(target.id)}/block`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${effectiveToken}`,
        },
        body: JSON.stringify({
          blocked: nextBlocked,
          ...(nextBlocked ? { reason: (reason || "").trim() } : {}),
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("Erreur"));
      }

      toast.success(nextBlocked ? t("Utilisateur bloqué") : t("Utilisateur débloqué"));
      setBlockTarget(null);
      setBlockReason("");
      await loadUsers();
    } catch (e: any) {
      toast.error(e?.message || t("Erreur"));
    } finally {
      setBlockPending(null);
    }
  };

  const handleBlockButtonClick = (target: ExtendedAdminUser) => {
    if (target.blocked) {
      void submitBlockChange(target, false);
    } else {
      setBlockTarget(target);
      setBlockReason("");
    }
  };

  const handleConfirmBlock = async () => {
    if (!blockTarget) return;
    if (blockReason.trim().length < 3) {
      toast.error(t("admin.members_reason_required"));
      return;
    }
    await submitBlockChange(blockTarget, true, blockReason);
  };

  const handleConfirmDowngrade = async () => {
    if (!downgradeTarget || !effectiveToken) return;
    if (downgradeReason.trim().length < 3) {
      toast.error(t("admin.members_reason_required"));
      return;
    }

    setDowngradePending(true);
    try {
      const response = await fetch(
        `${API_BASE}/api/admin/users/${encodeURIComponent(downgradeTarget.id)}/downgrade-vip`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${effectiveToken}`,
          },
          body: JSON.stringify({ reason: downgradeReason.trim() }),
        }
      );

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("Erreur"));
      }

      toast.success(t("admin.members_downgrade_ok", { email: downgradeTarget.email }));
      setDowngradeTarget(null);
      setDowngradeReason("");
      await loadUsers();
    } catch (e: any) {
      toast.error(e?.message || t("Erreur"));
    } finally {
      setDowngradePending(false);
    }
  };

  const handleConfirmGrantVip = async () => {
    if (!grantTarget || !effectiveToken) return;
    setGrantPending(true);
    try {
      const response = await fetch(
        `${API_BASE}/api/admin/users/${encodeURIComponent(grantTarget.id)}/grant-vip`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${effectiveToken}`,
          },
          body: JSON.stringify({
            durationDays: grantDays,
            reason: grantReason.trim() || undefined,
          }),
        }
      );
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("Erreur"));
      }
      toast.success(t("admin.members_grant_vip_ok", { email: grantTarget.email, days: grantDays }));
      setGrantTarget(null);
      setGrantReason("");
      await loadUsers();
    } catch (e: any) {
      toast.error(e?.message || t("Erreur"));
    } finally {
      setGrantPending(false);
    }
  };

  const filterChips: Array<{ id: MemberFilter; label: string; count: number }> = [
    { id: "all", label: t("Tous"), count: counts.all },
    { id: "vip", label: t("admin.members_filter_vip"), count: counts.vip },
    { id: "vip_shared", label: t("admin.members_filter_vip_shared"), count: counts.vip_shared },
    { id: "vip_expired", label: t("admin.members_filter_vip_expired"), count: counts.vip_expired },
    { id: "expiring", label: t("admin.members_filter_expiring"), count: counts.expiring },
    { id: "free", label: t("admin.members_filter_free"), count: counts.free },
    { id: "blocked", label: t("admin.members_filter_blocked"), count: counts.blocked },
  ];

  const renderPlanBadge = (u: ExtendedAdminUser, compact = false) => {
    const state = getVipState(u);
    const sizeClass = compact ? "px-2.5 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs";
    if (state === "vip_active") {
      return (
        <span className={`inline-flex rounded-full font-semibold bg-amber-400 text-black ${sizeClass}`}>
          VIP
        </span>
      );
    }
    if (state === "vip_shared") {
      return (
        <span
          className={`inline-flex rounded-full border border-emerald-500/40 bg-emerald-500/15 font-semibold text-emerald-500 ${sizeClass}`}
        >
          {t("admin.members_plan_vip_shared")}
        </span>
      );
    }
    if (state === "vip_expired") {
      return (
        <span
          className={`inline-flex rounded-full border border-amber-500/40 bg-amber-500/10 font-semibold text-amber-400 ${sizeClass}`}
        >
          {t("admin.members_plan_vip_expired")}
        </span>
      );
    }
    return (
      <span className={`inline-flex rounded-full font-semibold bg-muted text-muted-foreground ${sizeClass}`}>
        FREE
      </span>
    );
  };

  const rangeStart = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const rangeEnd = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <>
      <Card className="bg-card">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">{t("admin.nav_members")}</CardTitle>
            <CardDescription>
              {pagination.total.toLocaleString()} / {counts.all.toLocaleString()}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport("csv")}
              disabled={exporting !== null}
              className="rounded-full"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              {t("admin.export_csv")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport("json")}
              disabled={exporting !== null}
              className="rounded-full"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              {t("admin.export_json")}
            </Button>
            <Button variant="outline" size="sm" onClick={loadUsers} disabled={loading} className="w-fit rounded-full">
              <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {t("Actualiser")}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t("admin.members_search_placeholder")}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleFilterChange(chip.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  filter === chip.id
                    ? "border-amber-400 bg-amber-400/15 text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{chip.label}</span>
                <span className="rounded-full bg-muted px-1.5 py-0.2 text-[11px] tabular-nums text-muted-foreground">
                  {chip.count.toLocaleString()}
                </span>
              </button>
            ))}
          </div>

          {!loading && users.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              {t("admin.members_empty")}
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("account.email")}</TableHead>
                      <TableHead>{t("account.plan")}</TableHead>
                      <TableHead>{t("account.expires_at")}</TableHead>
                      <TableHead>{t("Date")}</TableHead>
                      <TableHead>{t("Statut")}</TableHead>
                      <TableHead className="text-right"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => {
                      const canDowngrade = u.plan === "vip" || u.isSharedVip === true;
                      return (
                        <TableRow key={u.id} className={u.blocked ? "opacity-75" : ""}>
                          <TableCell>
                            <div className="font-medium">{u.email}</div>
                            {u.displayName && (
                              <div className="text-xs text-muted-foreground">{u.displayName}</div>
                            )}
                            {u.isSharedVip && u.sharedVipOwnerEmail && (
                              <div className="mt-0.5 text-xs text-emerald-500">
                                {t("admin.members_invited_by", { email: u.sharedVipOwnerEmail })}
                              </div>
                            )}
                            {u.invitedFriend && (
                              <div className="mt-0.5 text-xs text-muted-foreground">
                                {t("admin.members_has_invited_friend", {
                                  email: u.invitedFriend.friendEmail,
                                  status:
                                    u.invitedFriend.status === "active"
                                      ? t("account.friend_status_accepted")
                                      : t("account.friend_status_not_accepted"),
                                })}
                              </div>
                            )}
                            {u.blocked && u.blockedReason && (
                              <div className="mt-0.5 text-xs text-destructive">
                                {t("admin.members_block_reason_prefix")} {u.blockedReason}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>{renderPlanBadge(u)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {u.subscriptionEndsAt ? format(new Date(u.subscriptionEndsAt), "dd/MM/yyyy") : "-"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {u.createdAt ? format(new Date(u.createdAt), "dd/MM/yyyy") : "-"}
                          </TableCell>
                          <TableCell className="text-xs">
                            {u.blocked ? (
                              <span className="font-semibold text-destructive">{t("Bloqué")}</span>
                            ) : (
                              t("Actif")
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1">
                              {!u.blocked && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setGrantTarget(u);
                                    setGrantDays(30);
                                    setGrantReason("");
                                  }}
                                  className="text-emerald-500 hover:text-emerald-400"
                                >
                                  <Star className="mr-1 h-3.5 w-3.5" />
                                  {t("admin.members_grant_vip_btn")}
                                </Button>
                              )}
                              {canDowngrade && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setDowngradeTarget(u);
                                    setDowngradeReason("");
                                  }}
                                  className="text-amber-500 hover:text-amber-400"
                                >
                                  <ArrowDownCircle className="mr-1 h-3.5 w-3.5" />
                                  {u.isSharedVip
                                    ? t("admin.members_revoke_shared_vip_btn")
                                    : t("admin.members_downgrade_btn")}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleBlockButtonClick(u)}
                                disabled={blockPending === u.id || appUser?.id === u.id}
                                className={u.blocked ? "text-emerald-500" : "text-destructive"}
                              >
                                {u.blocked ? t("Débloquer") : t("Bloquer")}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-3 md:hidden">
                {users.map((u) => {
                  const canDowngrade = u.plan === "vip" || u.isSharedVip === true;
                  return (
                    <div
                      key={u.id}
                      className={`rounded-xl border border-border p-4 space-y-2 ${u.blocked ? "opacity-80" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{u.email}</div>
                          {u.displayName && (
                            <div className="text-xs text-muted-foreground">{u.displayName}</div>
                          )}
                          {u.isSharedVip && u.sharedVipOwnerEmail && (
                            <div className="mt-0.5 text-xs text-emerald-500">
                              {t("admin.members_invited_by", { email: u.sharedVipOwnerEmail })}
                            </div>
                          )}
                          {u.invitedFriend && (
                            <div className="mt-0.5 text-xs text-muted-foreground">
                              {t("admin.members_has_invited_friend", {
                                email: u.invitedFriend.friendEmail,
                                status:
                                  u.invitedFriend.status === "active"
                                    ? t("account.friend_status_accepted")
                                    : t("account.friend_status_not_accepted"),
                              })}
                            </div>
                          )}
                        </div>
                        <div className="shrink-0">{renderPlanBadge(u, true)}</div>
                      </div>
                      {u.blocked && u.blockedReason && (
                        <div className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
                          {t("admin.members_block_reason_prefix")} {u.blockedReason}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                          {u.subscriptionEndsAt
                            ? `${t("account.expires_at")} ${format(new Date(u.subscriptionEndsAt), "dd/MM/yyyy")}`
                            : u.createdAt
                              ? format(new Date(u.createdAt), "dd/MM/yyyy")
                              : "-"}
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          {!u.blocked && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setGrantTarget(u);
                                setGrantDays(30);
                                setGrantReason("");
                              }}
                              className="h-8 px-2 text-xs text-emerald-500"
                            >
                              {t("admin.members_grant_vip_btn")}
                            </Button>
                          )}
                          {canDowngrade && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setDowngradeTarget(u);
                                setDowngradeReason("");
                              }}
                              className="h-8 px-2 text-xs text-amber-500"
                            >
                              {u.isSharedVip
                                ? t("admin.members_revoke_shared_vip_btn")
                                : t("admin.members_downgrade_btn")}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleBlockButtonClick(u)}
                            disabled={blockPending === u.id || appUser?.id === u.id}
                            className={`h-8 px-2 text-xs ${u.blocked ? "text-emerald-500" : "text-destructive"}`}
                          >
                            {u.blocked ? t("Débloquer") : t("Bloquer")}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Pagination bar */}
          <div className="flex flex-col gap-2 border-t border-border pt-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div>
              {rangeStart.toLocaleString()}–{rangeEnd.toLocaleString()} / {pagination.total.toLocaleString()}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={loading || pagination.page <= 1}
                className="h-8 rounded-full px-3 text-xs"
              >
                <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                {t("admin.pagination_prev")}
              </Button>
              <span className="tabular-nums">
                {t("admin.pagination_page", {
                  page: pagination.page,
                  totalPages: pagination.totalPages,
                })}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={loading || pagination.page >= pagination.totalPages}
                className="h-8 rounded-full px-3 text-xs"
              >
                {t("admin.pagination_next")}
                <ChevronRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Block user modal (reason mandatory) */}
      <Dialog open={!!blockTarget} onOpenChange={(open) => !open && setBlockTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("admin.members_block_modal_title")}</DialogTitle>
            <DialogDescription>
              {t("admin.members_block_modal_desc", { email: blockTarget?.email || "" })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="block-reason-input">{t("admin.members_reason_label")}</Label>
            <Textarea
              id="block-reason-input"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder={t("admin.members_block_reason_placeholder")}
              rows={3}
              maxLength={500}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlockTarget(null)} disabled={blockPending !== null}>
              {t("Annuler")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmBlock}
              disabled={blockPending !== null || blockReason.trim().length < 3}
            >
              {t("Bloquer")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Downgrade VIP modal (reason mandatory + email/push notification) */}
      <Dialog open={!!downgradeTarget} onOpenChange={(open) => !open && setDowngradeTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("admin.members_downgrade_modal_title")}</DialogTitle>
            <DialogDescription>
              {t("admin.members_downgrade_modal_desc", { email: downgradeTarget?.email || "" })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="downgrade-reason-input">{t("admin.members_reason_label")}</Label>
            <Textarea
              id="downgrade-reason-input"
              value={downgradeReason}
              onChange={(e) => setDowngradeReason(e.target.value)}
              placeholder={t("admin.members_downgrade_reason_placeholder")}
              rows={3}
              maxLength={500}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDowngradeTarget(null)} disabled={downgradePending}>
              {t("Annuler")}
            </Button>
            <Button
              onClick={handleConfirmDowngrade}
              disabled={downgradePending || downgradeReason.trim().length < 3}
              className="bg-amber-400 text-black hover:bg-amber-300"
            >
              {t("admin.members_downgrade_confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Grant / Extend personal VIP modal */}
      <Dialog open={!!grantTarget} onOpenChange={(open) => !open && setGrantTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("admin.members_grant_vip_modal_title")}</DialogTitle>
            <DialogDescription>
              {t("admin.members_grant_vip_modal_desc", { email: grantTarget?.email || "" })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>{t("admin.members_grant_vip_duration_label")}</Label>
              <div className="flex flex-wrap gap-2">
                {[7, 30, 90, 365].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setGrantDays(days)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      grantDays === days
                        ? "border-amber-400 bg-amber-400 text-black"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {days} {t("jours")}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="grant-reason-input">{t("admin.members_grant_vip_note_label")}</Label>
              <Input
                id="grant-reason-input"
                value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)}
                placeholder={t("admin.members_grant_vip_note_placeholder")}
                maxLength={400}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGrantTarget(null)} disabled={grantPending}>
              {t("Annuler")}
            </Button>
            <Button
              onClick={handleConfirmGrantVip}
              disabled={grantPending}
              className="bg-amber-400 text-black hover:bg-amber-300"
            >
              {t("admin.members_grant_vip_confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}