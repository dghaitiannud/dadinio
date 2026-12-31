import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Megaphone, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { watchUploadJob } from "@/lib/authenticated-sse";
import { useAdminTasks } from "@/lib/admin-tasks-context";
import { supabase } from "@/lib/supabase";

export function AdsTab({ token }: { token: string }) {
  const { t } = useTranslation();
  const { startTask, updateTask, completeTask, failTask } = useAdminTasks();
  const [ads, setAds] = useState<any[]>([]);
  const [form, setForm] = useState({
    title: "",
    type: "pre-roll",
    trigger: 0,
    skip: 5,
    resolution: "720p",
    clickUrl: "",
    language: "fr",
  });
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "uploading" | "processing">("idle");
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const loadAds = async () => {
    if (token) {
      try {
        const res = await fetch("https://api.haitiannud.com/api/admin/ads/stats", {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
        });
        const payload = await res.json().catch(() => null);
        if (res.ok && payload?.ok && Array.isArray(payload.ads)) {
          setAds(payload.ads);
          return;
        }
      } catch {
        // fallback to direct supabase query
      }
    }
    const { data } = await supabase.from("video_ads").select("*").order("created_at", { ascending: false });
    setAds(data || []);
  };

  useEffect(() => {
    void loadAds();
  }, [token]);

  const handleUpload = async () => {
    if (!file || !form.title) {
      toast.error(t("Titre et fichier requis"));
      return;
    }

    const jobId = crypto.randomUUID();
    setStatus("uploading");
    setProgress(0);
    setMessage(t("Connexion..."));
    const taskId = startTask(`Pub · ${form.title}`, t("Connexion..."));

    const stopWatching = watchUploadJob(jobId, token, (event, data) => {
      if (event === "progress") {
        setProgress((p) => {
          const val = Math.max(p, data.percent || 0);
          updateTask(taskId, { progress: val, detail: data.message });
          return val;
        });
        setMessage(data.message);
        if (data.step === "transcode" || data.step === "upload") setStatus("processing");
      } else if (event === "complete") {
        void (async () => {
          const { error } = await supabase.from("video_ads").insert({
            title: form.title,
            ad_video_url: data.url,
            ad_type: form.type,
            trigger_seconds: form.trigger,
            skip_after: form.skip,
            resolution: form.resolution,
            click_url: form.clickUrl || null,
            language: form.language,
          });
          if (error) throw error;

          completeTask(taskId, t("Pub ajoutée avec succès !"));
          toast.success(t("Pub ajoutée avec succès !"));
          setStatus("idle");
          setFile(null);
          setForm({
            title: "",
            type: "pre-roll",
            trigger: 0,
            skip: 5,
            resolution: "720p",
            clickUrl: "",
            language: "fr",
          });
          await loadAds();
        })().catch((error) => {
          console.error("Could not save uploaded advertisement:", error);
          const msg = t("La vidéo est prête, mais l'enregistrement de la publicité a échoué.");
          failTask(taskId, msg);
          toast.error(msg);
          setStatus("idle");
        });
      } else if (event === "error") {
        const msg = data.message || t("Erreur lors du traitement");
        failTask(taskId, msg);
        toast.error(msg);
        setStatus("idle");
      }
    });

    const formData = new FormData();
    formData.append("video", file);
    formData.append("title", form.title);
    formData.append("resolution", form.resolution);
    formData.append("jobId", jobId);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "https://api.haitiannud.com/api/upload-ad");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const pct = Math.round((ev.loaded / ev.total) * 100);
        const scaled = Math.round(pct * 0.1);
        const msg = t("Envoi... ({{pct}}%)", { pct });
        setProgress(scaled);
        setMessage(msg);
        updateTask(taskId, { progress: scaled, detail: msg });
      }
    };

    xhr.onload = () => {
      if (xhr.status !== 200) {
        stopWatching();
        failTask(taskId, t("Erreur lors de l'envoi"));
        toast.error(t("Erreur lors de l'envoi"));
        setStatus("idle");
      }
    };
    xhr.onerror = () => {
      stopWatching();
      failTask(taskId, t("Connexion au serveur impossible"));
      toast.error(t("Connexion au serveur impossible"));
      setStatus("idle");
    };
    xhr.send(formData);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletePending(true);
    try {
      await supabase.from("video_ads").delete().eq("id", deleteTarget.id);
      setDeleteTarget(null);
      await loadAds();
    } finally {
      setDeletePending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Circle-inspired clean 2-column form card */}
      <div className="rounded-2xl border border-border bg-surface-1 p-6">
        <div className="mb-5">
          <h2 className="font-display text-base font-semibold text-foreground">{t("Gestion des Publicités")}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("admin.ads_composer_desc", { defaultValue: "Diffusez des campagnes vidéo pré-roll ou mid-roll par langue." })}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ad-title" className="text-xs font-medium">{t("Titre de la campagne")}</Label>
            <Input
              id="ad-title"
              placeholder={t("Promo VIP")}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">{t("Langue de la pub")}</Label>
            <Select value={form.language} onValueChange={(v) => setForm({ ...form, language: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="fr">{t("Français")}</SelectItem>
                <SelectItem value="ht">{t("Kreyòl")}</SelectItem>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="es">{t("Español")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">{t("Résolution")}</Label>
            <Select value={form.resolution} onValueChange={(v) => setForm({ ...form, resolution: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="720p">720p</SelectItem>
                <SelectItem value="1080p">1080p</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">{t("Type de pub")}</Label>
            <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pre-roll">Pre-roll</SelectItem>
                <SelectItem value="mid-roll">Mid-roll</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ad-trigger" className="text-xs font-medium">{t("Déclencher à (sec)")}</Label>
            <Input
              id="ad-trigger"
              type="number"
              value={form.trigger}
              onChange={(e) => setForm({ ...form, trigger: Number(e.target.value) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ad-skip" className="text-xs font-medium">{t("Skip après (sec)")}</Label>
            <Input
              id="ad-skip"
              type="number"
              value={form.skip}
              onChange={(e) => setForm({ ...form, skip: Number(e.target.value) })}
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="ad-click-url" className="text-xs font-medium">{t("Lien (En savoir plus)")}</Label>
            <Input
              id="ad-click-url"
              type="url"
              placeholder="https://www.haitiannud.com/plans"
              value={form.clickUrl}
              onChange={(e) => setForm({ ...form, clickUrl: e.target.value })}
            />
          </div>
        </div>

        <div className="mt-5 border-t border-border pt-5">
          <Label htmlFor="ad-file" className="text-xs font-medium">{t("Fichier vidéo (MP4)")}</Label>
          <Input
            id="ad-file"
            type="file"
            accept="video/mp4"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="mt-2"
            disabled={status !== "idle"}
          />

          {status !== "idle" && (
            <div className="mt-3 space-y-2 rounded-xl border border-border bg-surface-2/60 p-3">
              <p className="text-xs font-medium text-foreground">{message}</p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              onClick={() => void handleUpload()}
              disabled={status !== "idle" || !file}
              className="rounded-xl px-6"
            >
              <UploadCloud className="mr-2 h-4 w-4" />
              {status === "idle" ? t("Uploader la pub") : t("Traitement...")}
            </Button>
          </div>
        </div>
      </div>

      {/* Active Campaigns Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
        <div className="border-b border-border px-5 py-3.5">
          <h3 className="font-display text-sm font-semibold text-foreground">{t("Pubs existantes")}</h3>
        </div>
        {ads.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            <Megaphone className="mx-auto mb-2 h-8 w-8 opacity-30" strokeWidth={1.5} />
            {t("admin.ads_empty", { defaultValue: "Aucune campagne publicitaire active." })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.title")}</TableHead>
                  <TableHead>Format</TableHead>
                  <TableHead>{t("admin.ads_impressions")}</TableHead>
                  <TableHead>{t("admin.ads_clicks")}</TableHead>
                  <TableHead>CTR</TableHead>
                  <TableHead className="w-16 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {ads.map((ad) => {
                  const impressions = Number(ad.impressions_count) || 0;
                  const clicks = Number(ad.clicks_count) || 0;
                  const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(1) : "0.0";
                  return (
                    <TableRow key={ad.id}>
                      <TableCell>
                        <div className="font-medium text-foreground">{ad.title}</div>
                        <div className="text-xs uppercase text-muted-foreground">{ad.language}</div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {ad.ad_type} · {ad.resolution} · {t("Skip après {{seconds}}s", { seconds: ad.skip_after })}
                      </TableCell>
                      <TableCell className="tabular-nums font-medium">{impressions.toLocaleString()}</TableCell>
                      <TableCell className="tabular-nums font-medium">{clicks.toLocaleString()}</TableCell>
                      <TableCell>
                        <span className="inline-flex rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-foreground">
                          {ctr}%
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(ad)}
                          aria-label={`${t("Suppr")} ${ad.title}`}
                          className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => { if (!next) setDeleteTarget(null); }}
        title={t("admin.ads_delete_confirm", { defaultValue: "Supprimer cette publicité ?" })}
        description={deleteTarget ? deleteTarget.title : ""}
        confirmLabel={t("Suppr")}
        cancelLabel={t("Annuler")}
        pending={deletePending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
