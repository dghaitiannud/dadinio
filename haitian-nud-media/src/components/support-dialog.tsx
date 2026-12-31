import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import {
  Send,
  Headset,
  MessageSquare,
  HelpCircle,
  ExternalLink,
  Mail,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { buildLoginUrl, getCurrentRelativeUrl } from "@/lib/auth-redirect";
import { useSiteSettings } from "@/lib/site-settings";
import { useSupportModal, type SupportTab } from "@/lib/support-modal-context";
import { createTicket, listMyTickets, type SupportTicket } from "@/lib/supabase-db";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { DiscreteTabs } from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

const API_CHAT_URL = "https://api.haitiannud.com/api/support/chat";

interface ChatMsg {
  role: "user" | "bot";
  content: string;
}

type MessageBlock =
  | { type: "heading"; content: string }
  | { type: "paragraph"; content: string }
  | { type: "ul" | "ol"; content: string[] };

const inlinePattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;

function renderInline(text: string, keyPrefix: string) {
  return text
    .split(inlinePattern)
    .filter(Boolean)
    .map((part, index) => {
      const key = `${keyPrefix}-${index}`;
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={key} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("*") && part.endsWith("*")) {
        return <em key={key}>{part.slice(1, -1)}</em>;
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code key={key} className="rounded bg-surface-3 px-1 py-0.5 font-mono text-[0.85em]">
            {part.slice(1, -1)}
          </code>
        );
      }
      const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        return (
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-vip underline underline-offset-2"
          >
            {linkMatch[1]}
          </a>
        );
      }
      return part;
    });
}

function MessageContent({ content }: { content: string }) {
  const lines = content.replace(/\r/g, "").split("\n");
  const blocks: MessageBlock[] = [];
  let paragraph: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let listItems: string[] = [];

  const flushParagraph = () => {
    const value = paragraph.join(" ").trim();
    if (value) blocks.push({ type: "paragraph", content: value });
    paragraph = [];
  };
  const flushList = () => {
    if (listType && listItems.length) blocks.push({ type: listType, content: listItems });
    listType = null;
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      return;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    const nextLine = lines.slice(index + 1).find((c) => c.trim())?.trim() ?? "";
    const nextIsList = /^([-*•]\s+|\d+[.)]\s+)/.test(nextLine);
    const plainHeading =
      !headingMatch &&
      !bulletMatch &&
      !orderedMatch &&
      line.length <= 72 &&
      !/[.!?]$/.test(line) &&
      nextIsList;

    if (headingMatch || plainHeading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", content: headingMatch ? headingMatch[1] : line });
      return;
    }

    if (bulletMatch || orderedMatch) {
      flushParagraph();
      const nextType = bulletMatch ? "ul" : "ol";
      if (listType !== nextType) flushList();
      listType = nextType;
      listItems.push((bulletMatch ?? orderedMatch)![1]);
      return;
    }

    flushList();
    paragraph.push(line);
  });

  flushParagraph();
  flushList();

  return (
    <div className="space-y-2 break-words">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return (
            <h4 key={index} className="pt-0.5 text-sm font-semibold leading-snug text-foreground">
              {renderInline(block.content, `h-${index}`)}
            </h4>
          );
        }
        if (block.type === "paragraph") {
          return (
            <p key={index} className="text-sm leading-relaxed">
              {renderInline(block.content, `p-${index}`)}
            </p>
          );
        }
        const ListTag = block.type === "ol" ? "ol" : "ul";
        return (
          <ListTag
            key={index}
            className={
              block.type === "ol"
                ? "list-decimal space-y-1 pl-5 text-sm leading-relaxed"
                : "list-disc space-y-1 pl-5 text-sm leading-relaxed"
            }
          >
            {block.content.map((item, itemIndex) => (
              <li key={itemIndex}>{renderInline(item, `l-${index}-${itemIndex}`)}</li>
            ))}
          </ListTag>
        );
      })}
    </div>
  );
}

/**
 * Unified Support & Help Center Modal (replaces FloatingSupport widget).
 * Renders as a centered Dialog on desktop and a smooth Vaul Drawer on mobile.
 */
