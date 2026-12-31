import { useTranslation } from "react-i18next";
import { ExternalLink, LogOut, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { PUBLIC_SITE_URL } from "@/lib/domain-guard";

export function AccessDeniedPage() {
  const { t } = useTranslation();
  const { appUser, signOut } = useAuth();

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-4 text-foreground">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface-1 p-8 text-center shadow-[var(--admin-shadow-md)]">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{t("Accès Refusé")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Vous n'avez pas les droits d'administration.")}
        </p>
        {appUser?.email && (
          <p className="mt-3 rounded-xl border border-border bg-surface-2 px-3 py-2 font-mono text-xs text-muted-foreground">
            {appUser.email}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2.5">
          <Button
            type="button"
            onClick={() => void signOut()}
            className="h-11 rounded-xl"
          >
            <LogOut className="mr-2 h-4 w-4" />
            {t("admin.switch_account", { defaultValue: "Changer de compte" })}
          </Button>
          <Button asChild variant="outline" className="h-10 rounded-xl">
            <a href={PUBLIC_SITE_URL}>
              <span>{t("admin.open_public_site", { defaultValue: "Ouvrir www.haitiannud.com" })}</span>
              <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
        </div>
      </div>
    </main>
  );
}
