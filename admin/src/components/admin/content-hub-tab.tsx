import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Clapperboard, Film, Image as ImageIcon, LayoutTemplate, Megaphone } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { AdsTab } from "./ads-tab";
import { BannerTab } from "./banner-tab";
import { PhotosTab } from "./photos-tab";
import { VideosTab } from "./videos-tab";
import { ShortsTab } from "./shorts-tab";

type ContentView = "videos" | "shorts" | "photos" | "ads" | "banner";

export function ContentHubTab({
  token,
  initialSubTab = "videos",
}: {
  token: string;
  initialSubTab?: string;
}) {
  const { t } = useTranslation();
  const [view, setView] = useState<ContentView>(
    (["videos", "shorts", "photos", "ads", "banner"].includes(initialSubTab) ? initialSubTab : "videos") as ContentView
  );

  useEffect(() => {
    if (["videos", "shorts", "photos", "ads", "banner"].includes(initialSubTab)) {
      setView(initialSubTab as ContentView);
    }
  }, [initialSubTab]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("admin.nav_content")}
        description={t("admin.content_hub_desc", {
          defaultValue: "Gérez les vidéos HLS, catalogues photos, campagnes publicitaires et la bannière d'accueil.",
        })}
      />

      <UnderlineTabs<ContentView>
        ariaLabel={t("admin.nav_content")}
        value={view}
        onChange={setView}
        items={[
          { id: "videos", label: t("Vidéos"), icon: <Film className="h-4 w-4" /> },
          { id: "shorts", label: t("Shorts"), icon: <Clapperboard className="h-4 w-4" /> },
          { id: "photos", label: t("Photos"), icon: <ImageIcon className="h-4 w-4" /> },
          { id: "ads", label: t("Pubs"), icon: <Megaphone className="h-4 w-4" /> },
          { id: "banner", label: t("Bannière"), icon: <LayoutTemplate className="h-4 w-4" /> },
        ]}
      />

      {view === "videos" && <VideosTab token={token} />}
      {view === "shorts" && <ShortsTab token={token} />}
      {view === "photos" && <PhotosTab token={token} />}
      {view === "ads" && <AdsTab token={token} />}
      {view === "banner" && <BannerTab />}
    </div>
  );
}
