import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import {
  Clapperboard,
  Crown,
  Film,
  HelpCircle,
  Images,
  Radio,
  Search,
  User,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useSupportModal } from "@/lib/support-modal-context";
import { getVideos, type Video } from "@/lib/supabase-db";
import { fetchPhotoCatalogs, type PhotoCatalogSummary } from "@/lib/cloud-library";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";

interface GlobalCommandSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Global Cmd+K / Ctrl+K Command Search across Videos, Photo Catalogs (by person), and Quick Navigation.
 */
export function GlobalCommandSearch({ open, onOpenChange }: GlobalCommandSearchProps) {
  const { t } = useTranslation();
  const { isSignedIn, isVip, session } = useAuth();
  const { openSupport } = useSupportModal();
  const [, setLocation] = useLocation();

  const [videos, setVideos] = useState<Video[]>([]);
  const [catalogs, setCatalogs] = useState<PhotoCatalogSummary[]>([]);
  const [loaded, setLoaded] = useState(false);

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

  useEffect(() => {
    if (!open || loaded) return;
    let active = true;
    Promise.all([
      getVideos().catch(() => []),
      fetchPhotoCatalogs({ token: session?.access_token, isUserVip: isSignedIn && isVip }).catch(
        () => []
      ),
    ]).then(([vids, cats]) => {
      if (!active) return;
      setVideos(vids.slice(0, 24));
      setCatalogs(cats.slice(0, 16));
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [open, loaded, isSignedIn, isVip, session?.access_token]);

  const navigateTo = (href: string) => {
    onOpenChange(false);
    setLocation(href);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder={t("search.quick_placeholder", {
          defaultValue: "Rechercher vidéos, catalogues photos, pages...",
        })}
      />
      <CommandList>
        <CommandEmpty>{t("search.no_results", { defaultValue: "Aucun résultat trouvé." })}</CommandEmpty>

        {catalogs.length > 0 && (
          <CommandGroup heading={t("photos.eyebrow", { defaultValue: "Catalogues Photos" })}>
            {catalogs.map((cat) => (
              <CommandItem
                key={cat.id}
                value={`${cat.personName} ${cat.bio} photo`}
                onSelect={() => navigateTo(`/photos/${encodeURIComponent(cat.slug)}`)}
              >
                <Images className="mr-2 h-4 w-4 text-muted-foreground" />
                <span className="flex-1 truncate">{cat.personName}</span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {cat.photoCount} photos
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {videos.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading={t("Vidéo")}>
              {videos.map((vid) => (
                <CommandItem
                  key={vid.id}
                  value={`${vid.title} ${vid.category}`}
                  onSelect={() => navigateTo(`/watch/${vid.id}`)}
                >
                  <Film className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span className="flex-1 truncate">{vid.title}</span>
                  {vid.isVip && (
                    <span className="rounded-full bg-vip-subtle px-2 py-0.5 text-[10px] font-semibold text-vip">
                      VIP
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading={t("footer.navigation")}>
          <CommandItem onSelect={() => navigateTo("/search")}>
            <Search className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>{t("common.search")}</span>
          </CommandItem>
          <CommandItem onSelect={() => navigateTo("/shorts")}>
            <Clapperboard className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>{t("nav.shorts", { defaultValue: "Shorts" })}</span>
          </CommandItem>
          <CommandItem onSelect={() => navigateTo("/photos")}>
            <Images className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>{t("nav.photos", { defaultValue: "Photos" })}</span>
          </CommandItem>
          <CommandItem onSelect={() => navigateTo("/live")}>
            <Radio className="mr-2 h-4 w-4 text-live" />
            <span>{t("common.live")}</span>
          </CommandItem>
          <CommandItem onSelect={() => navigateTo("/plans")}>
            <Crown className="mr-2 h-4 w-4 text-vip" />
            <span>{t("nav.become_vip")}</span>
          </CommandItem>
          <CommandItem onSelect={() => navigateTo("/account")}>
            <User className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>{t("nav.my_account")}</span>
          </CommandItem>
          <CommandItem
            onSelect={() => {
              onOpenChange(false);
              openSupport("assistant");
            }}
          >
            <HelpCircle className="mr-2 h-4 w-4 text-muted-foreground" />
            <span>{t("support.help_center", { defaultValue: "Centre d'aide & Assistant" })}</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
