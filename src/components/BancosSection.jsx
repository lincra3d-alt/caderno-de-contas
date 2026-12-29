import React, { useState, useMemo } from "react";
import { Plus, ArrowLeft, Landmark, PiggyBank, CreditCard, Trash2, ChevronDown, ChevronUp, Pencil, Wallet } from "lucide-react";
import { db } from "../firebase";
import { collection, addDoc, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { formatBRL, formatDateShort, monthLabel, addMonths } from "../lib/theme";
import { bancosEmUso, bancoDoCartao, bancoDoLancamento, norm } from "../lib/bancos";
import CategoryIcon from "../lib/categoryIcons";
import CardsSection, { faturaDoLancamento } from "./CardsSection";
import BancoLogo, { BancoPicker } from "./BancoLogo";
import { parseValorBR } from "../lib/quickParse";
import { useConfirmacao } from "./ConfirmDialog";
import { AvisoSomenteLeitura, barrarEnvioSomenteLeitura, useSomenteLeitura } from "./SomenteLeitura";
import { useAvisosGravacao } from "./AvisosGravacao";

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const pend = (e) => (e.status || "pago") === "pendente";

// Visão das contas no estilo Open Finance: todos os bancos juntos, e cada
// banco com os próprios cartões, empréstimos, cofrinhos e movimentos.
export default function BancosSection({ householdId, user, debts, entries, selectedMonth, onSelectEntry, categories, addCategory }) {
  const somenteLeitura = useSomenteLeitura();
  const { executarGravacao } = useAvisosGravacao();
  const [aberto, setAberto] = useState(() => localStorage.getItem("cdc-banco") || null);
  const [novoBanco, setNovoBanco] = useState(false);
  const [bancoTexto, setBancoTexto] = useState("");

  const bancos = useMemo(() => bancosEmUso(debts, entries), [debts, entries]);

  function abrir(key) {
    setAberto(key);
    if (key) localStorage.setItem("cdc-banco", key);
    else localStorage.removeItem("cdc-banco");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function adicionarBanco(b) {
    if (somenteLeitura) return;
    if (!bancos.some((x) => x.key === b.key)) {
      const ok = await executarGravacao(() => addDoc(collection(db, "households", householdId, "dividas"), {
        tipo: "banco",
        banco: b.key,
        nome: b.nome,
        createdAt: Date.now(),
        addedBy: user.uid,
        authorName: user.displayName,
      }), "Não foi possível adicionar o banco. Ele não foi salvo.");
      if (!ok) return;
    }
    setNovoBanco(false);
    setBancoTexto("");
    abrir(b.key);
  }

  // Números de cada banco no mês escolhido.
  function resumo(key) {
    const cards = debts.filter((d) => d.tipo === "cartao" && bancoDoCartao(d) === key);
    const cardIds = new Set(cards.map((c) => c.id));
    const emprestimos = debts.filter((d) => d.tipo === "emprestimo" && d.banco === key);
    const empIds = new Set(emprestimos.map((d) => d.id));
    const cofrinhos = debts.filter((d) => d.tipo === "cofrinho" && d.banco === key);
    const fatura = entries.filter((e) => cardIds.has(e.cardId) && faturaDoLancamento(e) === selectedMonth).reduce((s, e) => s + e.amount, 0);
    const emprestimoRestante = entries.filter((e) => empIds.has(e.emprestimoId) && pend(e)).reduce((s, e) => s + e.amount, 0);
    const guardado = cofrinhos.reduce((s, c) => s + saldoCofrinho(c), 0);
    // Compra no cartão aparece no mês da fatura em que ela cai, para a lista
    // bater com o valor da fatura. O resto segue a data do lançamento.
    const movimentos = entries.filter(
      (e) => bancoDoLancamento(e, debts) === key && (e.cardId ? faturaDoLancamento(e) : e.date.slice(0, 7)) === selectedMonth
    );
    const gastosConta = movimentos.filter((e) => e.type === "despesa" && e.banco && !e.cofrinhoId && !e.emprestimoId).reduce((s, e) => s + e.amount, 0);
    const entradasConta = movimentos.filter((e) => e.type === "receita" && !e.cofrinhoId).reduce((s, e) => s + e.amount, 0);
    return { cards, emprestimos, cofrinhos, fatura, emprestimoRestante, guardado, movimentos, gastosConta, entradasConta };
  }

  function saldoCofrinho(c) {
    return entries
      .filter((e) => e.cofrinhoId === c.id)
      .reduce((s, e) => s + (e.type === "receita" ? -e.amount : e.amount), Number(c.saldoInicial) || 0);
  }

  const bancoAtual = aberto ? bancos.find((b) => b.key === aberto) : null;

  if (bancoAtual) {
    return (
      <BancoDetalhe
        banco={bancoAtual}
        r={resumo(bancoAtual.key)}
        saldoCofrinho={saldoCofrinho}
        voltar={() => abrir(null)}
        {...{ householdId, user, debts, entries, selectedMonth, onSelectEntry, categories, addCategory }}
      />
    );
  }

  const totais = bancos.reduce(
    (t, b) => {
      const r = resumo(b.key);
      t.fatura += r.fatura;
      t.emprestimo += r.emprestimoRestante;
      t.guardado += r.guardado;
      t.gastos += r.gastosConta;
      return t;
    },
    { fatura: 0, emprestimo: 0, guardado: 0, gastos: 0 }
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
        <div>
          <h2 className="cdc-section-title">Minhas contas</h2>
          <div className="cdc-section-sub">Todos os seus bancos num lugar só. Clique num banco para ver só ele.</div>
        </div>
        <button className="cdc-btn-primary" disabled={somenteLeitura} title={somenteLeitura ? "Modo só leitura" : undefined} onClick={() => setNovoBanco((v) => !v)} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Plus size={15} /> Adicionar banco
        </button>
      </div>

      {novoBanco && (
        <div className="cdc-card" style={{ padding: 14, marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: "var(--ink-soft)", marginBottom: 8 }}>Comece a escrever o nome do banco e escolha na lista.</div>
          <div style={{ display: "flex", gap: 8 }}>
            <BancoPicker value={bancoTexto} onChange={setBancoTexto} onPick={adicionarBanco} autoFocus />
          </div>
        </div>
      )}

      {bancos.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 16 }}>
          <Kpi Icon={CreditCard} label={`Faturas de ${monthLabel(selectedMonth)}`} valor={totais.fatura} cor="var(--expense)" />
          <Kpi Icon={Wallet} label="Débito e Pix no mês" valor={totais.gastos} />
          <Kpi Icon={Landmark} label="Empréstimos a pagar" valor={totais.emprestimo} cor="var(--expense)" />
          <Kpi Icon={PiggyBank} label="Guardado nos cofrinhos" valor={totais.guardado} cor="var(--income)" />
        </div>
      )}

      {bancos.length === 0 ? (
        <div style={{ padding: "24px 16px", textAlign: "center", color: "var(--ink-soft)", border: "1px dashed var(--line)", borderRadius: 12, fontSize: 13, marginBottom: 24 }}>
          Nenhum banco ainda. Adicione o primeiro, como Nubank ou Itaú, e depois coloque nele os cartões, empréstimos e cofrinhos.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12, marginBottom: 28 }}>
          {bancos.map((b) => {
            const r = resumo(b.key);
            return (
              <button
                key={b.key}
                onClick={() => abrir(b.key)}
                className="cdc-card"
                style={{ textAlign: "left", padding: 0, cursor: "pointer", overflow: "hidden", fontFamily: "inherit", color: "var(--ink)" }}
              >
                <div style={{ background: b.cor, color: b.texto, padding: "14px 16px", display: "flex", alignItems: "center", gap: 10 }}>
                  <BancoLogo banco={b} size={34} />
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{b.nome}</div>
                </div>
                <div style={{ padding: "12px 16px", display: "grid", gap: 5, fontSize: 12 }}>
                  <Linha label={`Fatura ${monthLabel(selectedMonth)}`} valor={r.fatura} mostrar={r.cards.length > 0} />
                  <Linha label="Débito e Pix no mês" valor={r.gastosConta} mostrar={r.gastosConta > 0} />
                  <Linha label="Empréstimo a pagar" valor={r.emprestimoRestante} mostrar={r.emprestimos.length > 0} />
                  <Linha label="Cofrinhos" valor={r.guardado} mostrar={r.cofrinhos.length > 0} cor="var(--income)" />
                  <div style={{ fontSize: 11, color: "var(--ink-faint)", marginTop: 2 }}>
                    {[
                      r.cards.length && `${r.cards.length} ${r.cards.length === 1 ? "cartão" : "cartões"}`,
                      r.emprestimos.length && `${r.emprestimos.length} ${r.emprestimos.length === 1 ? "empréstimo" : "empréstimos"}`,
                      r.cofrinhos.length && `${r.cofrinhos.length} ${r.cofrinhos.length === 1 ? "cofrinho" : "cofrinhos"}`,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Toque para adicionar cartão, empréstimo ou cofrinho"}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <CardsSection
        householdId={householdId}
        user={user}
        cards={debts}
        entries={entries}
        selectedMonth={selectedMonth}
        onSelectEntry={onSelectEntry}
        titulo="Todos os cartões"
      />
    </div>
  );
}

function Kpi({ Icon, label, valor, cor }) {
  return (
    <div className="cdc-card" style={{ padding: "12px 14px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 }}>
        <Icon size={13} /> {label}
      </div>
      <div className="mono" style={{ fontSize: 17, fontWeight: 700, color: valor > 0 ? cor || "var(--ink)" : "var(--ink-faint)" }}>{formatBRL(valor)}</div>
    </div>
  );
}

function Linha({ label, valor, mostrar = true, cor }) {
  if (!mostrar) return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
      <span style={{ color: "var(--ink-soft)" }}>{label}</span>
      <strong className="mono" style={{ color: cor || "var(--ink)" }}>{formatBRL(valor)}</strong>
    </div>
  );
}

function Secao({ Icon, titulo, sub, acao, children }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 10 }}>
        <div>
          <h2 className="cdc-section-title" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Icon size={16} /> {titulo}
          </h2>
          {sub && <div className="cdc-section-sub">{sub}</div>}
        </div>
        {acao}
      </div>
      {children}
    </div>
  );
}

const btnLink = { display: "flex", alignItems: "center", gap: 4, border: "none", background: "none", color: "var(--ink)", cursor: "pointer", fontSize: 12, fontWeight: 600 };
const formBox = { border: "1px dashed var(--line)", borderRadius: 12, padding: 14, marginBottom: 12, background: "rgba(255,255,255,0.6)" };

function BancoDetalhe({ banco, r, saldoCofrinho, voltar, householdId, user, debts, entries, selectedMonth, onSelectEntry, categories, addCategory }) {
  const somenteLeitura = useSomenteLeitura();
  const { executarGravacao } = useAvisosGravacao();
  const [confirmar, elementoConfirmacao] = useConfirmacao();
  const [formEmp, setFormEmp] = useState(null);
  const [formCof, setFormCof] = useState(null);
  const [empAberto, setEmpAberto] = useState(null);
  const [saldoEdit, setSaldoEdit] = useState(null); // { id, valor }
  const [movCof, setMovCof] = useState(null); // { id, tipo: "guardar" | "resgatar", valor }
  const [busy, setBusy] = useState(false);
  const [avisoLeitura, setAvisoLeitura] = useState(false);

  const col = (nome) => collection(db, "households", householdId, nome);
  const autor = { addedBy: user.uid, authorName: user.displayName, authorPhoto: user.photoURL };

  async function categoriaQue(regex, padrao) {
    const achou = categories.find((c) => regex.test(norm(c)));
    if (achou) return achou;
    const resultado = await addCategory(padrao);
    if (!resultado?.ok) throw new Error(resultado?.message || "Não foi possível salvar a categoria.");
    return padrao;
  }

  async function criarEmprestimo(e) {
    if (barrarEnvioSomenteLeitura(e, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    const valor = parseValorBR(formEmp.valor);
    const n = Math.max(1, Math.min(120, parseInt(formEmp.parcelas, 10) || 0));
    const pagas = Math.max(0, Math.min(n, parseInt(formEmp.pagas, 10) || 0));
    if (!valor || !n || !formEmp.data) return;
    setBusy(true);
    const ok = await executarGravacao(async () => {
    const nome = formEmp.nome.trim() || `Empréstimo ${banco.nome}`;
    const categoria = await categoriaQue(/emprest|financ|divida/, "Empréstimo");
    const ref = await addDoc(col("dividas"), {
      tipo: "emprestimo",
      banco: banco.key,
      nome,
      valorParcela: valor,
      numParcelas: n,
      primeiraData: formEmp.data,
      ...(parseValorBR(formEmp.saldo) > 0 ? { saldoDevedor: parseValorBR(formEmp.saldo) } : {}),
      createdAt: Date.now(),
      ...autor,
    });
    await Promise.all(
      Array.from({ length: n }, (_, i) =>
        addDoc(col("lancamentos"), {
          type: "despesa",
          category: categoria,
          status: i < pagas ? "pago" : "pendente",
          desc: `${nome} (${i + 1}/${n})`,
          amount: valor,
          date: addMonths(formEmp.data, i),
          installmentGroupId: ref.id,
          installmentIndex: i + 1,
          installmentTotal: n,
          emprestimoId: ref.id,
          banco: banco.key,
          ...autor,
        })
      )
    );
    }, "Não foi possível concluir o cadastro do empréstimo. Confira as contas antes de tentar de novo, para não duplicar.");
    setBusy(false);
    if (ok) setFormEmp(null);
  }

  async function salvarSaldo(e, emp) {
    if (barrarEnvioSomenteLeitura(e, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    const valor = parseValorBR(saldoEdit.valor);
    setBusy(true);
    const ok = await executarGravacao(
      () => updateDoc(doc(db, "households", householdId, "dividas", emp.id), { saldoDevedor: valor > 0 ? valor : 0 }),
      "Não foi possível salvar o saldo devedor. O valor anterior continua valendo."
    );
    setBusy(false);
    if (ok) setSaldoEdit(null);
  }

  async function excluirEmprestimo(emp) {
    if (somenteLeitura) return;
    const abertas = entries.filter((e) => e.emprestimoId === emp.id && pend(e));
    const ok = await confirmar({ titulo: "Excluir empréstimo", mensagem: `Você está excluindo "${emp.nome}". As ${abertas.length} parcelas a pagar saem do caderno. As que já foram pagas ficam no histórico. Não dá para desfazer.`, textoConfirmar: "Excluir", perigo: true });
    if (!ok) return;
    await executarGravacao(async () => {
      await Promise.all(abertas.map((e) => deleteDoc(doc(db, "households", householdId, "lancamentos", e.id))));
      await deleteDoc(doc(db, "households", householdId, "dividas", emp.id));
    }, "Não foi possível concluir a exclusão do empréstimo. Confira o caderno antes de tentar de novo.");
  }

  async function criarCofrinho(e) {
    if (barrarEnvioSomenteLeitura(e, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    setBusy(true);
    const ok = await executarGravacao(() => addDoc(col("dividas"), {
      tipo: "cofrinho",
      banco: banco.key,
      nome: formCof.nome.trim() || "Cofrinho",
      meta: parseValorBR(formCof.meta) || 0,
      saldoInicial: parseValorBR(formCof.saldo) || 0,
      createdAt: Date.now(),
      ...autor,
    }), "Não foi possível criar o cofrinho. Ele não foi salvo.");
    setBusy(false);
    if (ok) setFormCof(null);
  }

  async function moverCofrinho(e, cof) {
    if (barrarEnvioSomenteLeitura(e, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    const valor = parseValorBR(movCof.valor);
    if (!valor) return;
    setBusy(true);
    const ok = await executarGravacao(async () => {
    const categoria = await categoriaQue(/reserva|invest|poupan|guardad/, "Reserva");
    const guardar = movCof.tipo === "guardar";
    await addDoc(col("lancamentos"), {
      type: guardar ? "despesa" : "receita",
      category: categoria,
      status: "pago",
      pagoEm: hojeISO(),
      pagoEmTs: Date.now(),
      desc: guardar ? `Guardado no cofrinho ${cof.nome}` : `Resgate do cofrinho ${cof.nome}`,
      amount: valor,
      date: hojeISO(),
      cofrinhoId: cof.id,
      banco: banco.key,
      ...autor,
    });
    }, "Não foi possível concluir o movimento do cofrinho. Confira o extrato antes de tentar de novo, para não duplicar.");
    setBusy(false);
    if (ok) setMovCof(null);
  }

  async function excluirCofrinho(cof) {
    if (somenteLeitura) return;
    const ok = await confirmar({ titulo: "Excluir cofrinho", mensagem: `Você está excluindo o cofrinho "${cof.nome}". O que você guardou e resgatou continua no extrato. Não dá para desfazer.`, textoConfirmar: "Excluir", perigo: true });
    if (!ok) return;
    await executarGravacao(
      () => deleteDoc(doc(db, "households", householdId, "dividas", cof.id)),
      "Não foi possível excluir o cofrinho. Ele continua no caderno."
    );
  }

  async function removerBanco() {
    if (somenteLeitura) return;
    if (r.cards.length || r.emprestimos.length || r.cofrinhos.length) {
      window.alert("Este banco ainda tem cartões, empréstimos ou cofrinhos. Exclua esses itens primeiro.");
      return;
    }
    const docs = debts.filter((d) => d.tipo === "banco" && d.banco === banco.key);
    const ok = await confirmar({ titulo: "Remover conta", mensagem: `Você está removendo ${banco.nome} das suas contas. Os lançamentos continuam no extrato.`, textoConfirmar: "Remover", perigo: true });
    if (!ok) return;
    const gravou = await executarGravacao(
      () => Promise.all(docs.map((d) => deleteDoc(doc(db, "households", householdId, "dividas", d.id)))),
      "Não foi possível remover a conta. Confira a lista de contas antes de tentar de novo."
    );
    if (gravou) voltar();
  }

  const movimentos = r.movimentos.slice().sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <button onClick={voltar} style={{ ...btnLink, color: "var(--ink-soft)", padding: 0, marginBottom: 12 }}>
        <ArrowLeft size={14} /> Todas as contas
      </button>

      <div style={{ background: banco.cor, color: banco.texto, borderRadius: 16, padding: "20px 22px", marginBottom: 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <span style={{ borderRadius: 12, boxShadow: "0 0 0 2px rgba(255,255,255,0.35)" }}>
            <BancoLogo banco={banco} size={46} />
          </span>
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>{banco.nome}</div>
            <div style={{ fontSize: 12, opacity: 0.8 }}>{monthLabel(selectedMonth)}</div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 14 }}>
          {[
            ["Fatura do mês", r.fatura],
            ["Débito e Pix", r.gastosConta],
            ["Entradas", r.entradasConta],
            ["Empréstimo a pagar", r.emprestimoRestante],
            ["Cofrinhos", r.guardado],
          ].map(([l, v]) => (
            <div key={l}>
              <div style={{ fontSize: 11, opacity: 0.8 }}>{l}</div>
              <div className="mono" style={{ fontSize: 17, fontWeight: 700 }}>{formatBRL(v)}</div>
            </div>
          ))}
        </div>
      </div>

      <CardsSection
        householdId={householdId}
        user={user}
        cards={debts}
        entries={entries}
        selectedMonth={selectedMonth}
        onSelectEntry={onSelectEntry}
        bancoFiltro={banco.key}
        titulo={`Cartões ${banco.nome}`}
        mostrarLegado={false}
      />

      <Secao
        Icon={Landmark}
        titulo="Empréstimos"
        sub="As parcelas entram como contas a pagar, uma em cada mês"
        acao={
          <button disabled={somenteLeitura} style={btnLink} onClick={() => setFormEmp(formEmp ? null : { nome: "", valor: "", parcelas: "", pagas: "", data: hojeISO(), saldo: "" })}>
            <Plus size={14} /> Novo empréstimo
          </button>
        }
      >
        {formEmp && (
          <form onSubmit={criarEmprestimo} style={formBox}>
            <AvisoSomenteLeitura visivel={avisoLeitura} style={{ flexBasis: "100%" }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
              <Campo label="Nome">
                <input className="cdc-input" value={formEmp.nome} placeholder={`Empréstimo ${banco.nome}`} onChange={(e) => setFormEmp({ ...formEmp, nome: e.target.value })} />
              </Campo>
              <Campo label="Valor da parcela">
                <input className="cdc-input mono" inputMode="decimal" value={formEmp.valor} placeholder="350,00" onChange={(e) => setFormEmp({ ...formEmp, valor: e.target.value })} />
              </Campo>
              <Campo label="Quantas parcelas">
                <input className="cdc-input mono" type="number" min={1} max={120} value={formEmp.parcelas} placeholder="24" onChange={(e) => setFormEmp({ ...formEmp, parcelas: e.target.value })} />
              </Campo>
              <Campo label="Já pagou quantas">
                <input className="cdc-input mono" type="number" min={0} value={formEmp.pagas} placeholder="0" onChange={(e) => setFormEmp({ ...formEmp, pagas: e.target.value })} />
              </Campo>
              <Campo label="Primeira parcela">
                <input className="cdc-input mono" type="date" value={formEmp.data} onChange={(e) => setFormEmp({ ...formEmp, data: e.target.value })} />
              </Campo>
              <Campo label="Saldo devedor (opcional)">
                <input className="cdc-input mono" inputMode="decimal" value={formEmp.saldo} placeholder="principal restante" onChange={(e) => setFormEmp({ ...formEmp, saldo: e.target.value })} />
              </Campo>
            </div>
            <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 8, lineHeight: 1.5 }}>
              Saldo devedor é o principal que falta pagar, sem os juros das parcelas. Ele é usado quando o cartão do banco divide o limite com os empréstimos.
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}>
              {parseValorBR(formEmp.valor) > 0 && parseInt(formEmp.parcelas, 10) > 0 && (
                <span style={{ fontSize: 12, color: "var(--ink-soft)" }}>
                  Total <strong className="mono">{formatBRL(parseValorBR(formEmp.valor) * parseInt(formEmp.parcelas, 10))}</strong>
                </span>
              )}
              <button type="submit" disabled={busy} className="cdc-btn-primary" style={{ marginLeft: "auto" }}>Criar empréstimo</button>
            </div>
          </form>
        )}

        {r.emprestimos.length === 0 && !formEmp && <Vazio texto={`Nenhum empréstimo no ${banco.nome}.`} />}

        {r.emprestimos.map((emp) => {
          const parcelas = entries.filter((e) => e.emprestimoId === emp.id).sort((a, b) => a.date.localeCompare(b.date));
          const pagas = parcelas.filter((e) => !pend(e)).length;
          const restante = parcelas.filter(pend).reduce((s, e) => s + e.amount, 0);
          const proxima = parcelas.find(pend);
          const total = emp.numParcelas || parcelas.length;
          const isOpen = empAberto === emp.id;
          return (
            <div key={emp.id} className="cdc-card" style={{ padding: "14px 16px", marginBottom: 10, borderLeft: `4px solid ${banco.cor}` }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, cursor: "pointer" }} onClick={() => setEmpAberto(isOpen ? null : emp.id)}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{emp.nome}</div>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                    {pagas} de {total} pagas{proxima ? ` · próxima ${formatDateShort(proxima.date)}` : " · quitado"}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ textAlign: "right" }}>
                    <div className="mono" style={{ fontWeight: 700, color: restante > 0 ? "var(--expense)" : "var(--income)" }}>{formatBRL(restante)}</div>
                    <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>falta pagar</div>
                  </div>
                  {isOpen ? <ChevronUp size={16} color="var(--ink-soft)" /> : <ChevronDown size={16} color="var(--ink-soft)" />}
                </div>
              </div>
              <div style={{ height: 6, background: "var(--line)", marginTop: 10, borderRadius: 3, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${total ? (pagas / total) * 100 : 0}%`, background: "var(--income)" }} />
              </div>
              {isOpen && (
                <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px dotted var(--line)" }}>
                  {saldoEdit && saldoEdit.id === emp.id ? (
                    <form onSubmit={(e) => salvarSaldo(e, emp)} style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
                      <AvisoSomenteLeitura visivel={avisoLeitura} style={{ flexBasis: "100%" }} />
                      <span style={{ fontSize: 12, color: "var(--ink-soft)" }}>Saldo devedor</span>
                      <input className="cdc-input mono" autoFocus inputMode="decimal" placeholder="principal restante" value={saldoEdit.valor} onChange={(e) => setSaldoEdit({ ...saldoEdit, valor: e.target.value })} style={{ flex: "1 1 120px" }} />
                      <button type="submit" disabled={busy} className="cdc-btn-primary" style={{ padding: "8px 12px" }}>Salvar</button>
                      <button type="button" disabled={somenteLeitura} onClick={() => setSaldoEdit(null)} className="cdc-btn-ghost">Cancelar</button>
                    </form>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12, marginBottom: 10 }}>
                      <span style={{ color: "var(--ink-soft)" }}>
                        Saldo devedor (principal restante){" "}
                        <strong className="mono" style={{ color: "var(--ink)" }}>{Number(emp.saldoDevedor) > 0 ? formatBRL(emp.saldoDevedor) : "não informado"}</strong>
                      </span>
                      <button type="button" disabled={somenteLeitura} onClick={() => setSaldoEdit({ id: emp.id, valor: Number(emp.saldoDevedor) > 0 ? String(emp.saldoDevedor).replace(".", ",") : "" })} style={{ ...btnLink, fontSize: 11 }}>
                        <Pencil size={12} /> {Number(emp.saldoDevedor) > 0 ? "Atualizar" : "Informar"}
                      </button>
                    </div>
                  )}
                  {parcelas.map((p) => (
                    <Movimento key={p.id} e={p} onClick={() => onSelectEntry(p)} />
                  ))}
                  <button disabled={somenteLeitura} onClick={() => excluirEmprestimo(emp)} className="cdc-btn-ghost" style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 6, color: "var(--expense)" }}>
                    <Trash2 size={14} /> Excluir empréstimo
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </Secao>

      <Secao
        Icon={PiggyBank}
        titulo="Cofrinhos"
        sub="Dinheiro guardado neste banco"
        acao={
          <button disabled={somenteLeitura} style={btnLink} onClick={() => setFormCof(formCof ? null : { nome: "", meta: "", saldo: "" })}>
            <Plus size={14} /> Novo cofrinho
          </button>
        }
      >
        {formCof && (
          <form onSubmit={criarCofrinho} style={formBox}>
            <AvisoSomenteLeitura visivel={avisoLeitura} style={{ flexBasis: "100%" }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
              <Campo label="Nome">
                <input className="cdc-input" value={formCof.nome} placeholder="Viagem, reserva de emergência..." onChange={(e) => setFormCof({ ...formCof, nome: e.target.value })} />
              </Campo>
              <Campo label="Já tem guardado">
                <input className="cdc-input mono" inputMode="decimal" value={formCof.saldo} placeholder="0,00" onChange={(e) => setFormCof({ ...formCof, saldo: e.target.value })} />
              </Campo>
              <Campo label="Meta (opcional)">
                <input className="cdc-input mono" inputMode="decimal" value={formCof.meta} placeholder="5.000,00" onChange={(e) => setFormCof({ ...formCof, meta: e.target.value })} />
              </Campo>
            </div>
            <div style={{ display: "flex", marginTop: 12 }}>
              <button type="submit" disabled={busy} className="cdc-btn-primary" style={{ marginLeft: "auto" }}>Criar cofrinho</button>
            </div>
          </form>
        )}

        {r.cofrinhos.length === 0 && !formCof && <Vazio texto={`Nenhum cofrinho no ${banco.nome}.`} />}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 10 }}>
          {r.cofrinhos.map((cof) => {
            const saldo = saldoCofrinho(cof);
            const pct = cof.meta > 0 ? Math.min((saldo / cof.meta) * 100, 100) : null;
            const mov = movCof && movCof.id === cof.id ? movCof : null;
            return (
              <div key={cof.id} className="cdc-card" style={{ padding: "14px 16px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <span style={{ width: 30, height: 30, borderRadius: 8, background: "var(--teal-soft)", color: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto" }}>
                      <PiggyBank size={16} />
                    </span>
                    <div style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cof.nome}</div>
                  </div>
                  <button disabled={somenteLeitura} onClick={() => excluirCofrinho(cof)} aria-label="Excluir cofrinho" style={{ border: "none", background: "none", cursor: "pointer", color: "var(--ink-faint)", display: "flex" }}>
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 700, marginTop: 8, color: "var(--income)" }}>{formatBRL(saldo)}</div>
                {pct !== null && (
                  <>
                    <div style={{ height: 6, background: "var(--line)", marginTop: 8, borderRadius: 3, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${pct}%`, background: "var(--teal)" }} />
                    </div>
                    <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 4 }}>
                      {Math.round(pct)}% da meta de <span className="mono">{formatBRL(cof.meta)}</span>
                    </div>
                  </>
                )}
                {mov ? (
                  <form onSubmit={(e) => moverCofrinho(e, cof)} style={{ display: "flex", gap: 6, marginTop: 10 }}>
                    <AvisoSomenteLeitura visivel={avisoLeitura} style={{ flexBasis: "100%" }} />
                    <input className="cdc-input mono" autoFocus inputMode="decimal" placeholder={mov.tipo === "guardar" ? "Quanto guardar" : "Quanto resgatar"} value={mov.valor} onChange={(e) => setMovCof({ ...mov, valor: e.target.value })} />
                    <button type="submit" disabled={busy} className="cdc-btn-primary" style={{ padding: "8px 12px" }}>OK</button>
                  </form>
                ) : (
                  <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                    <button className="cdc-btn-ghost" disabled={somenteLeitura} style={{ flex: 1 }} onClick={() => setMovCof({ id: cof.id, tipo: "guardar", valor: "" })}>Guardar</button>
                    <button className="cdc-btn-ghost" style={{ flex: 1 }} onClick={() => setMovCof({ id: cof.id, tipo: "resgatar", valor: "" })} disabled={somenteLeitura || saldo <= 0}>Resgatar</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Secao>

      <Secao Icon={Wallet} titulo={`Movimentos de ${monthLabel(selectedMonth)}`} sub={`Tudo do mês ligado ao ${banco.nome}. Compras no cartão aparecem no mês da fatura.`}>
        {movimentos.length === 0 ? (
          <Vazio texto="Nada lançado neste banco no mês. No lançamento rápido, diga o nome do banco, como 'mercado 80 no débito itaú'." />
        ) : (
          <div className="cdc-card" style={{ padding: "6px 10px" }}>
            {movimentos.map((e) => (
              <Movimento key={e.id} e={e} onClick={() => onSelectEntry(e)} debts={debts} />
            ))}
          </div>
        )}
      </Secao>

      <button disabled={somenteLeitura} onClick={removerBanco} style={{ ...btnLink, color: "var(--ink-faint)" }}>
        <Trash2 size={13} /> Remover {banco.nome} das contas
      </button>
      {elementoConfirmacao}
    </div>
  );
}

function Campo({ label, children }) {
  return (
    <label style={{ display: "block" }}>
      <span className="cdc-label">{label}</span>
      {children}
    </label>
  );
}

function Vazio({ texto }) {
  return <div style={{ padding: "14px 16px", color: "var(--ink-soft)", border: "1px dashed var(--line)", borderRadius: 12, fontSize: 12 }}>{texto}</div>;
}

function Movimento({ e, onClick, debts = [] }) {
  const onde = e.cardId
    ? debts.find((d) => d.id === e.cardId)?.nome || "cartão"
    : e.cofrinhoId
      ? "cofrinho"
      : e.emprestimoId
        ? "empréstimo"
        : e.banco
          ? "conta"
          : "";
  return (
    <div className="cdc-row" onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 6px", fontSize: 12, cursor: "pointer" }}>
      <CategoryIcon category={e.category} size={26} iconSize={13} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.desc}</div>
        <div style={{ fontSize: 10, color: "var(--ink-soft)" }}>
          {formatDateShort(e.date)}
          {onde ? ` · ${onde}` : ""}
          {e.cardId && faturaDoLancamento(e) !== e.date.slice(0, 7) ? ` · fatura de ${monthLabel(faturaDoLancamento(e))}` : ""}
          {pend(e) ? " · a pagar" : ""}
        </div>
      </div>
      <div className="mono" style={{ fontWeight: 600, whiteSpace: "nowrap", color: e.type === "receita" ? "var(--income)" : pend(e) ? "var(--expense)" : "var(--ink-soft)" }}>
        {e.type === "receita" ? "+" : "−"} {formatBRL(e.amount)}
      </div>
      <Pencil size={12} color="var(--ink-soft)" style={{ flex: "0 0 auto" }} />
    </div>
  );
}
