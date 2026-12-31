import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { FolderPlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { adminListPhotos, adminCreatePhoto, adminDeletePhoto, type Photo } from "@/lib/supabase-db";
import { CURRENT_YEAR, YEARS } from "./admin-utils";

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

  const [open, setOpen] = useState(false);
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [contentType, setContentType] = useState("");
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("none");
  const [year, setYear] = useState(String(CURRENT_YEAR));
  const [formData, setFormData] = useState({ title: "", description: "", imageUrl: "", isVip: false, published: true });
  const [catalogForm, setCatalogForm] = useState({ personName: "", bio: "", coverImageUrl: "", isVip: false });
  const [createPending, setCreatePending] = useState(false);
  const [catalogPending, setCatalogPending] = useState(false);
  const [deletePending, setDeletePending] = useState<string | null>(null);

  const buildCategory = () => {
    const chosenCatalog = catalogs.find((c) => c.id === selectedCatalogId);
    if (chosenCatalog) return chosenCatalog.person_name;
    return `${contentType.trim()} ${year}`.trim();
  };

  useEffect(() => {
    loadPhotos();
    loadCatalogs();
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

  const handleDelete = async (id: string) => {
    if (!confirm(t("Retirer cette photo ?"))) return;
    setDeletePending(id);
    try {
      await adminDeletePhoto(id);
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      toast.success(t("Photo archivée"));
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setDeletePending(null);
    }
  };

  return (
    <Card className="bg-card">
      <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
        <CardTitle>{t("Galerie Photo")}</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          {catalogsReady && (
            <Dialog open={catalogModalOpen} onOpenChange={setCatalogModalOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <FolderPlus className="h-4 w-4" />
                  {t("photos.new_catalog", { defaultValue: "Nouveau catalogue" })}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{t("photos.new_catalog_title", { defaultValue: "Nouveau catalogue modèle" })}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateCatalog} className="space-y-4">
                  <div className="space-y-2">
                    <Label>{t("photos.person_name", { defaultValue: "Nom de la personne (ex. Dafca)" })}</Label>
                    <Input
                      required
                      value={catalogForm.personName}
                      onChange={(e) => setCatalogForm({ ...catalogForm, personName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("photos.cover_url", { defaultValue: "URL image de couverture (optionnel)" })}</Label>
                    <Input
                      value={catalogForm.coverImageUrl}
                      onChange={(e) => setCatalogForm({ ...catalogForm, coverImageUrl: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("Description")}</Label>
                    <Textarea
                      rows={3}
                      value={catalogForm.bio}
                      onChange={(e) => setCatalogForm({ ...catalogForm, bio: e.target.value })}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={catalogForm.isVip}
                      onCheckedChange={(c) => setCatalogForm({ ...catalogForm, isVip: c })}
                    />
                    <Label>VIP</Label>
                  </div>
                  <Button type="submit" disabled={catalogPending} className="w-full">
                    {catalogPending ? t("Envoi...") : t("Ajouter")}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          )}

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">{t("Ajouter une photo")}</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{t("Nouvelle Photo")}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>{t("Titre")}</Label>
                  <Input required value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
                </div>

                {catalogs.length > 0 && (
                  <div className="space-y-2">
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
                    <div className="space-y-2">
                      <Label>{t("common.category")}</Label>
                      <Input required value={contentType} onChange={(e) => setContentType(e.target.value)} placeholder="Ex: Dafca" />
                    </div>
                    <div className="space-y-2">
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

                <div className="space-y-2">
                  <Label>{t("Description")}</Label>
                  <Textarea required value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("URL de la Photo")}</Label>
                  <Input required value={formData.imageUrl} onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })} />
                </div>
                <div className="mt-2 flex gap-6">
                  <div className="flex items-center gap-2">
                    <Switch checked={formData.isVip} onCheckedChange={(c) => setFormData({ ...formData, isVip: c })} />
                    <Label>VIP</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={formData.published} onCheckedChange={(c) => setFormData({ ...formData, published: c })} />
                    <Label>{t("Publier")}</Label>
                  </div>
                </div>
                <Button type="submit" disabled={createPending} className="mt-4 w-full">
                  {createPending ? t("Envoi...") : t("Ajouter")}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("Aperçu")}</TableHead>
              <TableHead>{t("common.title")}</TableHead>
              <TableHead>{t("common.category")}</TableHead>
              <TableHead>{t("Vues")}</TableHead>
              <TableHead>{t("common.vip")}</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {photos.map((p) => (
              <TableRow key={p.id}>
                <TableCell><img src={p.imageUrl} alt="" className="h-10 w-10 rounded border object-cover" /></TableCell>
                <TableCell className="font-medium">{p.title}</TableCell>
                <TableCell>{p.category}</TableCell>
                <TableCell>{p.views || 0}</TableCell>
                <TableCell>{p.isVip ? t("Oui") : t("Non")}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(p.id)} disabled={deletePending === p.id} className="text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}