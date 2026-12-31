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
import { Search } from "@/pages/search";
import { Plans } from "@/pages/plans";
import { Account } from "@/pages/account";
import { Legal } from "@/pages/legal";
import { LoginPage } from "@/pages/login";
import { ForgotPasswordPage } from "@/pages/forgot-password";
import { ResetPasswordPage } from "@/pages/reset-password";
import { DownloadsPage } from "@/pages/downloads";
import { VipCatalog } from "@/pages/vip-catalog";
import { PhotosPage, PhotoCatalogDetailPage } from "@/pages/photos";
import { ShortsPage } from "@/pages/shorts";
import { TranzakCheckout, PaymentReturn, PaymentCancel } from "@/pages/tranzak-checkout";
import { AnniversaryOverlay } from "@/components/anniversary-overlay";
import { MaintenanceWindow } from "@/components/maintenance-window";

const Watch = lazy(() => import("@/pages/watch").then((m) => ({ default: m.Watch })));
const Admin = lazy(() => import("@/pages/admin").then((m) => ({ default: m.Admin })));
const Live = lazy(() => import("@/pages/live").then((m) => ({ default: m.Live })));
const AdminLive = lazy(() => import("@/pages/admin-live").then((m) => ({ default: m.AdminLive })));

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const isMaintenanceMode = import.meta.env.VITE_MAINTENANCE_MODE === "true";
const LIVE_ADMIN_ALLOWED_EMAILS = ["liveadmin@gmail.com", "dghaitiannud@gmail.com"];
const STANDALONE_AUTH_ROUTES = ["/login", "/forgot-password", "/reset-password"];

function ScrollToTop() {
  const [location] = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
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
          <Switch>
            <Route path="/login" component={LoginPage} />
            <Route path="/forgot-password" component={ForgotPasswordPage} />
            <Route path="/reset-password" component={ResetPasswordPage} />
          </Switch>
        </div>
      </AuthLayout>
    );
  }

  return (
    <Layout>
      <div key={location} className="animate-page-fade">
        <Suspense
          fallback={
            <div className="flex h-[75vh] w-full items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          }
        >
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/shorts" component={ShortsPage} />
            <Route path="/photos" component={PhotosPage} />
            <Route path="/photos/:slug" component={PhotoCatalogDetailPage} />
            <Route path="/vip-catalog" component={VipCatalog} />
            <Route path="/watch/:id" component={Watch} />
            <Route path="/search" component={Search} />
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
  useEffect(() => {
    (window as any).t = (key: string, options?: any) => i18n.t(key, options);
    initIpLocation();
    dismissPreloader();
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

                    {!isMaintenanceMode && <AnniversaryOverlay />}

                    {isMaintenanceMode ? <MaintenanceWindow /> : <AppRoutes />}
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