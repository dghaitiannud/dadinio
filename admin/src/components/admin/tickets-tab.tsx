import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { formatDistanceToNow } from "date-fns";
import { Inbox, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { recordAdminActivity } from "@/lib/admin-activity";
import { adminListTickets, adminReplyTicket, type SupportTicket } from "@/lib/admin-db";
import { useDateLocale } from "@/lib/date-locale";
import { cn } from "@/lib/utils";

type TicketFilter = "all" | "open" | "answered";

export function TicketsTab({ token }: { token: string }) {
  const { t } = useTranslation();
  const dateLocale = useDateLocale();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<TicketFilter>("all");
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyPending, setReplyPending] = useState(false);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const list = await adminListTickets();
      setTickets(list);
    } catch {
      toast.error(t("Erreur"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTickets();
  }, []);

  const filteredTickets = useMemo(() => {
    if (filter === "all") return tickets;
    return tickets.filter((tk) => tk.status === filter);
  }, [tickets, filter]);

  const openCount = tickets.filter((tk) => tk.status === "open").length;

  const handleReply = async () => {
    if (!selectedTicket || !replyText.trim()) return;
    setReplyPending(true);
    try {
      await adminReplyTicket(selectedTicket.id, replyText.trim());
      toast.success(t("Réponse envoyée"));
      await recordAdminActivity(token, {
        action: "ticket_replied",
        entityType: "ticket",
        entityId: selectedTicket.id,
        summary: `Reponse envoyee au ticket "${selectedTicket.subject}"`,
        metadata: { ticketId: selectedTicket.id, userId: selectedTicket.userId },
      });
      try {
        await fetch("https://api.haitiannud.com/api/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            title: "Réponse à votre ticket",
            body: `Le support a répondu à : "${selectedTicket.subject}"`,
            url: "/account",
            icon: "/logo.jpg",
            targetUserId: selectedTicket.userId,
          }),
        });
      } catch (pushErr) {
        console.warn("Échec push:", pushErr);
      }
      setSelectedTicket(null);
      setReplyText("");
      await loadTickets();
    } catch (e: any) {
      toast.error(e?.message || t("Erreur"));
    } finally {
      setReplyPending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: "all", label: t("Tous"), count: tickets.length },
              { id: "open", label: t("Ouvert"), count: openCount },
              { id: "answered", label: t("Répondu"), count: tickets.length - openCount },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface-1 text-muted-foreground hover:border-border-strong hover:text-foreground"
                )}
              >
                <span>{item.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[11px] tabular-nums",
                    active ? "bg-primary-foreground/15 text-primary-foreground" : "bg-surface-2 text-muted-foreground"
                  )}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadTickets()}
          disabled={loading}
          className="rounded-full px-3.5"
        >
          <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", loading && "animate-spin")} />
          {t("Actualiser")}
        </Button>
      </div>

      {/* Split Support Inbox */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-border bg-surface-1 lg:col-span-7">
          {filteredTickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center text-muted-foreground">
              <Inbox className="mb-2.5 h-8 w-8 opacity-30" strokeWidth={1.5} />
              <p className="text-sm">{t("admin.tickets_empty", { defaultValue: "Aucun ticket dans cette vue." })}</p>
            </div>
          ) : (
            <ul className="max-h-[600px] divide-y divide-border overflow-y-auto">
              {filteredTickets.map((tk) => {
                const selected = selectedTicket?.id === tk.id;
                return (
                  <li key={tk.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTicket(tk);
                        setReplyText(tk.reply || "");
                      }}
                      className={cn(
                        "w-full px-5 py-4 text-left transition-colors hover:bg-[var(--admin-row-hover)]",
                        selected && "bg-surface-2"
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="truncate text-sm font-semibold text-foreground">{tk.subject}</h3>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            tk.status === "open"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-success/15 text-success"
                          )}
                        >
                          {tk.status === "open"
                            ? t("Ouvert")
                            : tk.status === "answered"
                              ? t("Répondu")
                              : t("Fermé")}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{tk.message}</p>
                      <p className="mt-2 text-[11px] tabular-nums text-muted-foreground">
                        {formatDistanceToNow(new Date(tk.createdAt), { addSuffix: true, locale: dateLocale })}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-surface-1 p-5 lg:col-span-5">
          <h3 className="font-display text-base font-semibold text-foreground">{t("Répondre")}</h3>
          {selectedTicket ? (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-sm font-semibold text-foreground">{selectedTicket.subject}</p>
                <div className="mt-2 rounded-xl border border-border bg-surface-2/60 p-3.5 text-sm text-foreground">
                  {selectedTicket.message}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ticket-reply" className="text-xs font-medium">{t("Votre Réponse")}</Label>
                <Textarea
                  id="ticket-reply"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={5}
                  placeholder={t("Écrivez un message...")}
                />
              </div>
              <Button
                type="button"
                onClick={() => void handleReply()}
                disabled={!replyText.trim() || replyPending}
                className="h-10 w-full rounded-xl"
              >
                <Send className="mr-2 h-4 w-4" />
                {replyPending ? t("Envoi...") : t("Envoyer")}
              </Button>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-center text-sm text-muted-foreground">
              {t("Sélectionnez un ticket")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
