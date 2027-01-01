import { useEffect, useMemo, useState } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { buildLoginUrl, getCurrentRelativeUrl } from "@/lib/auth-redirect";
import { useTranslation } from "react-i18next";
import {
  getVideo,
  getVideos,
  registerView,
  requestDownload,
  listComments,
  createComment,
  type Video,
} from "@/lib/supabase-db";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { useDateLocale } from "@/lib/date-locale";
import { AlertCircle, ChevronDown, ChevronUp, Lock, Star, Loader2, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { HybridVideoPlayer } from "@/components/player/hybrid-video-player";
import { CommentsSection } from "@/components/watch/comments-section";
import { RelatedVideos } from "@/components/watch/related-videos";
import { downloadAndSaveVideo, listOfflineVideos } from "@/lib/offline-store";
import {
  fetchSyncedFavorites,
  fetchVideoLikeStatus,
  recordSyncedWatchHistory,
  toggleSyncedFavorite,
  toggleVideoLike,
} from "@/lib/cloud-library";
import {
  AnimatedBookmarkIcon,
  AnimatedDownloadIcon,
  AnimatedHeartIcon,
  AnimatedShareIcon,
} from "@/components/motion/animated-icons";

const API_BASE_URL = "https://api.haitiannud.com";
const DESCRIPTION_COLLAPSE_THRESHOLD = 180;

const getProxyDownloadUrl = (rawUrl: string | undefined | null, title?: string): string => {
  if (!rawUrl) return "";
  const safeFilename = (title || "video").replace(/[^a-zA-Z0-9_\-]/g, "_") + ".mp4";
  return `${API_BASE_URL}/api/proxy/video?url=${encodeURIComponent(rawUrl)}&download=true&filename=${encodeURIComponent(safeFilename)}`;
};

const getProxyVideoUrl = (rawUrl: string | undefined | null): string => {
  if (!rawUrl) return "";
  return `${API_BASE_URL}/api/proxy/video?url=${encodeURIComponent(rawUrl)}&download=true`;
};

function PlayerGate({ title, text, href, cta }: { title: string; text: string; href: string; cta: string }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-zinc-950 px-6 text-center">
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white">
        <Lock className="h-5 w-5" />
      </div>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/60">{text}</p>
      <Link href={href}>
        <Button className="mt-6 h-11 rounded-full bg-vip px-7 font-semibold text-vip-foreground hover:bg-vip-hover">
          {cta}
        </Button>
      </Link>
    </div>
  );
}

