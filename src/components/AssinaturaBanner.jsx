import React, { useEffect, useState } from "react";
import { CalendarClock, Crown, Sparkles, X } from "lucide-react";
import {
  DIAS_AVISO_RENOVACAO,
  EMAIL_SUPORTE,
  PRECO_ANUAL,
  PRECO_MENSAL,
  PRECO_SEMESTRAL,
  PRECO_TRIMESTRAL,
  TEXTO_SOMENTE_LEITURA,
  nomePlanoAssinatura,
  diasRestantesPlano,
  diasRestantesTeste,
  diasRestantesTrechoPago,
  origemPresente,
  temPresenteAposPago,
  trechoPagoAte,
  formatarData,
  formatarDataHora,
  formatarTerminoAcesso,
  origemLiberacao,
  paraData,
  pagouDeVerdade,
  tempoRestanteAcesso,
} from "../lib/assinatura";
import { formatBRL } from "../lib/theme";
import PlanosPagamento from "./PlanosPagamento";

// Contagem única do tempo restante, usada no card e em "Meu plano"
// nas configurações: os dois lugares dizem o mesmo número, com a
// mesma verdade. Dentro da janela de aviso de 7 dias, dias, horas e
// minutos precisos de tempoRestanteAcesso, sempre arredondando para
// baixo. Acima de 7 dias, dias inteiros arredondados para cima,
// como o card já mostrava para teste editado mais longo, sem tique
// por minuto. Null se o prazo já passou: sem número negativo.
function contagemRestante(fim, agora) {
  const data = paraData(fim);
  if (!data || data <= agora) return null;
  const restanteMs = data.getTime() - agora.getTime();
  if (restanteMs <= DIAS_AVISO_RENOVACAO * 24 * 60 * 60 * 1000) {
    return tempoRestanteAcesso(data, agora);
  }
  const dias = Math.ceil(restanteMs / (24 * 60 * 60 * 1000));
  const frase = `faltam ${dias} dias`;
  return {
    texto: `${dias} dias`,
    singular: false,
    frase,
    fraseCapitalizada: frase.charAt(0).toUpperCase() + frase.slice(1),
  };
}

// Modal de planos: escolha clicável, pagamento com valor travado no
// plano escolhido, campo de código de liberação e suporte. Quem está
// em teste, liberado sem pagamento (código ou cortesia) ou perto da renovação chega aqui pelo
// banner ou pelas configurações, sem precisar vencer para ver o código.
function PlanosDialog({ user, assinante, onClose, renovacao = false, abrirNoCodigo = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
          <PlanosPagamento user={user} assinante={assinante} mostrarCodigo autoFocusCodigo={abrirNoCodigo} />
        </div>
      </div>
    </div>
  );
}

