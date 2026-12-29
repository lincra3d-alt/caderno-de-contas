import React from "react";
import { LifeBuoy, Lock, LogOut, Wallet } from "lucide-react";
import { signOutUser } from "../firebase";
import { EMAIL_SUPORTE, formatarData } from "../lib/assinatura";
import { globalStyle, theme } from "../lib/theme";
import PlanosPagamento from "./PlanosPagamento";
import { VersaoRodape } from "./SobreApp";

export default function AssinaturaVencida({ user, assinante, status, error }) {
  const bloqueado = status === "bloqueado";

  return (
    <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", color: "var(--ink)", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif", padding: "32px 18px" }}>
      <style>{globalStyle}</style>
      <main style={{ maxWidth: 680, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
          <span style={{ width: 42, height: 42, borderRadius: 12, background: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <Wallet size={21} color="#fff" />
          </span>
          <strong style={{ fontSize: 18 }}>Caderno de Contas</strong>
        </div>

        <section className="cdc-card" style={{ padding: "34px 30px", borderRadius: 20 }}>
          <span style={{ width: 52, height: 52, borderRadius: 15, background: "var(--expense-soft)", color: "var(--expense)", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
            <Lock size={25} />
          </span>
          <h1 style={{ fontSize: 30, lineHeight: 1.15, letterSpacing: "-0.025em", margin: "0 0 12px" }}>
            {bloqueado ? "Seu acesso está bloqueado" : "Seu período de acesso terminou"}
          </h1>
          <p style={{ color: "var(--ink-soft)", fontSize: 16, lineHeight: 1.65, margin: "0 0 8px" }}>
            {bloqueado
              ? "Conta bloqueada só o suporte regulariza. Código de liberação é para acesso vencido e não desbloqueia esta conta. Seus dados continuam guardados."
              : "Seus dados continuam guardados e você pode ver tudo no caderno em modo só leitura. Para voltar a lançar, escolha um plano e pague via Pix, ou resgate um código de liberação."}
          </p>
          {(assinante?.pagoAte || assinante?.testeAte) && !bloqueado && (
            <p style={{ color: "var(--ink-faint)", fontSize: 13, margin: "0 0 24px" }}>
              {assinante?.pagoAte
                ? `Acesso encerrado em ${formatarData(assinante.pagoAte)}`
                : `Teste encerrado em ${formatarData(assinante.testeAte)}`}{" "}
              · conta {user?.email}
            </p>
          )}
          {error && <p style={{ color: "var(--expense)", fontSize: 14 }}>{error}</p>}

          {!bloqueado && (
            <div style={{ marginTop: 24 }}>
              <PlanosPagamento user={user} assinante={assinante} mostrarCodigo />
            </div>
          )}
          {bloqueado && (
            <p style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6, margin: "14px 0 0" }}>
              <LifeBuoy size={16} color="var(--teal)" style={{ flexShrink: 0 }} />
              <span>
                Fale com o suporte em{" "}
                <a href={`mailto:${EMAIL_SUPORTE}`} style={{ color: "var(--teal)", fontWeight: 700 }}>
                  {EMAIL_SUPORTE}
                </a>{" "}
                para entender o motivo do bloqueio e regularizar o acesso.
              </span>
            </p>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24, alignItems: "center" }}>
            <a
              href={`mailto:${EMAIL_SUPORTE}`}
              className="cdc-badge"
              style={{ fontSize: 12, padding: "7px 10px", color: "var(--ink-soft)", textDecoration: "none" }}
            >
              Suporte: {EMAIL_SUPORTE}
            </a>
            <button type="button" className="cdc-btn-ghost" onClick={signOutUser} style={{ marginLeft: "auto" }}>
              <LogOut size={16} /> Sair
            </button>
          </div>
          <p style={{ color: "var(--ink-faint)", fontSize: 12, margin: "18px 0 0" }}>
            <VersaoRodape />
          </p>
        </section>
      </main>
    </div>
  );
}
