import { useTranslation } from "react-i18next";
import { ExternalLink, GlobeLock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PRIMARY_ADMIN_DOMAIN, PUBLIC_SITE_URL } from "@/lib/domain-guard";

export function DomainBlockedPage() {
  const { t } = useTranslation();

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-4 text-foreground">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface-1 p-8 text-center shadow-[var(--admin-shadow-md)]">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive">
          <GlobeLock className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {t("admin.domain_restricted_title", { defaultValue: "Domaine non autorisé" })}
        </h1>
        <p className="mt-2.5 text-sm text-muted-foreground">
          {t("admin.domain_restricted_desc", {
            domain: PRIMARY_ADMIN_DOMAIN,
            defaultValue: `Le panneau d'administration est exclusivement accessible via ${PRIMARY_ADMIN_DOMAIN}.`,
          })}
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Button asChild className="h-11 rounded-xl">
            <a href={`https://${PRIMARY_ADMIN_DOMAIN}`}>
              <span>{PRIMARY_ADMIN_DOMAIN}</span>
              <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
          <Button asChild variant="outline" className="h-10 rounded-xl">
            <a href={PUBLIC_SITE_URL}>{t("watch.back_home")}</a>
          </Button>
        </div>
      </div>
    </main>
  );
}
