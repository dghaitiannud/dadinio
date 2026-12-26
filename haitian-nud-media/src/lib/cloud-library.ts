import {
  clearWatchHistory as clearLocalWatchHistory,
  getWatchHistory as getLocalWatchHistory,
  pushWatchHistory as pushLocalWatchHistory,
  type WatchEntry,
} from "./local-store";

const API_BASE = "https://api.haitiannud.com";
const LOCAL_FAVORITES_KEY = "hnm.favorites";

export interface FavoriteEntry {
  id: string;
  title: string;
  thumbnailUrl: string;
  savedAt: number;
}

function getLocalFavorites(): FavoriteEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalFavorites(items: FavoriteEntry[]): void {
  try {
    localStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // ignore storage errors
  }
}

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
