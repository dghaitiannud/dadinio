import { supabase } from "./supabase";

const ADMIN_ITEMS_PER_PAGE = 5000;
const API_BASE = "https://api.haitiannud.com";

export interface Video {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  videoUrl: string;
  category: string;
  durationSec: number;
  views: number;
  isVip: boolean;
  published: boolean;
  createdAt: string;
}

export interface Photo {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  category: string;
  catalogId: string | null;
  sortOrder: number;
  likesCount: number;
  views: number;
  isVip: boolean;
  published: boolean;
  createdAt: string;
}

export interface AdminPhotoCatalog {
  id: string;
  slug: string;
  person_name: string;
  avatar_url: string | null;
  cover_image_url: string | null;
  bio: string | null;
  is_vip: boolean;
  published: boolean;
  display_order: number;
  created_at: string;
}

export interface PhotoWriteResult {
  catalogLinked: boolean;
  fallbackReason?: "missing_column" | "permission_denied";
}

export interface SupportTicket {
  id: string;
  userId: string;
  subject: string;
  message: string;
  reply: string | null;
  status: "open" | "answered" | "closed";
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  plan: string;
  blocked: boolean;
  isAdmin: boolean;
  ageConfirmed: boolean;
  createdAt: string;
  subscriptionEndsAt: string | null;
}

