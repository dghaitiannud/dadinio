import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import {
  Activity,
  Bell,
  CreditCard,
  ExternalLink,
  Film,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutTemplate,
  Mail,
  Megaphone,
  Moon,
  Radio,
  Receipt,
  SlidersHorizontal,
  Sun,
  Ticket,
  Users,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { PUBLIC_SITE_URL } from "@/lib/domain-guard";

export interface AdminNavTarget {
  section: string;
  subTab?: string;
}

interface AdminCommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (target: AdminNavTarget) => void;
  isFullAdmin: boolean;
}

export function AdminCommandPalette({
  open,
  onOpenChange,
  onNavigate,
  isFullAdmin,
}: AdminCommandPaletteProps) {
  const { t } = useTranslation();
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const go = (section: string, subTab?: string) => {
    onNavigate({ section, subTab });
    onOpenChange(false);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder={t("admin.command_placeholder", {
          defaultValue: "Rechercher une section, un outil ou un réglage...",
        })}
      />
      <CommandList>
        <CommandEmpty>
          {t("admin.command_empty", { defaultValue: "Aucun résultat trouvé." })}
        </CommandEmpty>

        {isFullAdmin && (
          <>
            <CommandGroup heading={t("admin.nav_group_operations", { defaultValue: "Opérations" })}>
              <CommandItem onSelect={() => go("dashboard")}>
                <LayoutDashboard className="h-4 w-4 text-muted-foreground" />
                <span>{t("admin.nav_dashboard")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("payments", "receipts")}>
                <Receipt className="h-4 w-4 text-vip" />
                <span>{t("admin.payments_manual_receipts")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("payments", "tranzak")}>
                <CreditCard className="h-4 w-4 text-muted-foreground" />
                <span>{t("admin.payments_auto_tranzak")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("members")}>
                <Users className="h-4 w-4 text-muted-foreground" />
                <span>{t("admin.nav_members")}</span>
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading={t("admin.nav_group_platform", { defaultValue: "Plateforme" })}>
              <CommandItem onSelect={() => go("content", "videos")}>
                <Film className="h-4 w-4 text-muted-foreground" />
                <span>{t("Gestion des Vidéos")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("content", "photos")}>
                <ImageIcon className="h-4 w-4 text-muted-foreground" />
                <span>{t("Galerie Photo")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("content", "ads")}>
                <Megaphone className="h-4 w-4 text-muted-foreground" />
                <span>{t("Gestion des Publicités")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("content", "banner")}>
                <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
                <span>{t("Vidéo de Fond (Accueil)")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("live")}>
                <Radio className="h-4 w-4 text-live" />
                <span>{t("Studio Live")}</span>
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading={t("admin.nav_group_comms_system", { defaultValue: "Communications & Système" })}>
              <CommandItem onSelect={() => go("communications", "newsletter")}>
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span>{t("account.newsletter_section")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("communications", "tickets")}>
                <Ticket className="h-4 w-4 text-muted-foreground" />
                <span>{t("Messages & tickets")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("communications", "push")}>
                <Bell className="h-4 w-4 text-muted-foreground" />
                <span>{t("Envoyer un Push")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("settings")}>
                <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
                <span>{t("admin.site_settings_tab")}</span>
              </CommandItem>
              <CommandItem onSelect={() => go("logs")}>
                <Activity className="h-4 w-4 text-muted-foreground" />
                <span>{t("admin.nav_logs")}</span>
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />
          </>
        )}

        <CommandGroup heading={t("admin.command_preferences", { defaultValue: "Préférences" })}>
          <CommandItem
            onSelect={() => {
              setTheme(resolvedTheme === "dark" ? "light" : "dark");
              onOpenChange(false);
            }}
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Moon className="h-4 w-4 text-muted-foreground" />
            )}
            <span>
              {resolvedTheme === "dark"
                ? t("admin.switch_light_mode", { defaultValue: "Passer en mode clair" })
                : t("admin.switch_dark_mode", { defaultValue: "Passer en mode sombre" })}
            </span>
          </CommandItem>
          <CommandItem
            onSelect={() => {
              window.open(PUBLIC_SITE_URL, "_blank", "noopener,noreferrer");
              onOpenChange(false);
            }}
          >
            <ExternalLink className="h-4 w-4 text-muted-foreground" />
            <span>{t("admin.open_public_site", { defaultValue: "Ouvrir www.haitiannud.com" })}</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
