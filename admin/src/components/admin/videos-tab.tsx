import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Crown, Film, Plus, Search, Trash2, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  adminCreateVideo,
  adminDeleteVideo,
  adminListVideos,
  type Video,
} from "@/lib/admin-db";
import { CURRENT_YEAR, YEARS } from "@/lib/admin-utils";
import { VideoUploader } from "./video-uploader";

const INITIAL_FORM = {
  title: "",
  description: "",
  thumbnailUrl: "",
  videoUrl: "",
  durationSec: 120,
  isVip: false,
  published: true,
};

type FormState = typeof INITIAL_FORM;

export function VideosTab({ token }: { token: string }) {
  const { t } = useTranslation();

  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const [open, setOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [contentType, setContentType] = useState("");
  const [year, setYear] = useState(String(CURRENT_YEAR));
  const [formData, setFormData] = useState<FormState>(INITIAL_FORM);
  const [createPending, setCreatePending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Video | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const buildCategory = () => `${contentType.trim()} ${year}`.trim();

  const loadVideos = useCallback(async () => {
    setIsLoading(true);
    try {
      const v = await adminListVideos();
      setVideos(v);
    } catch {
      toast.error(t("Erreur de chargement des vidéos"));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  const resetForm = () => {
    setFormData(INITIAL_FORM);
    setContentType("");
    setYear(String(CURRENT_YEAR));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contentType.trim()) {
      toast.error(t("Veuillez renseigner une catégorie"));
      return;
    }
    setCreatePending(true);
    try {
      await adminCreateVideo({
        ...formData,
        title: formData.title.trim(),
        description: formData.description.trim(),
        thumbnailUrl: formData.thumbnailUrl.trim(),
        videoUrl: formData.videoUrl.trim(),
        category: buildCategory(),
      });
      toast.success(t("Vidéo ajoutée avec succès"));
      setOpen(false);
      resetForm();
      await loadVideos();
    } catch (e: any) {
      toast.error(e?.message || t("Erreur lors de l'ajout"));
    } finally {
      setCreatePending(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletePending(true);
    try {
      await adminDeleteVideo(deleteTarget.id);
      setVideos((prev) => prev.filter((v) => v.id !== deleteTarget.id));
      toast.success(t("Vidéo supprimée"));
      setDeleteTarget(null);
    } catch (e: any) {
      toast.error(e?.message || t("Erreur de suppression"));
    } finally {
      setDeletePending(false);
    }
  };

  const filteredVideos = searchQuery.trim()
    ? videos.filter(
        (v) =>
          v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          v.category.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : videos;

  return (
    <div className="space-y-4">
      {/* Toolbar inspired by image_2.png: pill search left, rounded pill CTAs right */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t("Rechercher par titre ou catégorie...")}
              className="h-10 rounded-full bg-surface-1 pl-10 pr-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-surface-2 hover:text-foreground"
                aria-label={t("Effacer la recherche")}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">
            {searchQuery
              ? t("{{count}} résultats", { count: filteredVideos.length })
              : t("{{count}} vidéos au total", { count: videos.length })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
            <DialogTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="h-10 rounded-full px-4">
                <UploadCloud className="mr-1.5 h-4 w-4" />
                {t("Uploader & Convertir")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md rounded-2xl border-border bg-popover">
              <DialogHeader>
                <DialogTitle>{t("Usine à Vidéo (MP4 → HLS)")}</DialogTitle>
                <DialogDescription className="text-xs">
                  {t("Uploadez un fichier MP4, il sera automatiquement converti en HLS pour le streaming adaptatif.")}
                </DialogDescription>
              </DialogHeader>
              <VideoUploader
                token={token}
                onUploadSuccess={(url) => {
                  setUploadOpen(false);
                  setFormData((prev) => ({ ...prev, videoUrl: url }));
                  setOpen(true);
                  toast.success(t("URL HLS prête ! Complétez les informations."));
                }}
              />
            </DialogContent>
          </Dialog>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button type="button" size="sm" className="h-10 rounded-full px-4">
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Ajouter manuellement")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto rounded-2xl border-border bg-popover">
              <DialogHeader>
                <DialogTitle>{t("Nouvelle Vidéo")}</DialogTitle>
                <DialogDescription className="text-xs">
                  {t("Les champs marqués d'un astérisque (*) sont obligatoires.")}
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                <div className="space-y-1.5">
                  <Label htmlFor="video-title" className="text-xs font-medium">
                    {t("common.title")} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="video-title"
                    required
                    placeholder={t("Ex: Kompa Lakay - Édition 2026")}
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="video-category" className="text-xs font-medium">
                      {t("common.category")} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="video-category"
                      required
                      placeholder={t("ex: Kompa, Rasin...")}
                      value={contentType}
                      onChange={(e) => setContentType(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">{t("Année")}</Label>
                    <Select value={year} onValueChange={setYear}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {YEARS.map((y) => (
                          <SelectItem key={y} value={y}>
                            {y}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-surface-2/50 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">{t("Catégorie finale :")}</span>
                  <span className="rounded-md bg-surface-2 px-2 py-0.5 font-semibold text-foreground">
                    {buildCategory() || "—"}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="video-description" className="text-xs font-medium">
                      {t("Description")}{" "}
                      <span className="font-normal text-muted-foreground">{t("(optionnelle)")}</span>
                    </Label>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {t("{{count}} caractères", { count: formData.description.length })}
                    </span>
                  </div>
                  <Textarea
                    id="video-description"
                    placeholder={t("Ajoutez une description, des tags, ou toute information utile...")}
                    className="min-h-[92px] resize-y"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="video-thumb" className="text-xs font-medium">
                    {t("URL Miniature")} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="video-thumb"
                    required
                    type="url"
                    placeholder="https://..."
                    value={formData.thumbnailUrl}
                    onChange={(e) => setFormData({ ...formData, thumbnailUrl: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="video-url" className="text-xs font-medium">
                    {t("URL Vidéo (HLS Master)")} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="video-url"
                    required
                    type="url"
                    placeholder="https://.../master.m3u8"
                    value={formData.videoUrl}
                    onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="video-duration" className="text-xs font-medium">
                      {t("Durée (sec)")} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="video-duration"
                      type="number"
                      min={1}
                      required
                      value={formData.durationSec}
                      onChange={(e) => setFormData({ ...formData, durationSec: Number(e.target.value) })}
                    />
                  </div>
                  <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-2/40 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="toggle-vip" className="cursor-pointer text-xs font-medium">
                        {t("Réservé VIP")}
                      </Label>
                      <Switch
                        id="toggle-vip"
                        checked={formData.isVip}
                        onCheckedChange={(c) => setFormData({ ...formData, isVip: c })}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="toggle-published" className="cursor-pointer text-xs font-medium">
                        {t("Publié")}
                      </Label>
                      <Switch
                        id="toggle-published"
                        checked={formData.published}
                        onCheckedChange={(c) => setFormData({ ...formData, published: c })}
                      />
                    </div>
                  </div>
                </div>

                <Button type="submit" disabled={createPending} className="mt-2 h-11 w-full rounded-xl font-semibold">
                  {createPending ? t("Enregistrement...") : t("Enregistrer la vidéo")}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Clean bordered Table Card */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
        <div className="max-h-[620px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10">
              <TableRow>
                <TableHead>{t("common.title")}</TableHead>
                <TableHead>{t("common.category")}</TableHead>
                <TableHead className="w-28">{t("Vues")}</TableHead>
                <TableHead className="w-28">{t("Accès", { defaultValue: "Accès" })}</TableHead>
                <TableHead className="w-16 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={5}>
                      <Skeleton className="h-9 w-full rounded-lg" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredVideos.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-14 text-center text-muted-foreground">
                    <Film className="mx-auto mb-2.5 h-9 w-9 opacity-30" strokeWidth={1.5} />
                    <p className="text-sm">
                      {searchQuery
                        ? t("Aucune vidéo ne correspond à votre recherche.")
                        : t("Aucune vidéo pour le moment.")}
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredVideos.map((v) => (
                  <TableRow key={v.id} className="group">
                    <TableCell className="max-w-[340px]">
                      <div className="flex items-center gap-3">
                        {v.thumbnailUrl ? (
                          <img
                            src={v.thumbnailUrl}
                            alt=""
                            className="h-9 w-16 shrink-0 rounded-md border border-border object-cover bg-surface-2"
                          />
                        ) : (
                          <div className="flex h-9 w-16 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-muted-foreground">
                            <Film className="h-4 w-4" />
                          </div>
                        )}
                        <span className="truncate font-medium text-foreground">{v.title}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-foreground">
                        {v.category}
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {v.views.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      {v.isVip ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-vip-border bg-vip-subtle px-2.5 py-0.5 text-[11px] font-semibold text-vip">
                          <Crown className="h-3 w-3" />
                          VIP
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">{t("Gratuit")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(v)}
                        className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`${t("Supprimer la vidéo")} ${v.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => { if (!next) setDeleteTarget(null); }}
        title={t("Supprimer définitivement cette vidéo ?")}
        description={deleteTarget ? deleteTarget.title : ""}
        confirmLabel={t("Suppr")}
        cancelLabel={t("Annuler")}
        pending={deletePending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
