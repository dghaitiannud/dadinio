import { motion, AnimatePresence } from "framer-motion";
import { Check, Moon, Sun, Loader2, AlertCircle, Clock, ShieldCheck } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * Shared Design System v2 Motion Physics
 * Aligned with useLayouts springs, MicroInteractions UI transitions, and Screenrove choreography.
 */
export const MOTION_SPRINGS = {
  snappy: { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.8 },
  deck: { type: "spring" as const, stiffness: 280, damping: 26, mass: 0.9 },
  sheet: { type: "spring" as const, stiffness: 320, damping: 34 },
};

export const MOTION_EASE = {
  enter: [0.22, 1, 0.36, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
};

/**
 * MicroInteractions UI pattern: Morphic Dark/Light Theme Toggle.
 */
export function ThemeToggleButton({
  className,
  showLabel = false,
  darkLabel = "Sombre",
  lightLabel = "Clair",
  ariaLabel,
}: {
  className?: string;
  showLabel?: boolean;
  darkLabel?: string;
  lightLabel?: string;
  ariaLabel?: string;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme !== "light";

  const toggle = () => {
    const next = isDark ? "light" : "dark";
    setTheme(next);
    try {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", next === "light" ? "#FAFAFA" : "#09090B");
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={ariaLabel || (isDark ? lightLabel : darkLabel)}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <span className="relative flex h-4 w-4 items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="moon"
              initial={{ rotate: -45, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 45, scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.18, ease: MOTION_EASE.enter }}
              className="flex items-center justify-center"
            >
              <Moon className="h-3.5 w-3.5" />
            </motion.span>
          ) : (
            <motion.span
              key="sun"
              initial={{ rotate: 45, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: -45, scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.18, ease: MOTION_EASE.enter }}
              className="flex items-center justify-center"
            >
              <Sun className="h-3.5 w-3.5" />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {showLabel && <span>{isDark ? darkLabel : lightLabel}</span>}
    </button>
  );
}

/**
 * useLayouts / MicroInteractions UI pattern: Discrete Tabs with sliding spring pill.
 */
export interface DiscreteTabItem<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
}

export function DiscreteTabs<const T extends string>({
  items,
  value,
  onChange,
  layoutId,
  className,
  fullWidth = false,
}: {
  items: ReadonlyArray<DiscreteTabItem<T>>;
  value: T;
  onChange: (next: NoInfer<T>) => void;
  layoutId: string;
  className?: string;
  fullWidth?: boolean;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-border bg-surface-1 p-1",
        fullWidth && "flex w-full",
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              fullWidth && "flex-1",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={MOTION_SPRINGS.snappy}
                className="absolute inset-0 rounded-full bg-surface-3 shadow-xs"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.icon}
              <span className="truncate">{item.label}</span>
              {item.badge !== undefined && item.badge !== "" && (
                <span className="rounded-full bg-background/80 px-1.5 py-0.2 text-[10px] font-semibold tabular-nums text-muted-foreground">
                  {item.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * useLayouts pattern: Vertical Tabs sidebar for Desktop Account & Settings.
 */
export function VerticalTabs<const T extends string>({
  items,
  value,
  onChange,
  layoutId = "vertical-tabs-indicator",
  className,
}: {
  items: ReadonlyArray<DiscreteTabItem<T>>;
  value: T;
  onChange: (next: NoInfer<T>) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <nav
      role="tablist"
      aria-orientation="vertical"
      className={cn("flex flex-col gap-1", className)}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active ? "text-foreground" : "text-muted-foreground hover:bg-surface-2/60 hover:text-foreground"
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={MOTION_SPRINGS.snappy}
                className="absolute inset-0 rounded-xl border border-border bg-surface-2"
              />
            )}
            <span className="relative z-10 flex min-w-0 items-center gap-2.5">
              {item.icon}
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge !== undefined && item.badge !== "" && (
              <span className="relative z-10 rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

/**
 * MicroInteractions UI pattern: Animated Stepper for /plans & Checkout.
 */
export function AnimatedStepper({
  steps,
  currentIndex,
  className,
}: {
  steps: { id: string; label: string }[];
  currentIndex: number;
  className?: string;
}) {
  return (
    <ol className={cn("flex items-center gap-2 sm:gap-3 text-sm", className)}>
      {steps.map((step, idx) => {
        const state = idx < currentIndex ? "done" : idx === currentIndex ? "current" : "todo";
        return (
          <li
            key={step.id}
            aria-current={state === "current" ? "step" : undefined}
            className="flex items-center gap-2 sm:gap-3"
          >
            {idx > 0 && (
              <div className="relative h-px w-6 overflow-hidden bg-border sm:w-12" aria-hidden="true">
                <motion.div
                  initial={false}
                  animate={{ scaleX: idx <= currentIndex ? 1 : 0 }}
                  transition={{ duration: 0.28, ease: MOTION_EASE.enter }}
                  style={{ originX: 0 }}
                  className="h-full w-full bg-vip"
                />
              </div>
            )}
            <span
              className={cn(
                "flex items-center gap-2",
                state === "current" ? "font-semibold text-foreground" : "text-muted-foreground"
              )}
            >
              <motion.span
                layout
                transition={MOTION_SPRINGS.snappy}
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                  state === "todo" && "border border-border bg-surface-1 text-muted-foreground",
                  state === "current" && "bg-primary text-primary-foreground shadow-sm",
                  state === "done" && "bg-vip text-vip-foreground"
                )}
              >
                {state === "done" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : idx + 1}
              </motion.span>
              <span className={cn(state !== "current" && "hidden sm:inline")}>{step.label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * useLayouts pattern: Transaction Status pill/card for Tranzak & manual receipt states.
 */
export type TransactionVisualState = "pending" | "processing" | "success" | "failed";

export function TransactionStatusBadge({
  state,
  label,
  className,
}: {
  state: TransactionVisualState;
  label: string;
  className?: string;
}) {
  const styles: Record<TransactionVisualState, string> = {
    pending: "border-vip-border bg-vip-subtle text-vip",
    processing: "border-border-strong bg-surface-2 text-foreground",
    success: "border-emerald-500/35 bg-emerald-500/12 text-emerald-500",
    failed: "border-destructive/35 bg-destructive/12 text-destructive",
  };

  return (
    <motion.div
      layout
      transition={MOTION_SPRINGS.snappy}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold",
        styles[state],
        className
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={state}
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.7, opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="flex items-center justify-center"
        >
          {state === "pending" && <Clock className="h-3.5 w-3.5" />}
          {state === "processing" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {state === "success" && <ShieldCheck className="h-3.5 w-3.5" />}
          {state === "failed" && <AlertCircle className="h-3.5 w-3.5" />}
        </motion.span>
      </AnimatePresence>
      <span>{label}</span>
    </motion.div>
  );
}
