const API_BASE = "https://api.haitiannud.com";

export type AdminExportDataset =
  | "users"
  | "payments"
  | "vip_requests"
  | "newsletter"
  | "activity_logs"
  | "email_logs"
  | "retention_logs";

export type AdminExportFormat = "csv" | "json";

export async function downloadAdminExport(
  token: string,
  options: {
    dataset: AdminExportDataset;
    format: AdminExportFormat;
    filter?: string;
    status?: string;
    search?: string;
  }
): Promise<void> {
  if (!token) {
    throw new Error("Admin authentication required.");
  }

  const params = new URLSearchParams({
    dataset: options.dataset,
    format: options.format,
  });
  if (options.filter && options.filter !== "all") params.set("filter", options.filter);
  if (options.status && options.status !== "all") params.set("status", options.status);
  if (options.search && options.search.trim()) params.set("search", options.search.trim());

  const response = await fetch(`${API_BASE}/api/admin/export?${params.toString()}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errPayload = await response.json().catch(() => null);
    throw new Error(errPayload?.error || `Export failed (HTTP ${response.status}).`);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") || "";
  const match = /filename="([^"]+)"/i.exec(disposition);
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = match?.[1] || `haitiannud-${options.dataset}-${dateTag}.${options.format}`;

  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
