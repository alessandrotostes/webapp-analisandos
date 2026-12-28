import { useEffect, useState } from "react";

export type AppTab = "dashboard" | "patients" | "sessions" | "transfers" | "supervision";

const VALID_TABS: readonly AppTab[] = ["dashboard", "patients", "sessions", "transfers", "supervision"];

export function useAppPreferences() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const saved = localStorage.getItem("active_tab") as AppTab | null;
    return saved && VALID_TABS.includes(saved) ? saved : "dashboard";
  });

  const [hideValues, setHideValues] = useState<boolean>(() => {
    return localStorage.getItem("hide_values") === "true";
  });

  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("app_theme");
    return saved === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    localStorage.setItem("hide_values", String(hideValues));
  }, [hideValues]);

  useEffect(() => {
    localStorage.setItem("app_theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("active_tab", activeTab);
  }, [activeTab]);

  const formatCurrency = (val: number) => {
    if (hideValues) return "R$ ••••";
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(val);
  };

  return { activeTab, setActiveTab, hideValues, setHideValues, theme, setTheme, formatCurrency };
}
