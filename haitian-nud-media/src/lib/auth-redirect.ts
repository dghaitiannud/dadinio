import { getPendingFriendInvite } from "@/lib/auth-context";

const POST_LOGIN_NEXT_KEY = "hn_post_login_next";
const AUTH_ONLY_PATHS = ["/login", "/forgot-password", "/reset-password"];

function stripBasePath(pathname: string): string {
  const basePath = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
  if (basePath && pathname.startsWith(basePath)) {
    const stripped = pathname.slice(basePath.length);
    return stripped.startsWith("/") ? stripped : `/${stripped}`;
  }
  return pathname || "/";
}

/**
 * Validates that a return URL is a safe internal app path (prevents open redirects
 * and redirect loops back into auth screens).
 */
export function sanitizeInternalPath(raw: string | null | undefined, fallback = "/"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (/[\r\n]/.test(trimmed)) return fallback;

  const pathOnly = trimmed.split(/[?#]/)[0] || "/";
  if (AUTH_ONLY_PATHS.some((authPath) => pathOnly === authPath || pathOnly.startsWith(`${authPath}/`))) {
    return fallback;
  }
  return trimmed;
}

/**
 * Returns the full current internal URL (pathname + search + hash),
 * preserving query parameters such as ?friend_invite=... or ?planId=...
 */
export function getCurrentRelativeUrl(): string {
  try {
    const path = stripBasePath(window.location.pathname || "/");
    const search = window.location.search || "";
    const hash = window.location.hash || "";
    return sanitizeInternalPath(`${path}${search}${hash}`, "/");
  } catch {
    return "/";
  }
}

export function rememberPostLoginTarget(path: string | null | undefined): void {
  try {
    const safe = sanitizeInternalPath(path, "");
    if (!safe || safe === "/") {
      sessionStorage.removeItem(POST_LOGIN_NEXT_KEY);
      return;
    }
    sessionStorage.setItem(POST_LOGIN_NEXT_KEY, safe);
  } catch {
    // ignore storage errors
  }
}

export function readPostLoginTarget(): string | null {
  try {
    const stored = sessionStorage.getItem(POST_LOGIN_NEXT_KEY);
    const safe = sanitizeInternalPath(stored, "");
    return safe || null;
  } catch {
    return null;
  }
}

export function clearPostLoginTarget(): void {
  try {
    sessionStorage.removeItem(POST_LOGIN_NEXT_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Builds a /login URL that carries ?next=<encodedPath> so the user returns
 * to their exact requested page (including query params) after signing in.
 */
export function buildLoginUrl(nextPath?: string): string {
  const safeNext = sanitizeInternalPath(nextPath ?? getCurrentRelativeUrl(), "/");
  if (safeNext === "/") return "/login";
  return `/login?next=${encodeURIComponent(safeNext)}`;
}

/**
 * Resolves the post-authentication destination in priority order:
 * 1. Explicit ?next= query parameter on /login
 * 2. Stored sessionStorage return target (survives tab switches / email confirmation)
 * 3. Pending VIP friend invitation token (/account?friend_invite=...)
 * 4. Home page "/"
 */
export function resolvePostLoginTarget(search?: string): string {
  try {
    const rawSearch = typeof search === "string" ? search : window.location.search;
    const params = new URLSearchParams(rawSearch);
    const fromQuery = sanitizeInternalPath(params.get("next"), "");
    if (fromQuery) return fromQuery;
  } catch {
    // ignore
  }

  const fromStorage = readPostLoginTarget();
  if (fromStorage) return fromStorage;

  const pendingInvite = getPendingFriendInvite();
  if (pendingInvite) {
    return `/account?friend_invite=${encodeURIComponent(pendingInvite)}`;
  }

  return "/";
}
