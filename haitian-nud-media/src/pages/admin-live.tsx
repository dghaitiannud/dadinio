import { useTranslation } from "react-i18next";
import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import MuxPlayer from '@mux/mux-player-react';
import { supabase } from '@/lib/supabase';
import { Button } from "@/components/ui/button";
import { Radio, VideoOff } from "lucide-react";

// ⚠️ LISTE DES EMAILS AUTORISÉS À ACCÉDER À LA CONSOLE
const ADMIN_EMAILS = ["liveadmin@gmail.com", "dghaitiannud@gmail.com"];

export function AdminLive() {
  const { t } = useTranslation();
  const { isSignedIn, isLoading: authLoading, isAdmin, appUser } = useAuth();

  const [isActive, setIsActive] = useState(false);
  const [playbackId, setPlaybackId] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const userEmail = appUser?.email?.toLowerCase() || '';
  const isAuthorized = Boolean(
    isSignedIn && (isAdmin || ADMIN_EMAILS.some((e) => e.toLowerCase() === userEmail)),
  );

  // 1. Récupérer l'état du live depuis Supabase une fois l'authentification hydratée
  useEffect(() => {
    if (!authLoading && isAuthorized) {
      async function fetchLiveStatus() {
        const { data, error } = await supabase
          .from('app_settings')
          .select('value')
          .eq('id', 'live_playback_id')
          .single();

        if (!error && data && data.value) {
          setPlaybackId(data.value);
          setIsActive(true);
        }
      }
      fetchLiveStatus();
    }
  }, [authLoading, isAuthorized]);

  // Écran d'attente local pendant l'hydratation de session
  if (authLoading) {
    return (
      <div className="flex h-[50vh] w-full items-center justify-center text-sm text-muted-foreground animate-pulse">
        {t("Vérification des autorisations...")}
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  // 3. Fonction pour lancer le live
  const handleStartLive = async () => {
    setActionLoading(true);
    const currentPlaybackId = "hOHyJBsghEMe9mVy6lX7hecK1lBitndcOtMO9uttXtw";

    const { error } = await supabase
      .from('app_settings')
      .upsert({
        id: 'live_playback_id',
        value: currentPlaybackId,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });

    if (!error) {
      setPlaybackId(currentPlaybackId);
      setIsActive(true);
    }
    setActionLoading(false);
  };

  // 4. Fonction pour couper le live
  const handleStopLive = async () => {
    setActionLoading(true);
    const { error } = await supabase
      .from('app_settings')
      .upsert({
        id: 'live_playback_id',
        value: '',
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });

    if (!error) {
      setPlaybackId('');
      setIsActive(false);
    }
    setActionLoading(false);
  };

  return (
    <div className="max-w-md mx-auto p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between border-b pb-2">
        <h1 className="text-xl font-bold tracking-tight">{t("Console de Streaming Pro")}</h1>
        {isActive && (
          <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-500 text-white animate-pulse">
            <Radio className="w-3.5 h-3.5" />{t('common.live')}
          </span>
        )}
      </div>

      <div className="aspect-[9/16] bg-zinc-950 rounded-2xl overflow-hidden shadow-2xl relative border border-zinc-800">
        {isActive && playbackId ? (
          <MuxPlayer
            playbackId={playbackId}
            streamType="live"
            autoPlay
            muted
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-zinc-500 p-6 text-center gap-2">
            <VideoOff className="w-8 h-8 text-zinc-600" />
            <p className="text-sm font-medium">{t("Le flux est actuellement hors ligne")}</p>
            <p className="text-xs text-zinc-600">{t("Configurez votre logiciel d'envoi et lancez le direct.")}</p>
          </div>
        )}
      </div>

      <Button
        onClick={isActive ? handleStopLive : handleStartLive}
        disabled={actionLoading}
        variant={isActive ? "destructive" : "default"}
        className="w-full py-6 text-base font-semibold rounded-xl shadow-md transition-all"
      >
        {isActive ? (
          <><VideoOff className="mr-2 h-5 w-5" /> {t("Interrompre la diffusion")}</>
        ) : (
          <><Radio className="mr-2 h-5 w-5" /> {t("Activer le flux sur le site")}</>
        )}
      </Button>
    </div>
  );
}
