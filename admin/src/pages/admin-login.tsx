import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Moon, Shield, Sun } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { PRIMARY_ADMIN_DOMAIN, PUBLIC_SITE_URL } from "@/lib/domain-guard";

export function AdminLoginPage() {
  const { t } = useTranslation();
  const { signIn, resetPassword } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();

  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!email.trim() || !password) return;

    setPending(true);
    try {
      const { error } = await signIn(email, password);
      if (error) {
        setErrorMessage(
          t("admin.login_invalid_credentials", {
            defaultValue: "Identifiants invalides ou accès refusé.",
          })
        );
      }
    } finally {
      setPending(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!email.trim()) return;

    setPending(true);
    try {
      const { error } = await resetPassword(email);
      if (error) {
        setErrorMessage(error.message || t("Erreur"));
      } else {
        setResetSent(true);
        toast.success(t("Email envoyé ! Vérifiez votre boîte de réception."));
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-background text-foreground">
      {/* Top minimal bar */}
      <header className="flex h-16 items-center justify-between px-6">
        <a
          href={PUBLIC_SITE_URL}
          className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>www.haitiannud.com</span>
        </a>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          aria-label={
            resolvedTheme === "dark"
              ? t("admin.switch_light_mode", { defaultValue: "Passer en mode clair" })
              : t("admin.switch_dark_mode", { defaultValue: "Passer en mode sombre" })
          }
          className="h-9 w-9 rounded-full text-muted-foreground hover:bg-surface-2 hover:text-foreground"
        >
          {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16 pt-4">
        <div className="w-full max-w-[420px] rounded-2xl border border-border bg-surface-1 p-7 shadow-[var(--admin-shadow-md)] sm:p-8">
          <div className="flex items-center gap-3">
            <img
              src="/logo.jpg"
              alt="HAITIAN NUD"
              className="h-11 w-11 rounded-xl border border-border object-cover"
            />
            <div>
              <h1 className="font-display text-xl font-semibold tracking-tight text-foreground">
                {mode === "login"
                  ? t("Panneau d'Administration")
                  : t("admin.reset_password_title", { defaultValue: "Réinitialiser le mot de passe" })}
              </h1>
              <p className="text-xs text-muted-foreground">{PRIMARY_ADMIN_DOMAIN}</p>
            </div>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            {mode === "login"
              ? t("admin.login_subtitle", {
                  defaultValue: "Connectez-vous avec votre compte administrateur autorisé.",
                })
              : t("Entrez votre email pour recevoir un lien de réinitialisation.")}
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              {errorMessage}
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-email" className="text-xs font-medium text-foreground">
                  {t("account.email")}
                </Label>
                <Input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@haitiannud.com"
                  className="h-11 rounded-xl bg-background"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="admin-password" className="text-xs font-medium text-foreground">
                    {t("auth.password")}
                  </Label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setErrorMessage(null);
                      setResetSent(false);
                    }}
                    className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                  >
                    {t("admin.forgot_password_link", { defaultValue: "Mot de passe oublié ?" })}
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    enterKeyHint="done"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="h-11 rounded-xl bg-background pr-11"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={
                      showPassword
                        ? t("admin.hide_password", { defaultValue: "Masquer le mot de passe" })
                        : t("admin.show_password", { defaultValue: "Afficher le mot de passe" })
                    }
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={pending}
                className="mt-2 h-11 w-full rounded-xl text-sm font-semibold"
              >
                {pending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Lock className="mr-2 h-4 w-4" />
                )}
                {pending
                  ? t("Connexion...")
                  : t("admin.login_submit", { defaultValue: "Accéder à la console" })}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="mt-6 space-y-4">
              {resetSent ? (
                <div className="rounded-xl border border-success/30 bg-success/10 p-4 text-xs text-success">
                  {t("Email envoyé ! Vérifiez votre boîte de réception.")}
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="reset-email" className="text-xs font-medium text-foreground">
                      {t("account.email")}
                    </Label>
                    <Input
                      id="reset-email"
                      type="email"
                      required
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@haitiannud.com"
                      className="h-11 rounded-xl bg-background"
                    />
                  </div>
                  <Button type="submit" disabled={pending} className="h-11 w-full rounded-xl text-sm font-semibold">
                    {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {t("Envoyer le lien de réinitialisation")}
                  </Button>
                </>
              )}

              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setMode("login");
                  setErrorMessage(null);
                }}
                className="h-10 w-full rounded-xl text-xs"
              >
                {t("Aller à la connexion")}
              </Button>
            </form>
          )}

          <div className="mt-6 flex items-center gap-2 border-t border-border pt-4 text-[11px] text-muted-foreground">
            <Shield className="h-3.5 w-3.5 shrink-0" />
            <span>
              {t("admin.login_security_note", {
                defaultValue: "Accès réservé exclusivement à l'équipe HAITIAN NUD sur admin.haitiannud.com.",
              })}
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
