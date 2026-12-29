import { mesDoLancamento, mesDeHoje } from "../lib/fatura";
import React, { useState, useEffect, useMemo } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, CreditCard, Download, LogOut, CheckSquare, Square } from "lucide-react";
import { db } from "../firebase";
import { collection, addDoc, onSnapshot, query, orderBy } from "firebase/firestore";
import { useMemberProfiles } from "../hooks/useMemberProfiles";
import CategoryIcon from "../lib/categoryIcons";
import { cardShadow, formatBRL, formatDateShort, monthKey, monthLabel } from "../lib/theme";
import { useConfirmacao } from "./ConfirmDialog";
import { useSomenteLeitura } from "./SomenteLeitura";
import { useAvisosGravacao } from "./AvisosGravacao";

const isPendente = (e) => e.type === "despesa" && (e.status || "pago") === "pendente";
const faturaDe = (e) => e.faturaMes || (e.date || "").slice(0, 7);

function resumo(lista) {
  let receitas = 0;
  let despesas = 0;
  let aPagar = 0;
  lista.forEach((e) => {
    if (e.type === "receita") receitas += e.amount;
    else despesas += e.amount;
    if (isPendente(e)) aPagar += e.amount;
  });
  return { receitas, despesas, saldo: receitas - despesas, aPagar };
}

function porCategoria(lista) {
  const map = {};
  lista.filter((e) => e.type === "despesa").forEach((e) => {
    map[e.category] = (map[e.category] || 0) + e.amount;
  });
  return map;
}

