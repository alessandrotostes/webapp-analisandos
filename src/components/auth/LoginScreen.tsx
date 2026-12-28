import React from "react";
import { Button } from "../ui/Button";

export const AuthLoadingScreen: React.FC = () => (
  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "var(--bg-main)", color: "var(--text-primary)" }}>
    <p style={{ fontSize: "1.2rem", fontWeight: "600" }}>Carregando autenticação...</p>
  </div>
);

interface LoginScreenProps {
  errorMsg: string | null;
  onLogin: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ errorMsg, onLogin }) => (
  <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "radial-gradient(circle at top right, rgba(56, 189, 248, 0.08), transparent), var(--bg-main)", padding: "2rem" }}>
    <div className="card" style={{ width: "100%", maxWidth: "440px", padding: "2.5rem", textAlign: "center", display: "flex", flexDirection: "column", gap: "1.5rem", boxShadow: "var(--shadow-glow)", border: "1px solid rgba(56, 189, 248, 0.2)" }}>
      <div>
        <span style={{ fontSize: "3rem", display: "block", marginBottom: "1rem" }}>🔒</span>
        <h1 style={{ fontSize: "1.75rem", fontWeight: "800", margin: 0, background: "var(--accent-primary-gradient)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Sistema de Gestão - Clínica de Psicanálise</h1>
        <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>Acesso Restrito</p>
      </div>

      <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: "1.6", margin: 0 }}>
        Efetue login com sua conta autorizada para acessar o sistema.
      </p>

      {errorMsg && (
        <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid var(--accent-danger)", color: "var(--accent-danger)", padding: "0.75rem", borderRadius: "8px", fontSize: "0.8rem" }}>
          {errorMsg}
        </div>
      )}

      <Button variant="primary" onClick={onLogin} style={{ padding: "0.75rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.75rem", fontSize: "0.95rem" }}>
        <svg width="18" height="18" viewBox="0 0 18 18">
          <path fill="#ea4335" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.909c1.702-1.567 2.683-3.874 2.683-6.615z" />
          <path fill="#4285f4" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.909-2.258c-.806.54-1.837.86-3.047.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
          <path fill="#fbbc05" d="M3.964 10.707A5.386 5.386 0 0 1 3.68 9c0-.593.1-1.17.284-1.707V4.961H.957A8.997 8.997 0 0 0 0 9c0 1.41.328 2.747.957 3.961l3.007-2.254z" />
          <path fill="#34a853" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.894 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
        </svg>
        Entrar com o Google
      </Button>
    </div>
  </div>
);
