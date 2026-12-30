import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Eye, EyeOff, HelpCircle, ShieldCheck, Tv, Sparkles } from "lucide-react";
import { useSupportModal } from "@/lib/support-modal-context";
import { cn } from "@/lib/utils";

const LANGS = [
  { code: "fr", label: "FR" },
  { code: "ht", label: "HT" },
  { code: "en", label: "EN" },
  { code: "es", label: "ES" },
] as const;

/**
 * Full-viewport Auth Shell (no Header, no Footer, no BottomNav).
 * Split-screen editorial layout on desktop; focused obsidian screen on mobile.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { openSupport } = useSupportModal();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/g, "");
  const currentLang = (i18n.language || "fr").split("-")[0];

  const switchLang = (code: string) => {
    i18n.changeLanguage(code);
    try {
      localStorage.setItem("i18nextLng", code);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative grid min-h-[100dvh] w-full bg-background text-foreground lg:grid-cols-2">
      {/* Desktop Editorial Brand Panel */}
      <aside className="relative hidden overflow-hidden border-r border-border bg-[#09090b] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-vip/10 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-white/[0.04] blur-[120px]"
        />

        <Link
          href="/"
          className="relative z-10 inline-flex w-fit items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vip"
        >
          <img
            src={`${basePath}/logo.jpg`}
            alt="HAITIAN NUD"
            className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/15"
          />
          <span className="font-display text-lg font-bold tracking-tight">HAITIAN NUD</span>
        </Link>

        <div className="relative z-10 max-w-md space-y-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-vip">
            {t("auth.editorial_eyebrow", { defaultValue: "EXPÉRIENCE EXCLUSIVE" })}
          </p>
          <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-white">
            {t("auth.editorial_headline", {
              defaultValue: "Vidéos Full HD, catalogues photos et créateurs réunis au même endroit.",
            })}
          </h2>
          <ul className="space-y-3.5 pt-2 text-sm text-zinc-300">
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-vip">
                <Sparkles className="h-4 w-4" />
              </span>
              <span>{t("plans.benefit_ad_free")}</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-vip">
                <Tv className="h-4 w-4" />
              </span>
              <span>{t("plans.benefit_multi_device")}</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-vip">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span>{t("plans.secure_note")}</span>
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-zinc-500">
          {t("footer.rights_reserved", { year: new Date().getFullYear() })} · {t("footer.adults_only")}
        </p>
      </aside>

      {/* Focused Auth Column */}
      <div className="relative flex min-h-[100dvh] flex-col justify-between px-5 py-6 sm:px-8">
        {/* Top Utility Strip (Logo on mobile, Lang & Help everywhere) */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:invisible"
          >
            <img
              src={`${basePath}/logo.jpg`}
              alt="HAITIAN NUD"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-border"
            />
            <span className="font-display text-sm font-bold tracking-tight">HAITIAN NUD</span>
          </Link>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full border border-border bg-surface-1 p-0.5">
              {LANGS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => switchLang(l.code)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    currentLang === l.code
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openSupport("assistant")}
              aria-label={t("support.help_center", { defaultValue: "Centre d'aide" })}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface-1 text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center Form */}
        <div className="mx-auto my-auto w-full max-w-[400px] py-10">
          <div className="text-left sm:text-center">
            <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>}
          </div>

          <div className="mt-7">{children}</div>

          {footer && <div className="mt-7 text-center">{footer}</div>}
        </div>

        <div className="text-center text-xs text-muted-foreground lg:hidden">
          {t("footer.adults_only")}
        </div>
      </div>
    </div>
  );
}

export const authInputClass =
  "h-12 w-full rounded-xl border border-input bg-surface-1 px-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring/25";

export const authPrimaryButton =
  "h-12 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50";

/** Accessible field with integrated password visibility toggle (WCAG 3.3.8 compatible). */
export function AuthField({
  id,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  required,
  minLength,
  autoComplete,
  aside,
}: {
  id: string;
  label: string;
  type?: "text" | "email" | "password";
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  aside?: ReactNode;
}) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        <input
          id={id}
          type={isPassword && visible ? "text" : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          className={cn(authInputClass, isPassword && "pr-12")}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? t("auth.hide_password") : t("auth.show_password")}
            className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
