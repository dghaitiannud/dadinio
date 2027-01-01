import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Clapperboard, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

interface AdminShort {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  video_url: string;
  duration_sec: number;
  views: number;
  likes_count: number;
  is_vip: boolean;
  published: boolean;
  display_order: number;
  created_at: string;
}

const INITIAL_FORM = {
  title: "",
  description: "",
  thumbnailUrl: "",
  videoUrl: "",
  durationSec: 30,
  isVip: false,
  published: true,
  displayOrder: 0,
};

const API_BASE = "https://api.haitiannud.com";

export function ShortsTab({ token }: { token: string }) {
  const { t } = useTranslation();
  const [shorts, setShorts] = useState<AdminShort[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [pending, setPending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminShort | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/shorts`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error);
      setShorts(Array.isArray(data.shorts) ? data.shorts : []);
    } catch (error: any) {
      toast.error(error?.message || t("Erreur de chargement des Shorts"));
    } finally {
      setLoading(false);
    }
  }, [t, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.title.trim() || !form.videoUrl.trim()) {
      toast.error(t("Titre et URL vidéo requis"));
      return;
    }
    setPending(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/shorts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          thumbnailUrl: form.thumbnailUrl,
          videoUrl: form.videoUrl,
          durationSec: form.durationSec,
          isVip: form.isVip,
          published: form.published,
          displayOrder: form.displayOrder,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error);
      toast.success(t("Short ajouté"));
      setOpen(false);
      setForm(INITIAL_FORM);
      await load();
    } catch (error: any) {
      toast.error(error?.message || t("Erreur lors de l'ajout"));
    } finally {
      setPending(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletePending(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/shorts/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error);
      toast.success(t("Short supprimé"));
      setDeleteTarget(null);
      await load();
    } catch (error: any) {
      toast.error(error?.message || t("Erreur de suppression"));
    } finally {
      setDeletePending(false);
    }
  };

  const togglePublished = async (short: AdminShort) => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/shorts/${encodeURIComponent(short.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ published: !short.published }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error);
      await load();
    } catch (error: any) {
      toast.error(error?.message || t("Erreur de mise à jour"));
    }
  };

  const filtered = search.trim()
    ? shorts.filter((short) => short.title.toLowerCase().includes(search.toLowerCase()))
    : shorts;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Rechercher un Short")} className="h-10 rounded-full bg-surface-1 pl-10" />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-label={t("Effacer la recherche")}>
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="h-10 rounded-full px-4">
              <Plus className="mr-1.5 h-4 w-4" />
              {t("Ajouter un Short")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle>{t("Nouvel Short")}</DialogTitle>
              <DialogDescription>{t("Ajoutez un média vertical dédié. Les vidéos normales ne sont pas utilisées.")}</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="short-title">{t("common.title")} *</Label>
                <Input id="short-title" required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="short-description">{t("Description")}</Label>
                <Textarea id="short-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="short-thumbnail">{t("URL Miniature")}</Label>
                <Input id="short-thumbnail" type="url" value={form.thumbnailUrl} onChange={(event) => setForm({ ...form, thumbnailUrl: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="short-url">{t("URL Vidéo")} *</Label>
                <Input id="short-url" required type="url" placeholder="https://.../master.m3u8" value={form.videoUrl} onChange={(event) => setForm({ ...form, videoUrl: event.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="short-duration">{t("Durée (sec)")}</Label>
                  <Input id="short-duration" type="number" min={0} value={form.durationSec} onChange={(event) => setForm({ ...form, durationSec: Number(event.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="short-order">{t("Ordre")}</Label>
                  <Input id="short-order" type="number" min={0} value={form.displayOrder} onChange={(event) => setForm({ ...form, displayOrder: Number(event.target.value) })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="short-vip" className="cursor-pointer">{t("VIP")}</Label>
                  <Switch id="short-vip" checked={form.isVip} onCheckedChange={(checked) => setForm({ ...form, isVip: checked })} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="short-published" className="cursor-pointer">{t("Publié")}</Label>
                  <Switch id="short-published" checked={form.published} onCheckedChange={(checked) => setForm({ ...form, published: checked })} />
                </div>
              </div>
              <Button type="submit" disabled={pending} className="h-11 w-full rounded-xl">
                {pending ? t("Enregistrement...") : t("Ajouter le Short")}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("common.title")}</TableHead>
              <TableHead>{t("Accès")}</TableHead>
              <TableHead>{t("Vues")}</TableHead>
              <TableHead>{t("Publié")}</TableHead>
              <TableHead className="w-16 text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <TableRow key={index}><TableCell colSpan={5}><Skeleton className="h-9 w-full" /></TableCell></TableRow>
              ))
            ) : filtered.length ? (
              filtered.map((short) => (
                <TableRow key={short.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {short.thumbnail_url ? <img src={short.thumbnail_url} alt="" className="h-10 w-16 rounded-md object-cover" /> : <div className="flex h-10 w-16 items-center justify-center rounded-md bg-surface-2"><Clapperboard className="h-4 w-4" /></div>}
                      <div><p className="font-medium">{short.title}</p><p className="text-xs text-muted-foreground">{short.duration_sec}s · ordre {short.display_order}</p></div>
                    </div>
                  </TableCell>
                  <TableCell>{short.is_vip ? "VIP" : t("Gratuit")}</TableCell>
                  <TableCell className="tabular-nums">{short.views}</TableCell>
                  <TableCell><Switch checked={short.published} onCheckedChange={() => void togglePublished(short)} /></TableCell>
                  <TableCell className="text-right">
                    <Button type="button" variant="ghost" size="icon" onClick={() => setDeleteTarget(short)} className="h-8 w-8 text-muted-foreground hover:text-destructive" aria-label={t("Supprimer")}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="py-14 text-center text-muted-foreground">
                  <Clapperboard className="mx-auto mb-2 h-9 w-9 opacity-30" />
                  {t("Aucun Short n’a encore été ajouté")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog open={Boolean(deleteTarget)} onOpenChange={(next) => { if (!next) setDeleteTarget(null); }} title={t("Supprimer ce Short ?")} description={deleteTarget?.title || ""} confirmLabel={t("Suppr")} cancelLabel={t("Annuler")} pending={deletePending} onConfirm={confirmDelete} />
    </div>
  );
}
