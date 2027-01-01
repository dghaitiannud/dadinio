import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface UnderlineTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: number;
}

interface UnderlineTabsProps<T extends string> {
  items: ReadonlyArray<UnderlineTabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

/**
 * Clean editorial horizontal underline tabs inspired by the reference templates.
 * Meets WCAG 1.4.1 (non-color-only indicator via border-block-end pseudo-element)
 * and supports Left/Right/Home/End keyboard navigation.
 */
export function UnderlineTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className,
}: UnderlineTabsProps<T>) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % items.length;
    else if (e.key === "ArrowLeft") nextIndex = (index - 1 + items.length) % items.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = items.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const target = items[nextIndex];
      onChange(target.id);
      const btn = tabRefs.current[nextIndex];
      btn?.focus();
      btn?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex items-center gap-1 overflow-x-auto border-b border-border no-scrollbar",
        className
      )}
    >
      {items.map((item, idx) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              "admin-tab relative inline-flex shrink-0 items-center gap-2 px-3.5 pb-3 pt-1 text-sm font-medium transition-colors whitespace-nowrap",
              selected
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {item.icon && (
              <span className={cn("shrink-0", selected ? "text-foreground" : "text-muted-foreground")}>
                {item.icon}
              </span>
            )}
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-vip-subtle px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-vip">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
