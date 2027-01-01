import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CreditCard, Globe, Headset, Loader2, Megaphone, RefreshCw, Save, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Switch } from "@/components/ui/switch";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { useSiteSettings, type PublicSiteSettings } from "@/lib/site-settings";
import { cn } from "@/lib/utils";

const API_BASE = "https://api.haitiannud.com";

type SettingsSection = "support" | "socials" | "payment" | "announcement";

/**
 * Circle-inspired General Settings view (admin.png) with underline tabs
 * and clean 2-column form cards aligned with HAITIANNUD Design System v2.
 */
export function SiteSettingsTab({ token }: { token: string }) {
  const { t } = useTranslation();
  const { settings, updateSiteSettings, refreshSiteSettings } = useSiteSettings();
  const [form, setForm] = useState<PublicSiteSettings>(settings);
  const [section, setSection] = useState<SettingsSection>("support");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadLatest = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/admin/site-settings`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok && data?.settings) {
        setForm(data.settings);
      } else {
        const refreshed = await refreshSiteSettings();
        setForm(refreshed);
      }
    } catch {
      const refreshed = await refreshSiteSettings();
      setForm(refreshed);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLatest();
  }, [token]);

  const setField = <K extends keyof PublicSiteSettings>(key: K, value: PublicSiteSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const setAnnouncementLocale = (locale: "fr" | "ht" | "en" | "es", value: string) => {
    setForm((prev) => ({
      ...prev,
      announcement_text: {
        ...prev.announcement_text,
        [locale]: value,
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error(t("Session administrateur introuvable."));
      return;
    }

    setSaving(true);
    try {
      const updated = await updateSiteSettings(token, form);
      setForm(updated);
      toast.success(t("admin.site_settings_saved"));
    } catch (err: any) {
      toast.error(err?.message || t("admin.site_settings_error"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <PageHeader
        title={t("admin.site_settings_title")}
        description={t("admin.site_settings_desc")}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadLatest()}
              disabled={loading || saving}
              className="rounded-full px-3.5"
            >
              <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", loading && "animate-spin")} />
              {t("Actualiser")}
            </Button>
            <Button type="submit" size="sm" disabled={saving} className="rounded-full px-5 font-semibold">
              {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
              {t("common.save")}
            </Button>
          </>
        }
      />

      <UnderlineTabs<SettingsSection>
        ariaLabel={t("admin.site_settings_title")}
        value={section}
        onChange={setSection}
        items={[
          { id: "support", label: t("admin.settings_support_section"), icon: <Headset className="h-4 w-4" /> },
          { id: "socials", label: t("admin.settings_socials_section"), icon: <Share2 className="h-4 w-4" /> },
          { id: "payment", label: t("admin.settings_payment_section"), icon: <CreditCard className="h-4 w-4" /> },
          { id: "announcement", label: t("admin.settings_announcement_section"), icon: <Megaphone className="h-4 w-4" /> },
        ]}
      />

      {section === "support" && (
        <div className="rounded-2xl border border-border bg-surface-1 p-6 space-y-6">
          <div>
            <h2 className="font-display text-base font-semibold text-foreground">
              {t("admin.settings_support_section")}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("admin.settings_support_desc")}</p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ss-wa-phone" className="text-xs font-medium">WhatsApp Support (numéro affiché)</Label>
              <Input
                id="ss-wa-phone"
                value={form.support_whatsapp_phone}
                onChange={(e) => setField("support_whatsapp_phone", e.target.value)}
                placeholder="+509 31310227"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-wa-url" className="text-xs font-medium">WhatsApp Support (lien direct)</Label>
              <Input
                id="ss-wa-url"
                type="url"
                value={form.support_whatsapp_url}
                onChange={(e) => setField("support_whatsapp_url", e.target.value)}
                placeholder="https://wa.me/50931310227"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-tg-url" className="text-xs font-medium">Telegram Support</Label>
              <Input
                id="ss-tg-url"
                type="url"
                value={form.support_telegram_url}
                onChange={(e) => setField("support_telegram_url", e.target.value)}
                placeholder="https://t.me/dg_haitiannud"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-email" className="text-xs font-medium">Email Support</Label>
              <Input
                id="ss-email"
                type="email"
                value={form.support_email}
                onChange={(e) => setField("support_email", e.target.value)}
                placeholder="support@haitiannud.com"
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <Button type="submit" disabled={saving} className="h-10 rounded-xl px-6 font-semibold">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {t("common.save")}
            </Button>
          </div>
        </div>
      )}

      {section === "socials" && (
        <div className="rounded-2xl border border-border bg-surface-1 p-6 space-y-6">
          <div>
            <h2 className="font-display text-base font-semibold text-foreground">
              {t("admin.settings_socials_section")}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("admin.settings_socials_desc")}</p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ss-tiktok" className="text-xs font-medium">TikTok</Label>
              <Input
                id="ss-tiktok"
                type="url"
                value={form.social_tiktok_url}
                onChange={(e) => setField("social_tiktok_url", e.target.value)}
                placeholder="https://tiktok.com/@..."
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-instagram" className="text-xs font-medium">Instagram</Label>
              <Input
                id="ss-instagram"
                type="url"
                value={form.social_instagram_url}
                onChange={(e) => setField("social_instagram_url", e.target.value)}
                placeholder="https://www.instagram.com/..."
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-facebook" className="text-xs font-medium">Facebook</Label>
              <Input
                id="ss-facebook"
                type="url"
                value={form.social_facebook_url}
                onChange={(e) => setField("social_facebook_url", e.target.value)}
                placeholder="https://www.facebook.com/..."
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-wa-channel" className="text-xs font-medium">Chaîne WhatsApp</Label>
              <Input
                id="ss-wa-channel"
                type="url"
                value={form.social_whatsapp_channel_url}
                onChange={(e) => setField("social_whatsapp_channel_url", e.target.value)}
                placeholder="https://whatsapp.com/channel/..."
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-tg-channel" className="text-xs font-medium">Canal Telegram</Label>
              <Input
                id="ss-tg-channel"
                type="url"
                value={form.social_telegram_channel_url}
                onChange={(e) => setField("social_telegram_channel_url", e.target.value)}
                placeholder="https://t.me/..."
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-wa-g1" className="text-xs font-medium">Groupe WhatsApp 1</Label>
              <Input
                id="ss-wa-g1"
                type="url"
                value={form.community_whatsapp_group_1_url}
                onChange={(e) => setField("community_whatsapp_group_1_url", e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="ss-wa-g2" className="text-xs font-medium">Groupe WhatsApp 2</Label>
              <Input
                id="ss-wa-g2"
                type="url"
                value={form.community_whatsapp_group_2_url}
                onChange={(e) => setField("community_whatsapp_group_2_url", e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <Button type="submit" disabled={saving} className="h-10 rounded-xl px-6 font-semibold">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {t("common.save")}
            </Button>
          </div>
        </div>
      )}

      {section === "payment" && (
        <div className="rounded-2xl border border-border bg-surface-1 p-6 space-y-6">
          <div>
            <h2 className="font-display text-base font-semibold text-foreground">
              {t("admin.settings_payment_section")}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("admin.settings_payment_desc")}</p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ss-natcash-num" className="text-xs font-medium">Numéro NatCash</Label>
              <Input
                id="ss-natcash-num"
                value={form.manual_natcash_number}
                onChange={(e) => setField("manual_natcash_number", e.target.value)}
                placeholder="+509 32 49 24 65"
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ss-natcash-name" className="text-xs font-medium">Nom du titulaire</Label>
              <Input
                id="ss-natcash-name"
                value={form.manual_natcash_name}
                onChange={(e) => setField("manual_natcash_name", e.target.value)}
                placeholder="Dafca Saint Vill"
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <Button type="submit" disabled={saving} className="h-10 rounded-xl px-6 font-semibold">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {t("common.save")}
            </Button>
          </div>
        </div>
      )}

      {section === "announcement" && (
        <div className="rounded-2xl border border-border bg-surface-1 p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-foreground">
                {t("admin.settings_announcement_section")}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">{t("admin.settings_announcement_desc")}</p>
            </div>
            <Switch
              checked={form.announcement_enabled}
              onCheckedChange={(checked) => setField("announcement_enabled", checked)}
              aria-label={t("admin.settings_announcement_section")}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(["fr", "ht", "en", "es"] as const).map((lang) => (
              <div key={lang} className="space-y-1.5">
                <Label htmlFor={`ss-ann-${lang}`} className="flex items-center gap-1.5 text-xs font-medium uppercase">
                  <Globe className="h-3.5 w-3.5 text-muted-foreground" /> {lang}
                </Label>
                <Input
                  id={`ss-ann-${lang}`}
                  value={form.announcement_text[lang]}
                  onChange={(e) => setAnnouncementLocale(lang, e.target.value)}
                  maxLength={280}
                  placeholder={`Texte du bandeau (${lang.toUpperCase()})`}
                  className="h-11 rounded-xl"
                />
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ss-ann-link" className="text-xs font-medium">
              Lien du bandeau (optionnel, ex: /plans ou https://...)
            </Label>
            <Input
              id="ss-ann-link"
              value={form.announcement_link}
              onChange={(e) => setField("announcement_link", e.target.value)}
              placeholder="/plans"
              className="h-11 rounded-xl"
            />
          </div>

          <div className="border-t border-border pt-4">
            <Button type="submit" disabled={saving} className="h-10 rounded-xl px-6 font-semibold">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {t("common.save")}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
