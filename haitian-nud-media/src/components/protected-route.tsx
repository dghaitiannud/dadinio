import { useEffect, type ReactNode } from "react";
import { Redirect, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { Loader2, Shield } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import {
  buildLoginUrl,
  getCurrentRelativeUrl,
  rememberPostLoginTarget,
} from "@/lib/auth-redirect";

interface RequireAuthProps {
  children: ReactNode;
  requireAdmin?: boolean;
  allowedEmails?: string[];
}

/**
 * Global route guard:
 * - Waits for AuthProvider session hydration (isLoading) before rendering or redirecting.
 * - Redirects unauthenticated visitors to /login?next=<currentUrl> while preserving
 *   full path, query parameters (e.g. ?friend_invite=..., ?planId=...), and hash.
 * - Optionally enforces admin / allowlisted-email access without arbitrary timers.
 */
export function RequireAuth({ children, requireAdmin = false, allowedEmails }: RequireAuthProps) {
  const { t } = useTranslation();
  const { isLoading, isSignedIn, isAdmin, appUser } = useAuth();
  const [, setLocation] = useLocation();

  const currentUrl = getCurrentRelativeUrl();

  useEffect(() => {
    if (!isLoading && !isSignedIn) {
      rememberPostLoginTarget(currentUrl);
    }
  }, [isLoading, isSignedIn, currentUrl]);

  if (isLoading) {
    return (
      <div className="flex min-h-[70vh] w-full items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isSignedIn) {
    return <Redirect to={buildLoginUrl(currentUrl)} />;
  }

  if (requireAdmin) {
    const email = appUser?.email?.toLowerCase() || "";
    const isAllowlisted = Boolean(
      allowedEmails && allowedEmails.some((allowed) => allowed.toLowerCase() === email),
    );
    if (!isAdmin && !isAllowlisted) {
      return (
        <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
          <Shield className="mx-auto mb-4 h-14 w-14 text-destructive" />
          <h1 className="font-serif text-3xl font-semibold">{t("Accès Refusé")}</h1>
          <p className="mt-2 text-muted-foreground">{t("Vous n'avez pas les droits d'administration.")}</p>
          <Button className="mt-6 rounded-full px-6" onClick={() => setLocation("/")}>
            {t("watch.back_home")}
          </Button>
        </div>
      );
    }
  }

  return <>{children}</>;
}
