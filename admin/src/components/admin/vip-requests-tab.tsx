import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { Check, Crown, Eye, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { adminListVipRequests, type VipRequest } from "@/lib/admin-db";
import { useDateLocale } from "@/lib/date-locale";
import { cn } from "@/lib/utils";

const API_BASE = "https://api.haitiannud.com";

const REJECTION_REASON_CODES = [
  "unreadable_receipt",
  "amount_mismatch",
  "invalid_reference",
  "duplicate_receipt",
  "wrong_recipient_account",
  "incomplete_proof",
  "other",
] as const;

type RejectionReasonCode = (typeof REJECTION_REASON_CODES)[number];
type ReceiptFilter = "all" | "pending" | "approved" | "rejected";

export function VipRequestsTab({ token }: { token: string }) {
  const dateLocale = useDateLocale();
  const { t } = useTranslation();
  const [requests, setRequests] = useState<VipRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<ReceiptFilter>("all");
  const [search, setSearch] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<Record<string, string>>({});
  const [rejectTarget, setRejectTarget] = useState<VipRequest | null>(null);
  const [rejectReasonCode, setRejectReasonCode] = useState<RejectionReasonCode>("unreadable_receipt");
  const [rejectReasonText, setRejectReasonText] = useState("");

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await adminListVipRequests();
      setRequests(data);
    } catch {
      toast.error(t("Impossible de charger les reçus VIP"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRequests();
  }, []);

  const counts = useMemo(() => {
    return {
      all: requests.length,
      pending: requests.filter((r) => r.status === "pending").length,
      approved: requests.filter((r) => r.status === "approved").length,
      rejected: requests.filter((r) => r.status === "rejected").length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.userEmail.toLowerCase().includes(q) ||
        (r.planName || "").toLowerCase().includes(q) ||
        (r.paymentMethod || "").toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, search]);

  const openRejectDialog = (r: VipRequest) => {
    setRejectTarget(r);
    setRejectReasonCode("unreadable_receipt");
    setRejectReasonText("");
  };

  const closeRejectDialog = () => {
    if (processingId) return;
    setRejectTarget(null);
    setRejectReasonText("");
  };

  const handleAction = async (
    r: VipRequest,
    action: "approved" | "rejected",
    rejection?: { reasonCode: RejectionReasonCode; reasonText?: string }
  ) => {
    if (action === "rejected") {
      const code = rejection?.reasonCode;
      const detail = rejection?.reasonText?.trim() || "";
      if (!code || (code === "other" && !detail)) {
        toast.error(t("vip_rejection.reason_required"));
        return;
      }
    }

    setProcessingId(r.id);
    const duration = parseInt(selectedDuration[r.id] || String(r.durationDays || 30), 10);
    try {
      const response = await fetch(
        `${API_BASE}/api/admin/vip-requests/${encodeURIComponent(r.id)}/validate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action,
            durationDays: duration,
            ...(action === "rejected" && rejection
              ? {
                  reasonCode: rejection.reasonCode,
                  ...(rejection.reasonText?.trim() ? { reasonText: rejection.reasonText.trim() } : {}),
                }
              : {}),
          }),
        }
      );

      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.ok !== true) {
        throw new Error(payload?.error || t("vip_validation.error_processing"));
      }

      if (action === "approved") {
        toast.success(t("vip_validation.approved_success", { days: duration }));
      } else {
        toast.success(t("vip_validation.rejected_success"));
        setRejectTarget(null);
        setRejectReasonText("");
      }

      if (payload?.email?.status === "failed") {
        toast.warning(t("vip_validation.email_delivery_warning"));
      }

      await loadRequests();
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setProcessingId(null);
    }
  };

  const canConfirmReject =
    Boolean(rejectTarget) &&
    Boolean(rejectReasonCode) &&
    (rejectReasonCode !== "other" || rejectReasonText.trim().length > 0) &&
    processingId === null;

  const filterChips: Array<{ id: ReceiptFilter; label: string; count: number }> = [
    { id: "all", label: t("Tous"), count: counts.all },
    { id: "pending", label: t("En attente"), count: counts.pending },
    { id: "approved", label: t("Approuvée"), count: counts.approved },
    { id: "rejected", label: t("Rejetée"), count: counts.rejected },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.receipts_search_placeholder", { defaultValue: "Rechercher par email, formule..." })}
            className="h-10 rounded-full bg-surface-1 pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {filterChips.map((chip) => {
            const active = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface-1 text-muted-foreground hover:border-border-strong hover:text-foreground"
                )}
              >
                <span>{chip.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[11px] tabular-nums",
                    active ? "bg-primary-foreground/15 text-primary-foreground" : "bg-surface-2 text-muted-foreground"
                  )}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadRequests()}
            disabled={loading}
            className="h-8 rounded-full px-3 text-xs"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
        {!loading && filteredRequests.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            {t("Aucune demande envoyée.")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Email")}</TableHead>
                  <TableHead>{t("Offre")}</TableHead>
                  <TableHead>{t("Méthode")}</TableHead>
                  <TableHead>{t("Preuve")}</TableHead>
                  <TableHead>{t("Date")}</TableHead>
                  <TableHead>{t("Statut")}</TableHead>
                  <TableHead>{t("Durée")}</TableHead>
                  <TableHead className="text-right">{t("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRequests.map((r) => (
                  <TableRow key={r.id} className={cn(r.status !== "pending" && "opacity-65")}>
                    <TableCell className="font-medium text-foreground">{r.userEmail}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-vip tabular-nums">
                        <Crown className="h-3.5 w-3.5" />
                        {r.planName} ({r.amountUsd}$)
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-semibold uppercase text-foreground">
                        {r.paymentMethod}
                      </span>
                    </TableCell>
                    <TableCell>
                      {r.proofUrl ? (
                        <Dialog>
                          <DialogTrigger asChild>
                            <button
                              type="button"
                              aria-label={t("Reçu")}
                              className="group relative h-11 w-11 overflow-hidden rounded-lg border border-border bg-surface-2"
                            >
                              <img src={r.proofUrl} alt={t("Reçu")} className="h-full w-full object-cover" />
                              <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                                <Eye className="h-4 w-4 text-white" />
                              </span>
                            </button>
                          </DialogTrigger>
                          <DialogContent className="max-w-xl rounded-2xl border-border bg-popover">
                            <DialogHeader>
                              <DialogTitle className="text-base">{r.userEmail} — {r.planName}</DialogTitle>
                            </DialogHeader>
                            <img src={r.proofUrl} alt={t("Reçu")} className="max-h-[75vh] w-full rounded-xl object-contain" />
                          </DialogContent>
                        </Dialog>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                      {format(new Date(r.createdAt), t("date.short"), { locale: dateLocale })}
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          r.status === "approved" && "bg-success/15 text-success",
                          r.status === "rejected" && "bg-destructive/15 text-destructive",
                          r.status === "pending" && "bg-vip-subtle text-vip"
                        )}
                      >
                        {r.status === "approved"
                          ? t("Approuvée")
                          : r.status === "rejected"
                            ? t("Rejetée")
                            : t("En attente")}
                      </span>
                    </TableCell>
                    <TableCell>
                      {r.status === "pending" ? (
                        <Select
                          value={selectedDuration[r.id] || String(r.durationDays || 30)}
                          onValueChange={(val) => setSelectedDuration({ ...selectedDuration, [r.id]: val })}
                        >
                          <SelectTrigger className="h-8 w-28 rounded-lg text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[7, 10, 15, 30, 40, 105, 365].map((d) => (
                              <SelectItem key={d} value={String(d)}>
                                {t("{{days}} jours", { days: d })}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.status === "pending" ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={t("Approuvée")}
                            className="h-8 rounded-lg border-success/40 px-2.5 text-success hover:bg-success/15 hover:text-success"
                            disabled={processingId === r.id}
                            onClick={() => void handleAction(r, "approved")}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={t("Rejetée")}
                            className="h-8 rounded-lg border-destructive/40 px-2.5 text-destructive hover:bg-destructive/15 hover:text-destructive"
                            disabled={processingId === r.id}
                            onClick={() => openRejectDialog(r)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">{t("Traité")}</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Reject Dialog */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => { if (!open) closeRejectDialog(); }}>
        <DialogContent className="max-w-md rounded-2xl border-border bg-popover">
          <DialogHeader>
            <DialogTitle>{t("vip_rejection.dialog_title")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {rejectTarget && (
              <p className="text-xs text-muted-foreground">
                {rejectTarget.userEmail} — {rejectTarget.planName}
              </p>
            )}
            <div className="space-y-1.5">
              <label htmlFor="reject-reason-select" className="text-xs font-medium text-foreground">
                {t("vip_rejection.reason_label")}
              </label>
              <Select
                value={rejectReasonCode}
                onValueChange={(val) => setRejectReasonCode(val as RejectionReasonCode)}
              >
                <SelectTrigger id="reject-reason-select" className="w-full text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REJECTION_REASON_CODES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {t(`vip_rejection.reasons.${code}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="reject-reason-text" className="text-xs font-medium text-foreground">
                {rejectReasonCode === "other"
                  ? t("vip_rejection.detail_required_label")
                  : t("vip_rejection.detail_optional_label")}
              </label>
              <Textarea
                id="reject-reason-text"
                value={rejectReasonText}
                onChange={(e) => setRejectReasonText(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder={t("vip_rejection.detail_placeholder")}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeRejectDialog} disabled={processingId !== null}>
                {t("vip_rejection.cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={!canConfirmReject}
                onClick={() => {
                  if (!rejectTarget) return;
                  void handleAction(rejectTarget, "rejected", {
                    reasonCode: rejectReasonCode,
                    reasonText: rejectReasonText,
                  });
                }}
              >
                {t("vip_rejection.confirm")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
