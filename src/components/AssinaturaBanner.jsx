import React, { useEffect, useState } from "react";
import { CalendarClock, Check, Copy, Crown, Sparkles, X } from "lucide-react";
import {
  BENEFICIARIO_PIX,
  CHAVE_PIX,
  DIAS_AVISO_RENOVACAO,
  EMAIL_SUPORTE,
  PRAZO_LIBERACAO,
  PRECO_ANUAL,
  PRECO_MENSAL,
  diasRestantesPlano,
  diasRestantesTeste,
  pagouDeVerdade,
  formatarData,
} from "../lib/assinatura";
import { formatBRL } from "../lib/theme";

// Planos e como pagar, no mesmo desenho da tela de acesso vencido.
// O anual só é pagável depois do primeiro mês pago; antes disso ele
// aparece como recompensa bloqueada, igual na landing e no vencido.
function PlanosDialog({ user, assinante, onClose, renovacao = false }) {
  const [copiado, setCopiado] = useState(false);
  const jaPagou = pagouDeVerdade(assinante);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
    <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label="Planos do Caderno de Contas">
        <div className="cdc-dialog-head">
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>Planos</div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>
              {renovacao
                ? "Renove para continuar usando o Caderno de Contas sem interrupção"
                : "Escolha um plano para continuar usando o Caderno de Contas"}
            </div>
          </div>
          <button onClick={onClose} className="cdc-icon-btn" aria-label="Fechar" style={{ border: "none" }}>
            <X size={18} />
          </button>
        </div>
        <div className="cdc-dialog-body">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
            <div style={{ border: "1px solid var(--line)", borderRadius: 16, padding: 18 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Mensal</div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>
                {formatBRL(PRECO_MENSAL)}
                <span style={{ fontSize: 14, color: "var(--ink-soft)", fontWeight: 600 }}>/mês</span>
              </div>
              <div style={{ color: "var(--ink-soft)", fontSize: 13, marginTop: 6 }}>
                30 dias de acesso após a confirmação do pagamento.
              </div>
            </div>
            {jaPagou ? (
              <div style={{ border: "2px solid var(--teal)", borderRadius: 16, padding: 18, background: "var(--teal-soft)" }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Anual · 2 meses grátis</div>
                <div style={{ fontSize: 28, fontWeight: 800 }}>
                  {formatBRL(PRECO_ANUAL)}
                  <span style={{ fontSize: 14, color: "var(--ink-soft)", fontWeight: 600 }}>/ano</span>
                </div>
                <div style={{ color: "var(--ink-soft)", fontSize: 13, marginTop: 6 }}>
                  365 dias de acesso após a confirmação. Você paga 10 meses e usa 12.
                </div>
              </div>
            ) : (
              <div style={{ border: "1px dashed var(--line-strong)", borderRadius: 16, padding: 18 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Anual · {formatBRL(PRECO_ANUAL)}/ano</div>
                <div style={{ color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6 }}>
                  Com 2 meses grátis em relação ao mensal. Esse plano é liberado após o
                  primeiro mês pago, como recompensa de quem continua.
                </div>
              </div>
            )}
          </div>

          <div style={{ background: "var(--paper)", border: "1px dashed var(--line-strong)", borderRadius: 16, padding: 18, marginTop: 14 }}>
            <h2 style={{ fontSize: 15, margin: "0 0 10px" }}>Como pagar</h2>
            <ol style={{ margin: 0, paddingLeft: 20, color: "var(--ink-soft)", lineHeight: 1.7, fontSize: 14 }}>
              <li>Faça o Pix para a chave abaixo, no valor do plano escolhido.</li>
              <li>
                Envie o comprovante para {EMAIL_SUPORTE} informando o e-mail da sua conta:{" "}
                <strong style={{ color: "var(--ink)" }}>{user?.email}</strong>.
              </li>
              <li>Seu acesso é liberado {PRAZO_LIBERACAO} após o envio do comprovante e continua sem interrupção.</li>
            </ol>
            <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <code style={{ flex: "1 1 240px", background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "11px 13px", fontSize: 13, overflowWrap: "anywhere" }}>
                {CHAVE_PIX}
              </code>
              <button type="button" className="cdc-btn-ghost" onClick={copiarChave}>
                {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? "Copiado" : "Copiar chave"}
              </button>
            </div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 10 }}>
              Beneficiário: {BENEFICIARIO_PIX}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Aviso no topo do caderno em três momentos: enquanto a pessoa está no
// teste grátis; para quem já paga, quando faltam até 7 dias para o
// plano vencer (renovação); e para quem está liberado só por código,
// na última semana, com texto neutro de acesso liberado até a data,
// sem chamar de plano pago. Discreto no começo e mais visível nos
// últimos 2 dias. Some quando a pessoa paga/renova e nunca aparece
// para o administrador. Se já venceu, quem vale é a tela de acesso
// vencido, sem aviso duplicado aqui.
export default function AssinaturaBanner({ user, assinante, status, admin }) {
  const [planosAbertos, setPlanosAbertos] = useState(false);

  if (admin) return null;

  const renovacao = status === "pagante";
  const liberadoCodigo = status === "liberado";
  if (status !== "teste" && !renovacao && !liberadoCodigo) return null;

  const dias = status === "teste" ? diasRestantesTeste(assinante) : diasRestantesPlano(assinante);
  if (!dias) return null;
  // Quem paga ou está por código só é avisado na última semana; antes
  // disso, silêncio.
  if ((renovacao || liberadoCodigo) && dias > DIAS_AVISO_RENOVACAO) return null;

  const urgente = dias <= 2;
  const nomePlano = assinante?.plano === "anual" ? "anual" : "mensal";
  const texto = renovacao
    ? dias === 1
      ? `Seu plano ${nomePlano} vence em 1 dia`
      : `Seu plano ${nomePlano} vence em ${dias} dias`
    : liberadoCodigo
      ? `Seu acesso está liberado até ${formatarData(assinante.pagoAte)}`
      : dias === 1
        ? "Você está no teste grátis, falta 1 dia"
        : `Você está no teste grátis, faltam ${dias} dias`;
  const detalhe = renovacao
    ? urgente
      ? `Seu acesso termina em ${formatarData(assinante.pagoAte)}. Renove para não perder o acesso.`
      : `Vence em ${formatarData(assinante.pagoAte)}. Renove antes para continuar sem interrupção.`
    : liberadoCodigo
      ? urgente
        ? `Falta${dias === 1 ? "" : "m"} ${dias} dia${dias === 1 ? "" : "s"}. Escolha um plano para continuar depois dessa data.`
        : `Faltam ${dias} dias. Depois dessa data, o mensal é ${formatBRL(PRECO_MENSAL)}/mês.`
      : urgente
        ? `Seu teste termina em ${formatarData(assinante.testeAte)}. Escolha um plano para não perder o acesso.`
        : `Termina em ${formatarData(assinante.testeAte)}. Depois, o mensal é ${formatBRL(PRECO_MENSAL)}/mês.`;

  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", width: "100%", padding: "16px clamp(16px, 4vw, 32px) 0", boxSizing: "border-box" }}>
      <div
        role="status"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          borderRadius: 14,
          padding: urgente ? "14px 16px" : "11px 16px",
          border: urgente ? "1.5px solid var(--expense)" : "1px solid var(--line)",
          background: urgente ? "var(--expense-soft)" : "var(--teal-soft)",
          color: "var(--ink)",
          fontSize: urgente ? 15 : 14,
        }}
      >
        {urgente ? (
          <CalendarClock size={20} color="var(--expense)" style={{ flexShrink: 0 }} />
        ) : renovacao || liberadoCodigo ? (
          <CalendarClock size={18} color="var(--teal)" style={{ flexShrink: 0 }} />
        ) : (
          <Sparkles size={18} color="var(--teal)" style={{ flexShrink: 0 }} />
        )}
        <div style={{ flex: "1 1 240px", lineHeight: 1.5 }}>
          <strong>{texto}.</strong>{" "}
          <span style={{ color: "var(--ink-soft)" }}>{detalhe}</span>
        </div>
        <button
          type="button"
          className="cdc-btn-primary"
          onClick={() => setPlanosAbertos(true)}
          style={{ padding: "9px 16px", fontWeight: 700, flexShrink: 0 }}
        >
          {renovacao ? "Renovar" : "Ver planos"}
        </button>
      </div>
      {planosAbertos && (
        <PlanosDialog
          user={user}
          assinante={assinante}
          renovacao={renovacao}
          onClose={() => setPlanosAbertos(false)}
        />
      )}
    </div>
  );
}

// Plano atual da conta, para a seção "Minha conta" das configurações.
// Funciona em teste, pagante e administrador.
export function PlanoAtual({ user, assinante, status, admin }) {
  const [planosAbertos, setPlanosAbertos] = useState(false);
  const dias = diasRestantesTeste(assinante);

  let titulo;
  let detalhe;
  if (admin) {
    titulo = "Administrador";
    detalhe = "Acesso total ao Caderno de Contas, sem cobrança.";
  } else if (status === "pagante") {
    titulo = assinante?.plano === "anual" ? "Plano anual" : "Plano mensal";
    detalhe = `Acesso liberado até ${formatarData(assinante?.pagoAte)}.`;
  } else if (status === "liberado") {
    titulo = "Acesso liberado";
    detalhe = `Liberado até ${formatarData(assinante?.pagoAte)}. Depois, o mensal é ${formatBRL(PRECO_MENSAL)}/mês e o anual de ${formatBRL(PRECO_ANUAL)} é liberado após o primeiro mês pago.`;
  } else if (status === "teste") {
    titulo = "Teste grátis";
    detalhe = dias
      ? `${dias === 1 ? "Falta 1 dia" : `Faltam ${dias} dias`} · termina em ${formatarData(assinante?.testeAte)}. Depois, o mensal é ${formatBRL(PRECO_MENSAL)}/mês e o anual de ${formatBRL(PRECO_ANUAL)} é liberado após o primeiro mês pago.`
      : `Termina em ${formatarData(assinante?.testeAte)}.`;
  } else if (status === "bloqueado") {
    titulo = "Acesso bloqueado";
    detalhe = `Fale com o suporte em ${EMAIL_SUPORTE} para regularizar.`;
  } else {
    titulo = "Sem plano ativo";
    detalhe = "Escolha um plano para continuar usando o Caderno de Contas.";
  }

  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: "14px 16px", background: "var(--surface)" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <Crown size={20} color="var(--teal)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ flex: "1 1 240px", minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Meu plano: {titulo}</div>
          <div style={{ fontSize: 13, color: "var(--ink-soft)", lineHeight: 1.55, marginTop: 2 }}>{detalhe}</div>
        </div>
        {!admin && status !== "bloqueado" && (
          <button
            type="button"
            className="cdc-btn-ghost"
            onClick={() => setPlanosAbertos(true)}
            style={{ flexShrink: 0 }}
          >
            Ver planos
          </button>
        )}
      </div>
      {planosAbertos && (
        <PlanosDialog
          user={user}
          assinante={assinante}
          renovacao={status === "pagante"}
          onClose={() => setPlanosAbertos(false)}
        />
      )}
    </div>
  );
}
