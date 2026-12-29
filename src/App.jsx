import React, { useState, useEffect, useMemo, useRef } from "react";
import { Plus, Trash2, ArrowUpRight, ArrowDownRight, BookOpen, Eye, EyeOff, Repeat, Search, X, Circle, CheckCircle2, LayoutDashboard, PlusCircle, CreditCard, ListChecks, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Menu, Wallet, Clock, Tag, CalendarDays, CheckCircle, Lock, Upload, Landmark } from "lucide-react";
import { db, watchAuthState, signInWithGoogle } from "./firebase";
import { decidirTelaCadernos, useHousehold } from "./hooks/useHousehold";
import { useMemberProfiles } from "./hooks/useMemberProfiles";
import BancosSection from "./components/BancosSection";
import { bancosEmUso, bancoDoLancamento, bancoDoCartao, infoBanco } from "./lib/bancos";
import { expiracaoShare } from "./lib/shareLink";
import { faturaMesDaCompra, faturaPrevista, somarMeses, mesDoLancamento, diferencaMeses, mesDeHoje, vencimentoDaFatura } from "./lib/fatura";
import BancoLogo from "./components/BancoLogo";
import CompareView from "./components/CompareView";
import TransactionModal from "./components/TransactionModal";
import PendingSummary from "./components/PendingSummary";
import BalanceChart from "./components/BalanceChart";
import ShareView from "./components/ShareView";
import WelcomeHeader from "./components/WelcomeHeader";
import CadernosBar from "./components/CadernosBar";
import SharedNotebookView from "./components/SharedNotebookView";
import QuickEntry from "./components/QuickEntry";
import ImportDialog from "./components/ImportDialog";
import DivisaoCompra, { divisaoVazia, pessoasValidas, novaPessoa } from "./components/DivisaoCompra";
import DevoAteData from "./components/DevoAteData";
import SalarioResumo from "./components/SalarioResumo";
import SaldoContasDialog from "./components/SaldoContasDialog";
import PagarDialog from "./components/PagarDialog";
import RegraDiaCampos from "./components/RegraDiaCampos";
import { dataPelaRegra, textoRegra } from "./lib/diasUteis";
import { saldosDasContas, hojeISO } from "./lib/saldoContas";
import { planejarSalario, planoVazio, configDoGrupo, configAtiva, r2 } from "./lib/salario";
import LandingPage from "./components/LandingPage";
import AdminAssinantes from "./components/AdminAssinantes";
import AssinaturaVencida from "./components/AssinaturaVencida";
import { useAssinatura } from "./hooks/useAssinatura";
import { usePin } from "./hooks/usePin";
import PinGate, { PinBanner } from "./components/PinGate";
import AssinaturaBanner from "./components/AssinaturaBanner";
import { AvisoSomenteLeitura, ProvedorSomenteLeitura, barrarEnvioSomenteLeitura } from "./components/SomenteLeitura";
import { ProvedorAvisosGravacao, useAvisosGravacao } from "./components/AvisosGravacao";
import { useConfirmacao } from "./components/ConfirmDialog";
import { chaveRegra, sugerirCategoria, parseValorBR, normalizar } from "./lib/quickParse";
import CategoryIcon from "./lib/categoryIcons";
import { theme, cardShadow, globalStyle, formatBRL, formatDateShort, monthKey, monthLabel, monthLabelLong, addMonths } from "./lib/theme";
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  getDoc,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  deleteField,
  writeBatch,
} from "firebase/firestore";

const ABAS = [
  { key: "caderno", label: "Visão geral", short: "Início", Icon: LayoutDashboard, sub: "Resumo do mês, avisos e gráficos" },
  { key: "lancar", label: "Novo lançamento", short: "Lançar", Icon: PlusCircle, sub: "Registre uma despesa ou uma entrada" },
  { key: "cartoes", label: "Contas e cartões", short: "Contas", Icon: CreditCard, sub: "Seus bancos com cartões, empréstimos e cofrinhos" },
  { key: "extrato", label: "Despesas", short: "Despesas", Icon: ListChecks, sub: "Tudo que entrou e saiu no mês" },
];

function saudacao() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

// Quantos meses de uma despesa fixa são lançados de uma vez.
const RECURRING_MONTHS = 12;
// Limite de meses para uma recorrência com prazo (10 anos).
const MAX_RECURRING_MONTHS = 120;

// Quantos lançamentos uma recorrência gera: até o mês final, quando existe,
// ou os 12 meses de sempre, quando não tem data para acabar.
function mesesDaRecorrencia(dataISO, fim) {
  if (!fim || !dataISO) return RECURRING_MONTHS;
  const n = diferencaMeses(dataISO.slice(0, 7), fim) + 1;
  return Math.max(1, Math.min(MAX_RECURRING_MONTHS, n));
}


function LoginScreen() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  async function handleLogin() {
    setBusy(true);
    setErr(null);
    try {
      await signInWithGoogle();
    } catch (e) {
      console.error(e);
      setErr("Não foi possível entrar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif" }}>
      <style>{globalStyle}</style>
      <div style={{ textAlign: "center", maxWidth: 340, padding: 24 }}>
        <div className="mono" style={{ fontSize: 12, letterSpacing: "0.18em", color: "var(--ink-soft)", marginBottom: 6 }}>
          CADERNO Nº 01
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: "var(--ink)", margin: "0 0 28px" }}>
          Caderno de Contas
        </h1>
        <button
          onClick={handleLogin}
          disabled={busy}
          className="cdc-btn"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "13px 24px",
            border: "1px solid var(--line)",
            background: "#fff",
            color: "var(--ink)",
            fontSize: 14,
            fontWeight: 600,
            cursor: busy ? "default" : "pointer",
            opacity: busy ? 0.6 : 1,
            boxShadow: cardShadow,
          }}
        >
          <svg width="18" height="18" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.9 32.4 29.4 35.5 24 35.5c-6.4 0-11.7-5.2-11.7-11.7S17.6 12.1 24 12.1c3 0 5.7 1.1 7.8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20c11 0 19.6-7.9 19.6-20 0-1.2-.1-2.3-.3-3.5z" />
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.6 18.9 12.1 24 12.1c3 0 5.7 1.1 7.8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.2 4 9.5 8.4 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.5-5.2l-6.2-5.3c-2 1.5-4.6 2.5-7.3 2.5-5.4 0-9.9-3.1-11.4-7.6l-6.5 5C9.4 39.6 16.1 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-0.8 2.2-2.2 4.1-4 5.5l6.2 5.3C40.9 36 44 30.5 44 24c0-1.2-.1-2.3-.4-3.5z" />
          </svg>
          Entrar com Google
        </button>
        {err && <div style={{ marginTop: 12, fontSize: 12, color: "var(--expense)" }}>{err}</div>}
      </div>
    </div>
  );
}

