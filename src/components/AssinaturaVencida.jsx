import React, { useState } from "react";
import { Check, Copy, KeyRound, Lock, LogOut, Wallet } from "lucide-react";
import { signOutUser } from "../firebase";
import {
  BENEFICIARIO_PIX,
  CHAVE_PIX,
  EMAIL_SUPORTE,
  PRECO_ANUAL,
  PRAZO_LIBERACAO,
  PRECO_MENSAL,
  formatarData,
  pagouDeVerdade,
} from "../lib/assinatura";
import { formatBRL, globalStyle, theme } from "../lib/theme";
import { mensagemErroCodigo, normalizarCodigo, resgatarCodigo } from "../lib/codigos";

export default function AssinaturaVencida({ user, assinante, status, error }) {
  const [copiado, setCopiado] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [resgatando, setResgatando] = useState(false);
  const [erroCodigo, setErroCodigo] = useState(null);
  const [sucessoCodigo, setSucessoCodigo] = useState(null);

  async function resgatar(e) {
    e.preventDefault();
    setErroCodigo(null); setSucessoCodigo(null);
    setResgatando(true);
    try {
      const resultado = await resgatarCodigo(user, codigo);
      setSucessoCodigo(`Código aceito: ${resultado.dias} dia(s) liberados até ${formatarData(resultado.pagoAte)}. Abrindo seu caderno...`);
      setCodigo("");
    } catch (err) {
      console.error(err);
      setErroCodigo(mensagemErroCodigo(err));
    } finally { setResgatando(false); }
  }
  const bloqueado = status === "bloqueado";
  const jaPagou = pagouDeVerdade(assinante);

  async function copiarChave() {
    try {
      await navigator.clipboard.writeText(CHAVE_PIX);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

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
              ? "Fale com o suporte para entender o motivo e regularizar o acesso. Seus dados continuam guardados."
              : "Seus dados continuam guardados. Para voltar a usar o Caderno de Contas, escolha um plano e pague via Pix."}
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
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, margin: "24px 0" }}>
                <div style={{ border: "1px solid var(--line)", borderRadius: 16, padding: 20 }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>Mensal</div>
                  <div style={{ fontSize: 30, fontWeight: 800 }}>{formatBRL(PRECO_MENSAL)}<span style={{ fontSize: 14, color: "var(--ink-soft)", fontWeight: 600 }}>/mês</span></div>
                  <div style={{ color: "var(--ink-soft)", fontSize: 13, marginTop: 6 }}>30 dias de acesso após a confirmação.</div>
                </div>
                {jaPagou ? (
                  <div style={{ border: "2px solid var(--teal)", borderRadius: 16, padding: 20, background: "var(--teal-soft)" }}>
                    <div style={{ fontWeight: 700, marginBottom: 6 }}>Anual · 2 meses grátis</div>
                    <div style={{ fontSize: 30, fontWeight: 800 }}>{formatBRL(PRECO_ANUAL)}<span style={{ fontSize: 14, color: "var(--ink-soft)", fontWeight: 600 }}>/ano</span></div>
                    <div style={{ color: "var(--ink-soft)", fontSize: 13, marginTop: 6 }}>365 dias de acesso após a confirmação. Você paga 10 meses e usa 12.</div>
                  </div>
                ) : (
                  <div style={{ border: "1px dashed var(--line-strong)", borderRadius: 16, padding: 20 }}>
                    <div style={{ fontWeight: 700, marginBottom: 6 }}>Anual · {formatBRL(PRECO_ANUAL)}/ano</div>
                    <div style={{ color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6 }}>Com 2 meses grátis em relação ao mensal. Esse plano desbloqueia após o seu primeiro mês pago, como recompensa de quem continua.</div>
                  </div>
                )}
              </div>

              <div style={{ background: "var(--paper)", border: "1px dashed var(--line-strong)", borderRadius: 16, padding: 20 }}>
                <h2 style={{ fontSize: 16, margin: "0 0 12px" }}>Como pagar</h2>
                <ol style={{ margin: 0, paddingLeft: 20, color: "var(--ink-soft)", lineHeight: 1.7, fontSize: 14 }}>
                  <li>Faça o Pix para a chave abaixo, no valor do plano escolhido.</li>
                  <li>Envie o comprovante para {EMAIL_SUPORTE} informando o e-mail da sua conta: <strong style={{ color: "var(--ink)" }}>{user?.email}</strong>.</li>
                  <li>Seu acesso é liberado {PRAZO_LIBERACAO} após o envio do comprovante. Depois da confirmação, esta tela sai automaticamente.</li>
                </ol>
                <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <code style={{ flex: "1 1 260px", background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "12px 14px", fontSize: 14, overflowWrap: "anywhere" }}>{CHAVE_PIX}</code>
                  <button type="button" className="cdc-btn-ghost" onClick={copiarChave}>
                    {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? "Copiado" : "Copiar chave"}
                  </button>
                </div>
                <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 10 }}>Beneficiário: {BENEFICIARIO_PIX}</div>
              </div>

              <div style={{ border: "1px solid var(--line)", borderRadius: 16, padding: 20, marginTop: 14 }}>
                <h2 style={{ fontSize: 16, margin: "0 0 6px", display: "flex", alignItems: "center", gap: 8 }}>
                  <KeyRound size={17} color="var(--teal)" /> Tenho um código
                </h2>
                <p style={{ color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6, margin: "0 0 12px" }}>
                  Se o suporte te passou um código de liberação, digite aqui para liberar seu acesso na hora.
                </p>
                <form onSubmit={resgatar} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <input
                    className="cdc-input"
                    value={codigo}
                    onChange={(e) => setCodigo(normalizarCodigo(e.target.value))}
                    placeholder="XXXX-XXXX-XXXX"
                    autoCapitalize="characters"
                    autoComplete="off"
                    style={{ flex: "1 1 220px", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700 }}
                  />
                  <button type="submit" className="cdc-btn-primary" disabled={resgatando || codigo.length < 14} style={{ padding: "11px 16px", fontWeight: 700 }}>
                    {resgatando ? "Conferindo..." : "Resgatar código"}
                  </button>
                </form>
                {erroCodigo && <p style={{ color: "var(--expense)", fontSize: 14, margin: "12px 0 0" }}>{erroCodigo}</p>}
                {sucessoCodigo && <p style={{ color: "var(--income)", fontSize: 14, margin: "12px 0 0", fontWeight: 600 }}>{sucessoCodigo}</p>}
              </div>
            </>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
            <span className="cdc-badge" style={{ fontSize: 12, padding: "7px 10px" }}>E-mail: {EMAIL_SUPORTE}</span>
            <button type="button" className="cdc-btn-ghost" onClick={signOutUser} style={{ marginLeft: "auto" }}>
              <LogOut size={16} /> Sair
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
