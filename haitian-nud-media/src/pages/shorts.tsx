import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Bookmark, Heart, Lock, MessageCircle, Send, Share2, Star, Volume2, VolumeX, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { buildLoginUrl, getCurrentRelativeUrl } from "@/lib/auth-redirect";

interface ShortItem {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  videoUrl: string;
  durationSec: number;
  views: number;
  likesCount: number;
  isVip: boolean;
  isLiked?: boolean;
  isFavorited?: boolean;
}

interface ShortComment {
  id: string;
  shortId: string;
  body: string;
  anonymous: boolean;
  displayName: string;
  createdAt: string;
}

const API_BASE = "https://api.haitiannud.com";

function ShortCard({ short, active }: { short: ShortItem; active: boolean }) {
  const { t } = useTranslation();
  const { isSignedIn, isVip, appUser, session } = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const viewSentRef = useRef(false);
  const [muted, setMuted] = useState(true);
  const [liked, setLiked] = useState(Boolean(short.isLiked));
  const [likesCount, setLikesCount] = useState(short.likesCount);
  const [favorited, setFavorited] = useState(Boolean(short.isFavorited));
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<ShortComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [commentPending, setCommentPending] = useState(false);
  const locked = short.isVip && !isVip;

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    hlsRef.current?.destroy();
    hlsRef.current = null;
    if (!locked && short.videoUrl) {
      if (short.videoUrl.includes(".m3u8") && Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(short.videoUrl);
        hls.attachMedia(element);
        hlsRef.current = hls;
      } else {
        element.src = short.videoUrl;
      }
    }
    element.muted = muted;
    return () => {
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
  }, [short.id, short.videoUrl, locked]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    if (active && !locked) void element.play().catch(() => undefined);
    else element.pause();

    if (active && !viewSentRef.current) {
      viewSentRef.current = true;
      void fetch(`${API_BASE}/api/shorts/${encodeURIComponent(short.id)}/view`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
      }).catch(() => undefined);
    }
  }, [active, locked, short.id, session?.access_token]);

  const loadComments = async () => {
    setCommentsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/shorts/${encodeURIComponent(short.id)}/comments`, {
        headers: { Accept: "application/json" },
      });
      const data = await res.json();
      if (data?.ok) setComments(Array.isArray(data.comments) ? data.comments : []);
    } catch {
      toast.error(t("Erreur lors du chargement des commentaires"));
    } finally {
      setCommentsLoading(false);
    }
  };

  const openComments = () => {
    setCommentsOpen(true);
    void loadComments();
  };

  const handleLike = async () => {
    if (!isSignedIn) {
      toast.error(t("Vous devez être connecté pour aimer ce Short"));
      return;
    }
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesCount((count) => Math.max(0, count + (nextLiked ? 1 : -1)));
    try {
      const res = await fetch(`${API_BASE}/api/shorts/${encodeURIComponent(short.id)}/like`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${session?.access_token || ""}`,
        },
      });
      const data = await res.json();
      if (data?.ok && data.tableReady) {
        setLiked(Boolean(data.liked));
        setLikesCount(Number(data.likesCount) || 0);
      }
    } catch {
      toast.error(t("Erreur lors du like"));
    }
  };

  const handleFavorite = async () => {
    if (!isSignedIn) {
      toast.error(t("watch.login_for_favorites"));
      return;
    }
    const next = !favorited;
    setFavorited(next);
    try {
      const res = await fetch(`${API_BASE}/api/library/short-favorites/toggle`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${session?.access_token || ""}`,
        },
        body: JSON.stringify({ shortId: short.id, title: short.title, thumbnailUrl: short.thumbnailUrl }),
      });
      const data = await res.json();
      if (data?.ok && data.tableReady) setFavorited(Boolean(data.favorited));
    } catch {
      toast.error(t("Erreur lors de l'ajout aux favoris"));
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/shorts#${short.id}`;
    try {
      if (navigator.share) await navigator.share({ title: short.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success(t("Lien copié"));
      }
    } catch {
      // User cancelled native sharing.
    }
  };

  const handleComment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isSignedIn || !appUser || !commentBody.trim()) return;
    setCommentPending(true);
    try {
      const res = await fetch(`${API_BASE}/api/shorts/${encodeURIComponent(short.id)}/comments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${session?.access_token || ""}`,
        },
        body: JSON.stringify({
          body: commentBody,
          anonymous: false,
          displayName: appUser.displayName || appUser.email || "Utilisateur",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error);
      setCommentBody("");
      await loadComments();
      toast.success(t("Commentaire publié"));
    } catch (error: any) {
      toast.error(error?.message || t("Erreur lors de l'ajout du commentaire"));
    } finally {
      setCommentPending(false);
    }
  };

  return (
    <article className="relative h-[100dvh] w-full snap-start snap-always overflow-hidden bg-black">
      {!locked && short.videoUrl ? (
        <video
          ref={videoRef}
          poster={short.thumbnailUrl || "/logo.jpg"}
          className="absolute inset-0 h-full w-full object-contain md:object-cover"
          playsInline
          loop
          muted={muted}
          preload={active ? "auto" : "metadata"}
          onClick={() => {
            if (!videoRef.current) return;
            if (videoRef.current.paused) void videoRef.current.play().catch(() => undefined);
            else videoRef.current.pause();
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${short.thumbnailUrl || "/logo.jpg"}")` }}>
          <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" />
          {locked && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center text-white">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-vip-border bg-black/40 text-vip backdrop-blur">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="font-display text-xl font-semibold">{t("Contenu VIP")}</h2>
              <Link href="/plans" className="mt-5">
                <Button className="h-11 rounded-full bg-vip px-6 font-semibold text-vip-foreground">
                  <Star className="h-4 w-4 fill-current" />
                  {t("Devenir VIP")}
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/90" />

      <button type="button" onClick={() => setMuted((value) => !value)} className="absolute right-3 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white backdrop-blur-md md:right-[calc(50%-390px)]">
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>

      <div className="absolute bottom-[92px] right-3 z-20 flex w-14 flex-col items-center gap-5 md:bottom-8 md:right-[calc(50%-390px)]">
        <button type="button" onClick={() => void handleLike()} className="flex flex-col items-center gap-1 text-white">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/35 backdrop-blur-md">
            <Heart className={`h-5 w-5 ${liked ? "fill-white" : ""}`} />
          </span>
          <span className="text-[11px] font-semibold tabular-nums">{likesCount.toLocaleString()}</span>
        </button>
        <button type="button" onClick={openComments} className="flex flex-col items-center gap-1 text-white">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/35 backdrop-blur-md">
            <MessageCircle className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-semibold">{t("Commenter")}</span>
        </button>
        <button type="button" onClick={() => void handleFavorite()} className="flex flex-col items-center gap-1 text-white">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/35 backdrop-blur-md">
            <Bookmark className={`h-5 w-5 ${favorited ? "fill-white" : ""}`} />
          </span>
          <span className="text-[11px] font-semibold">{t("Favori")}</span>
        </button>
        <button type="button" onClick={() => void handleShare()} className="flex flex-col items-center gap-1 text-white">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/35 backdrop-blur-md">
            <Share2 className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-semibold">{t("Partager")}</span>
        </button>
      </div>

      <div className="absolute bottom-[92px] left-4 right-20 z-20 text-white md:bottom-8 md:left-[calc(50%-390px)] md:right-auto md:max-w-[560px]">
        {short.isVip && (
          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-vip px-2.5 py-1 text-[10px] font-bold text-vip-foreground">
            <Star className="h-3 w-3 fill-current" /> VIP
          </span>
        )}
        <h2 className="line-clamp-2 text-lg font-semibold leading-tight">{short.title}</h2>
        {short.description && <p className="mt-1.5 line-clamp-2 text-sm text-white/80">{short.description}</p>}
      </div>

      {commentsOpen && (
        <div className="absolute inset-0 z-40 flex items-end bg-black/35 md:items-center md:justify-center" onMouseDown={() => setCommentsOpen(false)}>
          <section className="flex max-h-[70dvh] w-full flex-col rounded-t-3xl border-t border-white/10 bg-[#111114] text-white md:max-h-[620px] md:max-w-md md:rounded-3xl md:border" onMouseDown={(event) => event.stopPropagation()}>
            <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h3 className="font-semibold">{t("Commentaires")} ({comments.length})</h3>
              <button type="button" onClick={() => setCommentsOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="min-h-[180px] flex-1 overflow-y-auto px-4 py-4">
              {commentsLoading ? (
                <div className="space-y-3">{Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-12 w-full rounded-xl bg-white/10" />)}</div>
              ) : comments.length ? (
                <div className="space-y-4">{comments.map((comment) => (
                  <div key={comment.id} className="flex gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold">{comment.displayName.charAt(0).toUpperCase()}</div>
                    <div><p className="text-xs font-semibold text-white/70">{comment.displayName}</p><p className="mt-1 text-sm text-white/95">{comment.body}</p></div>
                  </div>
                ))}</div>
              ) : (
                <p className="py-12 text-center text-sm text-white/50">{t("Soyez le premier à commenter")}</p>
              )}
            </div>
            {isSignedIn ? (
              <form onSubmit={handleComment} className="border-t border-white/10 p-3">
                <div className="flex gap-2">
                  <Textarea value={commentBody} onChange={(event) => setCommentBody(event.target.value)} placeholder={t("Ajouter un commentaire")} maxLength={500} className="min-h-11 max-h-28 resize-none rounded-2xl border-white/10 bg-white/5 text-white" />
                  <Button type="submit" size="icon" disabled={!commentBody.trim() || commentPending} className="h-11 w-11 shrink-0 rounded-full"><Send className="h-4 w-4" /></Button>
                </div>
              </form>
            ) : (
              <div className="border-t border-white/10 p-3">
                <Link href={buildLoginUrl(getCurrentRelativeUrl())}>
                  <Button variant="outline" className="h-11 w-full rounded-full border-white/15 text-white">{t("Se connecter pour commenter")}</Button>
                </Link>
              </div>
            )}
          </section>
        </div>
      )}
    </article>
  );
}

export function ShortsPage() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [shorts, setShorts] = useState<ShortItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch("https://api.haitiannud.com/api/shorts", {
      headers: {
        Accept: "application/json",
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
    })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.ok && data.tableReady) {
          const items = Array.isArray(data.shorts) ? data.shorts : [];
          setShorts(items);
          setActiveId(items[0]?.id ?? null);
        } else {
          setShorts([]);
        }
      })
      .catch(() => {
        if (active) setShorts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.access_token]);

  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    const cards = Array.from(feed.querySelectorAll<HTMLElement>("[data-short-id]"));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveId((visible.target as HTMLElement).dataset.shortId ?? null);
      },
      { root: feed, threshold: [0.55, 0.75] }
    );
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [shorts]);

  return (
    <div className="fixed inset-0 z-[35] overflow-hidden bg-black text-white">
      {loading ? (
        <Skeleton className="h-full w-full rounded-none bg-white/5" />
      ) : shorts.length ? (
        <div ref={feedRef} className="h-full w-full snap-y snap-mandatory overflow-y-auto overscroll-y-contain">
          {shorts.map((short) => (
            <div key={short.id} data-short-id={short.id} className="h-[100dvh] snap-start snap-always">
              <ShortCard short={short} active={activeId === short.id} />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex h-full flex-col items-center justify-center px-6 text-center">
          <h1 className="font-display text-2xl font-semibold">{t("shorts.empty_title")}</h1>
          <p className="mt-2 max-w-md text-sm text-white/60">{t("Aucun Short n’a encore été ajouté dans l’admin.")}</p>
        </div>
      )}
    </div>
  );
}
