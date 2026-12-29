import React, { useMemo, useState } from "react";
import { Sun, Sunset, Moon, CalendarClock, AlertTriangle, CheckCircle2, ArrowUpRight, ArrowDownRight, ChevronRight, CreditCard, X } from "lucide-react";
import { formatBRL, formatDateShort, monthLabel } from "../lib/theme";
import { mesDoLancamento, vencimentoDoLancamento } from "../lib/fatura";
import { useSomenteLeitura } from "./SomenteLeitura";

function todayISO() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function daysBetween(fromISO, toISO) {
  const [y1, m1, d1] = fromISO.split("-").map(Number);
  const [y2, m2, d2] = toISO.split("-").map(Number);
  const a = new Date(y1, m1 - 1, d1);
  const b = new Date(y2, m2 - 1, d2);
  return Math.round((b - a) / 86400000);
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return ["Bom dia", Sun];
  if (h < 18) return ["Boa tarde", Sunset];
  return ["Boa noite", Moon];
}

export default function WelcomeHeader({ user, entries, cartoes = [], currentMonth, compact = false, onOpenEntry, onOpenFatura, onPagarFatura }) {
  const somenteLeitura = useSomenteLeitura();
  const [listaAberta, setListaAberta] = useState(false);
  const [saudacao, GreetIcon] = greeting();
  const firstName = (user.displayName || "").trim().split(" ")[0] || "por aqui";
  const today = todayISO();

  const { receitaMes, despesaMes } = useMemo(() => {
    const month = currentMonth || today.slice(0, 7);
    let receita = 0;
    let despesa = 0;
    entries.forEach((e) => {
      if (mesDoLancamento(e) !== month) return;
      if (e.type === "receita") receita += e.amount;
      else despesa += e.amount;
    });
    return { receitaMes: receita, despesaMes: despesa };
  }, [entries, currentMonth, today]);

  // Cada conta a pagar vira um item com a data em que vence de verdade.
  // Compras no cartão se juntam numa fatura só, que vence no dia da fatura.
  const { vencemHoje, atrasadas, proximas } = useMemo(() => {
    const pendentes = entries.filter((e) => e.type === "despesa" && (e.status || "pago") === "pendente");
    const itens = [];
    const faturas = {};
    pendentes.forEach((e) => {
      const cartao = e.cardId ? cartoes.find((c) => c.id === e.cardId) : null;
      const venc = vencimentoDoLancamento(e, cartoes);
      if (cartao) {
        const mes = mesDoLancamento(e);
        const chave = `${cartao.id}|${mes}`;
        if (!faturas[chave]) {
          faturas[chave] = { id: chave, tipo: "fatura", cartao, mes, venc, amount: 0, qtd: 0, desc: `Fatura ${cartao.nome} de ${monthLabel(mes)}` };
          itens.push(faturas[chave]);
        }
        faturas[chave].amount += e.amount;
        faturas[chave].qtd += 1;
      } else {
        itens.push({ id: e.id, tipo: "conta", entry: e, venc, amount: e.amount, desc: e.desc });
      }
    });
    const hoje = [];
    const atras = [];
    const prox = [];
    itens.forEach((it) => {
      const diff = daysBetween(today, it.venc);
      it.dias = diff;
      if (diff === 0) hoje.push(it);
      else if (diff < 0) atras.push(it);
      else if (diff <= 7) prox.push(it);
    });
    atras.sort((a, b) => a.dias - b.dias);
    prox.sort((a, b) => a.dias - b.dias);
    return { vencemHoje: hoje, atrasadas: atras, proximas: prox };
  }, [entries, cartoes, today]);

  function abrirItem(it) {
    setListaAberta(false);
    if (it.tipo === "fatura") onOpenFatura?.(it.cartao, it.mes);
    else onOpenEntry?.(it.entry);
  }

  const linhaItem = (it) => (
    <div
      key={it.id}
      role="button"
      tabIndex={0}
      onClick={() => abrirItem(it)}
      onKeyDown={(ev) => ev.key === "Enter" && abrirItem(it)}
      style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--surface)", cursor: "pointer", font: "inherit", color: "var(--ink)" }}
    >
      {it.tipo === "fatura" ? <CreditCard size={16} color="var(--ink-soft)" /> : <CalendarClock size={16} color="var(--ink-soft)" />}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.desc}</span>
        <span style={{ display: "block", fontSize: 12, color: it.dias < 0 ? "var(--expense)" : "var(--ink-soft)" }}>
          {it.dias < 0
            ? `venceu em ${formatDateShort(it.venc)}, há ${-it.dias} ${it.dias === -1 ? "dia" : "dias"}`
            : it.dias === 0
              ? "vence hoje"
              : `vence em ${formatDateShort(it.venc)}, ${it.dias === 1 ? "amanhã" : `daqui a ${it.dias} dias`}`}
          {it.tipo === "fatura" ? ` · ${it.qtd} ${it.qtd === 1 ? "compra" : "compras"}` : ""}
        </span>
      </span>
      <strong className="mono" style={{ fontSize: 14, color: "var(--expense)" }}>{formatBRL(it.amount)}</strong>
      {it.tipo === "fatura" && onPagarFatura && (
        <button
          type="button"
          disabled={somenteLeitura}
          title={somenteLeitura ? "Modo só leitura: escolha um plano ou resgate um código para voltar a pagar faturas" : undefined}
          onClick={(ev) => { ev.stopPropagation(); if (!somenteLeitura) onPagarFatura(it.cartao, it.mes); }}
          style={{ border: "none", background: "var(--income)", color: "#fff", borderRadius: 8, padding: "6px 10px", fontSize: 12, fontWeight: 600, cursor: somenteLeitura ? "not-allowed" : "pointer", opacity: somenteLeitura ? 0.55 : 1, flex: "0 0 auto" }}
        >
          Pagar
        </button>
      )}
      <ChevronRight size={16} color="var(--ink-faint)" />
    </div>
  );

  const grupoLista = (titulo, lista, cor) =>
    lista.length > 0 && (
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: cor, marginBottom: 8, letterSpacing: "0.03em" }}>
          {titulo} · {formatBRL(lista.reduce((s, it) => s + it.amount, 0))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>{lista.map(linhaItem)}</div>
      </div>
    );

  const dialogo = listaAberta && (
    <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && setListaAberta(false)}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label="Contas a vencer" style={{ maxWidth: 560 }}>
        <div className="cdc-dialog-head">
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>Contas vencidas e a vencer</div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>{somenteLeitura ? "Modo só leitura: clique numa conta para ver os detalhes. Para marcar como paga, escolha um plano ou resgate um código." : "Clique numa conta para ver os detalhes ou marcar como paga"}</div>
          </div>
          <button className="cdc-icon-btn" onClick={() => setListaAberta(false)} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="cdc-dialog-body" style={{ maxHeight: "70vh", overflowY: "auto" }}>
        {grupoLista("JÁ VENCERAM", atrasadas, "var(--expense)")}
        {grupoLista("VENCEM HOJE", vencemHoje, "var(--gold)")}
        {grupoLista("PRÓXIMOS 7 DIAS", proximas, "var(--ink-soft)")}
        {atrasadas.length + vencemHoje.length + proximas.length === 0 && (
          <div style={{ fontSize: 14, color: "var(--income)" }}>Nada vencido nem para vencer nos próximos 7 dias.</div>
        )}
        </div>
      </div>
    </div>
  );

  const totalHoje = vencemHoje.reduce((s, e) => s + e.amount, 0);
  const totalAtrasado = atrasadas.reduce((s, e) => s + e.amount, 0);
  const semPendencia = vencemHoje.length === 0 && atrasadas.length === 0 && proximas.length === 0;

  const avisos = (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {semPendencia && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "var(--income)" }}>
          <CheckCircle2 size={16} />
          Nenhuma conta pendente por aqui. Tudo em dia!
        </div>
      )}

      {atrasadas.length > 0 && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 14, color: "var(--expense)" }}>
          <AlertTriangle size={16} style={{ marginTop: 1, flex: "0 0 auto" }} />
          <span>
            <strong>{atrasadas.length}</strong> {atrasadas.length === 1 ? "conta venceu" : "contas venceram"} e continua
            {atrasadas.length === 1 ? "" : "m"} em aberto, somando{" "}
            <strong className="mono">{formatBRL(totalAtrasado)}</strong>.
          </span>
        </div>
      )}

      {vencemHoje.length > 0 && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 14, color: "var(--ink)" }}>
          <CalendarClock size={16} color="var(--teal)" style={{ marginTop: 1, flex: "0 0 auto" }} />
          <span>
            {vencemHoje.length === 1 ? (
              <>Hoje vence <strong>{vencemHoje[0].desc}</strong>, de <strong className="mono">{formatBRL(totalHoje)}</strong>.</>
            ) : (
              <>Hoje vencem <strong>{vencemHoje.length}</strong> contas, somando <strong className="mono">{formatBRL(totalHoje)}</strong>.</>
            )}
          </span>
        </div>
      )}

      {proximas.length > 0 && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 14, color: "var(--ink-soft)" }}>
          <CalendarClock size={16} style={{ marginTop: 1, flex: "0 0 auto" }} />
          <span>
            Você tem <strong>{proximas.length}</strong> {proximas.length === 1 ? "conta que vence" : "contas que vencem"} nos próximos 7 dias.
            {" "}A mais próxima é <strong>{proximas[0].desc}</strong>{" "}
            {proximas[0].dias === 1 ? "amanhã" : `daqui a ${proximas[0].dias} dias`}.
          </span>
        </div>
      )}
    </div>
  );

  if (compact) {
    const alerta = atrasadas.length > 0;
    return (
      <>
        <div
          className="cdc-card"
          role={semPendencia ? undefined : "button"}
          tabIndex={semPendencia ? undefined : 0}
          onClick={semPendencia ? undefined : () => setListaAberta(true)}
          onKeyDown={semPendencia ? undefined : (ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), setListaAberta(true))}
          style={{
            padding: "16px 20px",
            marginBottom: 20,
            display: "flex",
            gap: 14,
            alignItems: "center",
            cursor: semPendencia ? "default" : "pointer",
            borderLeft: `4px solid ${alerta ? "var(--expense)" : semPendencia ? "var(--income)" : "var(--teal)"}`,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-faint)", marginBottom: 8 }}>Avisos</div>
            {avisos}
          </div>
          {!semPendencia && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 2, fontSize: 12, fontWeight: 600, color: "var(--teal)", flex: "0 0 auto" }}>
              Ver contas <ChevronRight size={15} />
            </span>
          )}
        </div>
        {dialogo}
      </>
    );
  }

  return (
    <div className="cdc-card" style={{ padding: "20px 22px", marginBottom: 18 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 20, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 240px", minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: "var(--ink-soft)" }}>
            {saudacao},
            <GreetIcon size={15} color="var(--gold)" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: "var(--ink)", marginTop: 2, letterSpacing: "-0.01em" }}>
            {firstName}!
          </div>
        </div>

        <div style={{ display: "flex", gap: 26, flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--ink-soft)", letterSpacing: "0.04em" }}>
              <ArrowUpRight size={13} color="var(--income)" /> receita do mês
            </div>
            <div className="mono" style={{ fontSize: 17, fontWeight: 700, color: "var(--income)", marginTop: 2 }}>
              {formatBRL(receitaMes)}
            </div>
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--ink-soft)", letterSpacing: "0.04em" }}>
              <ArrowDownRight size={13} color="var(--expense)" /> despesa do mês
            </div>
            <div className="mono" style={{ fontSize: 17, fontWeight: 700, color: "var(--expense)", marginTop: 2 }}>
              {formatBRL(despesaMes)}
            </div>
          </div>
        </div>
      </div>

      {dialogo}
      <div
        onClick={semPendencia ? undefined : () => setListaAberta(true)}
        style={{ marginTop: 16, paddingTop: 14, borderTop: "1px dotted var(--line)", display: "flex", flexDirection: "column", gap: 8, cursor: semPendencia ? "default" : "pointer" }}
      >
        {semPendencia && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--income)" }}>
            <CheckCircle2 size={15} />
            Nenhuma conta pendente por aqui. Tudo em dia!
          </div>
        )}

        {atrasadas.length > 0 && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "var(--expense)" }}>
            <AlertTriangle size={15} style={{ marginTop: 1, flex: "0 0 auto" }} />
            <span>
              <strong>{atrasadas.length}</strong> {atrasadas.length === 1 ? "conta venceu" : "contas venceram"} e continua
              {atrasadas.length === 1 ? "" : "m"} em aberto, somando{" "}
              <strong className="mono">{formatBRL(totalAtrasado)}</strong>.
            </span>
          </div>
        )}

        {vencemHoje.length > 0 && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "var(--ink)" }}>
            <CalendarClock size={15} color="var(--gold)" style={{ marginTop: 1, flex: "0 0 auto" }} />
            <span>
              {vencemHoje.length === 1 ? (
                <>Hoje vence <strong>{vencemHoje[0].desc}</strong>, de <strong className="mono">{formatBRL(totalHoje)}</strong>.</>
              ) : (
                <>Hoje vencem <strong>{vencemHoje.length}</strong> contas, somando <strong className="mono">{formatBRL(totalHoje)}</strong>.</>
              )}
            </span>
          </div>
        )}

        {proximas.length > 0 && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "var(--ink-soft)" }}>
            <CalendarClock size={15} style={{ marginTop: 1, flex: "0 0 auto" }} />
            <span>
              Você tem <strong>{proximas.length}</strong> {proximas.length === 1 ? "conta que vence" : "contas que vencem"} nos próximos 7 dias.
              {" "}A mais próxima é <strong>{proximas[0].desc}</strong>{" "}
              {proximas[0].dias === 1 ? "amanhã" : `daqui a ${proximas[0].dias} dias`}.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
