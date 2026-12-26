const API_BASE = "https://api.haitiannud.com";
const DEVICE_ID_KEY = "hn_device_id";

export interface ActiveDeviceInfo {
  deviceId: string;
  deviceName: string;
  deviceType: string;
  lastSeenAt: string;
}

export interface DeviceHeartbeatResult {
  status: "ok" | "revoked" | "limit_reached" | "ignored";
  limit?: number;
  isVip?: boolean;
  activeDevices?: ActiveDeviceInfo[];
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.trim().length >= 8) return existing.trim();
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return "web-ephemeral";
  }
}

export function detectDeviceDescriptor(): { deviceName: string; deviceType: "mobile" | "tablet" | "desktop" | "tv" | "web" } {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const isTv = /SmartTV|Tizen|Web0S|AppleTV|Android TV|BRAVIA|Roku/i.test(ua);
  const isTablet = /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const isMobile = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua);

  const deviceType: "mobile" | "tablet" | "desktop" | "tv" | "web" = isTv
    ? "tv"
    : isTablet
      ? "tablet"
      : isMobile
        ? "mobile"
        : ua
          ? "desktop"
          : "web";

  const browser = /Edg/i.test(ua)
    ? "Edge"
    : /Chrome|CriOS/i.test(ua)
      ? "Chrome"
      : /Firefox|FxiOS/i.test(ua)
        ? "Firefox"
        : /Safari/i.test(ua)
          ? "Safari"
          : "Browser";

  const os = /iPhone|iPad|iPod/i.test(ua)
    ? "iOS"
    : /Android/i.test(ua)
      ? "Android"
      : /Mac OS X/i.test(ua)
        ? "macOS"
        : /Windows/i.test(ua)
          ? "Windows"
          : /Linux/i.test(ua)
            ? "Linux"
            : "Web";

  return { deviceName: `${browser} (${os})`, deviceType };
}

export async function sendDeviceHeartbeat(
  token: string,
  options: { forceTakeover?: boolean } = {}
): Promise<DeviceHeartbeatResult> {
  if (!token) return { status: "ignored" };

  const deviceId = getOrCreateDeviceId();
  const { deviceName, deviceType } = detectDeviceDescriptor();

  try {
    const res = await fetch(`${API_BASE}/api/devices/heartbeat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        deviceId,
        deviceName,
        deviceType,
        forceTakeover: options.forceTakeover === true,
      }),
    });

    const data = await res.json().catch(() => null);
    if (res.status === 403 && data?.code === "DEVICE_REVOKED") {
      return { status: "revoked" };
    }
    if (res.status === 409 && data?.code === "DEVICE_LIMIT_REACHED") {
      return {
        status: "limit_reached",
        limit: Number(data.limit) || 1,
        isVip: data.isVip === true,
        activeDevices: Array.isArray(data.activeDevices) ? data.activeDevices : [],
      };
    }
    if (res.ok) {
      return {
        status: "ok",
        limit: Number(data?.limit) || 1,
        isVip: data?.isVip === true,
      };
    }
  } catch {
    // fail open on transient network glitch
  }
  return { status: "ignored" };
}
