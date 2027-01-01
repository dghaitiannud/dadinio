import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Crown,
  ExternalLink,
  Eye,
  FolderPlus,
  Heart,
  Image as ImageIcon,
  Images,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import {
  adminDeletePhoto,
  adminDeletePhotoCatalog,
  adminListPhotoCatalogs,
  adminListPhotos,
  adminUpdatePhoto,
  slugifyCatalogName,
  type AdminPhotoCatalog,
  type Photo,
} from "@/lib/admin-db";
import { recordAdminActivity } from "@/lib/admin-activity";
import { cn } from "@/lib/utils";
import { AddPhotoDialog, CreateCatalogDialog, EditPhotoDialog } from "./photo-dialogs";

type PhotoSubView = "catalogs" | "photos";
type AccessFilter = "all" | "vip" | "free" | "draft";

interface CatalogCardMetrics {
  id: string;
  slug: string;
  personName: string;
  coverUrl: string;
  isVip: boolean;
  published: boolean;
  isExplicit: boolean;
  photoCount: number;
  totalViews: number;
  totalLikes: number;
  rawCatalog?: AdminPhotoCatalog;
}

export function PhotosTab({ token }: { token: string }) {
  const { t } = useTranslation();

  const [subView, setSubView] = useState<PhotoSubView>("catalogs");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [catalogs, setCatalogs] = useState<AdminPhotoCatalog[]>([]);
  const [catalogsReady, setCatalogsReady] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [catalogFilter, setCatalogFilter] = useState<string>("all");
  const [accessFilter, setAccessFilter] = useState<AccessFilter>("all");

  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false);
  const [addPhotoOpen, setAddPhotoOpen] = useState(false);
  const [addDefaultCatalogId, setAddDefaultCatalogId] = useState<string>("none");
  const [editingPhoto, setEditingPhoto] = useState<Photo | null>(null);

  const [deletePhotoTarget, setDeletePhotoTarget] = useState<Photo | null>(null);
  const [deleteCatalogTarget, setDeleteCatalogTarget] = useState<AdminPhotoCatalog | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [photosResult, catalogsResult] = await Promise.all([
        adminListPhotos(),
        token
          ? adminListPhotoCatalogs(token).catch(() => ({
              tableReady: false,
              catalogs: [] as AdminPhotoCatalog[],
            }))
          : Promise.resolve({ tableReady: false, catalogs: [] as AdminPhotoCatalog[] }),
      ]);
      setPhotos(photosResult);
      setCatalogs(catalogsResult.catalogs);
      setCatalogsReady(catalogsResult.tableReady);
    } catch {
      toast.error(t("Erreur de chargement"));
    } finally {
      setIsLoading(false);
    }
  }, [token, t]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const catalogById = useMemo(() => {
    const map = new Map<string, AdminPhotoCatalog>();
    for (const c of catalogs) map.set(c.id, c);
    return map;
  }, [catalogs]);

  // Build unified catalog cards (explicit DB catalogs + virtual groups for legacy photos)
  const catalogCards = useMemo<CatalogCardMetrics[]>(() => {
    const map = new Map<string, CatalogCardMetrics>();

    for (const c of catalogs) {
      map.set(c.id, {
        id: c.id,
        slug: c.slug,
        personName: c.person_name,
        coverUrl: c.cover_image_url || c.avatar_url || "",
        isVip: Boolean(c.is_vip),
        published: c.published !== false,
        isExplicit: true,
        photoCount: 0,
        totalViews: 0,
        totalLikes: 0,
        rawCatalog: c,
      });
    }

    for (const p of photos) {
      const targetKey = p.catalogId && map.has(p.catalogId) ? p.catalogId : null;
      let entry = targetKey ? map.get(targetKey) : undefined;
      if (!entry) {
        const cleanName = (p.category || "Collection").replace(/\s+(19|20)\d{2}$/, "").trim() || "Collection";
        const slug = slugifyCatalogName(cleanName);
        const virtualKey = `virtual:${slug}`;
        entry = map.get(virtualKey);
        if (!entry) {
          entry = {
            id: virtualKey,
            slug,
            personName: cleanName,
            coverUrl: p.imageUrl || "",
            isVip: p.isVip,
            published: p.published,
            isExplicit: false,
            photoCount: 0,
            totalViews: 0,
            totalLikes: 0,
          };
          map.set(virtualKey, entry);
        }
      }

      entry.photoCount += 1;
      entry.totalViews += p.views || 0;
      entry.totalLikes += p.likesCount || 0;
      if (!entry.coverUrl && p.imageUrl) entry.coverUrl = p.imageUrl;
      if (p.isVip) entry.isVip = true;
    }

    return Array.from(map.values());
  }, [catalogs, photos]);

  const unlinkedCount = useMemo(
    () => photos.filter((p) => !p.catalogId && catalogs.length > 0).length,
    [photos, catalogs.length]
  );

  const filteredCatalogCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogCards.filter((c) => {
      if (accessFilter === "vip" && !c.isVip) return false;
      if (accessFilter === "free" && c.isVip) return false;
      if (accessFilter === "draft" && c.published) return false;
      if (q && !c.personName.toLowerCase().includes(q) && !c.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [catalogCards, searchQuery, accessFilter]);

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return photos
      .filter((p) => {
        if (catalogFilter === "unlinked" && p.catalogId) return false;
        if (catalogFilter.startsWith("virtual:")) {
          const slug = catalogFilter.slice("virtual:".length);
          const cleanName = (p.category || "Collection").replace(/\s+(19|20)\d{2}$/, "").trim();
          if (p.catalogId || slugifyCatalogName(cleanName) !== slug) return false;
        } else if (catalogFilter !== "all" && catalogFilter !== "unlinked" && p.catalogId !== catalogFilter) {
          return false;
        }
        if (accessFilter === "vip" && !p.isVip) return false;
        if (accessFilter === "free" && p.isVip) return false;
        if (accessFilter === "draft" && p.published) return false;
        if (q) {
          const linkedName = p.catalogId ? catalogById.get(p.catalogId)?.person_name || "" : "";
          const hay = `${p.title} ${p.category} ${linkedName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || b.createdAt.localeCompare(a.createdAt));
  }, [photos, searchQuery, catalogFilter, accessFilter, catalogById]);

  const openAddPhotoForCatalog = (catalogId: string) => {
    setAddDefaultCatalogId(catalogId);
    setAddPhotoOpen(true);
  };

  const openPhotosForCatalog = (catalogId: string) => {
    setCatalogFilter(catalogId);
    setSubView("photos");
  };

  const handleQuickToggle = async (
    photo: Photo,
    field: "isVip" | "published",
    nextValue: boolean
  ) => {
    setPhotos((prev) =>
      prev.map((item) => (item.id === photo.id ? { ...item, [field]: nextValue } : item))
    );
    try {
      await adminUpdatePhoto(photo.id, { [field]: nextValue });
      void recordAdminActivity(token, {
        action: `photo.toggle_${field}`,
        entityType: "photo",
        entityId: photo.id,
        summary: `${field === "isVip" ? "VIP" : "Publication"} mis à jour : ${photo.title}`,
        metadata: { [field]: nextValue },
      });
    } catch (err: any) {
      setPhotos((prev) =>
        prev.map((item) => (item.id === photo.id ? { ...item, [field]: !nextValue } : item))
      );
      toast.error(
        err?.code === "42501"
          ? t("photos.update_grant_missing", {
              defaultValue: "Permission UPDATE manquante. Exécutez supabase/05_admin_photos_grants.sql.",
            })
          : err?.message || t("Erreur")
      );
    }
  };

  const handleConfirmDeletePhoto = async () => {
    if (!deletePhotoTarget) return;
    setDeletePending(true);
    try {
      await adminDeletePhoto(deletePhotoTarget.id);
      setPhotos((prev) => prev.filter((p) => p.id !== deletePhotoTarget.id));
      void recordAdminActivity(token, {
        action: "photo.delete",
        entityType: "photo",
        entityId: deletePhotoTarget.id,
        summary: `Photo supprimée : ${deletePhotoTarget.title}`,
      });
      toast.success(t("photos.deleted_success", { defaultValue: "Photo supprimée définitivement" }));
      setDeletePhotoTarget(null);
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setDeletePending(false);
    }
  };

  const handleConfirmDeleteCatalog = async () => {
    if (!deleteCatalogTarget) return;
    setDeletePending(true);
    try {
      await adminDeletePhotoCatalog(token, deleteCatalogTarget.id);
      void recordAdminActivity(token, {
        action: "photo_catalog.delete",
        entityType: "photo_catalog",
        entityId: deleteCatalogTarget.id,
        summary: `Catalogue photo supprimé : ${deleteCatalogTarget.person_name}`,
      });
      toast.success(t("photos.catalog_deleted", { defaultValue: "Catalogue supprimé" }));
      setDeleteCatalogTarget(null);
      if (catalogFilter === deleteCatalogTarget.id) setCatalogFilter("all");
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setDeletePending(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Migration Hint Banners */}
      {!isLoading && !catalogsReady && (
        <div className="flex items-start gap-3 rounded-2xl border border-vip-border bg-vip-subtle px-4 py-3 text-xs text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-vip" />
          <p className="leading-relaxed">
            {t("photos.migration_notice", {
              defaultValue:
                "La table photo_catalogs n'est pas encore prête sur l'API. Les photos sont regroupées automatiquement par nom de personne. Exécutez supabase/05_admin_photos_grants.sql pour activer la gestion complète.",
            })}
          </p>
        </div>
      )}

      {!isLoading && catalogsReady && unlinkedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-1 px-4 py-3 text-xs">
          <span className="flex items-center gap-2 text-muted-foreground">
            <AlertTriangle className="h-4 w-4 shrink-0 text-vip" />
            {t("photos.unlinked_notice", {
              count: unlinkedCount,
              defaultValue: `${unlinkedCount} photo(s) ne sont pas encore liées explicitement à un catalogue.`,
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setCatalogFilter("unlinked");
              setSubView("photos");
            }}
            className="h-8 rounded-full px-3 text-xs"
          >
            {t("photos.show_unlinked", { defaultValue: "Afficher" })}
          </Button>
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <UnderlineTabs<PhotoSubView>
          ariaLabel={t("photos.home_section_title", { defaultValue: "Catalogues Photos" })}
          value={subView}
          onChange={setSubView}
          className="border-b-0"
          items={[
            {
              id: "catalogs",
              label: t("photos.tab_catalogs", { defaultValue: "Catalogues" }),
              icon: <Images className="h-4 w-4" />,
              badge: catalogCards.length || undefined,
            },
            {
              id: "photos",
              label: t("photos.tab_all_photos", { defaultValue: "Toutes les photos" }),
              icon: <ImageIcon className="h-4 w-4" />,
              badge: photos.length || undefined,
            },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!catalogsReady}
            onClick={() => setCatalogDialogOpen(true)}
            className="h-10 rounded-full px-4"
          >
            <FolderPlus className="mr-1.5 h-4 w-4" />
            {t("photos.new_catalog", { defaultValue: "Nouveau catalogue" })}
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() =>
              openAddPhotoForCatalog(
                catalogFilter !== "all" && catalogFilter !== "unlinked" && !catalogFilter.startsWith("virtual:")
                  ? catalogFilter
                  : catalogs[0]?.id || "none"
              )
            }
            className="h-10 rounded-full px-4"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {t("Ajouter une photo")}
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={
                subView === "catalogs"
                  ? t("photos.search_placeholder", { defaultValue: "Filtrer un catalogue..." })
                  : t("Rechercher par titre ou catégorie...")
              }
              className="h-9 rounded-full bg-surface-1 pl-10 pr-8 text-sm"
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

          {subView === "photos" && (
            <Select value={catalogFilter} onValueChange={setCatalogFilter}>
              <SelectTrigger className="h-9 w-full rounded-full bg-surface-1 text-xs sm:w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {t("photos.all_catalogs", { defaultValue: "Tous les catalogues" })}
                </SelectItem>
                {catalogCards.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.personName} ({c.photoCount})
                  </SelectItem>
                ))}
                {unlinkedCount > 0 && (
                  <SelectItem value="unlinked">
                    {t("photos.filter_unlinked", { defaultValue: "Non liées" })} ({unlinkedCount})
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="inline-flex w-fit items-center rounded-full border border-border bg-surface-1 p-0.5 text-xs">
          {(["all", "vip", "free", "draft"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setAccessFilter(f)}
              className={cn(
                "rounded-full px-3 py-1 font-medium transition-colors",
                accessFilter === f
                  ? "bg-surface-2 text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f === "all"
                ? t("photos.filter_all", { defaultValue: "Tous" })
                : f === "vip"
                  ? "VIP"
                  : f === "free"
                    ? t("photos.filter_free", { defaultValue: "Gratuit" })
                    : t("photos.filter_draft", { defaultValue: "Brouillon" })}
            </button>
          ))}
        </div>
      </div>

      {/* VIEW 1: CATALOGS GRID */}
      {subView === "catalogs" && (
        isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[340px] rounded-2xl" />
            ))}
          </div>
        ) : filteredCatalogCards.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface-1/40 py-16 text-center text-muted-foreground">
            <Images className="mb-3 h-9 w-9 opacity-30" strokeWidth={1.5} />
            <p className="text-sm">{t("photos.no_catalogs_yet", { defaultValue: "Aucun catalogue photo trouvé." })}</p>
            {catalogsReady && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCatalogDialogOpen(true)}
                className="mt-4 rounded-full"
              >
                <FolderPlus className="mr-1.5 h-4 w-4" />
                {t("photos.new_catalog", { defaultValue: "Nouveau catalogue" })}
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredCatalogCards.map((card) => (
              <div
                key={card.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface-1 transition-colors hover:border-border-strong"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-2">
                  {card.coverUrl ? (
                    <img
                      src={card.coverUrl}
                      alt={card.personName}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      <Images className="h-8 w-8 opacity-35" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                  <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                    {card.isVip && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-vip px-2 py-0.5 text-[10px] font-bold text-vip-foreground">
                        <Crown className="h-2.5 w-2.5" />
                        VIP
                      </span>
                    )}
                    {!card.isExplicit && (
                      <span className="rounded-full border border-white/20 bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm">
                        {t("photos.virtual_badge", { defaultValue: "Auto" })}
                      </span>
                    )}
                    {!card.published && (
                      <span className="rounded-full border border-white/20 bg-black/75 px-2 py-0.5 text-[10px] font-medium text-white/80 backdrop-blur-sm">
                        {t("photos.filter_draft", { defaultValue: "Brouillon" })}
                      </span>
                    )}
                  </div>

                  <div className="absolute inset-x-3 bottom-2.5 text-white">
                    <h3 className="truncate font-display text-base font-semibold leading-tight">
                      {card.personName}
                    </h3>
                    <p className="truncate font-mono text-[10px] text-white/75">/photos/{card.slug}</p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                  <div className="flex items-center gap-4 text-xs tabular-nums text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <Images className="h-3.5 w-3.5 text-muted-foreground" />
                      {card.photoCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5" />
                      {card.totalViews.toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5" />
                      {card.totalLikes.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="default"
                      onClick={() => openAddPhotoForCatalog(card.isExplicit ? card.id : "none")}
                      className="h-8 flex-1 rounded-full px-3 text-xs"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      {t("photos.add_short", { defaultValue: "Ajouter" })}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openPhotosForCatalog(card.id)}
                      className="h-8 rounded-full px-3 text-xs"
                    >
                      {t("photos.view_short", { defaultValue: "Voir" })}
                    </Button>
                    <a
                      href={`https://www.haitiannud.com/photos/${encodeURIComponent(card.slug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t("photos.open_public", { defaultValue: "Ouvrir sur le site" })}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    {card.rawCatalog && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteCatalogTarget(card.rawCatalog!)}
                        aria-label={`${t("Suppr")} ${card.personName}`}
                        className="h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* VIEW 2: ALL PHOTOS TABLE */}
      {subView === "photos" && (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
          <div className="max-h-[640px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10">
                <TableRow>
                  <TableHead className="w-16">{t("Aperçu")}</TableHead>
                  <TableHead>{t("common.title")}</TableHead>
                  <TableHead>{t("photos.tab_catalogs", { defaultValue: "Catalogue" })}</TableHead>
                  <TableHead className="w-16 text-center">#</TableHead>
                  <TableHead className="w-28">{t("photos.stats", { defaultValue: "Vues / Likes" })}</TableHead>
                  <TableHead className="w-20 text-center">VIP</TableHead>
                  <TableHead className="w-20 text-center">{t("Publier")}</TableHead>
                  <TableHead className="w-24 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={8}>
                        <Skeleton className="h-12 w-full rounded-xl" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filteredPhotos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-14 text-center text-muted-foreground">
                      <ImageIcon className="mx-auto mb-2.5 h-9 w-9 opacity-30" strokeWidth={1.5} />
                      <p className="text-sm">{t("Aucune photo disponible pour l'instant.")}</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPhotos.map((p) => {
                    const linkedCatalog = p.catalogId ? catalogById.get(p.catalogId) : undefined;
                    return (
                      <TableRow key={p.id}>
                        <TableCell>
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt=""
                              loading="lazy"
                              className="h-12 w-9 rounded-lg border border-border bg-surface-2 object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-9 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground">
                              <ImageIcon className="h-4 w-4 opacity-50" />
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[260px]">
                          <p className="truncate font-medium text-foreground">{p.title}</p>
                          {p.description && (
                            <p className="truncate text-xs text-muted-foreground">{p.description}</p>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-foreground">
                            {linkedCatalog ? linkedCatalog.person_name : p.category}
                          </span>
                        </TableCell>
                        <TableCell className="text-center font-mono text-xs tabular-nums text-muted-foreground">
                          {p.sortOrder || 0}
                        </TableCell>
                        <TableCell className="text-xs tabular-nums text-muted-foreground">
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex items-center gap-1">
                              <Eye className="h-3 w-3" />
                              {(p.views || 0).toLocaleString()}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Heart className="h-3 w-3" />
                              {(p.likesCount || 0).toLocaleString()}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={p.isVip}
                            onCheckedChange={(next) => void handleQuickToggle(p, "isVip", next)}
                            aria-label={`VIP ${p.title}`}
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={p.published}
                            onCheckedChange={(next) => void handleQuickToggle(p, "published", next)}
                            aria-label={`${t("Publier")} ${p.title}`}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setEditingPhoto(p)}
                              aria-label={`${t("Modifier")} ${p.title}`}
                              className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-surface-2 hover:text-foreground"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeletePhotoTarget(p)}
                              aria-label={`${t("Suppr")} ${p.title}`}
                              className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <CreateCatalogDialog
        open={catalogDialogOpen}
        onOpenChange={setCatalogDialogOpen}
        token={token}
        onCreated={async () => {
          await loadAll();
        }}
      />

      <AddPhotoDialog
        open={addPhotoOpen}
        onOpenChange={setAddPhotoOpen}
        token={token}
        catalogs={catalogs}
        photos={photos}
        defaultCatalogId={addDefaultCatalogId}
        onSaved={loadAll}
      />

      <EditPhotoDialog
        photo={editingPhoto}
        onOpenChange={(open) => {
          if (!open) setEditingPhoto(null);
        }}
        token={token}
        catalogs={catalogs}
        onSaved={loadAll}
      />

      <ConfirmDialog
        open={Boolean(deletePhotoTarget)}
        onOpenChange={(next) => {
          if (!next) setDeletePhotoTarget(null);
        }}
        title={t("Retirer cette photo ?")}
        description={deletePhotoTarget ? deletePhotoTarget.title : ""}
        confirmLabel={t("Suppr")}
        cancelLabel={t("Annuler")}
        pending={deletePending}
        onConfirm={handleConfirmDeletePhoto}
      />

      <ConfirmDialog
        open={Boolean(deleteCatalogTarget)}
        onOpenChange={(next) => {
          if (!next) setDeleteCatalogTarget(null);
        }}
        title={t("photos.delete_catalog_title", { defaultValue: "Supprimer ce catalogue ?" })}
        description={
          deleteCatalogTarget
            ? t("photos.delete_catalog_desc", {
                name: deleteCatalogTarget.person_name,
                defaultValue: `Le catalogue « ${deleteCatalogTarget.person_name} » sera supprimé. Les photos associées seront conservées sans catalogue.`,
              })
            : ""
        }
        confirmLabel={t("Suppr")}
        cancelLabel={t("Annuler")}
        pending={deletePending}
        onConfirm={handleConfirmDeleteCatalog}
      />
    </div>
  );
}
