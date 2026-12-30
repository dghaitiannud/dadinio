import { useTranslation } from "react-i18next";
import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { buildLoginUrl } from "@/lib/auth-redirect";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import { useSiteSettings } from "@/lib/site-settings";
import { useSupportModal } from "@/lib/support-modal-context";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowUpRight,
  Ban,
  BellRing,
  Check,
  Copy,
  Crown,
  Download,
  FileImage,
  Film,
  Gauge,
  Hand,
  Headphones,
  HelpCircle,
  Infinity as InfinityIcon,
  Loader2,
  Lock,
  MonitorPlay,
  ShieldAlert,
  ShieldCheck,
  Tv,
  UserPlus,
  Zap,
} from "lucide-react";
import { PaymentLogos } from "@/components/payment-logos";
import {
  AnimatedStepper,
  DiscreteTabs,
  MOTION_SPRINGS,
  TransactionStatusBadge,
} from "@/components/motion/primitives";
import { cn } from "@/lib/utils";
import { isPushSupported, getPushPermission, subscribeToPush, notifyAdminsOfVipRequest } from "@/lib/push-notifications";

const SUBSCRIPTION_PLANS = [
  { id: "decouverte", name: "Découverte", priceUsd: 7, htg: 900, days: 7 },
  { id: "mensuel", name: "Mensuel", priceUsd: 23, htg: 3000, days: 30, popular: true },
  { id: "trimestriel", name: "Trimestriel", priceUsd: 69, htg: 9000, days: 90 },
  { id: "annuel", name: "Annuel", priceUsd: 215, htg: 28000, days: 365, saveBadgeKey: "plans.save_22" as const },
];

type Plan = (typeof SUBSCRIPTION_PLANS)[number];
type Step = "info" | "payment" | "success";
type Method = "auto" | "manual";

const VIP_BENEFITS = [
  { key: "plans.benefit_unlimited_access", icon: InfinityIcon },
  { key: "plans.benefit_ad_free", icon: Ban },
  { key: "plans.benefit_support_247", icon: Headphones, hasSupportLinks: true },
  { key: "plans.benefit_full_hd", icon: MonitorPlay },
  { key: "plans.benefit_multi_device", icon: Tv },
  { key: "plans.benefit_friend_profile", icon: UserPlus },
  { key: "plans.benefit_creators_catalog", icon: Film },
  { key: "plans.benefit_fast_playback", icon: Gauge },
  { key: "plans.benefit_offline_downloads", icon: Download },
] as const;