export function Watch() {
  const dateLocale = useDateLocale();
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { isSignedIn, user, appUser, session, isVip: isUserVip, isLoading: authLoading } = useAuth();

  const [commentBody, setCommentBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [commentPending, setCommentPending] = useState(false);
  const [downloadPending, setDownloadPending] = useState(false);
  const [offlineDownloading, setOfflineDownloading] = useState(false);
  const [isOfflineAvailable, setIsOfflineAvailable] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);

  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [likePending, setLikePending] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [favoritePending, setFavoritePending] = useState(false);

  // Reset per-video ephemeral UI state on route param change
  useEffect(() => {
    setDescExpanded(false);
    setCommentBody("");
  }, [id]);

  // 1. Primary video query (with single VIP URL hydration when needed — no duplicate effect)
  const {
    data: video = null,
    isLoading: isLoadingVideo,
    isError: hasVideoError,
  } = useQuery({
    queryKey: ["video", id, isUserVip, Boolean(session?.access_token)],
    enabled: Boolean(id),
    staleTime: 2 * 60 * 1000,
    queryFn: async (): Promise<Video | null> => {
      if (!id) return null;
      let v = await getVideo(id);
      if (v && v.isVip && !v.videoUrl && isUserVip && session?.access_token) {
        try {
          const vipRes = await fetch(
            `${API_BASE_URL}/api/vip/media/video/${encodeURIComponent(id)}`,
            {
              headers: {
                Accept: "application/json",
                Authorization: `Bearer ${session.access_token}`,
              },
            }
          );
          const vipData = await vipRes.json().catch(() => null);
          if (vipRes.ok && vipData?.ok && vipData.video?.video_url) {
            v = {
              ...v,
              videoUrl: String(vipData.video.video_url),
              thumbnailUrl: v.thumbnailUrl || String(vipData.video.thumbnail_url || ""),
            };
          }
        } catch (err) {
          console.warn("Failed to hydrate VIP video URL:", err);
        }
      }
      return v;
    },
  });

  // 2. Comments query (runs in parallel with video query)
  const {
    data: comments = [],
    isLoading: isLoadingComments,
  } = useQuery({
    queryKey: ["video-comments", id],
    enabled: Boolean(id),
    staleTime: 60 * 1000,
    queryFn: () => listComments(id!),
  });

  // 3. Cached all-videos pool for smart Related Videos (same category first + graceful fallback)
  const {
    data: allVideosPool = [],
    isLoading: isLoadingRelated,
  } = useQuery({
    queryKey: ["videos", "all"],
    queryFn: () => getVideos(),
    staleTime: 3 * 60 * 1000,
  });

  const relatedVideos = useMemo(() => {
    if (!id || allVideosPool.length === 0) return [];
    const others = allVideosPool.filter((item) => item.id !== id);
    if (!video?.category) return others.slice(0, 10);

    const sameCategory = others.filter((item) => item.category === video.category);
    if (sameCategory.length >= 6) {
      return sameCategory.slice(0, 10);
    }

    const sameIds = new Set(sameCategory.map((item) => item.id));
    const fallback = others
      .filter((item) => !sameIds.has(item.id))
      .sort((a, b) => (b.views || 0) - (a.views || 0));
    return [...sameCategory, ...fallback].slice(0, 10);
  }, [allVideosPool, id, video?.category]);

  // Side effects: register view & sync watch history once per video load
  useEffect(() => {
    if (!id || !video) return;
    registerView(id);
    if (typeof (video as any).likes_count === "number" && (video as any).likes_count > 0) {
      setLikesCount((prev) => Math.max(prev, (video as any).likes_count));
    }
    if (user?.id) {
      void recordSyncedWatchHistory(
        { id, title: video.title, thumbnailUrl: video.thumbnailUrl },
        session?.access_token
      );
    }
  }, [id, video?.id, user?.id, session?.access_token]);

  // Sync favorite, like status, and offline availability in parallel
  useEffect(() => {
    if (!id) return;
    let active = true;

    Promise.all([
      fetchSyncedFavorites(session?.access_token).catch(() => []),
      fetchVideoLikeStatus(id, session?.access_token).catch(() => ({ liked: false, likesCount: 0 })),
      isUserVip ? listOfflineVideos().catch(() => []) : Promise.resolve([] as Array<{ id: string }>),
    ]).then(([favList, likeState, offlineList]) => {
      if (!active) return;
      setIsFavorited(favList.some((item) => item.id === id));
      setIsLiked(likeState.liked);
      setLikesCount(likeState.likesCount);
      setIsOfflineAvailable(offlineList.some((item) => item.id === id));
    });

    return () => {
      active = false;
    };
  }, [id, session?.access_token, isUserVip]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t("Lien copié"));
    } catch {
      toast.error(t("Impossible de copier le lien"));
    }
  };

  const handleLike = async () => {
    if (!id) return;
    if (!isSignedIn) {
      toast.error(t("Vous devez être connecté pour aimer cette vidéo"));
      return;
    }
    if (likePending) return;
    setLikePending(true);
    const optimisticLiked = !isLiked;
    setIsLiked(optimisticLiked);
    setLikesCount((prev) => Math.max(0, prev + (optimisticLiked ? 1 : -1)));

    try {
      const result = await toggleVideoLike(id, session?.access_token);
      setIsLiked(result.liked);
      if (result.likesCount !== null) setLikesCount(result.likesCount);
      if (result.liked) toast.success(t("Merci pour votre soutien !"));
    } finally {
      setLikePending(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: video?.title || "HAITIAN NUD", url });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") return;
      }
    }
    await copyLink();
  };

  const promptVipUpgrade = (messageKey: string) => {
    toast.info(t(messageKey));
    setLocation("/plans");
  };

  const authorizeVipDownload = async (videoId: string, accessToken: string): Promise<{ url: string }> => {
    try {
      const apiRes = await fetch(`${API_BASE_URL}/api/vip/downloads/authorize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ videoId }),
      });
      const payload = await apiRes.json().catch(() => null);
      if (apiRes.ok && payload?.ok && typeof payload.url === "string") {
        return { url: payload.url };
      }
      if (apiRes.status === 403 && payload?.code === "VIP_REQUIRED") {
        throw new Error("vip_required");
      }
      if (apiRes.status === 403 && payload?.code === "ACCOUNT_BLOCKED") {
        throw new Error("account_blocked");
      }
    } catch (err: any) {
      if (err?.message === "vip_required" || err?.message === "account_blocked") {
        throw err;
      }
    }
    return requestDownload(videoId, appUser!.id, true, 0);
  };

  const handleDownload = async () => {
    if (!id) return;
    if (!isSignedIn || !appUser || !session?.access_token) {
      toast.error(t("Vous devez être connecté pour télécharger"));
      setLocation(buildLoginUrl(getCurrentRelativeUrl()));
      return;
    }
    if (!isUserVip) {
      promptVipUpgrade("watch.vip_download_only");
      return;
    }

    setDownloadPending(true);
    const toastId = toast.loading(t("Démarrage du téléchargement..."));

    try {
      const res = await authorizeVipDownload(id, session.access_token);
      const rawDownloadUrl = res.url || video?.videoUrl;

      if (!rawDownloadUrl) {
        throw new Error(t("watch.link_not_found"));
      }

      const downloadTargetUrl = getProxyDownloadUrl(rawDownloadUrl, video?.title);
      const response = await fetch(downloadTargetUrl, {
        mode: "cors",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (response.status === 401 || response.status === 403) {
        throw new Error("vip_required");
      }
      if (!response.ok) {
        throw new Error(t("Erreur lors du lancement du téléchargement"));
      }

      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      const filename = `${(video?.title || "video").replace(/[^a-zA-Z0-9_\-]/g, "_")}.mp4`;
      a.setAttribute("download", filename);

      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);

      toast.success(t("Téléchargement lancé dans le navigateur !"), { id: toastId });
    } catch (e: any) {
      if (e?.message === "vip_required") {
        toast.error(t("watch.vip_download_only"), { id: toastId });
        setLocation("/plans");
      } else {
        toast.error(e?.message || t("Erreur lors du lancement du téléchargement"), { id: toastId });
      }
    } finally {
      setDownloadPending(false);
    }
  };

  const handleOfflineDownload = async () => {
    if (!video || !id) return;
    if (!isSignedIn || !appUser || !session?.access_token) {
      toast.error(t("Vous devez être connecté pour regarder hors ligne"));
      setLocation(buildLoginUrl(getCurrentRelativeUrl()));
      return;
    }
    if (!isUserVip) {
      promptVipUpgrade("watch.vip_offline_only");
      return;
    }
    if (!video.videoUrl) return;

    setOfflineDownloading(true);
    const toastId = toast.loading(t("Démarrage de la sauvegarde offline..."));

    try {
      const res = await authorizeVipDownload(id, session.access_token);
      const rawUrl = res.url || video.videoUrl;
      const proxiedVideoUrl = getProxyVideoUrl(rawUrl);

      await downloadAndSaveVideo(
        video.id,
        proxiedVideoUrl,
        video.title,
        video.description,
        video.thumbnailUrl,
        video.durationSec,
        video.category,
        (loaded, total) => {
          const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
          if (pct % 10 === 0) {
            toast.loading(t("Téléchargement offline : {{pct}}%", { pct }), { id: toastId });
          }
        },
        session.access_token
      );
      toast.success(t("Vidéo disponible offline !"), { id: toastId });
      setIsOfflineAvailable(true);
    } catch (e: any) {
      console.error("Erreur Offline :", e);
      if (e?.message === "vip_required") {
        toast.error(t("watch.vip_offline_only"), { id: toastId });
        setLocation("/plans");
        return;
      }
      let msg = e?.message || t("Erreur de téléchargement offline");
      if (msg.includes("503") || msg.includes("Failed to fetch")) {
        msg = t("watch.slow_connection");
      }
      toast.error(msg, { id: toastId });
    } finally {
      setOfflineDownloading(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !commentBody.trim() || !isSignedIn || !appUser) return;
    setCommentPending(true);
    try {
      await createComment(
        id,
        appUser.id,
        commentBody.trim(),
        anonymous,
        appUser.displayName || appUser.email
      );
      setCommentBody("");
      toast.success(t("Commentaire ajouté"));
      await queryClient.invalidateQueries({ queryKey: ["video-comments", id] });
    } catch {
      toast.error(t("Erreur lors de l'ajout du commentaire"));
    } finally {
      setCommentPending(false);
    }
  };

  const centered =
    "mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 py-24 text-center";

  if (!id) {
    return (
      <div className={centered}>
        <AlertCircle className="mb-4 h-10 w-10 text-muted-foreground" />
        <h2 className="font-display text-2xl font-semibold">{t("watch.invalid_id")}</h2>
        <p className="mt-2 text-muted-foreground">{t("watch.invalid_url")}</p>
        <Link href="/">
          <Button variant="outline" className="mt-6 h-11 rounded-full px-8">
            {t("watch.back_home")}
          </Button>
        </Link>
      </div>
    );
  }

  if (isLoadingVideo || authLoading) {
    return (
      <div className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 md:py-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_410px]">
          <div className="space-y-4">
            <div className="aspect-video w-full animate-pulse rounded-2xl bg-surface-2" />
            <div className="h-7 w-2/3 animate-pulse rounded-lg bg-surface-2" />
            <div className="h-4 w-1/3 animate-pulse rounded-lg bg-surface-2" />
            <div className="flex gap-2 pt-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-10 w-28 animate-pulse rounded-full bg-surface-2" />
              ))}
            </div>
          </div>
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex gap-3">
                <div className="aspect-video w-40 shrink-0 animate-pulse rounded-xl bg-surface-2" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3.5 w-full animate-pulse rounded bg-surface-2" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-surface-2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (hasVideoError || !video) {
    return (
      <div className={centered}>
        <AlertCircle className="mb-4 h-10 w-10 text-muted-foreground" />
        <h2 className="font-display text-2xl font-semibold">{t("common.error_loading")}</h2>
        <p className="mt-2 text-muted-foreground">
          {hasVideoError ? t("watch.load_error") : t("Vidéo introuvable")}
        </p>
        <Link href="/">
          <Button variant="outline" className="mt-6 h-11 rounded-full px-8">
            {t("watch.back_home")}
          </Button>
        </Link>
      </div>
    );
  }

  const trimmedDescription = video.description?.trim() || "";
  const hasDescription = Boolean(trimmedDescription);
  const isLongDescription =
    trimmedDescription.length > DESCRIPTION_COLLAPSE_THRESHOLD ||
    trimmedDescription.split("\n").length > 3;
  const canDownload = isSignedIn && isUserVip;
  const pill =
    "h-10 shrink-0 rounded-full border border-border bg-surface-1 px-4 text-sm font-medium text-foreground hover:border-border-strong hover:bg-surface-2";
  const lockedPill =
    "h-10 shrink-0 rounded-full border border-border bg-surface-1/60 px-4 text-sm font-medium text-muted-foreground hover:border-vip-border hover:text-foreground";

  return (
    <div className="mx-auto w-full max-w-[1360px] px-4 pb-28 pt-0 sm:px-6 sm:pt-6 md:pt-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_410px]">
        <div className="min-w-0">
          {/* LECTEUR (edge-to-edge sur mobile, coins arrondis sur tablette/desktop) */}
          <div className="relative -mx-4 aspect-video w-[calc(100%+2rem)] overflow-hidden bg-black sm:mx-0 sm:w-full sm:rounded-2xl sm:ring-1 sm:ring-border/60">
            {!isSignedIn ? (
              <PlayerGate
                title={t("watch.restricted_content")}
                text={t("watch.login_required_desc", {
                  defaultValue: "Connectez-vous ou créez un compte pour regarder cette vidéo.",
                })}
                href={buildLoginUrl(getCurrentRelativeUrl())}
                cta={t("Se connecter")}
              />
            ) : video.isVip && !isUserVip ? (
              <PlayerGate
                title={t("watch.private_space")}
                text={t(
                  "Cette vidéo exclusive est réservée aux membres VIP. Devenez Premium pour débloquer tout le catalogue instantanément."
                )}
                href="/plans"
                cta={t("Devenir Membre VIP")}
              />
            ) : video.videoUrl ? (
              <HybridVideoPlayer
                src={video.videoUrl}
                poster={video.thumbnailUrl || "/logo.jpg"}
                videoId={video.id}
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-white/60">
                <AlertCircle className="mb-2 h-8 w-8" />
                <p className="text-sm">{t("watch.no_video_link")}</p>
              </div>
            )}
          </div>

          {/* TITRE & MÉTA */}
          <div className="mt-5">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <span className="rounded-full border border-border bg-surface-1 px-2.5 py-0.5 font-medium text-muted-foreground">
                {video.category}
              </span>
              {video.isVip && (
                <span className="inline-flex items-center gap-1 rounded-full bg-vip px-2.5 py-0.5 text-[11px] font-bold text-vip-foreground">
                  <Star className="h-3 w-3 fill-current" /> {t("common.vip")}
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-2xl font-semibold leading-tight tracking-tight md:text-3xl">
              {video.title}
            </h1>
            <p className="mt-1.5 text-sm tabular-nums text-muted-foreground">
              {t("{{views}} vues", {
                count: video.views,
                views: video.views.toLocaleString(i18n.language),
              })}
              {" · "}
              {formatDistanceToNow(new Date(video.createdAt), {
                addSuffix: true,
                locale: dateLocale,
              })}
            </p>
          </div>

          {/* ACTIONS (single unified Share action, crisp horizontal scroll on small screens) */}
          <div className="-mx-4 mt-5 flex items-center gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
            {canDownload ? (
              <Button
                onClick={handleDownload}
                disabled={downloadPending}
                className="h-10 shrink-0 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {downloadPending ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <AnimatedDownloadIcon size={18} strokeColor="currentColor" interaction="hover" />
                )}
                <span>{downloadPending ? t("Téléchargement...") : t("Télécharger")}</span>
              </Button>
            ) : (
              <Button
                variant="ghost"
                onClick={() => promptVipUpgrade("watch.vip_download_only")}
                className={lockedPill}
              >
                <Lock className="mr-1.5 h-3.5 w-3.5 text-vip" />
                {t("Télécharger")}
                <span className="ml-1.5 rounded-full bg-vip-subtle px-1.5 py-0.5 text-[10px] font-semibold text-vip">
                  VIP
                </span>
              </Button>
            )}

            <Button
              variant="ghost"
              onClick={handleLike}
              disabled={likePending}
              aria-pressed={isLiked}
              className={cn(pill, isLiked && "border-like/40 bg-like/10 text-like")}
            >
              <AnimatedHeartIcon active={isLiked} size={18} />
              <span className="tabular-nums">
                {likesCount > 0 ? likesCount.toLocaleString(i18n.language) : t("J'aime")}
              </span>
            </Button>

            <Button
              variant="ghost"
              disabled={favoritePending || !video}
              aria-pressed={isFavorited}
              onClick={async () => {
                if (!video) return;
                if (!isSignedIn) {
                  toast.error(t("watch.login_for_favorites"));
                  return;
                }
                setFavoritePending(true);
                try {
                  const next = await toggleSyncedFavorite(
                    { id: video.id, title: video.title, thumbnailUrl: video.thumbnailUrl },
                    session?.access_token
                  );
                  setIsFavorited(next);
                  toast.success(next ? t("watch.favorite_added") : t("account.favorite_removed"));
                } finally {
                  setFavoritePending(false);
                }
              }}
              className={cn(pill, isFavorited && "border-vip-border bg-vip-subtle text-vip")}
            >
              <AnimatedBookmarkIcon active={isFavorited} size={18} />
              <span>{isFavorited ? t("watch.favorited") : t("watch.favorite")}</span>
            </Button>

            <Button variant="ghost" onClick={handleShare} className={pill}>
              <AnimatedShareIcon size={18} interaction="hover" />
              <span>{t("Partager")}</span>
            </Button>

            {canDownload ? (
              isOfflineAvailable ? (
                <span className="inline-flex h-10 shrink-0 items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 text-sm font-medium text-emerald-500">
                  <WifiOff className="mr-2 h-4 w-4" /> {t("Disponible offline")}
                </span>
              ) : (
                <Button
                  variant="ghost"
                  onClick={handleOfflineDownload}
                  disabled={offlineDownloading}
                  className={pill}
                >
                  {offlineDownloading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t("watch.downloading")}
                    </>
                  ) : (
                    <>
                      <WifiOff className="mr-2 h-4 w-4" />
                      {t("watch.watch_offline")}
                    </>
                  )}
                </Button>
              )
            ) : (
              <Button
                variant="ghost"
                onClick={() => promptVipUpgrade("watch.vip_offline_only")}
                className={lockedPill}
              >
                <Lock className="mr-1.5 h-3.5 w-3.5 text-vip" />
                {t("watch.watch_offline")}
                <span className="ml-1.5 rounded-full bg-vip-subtle px-1.5 py-0.5 text-[10px] font-semibold text-vip">
                  VIP
                </span>
              </Button>
            )}
          </div>

          {/* DESCRIPTION (collapsible when long) */}
          {hasDescription && (
            <div className="mt-5 rounded-2xl border border-border/80 bg-surface-1/75 p-4 sm:p-5">
              <p
                className={cn(
                  "whitespace-pre-wrap text-sm leading-relaxed text-foreground/90",
                  isLongDescription && !descExpanded && "line-clamp-3"
                )}
              >
                {trimmedDescription}
              </p>
              {isLongDescription && (
                <button
                  type="button"
                  onClick={() => setDescExpanded((prev) => !prev)}
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-foreground/80 transition-colors hover:text-foreground"
                >
                  {descExpanded ? (
                    <>
                      {t("home.show_less", { defaultValue: "Afficher moins" })}
                      <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      {t("watch.show_more", { defaultValue: "Afficher plus" })}
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* COMMENTAIRES */}
          <CommentsSection
            comments={comments}
            isLoadingComments={isLoadingComments}
            isSignedIn={isSignedIn}
            isUserVip={isUserVip}
            appUser={appUser}
            commentBody={commentBody}
            setCommentBody={setCommentBody}
            anonymous={anonymous}
            setAnonymous={setAnonymous}
            commentPending={commentPending}
            handleComment={handleCommentSubmit}
          />
        </div>

        {/* VIDÉOS SIMILAIRES */}
        <RelatedVideos
          relatedVideos={relatedVideos}
          isLoading={isLoadingRelated}
          categoryLabel={video.category}
        />
      </div>
    </div>
  );
}
