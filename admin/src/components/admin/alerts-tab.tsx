import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Bell, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function AlertsTab({ token }: { token: string }) {
  const { t } = useTranslation();
  const [title, setTitle] = useState("Nouvelle vidéo disponible !");
  const [body, setBody] = useState("Une nouvelle vidéo vient d'être publiée.");
  const [url, setUrl] = useState("/");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ sent: number; total: number; failed: number } | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      toast.error(t("Titre et message requis"));
      return;
    }
    setSending(true);
    setResult(null);
    try {
      const response = await fetch("https://api.haitiannud.com/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, body, url, icon: "/logo.jpg" }),
      });
      const res = await response.json();
      if (!response.ok) throw new Error(res.error || t("Erreur serveur"));
      setResult(res);
      toast.success(t("{{sent}}/{{total}} envoyées !", { sent: res.sent, total: res.total }));
    } catch (e: any) {
      toast.error(e?.message || t("Erreur"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSend}
        className="space-y-4 rounded-2xl border border-border bg-surface-1 p-6 lg:col-span-7"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-foreground">{t("Envoyer un Push")}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("admin.push_desc", { defaultValue: "Diffuse une notification Web Push aux abonnés actifs (table push_subscriptions)." })}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="push-title" className="text-xs font-medium">{t("common.title")}</Label>
          <Input id="push-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="push-body" className="text-xs font-medium">{t("common.message")}</Label>
          <Textarea id="push-body" value={body} onChange={(e) => setBody(e.target.value)} rows={3} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="push-url" className="text-xs font-medium">{t("Lien")}</Label>
          <Input id="push-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/" />
        </div>

        <Button type="submit" disabled={sending} className="h-11 w-full rounded-xl">
          <Send className="mr-2 h-4 w-4" />
          {sending ? t("Envoi...") : t("Envoyer à tous")}
        </Button>

        {result && (
          <div className="rounded-xl border border-success/30 bg-success/10 p-3 text-center text-xs font-medium tabular-nums text-success">
            {t("{{sent}} envoyées · {{failed}} expirées · {{total}} au total", {
              sent: result.sent,
              failed: result.failed,
              total: result.total,
            })}
          </div>
        )}
      </form>

      {/* Live Notification Preview */}
      <div className="rounded-2xl border border-border bg-surface-1 p-6 lg:col-span-5">
        <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-foreground">
          <Bell className="h-4 w-4 text-muted-foreground" />
          {t("Aperçu")}
        </h3>
        <div className="mt-4 rounded-2xl border border-border bg-surface-2 p-4">
          <div className="flex items-start gap-3">
            <img src="/logo.jpg" alt="" className="h-10 w-10 shrink-0 rounded-xl border border-border object-cover" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">HAITIAN NUD</span>
                <span className="text-[11px] text-muted-foreground">maintenant</span>
              </div>
              <p className="mt-1 truncate text-sm font-semibold text-foreground">{title || "—"}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{body || "—"}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
