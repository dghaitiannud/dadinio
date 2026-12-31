import { useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import { useSiteSettings, getLocalizedAnnouncement } from "@/lib/site-settings";
import { Header } from "./header";
import { Footer } from "./footer";
import { BottomNav } from "./bottom-nav";
import { AgeGate } from "./age-gate";
import { SupportDialog } from "./support-dialog";
import { GlobalCommandSearch } from "./global-command-search";
import { ArrowUpRight, X } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

interface LayoutProps {
  children: ReactNode;
}

function GlobalAnnouncementBanner() {
  const { i18n, t } = useTranslation();
  const { settings } = useSiteSettings();
  const [dismissed, setDismissed] = useState(false);

  const text = getLocalizedAnnouncement(settings, i18n.language);
  if (!settings.announcement_enabled || !text || dismissed) return null;

  const link = settings.announcement_link?.trim();
  const isInternal = Boolean(link && link.startsWith("/"));

  return (
    <div className="relative z-40 border-b border-vip-border bg-vip-subtle px-4 py-2 text-xs text-foreground">
      <div className="mx-auto flex max-w-[1360px] items-center justify-center gap-3 pr-7 text-center">
        {link ? (
          isInternal ? (
            <Link
              href={link}
              className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
            >
              <span>{text}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-vip" />
            </Link>
          ) : (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
            >
              <span>{text}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-vip" />
            </a>
          )
        ) : (
          <span className="font-medium">{text}</span>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t("Fermer")}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function DeviceLimitOverlay() {
  const { t } = useTranslation();
  const { deviceLimitState, takeoverDevice, signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  if (!deviceLimitState) return null;

  const handleTakeover = async () => {
    setBusy(true);
    try {
      const ok = await takeoverDevice();
      if (ok) {
        toast.success(t("devices.takeover_success"));
      } else {
        toast.error(t("Erreur"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-border-strong bg-popover p-6 shadow-2xl">
        <h2 className="font-display text-xl font-semibold text-foreground">
          {t("devices.limit_title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("devices.limit_desc", { limit: deviceLimitState.limit })}
        </p>

        {deviceLimitState.activeDevices.length > 0 && (
          <div className="divide-y divide-border rounded-xl border border-border bg-surface-1">
            {deviceLimitState.activeDevices.map((d) => (
              <div key={d.deviceId} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                <span className="font-medium text-foreground">{d.deviceName}</span>
                <span className="uppercase text-muted-foreground">{d.deviceType}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleTakeover}
            className="h-11 w-full rounded-full bg-vip px-4 text-sm font-semibold text-vip-foreground transition-colors hover:bg-vip-hover disabled:opacity-50"
          >
            {t("devices.takeover_btn")}
          </button>
          {!deviceLimitState.isVip && (
            <Link
              href="/plans"
              className="flex h-11 w-full items-center justify-center rounded-full border border-border text-sm font-medium text-foreground transition-colors hover:bg-surface-2"
            >
              {t("devices.upgrade_multi_device")}
            </Link>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="h-9 w-full text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("nav.logout")}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Main App Shell (Header + Main + Footer + Liquid Glass BottomNav + Global SupportDialog + Cmd+K Search).
 * FloatingSupport and the loud Push Warning Banner have been removed per UI/UX redesign v2.
 */
export function Layout({ children }: LayoutProps) {
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      <GlobalAnnouncementBanner />
      <DeviceLimitOverlay />
      <AgeGate />

      <Header onOpenSearch={() => setSearchOpen(true)} />

      <main className="relative w-full flex-1">{children}</main>

      <Footer />
      <BottomNav />

      <SupportDialog />
      <GlobalCommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}

/**
 * Standalone Full-Viewport Shell for Authentication pages (/login, /forgot-password, /reset-password).
 * Intentionally excludes Header, Footer, BottomNav, and Announcement banners.
 */
export function AuthLayout({ children }: LayoutProps) {
  return (
    <div className="min-h-[100dvh] w-full bg-background text-foreground">
      <AgeGate />
      <main className="w-full">{children}</main>
      <SupportDialog />
    </div>
  );
}