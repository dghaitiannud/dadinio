import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Crown,
  Image as ImageIcon,
  Layers,
  Loader2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  adminCreatePhoto,
  adminCreatePhotoCatalog,
  adminUpdatePhoto,
  isValidImageUrl,
  slugifyCatalogName,
  type AdminPhotoCatalog,
  type Photo,
} from "@/lib/admin-db";
import { recordAdminActivity } from "@/lib/admin-activity";
import { cn } from "@/lib/utils";

/* ============================================================================
 * Live Image Preview Helper (3:4 Deck Aspect Ratio)
 * ========================================================================== */

export function PhotoPreviewBox({
  url,
  alt = "",
  className,
  badge,
}: {
  url: string;
  alt?: string;
  className?: string;
  badge?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const valid = isValidImageUrl(url);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  return (
    <div
      className={cn(
        "relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface-2",
        className
      )}
    >
      {valid && !failed ? (
        <img
          src={url.trim()}
          alt={alt}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center px-3 text-center text-muted-foreground">
          {failed ? (
            <>
              <AlertTriangle className="mb-1.5 h-6 w-6 text-destructive" />
              <span className="text-[11px] font-medium text-destructive">
                {t("photos.preview_error", { defaultValue: "Image inaccessible" })}
              </span>
            </>
          ) : (
            <>
              <ImageIcon className="mb-1.5 h-7 w-7 opacity-40" strokeWidth={1.5} />
              <span className="text-[11px]">
                {t("photos.preview_placeholder", { defaultValue: "Aperçu 3:4" })}
              </span>
            </>
          )}
        </div>
      )}
      {badge}
    </div>
  );
}

/* ============================================================================
 * 1. Create Catalog Dialog
 * ========================================================================== */

export function CreateCatalogDialog({
  open,
  onOpenChange,
  token,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  onCreated: (catalog: AdminPhotoCatalog) => void;
}) {
  const { t } = useTranslation();
  const [personName, setPersonName] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");
  const [isVip, setIsVip] = useState(false);
  const [published, setPublished] = useState(true);
  const [pending, setPending] = useState(false);

  const effectiveSlug = slugTouched
    ? slugifyCatalogName(customSlug)
    : personName.trim()
      ? slugifyCatalogName(personName)
      : "";

  const reset = () => {
    setPersonName("");
    setCustomSlug("");
    setSlugTouched(false);
    setCoverImageUrl("");
    setAvatarUrl("");
    setBio("");
    setIsVip(false);
    setPublished(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = personName.trim();
    if (!trimmedName) return;
    if (coverImageUrl.trim() && !isValidImageUrl(coverImageUrl)) {
      toast.error(t("photos.invalid_url", { defaultValue: "URL d'image invalide (http/https requis)." }));
      return;
    }
    if (avatarUrl.trim() && !isValidImageUrl(avatarUrl)) {
      toast.error(t("photos.invalid_url", { defaultValue: "URL d'image invalide (http/https requis)." }));
      return;
    }

    setPending(true);
    try {
      const created = await adminCreatePhotoCatalog(token, {
        personName: trimmedName,
        slug: effectiveSlug || undefined,
        coverImageUrl: coverImageUrl.trim() || undefined,
        avatarUrl: avatarUrl.trim() || undefined,
        bio: bio.trim() || undefined,
        isVip,
        published,
      });

      void recordAdminActivity(token, {
        action: "photo_catalog.create",
        entityType: "photo_catalog",
        entityId: created.id,
        summary: `Catalogue photo créé : ${created.person_name} (/photos/${created.slug})`,
        metadata: { slug: created.slug, isVip, published },
      });

      toast.success(t("photos.catalog_created", { defaultValue: "Catalogue créé" }));
      reset();
      onOpenChange(false);
      onCreated(created);
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto rounded-2xl border-border bg-popover">
        <DialogHeader>
          <DialogTitle>{t("photos.new_catalog_title", { defaultValue: "Nouveau catalogue modèle" })}</DialogTitle>
          <DialogDescription className="text-xs">
            {t("photos.new_catalog_desc", {
              defaultValue: "Regroupe les photos d'une même personne dans un deck interactif dédié.",
            })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 pt-2 md:grid-cols-[190px_minmax(0,1fr)]">
          {/* Live Card Preview */}
          <div className="mx-auto w-full max-w-[190px] space-y-2 md:mx-0">
            <PhotoPreviewBox
              url={coverImageUrl || avatarUrl}
              alt={personName}
              badge={
                <>
                  {isVip && (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-vip px-2 py-0.5 text-[10px] font-bold text-vip-foreground">
                      <Crown className="h-2.5 w-2.5" />
                      VIP
                    </span>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent p-3 text-white">
                    <p className="truncate text-sm font-semibold">{personName || "Modèle"}</p>
                    <p className="truncate font-mono text-[10px] text-white/70">
                      /photos/{effectiveSlug || "..."}
                    </p>
                  </div>
                </>
              }
            />
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-person" className="text-xs font-medium">
                {t("photos.person_name", { defaultValue: "Nom de la personne (ex. Dafca)" })}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                id="cat-person"
                required
                placeholder="Ex: Dafca"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-slug" className="text-xs font-medium">
                {t("photos.catalog_slug", { defaultValue: "Identifiant URL (slug)" })}
              </Label>
              <div className="flex items-center overflow-hidden rounded-lg border border-input bg-surface-1 focus-within:ring-1 focus-within:ring-ring">
                <span className="border-r border-border bg-surface-2 px-3 py-2 font-mono text-xs text-muted-foreground">
                  /photos/
                </span>
                <input
                  id="cat-slug"
                  value={slugTouched ? customSlug : effectiveSlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setCustomSlug(e.target.value);
                  }}
                  placeholder="dafca"
                  className="h-9 w-full bg-transparent px-3 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground/60"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-cover" className="text-xs font-medium">
                {t("photos.cover_url", { defaultValue: "URL image de couverture (optionnel)" })}
              </Label>
              <Input
                id="cat-cover"
                type="url"
                placeholder="https://..."
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-avatar" className="text-xs font-medium">
                {t("photos.avatar_url", { defaultValue: "URL photo de profil (optionnel)" })}
              </Label>
              <Input
                id="cat-avatar"
                type="url"
                placeholder="https://..."
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="cat-bio" className="text-xs font-medium">
                  {t("Description")}
                </Label>
                <span className="text-[11px] tabular-nums text-muted-foreground">{bio.length}/400</span>
              </div>
              <Textarea
                id="cat-bio"
                rows={2}
                maxLength={400}
                placeholder={t("photos.bio_placeholder", { defaultValue: "Courte présentation du modèle..." })}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <div className="flex items-center gap-2">
                <Switch id="cat-vip" checked={isVip} onCheckedChange={setIsVip} />
                <Label htmlFor="cat-vip" className="text-xs font-medium">
                  {t("photos.catalog_vip", { defaultValue: "Catalogue VIP" })}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="cat-pub" checked={published} onCheckedChange={setPublished} />
                <Label htmlFor="cat-pub" className="text-xs font-medium">
                  {t("Publier")}
                </Label>
              </div>
            </div>

            <Button type="submit" disabled={pending || !personName.trim()} className="h-10 w-full rounded-xl">
              {pending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("Envoi...")}
                </>
              ) : (
                t("photos.create_catalog_btn", { defaultValue: "Créer le catalogue" })
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 2. Add Photo(s) Dialog (Single + Multi-URL Batch Import)
 * ========================================================================== */

type AddMode = "single" | "batch";

export function AddPhotoDialog({
  open,
  onOpenChange,
  token,
  catalogs,
  photos,
  defaultCatalogId = "none",
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  catalogs: AdminPhotoCatalog[];
  photos: Photo[];
  defaultCatalogId?: string;
  onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<AddMode>("single");
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>(defaultCatalogId);
  const [customPersonName, setCustomPersonName] = useState("");

  // Single photo fields
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");

  // Batch fields
  const [batchRaw, setBatchRaw] = useState("");
  const [batchPrefix, setBatchPrefix] = useState("");
  const [batchStartOrder, setBatchStartOrder] = useState("1");
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);

  // Shared flags
  const [isVip, setIsVip] = useState(false);
  const [published, setPublished] = useState(true);
  const [pending, setPending] = useState(false);

  const chosenCatalog = useMemo(
    () => catalogs.find((c) => c.id === selectedCatalogId) || null,
    [catalogs, selectedCatalogId]
  );

  // Sync default catalog & suggested sort order when opening dialog
  useEffect(() => {
    if (!open) return;
    setSelectedCatalogId(defaultCatalogId);
    const cat = catalogs.find((c) => c.id === defaultCatalogId);
    if (cat) {
      setIsVip(Boolean(cat.is_vip));
      const existingCount = photos.filter((p) => p.catalogId === cat.id).length;
      const maxOrder = photos
        .filter((p) => p.catalogId === cat.id)
        .reduce((max, p) => Math.max(max, p.sortOrder || 0), 0);
      const nextOrder = existingCount > 0 ? maxOrder + 1 : 1;
      setSortOrder(String(nextOrder));
      setBatchStartOrder(String(nextOrder));
    } else {
      setIsVip(false);
      setSortOrder("0");
      setBatchStartOrder("1");
    }
  }, [open, defaultCatalogId, catalogs, photos]);

  const handleCatalogChange = (value: string) => {
    setSelectedCatalogId(value);
    const cat = catalogs.find((c) => c.id === value);
    if (cat) {
      setIsVip(Boolean(cat.is_vip));
      const existing = photos.filter((p) => p.catalogId === cat.id);
      const nextOrder = existing.length > 0 ? Math.max(...existing.map((p) => p.sortOrder || 0)) + 1 : 1;
      setSortOrder(String(nextOrder));
      setBatchStartOrder(String(nextOrder));
    }
  };

  const batchUrls = useMemo(() => {
    const lines = batchRaw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const seen = new Set<string>();
    const valid: string[] = [];
    const invalid: string[] = [];
    for (const line of lines) {
      if (!isValidImageUrl(line)) {
        invalid.push(line);
        continue;
      }
      if (!seen.has(line)) {
        seen.add(line);
        valid.push(line);
      }
    }
    return { valid, invalid };
  }, [batchRaw]);

  const removeBatchUrl = (urlToRemove: string) => {
    setBatchRaw((prev) =>
      prev
        .split(/\r?\n/)
        .filter((line) => line.trim() !== urlToRemove)
        .join("\n")
    );
  };

  const resolvedCategory = chosenCatalog ? chosenCatalog.person_name : customPersonName.trim();

  const reset = () => {
    setMode("single");
    setCustomPersonName("");
    setTitle("");
    setDescription("");
    setImageUrl("");
    setBatchRaw("");
    setBatchPrefix("");
    setBatchProgress(null);
    setIsVip(false);
    setPublished(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedCategory) {
      toast.error(
        t("photos.person_required", {
          defaultValue: "Sélectionnez un catalogue ou indiquez le nom du modèle.",
        })
      );
      return;
    }

    setPending(true);
    try {
      if (mode === "single") {
        if (!isValidImageUrl(imageUrl)) {
          toast.error(t("photos.invalid_url", { defaultValue: "URL d'image invalide (http/https requis)." }));
          return;
        }
        const computedOrder = Math.max(0, parseInt(sortOrder, 10) || 0);
        const computedTitle = title.trim() || `${resolvedCategory} #${computedOrder || 1}`;

        const result = await adminCreatePhoto({
          title: computedTitle,
          description: description.trim(),
          imageUrl: imageUrl.trim(),
          category: resolvedCategory,
          isVip,
          published,
          catalogId: chosenCatalog?.id ?? null,
          sortOrder: computedOrder,
        });

        void recordAdminActivity(token, {
          action: "photo.create",
          entityType: "photo",
          summary: `Photo ajoutée : ${computedTitle} (${resolvedCategory})`,
          metadata: {
            catalogId: chosenCatalog?.id ?? null,
            catalogLinked: result.catalogLinked,
            isVip,
            published,
          },
        });

        if (chosenCatalog && !result.catalogLinked) {
          toast.warning(
            t("photos.saved_without_catalog_fk", {
              defaultValue:
                "Photo enregistrée, mais exécutez supabase/05_admin_photos_grants.sql pour activer la liaison catalog_id.",
            }),
            { duration: 7000 }
          );
        } else {
          toast.success(t("Photo ajoutée !"));
        }
      } else {
        if (batchUrls.valid.length === 0) {
          toast.error(
            t("photos.batch_empty", { defaultValue: "Ajoutez au moins une URL d'image valide." })
          );
          return;
        }

        const start = Math.max(0, parseInt(batchStartOrder, 10) || 1);
        const baseLabel = batchPrefix.trim() || resolvedCategory;
        let successCount = 0;
        let fallbackTriggered = false;

        setBatchProgress({ done: 0, total: batchUrls.valid.length });

        for (let i = 0; i < batchUrls.valid.length; i += 1) {
          const url = batchUrls.valid[i];
          const num = start + i;
          const label = `${baseLabel} ${String(num).padStart(2, "0")}`;
          try {
            const result = await adminCreatePhoto({
              title: label,
              description: "",
              imageUrl: url,
              category: resolvedCategory,
              isVip,
              published,
              catalogId: chosenCatalog?.id ?? null,
              sortOrder: num,
            });
            successCount += 1;
            if (chosenCatalog && !result.catalogLinked) fallbackTriggered = true;
          } catch (err) {
            console.error("Batch photo insert error:", err);
          }
          setBatchProgress({ done: i + 1, total: batchUrls.valid.length });
        }

        void recordAdminActivity(token, {
          action: "photo.bulk_create",
          entityType: "photo_catalog",
          entityId: chosenCatalog?.id ?? null,
          summary: `Import groupé : ${successCount}/${batchUrls.valid.length} photo(s) ajoutée(s) (${resolvedCategory})`,
          metadata: { successCount, total: batchUrls.valid.length, isVip, published },
        });

        if (successCount === 0) {
          throw new Error(t("photos.batch_failed", { defaultValue: "Aucune photo n'a pu être ajoutée." }));
        }
        if (fallbackTriggered) {
          toast.warning(
            t("photos.batch_saved_warning", {
              done: successCount,
              total: batchUrls.valid.length,
              defaultValue: `${successCount}/${batchUrls.valid.length} ajoutées. Exécutez 05_admin_photos_grants.sql pour la liaison catalog_id.`,
            }),
            { duration: 7000 }
          );
        } else {
          toast.success(
            t("photos.batch_success", {
              done: successCount,
              total: batchUrls.valid.length,
              defaultValue: `${successCount}/${batchUrls.valid.length} photo(s) ajoutée(s).`,
            })
          );
        }
      }

      reset();
      onOpenChange(false);
      await onSaved();
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setPending(false);
      setBatchProgress(null);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          onOpenChange(next);
          if (!next) reset();
        }
      }}
    >
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto rounded-2xl border-border bg-popover">
        <DialogHeader>
          <DialogTitle>
            {mode === "batch"
              ? t("photos.batch_title", { defaultValue: "Import groupé de photos" })
              : t("Nouvelle Photo")}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t("photos.add_dialog_desc", {
              defaultValue: "Assignez chaque photo à un catalogue modèle pour alimenter le swipe deck 3:4.",
            })}
          </DialogDescription>
        </DialogHeader>

        {/* Mode Switcher */}
        <div className="inline-flex w-fit items-center rounded-full border border-border bg-surface-1 p-1">
          {(["single", "batch"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                mode === m
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {m === "single" ? <ImageIcon className="h-3.5 w-3.5" /> : <Layers className="h-3.5 w-3.5" />}
              {m === "single"
                ? t("photos.mode_single", { defaultValue: "Photo unique" })
                : t("photos.mode_batch", { defaultValue: "Ajout groupé (URLs)" })}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Shared Catalog Assignment */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                {t("photos.assign_catalog", { defaultValue: "Catalogue (Personne)" })}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Select value={selectedCatalogId} onValueChange={handleCatalogChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {catalogs.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.person_name} {c.is_vip ? "· VIP" : ""}
                    </SelectItem>
                  ))}
                  <SelectItem value="none">
                    {t("photos.new_person_inline", { defaultValue: "Autre / Nom libre" })}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {selectedCatalogId === "none" ? (
              <div className="space-y-1.5">
                <Label htmlFor="photo-person-inline" className="text-xs font-medium">
                  {t("photos.person_name", { defaultValue: "Nom de la personne (ex. Dafca)" })}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="photo-person-inline"
                  required
                  placeholder="Ex: Dafca"
                  value={customPersonName}
                  onChange={(e) => setCustomPersonName(e.target.value)}
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor={mode === "single" ? "photo-order" : "batch-start-order"} className="text-xs font-medium">
                  {mode === "single"
                    ? t("photos.sort_order", { defaultValue: "Ordre dans le deck" })
                    : t("photos.batch_start_order", { defaultValue: "Numéro de départ" })}
                </Label>
                <Input
                  id={mode === "single" ? "photo-order" : "batch-start-order"}
                  type="number"
                  min={0}
                  value={mode === "single" ? sortOrder : batchStartOrder}
                  onChange={(e) =>
                    mode === "single"
                      ? setSortOrder(e.target.value)
                      : setBatchStartOrder(e.target.value)
                  }
                />
              </div>
            )}
          </div>

          {mode === "single" ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-[190px_minmax(0,1fr)]">
              <div className="mx-auto w-full max-w-[190px] md:mx-0">
                <PhotoPreviewBox
                  url={imageUrl}
                  alt={title || resolvedCategory}
                  badge={
                    isVip ? (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-vip px-2 py-0.5 text-[10px] font-bold text-vip-foreground">
                        <Crown className="h-2.5 w-2.5" />
                        VIP
                      </span>
                    ) : undefined
                  }
                />
              </div>

              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="photo-url" className="text-xs font-medium">
                    {t("URL de la Photo")} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="photo-url"
                    required
                    type="url"
                    placeholder="https://..."
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="photo-title" className="text-xs font-medium">
                    {t("Titre")}{" "}
                    <span className="font-normal text-muted-foreground">{t("(optionnelle)")}</span>
                  </Label>
                  <Input
                    id="photo-title"
                    placeholder={
                      resolvedCategory
                        ? `${resolvedCategory} #${parseInt(sortOrder, 10) || 1}`
                        : "Ex: Portrait studio"
                    }
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="photo-desc" className="text-xs font-medium">
                    {t("Description")}{" "}
                    <span className="font-normal text-muted-foreground">{t("(optionnelle)")}</span>
                  </Label>
                  <Textarea
                    id="photo-desc"
                    rows={3}
                    placeholder={t("photos.desc_placeholder", { defaultValue: "Légende optionnelle..." })}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="batch-prefix" className="text-xs font-medium">
                  {t("photos.batch_prefix", { defaultValue: "Préfixe de titre (optionnel)" })}
                </Label>
                <Input
                  id="batch-prefix"
                  placeholder={resolvedCategory || "Ex: Dafca Studio"}
                  value={batchPrefix}
                  onChange={(e) => setBatchPrefix(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="batch-urls" className="text-xs font-medium">
                    {t("photos.batch_urls_label", { defaultValue: "URLs des photos (une par ligne)" })}{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {t("photos.batch_detected", {
                      count: batchUrls.valid.length,
                      defaultValue: `${batchUrls.valid.length} valide(s)`,
                    })}
                  </span>
                </div>
                <Textarea
                  id="batch-urls"
                  rows={5}
                  required
                  placeholder={"https://exemple.com/photo-1.jpg\nhttps://exemple.com/photo-2.jpg\nhttps://exemple.com/photo-3.jpg"}
                  className="font-mono text-xs"
                  value={batchRaw}
                  onChange={(e) => setBatchRaw(e.target.value)}
                />
                {batchUrls.invalid.length > 0 && (
                  <p className="text-[11px] text-destructive">
                    {t("photos.batch_invalid_lines", {
                      count: batchUrls.invalid.length,
                      defaultValue: `${batchUrls.invalid.length} ligne(s) ignorée(s) (URL invalide).`,
                    })}
                  </p>
                )}
              </div>

              {batchUrls.valid.length > 0 && (
                <div className="grid max-h-[200px] grid-cols-4 gap-2.5 overflow-y-auto rounded-2xl border border-border bg-surface-1 p-3 sm:grid-cols-6">
                  {batchUrls.valid.map((url, idx) => (
                    <div key={url} className="group relative">
                      <PhotoPreviewBox url={url} alt={`#${idx + 1}`} className="rounded-xl" />
                      <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1 font-mono text-[10px] font-semibold text-white">
                        {String((parseInt(batchStartOrder, 10) || 1) + idx).padStart(2, "0")}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeBatchUrl(url)}
                        aria-label={t("Retirer")}
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white opacity-90 transition-opacity hover:bg-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {batchProgress && (
                <div className="space-y-1.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-200"
                      style={{ width: `${Math.round((batchProgress.done / batchProgress.total) * 100)}%` }}
                    />
                  </div>
                  <p className="text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                    {batchProgress.done}/{batchProgress.total}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Shared Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch id="photo-vip" checked={isVip} onCheckedChange={setIsVip} />
                <Label htmlFor="photo-vip" className="text-xs font-medium">
                  VIP
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="photo-pub" checked={published} onCheckedChange={setPublished} />
                <Label htmlFor="photo-pub" className="text-xs font-medium">
                  {t("Publier")}
                </Label>
              </div>
            </div>

            <Button type="submit" disabled={pending} className="h-10 min-w-[160px] rounded-full px-6">
              {pending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("Envoi...")}
                </>
              ) : mode === "batch" ? (
                t("photos.batch_submit", {
                  count: batchUrls.valid.length,
                  defaultValue: `Importer ${batchUrls.valid.length} photo(s)`,
                })
              ) : (
                t("Ajouter")
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================================
 * 3. Edit Photo Dialog
 * ========================================================================== */

export function EditPhotoDialog({
  photo,
  onOpenChange,
  token,
  catalogs,
  onSaved,
}: {
  photo: Photo | null;
  onOpenChange: (open: boolean) => void;
  token: string;
  catalogs: AdminPhotoCatalog[];
  onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [catalogId, setCatalogId] = useState<string>("none");
  const [category, setCategory] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isVip, setIsVip] = useState(false);
  const [published, setPublished] = useState(true);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!photo) return;
    setTitle(photo.title);
    setDescription(photo.description);
    setImageUrl(photo.imageUrl);
    setCatalogId(photo.catalogId || "none");
    setCategory(photo.category);
    setSortOrder(String(photo.sortOrder || 0));
    setIsVip(photo.isVip);
    setPublished(photo.published);
  }, [photo]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) return;
    if (!isValidImageUrl(imageUrl)) {
      toast.error(t("photos.invalid_url", { defaultValue: "URL d'image invalide (http/https requis)." }));
      return;
    }

    const chosen = catalogs.find((c) => c.id === catalogId) || null;
    const nextCategory = chosen ? chosen.person_name : category.trim() || "Collection";
    setPending(true);
    try {
      const result = await adminUpdatePhoto(photo.id, {
        title: title.trim() || nextCategory,
        description: description.trim(),
        imageUrl: imageUrl.trim(),
        category: nextCategory,
        catalogId: chosen ? chosen.id : null,
        sortOrder: Math.max(0, parseInt(sortOrder, 10) || 0),
        isVip,
        published,
      });

      void recordAdminActivity(token, {
        action: "photo.update",
        entityType: "photo",
        entityId: photo.id,
        summary: `Photo modifiée : ${title.trim() || photo.title}`,
        metadata: { catalogId: chosen?.id ?? null, isVip, published },
      });

      if (chosen && !result.catalogLinked) {
        toast.warning(
          t("photos.saved_without_catalog_fk", {
            defaultValue:
              "Modifications enregistrées, mais exécutez supabase/05_admin_photos_grants.sql pour la liaison catalog_id.",
          }),
          { duration: 7000 }
        );
      } else {
        toast.success(t("Modifications enregistrées"));
      }
      onOpenChange(false);
      await onSaved();
    } catch (err: any) {
      toast.error(
        err?.code === "42501"
          ? t("photos.update_grant_missing", {
              defaultValue: "Permission UPDATE manquante. Exécutez supabase/05_admin_photos_grants.sql.",
            })
          : err?.message || t("Erreur")
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={Boolean(photo)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto rounded-2xl border-border bg-popover">
        <DialogHeader>
          <DialogTitle>{t("photos.edit_title", { defaultValue: "Modifier la photo" })}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="grid grid-cols-1 gap-5 pt-2 md:grid-cols-[180px_minmax(0,1fr)]">
          <div className="mx-auto w-full max-w-[180px] md:mx-0">
            <PhotoPreviewBox url={imageUrl} alt={title} />
          </div>

          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="edit-photo-title" className="text-xs font-medium">
                {t("Titre")}
              </Label>
              <Input
                id="edit-photo-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  {t("photos.assign_catalog", { defaultValue: "Catalogue (Personne)" })}
                </Label>
                <Select value={catalogId} onValueChange={setCatalogId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {catalogs.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.person_name}
                      </SelectItem>
                    ))}
                    <SelectItem value="none">
                      {t("photos.no_catalog_simple", { defaultValue: "Aucun catalogue" })}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-photo-order" className="text-xs font-medium">
                  {t("photos.sort_order", { defaultValue: "Ordre dans le deck" })}
                </Label>
                <Input
                  id="edit-photo-order"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </div>
            </div>

            {catalogId === "none" && (
              <div className="space-y-1.5">
                <Label htmlFor="edit-photo-cat" className="text-xs font-medium">
                  {t("photos.person_name", { defaultValue: "Nom de la personne (ex. Dafca)" })}
                </Label>
                <Input
                  id="edit-photo-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit-photo-url" className="text-xs font-medium">
                {t("URL de la Photo")}
              </Label>
              <Input
                id="edit-photo-url"
                type="url"
                required
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-photo-desc" className="text-xs font-medium">
                {t("Description")}
              </Label>
              <Textarea
                id="edit-photo-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <div className="flex items-center gap-2">
                <Switch id="edit-photo-vip" checked={isVip} onCheckedChange={setIsVip} />
                <Label htmlFor="edit-photo-vip" className="text-xs font-medium">VIP</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="edit-photo-pub" checked={published} onCheckedChange={setPublished} />
                <Label htmlFor="edit-photo-pub" className="text-xs font-medium">{t("Publier")}</Label>
              </div>
            </div>

            <Button type="submit" disabled={pending} className="h-10 w-full rounded-xl">
              {pending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("Envoi...")}
                </>
              ) : (
                t("Enregistrer")
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
