import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "next-themes";
import { useTranslation } from "react-i18next";
import { Route, Switch, useLocation } from "wouter";
import { Loader2 } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AdminShell, type AdminSection } from "@/components/layout/admin-shell";
import type { TopbarActivityItem } from "@/components/layout/tasks-popover";
import { ContentHubTab } from "@/components/admin/content-hub-tab";
import { DashboardTab } from "@/components/admin/dashboard-tab";
import { LogsTab } from "@/components/admin/logs-tab";
import { NewsletterHubTab } from "@/components/admin/newsletter-hub-tab";
import { PaymentsHubTab } from "@/components/admin/payments-hub-tab";
import { SiteSettingsTab } from "@/components/admin/site-settings-tab";
import { UsersTab } from "@/components/admin/users-tab";
import { AccessDeniedPage } from "@/pages/access-denied";
import { AdminLoginPage } from "@/pages/admin-login";
import { DomainBlockedPage } from "@/pages/domain-blocked";
import { ResetPasswordPage } from "@/pages/reset-password";
import { AdminTasksProvider } from "@/lib/admin-tasks-context";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { isAllowedAdminHost } from "@/lib/domain-guard";
import { SiteSettingsProvider } from "@/lib/site-settings";

const LiveStudioTab = lazy(() =>
  import("@/components/admin/live-studio-tab").then((m) => ({ default: m.LiveStudioTab }))
);

const ROUTE_TO_SECTION: Record<string, AdminSection> = {
  "/": "dashboard",
  "/payments": "payments",
  "/members": "members",
  "/content": "content",
  "/live": "live",
  "/communications": "communications",
  "/settings": "settings",
  "/logs": "logs",
};

const SECTION_TO_ROUTE: Record<AdminSection, string> = {
  dashboard: "/",
  payments: "/payments",
  members: "/members",
  content: "/content",
  live: "/live",
  communications: "/communications",
  settings: "/settings",
  logs: "/logs",
};

function dismissPreloader() {
  const preloader = document.getElementById("admin-preloader");
  if (preloader) {
    preloader.classList.add("fade-out");
    setTimeout(() => preloader.remove(), 220);
  }
}

function AdminWorkspace() {
  const { t } = useTranslation();
  const { isLoading, isSignedIn, isAdmin, isLiveAdmin, session } = useAuth();
  const [location, setLocation] = useLocation();
  const [subTab, setSubTab] = useState<string | undefined>(undefined);
  const [badges, setBadges] = useState({ pendingReceipts: 0, openTickets: 0 });
  const [recentActivity, setRecentActivity] = useState<TopbarActivityItem[]>([]);
  const [liveActive, setLiveActive] = useState(false);

  const activeSection: AdminSection = !isAdmin && isLiveAdmin
    ? "live"
    : ROUTE_TO_SECTION[location] ?? "dashboard";

  // Keep page <title> synchronized with current section (WCAG 2.4.2)
  useEffect(() => {
    const titleMap: Record<AdminSection, string> = {
      dashboard: t("admin.nav_dashboard"),
      payments: t("admin.nav_payments"),
      members: t("admin.nav_members"),
      content: t("admin.nav_content"),
      live: t("Studio Live"),
      communications: t("admin.nav_communications"),
      settings: t("admin.site_settings_tab"),
      logs: t("admin.nav_logs"),
    };
    document.title = `${titleMap[activeSection]} — Admin HAITIAN NUD`;
  }, [activeSection, t]);

  // Preload header badges & activity if landing directly on a non-dashboard route
  useEffect(() => {
    const token = session?.access_token;
    if (!token || !isAdmin) return;
    let active = true;
    fetch("https://api.haitiannud.com/api/admin/overview", {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.ok || !data?.kpis) return;
        setBadges({
          pendingReceipts: data.kpis.pendingReceipts || 0,
          openTickets: data.kpis.openTickets || 0,
        });
        if (Array.isArray(data.recentActivity)) {
          setRecentActivity(data.recentActivity);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [session?.access_token, isAdmin]);

  const handleSelectSection = useCallback(
    (section: AdminSection, nextSubTab?: string) => {
      setSubTab(nextSubTab);
      const path = SECTION_TO_ROUTE[section] || "/";
      if (location !== path) {
        setLocation(path);
      }
    },
    [location, setLocation]
  );

  const handleOverviewLoaded = useCallback(
    (payload: {
      badges: { pendingReceipts: number; openTickets: number };
      recentActivity: TopbarActivityItem[];
    }) => {
      setBadges(payload.badges);
      setRecentActivity(payload.recentActivity);
    },
    []
  );

  if (location === "/reset-password") {
    return <ResetPasswordPage />;
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!isSignedIn) {
    return <AdminLoginPage />;
  }

  if (!isAdmin && !isLiveAdmin) {
    return <AccessDeniedPage />;
  }

  const token = session?.access_token || "";

  return (
    <AdminShell
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      badges={badges}
      recentActivity={recentActivity}
      liveActive={liveActive}
      isFullAdmin={isAdmin}
    >
      {activeSection === "dashboard" && isAdmin && (
        <DashboardTab
          token={token}
          onNavigate={handleSelectSection}
          onOverviewLoaded={handleOverviewLoaded}
        />
      )}
      {activeSection === "payments" && isAdmin && (
        <PaymentsHubTab
          token={token}
          initialSubTab={subTab}
          pendingReceiptsCount={badges.pendingReceipts}
        />
      )}
      {activeSection === "members" && isAdmin && <UsersTab token={token} />}
      {activeSection === "content" && isAdmin && (
        <ContentHubTab token={token} initialSubTab={subTab} />
      )}
      {activeSection === "live" && (
        <Suspense
          fallback={
            <div className="flex h-64 items-center justify-center text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          }
        >
          <LiveStudioTab onLiveStateChange={setLiveActive} />
        </Suspense>
      )}
      {activeSection === "communications" && isAdmin && (
        <NewsletterHubTab
          token={token}
          initialSubTab={subTab}
          openTicketsCount={badges.openTickets}
        />
      )}
      {activeSection === "settings" && isAdmin && <SiteSettingsTab token={token} />}
      {activeSection === "logs" && isAdmin && <LogsTab token={token} />}
    </AdminShell>
  );
}

export default function App() {
  const hostAllowed = isAllowedAdminHost();

  useEffect(() => {
    dismissPreloader();
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="hnm-admin-theme">
      <MotionConfig reducedMotion="user">
        <TooltipProvider>
          {!hostAllowed ? (
            <DomainBlockedPage />
          ) : (
            <AuthProvider>
              <SiteSettingsProvider>
                <AdminTasksProvider>
                  <Switch>
                    <Route path="/reset-password" component={ResetPasswordPage} />
                    <Route>{() => <AdminWorkspace />}</Route>
                  </Switch>
                </AdminTasksProvider>
              </SiteSettingsProvider>
            </AuthProvider>
          )}
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
