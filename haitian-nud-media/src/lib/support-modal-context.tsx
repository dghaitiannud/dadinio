import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

export type SupportTab = "assistant" | "ticket" | "contact";

interface SupportModalContextValue {
  open: boolean;
  activeTab: SupportTab;
  openSupport: (tab?: SupportTab) => void;
  closeSupport: () => void;
  setOpen: (next: boolean) => void;
  setActiveTab: (tab: SupportTab) => void;
}

const SupportModalContext = createContext<SupportModalContextValue | null>(null);

export function SupportModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SupportTab>("assistant");

  const openSupport = useCallback((tab: SupportTab = "assistant") => {
    setActiveTab(tab);
    setOpen(true);
  }, []);

  const closeSupport = useCallback(() => {
    setOpen(false);
  }, []);

  return (
    <SupportModalContext.Provider
      value={{ open, activeTab, openSupport, closeSupport, setOpen, setActiveTab }}
    >
      {children}
    </SupportModalContext.Provider>
  );
}

export function useSupportModal(): SupportModalContextValue {
  const ctx = useContext(SupportModalContext);
  if (!ctx) {
    return {
      open: false,
      activeTab: "assistant",
      openSupport: () => undefined,
      closeSupport: () => undefined,
      setOpen: () => undefined,
      setActiveTab: () => undefined,
    };
  }
  return ctx;
}
