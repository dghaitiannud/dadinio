import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import {
  ChevronDown,
  EyeOff,
  Loader2,
  MessageSquare,
  SendHorizontal,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useDateLocale } from "@/lib/date-locale";
import { type Comment } from "@/lib/supabase-db";
import { buildLoginUrl, getCurrentRelativeUrl } from "@/lib/auth-redirect";
import { cn } from "@/lib/utils";

const MAX_COMMENT_LENGTH = 500;
const INITIAL_VISIBLE_COMMENTS = 6;

type CommentSort = "newest" | "oldest";

interface CommentsSectionProps {
  comments: Comment[];
  isLoadingComments: boolean;
  isSignedIn: boolean;
  isUserVip?: boolean;
  appUser: any;
  commentBody: string;
  setCommentBody: (val: string) => void;
  anonymous: boolean;
  setAnonymous: (val: boolean) => void;
  commentPending: boolean;
  handleComment: (e: React.FormEvent) => void;
}

export function CommentsSection({
  comments,
  isLoadingComments,
  isSignedIn,
  isUserVip = false,
  appUser,
  commentBody,
  setCommentBody,
  anonymous,
  setAnonymous,
  commentPending,
  handleComment,
}: CommentsSectionProps) {
  const dateLocale = useDateLocale();
  const { t } = useTranslation();
  const [sortBy, setSortBy] = useState<CommentSort>("newest");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COMMENTS);
  const [composerFocused, setComposerFocused] = useState(false);

  const sortedComments = useMemo(() => {
    const list = [...comments];
    list.sort((a, b) => {
      const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return sortBy === "newest" ? diff : -diff;
    });
    return list;
  }, [comments, sortBy]);

  const visibleComments = sortedComments.slice(0, visibleCount);
  const remainingCount = Math.max(0, sortedComments.length - visibleCount);
  const userInitial = (appUser?.displayName || appUser?.email || "U").charAt(0).toUpperCase();
  const trimmedLength = commentBody.length;
  const isNearLimit = trimmedLength >= MAX_COMMENT_LENGTH - 50;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && commentBody.trim() && !commentPending) {
      e.preventDefault();
      handleComment(e as unknown as React.FormEvent);
    }
  };

  return (
    <section
      aria-labelledby="watch-comments-heading"
      className="mt-10 border-t border-border/80 pt-8"
    >
      {/* Header + Count Pill + Sort Toggle */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2
            id="watch-comments-heading"
            className="font-display text-xl font-semibold tracking-tight md:text-2xl"
          >
            {t("watch.comments")}
          </h2>
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-border bg-surface-1 px-2 text-xs font-semibold tabular-nums text-muted-foreground">
            {comments.length}
          </span>
        </div>

        {comments.length > 1 && (
          <div className="inline-flex items-center rounded-full border border-border bg-surface-1 p-0.5 text-xs">
            {(["newest", "oldest"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSortBy(mode)}
                aria-pressed={sortBy === mode}
                className={cn(
                  "rounded-full px-3 py-1 font-medium transition-colors",
                  sortBy === mode
                    ? "bg-surface-2 text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {mode === "newest"
                  ? t("watch.sort_newest", { defaultValue: "Plus récents" })
                  : t("watch.sort_oldest", { defaultValue: "Plus anciens" })}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Composer / Auth Prompt */}
      {isSignedIn ? (
        <form
          onSubmit={handleComment}
          className={cn(
            "mb-8 rounded-2xl border bg-surface-1/75 p-4 transition-all duration-200",
            composerFocused
              ? "border-foreground/30 bg-surface-1 shadow-sm"
              : "border-border hover:border-border-strong"
          )}
        >
          <div className="flex gap-3.5">
            <Avatar
              className={cn(
                "mt-0.5 h-9 w-9 shrink-0 sm:h-10 sm:w-10",
                !anonymous && isUserVip && "ring-2 ring-vip ring-offset-2 ring-offset-background"
              )}
            >
              <AvatarFallback className="bg-surface-2 text-xs font-semibold text-foreground sm:text-sm">
                {anonymous ? <UserRound className="h-4 w-4 text-muted-foreground" /> : userInitial}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1">
              <Textarea
                placeholder={t("watch.add_comment")}
                maxLength={MAX_COMMENT_LENGTH}
                onFocus={() => setComposerFocused(true)}
                onBlur={() => setComposerFocused(false)}
                onKeyDown={handleKeyDown}
                className="min-h-[76px] resize-none border-0 bg-transparent px-0 py-1 text-sm leading-relaxed text-foreground shadow-none placeholder:text-muted-foreground/70 focus-visible:ring-0"
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
                <div className="flex items-center gap-2.5">
                  <Switch
                    id="anonymous"
                    checked={anonymous}
                    onCheckedChange={setAnonymous}
                  />
                  <Label
                    htmlFor="anonymous"
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:text-sm"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>{t("watch.post_anonymous")}</span>
                  </Label>
                </div>

                <div className="flex items-center gap-2.5">
                  {trimmedLength > 0 && (
                    <span
                      className={cn(
                        "text-[11px] tabular-nums",
                        isNearLimit ? "font-semibold text-vip" : "text-muted-foreground"
                      )}
                    >
                      {trimmedLength}/{MAX_COMMENT_LENGTH}
                    </span>
                  )}

                  {trimmedLength > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setCommentBody("")}
                      disabled={commentPending}
                      className="h-9 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
                    >
                      {t("Annuler")}
                    </Button>
                  )}

                  <Button
                    type="submit"
                    size="sm"
                    className="h-9 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 sm:text-sm"
                    disabled={!commentBody.trim() || commentPending}
                  >
                    {commentPending ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <SendHorizontal className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    {t("watch.comment_btn")}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="mb-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-surface-1/70 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground">
              <MessageSquare className="h-4 w-4" />
            </span>
            <p className="text-sm text-muted-foreground">{t("watch.login_to_discuss")}</p>
          </div>
          <Link href={buildLoginUrl(getCurrentRelativeUrl())}>
            <Button variant="default" size="sm" className="h-9 rounded-full px-5 font-semibold">
              {t("nav.login")}
            </Button>
          </Link>
        </div>
      )}

      {/* Comments Thread */}
      <div className="space-y-3">
        {isLoadingComments ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex gap-3.5 rounded-2xl border border-border/60 bg-surface-1/40 p-4"
            >
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            </div>
          ))
        ) : visibleComments.length > 0 ? (
          <>
            {visibleComments.map((comment: Comment) => {
              const displayAuthor = comment.anonymous
                ? t("watch.anonymous")
                : comment.displayName || t("watch.user");
              const initial = displayAuthor.charAt(0).toUpperCase();

              return (
                <motion.article
                  key={comment.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className="flex gap-3.5 rounded-2xl border border-border/60 bg-surface-1/45 p-4 transition-colors hover:border-border hover:bg-surface-1/80"
                >
                  <Avatar className="mt-0.5 h-9 w-9 shrink-0">
                    <AvatarFallback
                      className={cn(
                        "text-xs font-semibold",
                        comment.anonymous
                          ? "bg-surface-2 text-muted-foreground"
                          : "bg-surface-2 text-foreground"
                      )}
                    >
                      {comment.anonymous ? (
                        <UserRound className="h-4 w-4" />
                      ) : (
                        initial
                      )}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-foreground">
                        {displayAuthor}
                      </span>
                      {comment.anonymous && (
                        <span className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {t("watch.anonymous")}
                        </span>
                      )}
                      <time
                        dateTime={comment.createdAt}
                        className="text-xs tabular-nums text-muted-foreground"
                      >
                        {formatDistanceToNow(new Date(comment.createdAt), {
                          addSuffix: true,
                          locale: dateLocale,
                        })}
                      </time>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/90">
                      {comment.body}
                    </p>
                  </div>
                </motion.article>
              );
            })}

            {remainingCount > 0 && (
              <div className="pt-2 text-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setVisibleCount((prev) => prev + 10)}
                  className="h-9 rounded-full border-border px-5 text-xs font-semibold hover:bg-surface-2"
                >
                  <ChevronDown className="mr-1.5 h-3.5 w-3.5" />
                  {t("watch.load_more_comments", {
                    count: remainingCount,
                    defaultValue: `Afficher plus de commentaires (${remainingCount})`,
                  })}
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface-1/30 px-6 py-12 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-1 text-muted-foreground">
              <MessageSquare className="h-5 w-5" />
            </span>
            <p className="text-sm font-medium text-foreground">{t("watch.first_comment")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("watch.comments_empty_hint", {
                defaultValue: "Partagez votre avis avec la communauté.",
              })}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
