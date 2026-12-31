import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Crown, FolderPlus, Image as ImageIcon, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { adminCreatePhoto, adminDeletePhoto, adminListPhotos, type Photo } from "@/lib/admin-db";
import { CURRENT_YEAR, YEARS } from "@/lib/admin-utils";
import { useAuth } from "@/lib/auth-context";

const API_BASE = "https://api.haitiannud.com";

interface AdminPhotoCatalog {
  id: string;
  slug: string;
  person_name: string;
  cover_image_url: string | null;
  is_vip: boolean;
  published: boolean;
}

export function PhotosTab() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [catalogs, setCatalogs] = useState<AdminPhotoCatalog[]>([]);
  const [catalogsReady, setCatalogsReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [open, setOpen] = useState(false);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [contentType, setContentType] = useState("");
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("none");
  const [year, setYear] = useState(String(CURRENT_YEAR));
  const [formData, setFormData] = useState({ title: "", description: "", imageUrl: "", isVip: false, published: true });
  const [catalogForm, setCatalogForm] = useState({ personName: "", bio: "", coverImageUrl: "", isVip: false });
  const [createPending, setCreatePending] = useState(false);
  const [catalogPending, setCatalogPending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Photo | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const buildCategory = () => {
    const chosenCatalog = catalogs.find((c) => c.id === selectedCatalogId);
    if (chosenCatalog) return chosenCatalog.person_name;
    return `${contentType.trim()} ${year}`.trim();
  };

  useEffect(() => {
    void loadPhotos();
    void loadCatalogs();
  }, [session?.access_token]);

  const loadPhotos = async () => {
    try {
      const p = await adminListPhotos();
      setPhotos(p);
    } catch {
      toast.error(t("Erreur de chargement"));
    }
  };

  const loadCatalogs = async () => {
    if (!session?.access_token) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/photo-catalogs`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setCatalogsReady(Boolean(data.tableReady));
        setCatalogs(Array.isArray(data.catalogs) ? data.catalogs : []);
      }
    } catch {
      // ignore if endpoint not deployed yet
    }
  };

  const handleCreateCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.access_token || !catalogForm.personName.trim()) return;
    setCatalogPending(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/photo-catalogs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(catalogForm),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error || t("Erreur"));
      toast.success(t("photos.catalog_created", { defaultValue: "Catalogue créé" }));
      setCatalogForm({ personName: "", bio: "", coverImageUrl: "", isVip: false });
      setCatalogModalOpen(false);
      await loadCatalogs();
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setCatalogPending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatePending(true);
    try {
      await adminCreatePhoto({
        ...formData,
        category: buildCategory(),
        catalogId: selectedCatalogId !== "none" ? selectedCatalogId : undefined,
      });
      toast.success(t("Photo ajoutée !"));
      setOpen(false);
      setFormData({ title: "", description: "", imageUrl: "", isVip: false, published: true });
      setSelectedCatalogId("none");
      await loadPhotos();
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setCreatePending(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletePending(true);
    try {
      await adminDeletePhoto(deleteTarget.id);
      setPhotos((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast.success(t("Photo archivée"));
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setDeletePending(false);
    }
  };

  const filteredPhotos = searchQuery.trim()
    ? photos.filter(
        (p) =>
          p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.category.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : photos;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

        <div className="flex flex-wrap items-center gap-2">
          {catalogsReady && (
            <Dialog open={catalogModalOpen} onOpenChange={setCatalogModalOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="h-10 rounded-full px-4">
                  <FolderPlus className="mr-1.5 h-4 w-4" />
                  {t("photos.new_catalog", { defaultValue: "Nouveau catalogue" })}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg rounded-2xl border-border bg-popover">
                <DialogHeader>
                  <DialogTitle>{t("photos.new_catalog_title", { defaultValue: "Nouveau catalogue modèle" })}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateCatalog} className="space-y-4 pt-1">
                  <div className="space-y-1.5">
                    <Label htmlFor="cat-person">{t("photos.person_name", { defaultValue: "Nom de la personne (ex. Dafca)" })}</Label>
                    <Input
                      id="cat-person"
                      required
                      value={catalogForm.personName}
                      onChange={(e) => setCatalogForm({ ...catalogForm, personName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cat-cover">{t("photos.cover_url", { defaultValue: "URL image de couverture (optionnel)" })}</Label>
                    <Input
                      id="cat-cover"
                      type="url"
                      value={catalogForm.coverImageUrl}
                      onChange={(e) => setCatalogForm({ ...catalogForm, coverImageUrl: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cat-bio">{t("Description")}</Label>
                    <Textarea
                      id="cat-bio"
                      rows={3}
                      value={catalogForm.bio}
                      onChange={(e) => setCatalogForm({ ...catalogForm, bio: e.target.value })}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="cat-vip"
                      checked={catalogForm.isVip}
                      onCheckedChange={(c) => setCatalogForm({ ...catalogForm, isVip: c })}
                    />
                    <Label htmlFor="cat-vip">VIP</Label>
                  </div>
                  <Button type="submit" disabled={catalogPending} className="h-11 w-full rounded-xl">
                    {catalogPending ? t("Envoi...") : t("Ajouter")}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button type="button" size="sm" className="h-10 rounded-full px-4">
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Ajouter une photo")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl rounded-2xl border-border bg-popover">
              <DialogHeader>
                <DialogTitle>{t("Nouvelle Photo")}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 pt-1">
                <div className="space-y-1.5">
                  <Label htmlFor="photo-title">{t("Titre")}</Label>
                  <Input
                    id="photo-title"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>

                {catalogs.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>{t("photos.assign_catalog", { defaultValue: "Catalogue (Personne)" })}</Label>
                    <Select value={selectedCatalogId} onValueChange={setSelectedCatalogId}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t("photos.no_catalog", { defaultValue: "Aucun (utiliser la catégorie)" })}</SelectItem>
                        {catalogs.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.person_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {selectedCatalogId === "none" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="photo-cat">{t("common.category")}</Label>
                      <Input
                        id="photo-cat"
                        required
                        value={contentType}
                        onChange={(e) => setContentType(e.target.value)}
                        placeholder="Ex: Dafca"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>{t("Année")}</Label>
                      <Select value={year} onValueChange={setYear}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {YEARS.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="photo-desc">{t("Description")}</Label>
                  <Textarea
                    id="photo-desc"
                    required
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="photo-url">{t("URL de la Photo")}</Label>
                  <Input
                    id="photo-url"
                    required
                    type="url"
                    value={formData.imageUrl}
                    onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                  />
                </div>
                <div className="flex gap-6 pt-1">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="photo-vip"
                      checked={formData.isVip}
                      onCheckedChange={(c) => setFormData({ ...formData, isVip: c })}
                    />
                    <Label htmlFor="photo-vip">VIP</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="photo-pub"
                      checked={formData.published}
                      onCheckedChange={(c) => setFormData({ ...formData, published: c })}
                    />
                    <Label htmlFor="photo-pub">{t("Publier")}</Label>
                  </div>
                </div>
                <Button type="submit" disabled={createPending} className="h-11 w-full rounded-xl">
                  {createPending ? t("Envoi...") : t("Ajouter")}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
        <div className="max-h-[620px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10">
              <TableRow>
                <TableHead className="w-20">{t("Aperçu")}</TableHead>
                <TableHead>{t("common.title")}</TableHead>
                <TableHead>{t("common.category")}</TableHead>
                <TableHead className="w-24">{t("Vues")}</TableHead>
                <TableHead className="w-24">{t("common.vip")}</TableHead>
                <TableHead className="w-16 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPhotos.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-14 text-center text-muted-foreground">
                    <ImageIcon className="mx-auto mb-2.5 h-9 w-9 opacity-30" strokeWidth={1.5} />
                    <p className="text-sm">{t("Aucune photo disponible pour l'instant.")}</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredPhotos.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <img src={p.imageUrl} alt="" className="h-10 w-10 rounded-lg border border-border object-cover bg-surface-2" />
                    </TableCell>
                    <TableCell className="font-medium text-foreground">{p.title}</TableCell>
                    <TableCell>
                      <span className="inline-flex rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-foreground">
                        {p.category}
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">{(p.views || 0).toLocaleString()}</TableCell>
                    <TableCell>
                      {p.isVip ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-vip-border bg-vip-subtle px-2.5 py-0.5 text-[11px] font-semibold text-vip">
                          <Crown className="h-3 w-3" />
                          VIP
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">{t("Non")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(p)}
                        aria-label={`${t("Suppr")} ${p.title}`}
                        className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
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
        title={t("Retirer cette photo ?")}
        description={deleteTarget ? deleteTarget.title : ""}
        confirmLabel={t("Suppr")}
        cancelLabel={t("Annuler")}
        pending={deletePending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
