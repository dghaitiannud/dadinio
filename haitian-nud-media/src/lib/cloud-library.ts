import {
  clearWatchHistory as clearLocalWatchHistory,
  getWatchHistory as getLocalWatchHistory,
  pushWatchHistory as pushLocalWatchHistory,
  type WatchEntry,
} from "./local-store";
import { getPhotos, type Photo } from "./supabase-db";

const API_BASE = "https://api.haitiannud.com";
const LOCAL_FAVORITES_KEY = "hnm.favorites";
const LOCAL_PHOTO_FAVORITES_KEY = "hnm.photo_favorites";
const LOCAL_PHOTO_LIKES_KEY = "hnm.photo_likes";
const LOCAL_VIDEO_LIKES_KEY = "hnm.video_likes";

export interface FavoriteEntry {
  id: string;
  title: string;
  thumbnailUrl: string;
  savedAt: number;
}

export interface PhotoFavoriteEntry {
  targetType: "photo" | "catalog";
  targetId: string;
  title: string;
  subtitle: string;
  thumbnailUrl: string;
  slug: string;
  savedAt: number;
}

export interface PhotoCatalogSummary {
  id: string;
  slug: string;
  personName: string;
  avatarUrl: string;
  coverImageUrl: string;
  bio: string;
  isVip: boolean;
  photoCount: number;
  totalViews: number;
  totalLikes: number;
  isFavorited: boolean;
  createdAt: string;
  previewUrls: string[];
}

export interface CatalogPhotoItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  category: string;
  views: number;
  likesCount: number;
  isLiked: boolean;
  isFavorited: boolean;
  isVip: boolean;
  locked: boolean;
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

function cleanPersonName(category: string | null | undefined): string {
  const raw = String(category || "").trim();
  if (!raw) return "Collection";
  const stripped = raw.replace(/\s+(19|20)\d{2}$/, "").trim();
  return stripped || raw;
}

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
}

function getLocalFavorites(): FavoriteEntry[] {
  return readJsonArray<FavoriteEntry>(LOCAL_FAVORITES_KEY);
}

function saveLocalFavorites(items: FavoriteEntry[]): void {
  writeJsonArray(LOCAL_FAVORITES_KEY, items);
}

export function getLocalPhotoFavorites(): PhotoFavoriteEntry[] {
  return readJsonArray<PhotoFavoriteEntry>(LOCAL_PHOTO_FAVORITES_KEY);
}

function saveLocalPhotoFavorites(items: PhotoFavoriteEntry[]): void {
  writeJsonArray(LOCAL_PHOTO_FAVORITES_KEY, items);
}

function getLocalIdSet(key: string): Set<string> {
  return new Set(readJsonArray<string>(key));
}

function saveLocalIdSet(key: string, set: Set<string>): void {
  writeJsonArray(key, Array.from(set));
}

/* ============================================================================
 * WATCH HISTORY & VIDEO FAVORITES
 * ========================================================================== */

export async function fetchSyncedWatchHistory(token?: string | null): Promise<WatchEntry[]> {
  const local = getLocalWatchHistory();
  if (!token) return local;

  try {
    const res = await fetch(`${API_BASE}/api/library/history`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.tableReady && Array.isArray(data.items)) {
      const mergedMap = new Map<string, WatchEntry>();
      for (const item of [...(data.items as WatchEntry[]), ...local]) {
        const prev = mergedMap.get(item.id);
        if (!prev || item.watchedAt > prev.watchedAt) {
          mergedMap.set(item.id, item);
        }
      }
      return Array.from(mergedMap.values())
        .sort((a, b) => b.watchedAt - a.watchedAt)
        .slice(0, 50);
    }
  } catch {
    // fall back to local history
  }
  return local;
}

