import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  Clapperboard,
  Crown,
  Film,
  HelpCircle,
  Images,
  Radio,
  Star,
  User,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useSupportModal } from "@/lib/support-modal-context";
import { getVideos } from "@/lib/supabase-db";
import { fetchPhotoCatalogs } from "@/lib/cloud-library";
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
  initialQuery?: string;
}

/**
 * Single Unified Instant Search across all Videos, Photo Catalogs (by person), and Quick Navigation.
 * Uses React Query cache shared with Home and Photos for zero-latency search.
 */
export function GlobalCommandSearch({
  open,
  onOpenChange,
  initialQuery = "",
}: GlobalCommandSearchProps) {
  const { t } = useTranslation();
  const { isSignedIn, isVip, session } = useAuth();
  const { openSupport } = useSupportModal();
  const [, setLocation] = useLocation();
  const [searchValue, setSearchValue] = useState(initialQuery);

  const isUserVip = isSignedIn && isVip;

  useEffect(() => {
    if (open && initialQuery) {
      setSearchValue(initialQuery);
    } else if (!open) {
      setSearchValue("");
    }
  }, [open, initialQuery]);

  const { data: videos = [] } = useQuery({
    queryKey: ["videos", "all"],
    queryFn: () => getVideos(),
    enabled: open,
    staleTime: 3 * 60 * 1000,
  });

  const { data: catalogs = [] } = useQuery({
    queryKey: ["photo-catalogs", isUserVip, Boolean(session?.access_token)],
    queryFn: () => fetchPhotoCatalogs({ token: session?.access_token, isUserVip }),
    enabled: open,
    staleTime: 3 * 60 * 1000,
  });

  const navigateTo = (href: string) => {
    onOpenChange(false);
    setLocation(href);
  };

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = (sec % 60).toString().padStart(2, "0");
    return `${mins}:${rem}`;
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        value={searchValue}
        onValueChange={setSearchValue}
        placeholder={t("search.quick_placeholder", {
          defaultValue: "Rechercher vidéos, catalogues photos, pages...",
        })}
      />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>{t("search.no_results", { defaultValue: "Aucun résultat trouvé." })}</CommandEmpty>

        {catalogs.length > 0 && (
          <CommandGroup heading={t("photos.eyebrow", { defaultValue: "Catalogues Photos" })}>
            {catalogs.map((cat) => (
              <CommandItem
                key={cat.id}
                value={`${cat.personName} ${cat.bio} photo`}
                onSelect={() => navigateTo(`/photos/${encodeURIComponent(cat.slug)}`)}
                className="gap-3 py-2"
              >
                {cat.coverImageUrl && (!cat.isVip || isUserVip) ? (
                  <img
                    src={cat.coverImageUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-9 w-7 shrink-0 rounded-md object-cover ring-1 ring-border"
                  />
                ) : (
                  <span className="flex h-9 w-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-muted-foreground">
                    <Images className="h-4 w-4" />
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate font-medium">{cat.personName}</span>
                {cat.isVip && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-vip-subtle px-2 py-0.5 text-[10px] font-semibold text-vip">
                    <Star className="h-2.5 w-2.5 fill-current" />
                    VIP
                  </span>
                )}
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {cat.photoCount}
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
                  className="gap-3 py-2"
                >
                  {vid.thumbnailUrl ? (
                    <img
                      src={vid.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-9 w-16 shrink-0 rounded-md object-cover ring-1 ring-border"
                    />
                  ) : (
                    <span className="flex h-9 w-16 shrink-0 items-center justify-center rounded-md bg-surface-2 text-muted-foreground">
                      <Film className="h-4 w-4" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{vid.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {vid.category}
                      {vid.durationSec > 0 ? ` · ${formatDuration(vid.durationSec)}` : ""}
                    </p>
                  </div>
                  {vid.isVip && (
                    <span className="shrink-0 rounded-full bg-vip-subtle px-2 py-0.5 text-[10px] font-semibold text-vip">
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
