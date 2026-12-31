import { useEffect, lazy, Suspense } from "react";
import { Switch, Route, useLocation, Router as WouterRouter } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { MotionConfig } from "framer-motion";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth-context";
import { RequireAuth } from "@/components/protected-route";
import { SiteSettingsProvider } from "@/lib/site-settings";
import { SupportModalProvider } from "@/lib/support-modal-context";
import { Loader2 } from "lucide-react";

import i18n from "./i18n";

import { Layout, AuthLayout } from "@/components/layout";
import { Home } from "@/pages/home";

// Code-split all secondary routes for minimal initial JS payload
const Plans = lazy(() => import("@/pages/plans").then((m) => ({ default: m.Plans })));
const Account = lazy(() => import("@/pages/account").then((m) => ({ default: m.Account })));
const Legal = lazy(() => import("@/pages/legal").then((m) => ({ default: m.Legal })));
const LoginPage = lazy(() => import("@/pages/login").then((m) => ({ default: m.LoginPage })));
const ForgotPasswordPage = lazy(() => import("@/pages/forgot-password").then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("@/pages/reset-password").then((m) => ({ default: m.ResetPasswordPage })));
const DownloadsPage = lazy(() => import("@/pages/downloads").then((m) => ({ default: m.DownloadsPage })));
const VipCatalog = lazy(() => import("@/pages/vip-catalog").then((m) => ({ default: m.VipCatalog })));
const PhotosPage = lazy(() => import("@/pages/photos").then((m) => ({ default: m.PhotosPage })));
const PhotoCatalogDetailPage = lazy(() => import("@/pages/photos").then((m) => ({ default: m.PhotoCatalogDetailPage })));
const ShortsPage = lazy(() => import("@/pages/shorts").then((m) => ({ default: m.ShortsPage })));
const TranzakCheckout = lazy(() => import("@/pages/tranzak-checkout").then((m) => ({ default: m.TranzakCheckout })));
const PaymentReturn = lazy(() => import("@/pages/tranzak-checkout").then((m) => ({ default: m.PaymentReturn })));
const PaymentCancel = lazy(() => import("@/pages/tranzak-checkout").then((m) => ({ default: m.PaymentCancel })));
const Watch = lazy(() => import("@/pages/watch").then((m) => ({ default: m.Watch })));
const Admin = lazy(() => import("@/pages/admin").then((m) => ({ default: m.Admin })));
const Live = lazy(() => import("@/pages/live").then((m) => ({ default: m.Live })));
const AdminLive = lazy(() => import("@/pages/admin-live").then((m) => ({ default: m.AdminLive })));
const MaintenanceWindow = lazy(() => import("@/components/maintenance-window").then((m) => ({ default: m.MaintenanceWindow })));
const AnniversaryOverlay = lazy(() => import("@/components/anniversary-overlay").then((m) => ({ default: m.AnniversaryOverlay })));

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const isMaintenanceMode = import.meta.env.VITE_MAINTENANCE_MODE === "true";
const LIVE_ADMIN_ALLOWED_EMAILS = ["liveadmin@gmail.com", "dghaitiannud@gmail.com"];
const STANDALONE_AUTH_ROUTES = ["/login", "/forgot-password", "/reset-password"];

function isAnniversaryWindow(): boolean {
  const now = new Date();
  return now.getMonth() === 7 && now.getDate() >= 1 && now.getDate() <= 7;
}

function PageFallback() {
  return (
    <div className="flex h-[70vh] w-full items-center justify-center">
      <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
    </div>
  );
}

/**
 * Legacy /search URL compatibility: redirects to Home and opens the unified
 * instant search modal prefilled with any ?q= query parameter.
 */
function SearchRedirect() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q") || "";
    setLocation("/", { replace: true });
    requestAnimationFrame(() => {
      window.dispatchEvent(new CustomEvent("hnm:open-search", { detail: { query: q } }));
    });
  }, [setLocation]);

  return null;
}

