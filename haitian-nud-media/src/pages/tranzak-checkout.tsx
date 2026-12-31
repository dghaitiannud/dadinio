import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";
import { buildLoginUrl, getCurrentRelativeUrl } from "@/lib/auth-redirect";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Lock } from "lucide-react";
import { PaymentLogo } from "@/components/payment-logos";
import { TransactionStatusBadge } from "@/components/motion/primitives";
import { cn } from "@/lib/utils";

const PLANS = [
  { id: "decouverte", amount: 900, priceUsd: 7, days: 7 },
  { id: "mensuel", amount: 3000, priceUsd: 23, days: 30 },
  { id: "trimestriel", amount: 9000, priceUsd: 69, days: 90 },
  { id: "annuel", amount: 28000, priceUsd: 215, days: 365 },
];

const fieldClass =
  "mt-1.5 h-12 w-full rounded-xl border border-input bg-surface-1 px-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring/25";

export function TranzakCheckout() {
  const { t, i18n } = useTranslation();
  const { session, isSignedIn } = useAuth();
  const [, setLocation] = useLocation();
  const requestedPlanId = new URLSearchParams(window.location.search).get("planId");
  const initialPlanId = PLANS.some((p) => p.id === requestedPlanId) ? (requestedPlanId as string) : "mensuel";
  const [planId, setPlanId] = useState(initialPlanId);
  const [method, setMethod] = useState<"moncash" | "natcash">("moncash");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(session?.user?.email || "");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const plan = useMemo(() => PLANS.find((p) => p.id === planId) || PLANS[1], [planId]);
  const planLabel = (id: string) => t(`plans.name.${id}`);

  useEffect(() => {
    if (!email && session?.user?.email) {
      setEmail(session.user.email);
    }
  }, [email, session?.user?.email]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isSignedIn || !session?.access_token) {
      toast.error(t("pay.err_login"));
      setLocation(buildLoginUrl(getCurrentRelativeUrl()));
      return;
    }
    setLoading(true);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `payment-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      const res = await fetch("https://api.haitiannud.com/api/payments/vip", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          planId: plan.id,
          paymentMethod: method,
          customerName: name.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
        }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok || result?.success !== true || !result?.data?.paymentUrl) {
        throw new Error(result?.message || t("pay.err_init"));
      }
      window.location.assign(result.data.paymentUrl);
    } catch (err: any) {
      toast.error(err?.message || t("pay.err_init"));
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-xl px-5 pb-32 pt-8 md:pt-14">
      <button
        type="button"
        onClick={() => setLocation("/plans")}
        className="mb-7 -ml-1 inline-flex items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {t("pay.back")}
      </button>

      <div className="mb-3">
        <TransactionStatusBadge
          state={loading ? "processing" : "pending"}
          label={loading ? t("pay.loading") : t("plans.auto_title")}
        />
      </div>
      <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{t("pay.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("pay.subtitle")}</p>

      <form onSubmit={submit} className="mt-8 space-y-7">
        <div className="rounded-2xl border border-border bg-surface-1 p-5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="plan">
            {t("pay.plan")}
          </label>
          <select
            id="plan"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          >
            {PLANS.map((p) => (
              <option key={p.id} value={p.id}>
                {planLabel(p.id)} ({t(`plans.duration.${p.id}`)}) ·{" "}
                {t("plans.price_line", { htg: p.amount.toLocaleString(i18n.language), usd: p.priceUsd })}
              </option>
            ))}
          </select>
          <div className="mt-5 flex items-end justify-between border-t border-border pt-4">
            <span className="text-sm text-muted-foreground">{t("pay.amount")}</span>
            <div className="text-right">
              <span className="font-display text-3xl font-semibold tabular-nums">
                {t("plans.htg_currency", { amount: plan.amount.toLocaleString(i18n.language) })}
              </span>
              <div className="mt-0.5 text-sm tabular-nums text-muted-foreground">${plan.priceUsd} USD</div>
            </div>
          </div>
        </div>

        <fieldset>
          <legend className="text-xs font-medium text-muted-foreground">{t("pay.method")}</legend>
          <div role="radiogroup" className="mt-2 grid grid-cols-2 gap-3">
            {(["moncash", "natcash"] as const).map((m) => (
              <button
                type="button"
                key={m}
                role="radio"
                aria-checked={method === m}
                onClick={() => setMethod(m)}
                className={cn(
                  "flex h-16 items-center justify-center rounded-2xl border bg-surface-1 outline-none transition-colors",
                  method === m
                    ? "border-vip bg-vip-subtle ring-1 ring-vip"
                    : "border-border hover:border-border-strong"
                )}
              >
                <PaymentLogo brand={m} className="h-10" />
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-4">
          <div>
            <label htmlFor="c-name" className="text-xs font-medium text-muted-foreground">
              {t("pay.full_name")}
            </label>
            <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" className={fieldClass} />
          </div>
          <div>
            <label htmlFor="c-email" className="text-xs font-medium text-muted-foreground">
              {t("pay.email")}
            </label>
            <input id="c-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className={fieldClass} />
          </div>
          <div>
            <label htmlFor="c-phone" className="text-xs font-medium text-muted-foreground">
              {t("pay.phone")}
            </label>
            <input id="c-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+509 XX XX XXXX" required autoComplete="tel" className={fieldClass} />
          </div>
        </div>

        <div>
          <Button type="submit" variant="vip" size="lg" disabled={loading} className="w-full rounded-full">
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t("pay.loading")}
              </>
            ) : (
              t("plans.continue_to_payment")
            )}
          </Button>
          <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5 shrink-0" /> {t("pay.note")}
          </p>
        </div>
      </form>
    </div>
  );
}

export function PaymentReturn() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto min-h-[70vh] max-w-md px-5 py-20 text-center">
      <TransactionStatusBadge state="success" label={t("pay.return_title")} className="mb-5" />
      <h1 className="font-display text-3xl font-semibold tracking-tight">{t("pay.return_title")}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{t("pay.return_desc")}</p>
      <a
        href="/account"
        className="mt-8 inline-flex h-11 items-center rounded-full bg-vip px-8 text-sm font-semibold text-vip-foreground hover:bg-vip-hover"
      >
        {t("pay.return_cta")}
      </a>
    </div>
  );
}

export function PaymentCancel() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto min-h-[70vh] max-w-md px-5 py-20 text-center">
      <TransactionStatusBadge state="failed" label={t("pay.cancel_title")} className="mb-5" />
      <h1 className="font-display text-3xl font-semibold tracking-tight">{t("pay.cancel_title")}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{t("pay.cancel_desc")}</p>
      <a
        href="/plans"
        className="mt-8 inline-flex h-11 items-center rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
      >
        {t("pay.cancel_cta")}
      </a>
    </div>
  );
}
