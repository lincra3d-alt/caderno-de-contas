import React, { useState } from "react";
import { ArrowLeft, Check, Copy, KeyRound, LifeBuoy, Lock } from "lucide-react";
import {
  BENEFICIARIO_PIX,
  CHAVE_PIX,
  EMAIL_SUPORTE,
  PRAZO_LIBERACAO,
  PRECO_ANUAL,
  PRECO_MENSAL,
  formatarData,
  pagouDeVerdade,
} from "../lib/assinatura";
import { mensagemErroCodigo, normalizarCodigo, resgatarCodigo } from "../lib/codigos";
import { formatBRL } from "../lib/theme";

// Planos vendáveis. O anual só é pagável depois do primeiro mês pago;
// antes disso ele aparece como recompensa bloqueada, igual na landing.
export const PLANOS = [
  {
    id: "mensal",
    nome: "Mensal",
    preco: PRECO_MENSAL,
    periodo: "/mês",
    descricao: "30 dias de acesso após a confirmação do pagamento.",
  },
  {
    id: "anual",
    nome: "Anual",
    preco: PRECO_ANUAL,
    periodo: "/ano",
    descricao: "365 dias de acesso após a confirmação. Você paga 10 meses e usa 12.",
  },
];

export function planoPagavel(planoId, jaPagou) {
  if (planoId === "mensal") return true;
  if (planoId === "anual") return Boolean(jaPagou);
  return false;
}

// Seleção de plano: devolve o plano escolhido ou null quando ele não
// pode ser pago por esta conta (anual de quem nunca pagou).
export function selecionarPlano(planoId, jaPagou) {
  return planoPagavel(planoId, jaPagou) ? planoId : null;
}

export function planoPorId(planoId) {
  return PLANOS.find((plano) => plano.id === planoId) || null;
}

// Resgate usado tanto na tela de acesso vencido quanto no modal de
// planos de quem ainda está em teste. A lógica de verdade (transação,
// uso único, base que preserva os dias restantes) fica em codigos.js.
export async function enviarCodigoLiberacao(user, codigo, resgatarFn = resgatarCodigo) {
  const resultado = await resgatarFn(user, codigo);
  return {
    resultado,
    mensagem: `Código aceito: ${resultado.dias} dia(s) liberados até ${formatarData(resultado.pagoAte)}. Seu acesso foi atualizado.`,
  };
}

export function CodigoLiberacao({ user, autoFocus = false }) {
  const [codigo, setCodigo] = useState("");
  const [resgatando, setResgatando] = useState(false);
  const [erroCodigo, setErroCodigo] = useState(null);
  const [sucessoCodigo, setSucessoCodigo] = useState(null);

  async function resgatar(e) {
    e.preventDefault();
    setErroCodigo(null);
    setSucessoCodigo(null);
    setResgatando(true);
    try {
      const { mensagem } = await enviarCodigoLiberacao(user, codigo);
      setSucessoCodigo(mensagem);
      setCodigo("");
    } catch (err) {
      console.error(err);
      setErroCodigo(mensagemErroCodigo(err));
    } finally {
      setResgatando(false);
    }
  }

  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 16, padding: 18, marginTop: 14 }}>
      <h2 style={{ fontSize: 15, margin: "0 0 6px", display: "flex", alignItems: "center", gap: 8 }}>
        <KeyRound size={17} color="var(--teal)" /> Tenho um código
      </h2>
      <p style={{ color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6, margin: "0 0 12px" }}>
        Se o suporte te passou um código de liberação, digite aqui para liberar seu acesso na hora.
        Resgatar durante o teste não apaga os dias de teste que ainda restam.
      </p>
      <form onSubmit={resgatar} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input
          className="cdc-input"
          value={codigo}
          onChange={(e) => setCodigo(normalizarCodigo(e.target.value))}
          placeholder="XXXX-XXXX-XXXX"
          autoCapitalize="characters"
          autoComplete="off"
          autoFocus={autoFocus}
          aria-label="Código de liberação"
          style={{ flex: "1 1 220px", width: "auto", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700 }}
        />
        <button
          type="submit"
          className="cdc-btn-primary"
          disabled={resgatando || codigo.length < 14}
          style={{ padding: "11px 16px", fontWeight: 700 }}
        >
          {resgatando ? "Conferindo..." : "Resgatar código"}
        </button>
      </form>
      {erroCodigo && <p style={{ color: "var(--expense)", fontSize: 14, margin: "12px 0 0" }}>{erroCodigo}</p>}
      {sucessoCodigo && (
        <p style={{ color: "var(--income)", fontSize: 14, margin: "12px 0 0", fontWeight: 600 }}>{sucessoCodigo}</p>
      )}
    </div>
  );
}

export function SuporteAssinatura() {
  return (
    <p style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6, margin: "14px 0 0" }}>
      <LifeBuoy size={16} color="var(--teal)" style={{ flexShrink: 0 }} />
      <span>
        Precisa de ajuda ou de um código? Fale com o suporte em{" "}
        <a href={`mailto:${EMAIL_SUPORTE}`} style={{ color: "var(--teal)", fontWeight: 700 }}>
          {EMAIL_SUPORTE}
        </a>
        .
      </span>
    </p>
  );
}