function ScrollToTop() {
  const [location] = useLocation();

  useEffect(() => {
    if (!window.location.hash) {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return null;
}

function initIpLocation() {
  if (!localStorage.getItem("i18nextLng") && !localStorage.getItem("auto-lang")) {
    fetch("https://ipapi.co/json/")
      .then((res) => res.json())
      .then((data) => {
        const country = data.country_code;
        let targetLang = "fr";

        if (country === "HT") {
          targetLang = "ht";
        } else if (["US", "CA", "GB"].includes(country)) {
          targetLang = "en";
        } else if (["ES", "DO", "MX", "AR"].includes(country)) {
          targetLang = "es";
        }

        localStorage.setItem("auto-lang", targetLang);
        i18n.changeLanguage(targetLang);
      })
      .catch(() => {
        localStorage.setItem("auto-lang", "fr");
        i18n.changeLanguage("fr");
      });
  }
}

function dismissPreloader() {
  const preloader = document.getElementById("app-preloader");
  if (preloader) {
    preloader.classList.add("fade-out");
    setTimeout(() => {
      preloader.remove();
    }, 180);
  }
}

function AppRoutes() {
  const [location] = useLocation();
  const isAuthRoute = STANDALONE_AUTH_ROUTES.some(
    (route) => location === route || location.startsWith(`${route}/`)
  );

  if (isAuthRoute) {
    return (
      <AuthLayout>
        <div key={location} className="animate-page-fade">
          <Suspense fallback={<PageFallback />}>
            <Switch>
              <Route path="/login" component={LoginPage} />
              <Route path="/forgot-password" component={ForgotPasswordPage} />
              <Route path="/reset-password" component={ResetPasswordPage} />
            </Switch>
          </Suspense>
        </div>
      </AuthLayout>
    );
  }

  return (
    <Layout>
      <div key={location} className="animate-page-fade">
        <Suspense fallback={<PageFallback />}>
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/shorts" component={ShortsPage} />
            <Route path="/photos" component={PhotosPage} />
            <Route path="/photos/:slug" component={PhotoCatalogDetailPage} />
            <Route path="/vip-catalog" component={VipCatalog} />
            <Route path="/watch/:id" component={Watch} />
            <Route path="/search" component={SearchRedirect} />
            <Route path="/plans" component={Plans} />
            <Route path="/tranzak-checkout">
              <RequireAuth>
                <TranzakCheckout />
              </RequireAuth>
            </Route>
            <Route path="/payment/return" component={PaymentReturn} />
            <Route path="/payment/cancel" component={PaymentCancel} />
            <Route path="/account">
              <RequireAuth>
                <Account />
              </RequireAuth>
            </Route>
            <Route path="/admin">
              <RequireAuth requireAdmin>
                <Admin />
              </RequireAuth>
            </Route>
            <Route path="/live">
              <RequireAuth>
                <Live />
              </RequireAuth>
            </Route>
            <Route path="/admin-live">
              <RequireAuth requireAdmin allowedEmails={LIVE_ADMIN_ALLOWED_EMAILS}>
                <AdminLive />
              </RequireAuth>
            </Route>
            <Route path="/legal" component={Legal} />
            <Route path="/downloads" component={DownloadsPage} />

            <Route>
              <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
                <div className="mb-4 rounded-full border border-border bg-surface-1 px-4 py-1.5 text-xs font-semibold tracking-widest text-muted-foreground">
                  404
                </div>
                <h1 className="font-display text-3xl font-semibold">
                  {i18n.t("404.title", { defaultValue: "Page introuvable" })}
                </h1>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  {i18n.t("404.description", {
                    defaultValue: "La page que vous cherchez n'existe pas. Retournez à l'accueil.",
                  })}
                </p>
                <a
                  href={basePath || "/"}
                  className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
                >
                  {i18n.t("404.back_home", { defaultValue: "Aller à l'accueil" })}
                </a>
              </div>
            </Route>
          </Switch>
        </Suspense>
      </div>
    </Layout>
  );
}

function App() {
  const showAnniversary = !isMaintenanceMode && isAnniversaryWindow();

  useEffect(() => {
    (window as any).t = (key: string, options?: any) => i18n.t(key, options);
    requestAnimationFrame(dismissPreloader);

    // Defer non-critical IP locale detection until browser is idle
    const win = window as any;
    if (typeof win.requestIdleCallback === "function") {
      const idleId = win.requestIdleCallback(() => initIpLocation(), { timeout: 2500 });
      return () => win.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(initIpLocation, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="hnm-theme">
      <MotionConfig reducedMotion="user">
        <WouterRouter base={basePath}>
          <TooltipProvider>
            <AuthProvider>
              <SiteSettingsProvider>
                <SupportModalProvider>
                  <QueryClientProvider client={queryClient}>
                    <ScrollToTop />

                    {showAnniversary && (
                      <Suspense fallback={null}>
                        <AnniversaryOverlay />
                      </Suspense>
                    )}

                    {isMaintenanceMode ? (
                      <Suspense fallback={<PageFallback />}>
                        <MaintenanceWindow />
                      </Suspense>
                    ) : (
                      <AppRoutes />
                    )}
                  </QueryClientProvider>
                </SupportModalProvider>
              </SiteSettingsProvider>
            </AuthProvider>
          </TooltipProvider>
          <Toaster position="top-center" />
        </WouterRouter>
      </MotionConfig>
    </ThemeProvider>
  );
}

export default App;