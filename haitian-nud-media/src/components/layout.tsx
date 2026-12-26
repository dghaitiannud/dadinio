import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useSiteSettings, getLocalizedAnnouncement } from "@/lib/site-settings";
import { isPushSupported, getPushPermission, subscribeToPush, getCurrentSubscription } from "@/lib/push-notifications";
import { Header } from "./header";
import { Footer } from "./footer";
import { BottomNav } from "./bottom-nav";
import { AgeGate } from "./age-gate";
import { ReactNode } from "react";
import { BellRing, ArrowUpRight, X } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { FloatingSupport } from "@/components/floating-support";
import { useTranslation } from "react-i18next";

interface LayoutProps {
  children: ReactNode;
}

function GlobalAnnouncementBanner() {
  const { i18n } = useTranslation();
  const { settings } = useSiteSettings();
  const [dismissed, setDismissed] = useState(false);

  const text = getLocalizedAnnouncement(settings, i18n.language);
  if (!settings.announcement_enabled || !text || dismissed) return null;

  const link = settings.announcement_link?.trim();
  const isInternal = Boolean(link && link.startsWith("/"));

  return (
    <div className="relative z-[95] border-b border-amber-400/25 bg-amber-400/10 px-4 py-2 text-xs text-foreground">
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-3 pr-7 text-center">
        {link ? (
          isInternal ? (
            <Link href={link} className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline">
              <span>{text}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            </Link>
          ) : (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
            >
              <span>{text}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            </a>
          )
        ) : (
          <span className="font-medium">{text}</span>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Fermer"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// Bannière d'activation des notifications push
function NotificationWarningBanner() {const { t } = useTranslation();
  const { isSignedIn, appUser } = useAuth();
  const [showBanner, setShowBanner] = useState(false);
  const supported = isPushSupported();

  useEffect(() => {
    if (isSignedIn && supported) {
      getCurrentSubscription().then((sub) => {
        if (!sub && getPushPermission() !== "denied") {
          setShowBanner(true);
        }
      });
    }
  }, [isSignedIn, supported]);

  if (!showBanner) return null;

  return (
    <div className="bg-gradient-to-r from-amber-600 via-yellow-600 to-amber-600 text-white text-xs py-2.5 px-4 text-center font-semibold flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top duration-500 z-[100] sticky top-0 shadow-md">
      <BellRing className="h-4 w-4 animate-bounce shrink-0" />
      <span>{t("Activez vos notifications pour être alerté dès que votre accès VIP est validé et ne manquer aucune nouvelle vidéo !")}</span>
      <button
        onClick={async () => {
          try {
            const ok = await subscribeToPush(appUser?.id);
            if (ok) {
              setShowBanner(false);
              toast.success(t("Notifications activées avec succès !"));
            } else {
              toast.error(t("Veuillez accepter l'autorisation du navigateur."));
            }
          } catch (err) {
            console.error("Erreur d'activation push banner:", err);
          }
        }}
        className="bg-black/20 hover:bg-black/40 text-white px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide transition-all ml-2 border border-white/20 active:scale-95">
        {t("Activer maintenant")}
      
      </button>
    </div>);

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
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <h2 className="font-serif text-xl font-semibold text-foreground">
          {t("devices.limit_title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("devices.limit_desc", { limit: deviceLimitState.limit })}
        </p>

        {deviceLimitState.activeDevices.length > 0 && (
          <div className="divide-y divide-border rounded-xl border border-border bg-muted/30">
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
            className="h-10 w-full rounded-full bg-amber-400 px-4 text-sm font-semibold text-black transition-colors hover:bg-amber-300 disabled:opacity-50"
          >
            {t("devices.takeover_btn")}
          </button>
          {!deviceLimitState.isVip && (
            <Link
              href="/plans"
              className="flex h-10 w-full items-center justify-center rounded-full border border-border text-sm font-medium text-foreground transition-colors hover:bg-muted"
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

export function Layout({ children }: LayoutProps) {
  const { appUser } = useAuth();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground">
      <GlobalAnnouncementBanner />
      <NotificationWarningBanner />
      <DeviceLimitOverlay />
      
      <AgeGate />
      <Header />
      
      <main className="flex-1 w-full relative">
        {children}
      </main>
      
      <Footer />
      <BottomNav />

      <FloatingSupport currentUser={appUser} />
    </div>);

}