export function Plans() {
  const { t, i18n } = useTranslation();
  const { isSignedIn, appUser, isVip: isUserVip } = useAuth();
  const { settings } = useSiteSettings();
  const { openSupport } = useSupportModal();
  const [, setLocation] = useLocation();

  const supported = isPushSupported();

  const [step, setStep] = useState<Step>("info");
  const [selectedPlanId, setSelectedPlanId] = useState<string>("mensuel");
  const [showRenewalPlans, setShowRenewalPlans] = useState(false);
  const [method, setMethod] = useState<Method>("auto");
  const [origin, setOrigin] = useState<"abroad" | "haiti">("haiti");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pushPending, setPushPending] = useState(false);
  const [copied, setCopied] = useState(false);

  const supportContacts = {
    whatsappUrl: settings.support_whatsapp_url,
    telegramUrl: settings.support_telegram_url,
  };
  const natcashNumber = settings.manual_natcash_number;
  const natcashName = settings.manual_natcash_name;
  const communityLinks = [
    { label: t("Groupe WhatsApp VIP 1"), url: settings.community_whatsapp_group_1_url },
    { label: t("Groupe WhatsApp VIP 2"), url: settings.community_whatsapp_group_2_url },
    { label: t("Canal officiel Telegram"), url: settings.social_telegram_channel_url },
  ].filter((item) => Boolean(item.url));

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const selectedPlan = SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) || SUBSCRIPTION_PLANS[1];
  const planName = (p: Plan) => t(`plans.name.${p.id}`);
  const planDuration = (p: Plan) => t(`plans.duration.${p.id}`);
  const fmtHtg = (n: number) => t("plans.htg_currency", { amount: n.toLocaleString(i18n.language) });
  const fmtPriceLine = (p: Plan) =>
    t("plans.price_line", { htg: p.htg.toLocaleString(i18n.language), usd: p.priceUsd });

  const accessUntil = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + selectedPlan.days);
    try {
      return d.toLocaleDateString(i18n.language, { day: "numeric", month: "long", year: "numeric" });
    } catch {
      return d.toLocaleDateString();
    }
  }, [selectedPlan.days, i18n.language]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.size > 5 * 1024 * 1024) {
        toast.error(t("Le fichier est trop lourd. Maximum 5 Mo autorisé."));
        e.target.value = "";
        return;
      }
      const allowedTypes = ["image/jpeg", "image/png", "image/jpg"];
      if (!allowedTypes.includes(selectedFile.type)) {
        toast.error(t("Format non supporté. Veuillez envoyer une image (JPG, JPEG ou PNG)."));
        e.target.value = "";
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleActivatePush = async () => {
    setPushPending(true);
    try {
      const ok = await subscribeToPush((appUser as any)?.id);
      if (ok) {
        toast.success(t("Notifications système activées !"));
      } else if (getPushPermission() === "denied") {
        toast.error(t("Veuillez autoriser les notifications dans les paramètres de votre navigateur."));
      } else {
        toast.error(t("Échec de la souscription aux notifications."));
      }
    } finally {
      setPushPending(false);
    }
  };

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(natcashNumber.replace(/\s/g, ""));
      setCopied(true);
      toast.success(t("plans.copied"));
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // number stays visible
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn || !appUser) {
      toast.error(t("Veuillez vous connecter pour soumettre votre paiement."));
      return;
    }
    if (!file) {
      toast.error(t("Veuillez téléverser votre reçu de paiement."));
      return;
    }
    if (supported && getPushPermission() !== "granted") {
      toast.error(t("Action requise : Veuillez activer les notifications système avant d'envoyer."));
      return;
    }

    setIsSubmitting(true);
    try {
      const fileExt = file.name.split(".").pop();
      const filePath = `${(appUser as any).id}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("vip-proofs")
        .upload(filePath, file, { cacheControl: "3600", upsert: false });
      if (uploadError) throw new Error(`Erreur upload : ${uploadError.message}`);

      const { error: dbError } = await supabase.from("vip_requests").insert({
        user_id: (appUser as any).id,
        user_email: (appUser as any).email,
        payment_method: "natcash",
        plan_id: selectedPlan.id,
        plan_name: selectedPlan.name,
        amount_usd: selectedPlan.priceUsd,
        duration_days: selectedPlan.days,
        proof_url: filePath,
        status: "pending",
      });
      if (dbError) throw dbError;

      try {
        await notifyAdminsOfVipRequest();
      } catch (pushErr) {
        console.error("Échec notification admin:", pushErr);
      }

      toast.success(t("Preuve de paiement reçue avec succès !"));
      setStep("success");
    } catch (err: any) {
      toast.error(err?.message || t("Une erreur est survenue lors de l'envoi."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const goToPayment = () => {
    if (!isSignedIn) {
      setLocation(buildLoginUrl("/plans"));
      return;
    }
    setStep("payment");
  };

  const startAutomatic = () => setLocation(`/tranzak-checkout?planId=${selectedPlan.id}`);

  const stepIndex = step === "info" ? 0 : step === "payment" ? 1 : 2;

  const BenefitsSection = (
    <div className="mt-12">
      <div className="mb-5">
        <h2 className="font-display text-2xl font-semibold tracking-tight">{t("plans.benefits_title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("plans.benefits_subtitle")}</p>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {VIP_BENEFITS.map((item) => {
          const Icon = item.icon;
          return (
            <li
              key={item.key}
              className="flex items-start gap-3 rounded-2xl border border-border bg-surface-1 p-4"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-vip-subtle text-vip">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-snug text-foreground">{t(item.key)}</p>
                {"hasSupportLinks" in item && item.hasSupportLinks && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {supportContacts.whatsappUrl && (
                      <a
                        href={supportContacts.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-foreground transition-colors hover:border-vip-border hover:text-vip"
                      >
                        WhatsApp <ArrowUpRight className="h-3 w-3" />
                      </a>
                    )}
                    {supportContacts.telegramUrl && (
                      <a
                        href={supportContacts.telegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-foreground transition-colors hover:border-vip-border hover:text-vip"
                      >
                        Telegram <ArrowUpRight className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );

  const Summary = (
    <aside className="rounded-3xl border border-border bg-surface-1 p-6 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {t("plans.summary_title")}
        </p>
        <span className="rounded-full bg-vip-subtle px-2.5 py-0.5 text-[11px] font-semibold text-vip">
          VIP
        </span>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <h3 className="font-display text-2xl font-semibold tracking-tight">{planName(selectedPlan)}</h3>
        <span className="text-sm text-muted-foreground">{planDuration(selectedPlan)}</span>
      </div>

      <div className="mt-6 flex items-end justify-between border-t border-border pt-5">
        <span className="text-sm text-muted-foreground">{t("plans.total")}</span>
        <div className="text-right">
          <div className="font-display text-3xl font-semibold leading-none tracking-tight tabular-nums">
            {fmtHtg(selectedPlan.htg)}
          </div>
          <div className="mt-1.5 text-sm tabular-nums text-muted-foreground">
            ${selectedPlan.priceUsd} USD
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{t("plans.access_until", { date: accessUntil })}</p>

      <ul className="mt-5 space-y-2.5 border-t border-border pt-5 text-sm">
        {(
          [
            "plans.benefit_unlimited_access",
            "plans.benefit_ad_free",
            "plans.benefit_full_hd",
            "plans.benefit_offline_downloads",
          ] as const
        ).map((k) => (
          <li key={k} className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-vip" strokeWidth={2.5} />
            <span className="text-foreground/90">{t(k)}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => openSupport("assistant")}
        className="mt-6 flex w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2/60 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
      >
        <HelpCircle className="h-3.5 w-3.5" />
        <span>{t("plans.need_help_payment", { defaultValue: "Une question sur le paiement ?" })}</span>
      </button>
    </aside>
  );

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1200px] px-4 pb-44 pt-8 sm:px-6 md:pb-24 md:pt-14">
      {step !== "success" && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <AnimatedStepper
            currentIndex={stepIndex}
            steps={[
              { id: "info", label: t("plans.step_plan") },
              { id: "payment", label: t("plans.step_payment") },
              { id: "success", label: t("plans.step_done") },
            ]}
          />
          <button
            type="button"
            onClick={() => openSupport("assistant")}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>{t("support.help_center", { defaultValue: "Centre d'aide" })}</span>
          </button>
        </div>
      )}

      {/* ================= STEP 1: SELECT PLAN ================= */}
      {step === "info" && (
        <div className="animate-page-fade">
          {isUserVip && !showRenewalPlans ? (
            <div className="mx-auto max-w-3xl py-6">
              <div className="mx-auto max-w-md text-center">
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-vip text-vip-foreground">
                  <Crown className="h-6 w-6" />
                </div>
                <TransactionStatusBadge
                  state="success"
                  label={t("plans.vip_active_title")}
                  className="mb-4"
                />
                <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
                  {t("plans.vip_active_title")}
                </h1>
                <p className="mt-3 text-sm text-muted-foreground">{t("plans.vip_active_sub")}</p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <Button
                    variant="vip"
                    size="lg"
                    onClick={() => setLocation("/vip-catalog")}
                    className="rounded-full"
                  >
                    {t("Explorer le catalogue privé")}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => setShowRenewalPlans(true)}
                    className="rounded-full"
                  >
                    {t("account.extend")}
                  </Button>
                </div>
              </div>
              {BenefitsSection}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
              <section className="lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-vip">
                  HAITIAN NUD VIP
                </p>
                <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
                  {t("plans.hero_title")}
                </h1>
                <p className="mt-3 max-w-lg text-base text-muted-foreground">{t("plans.hero_sub")}</p>

                <div role="radiogroup" aria-label={t("plans.hero_title")} className="mt-8 space-y-3">
                  {SUBSCRIPTION_PLANS.map((p) => {
                    const selected = p.id === selectedPlanId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setSelectedPlanId(p.id)}
                        className={cn(
                          "relative flex w-full items-center gap-4 rounded-2xl border bg-surface-1 px-5 py-4 text-left outline-none transition-colors",
                          "focus-visible:ring-2 focus-visible:ring-vip focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                          selected ? "border-vip bg-vip-subtle" : "border-border hover:border-border-strong"
                        )}
                      >
                        {selected && (
                          <motion.span
                            layoutId="selected-plan-ring"
                            transition={MOTION_SPRINGS.snappy}
                            className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-vip"
                          />
                        )}

                        <span
                          aria-hidden="true"
                          className={cn(
                            "relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                            selected ? "border-vip bg-vip text-vip-foreground" : "border-muted-foreground/40"
                          )}
                        >
                          {selected && <Check className="h-3 w-3" strokeWidth={3.5} />}
                        </span>

                        <span className="relative z-10 min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-base font-semibold text-foreground">
                              {planName(p)} ({planDuration(p)})
                            </span>
                            {p.popular && (
                              <span className="rounded-full bg-vip px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-vip-foreground">
                                {t("plans.most_chosen")}
                              </span>
                            )}
                            {"saveBadgeKey" in p && p.saveBadgeKey && (
                              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-500">
                                {t(p.saveBadgeKey)}
                              </span>
                            )}
                          </span>
                          <span className="mt-1 block text-xs font-medium tabular-nums text-muted-foreground">
                            {fmtPriceLine(p)}
                          </span>
                        </span>

                        <span className="relative z-10 shrink-0 text-right">
                          <span className="block font-display text-xl font-semibold tabular-nums text-foreground">
                            {fmtHtg(p.htg)}
                          </span>
                          <span className="block text-xs tabular-nums text-muted-foreground">
                            ${p.priceUsd} USD
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Note de sécurité sous les formules (le CTA mobile est fixé dans la capsule flottante) */}
                <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground lg:hidden">
                  <Lock className="h-3.5 w-3.5" /> {t("plans.secure_note")}
                </p>

                {BenefitsSection}

                {communityLinks.length > 0 && (
                  <div className="mt-12">
                    <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      {t("plans.communities_title")}
                    </h2>
                    <div className="mt-3 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface-1">
                      {communityLinks.map((l) => (
                        <a
                          key={`${l.label}-${l.url}`}
                          href={l.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between px-5 py-3.5 text-sm transition-colors hover:bg-surface-2"
                        >
                          <span className="font-medium">{l.label}</span>
                          <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <div className="hidden lg:col-span-5 lg:block">
                <div className="sticky top-24 space-y-4">
                  {Summary}
                  <Button variant="vip" size="lg" onClick={goToPayment} className="w-full rounded-full">
                    {isSignedIn ? t("plans.continue") : t("plans.sign_in_to_continue")}
                  </Button>
                  <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                    <Lock className="h-3.5 w-3.5" /> {t("plans.secure_note")}
                  </p>
                </div>
              </div>

              {/* Sticky Floating Mobile Bar above Liquid Glass Bottom Nav (no chat button overlap) */}
              {typeof document !== "undefined" &&
                createPortal(
                  <div className="pointer-events-none fixed inset-x-0 bottom-[82px] z-40 px-3 md:bottom-5 lg:hidden">
                    <div className="liquid-glass pointer-events-auto mx-auto flex max-w-[392px] items-center gap-3 rounded-full p-2 pl-4">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-foreground">
                          {planName(selectedPlan)}
                        </div>
                        <div className="truncate text-[11px] tabular-nums text-muted-foreground">
                          {fmtPriceLine(selectedPlan)}
                        </div>
                      </div>
                      <Button
                        variant="vip"
                        size="sm"
                        onClick={goToPayment}
                        className="h-10 shrink-0 rounded-full px-5 text-xs font-semibold"
                      >
                        {isSignedIn ? t("plans.continue") : t("plans.sign_in_to_continue")}
                      </Button>
                    </div>
                  </div>,
                  document.body
                )}
            </div>
          )}
        </div>
      )}

      {/* ================= STEP 2: PAYMENT ================= */}
      {step === "payment" && (
        <div className="animate-page-fade">
          <button
            type="button"
            onClick={() => setStep("info")}
            className="mb-6 -ml-1 inline-flex items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> {t("plans.change_plan")}
          </button>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <section className="lg:col-span-7">
              <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
                {t("plans.pay_title")}
              </h1>

              <div role="radiogroup" aria-label={t("plans.pay_title")} className="mt-7 space-y-3">
                <button
                  type="button"
                  role="radio"
                  aria-checked={method === "auto"}
                  onClick={() => setMethod("auto")}
                  className={cn(
                    "w-full rounded-2xl border bg-surface-1 p-5 text-left outline-none transition-colors",
                    method === "auto"
                      ? "border-vip bg-vip-subtle ring-1 ring-vip"
                      : "border-border hover:border-border-strong"
                  )}
                >
                  <div className="flex items-start gap-4">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-vip text-vip-foreground">
                      <Zap className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold">{t("plans.auto_title")}</span>
                        <span className="rounded-full bg-vip px-2.5 py-0.5 text-[10px] font-bold uppercase text-vip-foreground">
                          {t("plans.recommended")}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{t("plans.auto_desc")}</p>
                      <PaymentLogos className="mt-4" />
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={method === "manual"}
                  onClick={() => setMethod("manual")}
                  className={cn(
                    "w-full rounded-2xl border bg-surface-1 p-5 text-left outline-none transition-colors",
                    method === "manual"
                      ? "border-vip bg-vip-subtle ring-1 ring-vip"
                      : "border-border hover:border-border-strong"
                  )}
                >
                  <div className="flex items-start gap-4">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-foreground">
                      <Hand className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="text-base font-semibold">{t("plans.manual_title")}</span>
                      <p className="mt-1 text-sm text-muted-foreground">{t("plans.manual_desc")}</p>
                    </div>
                  </div>
                </button>
              </div>

              {method === "auto" && (
                <div className="mt-8 space-y-6 rounded-2xl border border-border bg-surface-1 p-6">
                  <ol className="space-y-3.5">
                    {(["plans.auto_how_1", "plans.auto_how_2", "plans.auto_how_3"] as const).map((k, i) => (
                      <li key={k} className="flex items-start gap-3.5 text-sm">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold tabular-nums text-muted-foreground">
                          {i + 1}
                        </span>
                        <span className="pt-0.5 text-foreground/90">{t(k)}</span>
                      </li>
                    ))}
                  </ol>
                  <Button
                    variant="vip"
                    size="lg"
                    onClick={startAutomatic}
                    className="w-full rounded-full sm:w-auto sm:px-10"
                  >
                    {t("plans.continue_to_payment")}
                  </Button>
                </div>
              )}

              {method === "manual" && (
                <form onSubmit={handleManualSubmit} className="mt-8 space-y-7">
                  <div>
                    <DiscreteTabs
                      items={[
                        { id: "haiti", label: t("plans.manual_haiti") },
                        { id: "abroad", label: t("plans.manual_abroad") },
                      ]}
                      value={origin}
                      onChange={setOrigin}
                      layoutId="plans-manual-origin"
                    />

                    <ol className="mt-5 space-y-3 text-sm">
                      {(origin === "abroad"
                        ? [
                            t("plans.abroad_step1"),
                            t("plans.abroad_step2", { amount: selectedPlan.priceUsd }),
                            t("plans.abroad_step3"),
                          ]
                        : [
                            t("plans.haiti_step1", { amount: selectedPlan.htg.toLocaleString(i18n.language) }),
                            t("plans.haiti_step2"),
                          ]
                      ).map((txt, i) => (
                        <li key={txt} className="flex items-start gap-3.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold tabular-nums text-muted-foreground">
                            {i + 1}
                          </span>
                          <span className="pt-0.5">{txt}</span>
                        </li>
                      ))}
                    </ol>

                    <div className="mt-5 rounded-2xl border border-border bg-surface-1 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs text-muted-foreground">{t("plans.account_number")}</div>
                          <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums">{natcashNumber}</div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={copyNumber}
                          className="shrink-0 rounded-full"
                        >
                          {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          {copied ? t("plans.copied") : t("plans.copy")}
                        </Button>
                      </div>
                      <div className="mt-3 border-t border-border pt-3 text-sm">
                        <span className="text-muted-foreground">{t("plans.account_name")} : </span>
                        <span className="font-medium">{natcashName}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-sm font-semibold">{t("plans.receipt_title")}</h2>
                    <label
                      htmlFor="proof-file"
                      className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface-1 px-4 py-8 text-center transition-colors focus-within:ring-2 focus-within:ring-vip hover:bg-surface-2/60"
                    >
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt=""
                          className="mb-3 h-28 w-auto rounded-xl border border-border object-contain"
                        />
                      ) : (
                        <FileImage className="h-7 w-7 text-muted-foreground" />
                      )}
                      <span className="mt-2 max-w-[260px] truncate text-sm font-medium">
                        {file ? file.name : t("plans.choose_file")}
                      </span>
                      <span className="mt-1 text-xs text-muted-foreground">{t("plans.file_hint")}</span>
                      <input
                        id="proof-file"
                        type="file"
                        required
                        accept="image/png, image/jpeg, image/jpg"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {supported && getPushPermission() !== "granted" ? (
                    <div className="rounded-2xl border border-vip-border bg-vip-subtle p-4">
                      <p className="flex items-start gap-2 text-sm">
                        <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-vip" />
                        {t("plans.notif_needed")}
                      </p>
                      {getPushPermission() === "denied" ? (
                        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-destructive">
                          <ShieldAlert className="h-4 w-4" /> {t("Autorisation bloquée dans le navigateur.")}
                        </p>
                      ) : (
                        <Button
                          type="button"
                          onClick={handleActivatePush}
                          disabled={pushPending}
                          variant="outline"
                          className="mt-3 h-10 rounded-full"
                        >
                          {pushPending ? t("Activation...") : t("Activer les notifications système")}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Button
                      type="submit"
                      variant="vip"
                      size="lg"
                      disabled={isSubmitting || !file}
                      className="w-full rounded-full sm:w-auto sm:px-10"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t("plans.sending")}
                        </>
                      ) : (
                        t("plans.send_receipt")
                      )}
                    </Button>
                  )}

                  <p className="text-sm text-muted-foreground">
                    {t("Vous préférez un autre moyen de paiement ?")}{" "}
                    <a
                      href={supportContacts.telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-foreground underline underline-offset-4"
                    >
                      {t("Écrire sur Telegram")}
                    </a>
                  </p>
                </form>
              )}
            </section>

            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-24">{Summary}</div>
            </div>
          </div>
        </div>
      )}

      {/* ================= STEP 3: SUCCESS ================= */}
      {step === "success" && (
        <div className="mx-auto max-w-md py-16 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-500">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <TransactionStatusBadge
            state="pending"
            label={t("plans.receipt_pending_badge", { defaultValue: "Reçu en cours de vérification" })}
            className="mb-4"
          />
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t("plans.success_title")}</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {t("plans.success_desc", { plan: planName(selectedPlan), days: selectedPlan.days })}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button onClick={() => setLocation("/account")} className="h-11 rounded-full px-7">
              {t("nav.my_account")}
            </Button>
            <Button onClick={() => setLocation("/")} variant="outline" className="h-11 rounded-full px-7">
              {t("plans.back_home")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