// Aviso no topo do caderno: enquanto a pessoa está no teste grátis;
// para quem já paga, quando faltam até 7 dias para o trecho pago
// vencer (renovação); para quem está liberado sem pagamento, por
// código ou cortesia, na última semana, com texto neutro de acesso
// liberado até a data, sem chamar de plano pago; e para quem venceu,
// o aviso do modo só leitura, sempre visível, com planos, campo de
// código e suporte acessíveis pelo modal. Discreto no começo e mais
// visível nos últimos 2 dias. Some quando a pessoa paga ou renova e
// nunca aparece para o administrador.
export default function AssinaturaBanner({ user, assinante, status, admin, agora = new Date(), planosAbertosInicial = false }) {
  const [planosAbertos, setPlanosAbertos] = useState(planosAbertosInicial);

  const renovacao = status === "pagante";
  const liberadoSemPagamento = status === "liberado";
  const vencido = status === "vencido";
  // Modal aberto continua montado mesmo se o banner sumir com a
  // mudança de status (ex.: resgatou código e foi liberado): é nele
  // que está a mensagem de sucesso do resgate.
  const dialogoAberto = planosAbertos ? (
    <PlanosDialog
      user={user}
      assinante={assinante}
      renovacao={renovacao}
      abrirNoCodigo={planosAbertos === "codigo"}
      onClose={() => setPlanosAbertos(false)}
    />
  ) : null;
  // O diálogo fica sempre na mesma posição da árvore, com ou sem
  // banner visível. Antes, quando o banner sumia (código de 30 dias,
  // cortesia ou pagamento tirando o acesso da janela de aviso), o
  // diálogo mudava de lugar, o React remontava o formulário de
  // código e a mensagem de sucesso se perdia.
  const montar = (banner) => (
    <>
      {banner}
      {dialogoAberto}
    </>
  );
  if (admin) return montar(null);
  if (status !== "teste" && !renovacao && !liberadoSemPagamento && !vencido) return montar(null);

  // Renovação é governada pelo trecho pago, mesmo com presente
  // depois dele. Liberado sem pagamento olha o acesso total.
  const dias = vencido
    ? null
    : status === "teste"
      ? diasRestantesTeste(assinante, agora)
      : renovacao
        ? diasRestantesTrechoPago(assinante, agora)
        : diasRestantesPlano(assinante, agora);
  if (!vencido && !dias) return montar(null);
  // Quem paga ou está liberado sem pagamento só é avisado na última semana; antes
  // disso, silêncio.
  if ((renovacao || liberadoSemPagamento) && dias > DIAS_AVISO_RENOVACAO) return montar(null);

  const urgente = vencido || dias <= 2;
  // Contagem do card, com o relógio da assinatura (o mesmo que fecha
  // o app no vencimento e acorda a cada virada de minuto da contagem
  // na janela de aviso): a mesma contagemRestante de "Meu plano",
  // para card e configurações nunca dizerem números diferentes.
  const fimContagem = status === "teste"
    ? paraData(assinante?.testeAte)
    : renovacao
      ? trechoPagoAte(assinante)
      : paraData(assinante?.pagoAte);
  const tempo = vencido ? null : contagemRestante(fimContagem, agora);
  // Faltando menos de um dia, o aviso mostra a hora do término, não
  // só a data, em qualquer estado: teste, plano, cortesia ou código.
  const menosDeUmDia = Boolean(fimContagem && fimContagem.getTime() - agora.getTime() > 0 && fimContagem.getTime() - agora.getTime() < 24 * 60 * 60 * 1000);
  const nomePlano = nomePlanoAssinatura(assinante?.plano);
  const texto = vencido
    ? "Seu acesso terminou: modo só leitura"
    : renovacao
    ? tempo
      ? `Seu plano ${nomePlano} vence em ${tempo.texto}`
      : dias === 1
        ? `Seu plano ${nomePlano} vence em 1 dia`
        : `Seu plano ${nomePlano} vence em ${dias} dias`
    : liberadoSemPagamento
      ? `Seu acesso está liberado até ${formatarTerminoAcesso(assinante.pagoAte, agora)}`
      : tempo
        ? `Você está no teste grátis, ${tempo.frase}`
        : dias === 1
          ? "Você está no teste grátis, falta 1 dia"
          : `Você está no teste grátis, faltam ${dias} dias`;
  const presenteDepois = renovacao && temPresenteAposPago(assinante, agora);
  const detalhe = vencido
    ? `${TEXTO_SOMENTE_LEITURA} Planos: mensal ${formatBRL(PRECO_MENSAL)}, trimestral ${formatBRL(PRECO_TRIMESTRAL)}, semestral ${formatBRL(PRECO_SEMESTRAL)} e anual ${formatBRL(PRECO_ANUAL)}, com mensal e trimestral liberados desde o início e semestral e anual liberados após o primeiro mês pago. Fale com o suporte em ${EMAIL_SUPORTE} se precisar de ajuda.`
    : renovacao
      ? presenteDepois
      ? `Seu trecho pago vence em ${formatarTerminoAcesso(trechoPagoAte(assinante), agora)}. Depois, seu acesso continua liberado até ${formatarTerminoAcesso(assinante.pagoAte, agora)} por ${origemPresente(assinante) === "cortesia" ? "cortesia" : "código"}. Renove para continuar como pagante sem interrupção.`
      : urgente
        ? `Seu acesso termina em ${formatarTerminoAcesso(assinante.pagoAte, agora)}. Renove para continuar lançando sem interrupção. Depois do vencimento, o caderno fica em modo só leitura.`
        : `Vence em ${formatarData(assinante.pagoAte)}. Renove antes para continuar sem interrupção.`
    : liberadoSemPagamento
      ? menosDeUmDia
        ? `${tempo ? `${tempo.fraseCapitalizada}. ` : ""}Termina em ${formatarDataHora(assinante.pagoAte)}. Escolha um plano para continuar depois desse horário.`
        : urgente
          ? `${tempo ? tempo.fraseCapitalizada : `Falta${dias === 1 ? "" : "m"} ${dias} dia${dias === 1 ? "" : "s"}`}. Escolha um plano para continuar depois dessa data.`
          : `${tempo ? tempo.fraseCapitalizada : `Faltam ${dias} dias`}. Depois dessa data, o mensal é ${formatBRL(PRECO_MENSAL)}/mês.`
      : urgente
        ? `Seu teste termina em ${formatarTerminoAcesso(assinante.testeAte, agora)}. Escolha um plano para continuar lançando. Depois do teste, o caderno fica em modo só leitura.`
        : `Termina em ${formatarTerminoAcesso(assinante.testeAte, agora)}. Depois, o mensal é ${formatBRL(PRECO_MENSAL)}/mês.`;

  return montar(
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
        ) : renovacao || liberadoSemPagamento ? (
          <CalendarClock size={18} color="var(--teal)" style={{ flexShrink: 0 }} />
        ) : (
          <Sparkles size={18} color="var(--teal)" style={{ flexShrink: 0 }} />
        )}
        <div style={{ flex: "1 1 240px", lineHeight: 1.5 }}>
          <strong>{texto}.</strong>{" "}
          <span style={{ color: "var(--ink-soft)" }}>{detalhe}</span>
        </div>
        <span style={{ display: "flex", gap: 8, flexWrap: "wrap", flexShrink: 0 }}>
          <button
            type="button"
            className="cdc-btn-ghost"
            onClick={() => setPlanosAbertos("codigo")}
            style={{ padding: "9px 14px", fontWeight: 700 }}
          >
            Tenho um código
          </button>
          <button
            type="button"
            className="cdc-btn-primary"
            onClick={() => setPlanosAbertos("planos")}
            style={{ padding: "9px 16px", fontWeight: 700 }}
          >
            {renovacao ? "Renovar" : vencido ? "Escolher um plano" : "Ver planos"}
          </button>
        </span>
      </div>
    </div>
  );
}

