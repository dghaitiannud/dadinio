export const PRIMARY_ADMIN_DOMAIN = "admin.haitiannud.com";
export const PUBLIC_SITE_URL = "https://www.haitiannud.com";

function parseAllowedHosts(): string[] {
  const configured = (import.meta.env.VITE_ADMIN_ALLOWED_HOSTS || PRIMARY_ADMIN_DOMAIN)
    .split(",")
    .map((h: string) => h.trim().toLowerCase())
    .filter(Boolean);

  if (!configured.includes(PRIMARY_ADMIN_DOMAIN)) {
    configured.push(PRIMARY_ADMIN_DOMAIN);
  }
  return configured;
}

/**
 * Enforces that the Admin Console is strictly accessible only on admin.haitiannud.com
 * in production builds. Localhost/127.0.0.1 are permitted only in local Vite dev mode.
 */
export function isAllowedAdminHost(hostname?: string): boolean {
  const host = (hostname ?? (typeof window !== "undefined" ? window.location.hostname : "")).toLowerCase();
  if (!host) return false;

  if (import.meta.env.DEV) {
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      return true;
    }
  }

  const allowed = parseAllowedHosts();
  return allowed.includes(host);
}