export async function recordSyncedWatchHistory(
  entry: Omit<WatchEntry, "watchedAt">,
  token?: string | null
): Promise<void> {
  pushLocalWatchHistory(entry);
  if (!token) return;

  try {
    await fetch(`${API_BASE}/api/library/history`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        videoId: entry.id,
        title: entry.title,
        thumbnailUrl: entry.thumbnailUrl,
      }),
    });
  } catch {
    // local cache already updated
  }
}

export async function clearSyncedWatchHistory(token?: string | null): Promise<void> {
  clearLocalWatchHistory();
  if (!token) return;

  try {
    await fetch(`${API_BASE}/api/library/history`, {
      method: "DELETE",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    });
  } catch {
    // ignore
  }
}

export async function fetchSyncedFavorites(token?: string | null): Promise<FavoriteEntry[]> {
  const local = getLocalFavorites();
  if (!token) return local;

  try {
    const res = await fetch(`${API_BASE}/api/library/favorites`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.tableReady && Array.isArray(data.items)) {
      saveLocalFavorites(data.items as FavoriteEntry[]);
      return data.items as FavoriteEntry[];
    }
  } catch {
    // fall back to local favorites
  }
  return local;
}

export async function toggleSyncedFavorite(
  item: { id: string; title: string; thumbnailUrl: string },
  token?: string | null
): Promise<boolean> {
  const local = getLocalFavorites();
  const existsLocal = local.some((f) => f.id === item.id);
  const nextLocal = existsLocal
    ? local.filter((f) => f.id !== item.id)
    : [{ ...item, savedAt: Date.now() }, ...local];
  saveLocalFavorites(nextLocal);

  if (!token) {
    return !existsLocal;
  }

  try {
    const res = await fetch(`${API_BASE}/api/library/favorites/toggle`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        videoId: item.id,
        title: item.title,
        thumbnailUrl: item.thumbnailUrl,
      }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.tableReady) {
      return data.favorited === true;
    }
  } catch {
    // keep optimistic local state
  }
  return !existsLocal;
}

/* ============================================================================
 * PERSISTENT VIDEO LIKES
 * ========================================================================== */

