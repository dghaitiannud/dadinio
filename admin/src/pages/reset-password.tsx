import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const { updatePassword } = useAuth();
  const [, setLocation] = useLocation();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error(t("admin.password_min_length", { defaultValue: "8 caractères minimum requis." }));
      return;
    }
    if (password !== confirm) {
      toast.error(t("admin.passwords_mismatch", { defaultValue: "Les mots de passe ne correspondent pas." }));
      return;
    }

    setPending(true);
    try {
      const { error } = await updatePassword(password);
      if (error) {
        toast.error(error.message || t("Erreur"));
      } else {
        toast.success(t("admin.password_updated", { defaultValue: "Mot de passe mis à jour." }));
        setLocation("/");
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-4 text-foreground">
      <div className="w-full max-w-[420px] rounded-2xl border border-border bg-surface-1 p-8 shadow-[var(--admin-shadow-md)]">
        <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="font-display text-xl font-semibold tracking-tight">
          {t("auth.new_password")}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {t("Choisissez un nouveau mot de passe sécurisé.")}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-pwd" className="text-xs font-medium">{t("auth.new_password")}</Label>
            <div className="relative">
              <Input
                id="new-pwd"
                type={show ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 rounded-xl bg-background pr-11"
              />
              <button
                type="button"
                aria-pressed={show}
                aria-label={show ? t("admin.hide_password", { defaultValue: "Masquer" }) : t("admin.show_password", { defaultValue: "Afficher" })}
                onClick={() => setShow((v) => !v)}
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-2 hover:text-foreground"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-pwd" className="text-xs font-medium">{t("auth.confirm_password")}</Label>
            <Input
              id="confirm-pwd"
              type={show ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="h-11 rounded-xl bg-background"
            />
          </div>

          <Button type="submit" disabled={pending} className="h-11 w-full rounded-xl font-semibold">
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("common.save")}
          </Button>
        </form>
      </div>
    </main>
  );
}
