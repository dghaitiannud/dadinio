import { useState, useEffect } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { watchUploadJob } from "@/lib/authenticated-sse";
import { supabase } from "@/lib/supabase";import { useTranslation } from "react-i18next";

export function AdsTab({ token }: {token: string;}) {const { t } = useTranslation();
  const [ads, setAds] = useState<any[]>([]);
  const [form, setForm] = useState({ title: "", type: "pre-roll", trigger: 0, skip: 5, resolution: "720p", clickUrl: "", language: "fr" });
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "uploading" | "processing">("idle");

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
    const { data } = await supabase.from('video_ads').select('*').order('created_at', { ascending: false });
    setAds(data || []);
  };

  useEffect(() => {loadAds();}, [token]);

  const handleUpload = async () => {
    if (!file || !form.title) {
    toast.error(t("Titre et fichier requis"));
    return;
  }

    const jobId = crypto.randomUUID();
    setStatus("uploading");
    setProgress(0);
    setMessage(t("Connexion..."));

    const stopWatching = watchUploadJob(jobId, token, (event, data) => {
        if (event === "progress") {
          setProgress((p) => Math.max(p, data.percent || 0));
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
              language: form.language
            });
            if (error) throw error;

            toast.success(t("Pub ajoutée avec succès !"));
            setStatus("idle");
            setFile(null);
            setForm({ title: "", type: "pre-roll", trigger: 0, skip: 5, resolution: "720p", clickUrl: "", language: "fr" });
            loadAds();
          })().catch((error) => {
            console.error("Could not save uploaded advertisement:", error);
            toast.error(t("La vidéo est prête, mais l'enregistrement de la publicité a échoué."));
            setStatus("idle");
          });
        } else if (event === "error") {
          toast.error(data.message || t("Erreur lors du traitement"));
          setStatus("idle");
          
        } else if (event === "close") {
          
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
        const pct = Math.round(ev.loaded / ev.total * 100);
        setProgress(Math.round(pct * 0.1));
        setMessage(t("Envoi... ({{pct}}%)", { pct }));
      }
    };

    xhr.onload = () => {
      if (xhr.status !== 200) {
        stopWatching();
        toast.error(t("Erreur lors de l'envoi"));
        setStatus("idle");
      }
    };
    xhr.onerror = () => {
      stopWatching();
      toast.error(t("Connexion au serveur impossible"));
      setStatus("idle");
    };
    xhr.send(formData);
  };

  return (
    <Card className="bg-card">
      <CardHeader><CardTitle>{t("Gestion des Publicités")}</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>{t("Titre de la campagne")}</Label><Input placeholder={t("Promo VIP")} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="space-y-2"><Label>{t("Langue de la pub")}</Label>
            <Select value={form.language} onValueChange={(v) => setForm({ ...form, language: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="fr">{t("Français")}</SelectItem><SelectItem value="ht">{t("Kreyòl")}</SelectItem>
                <SelectItem value="en">English</SelectItem><SelectItem value="es">{t("Español")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>{t("Résolution")}</Label>
            <Select value={form.resolution} onValueChange={(v) => setForm({ ...form, resolution: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="720p">720p</SelectItem><SelectItem value="1080p">1080p</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>{t("Type de pub")}</Label>
            <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="pre-roll">Pre-roll</SelectItem><SelectItem value="mid-roll">Mid-roll</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>{t("Déclencher à (sec)")}</Label><Input type="number" value={form.trigger} onChange={(e) => setForm({ ...form, trigger: Number(e.target.value) })} /></div>
          <div className="space-y-2"><Label>{t("Skip après (sec)")}</Label><Input type="number" value={form.skip} onChange={(e) => setForm({ ...form, skip: Number(e.target.value) })} /></div>
          <div className="space-y-2 md:col-span-2"><Label>{t("Lien (En savoir plus)")}</Label><Input placeholder="https://haitiannud.com/plans" value={form.clickUrl} onChange={(e) => setForm({ ...form, clickUrl: e.target.value })} /></div>
        </div>

        <div className="border-t pt-4">
          <Label>{t("Fichier vidéo (MP4)")}</Label>
          <Input type="file" accept="video/mp4" onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-2" disabled={status !== "idle"} />
          {status !== "idle" &&
          <div className="mt-3 space-y-2">
              <p className="text-sm font-medium">{message}</p>
              <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden"><div className="bg-primary h-full transition-all" style={{ width: `${progress}%` }} /></div>
            </div>
          }
          <Button onClick={handleUpload} disabled={status !== "idle" || !file} className="w-full mt-4">{status === "idle" ? t("Uploader la pub") : t("Traitement...")}</Button>
        </div>

        <div className="space-y-2 mt-6">
          <h3 className="font-bold text-sm">{t("Pubs existantes")}</h3>
          {ads.map((ad) => {
            const impressions = Number(ad.impressions_count) || 0;
            const clicks = Number(ad.clicks_count) || 0;
            const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(1) : "0.0";
            return (
              <div key={ad.id} className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-bold">{ad.title} <span className="text-xs text-muted-foreground">({ad.language})</span></p>
                  <p className="text-xs text-muted-foreground">{ad.ad_type} - {ad.resolution} - {t("Skip après {{seconds}}s", { seconds: ad.skip_after })}</p>
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-medium">
                    <span className="rounded-full bg-muted px-2 py-0.5 tabular-nums text-foreground">
                      {t("admin.ads_impressions")}: {impressions.toLocaleString()}
                    </span>
                    <span className="rounded-full bg-muted px-2 py-0.5 tabular-nums text-foreground">
                      {t("admin.ads_clicks")}: {clicks.toLocaleString()}
                    </span>
                    <span className="rounded-full bg-amber-400/20 px-2 py-0.5 tabular-nums text-amber-500">
                      CTR: {ctr}%
                    </span>
                  </div>
                </div>
                <Button variant="destructive" size="sm" onClick={async () => {await supabase.from('video_ads').delete().eq('id', ad.id);loadAds();}} className="w-fit">{t("Suppr")}</Button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>);

}