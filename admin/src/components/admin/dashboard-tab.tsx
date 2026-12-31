import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { format, formatDistanceToNow } from "date-fns";
import {
  Activity,
  ArrowRight,
  Clock,
  CreditCard,
  Crown,
  Film,
  Image as ImageIcon,
  Mail,
  RefreshCw,
  Ticket,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/lib/auth-context";
import { useDateLocale } from "@/lib/date-locale";
import { cn } from "@/lib/utils";
import type { AdminSection } from "@/components/layout/admin-shell";
import type { TopbarActivityItem } from "@/components/layout/tasks-popover";

const API_BASE = "https://api.haitiannud.com";

export interface OverviewKpis {
  totalUsers: number;
  activeVip: number;
  expiringSoonVip: number;
  pendingReceipts: number;
  openTickets: number;
  totalVideos: number;
  totalPhotos: number;
  newsletterSubscribed: number;
  monthlyRevenueHtg: number;
}

interface DashboardTabProps {
  token: string;
  onNavigate: (section: AdminSection, subTab?: string) => void;
  onOverviewLoaded?: (payload: {
    badges: { pendingReceipts: number; openTickets: number };
    recentActivity: TopbarActivityItem[];
  }) => void;
}

export function DashboardTab({ token, onNavigate, onOverviewLoaded }: DashboardTabProps) {
  const { t, i18n } = useTranslation();
  const { appUser } = useAuth();
  const dateLocale = useDateLocale();
  const [kpis, setKpis] = useState<OverviewKpis | null>(null);
  const [recentActivity, setRecentActivity] = useState<TopbarActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/admin/overview`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok && data?.kpis) {
        const items: TopbarActivityItem[] = Array.isArray(data.recentActivity)
          ? data.recentActivity
          : [];
        setKpis(data.kpis);
        setRecentActivity(items);
        onOverviewLoaded?.({
          badges: {
            pendingReceipts: data.kpis.pendingReceipts || 0,
            openTickets: data.kpis.openTickets || 0,
          },
          recentActivity: items,
        });
      }
    } catch (err) {
      console.warn("Failed to load admin overview:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [token]);

  const adminName = appUser?.displayName || appUser?.email?.split("@")[0] || "Admin";
  const todayFormatted = format(new Date(), "EEEE d MMMM yyyy", { locale: dateLocale });

  const attentionItems = [
    kpis && kpis.pendingReceipts > 0
      ? {
          id: "receipts",
          label: t("admin.kpi_pending_receipts"),
          count: kpis.pendingReceipts,
          cta: t("admin.action_review_receipts", { defaultValue: "Vérifier les reçus" }),
          tone: "vip" as const,
          onClick: () => onNavigate("payments", "receipts"),
        }
      : null,
    kpis && kpis.openTickets > 0
      ? {
          id: "tickets",
          label: t("admin.kpi_open_tickets"),
          count: kpis.openTickets,
          cta: t("admin.action_answer_tickets", { defaultValue: "Répondre aux tickets" }),
          tone: "destructive" as const,
          onClick: () => onNavigate("communications", "tickets"),
        }
      : null,
    kpis && kpis.expiringSoonVip > 0
      ? {
          id: "expiring",
          label: t("admin.members_filter_expiring"),
          count: kpis.expiringSoonVip,
          cta: t("admin.action_view_members", { defaultValue: "Voir les membres" }),
          tone: "neutral" as const,
          onClick: () => onNavigate("members"),
        }
      : null,
  ].filter(Boolean) as Array<{
    id: string;
    label: string;
    count: number;
    cta: string;
    tone: "vip" | "destructive" | "neutral";
    onClick: () => void;
  }>;

  const metricGroups: Array<{
    label: string;
    value: string;
    sub: string;
    icon: typeof Crown;
    isVipMetric?: boolean;
    tone?: "success" | "destructive" | "default";
    target: AdminSection;
    subTab?: string;
  }> = [
    {
      label: t("admin.kpi_active_vip"),
      value: kpis ? kpis.activeVip.toLocaleString(i18n.language) : "—",
      sub: kpis ? t("admin.kpi_expiring_7d", { count: kpis.expiringSoonVip }) : "",
      icon: Crown,
      isVipMetric: true,
      target: "members",
    },
    {
      label: t("admin.kpi_monthly_revenue"),
      value: kpis ? `${kpis.monthlyRevenueHtg.toLocaleString(i18n.language)} HTG` : "—",
      sub: t("admin.kpi_monthly_revenue_sub"),
      icon: CreditCard,
      tone: "success",
      target: "payments",
      subTab: "tranzak",
    },
    {
      label: t("admin.kpi_pending_receipts"),
      value: kpis ? kpis.pendingReceipts.toLocaleString(i18n.language) : "—",
      sub: t("admin.kpi_pending_receipts_sub"),
      icon: Clock,
      isVipMetric: Boolean(kpis && kpis.pendingReceipts > 0),
      target: "payments",
      subTab: "receipts",
    },
    {
      label: t("admin.kpi_open_tickets"),
      value: kpis ? kpis.openTickets.toLocaleString(i18n.language) : "—",
      sub: t("admin.kpi_open_tickets_sub"),
      icon: Ticket,
      tone: kpis && kpis.openTickets > 0 ? "destructive" : "default",
      target: "communications",
      subTab: "tickets",
    },
    {
      label: t("admin.kpi_total_users"),
      value: kpis ? kpis.totalUsers.toLocaleString(i18n.language) : "—",
      sub: t("admin.kpi_total_users_sub"),
      icon: Users,
      target: "members",
    },
    {
      label: t("admin.kpi_newsletter"),
      value: kpis ? kpis.newsletterSubscribed.toLocaleString(i18n.language) : "—",
      sub: t("admin.kpi_newsletter_sub"),
      icon: Mail,
      target: "communications",
      subTab: "newsletter",
    },
    {
      label: t("Vidéos"),
      value: kpis ? kpis.totalVideos.toLocaleString(i18n.language) : "—",
      sub: t("admin.kpi_catalog_sub"),
      icon: Film,
      target: "content",
      subTab: "videos",
    },
    {
      label: t("Photos"),
      value: kpis ? kpis.totalPhotos.toLocaleString(i18n.language) : "—",
      sub: t("admin.kpi_catalog_sub"),
      icon: ImageIcon,
      target: "content",
      subTab: "photos",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Greeting Header (inspired by admin.png) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">
            {t("admin.welcome_greeting", { name: adminName, defaultValue: `Bonjour, ${adminName}` })}
          </h1>
          <p className="mt-1 text-sm capitalize text-muted-foreground">{todayFormatted}</p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="w-fit rounded-full px-4"
        >
          <RefreshCw className={cn("mr-2 h-3.5 w-3.5", loading && "animate-spin")} />
          {t("Actualiser")}
        </Button>
      </div>

      {/* Signature Move: Priority Operations Queue */}
      {attentionItems.length > 0 && (
        <section aria-label={t("admin.priority_queue_label", { defaultValue: "Actions prioritaires" })}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {attentionItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={cn(
                  "group flex items-center justify-between gap-4 rounded-2xl border px-4 py-3.5 text-left transition-colors",
                  item.tone === "vip" &&
                    "border-vip-border bg-vip-subtle hover:bg-vip/20",
                  item.tone === "destructive" &&
                    "border-destructive/30 bg-destructive/10 hover:bg-destructive/15",
                  item.tone === "neutral" &&
                    "border-border bg-surface-1 hover:border-border-strong"
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "font-display text-xl font-bold tabular-nums",
                        item.tone === "vip" && "text-vip",
                        item.tone === "destructive" && "text-destructive",
                        item.tone === "neutral" && "text-foreground"
                      )}
                    >
                      {item.count.toLocaleString(i18n.language)}
                    </span>
                    <span className="truncate text-sm font-medium text-foreground">{item.label}</span>
                  </div>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground group-hover:text-foreground">
                    {item.cta}
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Structured KPI Metrics */}
      {loading && !kpis ? (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Skeleton key={idx} className="h-[116px] rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {metricGroups.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => onNavigate(card.target, card.subTab)}
                className={cn(
                  "group flex flex-col justify-between rounded-2xl border bg-surface-1 p-5 text-left transition-colors hover:border-border-strong",
                  card.isVipMetric ? "border-vip-border/70" : "border-border"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-medium text-muted-foreground">
                    {card.label}
                  </span>
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      card.isVipMetric
                        ? "text-vip"
                        : card.tone === "success"
                          ? "text-success"
                          : card.tone === "destructive"
                            ? "text-destructive"
                            : "text-muted-foreground group-hover:text-foreground"
                    )}
                    strokeWidth={1.75}
                  />
                </div>
                <div className="mt-3 font-display text-2xl font-semibold tabular-nums tracking-tight text-foreground sm:text-[26px]">
                  {card.value}
                </div>
                {card.sub && (
                  <p className="mt-1 truncate text-xs text-muted-foreground">{card.sub}</p>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Recent Activity Table (inspired by image_2.png) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
              {t("admin.recent_activity_title")}
            </h2>
            <p className="text-xs text-muted-foreground">{t("admin.recent_activity_desc")}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigate("logs")}
            className="rounded-full px-3.5 text-xs"
          >
            {t("admin.view_all_logs")}
            <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
          {recentActivity.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
              <Activity className="mb-2.5 h-8 w-8 text-muted-foreground/40" strokeWidth={1.5} />
              <p className="text-sm text-muted-foreground">{t("admin.logs_empty")}</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("admin.col_action", { defaultValue: "Action" })}</TableHead>
                  <TableHead>{t("admin.col_detail", { defaultValue: "Détail" })}</TableHead>
                  <TableHead className="hidden sm:table-cell">Admin</TableHead>
                  <TableHead className="text-right">{t("Date")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentActivity.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-nowrap">
                      <span className="inline-flex rounded-md border border-border bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">
                        {item.action}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-md text-sm text-foreground">{item.summary}</TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                      {item.actor_email || "System"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground">
                      {formatDistanceToNow(new Date(item.created_at), {
                        addSuffix: true,
                        locale: dateLocale,
                      })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </section>
    </div>
  );
}
