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

  useEffect(() => {
    localStorage.setItem("hide_values", String(hideValues));
  }, [hideValues]);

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

  return { activeTab, setActiveTab, hideValues, setHideValues, formatCurrency };
}