export async function fetchVideoLikeStatus(
  videoId: string,
  token?: string | null
): Promise<{ liked: boolean; likesCount: number }> {
  const localSet = getLocalIdSet(LOCAL_VIDEO_LIKES_KEY);
  const localLiked = localSet.has(videoId);

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/api/videos/${encodeURIComponent(videoId)}/like`, {
      headers,
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.tableReady) {
      if (data.liked) localSet.add(videoId);
      else localSet.delete(videoId);
      saveLocalIdSet(LOCAL_VIDEO_LIKES_KEY, localSet);
      return { liked: data.liked === true, likesCount: Number(data.likesCount) || 0 };
    }
  } catch {
    // fall back to local state
  }
  return { liked: localLiked, likesCount: localLiked ? 1 : 0 };
}

export async function toggleVideoLike(
  videoId: string,
  token?: string | null
): Promise<{ liked: boolean; likesCount: number | null }> {
  const localSet = getLocalIdSet(LOCAL_VIDEO_LIKES_KEY);
  const nextLocal = !localSet.has(videoId);
  if (nextLocal) localSet.add(videoId);
  else localSet.delete(videoId);
  saveLocalIdSet(LOCAL_VIDEO_LIKES_KEY, localSet);

  if (!token) return { liked: nextLocal, likesCount: null };

  try {
    const res = await fetch(`${API_BASE}/api/videos/${encodeURIComponent(videoId)}/like`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.tableReady) {
      return { liked: data.liked === true, likesCount: Number(data.likesCount) || 0 };
    }
  } catch {
    // keep optimistic local state
  }
  return { liked: nextLocal, likesCount: null };
}

/* ============================================================================
 * PHOTO CATALOGS, PHOTO LIKES & PHOTO FAVORITES
 * ========================================================================== */

function synthesizeCatalogsFromPhotos(
  photos: Photo[],
  isUserVip: boolean,
  vipPhotoUrls: Record<string, string> = {}
): { catalogs: PhotoCatalogSummary[]; bySlug: Map<string, CatalogPhotoItem[]> } {
  const likedIds = getLocalIdSet(LOCAL_PHOTO_LIKES_KEY);
  const localFavs = getLocalPhotoFavorites();
  const favPhotoIds = new Set(localFavs.filter((f) => f.targetType === "photo").map((f) => f.targetId));
  const favCatalogIds = new Set(localFavs.filter((f) => f.targetType === "catalog").map((f) => f.targetId));

  const map = new Map<string, PhotoCatalogSummary>();
  const bySlug = new Map<string, CatalogPhotoItem[]>();

  for (const p of photos) {
    const personName = cleanPersonName(p.category);
    const slug = slugifyCatalogName(personName);
    const locked = Boolean(p.isVip) && !isUserVip;
    const rawUrl = p.imageUrl || vipPhotoUrls[p.id] || "";
    const safeUrl = locked ? "" : rawUrl;
    const isLiked = likedIds.has(p.id);
    const isFavorited = favPhotoIds.has(p.id);

    const item: CatalogPhotoItem = {
      id: p.id,
      title: p.title,
      description: p.description,
      imageUrl: safeUrl,
      category: p.category,
      views: Number(p.views) || 0,
      likesCount: isLiked ? 1 : 0,
      isLiked,
      isFavorited,
      isVip: Boolean(p.isVip),
      locked,
      createdAt: p.createdAt,
    };

    const list = bySlug.get(slug) || [];
    list.push(item);
    bySlug.set(slug, list);

    let summary = map.get(slug);
    if (!summary) {
      const id = `virtual:${slug}`;
      summary = {
        id,
        slug,
        personName,
        avatarUrl: safeUrl || rawUrl,
        coverImageUrl: safeUrl || rawUrl,
        bio: "",
        isVip: Boolean(p.isVip),
        photoCount: 0,
        totalViews: 0,
        totalLikes: 0,
        isFavorited: favCatalogIds.has(id) || favCatalogIds.has(slug),
        createdAt: p.createdAt,
        previewUrls: [],
      };
      map.set(slug, summary);
    }

    summary.photoCount += 1;
    summary.totalViews += item.views;
    summary.totalLikes += item.likesCount;
    if (p.isVip) summary.isVip = true;
    const previewCandidate = safeUrl || rawUrl;
    if (!summary.coverImageUrl && previewCandidate) summary.coverImageUrl = previewCandidate;
    if (!summary.avatarUrl && previewCandidate) summary.avatarUrl = previewCandidate;
    if (previewCandidate && summary.previewUrls.length < 3) {
      summary.previewUrls.push(previewCandidate);
    }
  }

  return { catalogs: Array.from(map.values()), bySlug };
}

export async function fetchPhotoCatalogs(
  options?: { token?: string | null; isUserVip?: boolean }
): Promise<PhotoCatalogSummary[]> {
  const token = options?.token;
  const isUserVip = Boolean(options?.isUserVip);

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/api/photo-catalogs`, { headers });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && Array.isArray(data.catalogs)) {
      return data.catalogs as PhotoCatalogSummary[];
    }
  } catch {
    // fall back to client-side synthesis from Supabase photos
  }

  const photos = await getPhotos();
  let vipPhotoUrls: Record<string, string> = {};
  if (isUserVip && token) {
    try {
      const vipRes = await fetch(`${API_BASE}/api/vip/media/catalog`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      });
      const vipData = await vipRes.json().catch(() => null);
      if (vipRes.ok && vipData?.ok && Array.isArray(vipData.photos)) {
        for (const row of vipData.photos) {
          if (row?.id && row?.image_url) vipPhotoUrls[String(row.id)] = String(row.image_url);
        }
      }
    } catch {
      // ignore
    }
  }
  return synthesizeCatalogsFromPhotos(photos, isUserVip, vipPhotoUrls).catalogs;
}

