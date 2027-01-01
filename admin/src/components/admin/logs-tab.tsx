import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { Activity, Clock, Download, Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { downloadAdminExport, type AdminExportFormat } from "@/lib/admin-export";
import { useAdminTasks } from "@/lib/admin-tasks-context";
import { cn } from "@/lib/utils";

const API_BASE = "https://api.haitiannud.com";

type LogTab = "activity" | "emails" | "retention";

interface ActivityEntry {
  id: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

interface EmailLogEntry {
  id: string;
  user_id: string | null;
  event_type: string;
  reference_id: string;
  locale: string;
  status: string;
  provider_message_id: string | null;
  created_at: string;
}

interface RetentionLogEntry {
  id: string;
  user_id: string;
  milestone: string;
  expires_at: string;
  locale: string;
  channel: string;
  status: string;
  created_at: string;
}

const ENTITY_FILTERS = ["all", "vip_request", "payment", "site_settings", "newsletter", "user", "ticket", "export", "content"] as const;
const EMAIL_FILTERS = ["all", "receipt_validated", "receipt_rejected", "vip_downgraded", "vip_retention_reminder", "newsletter"] as const;
const RETENTION_FILTERS = ["all", "j-7", "j-3", "j-1", "h+48"] as const;

export function LogsTab({ token }: { token: string }) {
  const { t } = useTranslation();
  const { startTask, completeTask, failTask } = useAdminTasks();
  const [tab, setTab] = useState<LogTab>("activity");
  const [filter, setFilter] = useState<string>("all");
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<AdminExportFormat | null>(null);
  const [tableReady, setTableReady] = useState(true);

  const loadLogs = async (nextTab = tab, nextFilter = filter) => {
    if (!token) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ tab: nextTab, limit: "80" });
      if (nextFilter && nextFilter !== "all") params.set("filter", nextFilter);

      const response = await fetch(`${API_BASE}/api/admin/logs?${params.toString()}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok) {
        setItems(Array.isArray(data.items) ? data.items : []);
        setTableReady(data.tableReady !== false);
      }
    } catch (err) {
      console.warn("Failed to load admin logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs(tab, filter);
  }, [tab, filter, token]);

  const switchTab = (next: LogTab) => {
    setTab(next);
    setFilter("all");
  };

  const handleExport = async (fmt: AdminExportFormat) => {
    if (!token || exporting) return;
    setExporting(fmt);
    const dataset =
      tab === "activity"
        ? "activity_logs"
        : tab === "emails"
          ? "email_logs"
          : "retention_logs";
    const taskId = startTask(`${dataset} (${fmt.toUpperCase()})`);
    try {
      await downloadAdminExport(token, { dataset, format: fmt });
      completeTask(taskId, t("admin.export_success"));
      toast.success(t("admin.export_success"));
    } catch (err: any) {
      failTask(taskId, err?.message || t("admin.export_error"));
      toast.error(err?.message || t("admin.export_error"));
    } finally {
      setExporting(null);
    }
  };

  const activeFilters =
    tab === "activity" ? ENTITY_FILTERS : tab === "emails" ? EMAIL_FILTERS : RETENTION_FILTERS;

  const heading =
    tab === "activity"
      ? t("admin.logs_activity_heading")
      : tab === "emails"
        ? t("admin.logs_emails_heading")
        : t("admin.logs_retention_heading");

  const desc =
    tab === "activity"
      ? t("admin.logs_activity_desc")
      : tab === "emails"
        ? t("admin.logs_emails_desc")
        : t("admin.logs_retention_desc");

  return (
    <div className="space-y-6">
      <PageHeader
        title={heading}
        description={desc}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleExport("csv")}
              disabled={exporting !== null}
              className="rounded-full px-3.5"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              {t("admin.export_csv")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleExport("json")}
              disabled={exporting !== null}
              className="rounded-full px-3.5"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              {t("admin.export_json")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadLogs(tab, filter)}
              disabled={loading}
              className="rounded-full px-3.5"
            >
              <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", loading && "animate-spin")} />
              {t("Actualiser")}
            </Button>
          </>
        }
      />

      <UnderlineTabs
        ariaLabel={t("admin.nav_logs")}
        value={tab}
        onChange={switchTab}
        items={[
          { id: "activity", label: t("admin.logs_tab_activity"), icon: <Activity className="h-4 w-4" /> },
          { id: "emails", label: t("admin.logs_tab_emails"), icon: <Mail className="h-4 w-4" /> },
          { id: "retention", label: t("admin.logs_tab_retention"), icon: <Clock className="h-4 w-4" /> },
        ]}
      />

      <div className="flex flex-wrap gap-1.5">
        {activeFilters.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              filter === f
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface-1 text-muted-foreground hover:border-border-strong hover:text-foreground"
            )}
          >
            {f === "all" ? t("Tous") : f}
          </button>
        ))}
      </div>

      {!tableReady && tab === "activity" && (
        <div className="rounded-xl border border-vip-border bg-vip-subtle p-4 text-xs text-foreground">
          {t("admin.logs_migration_notice")}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
        {items.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-muted-foreground">
            {loading ? t("common.loading") : t("admin.logs_empty")}
          </div>
        ) : tab === "activity" ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Date")}</TableHead>
                    <TableHead>Admin</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Entité</TableHead>
                    <TableHead>Détail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(items as ActivityEntry[]).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                        {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">{row.actor_email || "—"}</TableCell>
                      <TableCell>
                        <span className="rounded-md border border-border bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-medium">
                          {row.action}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{row.entity_type}</TableCell>
                      <TableCell className="max-w-md text-sm text-foreground">{row.summary}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="divide-y divide-border md:hidden">
              {(items as ActivityEntry[]).map((row) => (
                <div key={row.id} className="space-y-1.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-surface-2 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase">
                      {row.action}
                    </span>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {format(new Date(row.created_at), "dd/MM HH:mm")}
                    </span>
                  </div>
                  <p className="text-sm text-foreground">{row.summary}</p>
                  <div className="text-xs text-muted-foreground">
                    {row.actor_email || "System"} · {row.entity_type}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : tab === "emails" ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Date")}</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Référence</TableHead>
                    <TableHead>Langue</TableHead>
                    <TableHead>{t("Statut")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(items as EmailLogEntry[]).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                        {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="text-xs font-medium">{row.event_type}</TableCell>
                      <TableCell className="font-mono text-xs">{row.reference_id}</TableCell>
                      <TableCell className="text-xs uppercase">{row.locale}</TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            row.status === "sent"
                              ? "bg-success/15 text-success"
                              : "bg-destructive/15 text-destructive"
                          )}
                        >
                          {row.status}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="divide-y divide-border md:hidden">
              {(items as EmailLogEntry[]).map((row) => (
                <div key={row.id} className="space-y-1 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{row.event_type}</span>
                    <span className="text-xs uppercase text-muted-foreground">{row.locale} · {row.status}</span>
                  </div>
                  <div className="truncate font-mono text-xs text-muted-foreground">{row.reference_id}</div>
                  <div className="text-[11px] tabular-nums text-muted-foreground">
                    {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Date")}</TableHead>
                    <TableHead>Jalon</TableHead>
                    <TableHead>Langue</TableHead>
                    <TableHead>Expiration</TableHead>
                    <TableHead>{t("Statut")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(items as RetentionLogEntry[]).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                        {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold uppercase">{row.milestone}</TableCell>
                      <TableCell className="text-xs uppercase">{row.locale}</TableCell>
                      <TableCell className="text-xs tabular-nums text-muted-foreground">
                        {row.expires_at ? format(new Date(row.expires_at), "dd/MM/yyyy") : "—"}
                      </TableCell>
                      <TableCell className="text-xs font-medium">{row.status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="divide-y divide-border md:hidden">
              {(items as RetentionLogEntry[]).map((row) => (
                <div key={row.id} className="space-y-1 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold uppercase">{row.milestone}</span>
                    <span className="text-xs text-muted-foreground">{row.locale.toUpperCase()} · {row.status}</span>
                  </div>
                  <div className="text-xs tabular-nums text-muted-foreground">
                    {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