function shiftMonth(key, n) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Consulta de um caderno de outra pessoa. Tudo aqui é só leitura: a simulação
// e a comparação existem apenas na tela. O único passo que grava algo é
// "Puxar para o meu caderno", que copia os lançamentos escolhidos.
export default function SharedNotebookView({ user, household, myHousehold, myEntries = [], myCartoes = [], addCategory, onClose, onLeave }) {
  const meuNome = myHousehold?.name || "seu caderno";
  const semMeuCaderno = !myHousehold;
  const somenteLeitura = useSomenteLeitura();
  const { registrarErroGravacao, registrarSucessoGravacao } = useAvisosGravacao();
  const [entries, setEntries] = useState([]);
  const [debts, setDebts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErrorLancamentos, setLoadErrorLancamentos] = useState(false);
  const [loadErrorDividas, setLoadErrorDividas] = useState(false);
  const loadError = loadErrorLancamentos || loadErrorDividas;
  const [mode, setMode] = useState("ver"); // ver | simular | comparar
  const [month, setMonth] = useState(() => mesDeHoje());
  const [selected, setSelected] = useState(() => new Set());
  const [selectedCards, setSelectedCards] = useState(() => new Set());
  const [trazerGrupo, setTrazerGrupo] = useState(true);
  const [pulling, setPulling] = useState(false);
  const [confirmar, elementoConfirmacao] = useConfirmacao();
  const [msg, setMsg] = useState(null);

  const profiles = useMemberProfiles(household.members);
  const ownerName = profiles[household.ownerId]?.name;

  useEffect(() => {
    setLoading(true);
    setLoadErrorLancamentos(false);
    setLoadErrorDividas(false);
    setSelected(new Set());
    setSelectedCards(new Set());
    setMsg(null);
    const unsubA = onSnapshot(
      query(collection(db, "households", household.id, "lancamentos"), orderBy("date", "desc")),
      (snap) => {
        setEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoadErrorLancamentos(false);
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setLoadErrorLancamentos(true);
        setLoading(false);
      }
    );
    const unsubB = onSnapshot(
      query(collection(db, "households", household.id, "dividas"), orderBy("createdAt", "desc")),
      (snap) => {
        setDebts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoadErrorDividas(false);
      },
      (err) => {
        console.error(err);
        setLoadErrorDividas(true);
      }
    );
    return () => {
      unsubA();
      unsubB();
    };
  }, [household.id]);

  const cartoes = useMemo(() => debts.filter((d) => d.tipo === "cartao"), [debts]);
  const nomeCartao = useMemo(() => Object.fromEntries(cartoes.map((c) => [c.id, c.nome])), [cartoes]);

  // Lançamentos deste caderno que já foram puxados antes, para não duplicar.
  const jaPuxados = useMemo(() => {
    const set = new Set();
    myEntries.forEach((e) => {
      if (e.puxadoDe?.householdId === household.id && e.puxadoDe.entryId) set.add(e.puxadoDe.entryId);
    });
    return set;
  }, [myEntries, household.id]);

  const doMes = useMemo(() => entries.filter((e) => mesDoLancamento(e) === month), [entries, month]);
  const meusDoMes = useMemo(() => myEntries.filter((e) => mesDoLancamento(e) === month), [myEntries, month]);
  const selecionadosDoMes = useMemo(() => doMes.filter((e) => selected.has(e.id)), [doMes, selected]);

  // Na simulação, sem nada marcado entra o mês inteiro do outro caderno.
  const baseSimulacao = selecionadosDoMes.length ? selecionadosDoMes : doMes;
  const rMeu = resumo(meusDoMes);
  const rDeles = resumo(doMes);
  const rSim = resumo(baseSimulacao);
  const rJuntos = {
    receitas: rMeu.receitas + rSim.receitas,
    despesas: rMeu.despesas + rSim.despesas,
    saldo: rMeu.saldo + rSim.saldo,
    aPagar: rMeu.aPagar + rSim.aPagar,
  };

  // Na comparação os nomes de cartão são casados pelo nome, já que cada
  // caderno tem os seus próprios cartões.
  const faturasDoMes = useMemo(
    () =>
      cartoes.map((c) => {
        const itens = entries.filter((e) => e.cardId === c.id && faturaDe(e) === month);
        return { cartao: c, total: itens.reduce((s, e) => s + e.amount, 0), qtd: itens.length };
      }),
    [cartoes, entries, month]
  );

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleCard(id) {
    setSelectedCards((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const disponiveisDoMes = doMes.filter((e) => !jaPuxados.has(e.id));
  const todosMarcados = disponiveisDoMes.length > 0 && disponiveisDoMes.every((e) => selected.has(e.id));

  function toggleTodos() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (todosMarcados) disponiveisDoMes.forEach((e) => next.delete(e.id));
      else disponiveisDoMes.forEach((e) => next.add(e.id));
      return next;
    });
  }

  // O que vai de fato ser copiado: os marcados e, se pedido, as outras
  // parcelas e os outros meses das despesas fixas do mesmo grupo.
  const aPuxar = useMemo(() => {
    const base = entries.filter((e) => selected.has(e.id));
    if (!trazerGrupo) return base.filter((e) => !jaPuxados.has(e.id));
    const grupos = new Set(base.map((e) => e.installmentGroupId || e.recurringGroupId).filter(Boolean));
    return entries.filter(
      (e) => !jaPuxados.has(e.id) && (selected.has(e.id) || grupos.has(e.installmentGroupId) || grupos.has(e.recurringGroupId))
    );
  }, [entries, selected, trazerGrupo, jaPuxados]);
  const totalAPuxar = aPuxar.reduce((s, e) => s + (e.type === "receita" ? e.amount : -e.amount), 0);

  function descreve(qtdLanc, qtdCart) {
    const partes = [];
    if (qtdLanc) partes.push(`${qtdLanc} ${qtdLanc === 1 ? "lançamento" : "lançamentos"}`);
    if (qtdCart) partes.push(`${qtdCart} ${qtdCart === 1 ? "cartão" : "cartões"}`);
    return partes.join(" e ");
  }

  async function handlePull() {
    if (somenteLeitura || semMeuCaderno) return;
    const cartoesExtras = cartoes.filter((c) => selectedCards.has(c.id));
    if (aPuxar.length === 0 && cartoesExtras.length === 0) return;
    const texto = descreve(aPuxar.length, cartoesExtras.length);
    const ok = await confirmar({ titulo: "Copiar para o seu caderno", mensagem: `Você está copiando ${texto} para "${meuNome}". Isso altera o seu caderno. O caderno "${household.name}" não muda.`, textoConfirmar: "Copiar" });
    if (!ok) return;
    const copiou = await copiar(aPuxar, cartoesExtras);
    if (copiou) setMsg({ ok: true, text: `Pronto: ${texto} copiados para "${meuNome}".` });
  }

  // Traz tudo de todos os meses e depois tira este caderno da lista.
  async function handleMoverTudo() {
    if (somenteLeitura || semMeuCaderno) return;
    const lista = entries.filter((e) => !jaPuxados.has(e.id));
    const texto = descreve(lista.length, cartoes.length) || "nada novo";
    const ok = await confirmar({
      titulo: "Mover tudo e sair do compartilhado",
      mensagem: `Você está movendo tudo de "${household.name}" para "${meuNome}". Serão copiados ${texto}, de todos os meses. Depois disso, "${household.name}" sai da sua lista de compartilhados.`,
      textoConfirmar: "Mover tudo",
      perigo: true,
    });
    if (!ok) return;
    const copiou = await copiar(lista, cartoes);
    if (copiou) await onLeave(true);
  }

  async function copiar(lista, cartoesExtras) {
    if (somenteLeitura || semMeuCaderno) return false;
    setPulling(true);
    setMsg(null);
    try {
      // Cartões: reaproveita um cartão meu com o mesmo nome, senão cria.
      const mapaCartao = {};
      const meusPorNome = Object.fromEntries(myCartoes.map((c) => [(c.nome || "").trim().toLowerCase(), c.id]));
      const precisaCartao = new Set([...lista.map((e) => e.cardId).filter(Boolean), ...cartoesExtras.map((c) => c.id)]);
      for (const id of precisaCartao) {
        const c = cartoes.find((x) => x.id === id);
        if (!c) continue;
        const chave = (c.nome || "").trim().toLowerCase();
        if (meusPorNome[chave]) {
          mapaCartao[id] = meusPorNome[chave];
          continue;
        }
        const ref = await addDoc(collection(db, "households", myHousehold.id, "dividas"), {
          tipo: "cartao",
          nome: c.nome || "Cartão",
          limite: c.limite || 0,
          diaFechamento: c.diaFechamento || 1,
          diaVencimento: c.diaVencimento || 10,
          createdAt: Date.now(),
          addedBy: user.uid,
          authorName: user.displayName,
        });
        mapaCartao[id] = ref.id;
        meusPorNome[chave] = ref.id;
      }

      // Categorias que ainda não existem no meu caderno.
      const minhas = new Set((myHousehold.categories || []).map((c) => c.toLowerCase()));
      const novas = [...new Set(lista.map((e) => e.category).filter(Boolean))].filter((c) => !minhas.has(c.toLowerCase()));
      for (const c of novas) {
        const resultado = await addCategory(c);
        if (!resultado?.ok) throw new Error(resultado?.message || "Não foi possível salvar a categoria.");
      }

      // Grupos ganham um ID novo no meu caderno, mas continuam agrupados.
      const novoGrupo = {};
      const grupoNovo = (antigo) => {
        if (!antigo) return undefined;
        if (!novoGrupo[antigo]) novoGrupo[antigo] = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-pux`;
        return novoGrupo[antigo];
      };

      await Promise.all(
        lista.map((e) => {
          const novo = {
            type: e.type,
            category: e.category,
            status: e.status || "pago",
            desc: e.desc,
            amount: e.amount,
            date: e.date,
            addedBy: user.uid,
            authorName: user.displayName,
            authorPhoto: user.photoURL,
            puxadoDe: { householdId: household.id, householdName: household.name, entryId: e.id },
          };
          if (e.cardId && mapaCartao[e.cardId]) {
            novo.cardId = mapaCartao[e.cardId];
            novo.faturaMes = faturaDe(e);
          }
          if (e.installmentGroupId) {
            novo.installmentGroupId = grupoNovo(e.installmentGroupId);
            novo.installmentIndex = e.installmentIndex;
            novo.installmentTotal = e.installmentTotal;
          }
          if (e.recurringGroupId) {
            novo.recurringGroupId = grupoNovo(e.recurringGroupId);
            novo.recorrente = true;
          }
          return addDoc(collection(db, "households", myHousehold.id, "lancamentos"), novo);
        })
      );

      setSelected(new Set());
      setSelectedCards(new Set());
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao("Não foi possível concluir a cópia. Confira seu caderno antes de tentar de novo, para não duplicar. O caderno de origem não foi alterado.");
      setMsg({ ok: false, text: "Não foi possível concluir a cópia. Confira seu caderno antes de tentar de novo, para não duplicar. O caderno de origem não foi alterado." });
      return false;
    } finally {
      setPulling(false);
    }
  }

  const tabBtn = (active) => ({
    padding: "9px 16px",
    border: "none",
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 600,
    background: active ? "var(--ink)" : "#fff",
    color: active ? "var(--paper)" : "var(--ink-soft)",
  });
  const sectionTitle = { fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", color: "var(--ink-soft)", marginBottom: 10 };
  const linhas = [
    ["Receitas", "receitas", "var(--income)"],
    ["Despesas", "despesas", "var(--expense)"],
    ["A pagar", "aPagar", "var(--ink)"],
    ["Saldo", "saldo", null],
  ];
  const corSaldo = (v) => (v >= 0 ? "var(--income)" : "var(--expense)");
  const nadaParaPuxar = aPuxar.length === 0 && selectedCards.size === 0;

  return (
    <div>
      <button onClick={onClose} style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "none", cursor: "pointer", color: "var(--ink-soft)", fontSize: 13, fontWeight: 600, padding: 0, marginBottom: 14 }}>
        <ArrowLeft size={15} /> Voltar para {meuNome}
      </button>

      <div className="cdc-card" style={{ padding: "16px 18px", marginBottom: 18 }}>
        <div className="mono" style={{ fontSize: 11, letterSpacing: "0.14em", color: "var(--ink-soft)", marginBottom: 4 }}>CONSULTANDO</div>
        <div style={{ fontSize: 20, fontWeight: 700 }}>{household.name}</div>
        <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 4 }}>
          {ownerName ? `Caderno de ${ownerName}` : "Caderno compartilhado com você"} · somente leitura. O seu caderno só muda quando você puxar algo para ele.
        </div>
        {semMeuCaderno && (
          <div role="alert" style={{ fontSize: 13, color: "var(--expense)", lineHeight: 1.55, marginTop: 10 }}>
            Você ainda não tem um caderno próprio aberto nesta conta, então não dá para puxar ou mover lançamentos para cá agora. Escolha um plano ou resgate um código para criar seu caderno e depois volte a esta consulta.
          </div>
        )}
      </div>

      {!loading && !loadError && (entries.length > 0 || cartoes.length > 0) && (
        <div className="cdc-card" style={{ padding: "14px 18px", marginBottom: 18, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div style={{ fontSize: 13, flex: "1 1 280px" }}>
            <strong>Este caderno é seu?</strong>
            <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 2 }}>
              Traga os {entries.length} lançamentos e {cartoes.length} {cartoes.length === 1 ? "cartão" : "cartões"} para "{meuNome}" de uma vez e tire este caderno da lista.
            </div>
          </div>
          <button
            onClick={handleMoverTudo}
            disabled={pulling || somenteLeitura || semMeuCaderno}
            className="cdc-btn"
            style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "var(--ink)", color: "var(--paper)", padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: pulling ? "default" : "pointer", opacity: pulling ? 0.5 : 1 }}
          >
            <Download size={14} /> {pulling ? "Movendo..." : "Mover tudo para o meu caderno"}
          </button>
        </div>
      )}

      {loadError && (
        <div style={{ fontSize: 13, color: "var(--expense)", marginBottom: 16 }}>Não foi possível abrir este caderno. Talvez você não tenha mais acesso a ele.</div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
        <div style={{ display: "flex", border: "1px solid var(--line)", boxShadow: cardShadow }}>
          <button className="cdc-tab" style={tabBtn(mode === "ver")} onClick={() => setMode("ver")}>Só ver</button>
          <button className="cdc-tab" style={tabBtn(mode === "simular")} onClick={() => setMode("simular")}>Simular junto</button>
          <button className="cdc-tab" style={tabBtn(mode === "comparar")} onClick={() => setMode("comparar")}>Comparar</button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Mês anterior" style={{ border: "1px solid var(--line)", background: "#fff", cursor: "pointer", padding: 6, display: "flex" }}>
            <ChevronLeft size={15} />
          </button>
          <span className="mono" style={{ fontSize: 13, fontWeight: 700, minWidth: 64, textAlign: "center" }}>{monthLabel(month)}</span>
          <button onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Próximo mês" style={{ border: "1px solid var(--line)", background: "#fff", cursor: "pointer", padding: 6, display: "flex" }}>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {mode === "simular" && (
        <div className="cdc-card" style={{ padding: "16px 18px", marginBottom: 18 }}>
          <div style={sectionTitle}>SIMULAÇÃO DE {monthLabel(month).toUpperCase()} · NADA É GRAVADO</div>
          <div style={{ fontSize: 12, color: "var(--ink-soft)", marginBottom: 12 }}>
            {selecionadosDoMes.length
              ? `Somando ${selecionadosDoMes.length} ${selecionadosDoMes.length === 1 ? "lançamento marcado" : "lançamentos marcados"} ao seu caderno.`
              : "Somando o mês inteiro deste caderno ao seu. Marque lançamentos abaixo para simular só com eles."}
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ color: "var(--ink-soft)", fontSize: 11, textAlign: "right" }}>
                  <th style={{ textAlign: "left", padding: "6px 0", fontWeight: 600 }}></th>
                  <th style={{ padding: "6px 8px", fontWeight: 600 }}>{meuNome}</th>
                  <th style={{ padding: "6px 8px", fontWeight: 600 }}>+ {selecionadosDoMes.length ? "Marcados" : household.name}</th>
                  <th style={{ padding: "6px 0 6px 8px", fontWeight: 700, color: "var(--ink)" }}>= Juntos</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map(([label, k, cor]) => (
                  <tr key={k} style={{ borderTop: "1px solid var(--line)" }}>
                    <td style={{ padding: "8px 0", fontWeight: 600 }}>{label}</td>
                    <td className="mono" style={{ padding: "8px", textAlign: "right", color: cor || corSaldo(rMeu[k]) }}>{formatBRL(rMeu[k])}</td>
                    <td className="mono" style={{ padding: "8px", textAlign: "right", color: cor || corSaldo(rSim[k]) }}>{formatBRL(rSim[k])}</td>
                    <td className="mono" style={{ padding: "8px 0 8px 8px", textAlign: "right", fontWeight: 700, color: cor || corSaldo(rJuntos[k]) }}>{formatBRL(rJuntos[k])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === "comparar" && (
        <div className="cdc-card" style={{ padding: "16px 18px", marginBottom: 18 }}>
          <div style={sectionTitle}>COMPARAÇÃO DE {monthLabel(month).toUpperCase()}</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ color: "var(--ink-soft)", fontSize: 11, textAlign: "right" }}>
                  <th style={{ textAlign: "left", padding: "6px 0", fontWeight: 600 }}></th>
                  <th style={{ padding: "6px 8px", fontWeight: 600 }}>{meuNome}</th>
                  <th style={{ padding: "6px 8px", fontWeight: 600 }}>{household.name}</th>
                  <th style={{ padding: "6px 0 6px 8px", fontWeight: 600 }}>Diferença</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map(([label, k, cor]) => {
                  const dif = rMeu[k] - rDeles[k];
                  return (
                    <tr key={k} style={{ borderTop: "1px solid var(--line)" }}>
                      <td style={{ padding: "8px 0", fontWeight: 600 }}>{label}</td>
                      <td className="mono" style={{ padding: "8px", textAlign: "right", color: cor || corSaldo(rMeu[k]) }}>{formatBRL(rMeu[k])}</td>
                      <td className="mono" style={{ padding: "8px", textAlign: "right", color: cor || corSaldo(rDeles[k]) }}>{formatBRL(rDeles[k])}</td>
                      <td className="mono" style={{ padding: "8px 0 8px 8px", textAlign: "right", color: "var(--ink-soft)" }}>{dif > 0 ? "+" : ""}{formatBRL(dif)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {(() => {
            const a = porCategoria(meusDoMes);
            const b = porCategoria(doMes);
            const cats = [...new Set([...Object.keys(a), ...Object.keys(b)])]
              .sort((x, y) => (a[y] || 0) + (b[y] || 0) - ((a[x] || 0) + (b[x] || 0)))
              .slice(0, 6);
            if (!cats.length) return null;
            const max = Math.max(...cats.map((c) => Math.max(a[c] || 0, b[c] || 0)), 1);
            return (
              <div style={{ marginTop: 16 }}>
                <div style={{ ...sectionTitle, marginBottom: 8 }}>DESPESAS POR CATEGORIA</div>
                <div style={{ display: "flex", gap: 14, fontSize: 11, color: "var(--ink-soft)", marginBottom: 8 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, background: "var(--ink)" }} />{meuNome}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, background: "var(--gold)" }} />{household.name}</span>
                </div>
                {cats.map((c) => (
                  <div key={c} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                    <CategoryIcon category={c} size={26} iconSize={13} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, marginBottom: 3 }}>{c}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                        <div style={{ height: 5, width: `${((a[c] || 0) / max) * 100}%`, minWidth: a[c] ? 2 : 0, background: "var(--ink)" }} />
                        <span className="mono" style={{ fontSize: 11 }}>{formatBRL(a[c] || 0)}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <div style={{ height: 5, width: `${((b[c] || 0) / max) * 100}%`, minWidth: b[c] ? 2 : 0, background: "var(--gold)" }} />
                        <span className="mono" style={{ fontSize: 11 }}>{formatBRL(b[c] || 0)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {cartoes.length > 0 && (
        <div className="cdc-card" style={{ padding: "16px 18px", marginBottom: 18 }}>
          <div style={sectionTitle}>CARTÕES · FATURA DE {monthLabel(month).toUpperCase()}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {faturasDoMes.map(({ cartao, total, qtd }) => {
              const marcado = selectedCards.has(cartao.id);
              const jaTenho = myCartoes.some((c) => (c.nome || "").trim().toLowerCase() === (cartao.nome || "").trim().toLowerCase());
              return (
                <div key={cartao.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", border: "1px solid var(--line)", background: "#fff" }}>
                  <CreditCard size={16} style={{ color: "var(--ink-soft)", flex: "0 0 auto" }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{cartao.nome}</div>
                    <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                      {qtd} {qtd === 1 ? "lançamento" : "lançamentos"} · fecha dia {cartao.diaFechamento} · vence dia {cartao.diaVencimento}
                      {jaTenho ? " · você já tem um cartão com esse nome" : ""}
                    </div>
                  </div>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 700 }}>{formatBRL(total)}</span>
                  {!jaTenho && (
                    <button onClick={() => toggleCard(cartao.id)} title="Puxar este cartão" style={{ border: "none", background: "none", cursor: "pointer", color: marcado ? "var(--ink)" : "var(--ink-soft)", display: "flex", padding: 0 }}>
                      {marcado ? <CheckSquare size={17} /> : <Square size={17} />}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="cdc-card" style={{ padding: "16px 18px", marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
          <div style={{ ...sectionTitle, marginBottom: 0 }}>LANÇAMENTOS DE {monthLabel(month).toUpperCase()}</div>
          {disponiveisDoMes.length > 0 && (
            <button onClick={toggleTodos} style={{ display: "flex", alignItems: "center", gap: 5, border: "none", background: "none", cursor: "pointer", color: "var(--ink-soft)", fontSize: 12, fontWeight: 600, padding: 0 }}>
              {todosMarcados ? <CheckSquare size={14} /> : <Square size={14} />}
              {todosMarcados ? "Desmarcar todos" : "Marcar todos do mês"}
            </button>
          )}
        </div>
        {loading ? (
          <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>Carregando...</div>
        ) : doMes.length === 0 ? (
          <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>Nenhum lançamento neste mês.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {doMes.map((e) => {
              const puxado = jaPuxados.has(e.id);
              const marcado = selected.has(e.id);
              return (
                <button
                  key={e.id}
                  onClick={() => !puxado && toggle(e.id)}
                  disabled={puxado}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "9px 4px",
                    border: "none",
                    borderTop: "1px solid var(--line)",
                    background: marcado ? "rgba(27,42,61,0.05)" : "none",
                    cursor: puxado ? "default" : "pointer",
                    textAlign: "left",
                    width: "100%",
                    opacity: puxado ? 0.55 : 1,
                    color: "var(--ink)",
                  }}
                >
                  <span style={{ color: marcado ? "var(--ink)" : "var(--ink-soft)", display: "flex" }}>
                    {puxado ? <CheckSquare size={16} /> : marcado ? <CheckSquare size={16} /> : <Square size={16} />}
                  </span>
                  <CategoryIcon category={e.category} size={28} iconSize={14} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.desc}</div>
                    <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                      {formatDateShort(e.date)} · {e.category}
                      {e.cardId && nomeCartao[e.cardId] ? ` · ${nomeCartao[e.cardId]}` : ""}
                      {isPendente(e) ? " · a pagar" : ""}
                      {puxado ? " · já está no seu caderno" : ""}
                    </div>
                  </div>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 700, color: e.type === "receita" ? "var(--income)" : "var(--expense)", whiteSpace: "nowrap" }}>
                    {e.type === "receita" ? "+" : "−"} {formatBRL(e.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="cdc-card" style={{ padding: "14px 18px", marginBottom: 18, position: "sticky", bottom: 12, boxShadow: "0 4px 18px rgba(27,42,61,0.12)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div style={{ fontSize: 13 }}>
            {nadaParaPuxar ? (
              <span style={{ color: "var(--ink-soft)" }}>Marque lançamentos ou cartões para trazer ao seu caderno.</span>
            ) : (
              <>
                <strong>{aPuxar.length}</strong> {aPuxar.length === 1 ? "lançamento" : "lançamentos"}
                {aPuxar.length > 0 && <span className="mono" style={{ marginLeft: 6 }}>({formatBRL(totalAPuxar)})</span>}
                {selectedCards.size > 0 && <> + <strong>{selectedCards.size}</strong> {selectedCards.size === 1 ? "cartão" : "cartões"}</>}
              </>
            )}
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--ink-soft)", marginTop: 6, cursor: "pointer" }}>
              <input type="checkbox" checked={trazerGrupo} onChange={(ev) => setTrazerGrupo(ev.target.checked)} />
              Trazer também as outras parcelas e os outros meses das despesas fixas
            </label>
          </div>
          <button
            onClick={handlePull}
            disabled={somenteLeitura || semMeuCaderno || pulling || nadaParaPuxar}
            className="cdc-btn"
            style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "var(--ink)", color: "var(--paper)", padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: pulling || nadaParaPuxar ? "default" : "pointer", opacity: pulling || nadaParaPuxar ? 0.5 : 1 }}
          >
            <Download size={14} /> {pulling ? "Copiando..." : `Puxar para ${meuNome}`}
          </button>
        </div>
        {msg && <div style={{ marginTop: 8, fontSize: 12, color: msg.ok ? "var(--income)" : "var(--expense)" }}>{msg.text}</div>}
      </div>

      <button disabled={somenteLeitura} onClick={() => onLeave(false)} style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "none", cursor: "pointer", color: "var(--expense)", fontSize: 12, padding: 0 }}>
        <LogOut size={13} /> Sair deste caderno compartilhado
      </button>
      {elementoConfirmacao}
    </div>
  );
}