export async function fetchPhotoCatalogDetail(
  slug: string,
  options?: { token?: string | null; isUserVip?: boolean }
): Promise<{ catalog: PhotoCatalogSummary; photos: CatalogPhotoItem[] } | null> {
  const token = options?.token;
  const isUserVip = Boolean(options?.isUserVip);

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/api/photo-catalogs/${encodeURIComponent(slug)}`, { headers });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.catalog && Array.isArray(data.photos)) {
      return {
        catalog: data.catalog as PhotoCatalogSummary,
        photos: data.photos as CatalogPhotoItem[],
      };
    }
  } catch {
    // fall back to local synthesis
  }

  const photos = await getPhotos();
  let vipPhotoUrls: Record<string, string> = {};
  if (isUserVip && token) {
    try {
      const vipRes = await fetch(`${API_BASE}/api/vip/media/catalog`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      });
      const vipData = await vipRes.json().catch(() => null);
      if (vipRes.ok && vipData?.ok && Array.isArray(vipData.photos)) {
        for (const row of vipData.photos) {
          if (row?.id && row?.image_url) vipPhotoUrls[String(row.id)] = String(row.image_url);
        }
      }
    } catch {
      // ignore
    }
  }
  const synthesized = synthesizeCatalogsFromPhotos(photos, isUserVip, vipPhotoUrls);
  const catalog = synthesized.catalogs.find((c) => c.slug === slug);
  if (!catalog) return null;
  return {
    catalog,
    photos: synthesized.bySlug.get(slug) || [],
  };
}

export async function togglePhotoLike(
  photoId: string,
  token?: string | null
): Promise<{ liked: boolean; likesCount: number | null }> {
  const localSet = getLocalIdSet(LOCAL_PHOTO_LIKES_KEY);
  const nextLocal = !localSet.has(photoId);
  if (nextLocal) localSet.add(photoId);
  else localSet.delete(photoId);
  saveLocalIdSet(LOCAL_PHOTO_LIKES_KEY, localSet);

  if (!token) return { liked: nextLocal, likesCount: null };

  try {
    const res = await fetch(`${API_BASE}/api/photos/${encodeURIComponent(photoId)}/like`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.tableReady) {
      return { liked: data.liked === true, likesCount: Number(data.likesCount) || 0 };
    }
  } catch {
    // keep optimistic local state
  }
  return { liked: nextLocal, likesCount: null };
}

export async function fetchSyncedPhotoFavorites(
  token?: string | null
): Promise<PhotoFavoriteEntry[]> {
  const local = getLocalPhotoFavorites();
  if (!token) return local;

  try {
    const res = await fetch(`${API_BASE}/api/library/photo-favorites`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.tableReady && Array.isArray(data.items)) {
      saveLocalPhotoFavorites(data.items as PhotoFavoriteEntry[]);
      return data.items as PhotoFavoriteEntry[];
    }
  } catch {
    // fall back to local favorites
  }
  return local;
}

export async function toggleSyncedPhotoFavorite(
  item: Omit<PhotoFavoriteEntry, "savedAt">,
  token?: string | null
): Promise<boolean> {
  const local = getLocalPhotoFavorites();
  const existsLocal = local.some(
    (f) => f.targetType === item.targetType && f.targetId === item.targetId
  );
  const nextLocal = existsLocal
    ? local.filter((f) => !(f.targetType === item.targetType && f.targetId === item.targetId))
    : [{ ...item, savedAt: Date.now() }, ...local];
  saveLocalPhotoFavorites(nextLocal);

  if (!token) return !existsLocal;

  try {
    const res = await fetch(`${API_BASE}/api/library/photo-favorites/toggle`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(item),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && data.tableReady) {
      return data.favorited === true;
    }
  } catch {
    // keep optimistic local state
  }
  return !existsLocal;
}
