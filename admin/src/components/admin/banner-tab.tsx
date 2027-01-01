import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { LayoutTemplate, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getBannerVideo, updateBannerVideo } from "@/lib/admin-db";

export function BannerTab() {
  const { t } = useTranslation();
  const [url, setUrl] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  useEffect(() => {
    getBannerVideo().then((res) => setUrl(res)).catch(console.error);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    try {
      await updateBannerVideo(url);
      toast.success(t("Mise à jour !"));
    } catch {
      toast.error(t("Erreur"));
    } finally {
      setPending(false);
    }
  };

  const handleConfirmClear = async () => {
    setPending(true);
    try {
      await updateBannerVideo("");
      setUrl("");
      setConfirmClearOpen(false);
      toast.success(t("Réinitialisé"));
    } catch {
      toast.error(t("Erreur"));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-surface-1 p-6 space-y-6">
      <div>
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
          <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
          {t("Vidéo de Fond (Accueil)")}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t("admin.banner_desc", { defaultValue: "URL MP4 lue en boucle dans la section héro de la page d'accueil." })}
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-3">
        <Label htmlFor="banner-video-url" className="text-xs font-medium">URL .mp4</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="banner-video-url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://.../hero-loop.mp4"
            className="flex-1"
          />
          <Button type="submit" disabled={pending} className="rounded-xl">
            <Save className="mr-1.5 h-4 w-4" />
            {pending ? "..." : t("Enregistrer")}
          </Button>
          {url && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmClearOpen(true)}
              disabled={pending}
              className="rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              {t("Suppr")}
            </Button>
          )}
        </div>
      </form>

      {url && (
        <div className="relative aspect-video w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-black">
          <video
            src={url}
            autoPlay
            muted
            loop
            playsInline
            controls={false}
            className="pointer-events-none h-full w-full object-cover"
          />
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-transparent to-transparent p-5">
            <h3 className="font-display text-xl font-bold text-white">{t("HAITIAN NUD")}</h3>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        onOpenChange={setConfirmClearOpen}
        title={t("Retirer la vidéo de fond ?")}
        description={t("admin.banner_clear_desc", { defaultValue: "L'accueil n'affichera plus de vidéo d'arrière-plan." })}
        confirmLabel={t("Suppr")}
        cancelLabel={t("Annuler")}
        pending={pending}
        onConfirm={handleConfirmClear}
      />
    </div>
  );
}
