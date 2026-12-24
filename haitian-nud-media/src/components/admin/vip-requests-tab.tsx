import { useState, useEffect } from "react";
import { Crown, Check, X, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { format } from "date-fns";
import { useDateLocale } from "@/lib/date-locale";
import { adminListVipRequests, type VipRequest } from "@/lib/supabase-db";
import { useTranslation } from "react-i18next";

const API_BASE = "https://api.haitiannud.com";

export function VipRequestsTab({ token }: {token: string;}) {
  const dateLocale = useDateLocale();
  const { t } = useTranslation();
  const [requests, setRequests] = useState<VipRequest[]>([]);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<Record<string, string>>({});

  useEffect(() => {loadRequests();}, []);

  const loadRequests = async () => {
    try {const data = await adminListVipRequests();setRequests(data);}
    catch (err) {toast.error(t("Impossible de charger les reçus VIP"));}
  };

  const handleAction = async (r: VipRequest, action: "approved" | "rejected") => {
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
          }),
        }
      );

      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.ok !== true) {
        throw new Error(payload?.error || t("vip_validation.error_processing"));
      }

      if (action === "approved") {
        toast.success(t("vip_validation.approved_success", { days: duration }));
        if (payload?.email?.status === "failed") {
          toast.warning(t("vip_validation.email_delivery_warning"));
        }
      } else {
        toast.success(t("vip_validation.rejected_success"));
      }

      await loadRequests();
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <Card className="bg-card">
      <CardHeader><CardTitle className="flex items-center gap-2 text-yellow-500"><Crown className="h-5 w-5 fill-yellow-500" /> {t("Validation VIP")}</CardTitle></CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("Email")}</TableHead><TableHead>{t("Offre")}</TableHead><TableHead>{t("Méthode")}</TableHead>
              <TableHead>{t("Preuve")}</TableHead><TableHead>{t("Date")}</TableHead><TableHead>{t("Statut")}</TableHead>
              <TableHead>{t("Durée")}</TableHead><TableHead className="text-right">{t("Actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((r) =>
            <TableRow key={r.id} className={r.status !== 'pending' ? "opacity-60" : ""}>
                <TableCell className="font-semibold">{r.userEmail}</TableCell>
                <TableCell className="font-bold text-yellow-500">{r.planName} ({r.amountUsd}$)</TableCell>
                <TableCell><span className="px-2 py-0.5 rounded text-xs font-bold uppercase bg-muted">{r.paymentMethod}</span></TableCell>
                <TableCell>
                  <Dialog>
                    <DialogTrigger asChild><img src={r.proofUrl} alt={t("Reçu")} className="w-12 h-12 object-cover rounded border cursor-pointer" /></DialogTrigger>
                    <DialogContent className="max-w-xl"><img src={r.proofUrl} alt={t("Reçu")} className="w-full rounded" /></DialogContent>
                  </Dialog>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{format(new Date(r.createdAt), t("date.short"), { locale: dateLocale })}</TableCell>
                <TableCell><span className={`px-2 py-1 rounded-full text-[11px] uppercase ${r.status === 'approved' ? 'bg-emerald-500/10 text-emerald-500' : r.status === 'rejected' ? 'bg-destructive/10 text-destructive' : 'bg-yellow-500/10 text-yellow-500'}`}>{r.status === 'approved' ? t("Approuvée") : r.status === 'rejected' ? t("Rejetée") : t("En attente")}</span></TableCell>
                <TableCell>
                  {r.status === 'pending' ?
                <Select value={selectedDuration[r.id] || String(r.durationDays || 30)} onValueChange={(val) => setSelectedDuration({ ...selectedDuration, [r.id]: val })}>
                      <SelectTrigger className="w-24 h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>{[7, 10, 15, 30, 40, 105, 365].map((d) => <SelectItem key={d} value={String(d)}>{t("{{days}} jours", { days: d })}</SelectItem>)}</SelectContent>
                    </Select> :
                "—"}
                </TableCell>
                <TableCell className="text-right">
                  {r.status === 'pending' ?
                <div className="flex gap-2 justify-end">
                      <Button size="sm" variant="outline" className="h-8 border-emerald-500 text-emerald-500" disabled={processingId === r.id} onClick={() => handleAction(r, 'approved')}><Check className="h-3 w-3" /></Button>
                      <Button size="sm" variant="outline" className="h-8 border-destructive text-destructive" disabled={processingId === r.id} onClick={() => handleAction(r, 'rejected')}><X className="h-3 w-3" /></Button>
                    </div> :
                <span className="text-xs text-muted-foreground">{t("Traité")}</span>}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>);

}