import React from "react";
import { Eye, EyeOff, LogOut, Moon, Plus, Sun } from "lucide-react";
import { Button } from "../ui/Button";
import { MONTHS_LIST } from "../../utils/financialMetrics";

const MONTH_LABELS: Record<string, string> = {
  JANEIRO: "Janeiro",
  FEVEREIRO: "Fevereiro",
  "MARÇO": "Março",
  ABRIL: "Abril",
  MAIO: "Maio",
  JUNHO: "Junho",
  JULHO: "Julho",
  AGOSTO: "Agosto",
  SETEMBRO: "Setembro",
  OUTUBRO: "Outubro",
  NOVEMBRO: "Novembro",
  DEZEMBRO: "Dezembro",
};

interface AppHeaderProps {
  selectedYear: number;
  selectedMonth: string;
  hideValues: boolean;
  theme: "light" | "dark";
  user: { displayName?: string | null; photoURL?: string | null } | null;
  googleAccessToken: string | null;
  onYearChange: (year: number) => void;
  onMonthChange: (month: string) => void;
  onOpenNewPatient: () => void;
  onOpenNewSession: () => void;
  onToggleTheme: () => void;
  onToggleHideValues: () => void;
  onReconnectGoogle: () => void;
  onLogout: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  selectedYear,
  selectedMonth,
  hideValues,
  theme,
  user,
  googleAccessToken,
  onYearChange,
  onMonthChange,
  onOpenNewPatient,
  onOpenNewSession,
  onToggleTheme,
  onToggleHideValues,
  onReconnectGoogle,
  onLogout,
}) => {
  const endYear = Math.max(new Date().getFullYear(), 2026) + 1;
  const years: number[] = [];
  for (let y = 2025; y <= endYear; y++) years.push(y);

  return (
    <header className="header-banner">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 className="header-title">Sistema de Gestão - Clínica de Psicanálise</h1>
          <p className="header-subtitle">Controle Clínico e Financeiro</p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", background: "rgba(255,255,255,0.08)", padding: "0.25rem 0.5rem", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.1)" }}>
            <span style={{ fontSize: "0.75rem", fontWeight: "bold", color: "white", marginRight: "0.25rem" }}>Período:</span>
            <select
              className="filter-select"
              value={selectedYear}
              onChange={(e) => onYearChange(Number(e.target.value))}
              style={{ minWidth: "95px", background: "transparent", border: "none", color: "white", padding: "0.25rem 1.5rem 0.25rem 0.4rem", cursor: "pointer", outline: "none" }}
            >
              {years.map((y) => (
                <option key={y} value={y} style={{ color: "black" }}>{y}</option>
              ))}
            </select>
            <select
              className="filter-select"
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              style={{ minWidth: "125px", background: "transparent", border: "none", color: "white", padding: "0.25rem 1.6rem 0.25rem 0.4rem", cursor: "pointer", outline: "none" }}
            >
              <option value="" style={{ color: "black" }}>Ano Inteiro</option>
              {MONTHS_LIST.map((m) => (
                <option key={m} value={m} style={{ color: "black" }}>{MONTH_LABELS[m]}</option>
              ))}
            </select>
          </div>
          <Button variant="primary" onClick={onOpenNewPatient} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
            <Plus size={16} /> Novo Analisando
          </Button>
          <Button variant="success" onClick={onOpenNewSession} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
            <Plus size={16} /> Registrar Sessão
          </Button>
          <button
            type="button"
            onClick={onToggleTheme}
            style={{
              background: "rgba(255, 255, 255, 0.12)",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              color: "white",
              padding: "0.4rem 0.75rem",
              borderRadius: "20px",
              fontSize: "0.75rem",
              fontWeight: "600",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              transition: "var(--transition-smooth)",
              fontFamily: "inherit",
            }}
            title={theme === "light" ? "Alternar para tema escuro" : "Alternar para tema claro"}
          >
            {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
            <span>{theme === "light" ? "Escuro" : "Claro"}</span>
          </button>
          <button
            type="button"
            onClick={onToggleHideValues}
            style={{
              background: hideValues ? "rgba(56, 189, 248, 0.15)" : "rgba(255, 255, 255, 0.05)",
              border: `1px solid ${hideValues ? "var(--accent-primary)" : "rgba(255,255,255,0.1)"}`,
              color: hideValues ? "var(--accent-primary)" : "rgba(255, 255, 255, 0.8)",
              padding: "0.4rem 0.8rem",
              borderRadius: "20px",
              fontSize: "0.75rem",
              fontWeight: "600",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              transition: "var(--transition-smooth)",
              fontFamily: "inherit",
            }}
            title={hideValues ? "Exibir valores financeiros" : "Ocultar valores financeiros"}
          >
            {hideValues ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
          {user && (
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "rgba(255,255,255,0.08)", padding: "0.25rem 0.75rem 0.25rem 0.25rem", borderRadius: "20px", border: "1px solid rgba(255,255,255,0.1)" }}>
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || "User"} style={{ width: "28px", height: "28px", borderRadius: "50%", border: "1px solid rgba(255,255,255,0.2)" }} />
              ) : (
                <span style={{ fontSize: "1.2rem", padding: "0.2rem" }}>👤</span>
              )}
              <span style={{ fontSize: "0.75rem", fontWeight: "bold", color: "white", maxWidth: "100px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginRight: "0.5rem" }}>
                {user.displayName?.split(" ")[0]}
              </span>
              {!googleAccessToken && (
                <button
                  onClick={onReconnectGoogle}
                  style={{
                    background: "rgba(56, 189, 248, 0.2)",
                    border: "1px solid var(--accent-primary)",
                    color: "var(--accent-primary)",
                    fontSize: "0.75rem",
                    fontWeight: "bold",
                    cursor: "pointer",
                    padding: "0.25rem 0.5rem",
                    borderRadius: "10px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.2rem",
                    marginRight: "0.5rem",
                  }}
                  title="Seu token do Google Agenda expirou. Clique para reconectar."
                >
                  Reconectar Agenda
                </button>
              )}
              <button
                onClick={onLogout}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--accent-danger)",
                  fontSize: "0.75rem",
                  fontWeight: "bold",
                  cursor: "pointer",
                  padding: "0.25rem 0.5rem",
                  borderRadius: "10px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.2rem",
                }}
              >
                Sair <LogOut size={12} />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
