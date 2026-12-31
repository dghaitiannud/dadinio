import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { Bell, Download, Loader2, Mail, RefreshCw, Send, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { downloadAdminExport, type AdminExportFormat } from "@/lib/admin-export";
import { useAdminTasks } from "@/lib/admin-tasks-context";
import { cn } from "@/lib/utils";
import { AlertsTab } from "./alerts-tab";
import { TicketsTab } from "./tickets-tab";

const API_BASE = "https://api.haitiannud.com";

type CommView = "newsletter" | "tickets" | "push";

interface NewsletterStats {
  totalSubscribed: number;
  totalUnsubscribed: number;
  byLocale: { fr: number; ht: number; en: number; es: number };
  recentCampaigns: Array<{
    campaignId: string;
    locale: string;
    sent: number;
    failed: number;
    lastSentAt: string;
  }>;
}

export function NewsletterHubTab({
  token,
  initialSubTab = "newsletter",
  openTicketsCount = 0,
}: {
  token: string;
  initialSubTab?: string;
  openTicketsCount?: number;
}) {
  const { t } = useTranslation();
  const { startTask, completeTask, failTask } = useAdminTasks();
  const [view, setView] = useState<CommView>(
    (["newsletter", "tickets", "push"].includes(initialSubTab) ? initialSubTab : "newsletter") as CommView
  );
  const [stats, setStats] = useState<NewsletterStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const [campaignId, setCampaignId] = useState(() => `news-${new Date().toISOString().slice(0, 10)}`);
  const [locale, setLocale] = useState<"fr" | "ht" | "en" | "es">("fr");
  const [subject, setSubject] = useState("");
  const [headline, setHeadline] = useState("");
  const [intro, setIntro] = useState("");
  const [ctaUrl, setCtaUrl] = useState("https://www.haitiannud.com/account");
  const [testEmail, setTestEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [confirmBroadcastOpen, setConfirmBroadcastOpen] = useState(false);
  const [exporting, setExporting] = useState<AdminExportFormat | null>(null);

  useEffect(() => {
    if (["newsletter", "tickets", "push"].includes(initialSubTab)) {
      setView(initialSubTab as CommView);
    }
  }, [initialSubTab]);

  const handleExportNewsletter = async (fmt: AdminExportFormat) => {
    if (!token || exporting) return;
    setExporting(fmt);
    const taskId = startTask(`Newsletter (${fmt.toUpperCase()})`);
    try {
      await downloadAdminExport(token, { dataset: "newsletter", format: fmt });
      completeTask(taskId, t("admin.export_success"));
      toast.success(t("admin.export_success"));
    } catch (err: any) {
      failTask(taskId, err?.message || t("admin.export_error"));
      toast.error(err?.message || t("admin.export_error"));
    } finally {
      setExporting(null);
    }
  };

  const loadStats = async () => {
    if (!token) return;
    setLoadingStats(true);
    try {
      const response = await fetch(`${API_BASE}/api/admin/newsletter/stats`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok) {
        setStats({
          totalSubscribed: data.totalSubscribed || 0,
          totalUnsubscribed: data.totalUnsubscribed || 0,
          byLocale: data.byLocale || { fr: 0, ht: 0, en: 0, es: 0 },
          recentCampaigns: Array.isArray(data.recentCampaigns) ? data.recentCampaigns : [],
        });
      }
    } catch (err) {
      console.warn("Failed to load newsletter stats:", err);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    if (view === "newsletter") {
      void loadStats();
    }
  }, [view, token]);

  const executeSend = async (mode: "test" | "broadcast") => {
    if (!token) return;
    if (!campaignId.trim()) {
      toast.error(t("admin.newsletter_campaign_id_required"));
      return;
    }
    if (mode === "test" && !testEmail.trim()) {
      toast.error(t("admin.newsletter_test_email_required"));
      return;
    }

    setSending(true);
    const taskId = startTask(
      mode === "test" ? `Test Newsletter · ${testEmail.trim()}` : `Newsletter · ${campaignId.trim()} (${locale.toUpperCase()})`
    );
    try {
      const payload: Record<string, unknown> = {
        campaignId: campaignId.trim(),
        locale,
        ctaUrl: ctaUrl.trim() || "https://www.haitiannud.com/account",
      };
      if (subject.trim()) payload.subject = subject.trim();
      if (headline.trim()) payload.headline = headline.trim();
      if (intro.trim()) payload.intro = intro.trim();
      if (mode === "test") payload.testEmail = testEmail.trim();

      const response = await fetch(`${API_BASE}/api/admin/newsletter/send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("admin.newsletter_send_error"));
      }

      const msg =
        mode === "test"
          ? t("admin.newsletter_test_ok", { email: testEmail.trim() })
          : t("admin.newsletter_broadcast_ok", {
              sent: data.sent ?? 0,
              duplicates: data.duplicate ?? data.duplicates ?? 0,
            });
      completeTask(taskId, msg);
      toast.success(msg);
      setConfirmBroadcastOpen(false);
      await loadStats();
    } catch (err: any) {
      failTask(taskId, err?.message || t("admin.newsletter_send_error"));
      toast.error(err?.message || t("admin.newsletter_send_error"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("admin.nav_communications")}
        description={t("admin.comms_hub_desc", {
          defaultValue: "Campagnes newsletter multilingues, tickets support et notifications push.",
        })}
        actions={
          view === "newsletter" ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleExportNewsletter("csv")}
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
                onClick={() => void handleExportNewsletter("json")}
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
                onClick={() => void loadStats()}
                disabled={loadingStats}
                className="rounded-full px-3.5"
              >
                <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", loadingStats && "animate-spin")} />
                {t("Actualiser")}
              </Button>
            </>
          ) : undefined
        }
      />

      <UnderlineTabs<CommView>
        ariaLabel={t("admin.nav_communications")}
        value={view}
        onChange={setView}
        items={[
          { id: "newsletter", label: t("account.newsletter_section"), icon: <Mail className="h-4 w-4" /> },
          {
            id: "tickets",
            label: t("Messages"),
            icon: <Ticket className="h-4 w-4" />,
            badge: openTicketsCount > 0 ? openTicketsCount : undefined,
          },
          { id: "push", label: t("Alertes"), icon: <Bell className="h-4 w-4" /> },
        ]}
      />

      {view === "tickets" && <TicketsTab token={token} />}
      {view === "push" && <AlertsTab token={token} />}

      {view === "newsletter" && (
        <div className="space-y-6">
          {/* Clean audience stats strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-border bg-surface-1 p-4">
              <div className="text-xs text-muted-foreground">{t("admin.newsletter_subscribed")}</div>
              <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-foreground">
                {stats?.totalSubscribed ?? 0}
              </div>
            </div>
            {(["fr", "ht", "en", "es"] as const).map((lang) => (
              <div key={lang} className="rounded-2xl border border-border bg-surface-1 p-4">
                <div className="text-xs font-medium uppercase text-muted-foreground">{lang}</div>
                <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-foreground">
                  {stats?.byLocale?.[lang] ?? 0}
                </div>
              </div>
            ))}
            <div className="rounded-2xl border border-border bg-surface-1 p-4">
              <div className="text-xs text-muted-foreground">{t("admin.newsletter_unsubscribed")}</div>
              <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-muted-foreground">
                {stats?.totalUnsubscribed ?? 0}
              </div>
            </div>
          </div>

          {/* Editorial 2-column Composer Card */}
          <div className="rounded-2xl border border-border bg-surface-1 p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-semibold text-foreground">
                {t("admin.newsletter_composer_title")}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">{t("admin.newsletter_composer_desc")}</p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="nl-campaign-id" className="text-xs font-medium">
                  Identifiant campagne (idempotence)
                </Label>
                <Input
                  id="nl-campaign-id"
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  placeholder="news-2026-12-26"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nl-locale" className="text-xs font-medium">Langue ciblée</Label>
                <select
                  id="nl-locale"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as "fr" | "ht" | "en" | "es")}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  <option value="fr">FR ({stats?.byLocale?.fr ?? 0})</option>
                  <option value="ht">HT ({stats?.byLocale?.ht ?? 0})</option>
                  <option value="en">EN ({stats?.byLocale?.en ?? 0})</option>
                  <option value="es">ES ({stats?.byLocale?.es ?? 0})</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nl-subject" className="text-xs font-medium">Objet (optionnel, discret)</Label>
                <Input
                  id="nl-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Nouveautés de la semaine sur HAITIAN NUD"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nl-cta-url" className="text-xs font-medium">Lien du bouton</Label>
                <Input
                  id="nl-cta-url"
                  type="url"
                  value={ctaUrl}
                  onChange={(e) => setCtaUrl(e.target.value)}
                  placeholder="https://www.haitiannud.com/account"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nl-headline" className="text-xs font-medium">Titre principal (optionnel)</Label>
              <Input
                id="nl-headline"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Les nouveautés de la semaine"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nl-intro" className="text-xs font-medium">Message d'introduction (optionnel)</Label>
              <Textarea
                id="nl-intro"
                rows={3}
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                placeholder="Découvrez les nouvelles publications disponibles dans votre espace."
              />
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-2/50 p-4 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="nl-test-email" className="text-xs font-medium">
                  Test ciblé (1 seul email staging)
                </Label>
                <Input
                  id="nl-test-email"
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="staging@example.com"
                  className="bg-background"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={sending || !testEmail.trim()}
                onClick={() => void executeSend("test")}
                className="h-10 rounded-xl"
              >
                {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                {t("admin.newsletter_send_test")}
              </Button>
              <Button
                type="button"
                disabled={sending}
                onClick={() => setConfirmBroadcastOpen(true)}
                className="h-10 rounded-xl"
              >
                {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
                {t("admin.newsletter_send_all")}
              </Button>
            </div>
          </div>

          {stats && stats.recentCampaigns.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
              <div className="border-b border-border px-5 py-3.5">
                <h3 className="font-display text-sm font-semibold text-foreground">
                  {t("admin.newsletter_recent_campaigns")}
                </h3>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campagne</TableHead>
                    <TableHead>Langue</TableHead>
                    <TableHead>Envoyés</TableHead>
                    <TableHead className="text-right">{t("Date")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.recentCampaigns.map((c) => (
                    <TableRow key={`${c.campaignId}-${c.locale}`}>
                      <TableCell className="font-mono text-xs font-semibold text-foreground">{c.campaignId}</TableCell>
                      <TableCell>
                        <span className="rounded-md bg-surface-2 px-2 py-0.5 text-[11px] font-semibold uppercase">
                          {c.locale}
                        </span>
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">
                        <span className="font-semibold text-success">{c.sent}</span>
                        {c.failed > 0 && <span className="ml-2 text-destructive">{c.failed} échecs</span>}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                        {c.lastSentAt ? format(new Date(c.lastSentAt), "dd/MM/yyyy HH:mm") : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmBroadcastOpen}
        onOpenChange={setConfirmBroadcastOpen}
        title={t("admin.newsletter_send_all")}
        description={t("admin.newsletter_confirm_send", {
          locale: locale.toUpperCase(),
          count: stats?.byLocale?.[locale] ?? 0,
        })}
        confirmLabel={t("Envoyer")}
        cancelLabel={t("Annuler")}
        variant="default"
        pending={sending}
        onConfirm={() => executeSend("broadcast")}
      />
    </div>
  );
}
