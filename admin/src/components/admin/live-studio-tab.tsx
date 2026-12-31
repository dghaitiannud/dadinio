import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import MuxPlayer from "@mux/mux-player-react";
import { Copy, Radio, VideoOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { supabase } from "@/lib/supabase";

const DEFAULT_PLAYBACK_ID = "hOHyJBsghEMe9mVy6lX7hecK1lBitndcOtMO9uttXtw";

export function LiveStudioTab({ onLiveStateChange }: { onLiveStateChange?: (active: boolean) => void }) {
  const { t } = useTranslation();
  const [isActive, setIsActive] = useState(false);
  const [playbackId, setPlaybackId] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    async function fetchLiveStatus() {
      const { data, error } = await supabase
        .from("app_settings")
        .select("value")
        .eq("id", "live_playback_id")
        .single();

      if (!error && data && data.value) {
        setPlaybackId(data.value);
        setIsActive(true);
        onLiveStateChange?.(true);
      } else {
        onLiveStateChange?.(false);
      }
    }
    void fetchLiveStatus();
  }, [onLiveStateChange]);

  const handleStartLive = async () => {
    setActionLoading(true);
    try {
      const { error } = await supabase
        .from("app_settings")
        .upsert(
          {
            id: "live_playback_id",
            value: DEFAULT_PLAYBACK_ID,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

      if (error) throw error;
      setPlaybackId(DEFAULT_PLAYBACK_ID);
      setIsActive(true);
      onLiveStateChange?.(true);
      toast.success(t("admin.live_started", { defaultValue: "Diffusion en direct activée." }));
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleStopLive = async () => {
    setActionLoading(true);
    try {
      const { error } = await supabase
        .from("app_settings")
        .upsert(
          {
            id: "live_playback_id",
            value: "",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

      if (error) throw error;
      setPlaybackId("");
      setIsActive(false);
      onLiveStateChange?.(false);
      toast.success(t("admin.live_stopped", { defaultValue: "Diffusion interrompue." }));
    } catch (err: any) {
      toast.error(err?.message || t("Erreur"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopyPlaybackId = () => {
    const idToCopy = playbackId || DEFAULT_PLAYBACK_ID;
    void navigator.clipboard?.writeText(idToCopy);
    toast.success(t("admin.copied", { defaultValue: "Copié dans le presse-papiers." }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Console de Streaming Pro")}
        description={t("Configurez votre logiciel d'envoi et lancez le direct.")}
        actions={
          isActive ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-live/30 bg-live/15 px-3.5 py-1.5 text-xs font-semibold text-live">
              <span className="h-2 w-2 rounded-full bg-live" />
              {t("common.live")}
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-muted-foreground/50" />
              {t("admin.live_offline_badge", { defaultValue: "Hors ligne" })}
            </span>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* Vertical 9:16 Live Monitor */}
        <div className="relative aspect-[9/16] max-h-[600px] w-full overflow-hidden rounded-2xl border border-border bg-black">
          {isActive && playbackId ? (
            <MuxPlayer
              playbackId={playbackId}
              streamType="live"
              autoPlay
              muted
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2.5 p-6 text-center text-muted-foreground">
              <VideoOff className="h-9 w-9 opacity-40" strokeWidth={1.5} />
              <p className="text-sm font-medium text-foreground">{t("Le flux est actuellement hors ligne")}</p>
              <p className="max-w-xs text-xs text-muted-foreground">
                {t("Configurez votre logiciel d'envoi et lancez le direct.")}
              </p>
            </div>
          )}
        </div>

        {/* Controls & Stream Configuration */}
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface-1 p-6">
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-base font-semibold text-foreground">
                {t("admin.live_control_title", { defaultValue: "Contrôle de la diffusion" })}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("admin.live_control_desc", {
                  defaultValue: "Activez le flux pour le rendre immédiatement visible sur la page En Direct de www.haitiannud.com.",
                })}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface-2/50 p-4 space-y-2">
              <div className="text-xs font-medium text-muted-foreground">Mux Playback ID</div>
              <div className="flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs text-foreground">
                  {playbackId || DEFAULT_PLAYBACK_ID}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleCopyPlaybackId}
                  aria-label={t("Copier le lien")}
                  className="h-8 w-8 shrink-0 rounded-lg"
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>

          <Button
            type="button"
            onClick={() => void (isActive ? handleStopLive() : handleStartLive())}
            disabled={actionLoading}
            variant={isActive ? "destructive" : "default"}
            className="h-12 w-full rounded-xl text-sm font-semibold"
          >
            {isActive ? (
              <>
                <VideoOff className="mr-2 h-4 w-4" />
                {t("Interrompre la diffusion")}
              </>
            ) : (
              <>
                <Radio className="mr-2 h-4 w-4" />
                {t("Activer le flux sur le site")}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