function CardPlano({ plano, jaPagou, escolhido, onEscolher }) {
  const pagavel = planoPagavel(plano.id, jaPagou);
  const bloqueado = !pagavel;
  return (
    <button
      type="button"
      disabled={bloqueado}
      aria-pressed={escolhido}
      aria-label={bloqueado ? `Plano ${plano.nome} bloqueado até o primeiro mês pago` : `Escolher plano ${plano.nome}`}
      onClick={() => onEscolher(plano.id)}
      style={{
        textAlign: "left",
        fontFamily: "inherit",
        color: "var(--ink)",
        border: escolhido ? "2px solid var(--teal)" : bloqueado ? "1px dashed var(--line-strong)" : "1px solid var(--line)",
        borderRadius: 16,
        padding: 18,
        background: escolhido ? "var(--teal-soft)" : "var(--surface)",
        cursor: bloqueado ? "not-allowed" : "pointer",
        opacity: bloqueado ? 0.85 : 1,
      }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, marginBottom: 6 }}>
        {plano.nome}
        {plano.id === "anual" && !bloqueado ? " · 2 meses grátis" : ""}
        {escolhido && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--teal)", fontSize: 12, fontWeight: 700 }}>
            <Check size={14} /> Escolhido
          </span>
        )}
        {bloqueado && <Lock size={15} color="var(--ink-faint)" />}
      </span>
      <span style={{ display: "block", fontSize: 28, fontWeight: 800 }}>
        {formatBRL(plano.preco)}
        <span style={{ fontSize: 14, color: "var(--ink-soft)", fontWeight: 600 }}>{plano.periodo}</span>
      </span>
      <span style={{ display: "block", color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6, marginTop: 6 }}>
        {bloqueado
          ? "Com 2 meses grátis em relação ao mensal. Esse plano é liberado após o primeiro mês pago, como recompensa de quem continua."
          : plano.descricao}
      </span>
      {!bloqueado && (
        <span style={{ display: "block", color: "var(--teal)", fontSize: 13, fontWeight: 700, marginTop: 12 }}>
          {escolhido ? "Ver dados de pagamento" : `Escolher o ${plano.nome.toLowerCase()}`}
        </span>
      )}
    </button>
  );
}

// Escolha do plano e etapa de pagamento com o valor travado no plano
// escolhido. Usado no modal de planos (teste, liberado por código e
// renovação) e na tela de acesso vencido, no mesmo desenho.
export default function PlanosPagamento({
  user,
  assinante,
  mostrarCodigo = false,
  autoFocusCodigo = false,
  planoInicial = null,
  etapaInicial = "planos",
}) {
  const jaPagou = pagouDeVerdade(assinante);
  const [planoEscolhido, setPlanoEscolhido] = useState(() => selecionarPlano(planoInicial, jaPagou));
  const [etapa, setEtapa] = useState(etapaInicial === "pagamento" && planoEscolhido ? "pagamento" : "planos");
  const [copiado, setCopiado] = useState(false);

  const plano = planoPorId(planoEscolhido);

  function escolher(planoId) {
    const escolhido = selecionarPlano(planoId, jaPagou);
    if (!escolhido) return;
    setPlanoEscolhido(escolhido);
    setEtapa("pagamento");
  }

  function voltarParaPlanos() {
    setEtapa("planos");
  }

  async function copiarChave() {
    try {
      await navigator.clipboard.writeText(CHAVE_PIX);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  if (etapa === "pagamento" && plano) {
    return (
      <div>
        <button type="button" className="cdc-btn-ghost" onClick={voltarParaPlanos} style={{ marginBottom: 14 }}>
          <ArrowLeft size={16} /> Trocar de plano
        </button>
        <div style={{ background: "var(--paper)", border: "1px dashed var(--line-strong)", borderRadius: 16, padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h2 style={{ fontSize: 15, margin: 0 }}>Pagamento do plano {plano.nome.toLowerCase()}</h2>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--teal)", fontSize: 12, fontWeight: 700 }}>
              <Check size={14} /> Plano escolhido
            </span>
          </div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 10 }}>
            Pague exatamente {formatBRL(plano.preco)}
          </div>
          <p style={{ color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6, margin: "6px 0 0" }}>
            Valor travado no plano {plano.nome.toLowerCase()} que você escolheu. Não altere o valor no Pix.
          </p>
          <ol style={{ margin: "14px 0 0", paddingLeft: 20, color: "var(--ink-soft)", lineHeight: 1.7, fontSize: 14 }}>
            <li>
              Faça o Pix de <strong style={{ color: "var(--ink)" }}>{formatBRL(plano.preco)}</strong> para a chave abaixo.
            </li>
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
        {mostrarCodigo && <CodigoLiberacao user={user} />}
        <SuporteAssinatura />
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
        {PLANOS.map((item) => (
          <CardPlano
            key={item.id}
            plano={item}
            jaPagou={jaPagou}
            escolhido={planoEscolhido === item.id}
            onEscolher={escolher}
          />
        ))}
      </div>
      <p style={{ color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6, margin: "12px 0 0" }}>
        Toque em um plano para ver os dados de pagamento com o valor exato dele.
      </p>
      {mostrarCodigo && <CodigoLiberacao user={user} autoFocus={autoFocusCodigo} />}
      <SuporteAssinatura />
    </div>
  );
}
