import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { CreditCard, Download, Receipt, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { downloadAdminExport, type AdminExportFormat } from "@/lib/admin-export";
import { useAdminTasks } from "@/lib/admin-tasks-context";
import { cn } from "@/lib/utils";
import { VipRequestsTab } from "./vip-requests-tab";

const API_BASE = "https://api.haitiannud.com";

interface PaymentTx {
  id: string;
  user_email: string | null;
  plan_id: string;
  plan_name: string;
  duration_days: number;
  amount: number;
  currency: string;
  provider: string;
  payment_method: string | null;
  reference: string;
  status: string;
  created_at: string;
  paid_at: string | null;
}

const STATUS_FILTERS = ["all", "completed", "pending", "processing", "failed", "expired", "cancelled"] as const;

function statusBadgeClass(status: string): string {
  switch (status) {
    case "completed":
      return "bg-success/15 text-success";
    case "pending":
    case "processing":
      return "bg-vip-subtle text-vip";
    case "failed":
    case "cancelled":
    case "expired":
      return "bg-destructive/15 text-destructive";
    default:
      return "bg-surface-2 text-muted-foreground";
  }
}

export function PaymentsHubTab({
  token,
  initialSubTab = "receipts",
  pendingReceiptsCount = 0,
}: {
  token: string;
  initialSubTab?: string;
  pendingReceiptsCount?: number;
}) {
  const { t, i18n } = useTranslation();
  const { startTask, completeTask, failTask } = useAdminTasks();
  const [view, setView] = useState<"receipts" | "tranzak">(
    initialSubTab === "tranzak" ? "tranzak" : "receipts"
  );
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [transactions, setTransactions] = useState<PaymentTx[]>([]);
  const [summary, setSummary] = useState({ totalCount: 0, completedCount: 0, completedAmountHtg: 0 });
  const [loading, setLoading] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [exporting, setExporting] = useState<AdminExportFormat | null>(null);

  useEffect(() => {
    if (initialSubTab === "receipts" || initialSubTab === "tranzak") {
      setView(initialSubTab);
    }
  }, [initialSubTab]);

  const loadTransactions = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());

      const response = await fetch(`${API_BASE}/api/admin/payments?${params.toString()}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok) {
        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        if (data.summary) setSummary(data.summary);
      }
    } catch (err) {
      console.warn("Failed to load Tranzak transactions:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleReconcileTranzak = async () => {
    if (!token || reconciling) return;
    setReconciling(true);
    const taskId = startTask(
      t("admin.payments_sync_tranzak"),
      t("admin.task_reconciling", { defaultValue: "Vérification des transactions en cours..." })
    );
    try {
      const response = await fetch(`${API_BASE}/api/admin/payments/reconcile`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ limit: 150 }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("admin.payments_sync_error"));
      }
      const msg = t("admin.payments_sync_ok", {
        checked: data.checked ?? 0,
        failed: data.markedFailed ?? 0,
        activated: data.activatedCompleted ?? 0,
      });
      completeTask(taskId, msg);
      toast.success(msg);
      await loadTransactions();
    } catch (err: any) {
      failTask(taskId, err?.message || t("admin.payments_sync_error"));
      toast.error(err?.message || t("admin.payments_sync_error"));
    } finally {
      setReconciling(false);
    }
  };

  const handleExport = async (fmt: AdminExportFormat) => {
    if (!token || exporting) return;
    setExporting(fmt);
    const label = view === "receipts" ? t("admin.payments_manual_receipts") : t("admin.payments_auto_tranzak");
    const taskId = startTask(`${label} (${fmt.toUpperCase()})`);
    try {
      await downloadAdminExport(token, {
        dataset: view === "receipts" ? "vip_requests" : "payments",
        format: fmt,
        status: view === "tranzak" ? statusFilter : undefined,
      });
      completeTask(taskId, t("admin.export_success"));
      toast.success(t("admin.export_success"));
    } catch (err: any) {
      failTask(taskId, err?.message || t("admin.export_error"));
      toast.error(err?.message || t("admin.export_error"));
    } finally {
      setExporting(null);
    }
  };

  useEffect(() => {
    if (view === "tranzak") {
      void loadTransactions();
    }
  }, [view, statusFilter, token]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("admin.nav_payments")}
        description={
          view === "tranzak"
            ? t("admin.payments_tranzak_summary", {
                count: summary.completedCount,
                amount: summary.completedAmountHtg.toLocaleString(i18n.language),
              })
            : t("admin.payments_hub_desc", {
                defaultValue: "Validation des reçus manuels MonCash / NatCash et suivi Tranzak.",
              })
        }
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
            {view === "tranzak" && (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleReconcileTranzak()}
                disabled={reconciling || loading}
                className="rounded-full px-4"
              >
                <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", reconciling && "animate-spin")} />
                {t("admin.payments_sync_tranzak")}
              </Button>
            )}
          </>
        }
      />

      <UnderlineTabs<"receipts" | "tranzak">
        ariaLabel={t("admin.nav_payments")}
        value={view}
        onChange={setView}
        items={[
          {
            id: "receipts",
            label: t("admin.payments_manual_receipts"),
            icon: <Receipt className="h-4 w-4" />,
            badge: pendingReceiptsCount > 0 ? pendingReceiptsCount : undefined,
          },
          {
            id: "tranzak",
            label: t("admin.payments_auto_tranzak"),
            icon: <CreditCard className="h-4 w-4" />,
          },
        ]}
      />

      {view === "receipts" ? (
        <VipRequestsTab token={token} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 max-w-md items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void loadTransactions()}
                  placeholder={t("admin.payments_search_placeholder")}
                  className="h-10 rounded-full bg-surface-1 pl-10"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void loadTransactions()}
                disabled={loading}
                className="h-10 rounded-full px-4"
              >
                {t("common.search")}
              </Button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadTransactions()}
              disabled={loading}
              className="w-fit rounded-full px-3.5"
            >
              <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", loading && "animate-spin")} />
              {t("Actualiser")}
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  statusFilter === st
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface-1 text-muted-foreground hover:border-border-strong hover:text-foreground"
                )}
              >
                {st === "all" ? t("Tous") : st}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
            {transactions.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                {loading ? t("common.loading") : t("admin.payments_empty")}
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Référence</TableHead>
                        <TableHead>{t("account.email")}</TableHead>
                        <TableHead>{t("account.plan")}</TableHead>
                        <TableHead>Montant</TableHead>
                        <TableHead>Méthode</TableHead>
                        <TableHead>{t("Statut")}</TableHead>
                        <TableHead className="text-right">{t("Date")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell className="font-mono text-xs text-foreground">{tx.reference}</TableCell>
                          <TableCell className="text-sm">{tx.user_email || "—"}</TableCell>
                          <TableCell className="text-sm font-medium">{tx.plan_name || tx.plan_id}</TableCell>
                          <TableCell className="font-semibold tabular-nums">
                            {Number(tx.amount || 0).toLocaleString(i18n.language)} {tx.currency}
                          </TableCell>
                          <TableCell className="text-xs uppercase text-muted-foreground">
                            {tx.payment_method || tx.provider}
                          </TableCell>
                          <TableCell>
                            <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", statusBadgeClass(tx.status))}>
                              {tx.status}
                            </span>
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                            {format(new Date(tx.created_at), "dd/MM/yyyy HH:mm")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="divide-y divide-border md:hidden">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="space-y-1.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{tx.user_email || tx.reference}</div>
                          <div className="font-mono text-xs text-muted-foreground">{tx.reference}</div>
                        </div>
                        <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold", statusBadgeClass(tx.status))}>
                          {tx.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{tx.plan_name || tx.plan_id} · {(tx.payment_method || tx.provider).toUpperCase()}</span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {Number(tx.amount || 0).toLocaleString(i18n.language)} {tx.currency}
                        </span>
                      </div>
                      <div className="text-[11px] tabular-nums text-muted-foreground">
                        {format(new Date(tx.created_at), "dd/MM/yyyy HH:mm")}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
