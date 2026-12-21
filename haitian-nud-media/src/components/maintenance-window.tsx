import { Wrench, RefreshCw, ShieldCheck } from "lucide-react";
import i18n from "@/i18n";

const messages = {
  fr: {
    eyebrow: "Maintenance en cours",
    title: "Nous revenons bientôt.",
    description: "HAITIAN NUD effectue actuellement une maintenance afin d’améliorer votre expérience. Le site sera de nouveau disponible dès que possible.",
    status: "Intervention en cours",
    note: "Merci de votre patience.",
    retry: "Vérifier à nouveau",
    footer: "Vos données et votre compte restent protégés.",
  },
  ht: {
    eyebrow: "Antretyen an ap fèt",
    title: "N ap retounen talè.",
    description: "HAITIAN NUD ap fè antretyen kounye a pou amelyore eksperyans ou. Sit la ap disponib ankò pi vit posib.",
    status: "Travay ap fèt",
    note: "Mèsi paske w pran pasyans.",
    retry: "Tcheke ankò",
    footer: "Done ak kont ou toujou pwoteje.",
  },
  en: {
    eyebrow: "Maintenance in progress",
    title: "We’ll be back soon.",
    description: "HAITIAN NUD is undergoing maintenance to improve your experience. The site will be available again as soon as possible.",
    status: "Work in progress",
    note: "Thank you for your patience.",
    retry: "Check again",
    footer: "Your data and account remain protected.",
  },
  es: {
    eyebrow: "Mantenimiento en curso",
    title: "Volveremos pronto.",
    description: "HAITIAN NUD está realizando tareas de mantenimiento para mejorar tu experiencia. El sitio volverá a estar disponible lo antes posible.",
    status: "Trabajo en curso",
    note: "Gracias por tu paciencia.",
    retry: "Volver a comprobar",
    footer: "Tus datos y tu cuenta siguen protegidos.",
  },
};

export function MaintenanceWindow() {
  const language = i18n.language?.split("-")[0] as keyof typeof messages;
  const copy = messages[language] ?? messages.fr;

  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#090b10] px-5 py-12 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-40 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute -bottom-48 -right-24 h-[28rem] w-[28rem] rounded-full bg-orange-600/10 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.035]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.8) 1px, transparent 1px)", backgroundSize: "44px 44px" }} />
      </div>

      <section className="relative z-10 w-full max-w-xl rounded-[2rem] border border-white/10 bg-white/[0.045] p-7 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-11">
        <div className="mb-10 flex items-center justify-between gap-4">
          <span className="text-sm font-black tracking-[0.22em]">HAITIAN NUD</span>
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
            {copy.eyebrow}
          </span>
        </div>

        <div className="mb-7 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-400/10 text-amber-300">
          <Wrench className="h-8 w-8" strokeWidth={1.7} />
        </div>

        <h1 className="max-w-md text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{copy.title}</h1>
        <p className="mt-4 max-w-lg text-sm leading-7 text-white/60 sm:text-base">{copy.description}</p>

        <div className="mt-8 rounded-2xl border border-white/10 bg-black/20 p-4">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-white/80">{copy.status}</span>
            <span className="text-amber-300">●</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-amber-500 to-orange-400" />
          </div>
          <p className="mt-3 text-xs text-white/45">{copy.note}</p>
        </div>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-bold text-[#17130a] transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090b10]"
        >
          <RefreshCw className="h-4 w-4" />
          {copy.retry}
        </button>

        <div className="mt-7 flex items-center justify-center gap-2 text-center text-[11px] text-white/40">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>{copy.footer}</span>
        </div>
      </section>
    </main>
  );
}