// Plano atual da conta, para a seção "Minha conta" das configurações.
// Funciona em teste, pagante e administrador. A contagem é a mesma
// do card, com o mesmo relógio da assinatura: pagante conta o trecho
// pago, liberado conta o acesso total e teste conta o fim do teste.
export function PlanoAtual({ user, assinante, status, admin, agora = new Date() }) {
  const [planosAbertos, setPlanosAbertos] = useState(false);
  const fimContagem = status === "pagante"
    ? trechoPagoAte(assinante)
    : status === "liberado"
      ? paraData(assinante?.pagoAte)
      : status === "teste"
        ? paraData(assinante?.testeAte)
        : null;
  const tempo = admin ? null : contagemRestante(fimContagem, agora);
  const contagem = tempo ? `${tempo.fraseCapitalizada} · ` : "";

  let titulo;
  let detalhe;
  if (admin) {
    titulo = "Administrador";
    detalhe = "Acesso total ao Caderno de Contas, sem cobrança.";
  } else if (status === "pagante") {
    titulo = `Plano ${nomePlanoAssinatura(assinante?.plano)}`;
    detalhe = temPresenteAposPago(assinante, agora)
      ? `${tempo ? `${tempo.fraseCapitalizada} do trecho pago · ` : ""}Trecho pago até ${formatarTerminoAcesso(trechoPagoAte(assinante), agora)}. Depois, acesso liberado até ${formatarTerminoAcesso(assinante?.pagoAte, agora)} por ${origemPresente(assinante) === "cortesia" ? "cortesia" : "código"}.`
      : `${contagem}Acesso liberado até ${formatarTerminoAcesso(assinante?.pagoAte, agora)}.`;
  } else if (status === "liberado") {
    titulo = origemLiberacao(assinante) === "cortesia" ? "Acesso liberado por cortesia" : "Acesso liberado";
    detalhe = pagouDeVerdade(assinante)
      ? `${contagem}Liberado até ${formatarTerminoAcesso(assinante?.pagoAte, agora)}. Depois, escolha o mensal de ${formatBRL(PRECO_MENSAL)}, o trimestral de ${formatBRL(PRECO_TRIMESTRAL)}, o semestral de ${formatBRL(PRECO_SEMESTRAL)} ou o anual de ${formatBRL(PRECO_ANUAL)}, que já estão desbloqueados para você.`
      : `${contagem}Liberado até ${formatarTerminoAcesso(assinante?.pagoAte, agora)}. Depois, o mensal é ${formatBRL(PRECO_MENSAL)} e o trimestral é ${formatBRL(PRECO_TRIMESTRAL)}, liberados desde o início. Semestral de ${formatBRL(PRECO_SEMESTRAL)} e anual de ${formatBRL(PRECO_ANUAL)} são liberados após o primeiro mês pago.`;
  } else if (status === "teste") {
    titulo = "Teste grátis";
    detalhe = tempo
      ? `${tempo.fraseCapitalizada} · termina em ${formatarTerminoAcesso(assinante?.testeAte, agora)}. Depois, o mensal é ${formatBRL(PRECO_MENSAL)} e o trimestral é ${formatBRL(PRECO_TRIMESTRAL)}, liberados desde o início. Semestral de ${formatBRL(PRECO_SEMESTRAL)} e anual de ${formatBRL(PRECO_ANUAL)} são liberados após o primeiro mês pago.`
      : `Termina em ${formatarData(assinante?.testeAte)}.`;
  } else if (status === "vencido") {
    titulo = "Modo só leitura";
    detalhe = `${TEXTO_SOMENTE_LEITURA} Mensal ${formatBRL(PRECO_MENSAL)}, trimestral ${formatBRL(PRECO_TRIMESTRAL)}, semestral ${formatBRL(PRECO_SEMESTRAL)} e anual ${formatBRL(PRECO_ANUAL)}, com mensal e trimestral liberados desde o início e semestral e anual liberados após o primeiro mês pago.`;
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