export interface VipRequest {
  id: string;
  userId: string;
  userEmail: string;
  paymentMethod: "moncash" | "natcash" | string;
  proofUrl: string;
  planName?: string;
  amountUsd?: number;
  durationDays?: number;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export function slugifyCatalogName(input: string): string {
  const cleaned = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "collection";
}

export function isValidImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function classifyExtendedColumnError(err: any): "missing_column" | "permission_denied" | null {
  const code = String(err?.code || "");
  const msg = String(err?.message || err?.details || "").toLowerCase();
  if (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("catalog_id") ||
    msg.includes("sort_order") ||
    msg.includes("likes_count")
  ) {
    return "missing_column";
  }
  if (code === "42501" || msg.includes("permission denied")) {
    return "permission_denied";
  }
  return null;
}

function toVideo(v: any): Video {
  const viewsValue = v.views ?? 0;
  return {
    id: v.id,
    title: v.title || "",
    description: v.description || "",
    thumbnailUrl: v.thumbnail_url || v.thumbnailUrl || "",
    videoUrl: v.video_url || v.videoUrl || "",
    category: v.category || "Général",
    durationSec: v.duration_sec || v.durationSec || 0,
    views: typeof viewsValue === "string" ? parseInt(viewsValue, 10) || 0 : viewsValue,
    isVip: v.is_vip ?? v.isVip ?? false,
    published: v.published ?? true,
    createdAt: v.created_at || v.createdAt || new Date().toISOString(),
  };
}

function toPhoto(p: any): Photo {
  const viewsValue = p.views ?? 0;
  const likesValue = p.likes_count ?? p.likesCount ?? 0;
  const orderValue = p.sort_order ?? p.sortOrder ?? 0;
  return {
    id: p.id,
    title: p.title || "",
    description: p.description || "",
    imageUrl: p.image_url || p.imageUrl || "",
    category: p.category || "Général",
    catalogId: p.catalog_id ?? p.catalogId ?? null,
    sortOrder: typeof orderValue === "string" ? parseInt(orderValue, 10) || 0 : Number(orderValue) || 0,
    likesCount: typeof likesValue === "string" ? parseInt(likesValue, 10) || 0 : Number(likesValue) || 0,
    views: typeof viewsValue === "string" ? parseInt(viewsValue, 10) || 0 : Number(viewsValue) || 0,
    isVip: p.is_vip ?? p.isVip ?? false,
    published: p.published ?? true,
    createdAt: p.created_at || p.createdAt || new Date().toISOString(),
  };
}

export async function adminListVideos(page = 1): Promise<Video[]> {
  const offset = (page - 1) * ADMIN_ITEMS_PER_PAGE;
  const { data, error } = await supabase
    .from("video_catalog")
    .select("*")
    .order("created_at", { ascending: false })
    .range(offset, offset + ADMIN_ITEMS_PER_PAGE - 1);
  if (error) throw error;
  return (data || []).map(toVideo);
}

export async function adminCreateVideo(video: Omit<Video, "id" | "createdAt" | "views">) {
  const { error } = await supabase.from("videos").insert({
    title: video.title.substring(0, 255),
    description: video.description,
    thumbnail_url: video.thumbnailUrl,
    video_url: video.videoUrl,
    category: video.category,
    duration_sec: video.durationSec,
    is_vip: video.isVip,
    published: video.published,
    views: 0,
  });
  if (error) throw error;
}

export async function adminDeleteVideo(id: string) {
  const { error } = await supabase.from("videos").delete().eq("id", id);
  if (error) throw error;
}

export async function adminListPhotos(page = 1): Promise<Photo[]> {
  const offset = (page - 1) * ADMIN_ITEMS_PER_PAGE;
  const { data, error } = await supabase
    .from("photo_catalog")
    .select("*")
    .order("created_at", { ascending: false })
    .range(offset, offset + ADMIN_ITEMS_PER_PAGE - 1);
  if (error) throw error;
  return (data || []).map(toPhoto);
}

export async function adminCreatePhoto(photo: {
  title: string;
  description: string;
  imageUrl: string;
  category: string;
  isVip: boolean;
  published: boolean;
  catalogId?: string | null;
  sortOrder?: number;
}): Promise<PhotoWriteResult> {
  const basePayload: Record<string, unknown> = {
    title: photo.title.trim().substring(0, 255),
    description: photo.description.trim(),
    image_url: photo.imageUrl.trim(),
    category: photo.category.trim() || "Collection",
    is_vip: photo.isVip,
    published: photo.published,
    views: 0,
  };

  const extendedPayload: Record<string, unknown> = { ...basePayload };
  const wantsCatalogLink = Boolean(photo.catalogId);
  if (wantsCatalogLink) {
    extendedPayload.catalog_id = photo.catalogId;
  }
  if (typeof photo.sortOrder === "number" && Number.isFinite(photo.sortOrder)) {
    extendedPayload.sort_order = Math.max(0, Math.floor(photo.sortOrder));
  }

  const { error } = await supabase.from("photos").insert(extendedPayload);
  if (!error) {
    return { catalogLinked: wantsCatalogLink };
  }

  const reason = classifyExtendedColumnError(error);
  if (reason && (extendedPayload.catalog_id !== undefined || extendedPayload.sort_order !== undefined)) {
    const retry = await supabase.from("photos").insert(basePayload);
    if (retry.error) throw retry.error;
    return { catalogLinked: false, fallbackReason: reason };
  }

  throw error;
}

export async function adminUpdatePhoto(
  id: string,
  patch: Partial<{
    title: string;
    description: string;
    imageUrl: string;
    category: string;
    isVip: boolean;
    published: boolean;
    catalogId: string | null;
    sortOrder: number;
  }>
): Promise<PhotoWriteResult> {
  const baseUpdate: Record<string, unknown> = {};
  if (patch.title !== undefined) baseUpdate.title = patch.title.trim().substring(0, 255);
  if (patch.description !== undefined) baseUpdate.description = patch.description.trim();
  if (patch.imageUrl !== undefined) baseUpdate.image_url = patch.imageUrl.trim();
  if (patch.category !== undefined) baseUpdate.category = patch.category.trim() || "Collection";
  if (patch.isVip !== undefined) baseUpdate.is_vip = patch.isVip;
  if (patch.published !== undefined) baseUpdate.published = patch.published;

  const extendedUpdate: Record<string, unknown> = { ...baseUpdate };
  const wantsCatalogLink = patch.catalogId !== undefined;
  if (patch.catalogId !== undefined) extendedUpdate.catalog_id = patch.catalogId;
  if (patch.sortOrder !== undefined && Number.isFinite(patch.sortOrder)) {
    extendedUpdate.sort_order = Math.max(0, Math.floor(patch.sortOrder));
  }

  const { error } = await supabase.from("photos").update(extendedUpdate).eq("id", id);
  if (!error) {
    return { catalogLinked: wantsCatalogLink ? Boolean(patch.catalogId) : true };
  }

  const reason = classifyExtendedColumnError(error);
  if (
    reason &&
    Object.keys(baseUpdate).length > 0 &&
    (extendedUpdate.catalog_id !== undefined || extendedUpdate.sort_order !== undefined)
  ) {
    const retry = await supabase.from("photos").update(baseUpdate).eq("id", id);
    if (retry.error) throw retry.error;
    return { catalogLinked: false, fallbackReason: reason };
  }

  throw error;
}

export async function adminDeletePhoto(id: string) {
  const { error } = await supabase.from("photos").delete().eq("id", id);
  if (error) throw error;
}

export async function adminListPhotoCatalogs(token: string): Promise<{
  tableReady: boolean;
  catalogs: AdminPhotoCatalog[];
}> {
  if (!token) return { tableReady: false, catalogs: [] };
  const res = await fetch(`${API_BASE}/api/admin/photo-catalogs`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return {
    tableReady: Boolean(data.tableReady),
    catalogs: Array.isArray(data.catalogs) ? (data.catalogs as AdminPhotoCatalog[]) : [],
  };
}

export async function adminCreatePhotoCatalog(
  token: string,
  payload: {
    personName: string;
    slug?: string;
    avatarUrl?: string;
    coverImageUrl?: string;
    bio?: string;
    isVip: boolean;
    published: boolean;
  }
): Promise<AdminPhotoCatalog> {
  const res = await fetch(`${API_BASE}/api/admin/photo-catalogs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok || !data.catalog) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data.catalog as AdminPhotoCatalog;
}

export async function adminDeletePhotoCatalog(token: string, id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/admin/photo-catalogs/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
}

export async function adminListTickets(page = 1): Promise<SupportTicket[]> {
  const offset = (page - 1) * ADMIN_ITEMS_PER_PAGE;
  const { data, error } = await supabase
    .from("tickets")
    .select("*")
    .order("created_at", { ascending: false })
    .range(offset, offset + ADMIN_ITEMS_PER_PAGE - 1);
  if (error) throw error;
  return (data || []).map((t: any) => ({
    id: t.id,
    userId: t.user_id,
    subject: t.subject,
    message: t.message,
    reply: t.reply,
    status: t.status,
    createdAt: t.created_at,
  }));
}

export async function adminReplyTicket(id: string, reply: string) {
  const { error } = await supabase
    .from("tickets")
    .update({ reply: reply.substring(0, 2000), status: "answered" })
    .eq("id", id);
  if (error) throw error;
}

export async function getBannerVideo(): Promise<string> {
  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("id", "home_banner_video")
      .single();
    if (error || !data) return "";
    return data.value;
  } catch (err) {
    console.error("Error getBannerVideo:", err);
    return "";
  }
}

export async function updateBannerVideo(url: string): Promise<boolean> {
  const { error } = await supabase
    .from("app_settings")
    .upsert({ id: "home_banner_video", value: url.trim(), updated_at: new Date().toISOString() });
  if (error) throw error;
  return true;
}

function getVipProofObjectPath(proofReference: string | null | undefined): string {
  if (!proofReference) return "";
  if (!/^https?:\/\//i.test(proofReference)) return proofReference;
  try {
    const url = new URL(proofReference);
    const marker = "/storage/v1/object/public/vip-proofs/";
    const index = url.pathname.indexOf(marker);
    if (index < 0) return "";
    return decodeURIComponent(url.pathname.slice(index + marker.length));
  } catch {
    return "";
  }
}

export async function adminListVipRequests(page = 1): Promise<VipRequest[]> {
  const offset = (page - 1) * ADMIN_ITEMS_PER_PAGE;
  const { data, error } = await supabase
    .from("vip_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .range(offset, offset + ADMIN_ITEMS_PER_PAGE - 1);

  if (error) throw error;

  const rows = data || [];
  const proofPaths = rows
    .map((request: any) => getVipProofObjectPath(request.proof_url))
    .filter((path: string) => path.length > 0);
  const signedUrlByPath = new Map<string, string>();

  if (proofPaths.length > 0) {
    const { data: signedFiles, error: signingError } = await supabase.storage
      .from("vip-proofs")
      .createSignedUrls(proofPaths, 10 * 60);

    if (signingError) throw signingError;

    for (const file of signedFiles || []) {
      if (file.path && file.signedUrl) {
        signedUrlByPath.set(file.path, file.signedUrl);
      }
    }
  }

  return rows.map((r: any) => {
    const proofPath = getVipProofObjectPath(r.proof_url);
    return {
      id: r.id,
      userId: r.user_id,
      userEmail: r.user_email,
      paymentMethod: r.payment_method,
      proofUrl: signedUrlByPath.get(proofPath) || "",
      planName: r.plan_name || "Formule Unique",
      amountUsd: r.amount_usd || 20,
      durationDays: r.duration_days || 30,
      status: r.status,
      createdAt: r.created_at,
    };
  });
}