export function SupportDialog() {
  const { t } = useTranslation();
  const { isSignedIn, appUser } = useAuth();
  const { settings } = useSiteSettings();
  const { open, activeTab, setOpen, setActiveTab } = useSupportModal();
  const [, setLocation] = useLocation();
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    {
      role: "bot",
      content: t("support.assistant_greeting", {
        defaultValue:
          "Bonjour, je suis Dafca, l'assistant virtuel HAITIAN NUD. Posez-moi vos questions sur les abonnements VIP, les paiements MonCash/NatCash ou votre compte.",
      }),
    },
  ]);

  const [subject, setSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketSuccess, setTicketSuccess] = useState(false);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const sessionIdRef = useRef<string>("");

  useEffect(() => {
    if (typeof window !== "undefined" && !sessionIdRef.current) {
      sessionIdRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `support-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    }
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isTyping, open]);

  useEffect(() => {
    if (open && activeTab === "ticket" && appUser?.id) {
      listMyTickets(appUser.id)
        .then(setTickets)
        .catch(() => undefined);
    }
  }, [open, activeTab, appUser?.id]);

  const quickPrompts = [
    t("support.quick_vip_prices", { defaultValue: "Quels sont les tarifs VIP ?" }),
    t("support.quick_payment", { defaultValue: "Comment payer par MonCash ou NatCash ?" }),
    t("support.quick_receipt", { defaultValue: "Mon reçu est en attente de validation" }),
  ];

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || isTyping) return;

    setMessages((prev) => [...prev, { role: "user", content: text }]);
    if (!textOverride) setInput("");
    setIsTyping(true);

    try {
      const res = await fetch(API_CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatInput: text,
          sessionId: sessionIdRef.current,
        }),
      });
      if (!res.ok) throw new Error("Network error");
      const data = await res.json();
      const reply =
        data.output ?? data.text ?? t("Désolé, je n'ai pas pu traiter votre demande.");
      setMessages((prev) => [...prev, { role: "bot", content: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          content: t("Erreur de connexion. Réessayez dans un instant ou contactez un humain."),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !ticketMessage.trim() || !appUser?.id) return;

    setTicketLoading(true);
    try {
      await createTicket(appUser.id, subject.trim(), ticketMessage.trim());
      setTicketSuccess(true);
      setSubject("");
      setTicketMessage("");
      toast.success(t("Message envoyé au support"));
      const updated = await listMyTickets(appUser.id);
      setTickets(updated);
      setTimeout(() => setTicketSuccess(false), 3500);
    } catch (err: any) {
      toast.error(err?.message || t("Erreur d'envoi"));
    } finally {
      setTicketLoading(false);
    }
  };

  const faqItems = [
    {
      q: t("support.faq_1_q", { defaultValue: "Quels sont les tarifs du Pass VIP ?" }),
      a: t("support.faq_1_a", {
        defaultValue:
          "Découverte (7 jours) : 900 HTG ($7), Mensuel (1 mois) : 3 000 HTG ($23), Trimestriel (3 mois) : 9 000 HTG ($69) et Annuel (1 an) : 28 000 HTG ($215, -22 %).",
      }),
    },
    {
      q: t("support.faq_2_q", { defaultValue: "Comment payer par MonCash, NatCash ou depuis l'étranger ?" }),
      a: t("support.faq_2_a", {
        defaultValue:
          "Le paiement automatique via Tranzak (MonCash et NatCash) active votre accès instantanément. Vous pouvez aussi effectuer un transfert NatCash ou TapTap Send et téléverser votre reçu depuis la page Offres.",
      }),
    },
    {
      q: t("support.faq_3_q", { defaultValue: "Comment fonctionne le Profil Ami VIP ?" }),
      a: t("support.faq_3_a", {
        defaultValue:
          "Un titulaire VIP actif peut inviter un ami depuis son espace Compte. Une fois l'invitation acceptée, votre ami profite des avantages VIP jusqu'à la même date d'expiration que votre abonnement.",
      }),
    },
    {
      q: t("support.faq_4_q", { defaultValue: "Combien d'appareils puis-je connecter en même temps ?" }),
      a: t("support.faq_4_a", {
        defaultValue:
          "Les membres VIP peuvent connecter jusqu'à 5 appareils simultanément (téléphone, tablette, ordinateur, Smart TV) et gérer leurs sessions actives dans Compte.",
      }),
    },
  ];

  const tabs: { id: SupportTab; label: string; icon: ReactNode }[] = [
    {
      id: "assistant",
      label: t("support.tab_assistant", { defaultValue: "Assistant Dafca" }),
      icon: <MessageSquare className="h-3.5 w-3.5" />,
    },
    {
      id: "ticket",
      label: t("support.tab_ticket", { defaultValue: "Ticket" }),
      icon: <Headset className="h-3.5 w-3.5" />,
    },
    {
      id: "contact",
      label: t("support.tab_contact", { defaultValue: "Contacts & FAQ" }),
      icon: <HelpCircle className="h-3.5 w-3.5" />,
    },
  ];

  const body = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-5 pb-3 pt-1">
        <DiscreteTabs
          items={tabs}
          value={activeTab}
          onChange={setActiveTab}
          layoutId="support-dialog-tabs"
          fullWidth
        />
      </div>

      {/* TAB 1: AI ASSISTANT DAFCA */}
      {activeTab === "assistant" && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto px-5 py-3"
          >
            {messages.map((m, i) => (
              <div
                key={i}
                className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "rounded-2xl px-3.5 py-2.5",
                    m.role === "user"
                      ? "max-w-[82%] bg-primary text-sm text-primary-foreground whitespace-pre-wrap"
                      : "max-w-[92%] border border-border bg-surface-1 text-foreground"
                  )}
                >
                  {m.role === "bot" ? <MessageContent content={m.content} /> : m.content}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-border bg-surface-1 px-3.5 py-2 text-xs text-muted-foreground">
                  {t("En train d'écrire...")}
                </div>
              </div>
            )}

            {messages.length <= 2 && !isTyping && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-full border border-border bg-surface-1 px-3 py-1.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2 border-t border-border bg-surface-1/60 px-4 py-3 pb-safe"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("Écrivez un message...")}
              aria-label={t("Écrivez un message...")}
              className="h-11 rounded-full border-input bg-background px-4"
            />
            <Button
              type="submit"
              size="icon"
              disabled={isTyping || !input.trim()}
              aria-label={t("Envoyer")}
              className="h-11 w-11 shrink-0 rounded-full"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}

      {/* TAB 2: SUPPORT TICKET */}
      {activeTab === "ticket" && (
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-3 pb-6">
          {!isSignedIn ? (
            <div className="flex flex-col items-center rounded-2xl border border-border bg-surface-1 px-6 py-10 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 text-muted-foreground">
                <Lock className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold">
                {t("support.ticket_login_title", { defaultValue: "Connexion requise pour ouvrir un ticket" })}
              </p>
              <p className="mt-1.5 max-w-xs text-xs text-muted-foreground">
                {t("support.ticket_login_desc", {
                  defaultValue:
                    "Connectez-vous pour suivre vos demandes avec notre équipe, ou utilisez l'Assistant Dafca et WhatsApp/Telegram dès maintenant.",
                })}
              </p>
              <Button
                className="mt-5 h-10 rounded-full px-6"
                onClick={() => {
                  setOpen(false);
                  setLocation(buildLoginUrl(getCurrentRelativeUrl()));
                }}
              >
                {t("Se connecter")}
              </Button>
            </div>
          ) : ticketSuccess ? (
            <div className="flex flex-col items-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-6 py-10 text-center">
              <CheckCircle2 className="mb-3 h-8 w-8 text-emerald-500" />
              <p className="text-sm font-semibold text-foreground">
                {t("Votre message a bien été transmis !")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("L'équipe vous répondra sous peu.")}
              </p>
            </div>
          ) : (
            <form onSubmit={handleTicketSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="support-subject" className="text-xs font-medium text-muted-foreground">
                  {t("common.subject")}
                </label>
                <Input
                  id="support-subject"
                  placeholder={t("Ex: Problème d'abonnement")}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="h-11 bg-surface-1"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="support-msg" className="text-xs font-medium text-muted-foreground">
                  {t("common.message")}
                </label>
                <Textarea
                  id="support-msg"
                  placeholder={t("Décrivez votre problème en détail...")}
                  rows={4}
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  className="resize-none bg-surface-1"
                  required
                />
              </div>
              <Button
                type="submit"
                className="h-11 w-full rounded-full font-semibold"
                disabled={ticketLoading || !subject.trim() || !ticketMessage.trim()}
              >
                {ticketLoading ? t("Envoi...") : t("Envoyer la demande")}
              </Button>
            </form>
          )}

          {isSignedIn && tickets.length > 0 && (
            <div className="space-y-2.5 border-t border-border pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("Mes Demandes")} ({tickets.length})
              </h4>
              {tickets.slice(0, 5).map((tk) => (
                <div
                  key={tk.id}
                  className="space-y-1.5 rounded-xl border border-border bg-surface-1 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium">{tk.subject}</span>
                    <Badge variant="secondary" className="shrink-0 rounded-full text-[10px]">
                      {tk.status === "open"
                        ? t("Ouvert")
                        : tk.status === "answered"
                        ? t("Répondu")
                        : t("Fermé")}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{tk.message}</p>
                  {tk.reply && (
                    <div className="rounded-lg bg-surface-2 p-2.5 text-xs text-foreground">
                      <span className="font-semibold">{t("Support :")} </span>
                      {tk.reply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DIRECT CONTACTS & FAQ */}
      {activeTab === "contact" && (
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-3 pb-6">
          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface-1">
            {settings.support_whatsapp_url && (
              <a
                href={settings.support_whatsapp_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-4 py-3.5 text-sm transition-colors hover:bg-surface-2"
              >
                <div>
                  <div className="font-medium text-foreground">WhatsApp Support 24/7</div>
                  {settings.support_whatsapp_phone && (
                    <div className="text-xs text-muted-foreground">{settings.support_whatsapp_phone}</div>
                  )}
                </div>
                <ExternalLink className="h-4 w-4 text-muted-foreground" />
              </a>
            )}
            {settings.support_telegram_url && (
              <a
                href={settings.support_telegram_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-4 py-3.5 text-sm transition-colors hover:bg-surface-2"
              >
                <div>
                  <div className="font-medium text-foreground">Telegram Support</div>
                  <div className="text-xs text-muted-foreground">{t("support.telegram_fast", { defaultValue: "Réponse rapide de l'équipe" })}</div>
                </div>
                <ExternalLink className="h-4 w-4 text-muted-foreground" />
              </a>
            )}
            {settings.support_email && (
              <a
                href={`mailto:${settings.support_email}`}
                className="flex items-center justify-between px-4 py-3.5 text-sm transition-colors hover:bg-surface-2"
              >
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="font-medium text-foreground">Email</div>
                    <div className="text-xs text-muted-foreground">{settings.support_email}</div>
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 text-muted-foreground" />
              </a>
            )}
          </div>

          <div>
            <h4 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("support.faq_title", { defaultValue: "Questions fréquentes" })}
            </h4>
            <Accordion
              type="single"
              collapsible
              className="overflow-hidden rounded-2xl border border-border bg-surface-1 px-4"
            >
              {faqItems.map((item, idx) => (
                <AccordionItem key={idx} value={`faq-${idx}`} className="border-border/60 last:border-b-0">
                  <AccordionTrigger className="py-3.5 text-left text-sm font-medium hover:no-underline">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="pb-4 text-xs leading-relaxed text-muted-foreground">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      )}
    </div>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-[620px] max-h-[88dvh] max-w-[520px] flex-col gap-0 overflow-hidden rounded-2xl border border-border-strong bg-popover p-0">
          <DialogHeader className="border-b border-border px-5 py-4">
            <DialogTitle className="font-display text-lg font-semibold">
              {t("support.help_center", { defaultValue: "Centre d'aide" })}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t("support.modal_subtitle", {
                defaultValue: "Assistant IA Dafca, support humain 24/7 et réponses rapides.",
              })}
            </DialogDescription>
          </DialogHeader>
          {body}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerContent className="flex h-[86dvh] max-h-[86dvh] flex-col rounded-t-[24px] border-border-strong bg-popover p-0">
        <DrawerHeader className="border-b border-border px-5 pb-3 pt-2 text-left">
          <DrawerTitle className="font-display text-lg font-semibold">
            {t("support.help_center", { defaultValue: "Centre d'aide" })}
          </DrawerTitle>
          <DrawerDescription className="text-xs text-muted-foreground">
            {t("support.modal_subtitle", {
              defaultValue: "Assistant IA Dafca, support humain 24/7 et réponses rapides.",
            })}
          </DrawerDescription>
        </DrawerHeader>
        {body}
      </DrawerContent>
    </Drawer>
  );
}
