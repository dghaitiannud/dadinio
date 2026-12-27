import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";
import { useDateLocale } from "@/lib/date-locale";
import { type Comment } from "@/lib/supabase-db";
import { buildLoginUrl, getCurrentRelativeUrl } from "@/lib/auth-redirect";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";

interface CommentsSectionProps {
  comments: Comment[];
  isLoadingComments: boolean;
  isSignedIn: boolean;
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

  return (
    <section className="mt-10 border-t border-border pt-8">
      <h2 className="mb-6 font-serif text-xl font-semibold tracking-tight">
        {t("watch.comments")}{" "}
        <span className="font-sans text-base font-normal text-muted-foreground">
          {comments.length || 0}
        </span>
      </h2>

      {isSignedIn ? (
        <form onSubmit={handleComment} className="mb-8 rounded-2xl border border-border bg-card p-4">
          <div className="flex gap-4">
            <Avatar className="h-10 w-10 shrink-0">
              <AvatarFallback className="bg-muted font-semibold text-foreground">
                {(appUser?.displayName || appUser?.email || "U").charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <Textarea
                placeholder={t("watch.add_comment")}
                className="mb-3 min-h-[80px] resize-none bg-background"
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Switch id="anonymous" checked={anonymous} onCheckedChange={setAnonymous} />
                  <Label htmlFor="anonymous" className="text-sm text-muted-foreground">
                    {t("watch.post_anonymous")}
                  </Label>
                </div>
                <Button
                  type="submit"
                  className="h-10 rounded-full px-6 font-semibold"
                  disabled={!commentBody.trim() || commentPending}
                >
                  {t("watch.comment_btn")}
                </Button>
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="mb-8 rounded-2xl border border-border bg-card p-6 text-center">
          <p className="text-muted-foreground mb-4">{t("watch.login_to_discuss")}</p>
          <Link href={buildLoginUrl(getCurrentRelativeUrl())}>
            <Button variant="outline" className="h-10 rounded-full px-6">
              {t("nav.login")}
            </Button>
          </Link>
        </div>
      )}

      <div className="space-y-6">
        {isLoadingComments ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-4">
              <Skeleton className="w-10 h-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="w-32 h-4" />
                <Skeleton className="w-full h-4" />
              </div>
            </div>
          ))
        ) : comments.length > 0 ? (
          comments.map((comment: Comment) => (
            <div key={comment.id} className="flex gap-4">
              <Avatar className="h-10 w-10 shrink-0">
                <AvatarFallback>
                  {(comment.displayName || "U").charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="font-semibold text-sm">
                    {comment.anonymous
                      ? t("watch.anonymous")
                      : comment.displayName || t("watch.user")}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(comment.createdAt), {
                      addSuffix: true,
                      locale: dateLocale,
                    })}
                  </span>
                </div>
                <p className="text-sm text-foreground/90">{comment.body}</p>
              </div>
            </div>
          ))
        ) : (
          <p className="text-muted-foreground text-center py-8">{t("watch.first_comment")}</p>
        )}
      </div>
    </section>
  );
}
