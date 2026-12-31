import { supabase } from "./supabase";

const ADMIN_ITEMS_PER_PAGE = 5000;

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
  views: number;
  isVip: boolean;
  published: boolean;
  createdAt: string;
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
  return {
    id: p.id,
    title: p.title || "",
    description: p.description || "",
    imageUrl: p.image_url || p.imageUrl || "",
    category: p.category || "Général",
    views: typeof viewsValue === "string" ? parseInt(viewsValue, 10) || 0 : viewsValue,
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

export async function adminCreatePhoto(
  photo: Omit<Photo, "id" | "createdAt" | "views"> & { catalogId?: string }
) {
  const payload: Record<string, unknown> = {
    title: photo.title.substring(0, 255),
    description: photo.description,
    image_url: photo.imageUrl,
    category: photo.category,
    is_vip: photo.isVip,
    published: photo.published,
    views: 0,
  };
  if (photo.catalogId) {
    payload.catalog_id = photo.catalogId;
  }
  const { error } = await supabase.from("photos").insert(payload);
  if (error) {
    if (photo.catalogId && String(error.message || "").includes("catalog_id")) {
      delete payload.catalog_id;
      const retry = await supabase.from("photos").insert(payload);
      if (retry.error) throw retry.error;
      return;
    }
    throw error;
  }
}

export async function adminDeletePhoto(id: string) {
  const { error } = await supabase.from("photos").delete().eq("id", id);
  if (error) throw error;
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