function CategoryBreakdown({ entries }) {
  const byCategory = useMemo(() => {
    const map = {};
    entries.filter((e) => e.type === "despesa").forEach((e) => {
      map[e.category] = (map[e.category] || 0) + e.amount;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [entries]);

  const total = byCategory.reduce((s, [, v]) => s + v, 0);
  if (byCategory.length === 0) return null;

  return (
    <div className="cdc-card" style={{ padding: "20px 22px", marginBottom: 24 }}>
      <h2 className="cdc-section-title">Gastos por categoria</h2>
      <div className="cdc-section-sub" style={{ marginBottom: 16 }}>As cinco categorias que mais pesaram no mês</div>
      {byCategory.map(([cat, amount]) => {
        const pct = total > 0 ? (amount / total) * 100 : 0;
        return (
          <div key={cat} style={{ display: "flex", alignItems: "center", gap: 11, marginBottom: 10 }}>
            <CategoryIcon category={cat} size={30} iconSize={15} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, marginBottom: 4 }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cat}</span>
                <span className="mono" style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{formatBRL(amount)}</span>
              </div>
              <div style={{ height: 5, background: "var(--line)", borderRadius: 3, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${pct}%`, background: "var(--gold)" }} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Ledger({ user, householdId, households, sharedHouseholds, switchHousehold, createHousehold, renameHousehold, members, joinHousehold, criarConvite, cancelarConvite, deleteHousehold, leaveHousehold, removeMember, categories, addCategory, regras = {}, saveRule, assinatura, temPin, onPinMudou, householdError, onRecarregarCadernos }) {
  const [entries, setEntries] = useState([]);
  const [debts, setDebts] = useState([]);
  const [loading, setLoading] = useState(true);
  // Erros de leitura das listas. Eles são separados do erro de
  // gravação: uma lista atualizada limpa só o erro de carregamento
  // daquela lista, nunca o aviso de que uma gravação foi recusada.
  const [erroCarregamentoLancamentos, setErroCarregamentoLancamentos] = useState(false);
  const [erroCarregamentoDividas, setErroCarregamentoDividas] = useState(false);
  const { registrarErroGravacao, registrarSucessoGravacao } = useAvisosGravacao();
  const [viewMode, setViewMode] = useState("todos");
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(() => mesDeHoje());
  const [balanceScope, setBalanceScope] = useState("mes"); // mes | total
  const [hideBalance, setHideBalance] = useState(false);
  const [busca, setBusca] = useState("");
  const [statusFiltro, setStatusFiltro] = useState("todas"); // todas | pendentes | pagas
  const [sharedOpenId, setSharedOpenId] = useState(null);
  const [aba, setAba] = useState(() => localStorage.getItem("cdc-aba") || "caderno");
  const [lancadoMsg, setLancadoMsg] = useState(null);
  const [menuAberto, setMenuAberto] = useState(false);
  // Depois que a pessoa escolhe a categoria na mão, o app para de sugerir.
  const [categoriaManual, setCategoriaManual] = useState(false);
  const [importAberto, setImportAberto] = useState(false);
  const [devoAberto, setDevoAberto] = useState(false);
  const [saldoAberto, setSaldoAberto] = useState(false);
  const [faturaPagar, setFaturaPagar] = useState(null); // { cartao, mes, abertas, total }
  const [confirmar, elementoConfirmacao] = useConfirmacao();
  // Modo só leitura no vencimento: vê tudo, não grava nada. O sinal
  // desce para as telas filhas pelo ProvedorSomenteLeitura e fecha os
  // handlers daqui; a trava no banco fica nas regras completas.
  const somenteLeituraAssinatura = Boolean(assinatura?.somenteLeitura);
  // Trava extra do caderno compartilhado: se o principal ainda é de
  // outra pessoa (vencido só com compartilhado, liberado com o app
  // aberto e caderno próprio ainda sendo criado, ou falha nessa
  // criação), nada grava nele. A gravação só volta quando um
  // caderno próprio estiver ativo.
  const ativoProprio = households.some((h) => h.id === householdId);
  const somenteLeitura = somenteLeituraAssinatura || !ativoProprio;
  const [avisoLeituraForm, setAvisoLeituraForm] = useState(false);

  function trocarAba(key) {
    setAba(key);
    setLancadoMsg(null);
    localStorage.setItem("cdc-aba", key);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("despesa");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(() => { const h = new Date(); return `${mesDeHoje()}-${String(h.getDate()).padStart(2, "0")}`; });
  const [repeticao, setRepeticao] = useState("unica"); // unica | parcelada | fixa
  const [numParcelas, setNumParcelas] = useState(2);
  // Parcela em que a compra está hoje, para registrar compras antigas.
  const [parcelaAtual, setParcelaAtual] = useState(1);
  // Fatura escolhida à mão. Vazio quer dizer "a que o app calcular".
  const [faturaEscolhida, setFaturaEscolhida] = useState("");
  // Último mês de uma recorrência com prazo (AAAA-MM). Vazio: sem data para acabar.
  const [fimRecorrencia, setFimRecorrencia] = useState("");
  // Dia de recebimento da entrada fixa: dia da data ou Nº dia útil.
  const [regraForm, setRegraForm] = useState({ tipo: "dia", n: 5, sabado: true });
  // Um lançamento novo entra como "a pagar": marcar como pago é a exceção.
  const [jaPago, setJaPago] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [alsoAddTo, setAlsoAddTo] = useState(() => new Set());
  // Divisão da compra com outras pessoas (e itens lidos da nota, se houver).
  const [divisao, setDivisao] = useState(() => divisaoVazia());
  // Nota lida no lançamento rápido e levada para o formulário completo.
  const [notaForm, setNotaForm] = useState(null);
  const [cardId, setCardId] = useState("");
  // Banco da conta (débito ou Pix) quando o gasto não foi no cartão.
  const [contaBanco, setContaBanco] = useState("");

  const profiles = useMemberProfiles(members);
  const cartoes = useMemo(() => debts.filter((d) => d.tipo === "cartao"), [debts]);
  const bancos = useMemo(() => bancosEmUso(debts, entries), [debts, entries]);
  const cofrinhos = useMemo(() => debts.filter((d) => d.tipo === "cofrinho"), [debts]);
  const activeHousehold = [...households, ...sharedHouseholds].find((h) => h.id === householdId);
  const meuHousehold = households.find((h) => h.id === householdId) || households[0] || null;
  const otherHouseholds = households.filter((h) => h.id !== householdId);

  // Trocar de caderno não pode mostrar lançamento, dívida ou diálogo
  // do caderno anterior como se fosse do novo. O texto do formulário
  // de lançamento continua, porque ele ainda não foi gravado em
  // lugar nenhum e a pessoa pode salvar no caderno certo depois.
  const cadernoAnterior = useRef(householdId);
  useEffect(() => {
    if (cadernoAnterior.current === householdId) return;
    cadernoAnterior.current = householdId;
    setEntries([]);
    setDebts([]);
    setLoading(true);
    setErroCarregamentoLancamentos(false);
    setErroCarregamentoDividas(false);
    setSelectedEntry(null);
    setImportAberto(false);
    setDevoAberto(false);
    setSaldoAberto(false);
    setFaturaPagar(null);
  }, [householdId]);

  useEffect(() => {
    if (categories.length && !category) setCategory(categories[0]);
  }, [categories, category]);

  useEffect(() => {
    setAlsoAddTo(new Set());
    setCardId("");
    setContaBanco("");
    setBusca("");
  }, [householdId]);

  useEffect(() => {
    setFaturaEscolhida("");
  }, [cardId, date, repeticao]);

  // Se o cartão escolhido for excluído, limpa a seleção do formulário.
  useEffect(() => {
    if (cardId && !cartoes.some((c) => c.id === cardId)) setCardId("");
  }, [cartoes, cardId]);

  useEffect(() => {
    if (!householdId) return;
    const q = query(collection(db, "households", householdId, "lancamentos"), orderBy("date", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setEntries(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        setErroCarregamentoLancamentos(false);
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setErroCarregamentoLancamentos(true);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [householdId]);

  // Grava um plano do salário (adiantamentos e líquidos) num lote só.
  // Adiantamento tem id fixo, então gravar duas vezes não duplica.
  async function aplicarPlanoSalario(plano) {
    if (somenteLeitura) return;
    const col = collection(db, "households", householdId, "lancamentos");
    const ops = [
      ...plano.criar.map((c) => (lote) => lote.set(doc(col, c.id), c.dados)),
      ...plano.atualizar.map((u) => (lote) => {
        const dados = {};
        Object.entries(u.dados).forEach(([k, v]) => {
          dados[k] = v === null ? deleteField() : v;
        });
        lote.update(doc(col, u.id), dados);
      }),
      ...plano.apagar.map((id) => (lote) => lote.delete(doc(col, id))),
    ];
    for (let i = 0; i < ops.length; i += 400) {
      const lote = writeBatch(db);
      ops.slice(i, i + 400).forEach((op) => op(lote));
      await lote.commit();
    }
  }

  // Mantém salário e adiantamentos em dia sempre que os lançamentos mudam:
  // ao editar, estender, apagar um mês ou virar o mês. O plano só traz
  // diferenças, então quando está tudo certo nada é gravado.
  const sincronizandoSalario = useRef(false);
  const rodadasSalario = useRef([]);
  useEffect(() => {
    if (!householdId || loading || somenteLeitura || sincronizandoSalario.current) return;
    const grupos = {};
    entries.forEach((e) => {
      if (e.recurringGroupId && e.type === "receita") (grupos[e.recurringGroupId] ||= []).push(e);
    });
    const planos = [];
    Object.entries(grupos).forEach(([gid, grupo]) => {
      const cfg = configDoGrupo(grupo);
      if (!cfg) return;
      const plano = planejarSalario(gid, grupo, entries, configAtiva(cfg) ? cfg : null);
      if (!planoVazio(plano)) planos.push(plano);
    });
    // Adiantamento cujo salário foi todo apagado.
    const orfaos = entries.filter((e) => e.adiantamentoDe && !grupos[e.adiantamentoDe]).map((e) => e.id);
    if (orfaos.length) planos.push({ criar: [], atualizar: [], apagar: orfaos });
    if (!planos.length) return;
    // Trava de segurança: se algo não estabilizar, para em vez de gravar sem
    // fim. Mais de 15 rodadas em 30 segundos não acontece em uso normal.
    const agora = Date.now();
    rodadasSalario.current = [...rodadasSalario.current.filter((t) => agora - t < 30000), agora];
    if (rodadasSalario.current.length > 15) {
      console.warn("Sincronização do salário interrompida para evitar repetição.");
      return;
    }
    sincronizandoSalario.current = true;
    (async () => {
      try {
        for (const p of planos) await aplicarPlanoSalario(p);
      } catch (err) {
        console.error(err);
        registrarErroGravacao();
      } finally {
        sincronizandoSalario.current = false;
      }
    })();
  }, [entries, householdId, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!householdId) return;
    const q = query(collection(db, "households", householdId, "dividas"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setDebts(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        setErroCarregamentoDividas(false);
      },
      (err) => {
        console.error(err);
        setErroCarregamentoDividas(true);
      }
    );
    return () => unsubscribe();
  }, [householdId]);

  // Mantém o modal sincronizado se o lançamento selecionado mudar (ex: status)
  useEffect(() => {
    if (!selectedEntry) return;
    const fresh = entries.find((e) => e.id === selectedEntry.id);
    if (fresh) setSelectedEntry(fresh);
    else setSelectedEntry(null);
  }, [entries]); // eslint-disable-line react-hooks/exhaustive-deps

  const visibleEntries = useMemo(() => {
    if (viewMode === "meu") return entries.filter((e) => e.addedBy === user.uid);
    return entries;
  }, [entries, viewMode, user.uid]);

  const balance = useMemo(
    () => visibleEntries.reduce((sum, e) => sum + (e.type === "receita" ? e.amount : -e.amount), 0),
    [visibleEntries]
  );
  const balanceOfSelectedMonth = useMemo(() => {
    const monthKeyNow = mesDeHoje();
    const target = selectedMonth || monthKeyNow;
    return visibleEntries
      .filter((e) => mesDoLancamento(e) === target)
      .reduce((sum, e) => sum + (e.type === "receita" ? e.amount : -e.amount), 0);
  }, [visibleEntries, selectedMonth]);
  const displayedBalance = balanceScope === "mes" ? balanceOfSelectedMonth : balance;
  const totalIncome = useMemo(
    () => visibleEntries.filter((e) => e.type === "receita").reduce((s, e) => s + e.amount, 0),
    [visibleEntries]
  );
  const totalExpense = useMemo(
    () => visibleEntries.filter((e) => e.type === "despesa").reduce((s, e) => s + e.amount, 0),
    [visibleEntries]
  );

  const availableMonths = useMemo(() => {
    const set = new Set(visibleEntries.map((e) => mesDoLancamento(e)));
    const currentMonth = mesDeHoje();
    set.add(currentMonth);
    return Array.from(set).sort();
  }, [visibleEntries]);

  useEffect(() => {
    if (availableMonths.length && !availableMonths.includes(selectedMonth)) {
      setSelectedMonth(availableMonths[0]);
    }
  }, [availableMonths, selectedMonth]);

  const monthEntries = useMemo(
    () => visibleEntries.filter((e) => mesDoLancamento(e) === selectedMonth),
    [visibleEntries, selectedMonth]
  );

  // Com busca ativa procuramos em todos os meses, senão o filtro esconderia
  // justamente o que a pessoa está tentando achar.
  const termoBusca = normalizar(busca);
  // Texto pesquisável: descrição, categoria, pessoa e também a forma de
  // pagamento (nome do cartão, banco, crédito, débito, empréstimo, cofrinho).
  // Sem acento, para "itau" achar "Itaú".
  const textoBusca = (e) => {
    const cartao = e.cardId ? debts.find((d) => d.id === e.cardId) : null;
    const bancoKey = bancoDoLancamento(e, debts);
    const forma = cartao
      ? `cartao credito ${cartao.nome}`
      : e.emprestimoId
        ? "emprestimo"
        : e.cofrinhoId
          ? "cofrinho"
          : bancoKey
            ? "conta debito pix"
            : "dinheiro";
    return normalizar(`${e.desc} ${e.category} ${e.authorName || ""} ${forma} ${bancoKey ? `${bancoKey} ${infoBanco(bancoKey).nome}` : ""}`);
  };
  const listaExtrato = useMemo(() => {
    if (!termoBusca) return monthEntries;
    return visibleEntries
      .filter((e) => textoBusca(e).includes(termoBusca))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [termoBusca, monthEntries, visibleEntries, debts]); // eslint-disable-line react-hooks/exhaustive-deps

  const contagemStatus = useMemo(() => {
    let pendentes = 0;
    let pagas = 0;
    listaExtrato.forEach((e) => {
      if (e.type === "despesa" && (e.status || "pago") === "pendente") pendentes += 1;
      else pagas += 1;
    });
    return { todas: listaExtrato.length, pendentes, pagas };
  }, [listaExtrato]);

  const listaFinal = useMemo(() => {
    if (statusFiltro === "pendentes") {
      return listaExtrato.filter((e) => e.type === "despesa" && (e.status || "pago") === "pendente");
    }
    if (statusFiltro === "pagas") {
      return listaExtrato.filter((e) => !(e.type === "despesa" && (e.status || "pago") === "pendente"));
    }
    return listaExtrato;
  }, [listaExtrato, statusFiltro]);

  // No extrato do mês, as compras de cada cartão aparecem juntas como uma fatura.
  const [faturasAbertas, setFaturasAbertas] = useState(() => new Set());
  const itensExtrato = useMemo(() => {
    if (termoBusca) return listaFinal.map((e) => ({ tipo: "lanc", id: e.id, e }));
    const faturas = [];
    const resto = [];
    const porCartao = {};
    listaFinal.forEach((e) => {
      const cartao = e.type === "despesa" && e.cardId ? cartoes.find((c) => c.id === e.cardId) : null;
      if (!cartao) {
        resto.push({ tipo: "lanc", id: e.id, e });
        return;
      }
      if (!porCartao[cartao.id]) {
        porCartao[cartao.id] = { tipo: "fatura", id: `fatura-${cartao.id}`, cartao, mes: selectedMonth, compras: [] };
        faturas.push(porCartao[cartao.id]);
      }
      porCartao[cartao.id].compras.push(e);
    });
    faturas.forEach((f) => {
      const todas = visibleEntries.filter((e) => e.cardId === f.cartao.id && e.type === "despesa" && mesDoLancamento(e) === f.mes);
      f.total = todas.reduce((s, e) => s + e.amount, 0);
      f.aPagar = todas.filter((e) => (e.status || "pago") === "pendente").reduce((s, e) => s + e.amount, 0);
      f.vence = vencimentoDaFatura(f.mes, f.cartao);
      f.compras.sort((a, b) => b.date.localeCompare(a.date));
    });
    return [...faturas, ...resto];
  }, [termoBusca, listaFinal, cartoes, selectedMonth, visibleEntries]);

  const totalListaFinal = useMemo(
    () => listaFinal.reduce((s, e) => s + (e.type === "receita" ? e.amount : -e.amount), 0),
    [listaFinal]
  );

  const pendentesDoMes = useMemo(
    () => monthEntries.filter((e) => e.type === "despesa" && (e.status || "pago") === "pendente").length,
    [monthEntries]
  );

  const statsMes = useMemo(() => {
    let entradas = 0;
    let saidas = 0;
    let aPagar = 0;
    let qtdEntradas = 0;
    let qtdSaidas = 0;
    monthEntries.forEach((e) => {
      if (e.type === "receita") {
        entradas += e.amount;
        qtdEntradas += 1;
      } else {
        saidas += e.amount;
        qtdSaidas += 1;
        if ((e.status || "pago") === "pendente") aPagar += e.amount;
      }
    });
    return { entradas, saidas, aPagar, qtdEntradas, qtdSaidas };
  }, [monthEntries]);

  // Reserva e investimento não são gasto: saem do "livre" e vão para "guardado".
  const ehGuardado = (e) => /reserva|invest|poupan|guardad|aplicac/.test(normalizar(e.category));

  const hero = useMemo(() => {
    let entradas = 0;
    let pagas = 0;
    let comprometido = 0;
    let qtdComprometido = 0;
    let qtdPagas = 0;
    let guardadoMes = 0;
    monthEntries.forEach((e) => {
      if (e.type === "receita") {
        entradas += e.amount;
        return;
      }
      if (ehGuardado(e)) {
        guardadoMes += e.amount;
        return;
      }
      if ((e.status || "pago") === "pendente") {
        comprometido += e.amount;
        qtdComprometido += 1;
      } else {
        pagas += e.amount;
        qtdPagas += 1;
      }
    });
    const guardadoTotal = visibleEntries
      .filter((e) => e.type === "despesa" && ehGuardado(e) && (e.status || "pago") !== "pendente")
      .reduce((sum, e) => sum + e.amount, 0);
    const livre = entradas - pagas - comprometido - guardadoMes;

    const hoje = new Date();
    const mesAtual = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
    const [y, m] = selectedMonth.split("-").map(Number);
    const diasNoMes = new Date(y, m, 0).getDate();
    const dias = selectedMonth === mesAtual ? diasNoMes - hoje.getDate() + 1 : selectedMonth > mesAtual ? diasNoMes : 0;
    return { entradas, pagas, comprometido, qtdComprometido, qtdPagas, guardadoMes, guardadoTotal, livre, dias, porDia: dias > 0 && livre > 0 ? livre / dias : null, saidas: pagas + comprometido };
  }, [monthEntries, visibleEntries, selectedMonth]); // eslint-disable-line react-hooks/exhaustive-deps

  const saldoContas = useMemo(() => saldosDasContas(debts, entries), [debts, entries]);
  // Entradas cujo dia já chegou e que ainda não foram confirmadas.
  const jaDeviaTerCaido = useMemo(() => {
    const hoje = hojeISO();
    return visibleEntries
      .filter((e) => e.type === "receita" && (e.status || "pago") === "pendente" && e.date <= hoje)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [visibleEntries]);
  // Pessoas que já dividiram compras com você, para sugerir o nome.
  const nomesDevedores = useMemo(
    () => Array.from(new Set(entries.filter((e) => e.devedor).map((e) => e.devedor))).slice(0, 20),
    [entries]
  );
  const proximaEntrada = useMemo(() => {
    const hoje = hojeISO();
    return visibleEntries
      .filter((e) => e.type === "receita" && (e.status || "pago") === "pendente" && e.date > hoje && e.recurringGroupId)
      .sort((a, b) => a.date.localeCompare(b.date))[0] || null;
  }, [visibleEntries]);

  // "Se eu parcelar isso hoje, como ficam os próximos meses?"
  const valorForm = parseValorBR(amount);
  const parcelasForm = Math.max(2, Math.min(48, parseInt(numParcelas, 10) || 2));
  // Compra antiga: só as parcelas que faltam entram na conta.
  const primeiraForm = Math.max(1, Math.min(parcelasForm, parseInt(parcelaAtual, 10) || 1));
  const restantesForm = parcelasForm - primeiraForm + 1;
  const cartaoDoForm = type === "despesa" && cardId ? cartoes.find((c) => c.id === cardId) : null;
  const projecao = useMemo(() => {
    if (repeticao !== "parcelada" || type !== "despesa" || !valorForm || !date) return null;
    // No cartão, cada parcela pesa no mês da fatura; fora dele, no mês da data.
    const mesInicial = cartaoDoForm ? faturaEscolhida || faturaPrevista(date, repeticao, cartaoDoForm) : date.slice(0, 7);
    const mesDe = mesDoLancamento;
    return Array.from({ length: Math.min(restantesForm, 6) }, (_, i) => {
      const mk = somarMeses(mesInicial, i);
      let entradasM = 0;
      let despesasM = 0;
      let pendenteM = 0;
      visibleEntries.forEach((e) => {
        if (mesDe(e) !== mk) return;
        if (e.type === "receita") entradasM += e.amount;
        else {
          despesasM += e.amount;
          if ((e.status || "pago") === "pendente") pendenteM += e.amount;
        }
      });
      return { mk, parcela: primeiraForm + i, pendente: pendenteM, comParcela: pendenteM + valorForm, sobra: entradasM > 0 ? entradasM - despesasM - valorForm : null };
    });
  }, [repeticao, type, valorForm, date, parcelasForm, primeiraForm, restantesForm, cartaoDoForm, faturaEscolhida, visibleEntries]);

  const totalPendenteLista = useMemo(
    () =>
      listaExtrato
        .filter((e) => e.type === "despesa" && (e.status || "pago") === "pendente")
        .reduce((s, e) => s + e.amount, 0),
    [listaExtrato]
  );

  async function handleAddCategory() {
    if (somenteLeitura) return;
    if (!newCategoryName.trim()) return;
    const resultado = await addCategory(newCategoryName);
    if (!resultado?.ok) {
      registrarErroGravacao(resultado?.message);
      return;
    }
    registrarSucessoGravacao();
    setCategory(newCategoryName.trim());
    setNewCategoryName("");
    setShowNewCategory(false);
  }

  function toggleAlsoAddTo(id) {
    setAlsoAddTo((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function diasEntre(a, b) {
    const [y1, m1, d1] = a.split("-").map(Number);
    const [y2, m2, d2] = b.split("-").map(Number);
    return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
  }

  // Mesmo valor, mesmo tipo e data a até 2 dias de distância: provável repetido.
  function confirmarSeRepetido({ value, type: tipo, date: data, desc: texto }) {
    const parecido = entries.find(
      (e) => e.type === tipo && Math.abs(e.amount - value) < 0.005 && Math.abs(diasEntre(e.date, data)) <= 2
    );
    if (!parecido) return true;
    return window.confirm(
      `Parece repetido: já existe "${parecido.desc}" de ${formatBRL(parecido.amount)} em ${formatDateShort(parecido.date)}.\n\nLançar "${texto}" mesmo assim?`
    );
  }

  async function pedirRegra(descricao, categoria) {
    if (somenteLeitura) return;
    const chave = chaveRegra(descricao);
    if (!chave || !categoria || !saveRule || regras[chave] === categoria) return;
    const nome = descricao.replace(/\s*\(\d+\/\d+\)\s*$/, "");
    if (!window.confirm(`Usar sempre a categoria "${categoria}" quando aparecer "${nome}"?`)) return;
    const resultado = await saveRule(chave, categoria);
    if (resultado?.ok) registrarSucessoGravacao();
    else registrarErroGravacao(resultado?.message);
  }

  // Pagar a fatura: todas as compras do cartão naquele mês ficam pagas de uma vez.
  async function pagarFatura(cartao, mes) {
    if (somenteLeitura) return false;
    if (!householdId || !cartao) return false;
    const abertas = entries.filter(
      (e) => e.cardId === cartao.id && e.type === "despesa" && mesDoLancamento(e) === mes && (e.status || "pago") === "pendente"
    );
    if (abertas.length === 0) return false;
    const total = abertas.reduce((s, e) => s + e.amount, 0);
    setFaturaPagar({ cartao, mes, abertas, total });
    return true;
  }

  // Confirma o pagamento da fatura. A conta escolhida é de onde o dinheiro
  // saiu, e é ela que perde saldo.
  async function confirmarFatura(conta) {
    if (somenteLeitura) return false;
    if (!faturaPagar) return false;
    try {
      await Promise.all(
        faturaPagar.abertas.map((e) =>
          updateDoc(doc(db, "households", householdId, "lancamentos", e.id), {
            status: "pago",
            pagoEm: hojeISO(),
            pagoEmTs: Date.now(),
            pagoDe: conta || deleteField(),
          })
        )
      );
      registrarSucessoGravacao();
      setFaturaPagar(null);
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao("Não foi possível concluir o pagamento da fatura. Confira as compras antes de tentar de novo.");
      return false;
    }
  }

  async function salvarLancamento(d) {
    if (somenteLeitura) return false;
    const { desc: texto, value, type: tipo, category: categoria, date: data, repeticao: rep, numParcelas: nParc, jaPago: pago, cardId: cartaoId = "", banco: bancoConta = "", cofrinhoId = "", faturaMes: faturaManual = "", parcelaAtual: pAtual = 1, fimRecorrencia: fimRec = "", regraDia = null, targets = [householdId], extras = {} } = d;
    const noCartao = tipo === "despesa" && cartaoId && cartoes.some((c) => c.id === cartaoId);
    const status = tipo === "despesa" ? (pago && !noCartao ? "pago" : "pendente") : "pago";

    const base = {
      type: tipo,
      category: categoria,
      status,
      addedBy: user.uid,
      authorName: user.displayName,
      authorPhoto: user.photoURL,
      ...(cartaoId && tipo === "despesa" ? { cardId: cartaoId } : {}),
      // Cofrinho e conta só valem no caderno atual, onde eles existem.
      ...(!cartaoId && bancoConta && targets.length === 1 ? { banco: bancoConta } : {}),
      ...(cofrinhoId && targets.length === 1 ? { cofrinhoId } : {}),
    };

    const parcelasCount = Math.max(2, Math.min(48, parseInt(nParc, 10) || 2));
    // Compra antiga: só entram as parcelas que ainda faltam, com a numeração real.
    const primeira = Math.max(1, Math.min(parcelasCount, parseInt(pAtual, 10) || 1));

    // Mês da fatura: só a compra avulsa é empurrada pelo fechamento.
    // Parcela e despesa fixa já nascem com uma data por mês.
    const cartaoEscolhido = tipo === "despesa" ? cartoes.find((c) => c.id === cartaoId) : null;
    // A fatura escolhida à mão vale para o primeiro mês; os seguintes andam junto.
    const faturaInicial = cartaoEscolhido ? faturaManual || faturaPrevista(data, rep, cartaoEscolhido) : null;
    const faturaDoMesDe = (i) => (cartaoEscolhido ? { faturaMes: somarMeses(faturaInicial, i) } : {});

    try {
      if (rep === "parcelada" && parcelasCount > 1) {
        await Promise.all(
          targets.map(async (hid) => {
            const groupId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${hid.slice(0, 4)}`;
            await Promise.all(
              Array.from({ length: parcelasCount - primeira + 1 }, (_, i) =>
                addDoc(collection(db, "households", hid, "lancamentos"), {
                  ...base,
                  status: i === 0 ? status : "pendente",
                  desc: `${texto.trim()} (${primeira + i}/${parcelasCount})`,
                  amount: value,
                  date: addMonths(data, i),
                  ...faturaDoMesDe(i),
                  installmentGroupId: groupId,
                  installmentIndex: primeira + i,
                  installmentTotal: parcelasCount,
                })
              )
            );
          })
        );
      } else if (rep === "fixa") {
        // Fixa sem prazo não tem total fechado: lançamos os próximos meses e,
        // quando estiver acabando, o app avisa para estender. Com prazo, entram
        // todos os meses até o último escolhido.
        // Entrada não tem "a pagar": todos os meses dela ficam como recebidos.
        const fim = fimRec && fimRec >= data.slice(0, 7) ? fimRec : "";
        const meses = mesesDaRecorrencia(data, fim);
        // Com regra (ex.: 5º dia útil), cada mês tem a sua data. A entrada só
        // fica como recebida quando a data chega; antes disso, "a receber".
        const regra = tipo === "receita" && regraDia ? regraDia : null;
        const hoje = hojeISO();
        const dataDoMes = (i) => (regra ? dataPelaRegra(somarMeses(data.slice(0, 7), i), regra) : addMonths(data, i));
        await Promise.all(
          targets.map(async (hid) => {
            const groupId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${hid.slice(0, 4)}`;
            await Promise.all(
              Array.from({ length: meses }, (_, i) =>
                addDoc(collection(db, "households", hid, "lancamentos"), {
                  ...base,
                  status: tipo === "receita" ? (dataDoMes(i) <= hoje ? "pago" : "pendente") : i === 0 ? status : "pendente",
                  ...(fim ? { recorrenteAte: fim } : {}),
                  ...(regra ? { regraDia: regra } : {}),
                  desc: texto.trim(),
                  amount: value,
                  date: dataDoMes(i),
                  ...faturaDoMesDe(i),
                  recurringGroupId: groupId,
                  recorrente: true,
                })
              )
            );
          })
        );
      } else {
        await Promise.all(
          targets.map((hid) =>
            addDoc(collection(db, "households", hid, "lancamentos"), {
              ...base,
              desc: texto.trim(),
              amount: value,
              date: data,
              ...faturaDoMesDe(0),
              ...(hid === householdId ? extras : {}),
            })
          )
        );
      }
      registrarSucessoGravacao();
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  async function handleAdd(e) {
    if (barrarEnvioSomenteLeitura(e, somenteLeitura, () => setAvisoLeituraForm(true))) return;
    setAvisoLeituraForm(false);
    const value = parseValorBR(amount);
    if (!desc.trim() || !value || value <= 0 || !householdId) return;
    const dados = {
      desc: desc.trim(),
      value,
      type,
      category,
      date,
      repeticao,
      numParcelas,
      jaPago,
      cardId: type === "despesa" ? cardId : "",
      banco: contaBanco,
      faturaMes: type === "despesa" && cardId ? faturaEscolhida : "",
      parcelaAtual: repeticao === "parcelada" ? parcelaAtual : 1,
      fimRecorrencia: repeticao === "fixa" ? fimRecorrencia : "",
      regraDia: repeticao === "fixa" && type === "receita" && regraForm.tipo === "util"
        ? { tipo: "util", n: Math.max(1, Math.min(22, parseInt(regraForm.n, 10) || 5)), sabado: regraForm.sabado !== false }
        : null,
      targets: [householdId, ...Array.from(alsoAddTo)],
    };
    const dividir = type === "despesa" && repeticao === "unica" ? pessoasValidas(divisao, value) : [];
    if (type === "despesa" && repeticao === "unica" && notaForm) dados.extras = extrasDaNota(notaForm, divisao);
    if (dividir.length) {
      const dosOutros = dividir.reduce((s, p) => s + p.total, 0);
      if (dosOutros > value + 0.005) {
        window.alert("A parte das outras pessoas passou do valor da compra. Confira os valores da divisão.");
        return;
      }
      dados.extras = {
        ...(dados.extras || {}),
        divisaoId: `div-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        divididoCom: dividir.map((p) => ({ nome: p.nome, valor: p.total })),
      };
    }
    if (repeticao === "unica" && !confirmarSeRepetido(dados)) return;
    const ok = await salvarLancamento(dados);
    if (!ok) return;
    if (dividir.length) await salvarDivisao(dados, dividir, divisao.itens);
    setDesc("");
    setAmount("");
    setRepeticao("unica");
    setNumParcelas(2);
    setParcelaAtual(1);
    setFaturaEscolhida("");
    setFimRecorrencia("");
    setRegraForm({ tipo: "dia", n: 5, sabado: true });
    setJaPago(false);
    setAlsoAddTo(new Set());
    setCategoriaManual(false);
    setDivisao(divisaoVazia());
    setNotaForm(null);
    const msg = explicarLancamento(dados);
    setLancadoMsg(
      dividir.length
        ? `${msg} ${dividir.map((p) => `${p.nome} te deve ${formatBRL(p.total)}`).join(", ")}: ${dividir.length === 1 ? "ficou" : "ficaram"} como a receber.`
        : msg
    );
  }

  // Data em que a pessoa combinou de devolver a parte dela.
  function dataDaDevolucao(p, d) {
    if (p.quando === "pago") return hojeISO();
    if (p.quando === "data" && p.data) return p.data;
    const cartao = d.cardId ? cartoes.find((c) => c.id === d.cardId) : null;
    if (!cartao) return hojeISO();
    return vencimentoDaFatura(d.faturaMes || faturaPrevista(d.date, "unica", cartao), cartao);
  }

  // Cada pessoa da divisão vira uma entrada a receber, ligada à compra.
  async function salvarDivisao(d, pessoas, itensDivisao = []) {
    if (somenteLeitura) return false;
    const noCartao = Boolean(d.cardId);
    try {
      await Promise.all(
        pessoas.map((p) =>
          addDoc(collection(db, "households", householdId, "lancamentos"), {
            type: "receita",
            category: categories.includes("Outros") ? "Outros" : d.category,
            status: p.quando === "pago" ? "pago" : "pendente",
            addedBy: user.uid,
            authorName: user.displayName,
            authorPhoto: user.photoURL,
            ...(!noCartao && d.banco ? { banco: d.banco } : {}),
            desc: `${p.nome}: parte de ${d.desc.trim()}`,
            amount: p.total,
            date: dataDaDevolucao(p, d),
            devedor: p.nome,
            divisaoId: d.extras.divisaoId,
            // Itens da nota que são dessa pessoa, para o link dela mostrar
            // exatamente o que ela comprou.
            ...(itensDivisao.some((i) => i.dono === p.id)
              ? {
                  itensDele: itensDivisao
                    .filter((i) => i.dono === p.id)
                    .map((i) => ({ desc: i.desc, valor: i.valor, ...(i.qtd ? { qtd: i.qtd } : {}) })),
                }
              : {}),
          })
        )
      );
      registrarSucessoGravacao();
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao("A compra foi salva, mas a divisão não foi concluída. Confira as partes a receber no extrato antes de dividir de novo, para não duplicar.");
      return false;
    }
  }

  // Divisão feita ou editada no detalhe de uma compra já salva (com itens da
  // nota). Reconcilia com as partes a receber que já existem, casando pelo
  // nome da pessoa: quem continua é atualizado, quem entrou é criado e quem
  // saiu é apagado. Editar de novo nunca duplica o recebível.
  async function salvarDivisaoDetalhe(entry, divisao) {
    if (somenteLeitura) return false;
    if (!householdId || entry.type !== "despesa") return false;
    const pessoas = pessoasValidas(divisao, entry.amount);
    const dosOutros = pessoas.reduce((s, p) => s + p.total, 0);
    if (dosOutros > entry.amount + 0.005) return false;
    const divisaoId = entry.divisaoId || `div-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const ligados = entries.filter((e) => e.divisaoId === entry.divisaoId && e.type === "receita");
    const mesmaPessoa = (a, b) => normalizar(a || "") === normalizar(b || "");
    const removidos = ligados.filter((l) => !pessoas.some((p) => mesmaPessoa(p.nome, l.devedor)));
    if (removidos.some((l) => (l.status || "pago") === "pago")) {
      const ok = await confirmar({ titulo: "Apagar parte já recebida", mensagem: "Você está tirando da divisão uma parte que já foi recebida. Esse lançamento a receber vai ser apagado. Não dá para desfazer.", textoConfirmar: "Apagar", perigo: true });
      if (!ok) return null;
    }
    const nomeDoDono = (item) => pessoas.find((p) => p.id === item.dono)?.nome || "";
    const itensDele = (p) =>
      divisao.itens
        .filter((i) => i.dono === p.id)
        .map((i) => ({ desc: i.desc, valor: i.valor, ...(i.qtd ? { qtd: i.qtd } : {}) }));
    try {
      const lote = writeBatch(db);
      const col = collection(db, "households", householdId, "lancamentos");
      lote.update(doc(col, entry.id), {
        notaItens: (entry.notaItens || []).map((i, idx) => {
          const dono = nomeDoDono(divisao.itens[idx] || {});
          const { dono: _antigo, ...resto } = i;
          return dono ? { ...resto, dono } : resto;
        }),
        ...(pessoas.length
          ? { divisaoId, divididoCom: pessoas.map((p) => ({ nome: p.nome, valor: p.total })) }
          : { divisaoId: deleteField(), divididoCom: deleteField() }),
      });
      pessoas.forEach((p) => {
        const existente = ligados.find((l) => mesmaPessoa(p.nome, l.devedor));
        const dados = {
          desc: `${p.nome}: parte de ${entry.desc.trim()}`,
          amount: p.total,
          date: dataDaDevolucao(p, { cardId: entry.cardId || "", faturaMes: entry.faturaMes || "", date: entry.date }),
          status: p.quando === "pago" ? "pago" : "pendente",
          devedor: p.nome,
          divisaoId,
          itensDele: itensDele(p).length ? itensDele(p) : deleteField(),
        };
        if (existente) {
          lote.update(doc(col, existente.id), dados);
        } else {
          const { itensDele: _semItens, ...dadosNovos } = dados;
          lote.set(doc(col), {
            type: "receita",
            category: categories.includes("Outros") ? "Outros" : entry.category,
            addedBy: user.uid,
            authorName: user.displayName,
            authorPhoto: user.photoURL,
            ...(!entry.cardId && entry.banco ? { banco: entry.banco } : {}),
            ...dadosNovos,
            ...(itensDele(p).length ? { itensDele: itensDele(p) } : {}),
          });
        }
      });
      removidos.forEach((l) => lote.delete(doc(col, l.id)));
      await lote.commit();
      registrarSucessoGravacao();
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  // Grava as linhas revisadas do extrato. Conta corrente entra paga; fatura de
  // cartão entra a pagar, na fatura do mês certo pelo dia de fechamento.
  async function handleImport(linhas, { cardId: cartaoId, arquivo }) {
    if (somenteLeitura) return false;
    if (!householdId || !linhas.length) return 0;
    const cartao = cartaoId ? cartoes.find((c) => c.id === cartaoId) : null;
    try {
      for (let i = 0; i < linhas.length; i += 400) {
        const lote = writeBatch(db);
        linhas.slice(i, i + 400).forEach((l) => {
          const ref = doc(collection(db, "households", householdId, "lancamentos"));
          lote.set(ref, {
            type: l.type,
            category: l.category,
            status: cartao && l.type === "despesa" ? "pendente" : "pago",
            desc: l.desc,
            amount: l.amount,
            date: l.date,
            addedBy: user.uid,
            authorName: user.displayName,
            authorPhoto: user.photoURL,
            importId: l.importId,
            importadoDe: arquivo,
            ...(cartao && l.type === "despesa" ? { cardId: cartao.id, faturaMes: faturaMesDaCompra(l.date, cartao.diaFechamento) } : {}),
          });
        });
        await lote.commit();
      }
      registrarSucessoGravacao();
      return linhas.length;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return 0;
    }
  }

  // Frase curta dizendo onde o lançamento entrou e o que ele muda.
  function explicarLancamento(d) {
    const valor = formatBRL(d.value);
    const nome = `"${d.desc}"`;
    const cartao = d.cardId ? cartoes.find((c) => c.id === d.cardId) : null;
    const cofrinho = d.cofrinhoId ? cofrinhos.find((c) => c.id === d.cofrinhoId) : null;
    const contaNome = !cartao && d.banco ? infoBanco(d.banco).nome : null;
    if (d.type === "receita" && cofrinho) return `${nome}: ${valor} resgatados do cofrinho ${cofrinho.nome}.`;
    if (cofrinho) return `${nome}: ${valor} guardados no cofrinho ${cofrinho.nome}${contaNome ? ` do ${contaNome}` : ""}.`;
    const fimOk = d.repeticao === "fixa" && d.fimRecorrencia && d.fimRecorrencia >= d.date.slice(0, 7) ? d.fimRecorrencia : "";
    const prazo = fimOk ? ` até ${monthLabelLong(fimOk).toLowerCase()} (${mesesDaRecorrencia(d.date, fimOk)} meses)` : "";
    if (d.type === "receita" && d.repeticao === "fixa") {
      const quando = d.regraDia ? `no ${textoRegra(d.regraDia)}` : `todo dia ${Number(d.date.slice(8))}`;
      return `${nome}: entrada fixa de ${valor} ${quando}${prazo}${contaNome ? ` na conta ${contaNome}` : ""}. Os próximos meses ficam "a receber": quando o dia chegar, toque em Já caiu.`;
    }
    if (d.type === "receita" && d.banco === "dinheiro") return `${nome}: entrada de ${valor} em dinheiro em espécie.`;
    if (d.type === "receita" && contaNome) return `${nome}: entrada de ${valor} na conta ${contaNome}.`;
    if (d.type === "receita") return `${nome}: entrada de ${valor}, somada ao seu dinheiro do mês.`;
    if (d.repeticao === "parcelada") {
      const n = Math.max(2, Math.min(48, parseInt(d.numParcelas, 10) || 2));
      const pa = Math.max(1, Math.min(n, parseInt(d.parcelaAtual, 10) || 1));
      const onde = cartao ? ` no cartão ${cartao.nome}` : "";
      if (pa > 1) {
        const fat = cartao ? `, a primeira na fatura de ${monthLabelLong(d.faturaMes || d.date.slice(0, 7)).toLowerCase()}` : "";
        return `${nome}: parcelas ${pa} a ${n} de ${valor}${onde}${fat}. As anteriores ficam fora, porque já foram pagas.`;
      }
      if (cartao) return `${nome}: ${n} parcelas de ${valor}${onde}. Cada uma entra na fatura do seu mês e sai quando você pagar a fatura.`;
      return `${nome}: ${n} parcelas de ${valor}${onde}. ${d.jaPago ? "A primeira já está paga e as outras" : "Todas"} ficam a pagar, uma em cada mês.`;
    }
    if (d.repeticao === "fixa") {
      return `${nome}: conta fixa de ${valor} todo mês${prazo}. ${d.jaPago ? "A deste mês já está paga." : "A deste mês ficou a pagar."}`;
    }
    if (cartao) {
      const fatura = d.faturaMes || faturaMesDaCompra(d.date, cartao.diaFechamento);
      return `${nome}: ${valor} na fatura de ${monthLabelLong(fatura).toLowerCase()} do cartão ${cartao.nome}. Fica a pagar até você pagar a fatura.`;
    }
    if (d.banco === "dinheiro" && d.repeticao === "unica") {
      return d.jaPago
        ? `${nome}: ${valor} pagos em dinheiro em espécie. Saiu do dinheiro que você tem na mão.`
        : `${nome}: conta de ${valor} a pagar em dinheiro em espécie.`;
    }
    if (contaNome && d.repeticao === "unica") {
      return d.jaPago
        ? `${nome}: ${valor} pagos pela conta ${contaNome}. Saiu do seu livre para gastar.`
        : `${nome}: conta de ${valor} a pagar pela conta ${contaNome}.`;
    }
    return d.jaPago
      ? `${nome}: gasto de ${valor} já pago. Saiu do seu livre para gastar.`
      : `${nome}: conta de ${valor} a pagar. Fica em "A pagar no mês" até você marcar como paga.`;
  }

  // Itens e link da nota ficam guardados na compra, para consultar depois.
  function extrasDaNota(nota, divisaoAtual = null) {
    if (!nota || (!nota.itens?.length && !nota.url)) return {};
    // Na divisão item a item, cada item guarda o nome de quem é dono dele,
    // para o detalhe da compra mostrar depois o que era de cada pessoa.
    const nomeDoDono = (idx) => {
      const donoId = divisaoAtual?.itens?.[idx]?.dono;
      if (!donoId) return "";
      return divisaoAtual.pessoas.find((p) => p.id === donoId)?.nome.trim() || "";
    };
    return {
      ...(nota.itens?.length
        ? {
            notaItens: nota.itens.slice(0, 300).map((i, idx) => ({
              desc: i.desc,
              valor: i.valor,
              ...(i.qtd ? { qtd: i.qtd } : {}),
              ...(nomeDoDono(idx) ? { dono: nomeDoDono(idx) } : {}),
            })),
          }
        : {}),
      ...(nota.url ? { notaUrl: nota.url } : {}),
      ...(nota.chave ? { notaChave: nota.chave } : {}),
      ...(nota.outrasDespesas ? { notaOutras: nota.outrasDespesas } : {}),
      ...(nota.descontos ? { notaDescontos: nota.descontos } : {}),
    };
  }

  async function salvarRapido(r) {
    if (somenteLeitura) return false;
    if (!householdId) return false;
    if (r.repeticao === "unica" && !confirmarSeRepetido(r)) return false;
    if (r.nota && r.repeticao === "unica") r = { ...r, extras: extrasDaNota(r.nota) };
    const ok = await salvarLancamento(r);
    if (ok) setLancadoMsg(explicarLancamento(r));
    return ok;
  }

  // Leva o que foi digitado no lançamento rápido para o formulário completo.
  function detalharRapido(r, doc = null) {
    const nova = divisaoVazia(doc?.itens || []);
    setDivisao(doc?.dividir ? { ...nova, ativa: true, pessoas: [novaPessoa()] } : nova);
    setNotaForm(doc && (doc.itens?.length || doc.url) ? doc : null);
    setDesc(r.desc);
    setAmount(r.value ? String(r.value).replace(".", ",") : "");
    setType(r.type);
    if (r.category) setCategory(r.category);
    setCategoriaManual(true);
    setDate(r.date);
    setRepeticao(r.repeticao);
    setNumParcelas(r.numParcelas);
    setParcelaAtual(r.parcelaAtual || 1);
    setFimRecorrencia("");
    setJaPago(r.jaPago);
    setCardId(r.cardId || "");
    setContaBanco(r.banco || "");
    trocarAba("lancar");
  }

  // Excluir lançamento sempre pede confirmação em modal. O detalhe do
  // lançamento já confirma inline com o alcance da exclusão, então
  // chama com jaConfirmado para não perguntar duas vezes. A lixeira
  // da lista chama sem confirmar e o modal aparece aqui.
  async function handleDelete(id, escopo = "este", jaConfirmado = false) {
    if (somenteLeitura) return false;
    if (!householdId) return false;
    const alvo = entries.find((e) => e.id === id);
    if (!jaConfirmado) {
      const ok = await confirmar({
        titulo: "Excluir lançamento",
        mensagem: alvo
          ? `Você está excluindo "${alvo.desc}" de ${formatBRL(alvo.amount)}. Esse lançamento vai sair do extrato. Não dá para desfazer.`
          : "Você está excluindo este lançamento. Ele vai sair do extrato. Não dá para desfazer.",
        textoConfirmar: "Excluir",
        perigo: true,
      });
      if (!ok) return null;
    }
    // Apagar um adiantamento marca o mês como "sem adiantamento", senão a
    // sincronização criaria ele de novo.
    if (alvo?.adiantamentoDe) {
      const grupo = entries.filter((e) => e.recurringGroupId === alvo.adiantamentoDe);
      const cfg = configDoGrupo(grupo);
      if (cfg) {
        const config = { ...cfg, pulados: Array.from(new Set([...(cfg.pulados || []), alvo.adiantamentoMes])), atualizadoEm: Date.now() };
        try {
          await aplicarPlanoSalario(planejarSalario(alvo.adiantamentoDe, grupo, entries, config));
          registrarSucessoGravacao();
          setSelectedEntry(null);
          return true;
        } catch (err) {
          console.error(err);
          registrarErroGravacao();
          return false;
        }
      }
    }
    try {
      let alvos = alvo ? alvosDoEscopo(alvo, escopo) : [{ id }];
      // Compra dividida: as partes que ainda estão a receber podem sair junto.
      if (alvo?.type === "despesa" && alvo.divisaoId) {
        const partes = entries.filter((e) => e.divisaoId === alvo.divisaoId && e.type === "receita" && (e.status || "pago") === "pendente");
        if (partes.length) {
          const okPartes = await confirmar({
            titulo: "Apagar partes a receber",
            mensagem: `Essa compra foi dividida. Você também está apagando o que ${partes.map((e) => e.devedor).join(", ")} ainda ia te pagar (${formatBRL(partes.reduce((s, e) => s + e.amount, 0))}). Não dá para desfazer. Se cancelar aqui, só a compra é excluída e as partes a receber continuam.`,
            textoConfirmar: "Apagar partes também",
            perigo: true,
          });
          if (okPartes) alvos = [...alvos, ...partes];
        }
      }
      await Promise.all(
        alvos.map((e) => deleteDoc(doc(db, "households", householdId, "lancamentos", e.id)))
      );
      registrarSucessoGravacao();
      setSelectedEntry(null);
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  // Liga, muda ou desliga adiantamento e descontos de uma entrada fixa que já
  // existe. Reaproveita os meses dela: nada de criar outra entrada.
  async function handleSalvarSalario(entry, cfg) {
    if (somenteLeitura) return false;
    if (!householdId || !entry.recurringGroupId) return false;
    const grupo = grupoDe(entry);
    const config = { ...cfg, atualizadoEm: Date.now() };
    try {
      await aplicarPlanoSalario(planejarSalario(entry.recurringGroupId, grupo, entries, configAtiva(config) ? config : null));
      registrarSucessoGravacao();
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  // Muda o dia de recebimento de uma entrada fixa que já existe, deste mês
  // em diante. Os meses que ainda não chegaram ficam "a receber".
  async function handleMudarRegra(entry, regra, dia) {
    if (somenteLeitura) return false;
    if (!householdId || !entry.recurringGroupId) return false;
    const hoje = hojeISO();
    const mesAtual = mesDeHoje();
    const alvos = grupoDe(entry).filter((e) => e.date.slice(0, 7) >= mesAtual);
    try {
      const lote = writeBatch(db);
      alvos.forEach((e) => {
        const mes = e.date.slice(0, 7);
        const nova = dataPelaRegra(mes, regra, dia);
        lote.update(doc(db, "households", householdId, "lancamentos", e.id), {
          date: nova,
          regraDia: regra || deleteField(),
          ...(nova > hoje ? { status: "pendente" } : {}),
        });
      });
      await lote.commit();
      registrarSucessoGravacao();
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  // Encerra uma despesa fixa: apaga deste mês em diante e mantém o histórico.
  async function handleEndRecurring(entry) {
    if (somenteLeitura) return false;
    if (!householdId || !entry.recurringGroupId) return false;
    const futuras = entries.filter(
      (e) => e.recurringGroupId === entry.recurringGroupId && e.date >= entry.date
    );
    const ok = await confirmar({
      titulo: "Encerrar despesa fixa",
      mensagem: `Você está encerrando "${entry.desc}" a partir de ${formatDateShort(entry.date)}. ${futuras.length} ${futuras.length === 1 ? "lançamento vai ser apagado" : "lançamentos vão ser apagados"}. O que já passou continua no histórico. Não dá para desfazer.`,
      textoConfirmar: "Encerrar e apagar",
      perigo: true,
    });
    if (!ok) return null;
    try {
      await Promise.all(
        futuras.map((e) => deleteDoc(doc(db, "households", householdId, "lancamentos", e.id)))
      );
      registrarSucessoGravacao();
      setSelectedEntry(null);
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  // Lança mais meses de uma despesa fixa que está chegando ao fim.
  async function handleExtendRecurring(entry) {
    if (somenteLeitura) return false;
    if (!householdId || !entry.recurringGroupId) return false;
    const grupo = entries.filter((e) => e.recurringGroupId === entry.recurringGroupId);
    if (grupo.length === 0) return false;
    const ultima = grupo.reduce((max, e) => (e.date > max.date ? e : max), grupo[0]);
    const hoje = hojeISO();
    const regra = ultima.type === "receita" ? ultima.regraDia : null;
    const dataDoMes = (i) => (regra ? dataPelaRegra(somarMeses(ultima.date.slice(0, 7), i + 1), regra) : addMonths(ultima.date, i + 1));
    try {
      await Promise.all(
        Array.from({ length: RECURRING_MONTHS }, (_, i) =>
          addDoc(collection(db, "households", householdId, "lancamentos"), {
            type: ultima.type,
            category: ultima.category,
            status: ultima.type === "receita" ? (dataDoMes(i) <= hoje ? "pago" : "pendente") : "pendente",
            ...(regra ? { regraDia: regra } : {}),
            addedBy: user.uid,
            authorName: user.displayName,
            authorPhoto: user.photoURL,
            ...(ultima.cardId ? { cardId: ultima.cardId, faturaMes: somarMeses(mesDoLancamento(ultima), i + 1) } : {}),
            desc: ultima.desc,
            amount: ultima.amount,
            // Salário com adiantamento: o mês novo herda o bruto e a
            // configuração; o líquido é recalculado em seguida.
            ...(ultima.salarioBruto != null ? { salarioBruto: ultima.salarioBruto, salario: ultima.salario } : {}),
            ...(ultima.banco ? { banco: ultima.banco } : {}),
            date: dataDoMes(i),
            recurringGroupId: ultima.recurringGroupId,
            recorrente: true,
          })
        )
      );
      registrarSucessoGravacao();
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  // Todos os lançamentos irmãos de um lançamento (parcelas ou meses da fixa).
  function grupoDe(entry) {
    if (entry.installmentGroupId) {
      return entries
        .filter((e) => e.installmentGroupId === entry.installmentGroupId)
        .sort((a, b) => (a.installmentIndex || 0) - (b.installmentIndex || 0));
    }
    if (entry.recurringGroupId) {
      return entries
        .filter((e) => e.recurringGroupId === entry.recurringGroupId)
        .sort((a, b) => a.date.localeCompare(b.date));
    }
    return [entry];
  }

  function alvosDoEscopo(entry, escopo) {
    if (escopo === "este" || (!entry.installmentGroupId && !entry.recurringGroupId)) return [entry];
    const g = grupoDe(entry);
    if (escopo === "todos") return g;
    return g.filter((e) => e.date >= entry.date);
  }

  // Converte um lançamento (avulso ou parcelado) em despesa fixa.
  async function handleConvertToFixed(entry) {
    if (somenteLeitura) return false;
    if (!householdId) return false;
    const base = entry.desc.replace(/\s*\(\d+\/\d+\)$/, "");
    try {
      // Sai o que existia deste mês em diante, entra a fixa no lugar.
      const aRemover = entry.installmentGroupId
        ? grupoDe(entry).filter((e) => e.date >= entry.date)
        : [entry];
      await Promise.all(
        aRemover.map((e) => deleteDoc(doc(db, "households", householdId, "lancamentos", e.id)))
      );

      const groupId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-fix`;
      await Promise.all(
        Array.from({ length: RECURRING_MONTHS }, (_, i) =>
          addDoc(collection(db, "households", householdId, "lancamentos"), {
            type: entry.type,
            category: entry.category,
            status: i === 0 ? entry.status || "pago" : "pendente",
            addedBy: user.uid,
            authorName: user.displayName,
            authorPhoto: user.photoURL,
            ...(entry.cardId ? { cardId: entry.cardId, faturaMes: somarMeses(mesDoLancamento(entry), i) } : {}),
            desc: base,
            amount: entry.amount,
            date: addMonths(entry.date, i),
            recurringGroupId: groupId,
            recorrente: true,
          })
        )
      );
      registrarSucessoGravacao();
      setSelectedEntry(null);
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  // Campo vazio vindo do formulário significa "remover", e o Firestore
  // precisa de deleteField() para isso, não de string vazia.
  function limparVazios(obj) {
    const saida = {};
    Object.entries(obj).forEach(([k, v]) => {
      saida[k] = v === "" ? deleteField() : v;
    });
    return saida;
  }

  async function handleUpdate(id, changes, escopo = "este") {
    if (somenteLeitura) return false;
    if (!householdId) return false;
    const alvo = entries.find((e) => e.id === id);
    if (!alvo) return false;
    // Salário com descontos: o valor digitado é o bruto daquele mês.
    if (alvo.salarioBruto != null && changes.amount !== undefined) {
      const { amount: bruto, ...resto } = changes;
      changes = { ...resto, salarioBruto: r2(bruto) };
    }
    // Adiantamento mudado à mão vale só para este mês.
    if (alvo.adiantamentoDe && ((changes.amount !== undefined && r2(changes.amount) !== r2(alvo.amount)) || (changes.date && changes.date !== alvo.date))) {
      changes = { ...changes, adiantamentoManual: true };
    }
    if (changes.category && changes.category !== alvo.category) {
      const descricao = changes.desc || alvo.desc;
      setTimeout(() => pedirRegra(descricao, changes.category), 400);
    }

    try {
      if (escopo !== "este" && (alvo.installmentGroupId || alvo.recurringGroupId)) {
        const alvos = alvosDoEscopo(alvo, escopo);
        const total = alvo.installmentTotal;
        // Distância entre o mês da data e o mês da fatura do lançamento editado.
        // Os irmãos guardam a mesma distância, cada um a partir do seu mês.
        const dataEditada = changes.date || alvo.date;
        const faturaEditada = changes.faturaMes || (changes.date ? changes.date.slice(0, 7) : mesDoLancamento(alvo));
        const distancia = diferencaMeses(dataEditada.slice(0, 7), faturaEditada);
        await Promise.all(
          alvos.map((e) => {
            const proprios = { ...changes };
            // A data de cada irmão continua no mês dele: só o dia acompanha.
            if (e.id !== id && changes.date) {
              const dia = changes.date.slice(8);
              proprios.date = `${e.date.slice(0, 7)}-${dia}`;
            }
            // Na parcelada, a numeração é recolocada no fim da descrição.
            if (e.installmentGroupId && changes.desc) {
              proprios.desc = `${changes.desc} (${e.installmentIndex}/${total})`;
            }
            // Cada irmão fica na fatura do próprio mês, senão todas as
            // parcelas cairiam juntas numa fatura só.
            if (e.id !== id && proprios.cardId) {
              proprios.faturaMes = somarMeses((proprios.date || e.date).slice(0, 7), distancia);
            }
            return updateDoc(doc(db, "households", householdId, "lancamentos", e.id), limparVazios(proprios));
          })
        );
        registrarSucessoGravacao();
        setSelectedEntry(null);
        return true;
      }

      if (alvo.installmentGroupId && changes.desc) {
        changes = { ...changes, desc: `${changes.desc} (${alvo.installmentIndex}/${alvo.installmentTotal})` };
      }
      // Só deriva a fatura da data quando o formulário não mandou uma.
      if (changes.faturaMes === undefined && alvo.cardId && changes.date) {
        changes = { ...changes, faturaMes: changes.date.slice(0, 7) };
      }
      await updateDoc(doc(db, "households", householdId, "lancamentos", id), limparVazios(changes));

      // Se a parcela editada tiver um link compartilhado, mantém o link em dia.
      let linkFalhou = false;
      const target = entries.find((e) => e.id === id);
      if (target?.installmentGroupId) {
        const shareRef = doc(db, "shares", target.installmentGroupId);
        const shareSnap = await getDoc(shareRef).catch(() => null);
        if (shareSnap?.exists()) {
          const groupEntries = entries
            .map((e) => (e.id === id ? { ...e, ...changes } : e))
            .filter((e) => e.installmentGroupId === target.installmentGroupId)
            .sort((a, b) => a.installmentIndex - b.installmentIndex);
          await setDoc(
            shareRef,
            {
              parcelas: groupEntries.map((g) => ({ index: g.installmentIndex, date: g.date, status: g.status || "pago" })),
              ownerId: user.uid,
              updatedAt: Date.now(),
              // Mexer na parcela renova a expiração do link público
              // (e dá expiração a link antigo que ainda não tinha).
              expiresAt: expiracaoShare(groupEntries.map((g) => g.date)),
            },
            { merge: true }
          ).catch((e) => {
            console.warn("Não foi possível atualizar o link da parcela:", e);
            linkFalhou = true;
          });
        }
      }
      if (linkFalhou) {
        registrarErroGravacao("O lançamento foi salvo, mas o link compartilhado não foi atualizado. Confira o link antes de enviar de novo.");
      } else {
        registrarSucessoGravacao();
      }
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  async function handleTogglePaid(id, newStatus, pagoDe = "") {
    if (somenteLeitura) return false;
    if (!householdId) return false;
    try {
      // Guarda o dia em que foi pago ou recebido: é esse dia que mexe no
      // saldo da conta, não a data de vencimento.
      await updateDoc(doc(db, "households", householdId, "lancamentos", id), {
        status: newStatus,
        pagoEm: newStatus === "pago" ? hojeISO() : deleteField(),
        pagoEmTs: newStatus === "pago" ? Date.now() : deleteField(),
        pagoDe: newStatus === "pago" && pagoDe ? pagoDe : deleteField(),
      });

      let linkFalhou = false;
      const target = entries.find((e) => e.id === id);
      if (target?.installmentGroupId) {
        const shareRef = doc(db, "shares", target.installmentGroupId);
        const shareSnap = await getDoc(shareRef).catch(() => null);
        if (shareSnap?.exists()) {
          const groupEntries = entries
            .map((e) => (e.id === id ? { ...e, status: newStatus } : e))
            .filter((e) => e.installmentGroupId === target.installmentGroupId)
            .sort((a, b) => a.installmentIndex - b.installmentIndex);
          await setDoc(
            shareRef,
            {
              parcelas: groupEntries.map((g) => ({ index: g.installmentIndex, date: g.date, status: g.status || "pago" })),
              ownerId: user.uid,
              updatedAt: Date.now(),
              // Mexer na parcela renova a expiração do link público
              // (e dá expiração a link antigo que ainda não tinha).
              expiresAt: expiracaoShare(groupEntries.map((g) => g.date)),
            },
            { merge: true }
          ).catch((e) => {
            console.warn("Não foi possível atualizar o link da parcela:", e);
            linkFalhou = true;
          });
        }
      }
      if (linkFalhou) {
        registrarErroGravacao("A situação foi salva, mas o link compartilhado não foi atualizado. Confira o link antes de enviar de novo.");
      } else {
        registrarSucessoGravacao();
      }
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao();
      return false;
    }
  }

  const consultando = Boolean(sharedOpenId && sharedHouseholds.some((h) => h.id === sharedOpenId));
  const abaAtual = ABAS.find((a) => a.key === aba) || ABAS[0];
  const navItems = ABAS.map((a) => ({ ...a, badge: a.key === "extrato" && pendentesDoMes > 0 ? pendentesDoMes : null, badgeTitle: a.key === "extrato" ? `${pendentesDoMes} ${pendentesDoMes === 1 ? "despesa pendente" : "despesas pendentes"} no mês (as pagas não entram nesta contagem)` : undefined }));
  const primeiroNome = (user.displayName || "").trim().split(" ")[0];
  const iMes = availableMonths.indexOf(selectedMonth);

  return (
    <ProvedorSomenteLeitura ativo={somenteLeitura}>
    <div className="cdc-shell" style={{ ...theme, fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif", fontSize: 14, background: "var(--paper)", color: "var(--ink)" }}>
      <style>{globalStyle}</style>

      <CadernosBar
        user={user}
        householdId={householdId}
        households={households}
        switchHousehold={switchHousehold}
        createHousehold={createHousehold}
        renameHousehold={renameHousehold}
        members={members}
        joinHousehold={joinHousehold}
        criarConvite={criarConvite}
        cancelarConvite={cancelarConvite}
        deleteHousehold={deleteHousehold}
        leaveHousehold={leaveHousehold}
        removeMember={removeMember}
        profiles={profiles}
        entries={entries}
        cartoes={cartoes}
        sharedHouseholds={sharedHouseholds}
        openSharedId={sharedOpenId}
        onOpenShared={setSharedOpenId}
        navItems={navItems}
        aba={aba}
        onTab={trocarAba}
        onImportar={() => { if (!somenteLeitura) setImportAberto(true); }}
        mobileOpen={menuAberto}
        onCloseMobile={() => setMenuAberto(false)}
        assinatura={assinatura}
        temPin={temPin}
        onPinMudou={onPinMudou}
      />

      <div className="cdc-main">
        <div className="cdc-mobilebar">
          <button onClick={() => setMenuAberto(true)} aria-label="Abrir menu" style={{ border: "none", background: "none", color: "var(--cream)", display: "flex", padding: 4, cursor: "pointer" }}>
            <Menu size={22} />
          </button>
          <span style={{ width: 28, height: 28, borderRadius: 8, background: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <Wallet size={15} color="#fff" />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Caderno de Contas</div>
            <div style={{ fontSize: 11, color: "rgba(241,250,238,0.6)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{activeHousehold?.name}</div>
          </div>
        </div>

        {assinatura && (
          <AssinaturaBanner
            user={user}
            assinante={assinatura.assinante}
            status={assinatura.status}
            admin={assinatura.admin}
            agora={assinatura.agora}
          />
        )}

        {!consultando && (
          <header className="cdc-topbar">
            <div className="cdc-topbar-inner">
              <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>
                  {saudacao()}{primeiroNome ? `, ${primeiroNome}` : ""} · {activeHousehold?.name}
                </div>
                <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", margin: "2px 0 0" }}>{abaAtual.label}</h1>
              </div>

              {members.length > 1 && aba !== "lancar" && (
                <div className="cdc-seg">
                  {[
                    ["todos", "Todos"],
                    ["meu", "Só o meu"],
                    ["comparar", "Comparar"],
                  ].map(([key, label]) => (
                    <button key={key} onClick={() => setViewMode(key)} className={viewMode === key ? "ativo" : ""}>
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {aba !== "lancar" && (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button className="cdc-icon-btn" onClick={() => iMes > 0 && setSelectedMonth(availableMonths[iMes - 1])} disabled={iMes <= 0} aria-label="Mês anterior">
                    <ChevronLeft size={16} />
                  </button>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 150, justifyContent: "center", fontSize: 14, fontWeight: 600 }}>
                    <CalendarDays size={15} color="var(--teal)" />
                    <span>{monthLabelLong(selectedMonth).replace(/^./, (c) => c.toUpperCase())}</span>
                  </div>
                  <button className="cdc-icon-btn" onClick={() => iMes < availableMonths.length - 1 && setSelectedMonth(availableMonths[iMes + 1])} disabled={iMes >= availableMonths.length - 1} aria-label="Próximo mês">
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}

              {aba !== "lancar" && (
                <button className="cdc-btn-primary cdc-hide-sm" disabled={somenteLeitura} title={somenteLeitura ? "Modo só leitura: escolha um plano ou resgate um código para voltar a lançar" : undefined} onClick={() => trocarAba("lancar")}>
                  <Plus size={16} /> Novo lançamento
                </button>
              )}
            </div>
          </header>
        )}

        <main className={`cdc-page${aba === "lancar" && !consultando ? " cdc-page-narrow" : ""}`}>
        {(erroCarregamentoLancamentos || erroCarregamentoDividas) && (
          <div role="alert" className="cdc-card" style={{ marginBottom: 16, padding: "12px 16px", fontSize: 13, lineHeight: 1.55, color: "var(--expense)", borderColor: "var(--expense)" }}>
            Não foi possível carregar {erroCarregamentoLancamentos && erroCarregamentoDividas ? "os lançamentos e as contas" : erroCarregamentoLancamentos ? "os lançamentos" : "as contas"} agora. A lista pode estar desatualizada. Confira sua internet e recarregue a página.
          </div>
        )}
        {!ativoProprio && !somenteLeituraAssinatura && (
          <div role="alert" className="cdc-card" style={{ marginBottom: 16, padding: "12px 16px", fontSize: 13, lineHeight: 1.55, color: "var(--ink)" }}>
            Este caderno é de outra pessoa e está aberto só para consulta. Nada novo será lançado nele. {householdError ? "Não foi possível preparar seu caderno próprio agora. Toque em recarregar para tentar de novo." : "Seu caderno próprio está sendo preparado e será aberto em seguida."}
            {householdError && onRecarregarCadernos && (
              <button type="button" className="cdc-btn-primary" onClick={onRecarregarCadernos} style={{ marginLeft: 10, padding: "7px 12px", fontWeight: 700 }}>
                Recarregar
              </button>
            )}
          </div>
        )}
        {consultando ? (
          <SharedNotebookView
            user={user}
            household={sharedHouseholds.find((h) => h.id === sharedOpenId)}
            myHousehold={meuHousehold}
            myEntries={ativoProprio ? entries : []}
            myCartoes={ativoProprio ? cartoes : []}
            addCategory={addCategory}
            onClose={() => setSharedOpenId(null)}
            onLeave={async (semConfirmar) => {
              const alvo = sharedHouseholds.find((h) => h.id === sharedOpenId);
              if (!alvo) return;
              if (!semConfirmar) {
                const ok = await confirmar({ titulo: "Sair do caderno compartilhado", mensagem: `Você está saindo de "${alvo.name}". Você deixa de ver este caderno. O que já foi puxado continua no seu.`, textoConfirmar: "Sair do caderno", perigo: true });
                if (!ok) return;
              }
              const r = await leaveHousehold(alvo.id);
              if (r.ok) setSharedOpenId(null);
              else window.alert(r.message);
            }}
          />
        ) : (
        <>


        {viewMode === "comparar" ? (
          <CompareView entries={entries} members={members} profiles={profiles} />
        ) : (
          <>
            {aba === "caderno" && (
            <>
            <QuickEntry categories={categories} cartoes={cartoes} bancos={bancos} cofrinhos={cofrinhos} regras={regras} onSave={salvarRapido} onDetalhar={detalharRapido} onImportarExtrato={() => { if (!somenteLeitura) setImportAberto(true); }} />

            <div className="cdc-kpis">
              <div className="cdc-card cdc-kpi" style={{ background: "var(--ink)", borderColor: "var(--ink)", color: "var(--cream)" }}>
                <div className="cdc-kpi-head" style={{ color: "rgba(241,250,238,0.7)" }}>
                  <span>Livre para gastar</span>
                  <button onClick={() => setHideBalance((v) => !v)} aria-label={hideBalance ? "Mostrar valores" : "Esconder valores"} style={{ border: "none", background: "none", cursor: "pointer", color: "rgba(241,250,238,0.6)", display: "flex", padding: 0 }}>
                    {hideBalance ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <div className="cdc-kpi-value mono" style={{ fontSize: 28, color: hero.livre >= 0 ? "var(--seafoam)" : "#FF9D85" }}>
                  {loading ? "..." : hideBalance ? "R$ ••••••" : formatBRL(hero.livre)}
                </div>
                <div className="cdc-kpi-foot" style={{ color: "rgba(241,250,238,0.65)" }}>
                  {hideBalance
                    ? "Valores escondidos"
                    : hero.porDia
                    ? `≈ ${formatBRL(hero.porDia)} por dia nos próximos ${hero.dias} ${hero.dias === 1 ? "dia" : "dias"}`
                    : hero.livre < 0
                    ? "As saídas do mês já passam das entradas"
                    : "Entradas menos o que saiu, o que vai sair e o que foi guardado"}
                </div>
              </div>

              <button
                className="cdc-card cdc-kpi"
                onClick={() => {
                  setStatusFiltro("pendentes");
                  trocarAba("extrato");
                }}
                style={{ textAlign: "left", cursor: "pointer", font: "inherit", color: "inherit" }}
              >
                <div className="cdc-kpi-head">
                  <span>A pagar no mês</span>
                  <span className="cdc-kpi-icon" style={{ background: "var(--expense-soft)", color: "var(--expense)" }}><Lock size={17} /></span>
                </div>
                <div className="cdc-kpi-value mono">{hideBalance ? "R$ ••••" : formatBRL(hero.comprometido)}</div>
                <div className="cdc-kpi-foot">
                  {hero.qtdComprometido > 0 ? `Só o que falta pagar: ${hero.qtdComprometido} ${hero.qtdComprometido === 1 ? "pendente" : "pendentes"} · ver lista` : "Nada a pagar neste mês"}
                </div>
              </button>

              <button
                className="cdc-card cdc-kpi"
                onClick={() => setSaldoAberto(true)}
                style={{ textAlign: "left", cursor: "pointer", font: "inherit", color: "inherit" }}
              >
                <div className="cdc-kpi-head">
                  <span>Saldo nas contas</span>
                  <span className="cdc-kpi-icon" style={{ background: "var(--teal-soft)", color: "var(--teal)" }}><Landmark size={17} /></span>
                </div>
                <div className="cdc-kpi-value mono" style={{ color: saldoContas.qtdComValor === 0 ? "var(--ink-faint)" : saldoContas.total >= 0 ? "var(--teal)" : "var(--expense)" }}>
                  {hideBalance ? "R$ ••••" : formatBRL(saldoContas.total)}
                </div>
                <div className="cdc-kpi-foot">
                  {saldoContas.contas.length === 0
                    ? "Adicione seus bancos em Contas e cartões"
                    : saldoContas.qtdComValor === 0
                      ? "Toque para informar o saldo de cada conta"
                      : saldoContas.qtdInformadas < saldoContas.contas.length
                        ? `${saldoContas.contas.length - saldoContas.qtdInformadas} sem saldo informado · toque para ver`
                        : `${saldoContas.contas.length} ${saldoContas.contas.length === 1 ? "conta" : "contas"} · toque para ver cada uma`}
                  {saldoContas.totalCofrinhos > 0 && !hideBalance && ` · cofrinhos à parte: ${formatBRL(saldoContas.totalCofrinhos)}`}
                </div>
              </button>

              <div className="cdc-card cdc-kpi">
                <div className="cdc-kpi-head">
                  <span>Entradas e saídas</span>
                  <span className="cdc-kpi-icon" style={{ background: "var(--income-soft)", color: "var(--income)" }}><Wallet size={17} /></span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 4, color: "var(--ink-soft)" }}><ArrowUpRight size={14} color="var(--income)" /> Entradas</span>
                    <strong className="mono" style={{ color: "var(--income)" }}>{hideBalance ? "••••" : formatBRL(hero.entradas)}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 4, color: "var(--ink-soft)" }}><ArrowDownRight size={14} color="var(--expense)" /> Total do mês (inclui pagos)</span>
                    <strong className="mono" style={{ color: "var(--expense)" }}>{hideBalance ? "••••" : formatBRL(hero.saidas)}</strong>
                  </div>
                </div>
                <div className="cdc-kpi-foot">
                  {`${formatBRL(hero.pagas)} pagos (${hero.qtdPagas}) + ${formatBRL(hero.comprometido)} a pagar (${hero.qtdComprometido})`}
                  {hero.entradas > 0 ? ` · ${Math.round((hero.saidas / hero.entradas) * 100)}% das entradas já têm destino` : " · nenhuma entrada lançada no mês"}
                </div>
              </div>
            </div>

            {jaDeviaTerCaido.length > 0 && (
              <div className="cdc-card" style={{ padding: "14px 18px", marginBottom: 14, borderColor: "rgba(31,138,99,0.4)", background: "rgba(31,138,99,0.05)" }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
                  {jaDeviaTerCaido.length === 1 ? "Essa entrada já caiu?" : "Essas entradas já caíram?"}
                </div>
                {jaDeviaTerCaido.map((e) => (
                  <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "6px 0", borderTop: "1px dashed var(--line)" }}>
                    <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                      <button onClick={() => setSelectedEntry(e)} style={{ border: "none", background: "none", padding: 0, cursor: "pointer", font: "inherit", fontWeight: 600, color: "var(--ink)", textAlign: "left" }}>{e.desc}</button>
                      <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>
                        previsto para {formatDateShort(e.date)}{e.regraDia ? ` (${textoRegra(e.regraDia)})` : ""}{e.banco ? ` · ${infoBanco(e.banco).nome}` : ""}
                      </div>
                    </div>
                    <strong className="mono" style={{ color: "var(--income)" }}>{hideBalance ? "R$ ••••" : formatBRL(e.amount)}</strong>
                    <button className="cdc-btn-primary" disabled={somenteLeitura} onClick={() => handleTogglePaid(e.id, "pago")} style={{ display: "flex", alignItems: "center", gap: 6, background: "var(--income)" }}>
                      <CheckCircle2 size={14} /> Já caiu
                    </button>
                    <button className="cdc-btn-ghost" onClick={() => setSelectedEntry(e)} style={{ fontSize: 12 }}>Caiu outro valor</button>
                  </div>
                ))}
              </div>
            )}
            {jaDeviaTerCaido.length === 0 && proximaEntrada && proximaEntrada.date.slice(0, 7) === selectedMonth && (
              <div style={{ fontSize: 12, color: "var(--ink-soft)", margin: "0 0 12px 2px" }}>
                Próxima entrada: <strong style={{ color: "var(--ink)" }}>{proximaEntrada.desc}</strong> em {formatDateShort(proximaEntrada.date)}
                {proximaEntrada.regraDia ? ` (${textoRegra(proximaEntrada.regraDia)})` : ""}, {hideBalance ? "R$ ••••" : formatBRL(proximaEntrada.amount)} a receber.
              </div>
            )}

            <SalarioResumo entries={visibleEntries} mes={selectedMonth} esconder={hideBalance} onOpenEntry={setSelectedEntry} />

            <WelcomeHeader
              user={user}
              entries={visibleEntries}
              cartoes={cartoes}
              currentMonth={selectedMonth}
              compact
              onOpenEntry={setSelectedEntry}
              onPagarFatura={pagarFatura}
              onOpenFatura={(cartao, mes) => {
                localStorage.setItem("cdc-banco", bancoDoCartao(cartao) || "");
                setSelectedMonth(mes);
                trocarAba("cartoes");
              }}
            />

            <div className="cdc-grid-2">
              <div className="cdc-stack">
                <BalanceChart entries={entries} />
                <PendingSummary entries={entries} debts={debts} selectedMonth={selectedMonth} />
              </div>
              <div className="cdc-stack">
                <CategoryBreakdown entries={monthEntries} />
              </div>
            </div>
            </>
            )}

            {aba === "lancar" && (
            <>
            <QuickEntry categories={categories} cartoes={cartoes} bancos={bancos} cofrinhos={cofrinhos} regras={regras} onSave={salvarRapido} onDetalhar={detalharRapido} onImportarExtrato={() => { if (!somenteLeitura) setImportAberto(true); }} autoFocus />
            {lancadoMsg && (
              <div className="cdc-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "12px 16px", marginBottom: 16, fontSize: 14, color: "var(--income)", borderColor: "rgba(31,138,99,0.3)", background: "rgba(31,138,99,0.06)" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}><CheckCircle size={16} /> {lancadoMsg}</span>
                <button type="button" onClick={() => setAba("extrato")} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--ink)", fontSize: 12, fontWeight: 600, padding: 0 }}>
                  Ver no extrato
                </button>
              </div>
            )}
            <form onSubmit={handleAdd} className="cdc-card" style={{ padding: 0, marginBottom: 24 }}>
              <fieldset disabled={somenteLeitura} style={{ border: "none", margin: 0, padding: 0, minWidth: 0 }}>
              <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <h2 className="cdc-section-title">O que você quer registrar?</h2>
                  <div className="cdc-section-sub">Preencha os dados e confirme no botão abaixo.</div>
                </div>
                <div className="cdc-seg">
                  <button type="button" onClick={() => setType("despesa")} className={type === "despesa" ? "ativo saida" : ""}>
                    <ArrowDownRight size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} /> Saída
                  </button>
                  <button type="button" onClick={() => setType("receita")} className={type === "receita" ? "ativo entrada" : ""}>
                    <ArrowUpRight size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} /> Entrada
                  </button>
                </div>
              </div>

              <div style={{ padding: "22px 24px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label className="cdc-label" htmlFor="f-desc">Descrição</label>
                  <input
                    id="f-desc"
                    type="text"
                    className="cdc-input"
                    placeholder={type === "despesa" ? "Ex: Conta de luz, mercado, aluguel" : "Ex: Salário, freela, reembolso"}
                    value={desc}
                    onChange={(ev) => {
                      const v = ev.target.value;
                      setDesc(v);
                      if (!categoriaManual) {
                        const sugerida = sugerirCategoria(v, categories, regras);
                        if (sugerida) setCategory(sugerida);
                      }
                    }}
                  />
                </div>

                <div>
                  <label className="cdc-label" htmlFor="f-valor">
                    {repeticao === "parcelada" ? "Valor de cada parcela" : repeticao === "fixa" ? "Valor por mês" : "Valor"}
                  </label>
                  <div style={{ position: "relative" }}>
                    <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", fontSize: 14, color: "var(--ink-faint)", fontWeight: 600 }}>R$</span>
                    <input id="f-valor" type="text" inputMode="decimal" className="cdc-input mono" placeholder="0,00" value={amount} onChange={(ev) => setAmount(ev.target.value)} style={{ paddingLeft: 38, fontWeight: 600 }} />
                  </div>
                </div>

                <div>
                  <label className="cdc-label" htmlFor="f-data">Data</label>
                  <input id="f-data" type="date" className="cdc-input mono" value={date} onChange={(ev) => setDate(ev.target.value)} />
                </div>

                <div>
                  <label className="cdc-label" htmlFor="f-cat">Categoria</label>
                  {!showNewCategory ? (
                    <select
                      id="f-cat"
                      className="cdc-input"
                      value={category}
                      onChange={(ev) => {
                        if (ev.target.value === "__new__") setShowNewCategory(true);
                        else {
                          setCategory(ev.target.value);
                          setCategoriaManual(true);
                          if (desc.trim()) {
                            const chave = chaveRegra(desc);
                            const sugerida = sugerirCategoria(desc, categories, regras);
                            if (chave && sugerida && sugerida !== ev.target.value) pedirRegra(desc, ev.target.value);
                          }
                        }
                      }}
                    >
                      {categories.map((c) => (<option key={c} value={c}>{c}</option>))}
                      <option value="__new__">+ Nova categoria...</option>
                    </select>
                  ) : (
                    <div style={{ display: "flex", gap: 6 }}>
                      <input type="text" autoFocus className="cdc-input" placeholder="Nome da categoria" value={newCategoryName} onChange={(ev) => setNewCategoryName(ev.target.value)} />
                      <button type="button" onClick={handleAddCategory} className="cdc-btn-primary" style={{ padding: "8px 12px" }}>OK</button>
                      <button type="button" onClick={() => { setShowNewCategory(false); setNewCategoryName(""); }} className="cdc-btn-ghost" aria-label="Cancelar nova categoria"><X size={14} /></button>
                    </div>
                  )}
                </div>

                {(cartoes.length > 0 || bancos.length > 0) && (
                  <div>
                    <label className="cdc-label" htmlFor="f-forma">{type === "despesa" ? "Forma de pagamento" : "Entrou em qual conta"}</label>
                    <select
                      id="f-forma"
                      className="cdc-input"
                      value={type === "despesa" && cardId ? cardId : contaBanco ? `banco:${contaBanco}` : ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        if (v.startsWith("banco:")) {
                          setContaBanco(v.slice(6));
                          setCardId("");
                        } else {
                          setCardId(v);
                          setContaBanco("");
                        }
                      }}
                    >
                      <option value="">Sem conta (não mexe no saldo)</option>
                      {bancos.some((b) => b.key === "dinheiro") && (
                        <option value="banco:dinheiro">Dinheiro em espécie</option>
                      )}
                      {bancos.some((b) => b.key !== "dinheiro") && (
                        <optgroup label={type === "despesa" ? "Sai da conta (débito ou Pix)" : "Conta"}>
                          {bancos.filter((b) => b.key !== "dinheiro").map((b) => (
                            <option key={b.key} value={`banco:${b.key}`}>
                              {type === "despesa" ? `Débito/Pix · conta ${b.nome}` : `Conta ${b.nome}`}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {type === "despesa" && cartoes.length > 0 && (
                        <optgroup label="Vai para a fatura (crédito)">
                          {cartoes.map((c) => (<option key={c.id} value={c.id}>Crédito · cartão {c.nome}</option>))}
                        </optgroup>
                      )}
                    </select>
                    {type === "despesa" && notaForm?.pagamento && !cardId && !contaBanco && (
                      <div style={{ fontSize: 11, marginTop: 5, color: "var(--gold)" }}>
                        A nota indica pagamento {notaForm.pagamento === "credito" ? "no crédito" : notaForm.pagamento === "debito" ? "no débito" : notaForm.pagamento === "pix" ? "no Pix" : "em dinheiro"}. Escolha de qual conta ou cartão saiu.
                      </div>
                    )}
                  </div>
                )}

                {type === "despesa" && cardId && cartoes.find((c) => c.id === cardId) && date && (() => {
                  const cartaoForm = cartoes.find((c) => c.id === cardId);
                  const automatica = faturaPrevista(date, repeticao, cartaoForm);
                  const escolhida = faturaEscolhida || automatica;
                  const empurrada = repeticao === "unica" && automatica !== date.slice(0, 7);
                  return (
                    <div>
                      <label className="cdc-label" htmlFor="f-fatura">
                        {repeticao === "parcelada" ? "Primeira parcela entra na fatura de" : repeticao === "fixa" ? "Primeiro mês entra na fatura de" : "Entra na fatura de"}
                      </label>
                      <input
                        id="f-fatura"
                        type="month"
                        className="cdc-input mono"
                        value={escolhida}
                        onChange={(ev) => setFaturaEscolhida(ev.target.value === automatica ? "" : ev.target.value)}
                      />
                      <div style={{ fontSize: 11, marginTop: 5, color: faturaEscolhida ? "var(--teal)" : empurrada ? "var(--gold)" : "var(--ink-faint)" }}>
                        {faturaEscolhida
                          ? "Fatura escolhida por você."
                          : empurrada
                            ? `Depois do fechamento (dia ${cartaoForm.diaFechamento}), por isso vai para ${monthLabel(automatica)}. Se for de ${monthLabel(date.slice(0, 7))}, troque aqui.`
                            : `${cartaoForm.nome} fecha dia ${cartaoForm.diaFechamento}.`}
                      </div>
                    </div>
                  );
                })()}

                <div style={{ gridColumn: "1 / -1" }}>
                  <label className="cdc-label">Se repete?</label>
                  <div className="cdc-seg">
                    {[
                      ["unica", "Só uma vez"],
                      ["parcelada", "Parcelada"],
                      ["fixa", "Fixa, todo mês"],
                    ].map(([key, label]) => (
                      <button key={key} type="button" onClick={() => setRepeticao(key)} className={repeticao === key ? "ativo" : ""}>
                        {label}
                      </button>
                    ))}
                  </div>

                  {repeticao === "parcelada" && (
                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--ink-soft)", flexWrap: "wrap", marginTop: 12 }}>
                      <span>Em</span>
                      <input
                        type="number"
                        min={2}
                        max={48}
                        value={numParcelas}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === "") {
                            setNumParcelas("");
                            return;
                          }
                          const n = parseInt(raw, 10);
                          if (!Number.isNaN(n)) setNumParcelas(n);
                        }}
                        onBlur={() => {
                          setNumParcelas((prev) => {
                            const n = parseInt(prev, 10);
                            return Math.max(2, Math.min(48, Number.isNaN(n) ? 2 : n));
                          });
                        }}
                        className="cdc-input mono"
                        style={{ width: 72, padding: "7px 10px" }}
                      />
                      <span>
                        vezes de <strong className="mono">{amount ? formatBRL(parseFloat(amount.replace(",", ".")) || 0) : "R$ 0,00"}</strong>
                        {" "}· total <strong className="mono">{amount ? formatBRL((parseFloat(amount.replace(",", ".")) || 0) * (numParcelas || 0)) : "R$ 0,00"}</strong>
                        {primeiraForm > 1 && (
                          <>
                            {" "}· faltam <strong className="mono">{formatBRL((parseFloat(amount.replace(",", ".")) || 0) * restantesForm)}</strong>
                          </>
                        )}
                      </span>
                    </div>
                  )}

                  {repeticao === "parcelada" && (
                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--ink-soft)", flexWrap: "wrap", marginTop: 10 }}>
                      <span>Esta é a parcela</span>
                      <input
                        type="number"
                        min={1}
                        max={numParcelas || 48}
                        value={parcelaAtual}
                        onChange={(e) => setParcelaAtual(e.target.value === "" ? "" : parseInt(e.target.value, 10) || 1)}
                        onBlur={() => setParcelaAtual((prev) => Math.max(1, Math.min(parseInt(numParcelas, 10) || 2, parseInt(prev, 10) || 1)))}
                        className="cdc-input mono"
                        style={{ width: 72, padding: "7px 10px" }}
                        aria-label="Número da parcela atual"
                      />
                      <span>de {numParcelas || 2}</span>
                      <span style={{ width: "100%", fontSize: 11, color: "var(--ink-faint)" }}>
                        {parseInt(parcelaAtual, 10) > 1
                          ? `Compra antiga: entram só as parcelas ${parcelaAtual} a ${numParcelas || 2}, a partir da data acima. As anteriores ficam fora.`
                          : "Para registrar uma compra que já está no meio, diga em qual parcela ela está hoje."}
                      </span>
                    </div>
                  )}

                  {projecao && (
                    <div style={{ marginTop: 14, border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
                      <div style={{ padding: "10px 14px", background: "var(--paper)", fontSize: 13, fontWeight: 600, display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                        <span>Como ficam os próximos meses com essa parcela</span>
                        {restantesForm > 6 && <span style={{ fontWeight: 400, color: "var(--ink-faint)" }}>mostrando 6 de {restantesForm} meses</span>}
                      </div>
                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                          <thead>
                            <tr style={{ color: "var(--ink-faint)", fontSize: 12, textAlign: "right" }}>
                              <th style={{ textAlign: "left", padding: "8px 14px", fontWeight: 600 }}>{cartaoDoForm ? "Fatura" : "Mês"}</th>
                              <th style={{ padding: "8px 10px", fontWeight: 600 }}>Já a pagar</th>
                              <th style={{ padding: "8px 10px", fontWeight: 600 }}>Com a parcela</th>
                              <th style={{ padding: "8px 14px", fontWeight: 600 }}>Sobra</th>
                            </tr>
                          </thead>
                          <tbody>
                            {projecao.map((p) => (
                              <tr key={p.mk} style={{ borderTop: "1px solid var(--line)" }}>
                                <td style={{ padding: "8px 14px", fontWeight: 600 }}>
                                  {monthLabel(p.mk)}
                                  <span style={{ fontWeight: 400, fontSize: 11, color: "var(--ink-faint)", marginLeft: 6 }}>{p.parcela}/{parcelasForm}</span>
                                </td>
                                <td className="mono" style={{ padding: "8px 10px", textAlign: "right", color: "var(--ink-soft)" }}>{formatBRL(p.pendente)}</td>
                                <td className="mono" style={{ padding: "8px 10px", textAlign: "right", fontWeight: 600 }}>{formatBRL(p.comParcela)}</td>
                                <td className="mono" style={{ padding: "8px 14px", textAlign: "right", fontWeight: 700, color: p.sobra === null ? "var(--ink-faint)" : p.sobra >= 0 ? "var(--income)" : "var(--expense)" }}>
                                  {p.sobra === null ? "sem entradas" : formatBRL(p.sobra)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {projecao.some((p) => p.sobra !== null && p.sobra < 0) && (
                        <div style={{ padding: "10px 14px", fontSize: 13, color: "var(--expense)", borderTop: "1px solid var(--line)", background: "var(--expense-soft)" }}>
                          Atenção: em algum desses meses as saídas passam das entradas lançadas.
                        </div>
                      )}
                    </div>
                  )}

                  {repeticao === "fixa" && type === "receita" && (
                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Dia do recebimento</div>
                      <RegraDiaCampos valor={regraForm} onChange={setRegraForm} />
                      {regraForm.tipo !== "util" && (
                        <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 6 }}>Entra todo mês no mesmo dia da data escolhida.</div>
                      )}
                    </div>
                  )}

                  {repeticao === "fixa" && (() => {
                    const fimValido = fimRecorrencia && date && fimRecorrencia >= date.slice(0, 7);
                    const qtd = fimValido ? mesesDaRecorrencia(date, fimRecorrencia) : null;
                    const dia = date ? Number(date.slice(8)) : null;
                    return (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13, color: "var(--ink-soft)" }}>
                          <div className="cdc-seg">
                            <button type="button" onClick={() => setFimRecorrencia("")} className={!fimRecorrencia ? "ativo" : ""}>Sem data para acabar</button>
                            <button type="button" onClick={() => setFimRecorrencia(fimRecorrencia || somarMeses((date || mesDeHoje()).slice(0, 7), 11))} className={fimRecorrencia ? "ativo" : ""}>Até um mês</button>
                          </div>
                          {fimRecorrencia && (
                            <>
                              <span>último mês</span>
                              <input type="month" className="cdc-input mono" value={fimRecorrencia} min={date ? date.slice(0, 7) : undefined} onChange={(ev) => setFimRecorrencia(ev.target.value)} style={{ width: 160, padding: "7px 10px" }} aria-label="Último mês da recorrência" />
                              {[6, 12, 24].map((n) => (
                                <button key={n} type="button" className="cdc-btn-ghost" style={{ padding: "5px 9px", fontSize: 12 }} onClick={() => setFimRecorrencia(somarMeses((date || mesDeHoje()).slice(0, 7), n - 1))}>
                                  {n} meses
                                </button>
                              ))}
                            </>
                          )}
                        </div>
                        <div style={{ fontSize: 13, color: fimRecorrencia && !fimValido ? "var(--expense)" : "var(--ink-soft)", lineHeight: 1.5, marginTop: 8 }}>
                          {fimRecorrencia && !fimValido
                            ? "O último mês precisa ser igual ou depois do mês da data."
                            : fimValido
                              ? `${type === "receita" ? "Entra" : "Vence"} ${type === "receita" && regraForm.tipo === "util" ? `no ${regraForm.n}º dia útil` : `todo dia ${dia}`}, de ${monthLabel(date.slice(0, 7))} até ${monthLabel(fimRecorrencia)}: ${qtd} ${qtd === 1 ? "lançamento" : "lançamentos"} de ${formatBRL(valorForm || 0)}, total ${formatBRL((valorForm || 0) * qtd)}.`
                              : type === "receita"
                                ? `Entra ${regraForm.tipo === "util" ? `no ${regraForm.n}º dia útil` : `todo dia ${dia || "da data"}`} a partir do mês da data e aparece nos meses seguintes como a receber. Quando o dia chegar, o app pergunta se caiu: é só tocar em Já caiu.`
                                : "Entra sozinha todo mês a partir da data escolhida, sem valor total fechado. Quando parar de pagar, abra o lançamento e encerre."}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {type === "despesa" && cartaoDoForm && (
                  <div style={{ gridColumn: "1 / -1", fontSize: 13, color: "var(--ink-soft)", background: "var(--paper)", border: "1px solid var(--line)", borderRadius: 10, padding: "10px 12px" }}>
                    <CreditCard size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                    No cartão você não paga compra por compra: ela fica a pagar até você <strong>pagar a fatura</strong>.
                  </div>
                )}

                {type === "despesa" && !cartaoDoForm && (
                  <div style={{ gridColumn: "1 / -1" }}>
                    <label className="cdc-label">Situação</label>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <div className="cdc-seg">
                        <button type="button" onClick={() => setJaPago(false)} className={!jaPago ? "ativo saida" : ""}>
                          <Circle size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} /> Ainda vou pagar
                        </button>
                        <button type="button" onClick={() => setJaPago(true)} className={jaPago ? "ativo entrada" : ""}>
                          <CheckCircle2 size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} /> Já paguei
                        </button>
                      </div>
                      {repeticao !== "unica" && (
                        <span style={{ fontSize: 12, color: "var(--ink-faint)" }}>
                          vale para {repeticao === "parcelada" ? "a primeira parcela" : "o primeiro mês"}, o resto entra a pagar
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {type === "despesa" && repeticao === "unica" && (
                  <DivisaoCompra
                    divisao={divisao}
                    setDivisao={setDivisao}
                    total={parseValorBR(amount)}
                    cartao={cartaoDoForm}
                    vencimento={cartaoDoForm ? vencimentoDaFatura(faturaEscolhida || faturaPrevista(date, "unica", cartaoDoForm), cartaoDoForm) : hojeISO()}
                    hoje={hojeISO()}
                    nomesSugeridos={nomesDevedores}
                  />
                )}

                {otherHouseholds.length > 0 && (
                  <div style={{ gridColumn: "1 / -1" }}>
                    <label className="cdc-label">Também adicionar em</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {otherHouseholds.map((h) => (
                        <label
                          key={h.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 7,
                            fontSize: 13,
                            fontWeight: 500,
                            color: "var(--ink)",
                            cursor: "pointer",
                            border: `1px solid ${alsoAddTo.has(h.id) ? "var(--teal)" : "var(--line-strong)"}`,
                            borderRadius: 999,
                            padding: "6px 12px",
                            background: alsoAddTo.has(h.id) ? "var(--teal-soft)" : "var(--surface)",
                          }}
                        >
                          <input type="checkbox" checked={alsoAddTo.has(h.id)} onChange={() => toggleAlsoAddTo(h.id)} />
                          <BookOpen size={13} />
                          {h.name}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ padding: "16px 24px", borderTop: "1px solid var(--line)", background: "var(--paper)", borderRadius: "0 0 var(--radius) var(--radius)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <span style={{ fontSize: 13, color: "var(--ink-soft)" }}>
                  {desc.trim() && amount ? (
                    <>
                      {type === "despesa" ? "Saída" : "Entrada"} de <strong className="mono" style={{ color: type === "despesa" ? "var(--expense)" : "var(--income)" }}>{formatBRL(parseFloat(amount.replace(",", ".")) || 0)}</strong>
                      {repeticao === "parcelada"
                        ? primeiraForm > 1
                          ? ` nas parcelas ${primeiraForm} a ${parcelasForm} (${restantesForm} ${restantesForm === 1 ? "parcela" : "parcelas"})`
                          : ` em ${numParcelas || 2} parcelas`
                        : repeticao === "fixa" ? (fimRecorrencia && date && fimRecorrencia >= date.slice(0, 7) ? ` todo mês até ${monthLabel(fimRecorrencia)}` : " todo mês") : ""}
                    </>
                  ) : (
                    "Descrição e valor são obrigatórios."
                  )}
                </span>
                <button type="submit" className="cdc-btn-primary">
                  <Plus size={16} /> Lançar
                </button>
              </div>
              </fieldset>
              <div style={{ padding: "0 24px" }}>
                <AvisoSomenteLeitura visivel={somenteLeitura && Boolean(avisoLeituraForm || desc.trim() || amount)} />
              </div>
            </form>
            </>
            )}

            {aba === "cartoes" && (
            <BancosSection
              householdId={householdId}
              user={user}
              debts={debts}
              entries={entries}
              selectedMonth={selectedMonth}
              onSelectEntry={setSelectedEntry}
              categories={categories}
              addCategory={addCategory}
            />
            )}

            {aba === "extrato" && (
            <div className="cdc-card" style={{ padding: "20px 22px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                <div>
                  <h2 className="cdc-section-title">Extrato{viewMode === "meu" ? " · só o seu" : ""}</h2>
                  <div className="cdc-section-sub">{somenteLeitura ? "Modo só leitura: clique num lançamento para ver os detalhes." : "Clique num lançamento para ver detalhes, editar ou marcar como pago."}</div>
                </div>
                <button className="cdc-btn-ghost" disabled={somenteLeitura} title={somenteLeitura ? "Modo só leitura: escolha um plano ou resgate um código para voltar a lançar" : undefined} onClick={() => setImportAberto(true)}>
                  <Upload size={14} /> Importar extrato
                </button>
                {!termoBusca && monthEntries.length > 0 && (() => {
                  const desp = monthEntries.filter((e) => e.type === "despesa");
                  const pend = desp.filter((e) => (e.status || "pago") === "pendente");
                  const pagos = desp.filter((e) => (e.status || "pago") !== "pendente");
                  const soma = (l) => l.reduce((s, e) => s + e.amount, 0);
                  return (
                    <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)", textAlign: "right", lineHeight: 1.6 }}>
                      <div>
                        a pagar no mês: <span style={{ fontWeight: 700, color: "var(--expense)" }}>{formatBRL(soma(pend))}</span> ({pend.length} {pend.length === 1 ? "pendente" : "pendentes"})
                      </div>
                      <div>
                        total do mês (inclui pagos): <span style={{ fontWeight: 700 }}>{formatBRL(soma(desp))}</span> ({pagos.length} {pagos.length === 1 ? "paga" : "pagas"})
                      </div>
                    </div>
                  );
                })()}
              </div>

              {!termoBusca && <SalarioResumo entries={visibleEntries} mes={selectedMonth} onOpenEntry={setSelectedEntry} />}

              <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
              <div style={{ position: "relative", flex: "1 1 240px" }}>
                <Search
                  size={15}
                  style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--ink-soft)", pointerEvents: "none" }}
                />
                <input
                  type="text"
                  value={busca}
                  onChange={(ev) => setBusca(ev.target.value)}
                  placeholder="Procurar por descrição, categoria ou pessoa"
                  style={{ width: "100%", padding: "10px 34px", border: "1px solid var(--line)", background: "#fff", color: "var(--ink)", fontFamily: "inherit", fontSize: 13, boxSizing: "border-box" }}
                />
                {busca && (
                  <button
                    onClick={() => setBusca("")}
                    aria-label="Limpar busca"
                    style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", border: "none", background: "none", cursor: "pointer", color: "var(--ink-soft)", display: "flex", padding: 4 }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
                <button
                  className="cdc-btn-ghost"
                  onClick={() => setDevoAberto(true)}
                  title="Ver quanto falta pagar até uma data"
                  style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}
                >
                  <CalendarDays size={14} /> Quanto devo até…
                </button>
              </div>


              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                <div className="cdc-seg">
                  {[
                    ["todas", "Todas", contagemStatus.todas],
                    ["pendentes", "Pendentes", contagemStatus.pendentes],
                    ["pagas", "Pagas", contagemStatus.pagas],
                  ].map(([key, label, n]) => (
                    <button
                      key={key}
                      onClick={() => setStatusFiltro(key)}
                      className={statusFiltro === key ? `ativo${key === "pendentes" ? " saida" : key === "pagas" ? " entrada" : ""}` : ""}
                      style={{ display: "flex", alignItems: "center", gap: 6 }}
                    >
                      {label}
                      <span className="mono" style={{ fontSize: 10, opacity: 0.8 }}>{n}</span>
                    </button>
                  ))}
                </div>

                <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                  {statusFiltro === "pendentes" ? (
                    <>falta pagar: <strong style={{ color: "var(--expense)" }}>{formatBRL(totalPendenteLista)}</strong></>
                  ) : (
                    <>resultado: <strong style={{ color: totalListaFinal >= 0 ? "var(--income)" : "var(--expense)" }}>{formatBRL(totalListaFinal)}</strong></>
                  )}
                </div>
              </div>

              {termoBusca && (
                <div style={{ marginBottom: 10, fontSize: 12, color: "var(--ink-soft)" }}>
                  {listaExtrato.length === 0
                    ? "Nada encontrado"
                    : `${listaExtrato.length} ${listaExtrato.length === 1 ? "lançamento encontrado" : "lançamentos encontrados"} em todos os meses`}
                </div>
              )}

              {loading ? (
                <div style={{ padding: "36px 16px", textAlign: "center", color: "var(--ink-soft)", fontSize: 14 }}>
                  Carregando...
                </div>
              ) : listaFinal.length === 0 ? (
                <div style={{ padding: "36px 16px", textAlign: "center", color: "var(--ink-soft)", border: "1px dashed var(--line)", fontSize: 14 }}>
                  {termoBusca
                    ? `Nenhum lançamento com "${busca.trim()}".`
                    : statusFiltro === "pendentes"
                    ? `Nada pendente em ${monthLabel(selectedMonth)}. Tudo em dia!`
                    : statusFiltro === "pagas"
                    ? `Nenhuma conta paga em ${monthLabel(selectedMonth)}.`
                    : `Nenhum lançamento em ${monthLabel(selectedMonth)}.`}
                </div>
              ) : (
                <div className="cdc-card">
                  {itensExtrato.map((item) => {
                    if (item.tipo === "fatura") {
                      const aberta = faturasAbertas.has(item.id);
                      const paga = item.aPagar === 0;
                      return (
                        <div key={item.id} style={{ borderBottom: "1px dotted var(--line)" }}>
                          <div
                            className="cdc-row"
                            onClick={() =>
                              setFaturasAbertas((prev) => {
                                const n = new Set(prev);
                                if (n.has(item.id)) n.delete(item.id);
                                else n.add(item.id);
                                return n;
                              })
                            }
                            style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", fontSize: 13, flexWrap: "wrap" }}
                          >
                            <BancoLogo banco={bancoDoCartao(item.cartao)} nome={item.cartao.nome} size={34} />
                            <div style={{ flex: "1 1 160px", minWidth: 0 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", overflow: "hidden" }}>
                                {!paga && <span className="cdc-status-dot" style={{ background: "var(--expense)", flex: "0 0 auto" }} title="Fatura a pagar" />}
                                <span style={{ overflow: "hidden", textOverflow: "ellipsis", fontWeight: 600 }}>Fatura {item.cartao.nome}</span>
                                <span className="cdc-badge" style={{ flex: "0 0 auto" }}>{item.compras.length} {item.compras.length === 1 ? "compra" : "compras"}</span>
                              </div>
                              <div style={{ fontSize: 11, color: paga ? "var(--income)" : "var(--ink-soft)", marginTop: 1 }}>
                                {paga ? `Fatura de ${monthLabel(item.mes)} paga` : `Fatura de ${monthLabel(item.mes)} · vence ${formatDateShort(item.vence)}`}
                              </div>
                            </div>
                            <div className="mono" style={{ flex: "0 0 auto", textAlign: "right", fontWeight: 700, whiteSpace: "nowrap", color: paga ? "var(--income)" : "var(--expense)" }}>
                              − {formatBRL(item.total)}
                            </div>
                            {!paga && (
                              <button
                                type="button"
                                className="cdc-btn"
                                disabled={somenteLeitura}
                                title={somenteLeitura ? "Modo só leitura: escolha um plano ou resgate um código para voltar a pagar faturas" : undefined}
                                onClick={(ev) => { ev.stopPropagation(); if (!somenteLeitura) pagarFatura(item.cartao, item.mes); }}
                                style={{ flex: "0 0 auto", display: "inline-flex", alignItems: "center", gap: 5, border: "none", background: "var(--income)", color: "#fff", padding: "7px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", borderRadius: 8 }}
                              >
                                <CheckCircle2 size={13} /> Pagar fatura
                              </button>
                            )}
                            {aberta ? <ChevronUp size={16} color="var(--ink-soft)" /> : <ChevronDown size={16} color="var(--ink-soft)" />}
                          </div>
                          {aberta && (
                            <div style={{ padding: "0 14px 10px 60px" }}>
                              {item.compras.map((e) => (
                                <div
                                  key={e.id}
                                  className="cdc-row"
                                  onClick={() => setSelectedEntry(e)}
                                  style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 6px", fontSize: 12 }}
                                >
                                  <CategoryIcon category={e.category} size={24} iconSize={12} />
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                      {e.desc}
                                      {e.installmentGroupId && <span className="cdc-badge" style={{ marginLeft: 6 }}>{e.installmentIndex}/{e.installmentTotal}</span>}
                                    </div>
                                    <div style={{ fontSize: 10, color: "var(--ink-soft)" }}>{formatDateShort(e.date)} · {e.category}</div>
                                  </div>
                                  <div className="mono" style={{ fontWeight: 600, whiteSpace: "nowrap", color: (e.status || "pago") === "pendente" ? "var(--expense)" : "var(--ink-soft)" }}>
                                    {formatBRL(e.amount)}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    }
                    const e = item.e;
                    const pending = e.type === "despesa" && (e.status || "pago") === "pendente";
                    return (
                      <div
                        key={e.id}
                        className="cdc-row"
                        onClick={() => setSelectedEntry(e)}
                        style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderBottom: "1px dotted var(--line)", fontSize: 13 }}
                      >
                        <CategoryIcon category={e.category} size={34} iconSize={17} />

                        <div style={{ flex: "1 1 auto", minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", overflow: "hidden" }}>
                            {pending && <span className="cdc-status-dot" style={{ background: "var(--expense)", flex: "0 0 auto" }} title="Pendente" />}
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", fontWeight: 500 }}>{e.desc}</span>
                            {e.type === "receita" && (e.status || "pago") === "pendente" && (
                              <span className="cdc-badge" style={{ flex: "0 0 auto", color: "var(--income)" }} title="Entrada prevista, ainda não caiu">a receber</span>
                            )}
                            {e.installmentGroupId && (
                              <span className="cdc-badge" style={{ flex: "0 0 auto" }}>{e.installmentIndex}/{e.installmentTotal}</span>
                            )}
                            {e.recorrente && (
                              <span className="cdc-badge" style={{ flex: "0 0 auto" }} title={`${e.type === "receita" ? "Entrada" : "Despesa"} fixa, repete todo mês${e.recorrenteAte ? ` até ${monthLabel(e.recorrenteAte)}` : ""}`}>
                                <Repeat size={9} /> fixa
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {formatDateShort(e.date)} · {e.category}
                            {e.cardId && cartoes.find((c) => c.id === e.cardId)
                              ? ` · ${cartoes.find((c) => c.id === e.cardId).nome}${mesDoLancamento(e) !== e.date.slice(0, 7) ? ` · fatura de ${monthLabel(mesDoLancamento(e))}` : ""}`
                              : bancoDoLancamento(e, debts)
                                ? ` · ${infoBanco(bancoDoLancamento(e, debts)).nome}`
                                : ""}
                            {members.length > 1 && e.authorName ? ` · ${e.authorName}` : ""}
                          </div>
                        </div>

                        <div
                          className="mono"
                          style={{
                            flex: "0 0 auto",
                            textAlign: "right",
                            fontWeight: 700,
                            fontVariantNumeric: "tabular-nums",
                            whiteSpace: "nowrap",
                            color: e.type === "receita" ? "var(--income)" : "var(--expense)",
                          }}
                        >
                          {e.type === "receita" ? "+" : "−"} {formatBRL(e.amount)}
                        </div>

                        {!somenteLeitura && (
                        <button
                          onClick={(ev) => { ev.stopPropagation(); handleDelete(e.id); }}
                          className="cdc-del"
                          aria-label="Excluir lançamento"
                          style={{ flex: "0 0 auto", border: "none", background: "none", cursor: "pointer", color: "var(--ink-soft)", display: "flex", justifyContent: "center", width: 20 }}
                        >
                          <Trash2 size={14} />
                        </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            )}
          </>
        )}
        </>
        )}

        </main>

        <nav className="cdc-bottomnav">
          {navItems.map(({ key, short, Icon, badge, badgeTitle }) => (
            <button
              key={key}
              className={aba === key && !consultando ? "ativo" : ""}
              onClick={() => {
                setSharedOpenId(null);
                trocarAba(key);
              }}
            >
              <Icon size={20} />
              {short}
              {badge ? <span className="cdc-dot" title={badgeTitle} aria-label={badgeTitle}>{badge}</span> : null}
            </button>
          ))}
        </nav>
      </div>

      {faturaPagar && (
        <PagarDialog
          titulo={`Pagar a fatura ${faturaPagar.cartao.nome}`}
          descricao={`Fatura de ${monthLabel(faturaPagar.mes)}: ${faturaPagar.abertas.length} ${faturaPagar.abertas.length === 1 ? "compra" : "compras"}, todas ficam pagas.`}
          total={faturaPagar.total}
          contas={bancos}
          sugestao={bancos.some((b) => b.key === bancoDoCartao(faturaPagar.cartao)) ? bancoDoCartao(faturaPagar.cartao) : ""}
          onConfirm={confirmarFatura}
          onClose={() => setFaturaPagar(null)}
        />
      )}

      {saldoAberto && (
        <SaldoContasDialog
          householdId={householdId}
          user={user}
          debts={debts}
          entries={entries}
          onClose={() => setSaldoAberto(false)}
        />
      )}

      {devoAberto && (
        <DevoAteData
          entries={visibleEntries}
          cartoes={cartoes}
          mesSelecionado={selectedMonth}
          onClose={() => setDevoAberto(false)}
        />
      )}

      {importAberto && (
        <ImportDialog
          categories={categories}
          cartoes={cartoes}
          regras={regras}
          entries={entries}
          onImport={handleImport}
          saveRule={saveRule}
          onClose={() => setImportAberto(false)}
        />
      )}

      {selectedEntry && (
        <TransactionModal
          entry={selectedEntry}
          allEntries={entries}
          debts={debts}
          categories={categories}
          cartoes={cartoes}
          onClose={() => setSelectedEntry(null)}
          onTogglePaid={handleTogglePaid}
          onDelete={(id, escopo) => handleDelete(id, escopo, true)}
          onUpdate={handleUpdate}
          onEndRecurring={handleEndRecurring}
          onExtendRecurring={handleExtendRecurring}
          onSalvarSalario={handleSalvarSalario}
          contas={bancos}
          onMudarRegra={handleMudarRegra}
          onConvertToFixed={handleConvertToFixed}
          onSalvarDivisao={salvarDivisaoDetalhe}
          nomesSugeridos={nomesDevedores}
        />
      )}
      {elementoConfirmacao}
    </div>
    </ProvedorSomenteLeitura>
  );
}

export default function App() {
  const path = typeof window !== "undefined" ? window.location.pathname : "";
  const shareMatch = path.match(/^\/share\/([^/]+)\/?$/);
  if (shareMatch) {
    return <ShareView id={shareMatch[1]} />;
  }

  return <AuthenticatedApp />;
}

// Mensagem de sucesso do código guardada fora da tela de vencido:
// resgatar sem caderno troca para o caderno e desmonta o formulário,
// e a confirmação continua visível até a pessoa fechar.
function AvisoCodigoResgatado({ mensagem, onFechar }) {
  if (!mensagem) return null;
  return (
    <div style={{ ...theme, background: "var(--paper)", padding: "16px clamp(16px, 4vw, 32px) 0", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif" }}>
      <div role="status" style={{ maxWidth: 1120, margin: "0 auto", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", border: "1px solid var(--income)", background: "rgba(31,138,99,0.08)", color: "var(--ink)", borderRadius: 14, padding: "13px 16px", fontSize: 14, lineHeight: 1.55 }}>
        <span style={{ flex: "1 1 240px", fontWeight: 600 }}>{mensagem}</span>
        <button type="button" className="cdc-btn-ghost" onClick={onFechar} style={{ padding: "8px 12px", fontWeight: 700 }}>
          Fechar
        </button>
      </div>
    </div>
  );
}

function AuthenticatedApp() {
  const [user, setUser] = useState(undefined);
  const [avisoCodigo, setAvisoCodigo] = useState(null);
  const assinatura = useAssinatura(user || null);
  const pin = usePin(user || null, assinatura.admin);
  const rotaAdmin = typeof window !== "undefined" && /^\/admin\/?$/.test(window.location.pathname);
  // Vencido também carrega o caderno, em modo só leitura. Bloqueado
  // e sem cadastro continuam fora, sem ver dados.
  const podeCarregarCaderno = Boolean(user && assinatura.podeVer && !rotaAdmin && !pin.loading && !pin.bloqueadoPorErro && !pin.precisaCadastrar && !pin.precisaDesbloquear);
  const {
    householdId,
    households,
    sharedHouseholds,
    members,
    categories,
    loading: hLoading,
    carregado: hCarregado,
    error: hError,
    recarregar: recarregarCadernos,
    switchHousehold,
    createHousehold,
    renameHousehold,
    joinHousehold,
    criarConvite,
    cancelarConvite,
    deleteHousehold,
    leaveHousehold,
    removeMember,
    addCategory,
    regras,
    saveRule,
  } = useHousehold(podeCarregarCaderno ? user : null, { somenteLeitura: assinatura.somenteLeitura });

  useEffect(() => {
    const unsubscribe = watchAuthState((u) => setUser(u));
    return () => unsubscribe();
  }, []);

  if (user === undefined) {
    return <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)" }} />;
  }

  if (!user) {
    return <LandingPage />;
  }

  // Enquanto a leitura do PIN não termina, mostra carregando: nunca
  // cadastro nem desbloqueio antes de saber se já existe PIN.
  if (assinatura.loading || pin.loading) {
    return (
      <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", color: "var(--ink-soft)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif", fontSize: 15 }}>
        Carregando...
      </div>
    );
  }

  // PIN: obrigatório para o administrador, opcional para os demais.
  // Se a pessoa cadastrou, pede antes de abrir o caderno ou o painel.
  // Erro de leitura bloqueia aqui, com mensagem e nova tentativa.
  if (pin.bloqueadoPorErro || pin.precisaCadastrar || pin.precisaDesbloquear) {
    return (
      <PinGate
        user={user}
        admin={assinatura.admin}
        registro={pin.registro}
        modoInicial={pin.precisaCadastrar ? "cadastrar" : "desbloquear"}
        erroLeitura={pin.erroLeitura}
        onTentarDeNovo={pin.recarregar}
        onPronto={() => { pin.marcarDesbloqueado(); pin.recarregar(); }}
      />
    );
  }

  if (rotaAdmin) {
    if (!assinatura.admin) {
      return <AssinaturaVencida user={user} assinante={assinatura.assinante} status="restrito" />;
    }
    return <AdminAssinantes />;
  }

  if (!assinatura.podeVer) {
    return <AssinaturaVencida user={user} assinante={assinatura.assinante} status={assinatura.status} error={assinatura.error} />;
  }

  // A decisão central impede os dois defeitos da abertura: tela de
  // acesso terminado piscando antes de carregar e pagante em dia
  // mandado pagar quando o caderno falha ao carregar. Erro vira tela
  // de erro com recarregar em qualquer status. Vencido sem caderno
  // só aparece com status vencido confirmado, carga terminada e sem
  // erro. Sem caderno em outro status também é erro, nunca cobrança.
  const telaCadernos = decidirTelaCadernos({
    householdId,
    carregado: hCarregado,
    loading: hLoading,
    error: hError,
    status: assinatura.status,
  });
  if (telaCadernos === "carregando") {
    return (
      <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", color: "var(--ink-soft)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif", fontSize: 15 }}>
        Carregando seus cadernos...
      </div>
    );
  }
  if (telaCadernos === "erro-carregamento" || telaCadernos === "sem-caderno") {
    return (
      <>
        <AvisoCodigoResgatado mensagem={avisoCodigo} onFechar={() => setAvisoCodigo(null)} />
        <AssinaturaVencida
          user={user}
          assinante={assinatura.assinante}
          status={assinatura.status}
          error={hError}
          semCaderno
          erroCarregamento
          onRecarregar={recarregarCadernos}
        />
      </>
    );
  }
  if (telaCadernos === "vencido-sem-caderno") {
    return (
      <>
        <AvisoCodigoResgatado mensagem={avisoCodigo} onFechar={() => setAvisoCodigo(null)} />
        <AssinaturaVencida
          user={user}
          assinante={assinatura.assinante}
          status={assinatura.status}
          error={hError}
          semCaderno
          onCodigoResgatado={setAvisoCodigo}
        />
      </>
    );
  }

  return (
    <>
    <AvisoCodigoResgatado mensagem={avisoCodigo} onFechar={() => setAvisoCodigo(null)} />
    <ProvedorAvisosGravacao>
    <Ledger
      user={user}
      householdId={householdId}
      households={households}
      sharedHouseholds={sharedHouseholds}
      switchHousehold={switchHousehold}
      createHousehold={createHousehold}
      renameHousehold={renameHousehold}
      members={members}
      joinHousehold={joinHousehold}
      criarConvite={criarConvite}
      cancelarConvite={cancelarConvite}
      deleteHousehold={deleteHousehold}
      leaveHousehold={leaveHousehold}
      removeMember={removeMember}
      categories={categories}
      addCategory={addCategory}
      regras={regras}
      saveRule={saveRule}
      assinatura={assinatura}
      temPin={pin.temPin}
      onPinMudou={pin.recarregar}
      householdError={hError}
      onRecarregarCadernos={recarregarCadernos}
    />
    </ProvedorAvisosGravacao>
    {!assinatura.admin && !assinatura.somenteLeitura && (
      <PinBanner user={user} temPin={pin.temPin} onMudou={pin.recarregar} />
    )}
    </>
  );
}
