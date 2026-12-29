import React, { useState } from "react";
import { X, Trash2, CheckCircle2, Circle, Share2, Check, Pencil, Save, Repeat, CircleSlash, Clock, Receipt, Users } from "lucide-react";
import { db, auth } from "../firebase";
import { doc, setDoc } from "firebase/firestore";
import { formatBRL, formatDateFull, formatDateShort, monthLabelLong, monthLabel } from "../lib/theme";
import ItensNotaDialog from "./ItensNotaDialog";
import CategoryIcon from "../lib/categoryIcons";
import SalarioConfig from "./SalarioConfig";
import { configDoGrupo, configAtiva, brutoDe } from "../lib/salario";
import { somarMeses, vencimentoDaFatura } from "../lib/fatura";
import DivisaoCompra, { novaPessoa, pessoasValidas } from "./DivisaoCompra";
import { hojeISO } from "../lib/saldoContas";
import RegraDiaCampos from "./RegraDiaCampos";
import { EscolherConta } from "./PagarDialog";
import { textoRegra } from "../lib/diasUteis";
import { expiracaoShare } from "../lib/shareLink";
import { useConfirmacao } from "./ConfirmDialog";
import { AvisoSomenteLeitura, barrarEnvioSomenteLeitura, useSomenteLeitura } from "./SomenteLeitura";
import { useAvisosGravacao } from "./AvisosGravacao";

const SCOPES = [
  ["este", "Só este mês"],
  ["futuros", "Este e os próximos"],
  ["todos", "Todos os meses"],
];

function ScopePicker({ value, onChange, label }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 5 }}>{label}</div>
      <div style={{ display: "flex", border: "1px solid var(--line)", width: "fit-content", maxWidth: "100%", flexWrap: "wrap" }}>
        {SCOPES.map(([key, text]) => (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            className="cdc-toggle"
            style={{
              padding: "7px 11px",
              border: "none",
              cursor: "pointer",
              fontSize: 11,
              fontWeight: 600,
              background: value === key ? "var(--ink)" : "#fff",
              color: value === key ? "var(--paper)" : "var(--ink-soft)",
            }}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function TransactionModal({ entry, allEntries, debts, categories, cartoes, onClose, onTogglePaid, onDelete, onUpdate, onEndRecurring, onExtendRecurring, onConvertToFixed, onSalvarSalario, onMudarRegra, contas = [], onSalvarDivisao, nomesSugeridos = [] }) {
  const somenteLeitura = useSomenteLeitura();
  const { registrarErroGravacao, registrarSucessoGravacao } = useAvisosGravacao();
  const [verItens, setVerItens] = useState(false);
  // Divisão pelos itens da nota, editável no detalhe mesmo depois de salvo.
  const [divisaoEdit, setDivisaoEdit] = useState(null);
  const [salvandoDivisao, setSalvandoDivisao] = useState(false);
  const [erroDivisao, setErroDivisao] = useState(null);
  const [shareState, setShareState] = useState("idle"); // idle | busy | copied | error
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [avisoLeitura, setAvisoLeitura] = useState(false);
  const [erroAcao, setErroAcao] = useState(null);
  const [form, setForm] = useState(null);
  const [editScope, setEditScope] = useState("este");
  const [deleteScope, setDeleteScope] = useState("este");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [working, setWorking] = useState(false);
  const [confirmar, elementoConfirmacao] = useConfirmacao();
  const [configurando, setConfigurando] = useState(false);
  const [regraEdit, setRegraEdit] = useState(null); // { tipo, n, sabado, dia }
  // Ao marcar como pago: de qual conta saiu o dinheiro.
  const [pagando, setPagando] = useState(null); // { conta }

  if (!entry) return null;

  const isPaid = (entry.status || "pago") === "pago";

  const group = entry.installmentGroupId
    ? allEntries.filter((e) => e.installmentGroupId === entry.installmentGroupId).sort((a, b) => a.installmentIndex - b.installmentIndex)
    : null;

  // O total é a soma das parcelas que existem, não valor × quantidade: a
  // última parcela costuma ter centavos de ajuste. Parcelas anteriores ao
  // registro (compra antiga) não existem no caderno; elas entram como já
  // pagas, pelo valor da primeira parcela registrada.
  const somaParcelas = group ? group.reduce((s, g) => s + g.amount, 0) : 0;
  const faltantes = group ? Math.max((entry.installmentTotal || group.length) - group.length, 0) : 0;
  const valorFaltante = faltantes * (group && group.length ? group[0].amount : 0);
  const totalCompra = group ? somaParcelas + valorFaltante : null;
  const pagasNoGrupo = group ? group.filter((g) => (g.status || "pago") === "pago") : [];
  const parcelasPagas = group ? pagasNoGrupo.length + faltantes : null;
  const valorPago = group ? pagasNoGrupo.reduce((s, g) => s + g.amount, 0) + valorFaltante : null;
  const faltaCompra = group ? totalCompra - valorPago : null;

  const fixa = entry.recurringGroupId
    ? allEntries.filter((e) => e.recurringGroupId === entry.recurringGroupId).sort((a, b) => a.date.localeCompare(b.date))
    : null;
  const fixaPagas = fixa ? fixa.filter((e) => (e.status || "pago") === "pago").length : 0;
  const fixaUltima = fixa && fixa.length ? fixa[fixa.length - 1].date : null;
  const mesesRestantes = fixa ? fixa.filter((e) => e.date > entry.date).length : 0;
  // Recorrência com prazo: já tem o último mês definido, não precisa estender.
  const fixaAte = fixa ? fixa.map((e) => e.recorrenteAte).find(Boolean) || null : null;
  const entradaFixa = Boolean(fixa) && entry.type === "receita";
  // Salário com adiantamento ou descontos: o valor do lançamento é o líquido.
  const cfgSalario = entradaFixa ? configDoGrupo(fixa) : null;
  const temSalario = entry.salarioBruto != null;
  const adiantamento = Boolean(entry.adiantamentoDe);
  const mesEntry = entry.date.slice(0, 7);

  const debt = entry.debtId ? debts.find((d) => d.id === entry.debtId) : null;
  const debtPaid = debt
    ? allEntries.filter((e) => e.debtId === debt.id).reduce((s, e) => s + e.amount, 0)
    : null;
  const debtRemaining = debt ? Math.max(debt.totalAmount - debtPaid, 0) : null;

  const emGrupo = Boolean(group || fixa);
  const tamanhoGrupo = group ? group.length : fixa ? fixa.length : 1;
  const quantosNoEscopo = (escopo) => {
    if (!emGrupo) return 1;
    const lista = group || fixa;
    if (escopo === "todos") return lista.length;
    if (escopo === "futuros") return lista.filter((e) => e.date >= entry.date).length;
    return 1;
  };

  async function executarAcao(operacao, mensagemErro) {
    setErroAcao(null);
    try {
      const resultado = await operacao();
      if (resultado === false) {
        setErroAcao(mensagemErro);
        return false;
      }
      return true;
    } catch (err) {
      console.error(err);
      registrarErroGravacao(mensagemErro);
      setErroAcao(mensagemErro);
      return false;
    }
  }

  async function alternarSituacao(novoStatus, pagoDe) {
    return executarAcao(
      () => onTogglePaid(entry.id, novoStatus, pagoDe),
      novoStatus === "pago"
        ? "Não foi possível marcar como pago. A situação anterior continua valendo. Confira o lançamento antes de tentar de novo."
        : "Não foi possível marcar como pendente. A situação anterior continua valendo. Confira o lançamento antes de tentar de novo."
    );
  }

  function startEdit() {
    setErroAcao(null);
    setForm({
      // Na parcelada a numeração fica fora do campo, senão o usuário teria
      // que reescrever o "(2/6)" na mão.
      desc: group ? entry.desc.replace(/\s*\(\d+\/\d+\)$/, "") : entry.desc,
      // No salário com descontos, o valor editado é o bruto daquele mês.
      amount: String(temSalario ? entry.salarioBruto : entry.amount).replace(".", ","),
      category: entry.category,
      date: entry.date,
      type: entry.type,
      cardId: entry.cardId || "",
      faturaMes: entry.faturaMes || entry.date.slice(0, 7),
    });
    setEditScope("este");
    setEditing(true);
  }

  async function saveEdit(ev) {
    if (barrarEnvioSomenteLeitura(ev, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    const value = parseFloat(String(form.amount).replace(",", "."));
    if (!form.desc.trim() || !value || value <= 0) {
      setErroAcao("Confira a descrição e o valor. Nada foi salvo ainda.");
      return;
    }
    setSavingEdit(true);
    const ok = await executarAcao(
      () =>
        onUpdate(
          entry.id,
          {
            desc: form.desc.trim(),
            amount: value,
            category: form.category,
            date: form.date,
            type: form.type,
            // Sem cartão o campo vira string vazia, que o App entende como
            // "tirar do cartão" e limpa também a fatura.
            cardId: form.cardId || "",
            faturaMes: form.cardId ? form.faturaMes : "",
          },
          emGrupo ? editScope : "este"
        ),
      "Não foi possível salvar a edição. O texto continua aqui para você conferir e tentar de novo."
    );
    setSavingEdit(false);
    if (ok) setEditing(false);
  }

  async function confirmDelete() {
    if (somenteLeitura) return;
    setWorking(true);
    const ok = await executarAcao(
      () => onDelete(entry.id, emGrupo ? deleteScope : "este"),
      "Não foi possível excluir o lançamento. Ele continua no caderno. Confira antes de tentar de novo."
    );
    setWorking(false);
    if (ok) setConfirmingDelete(false);
  }

  async function convertToFixed() {
    if (somenteLeitura) return;
    const ok = await confirmar({
      titulo: "Transformar em despesa fixa",
      mensagem: group
        ? `Você está transformando "${entry.desc.replace(/\s*\(\d+\/\d+\)$/, "")}" em despesa fixa. As parcelas a partir de agora são apagadas, e no lugar entra uma despesa que se repete todo mês pelo mesmo valor. Não dá para desfazer.`
        : `Você está transformando "${entry.desc}" em despesa fixa, repetindo todo mês pelo mesmo valor. O lançamento atual sai e a fixa entra no lugar.`,
      textoConfirmar: "Transformar",
      perigo: true,
    });
    if (!ok) return;
    setWorking(true);
    await executarAcao(
      () => onConvertToFixed(entry),
      "Não foi possível transformar em despesa fixa. Confira o lançamento antes de tentar de novo."
    );
    setWorking(false);
  }

  async function handleShare() {
    if (somenteLeitura) return;
    if (!group) return;
    setShareState("busy");
    const baseDesc = entry.desc.replace(/\s*\(\d+\/\d+\)$/, "");
    try {
      await setDoc(doc(db, "shares", entry.installmentGroupId), {
        desc: baseDesc,
        installmentTotal: entry.installmentTotal,
        parcelaAmount: entry.amount,
        parcelas: group.map((g) => ({ index: g.installmentIndex, date: g.date, status: g.status || "pago" })),
        sharedByName: entry.authorName || null,
        ownerId: auth.currentUser?.uid || null,
        updatedAt: Date.now(),
        // Link público expira 180 dias após a última parcela;
        // compartilhar de novo renova. Ver src/lib/shareLink.js.
        expiresAt: expiracaoShare(group.map((g) => g.date)),
      });
      const url = `${window.location.origin}/share/${entry.installmentGroupId}`;
      await navigator.clipboard.writeText(url);
      registrarSucessoGravacao();
      setShareState("copied");
      setTimeout(() => setShareState("idle"), 2500);
    } catch (err) {
      console.error(err);
      registrarErroGravacao("Não foi possível concluir o compartilhamento. Confira o link antes de enviar de novo.");
      setShareState("error");
    }
  }

  // Link para a pessoa da divisão acompanhar a parte dela, com os itens
  // que são dela na nota, o total e a data combinada.
  async function handleShareDivisao(compra, parte = entry) {
    if (somenteLeitura) return;
    setShareState("busy");
    try {
      const itens =
        parte.itensDele?.length > 0
          ? parte.itensDele
          : (compra?.notaItens || []).filter((i) => i.dono === parte.devedor);
      await setDoc(doc(db, "shares", parte.id), {
        desc: compra?.desc || parte.desc,
        devedor: parte.devedor || null,
        installmentTotal: 1,
        parcelaAmount: parte.amount,
        parcelas: [{ index: 1, date: parte.date, status: parte.status || "pago" }],
        ...(itens.length ? { itens } : {}),
        sharedByName: parte.authorName || entry.authorName || null,
        ownerId: auth.currentUser?.uid || null,
        updatedAt: Date.now(),
        expiresAt: expiracaoShare([parte.date]),
      });
      const url = `${window.location.origin}/share/${parte.id}`;
      await navigator.clipboard.writeText(url);
      registrarSucessoGravacao();
      setShareState("copied");
      setTimeout(() => setShareState("idle"), 2500);
    } catch (err) {
      console.error(err);
      registrarErroGravacao("Não foi possível concluir o compartilhamento. Confira o link antes de enviar de novo.");
      setShareState("error");
    }
  }

  // Monta a divisão a partir do que já está salvo: partes a receber ligadas
  // e o dono gravado em cada item da nota.
  function abrirDivisao() {
    if (somenteLeitura) return;
    const ligados = (allEntries || []).filter(
      (e) => entry.divisaoId && e.divisaoId === entry.divisaoId && e.type === "receita"
    );
    const pessoas = ligados.map((l) => ({
      ...novaPessoa(l.devedor || ""),
      valor: (entry.notaItens || []).some((i) => i.dono === l.devedor) ? "" : String(l.amount).replace(".", ","),
      quando: (l.status || "pago") === "pago" ? "pago" : "data",
      data: l.date,
    }));
    (entry.notaItens || []).forEach((i) => {
      if (i.dono && !pessoas.some((p) => p.nome === i.dono)) pessoas.push(novaPessoa(i.dono));
    });
    if (!pessoas.length) pessoas.push(novaPessoa());
    setErroDivisao(null);
    setDivisaoEdit({
      ativa: true,
      pessoas,
      itens: (entry.notaItens || []).map((i) => ({
        ...i,
        dono: pessoas.find((p) => p.nome === i.dono)?.id || "",
      })),
    });
  }

  async function salvarDivisaoEdit() {
    if (somenteLeitura) return;
    if (!divisaoEdit || salvandoDivisao) return;
    const pessoas = pessoasValidas(divisaoEdit, entry.amount);
    if (divisaoEdit.ativa && !pessoas.length) {
      setErroDivisao("Marque os itens de alguém (ou digite o valor da parte) e o nome de quem vai te pagar.");
      return;
    }
    if (pessoas.reduce((s, p) => s + p.total, 0) > entry.amount + 0.005) {
      setErroDivisao("A parte dos outros passou do valor da compra. Confira os valores.");
      return;
    }
    setSalvandoDivisao(true);
    setErroDivisao(null);
    const ok = await onSalvarDivisao(entry, divisaoEdit);
    setSalvandoDivisao(false);
    if (ok) setDivisaoEdit(null);
    else if (ok === false) setErroDivisao("Não foi possível salvar a divisão agora. Tente de novo.");
  }

  const secondaryBtn = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: "10px 14px",
    border: "1px solid var(--line)",
    background: "#fff",
    color: "var(--ink)",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(27,42,61,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
        padding: "16px 16px var(--cdc-reserva-inferior, 72px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--paper)",
          border: "1px solid var(--line)",
          boxShadow: "0 12px 32px rgba(27,42,61,0.25)",
          maxWidth: 420,
          width: "100%",
          maxHeight: "calc(100dvh - var(--cdc-reserva-inferior, 72px) - 32px)",
          overflowY: "auto",
          padding: 24,
          position: "relative",
        }}
      >
        <button onClick={onClose} style={{ position: "absolute", top: 14, right: 14, border: "none", background: "none", cursor: "pointer", color: "var(--ink-soft)" }}>
          <X size={18} />
        </button>

        {erroAcao && (
          <div
            role="alert"
            style={{
              border: "1px solid var(--expense)",
              background: "rgba(192,71,46,0.08)",
              color: "var(--expense)",
              padding: "10px 12px",
              margin: "0 28px 14px 0",
              fontSize: 13,
              lineHeight: 1.5,
            }}
          >
            {erroAcao}
          </div>
        )}

        {editing ? (
          <form onSubmit={saveEdit}>
            <AvisoSomenteLeitura visivel={avisoLeitura} />
            <div style={{ fontSize: 11, letterSpacing: "0.08em", color: "var(--ink-soft)", marginBottom: 14 }}>
              EDITANDO LANÇAMENTO
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 }}>Descrição</div>
                <input
                  className="cdc-field"
                  type="text"
                  value={form.desc}
                  autoFocus
                  onChange={(e) => setForm({ ...form, desc: e.target.value })}
                />
              </div>

              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 }}>{temSalario ? "Salário bruto" : adiantamento ? "Valor do adiantamento" : "Valor"}</div>
                  <input
                    className="cdc-field mono"
                    type="text"
                    inputMode="decimal"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 }}>Data</div>
                  <input
                    className="cdc-field mono"
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 }}>Categoria</div>
                <select
                  className="cdc-field"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {(categories || []).map((c) => (<option key={c} value={c}>{c}</option>))}
                  {!(categories || []).includes(form.category) && <option value={form.category}>{form.category}</option>}
                </select>
              </div>

              {form.type === "despesa" && (cartoes || []).length > 0 && (
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 150px" }}>
                    <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 }}>Pago com</div>
                    <select
                      className="cdc-field"
                      value={form.cardId}
                      onChange={(e) => setForm({ ...form, cardId: e.target.value })}
                    >
                      <option value="">Dinheiro ou débito</option>
                      {cartoes.map((c) => (<option key={c.id} value={c.id}>Cartão {c.nome}</option>))}
                    </select>
                  </div>
                  {form.cardId && (
                    <div style={{ flex: "1 1 130px" }}>
                      <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 }}>Entra na fatura de</div>
                      <input
                        className="cdc-field mono"
                        type="month"
                        value={form.faturaMes}
                        onChange={(e) => setForm({ ...form, faturaMes: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 }}>Tipo</div>
                <div style={{ display: "flex", border: "1px solid var(--line)", width: "fit-content" }}>
                  <button type="button" onClick={() => setForm({ ...form, type: "despesa" })} className="cdc-toggle"
                    style={{ padding: "8px 16px", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, background: form.type === "despesa" ? "var(--expense)" : "#fff", color: form.type === "despesa" ? "#fff" : "var(--ink-soft)" }}>
                    Saída
                  </button>
                  <button type="button" onClick={() => setForm({ ...form, type: "receita" })} className="cdc-toggle"
                    style={{ padding: "8px 16px", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, background: form.type === "receita" ? "var(--income)" : "#fff", color: form.type === "receita" ? "#fff" : "var(--ink-soft)" }}>
                    Entrada
                  </button>
                </div>
              </div>
            </div>

            {(temSalario || adiantamento) && (
              <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 12, lineHeight: 1.5 }}>
                {temSalario
                  ? "Informe o bruto. O adiantamento e os descontos saem sozinhos e o líquido é recalculado. Em \"Só este mês\", os outros meses não mudam."
                  : `Muda só o adiantamento deste mês. O desconto no salário de ${monthLabel(somarMeses(entry.adiantamentoMes || mesEntry, 1))} acompanha o novo valor.`}
              </div>
            )}

            {emGrupo && (
              <>
                <ScopePicker
                  value={editScope}
                  onChange={setEditScope}
                  label={group ? "Aplicar a alteração em:" : "Aplicar em:"}
                />
                <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 14, lineHeight: 1.5 }}>
                  Vai alterar <strong>{quantosNoEscopo(editScope)}</strong> de {tamanhoGrupo}{" "}
                  {group ? "parcelas" : "meses"}.
                  {editScope !== "este" && " A data continua a do mês de cada lançamento."}
                </div>
              </>
            )}

            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" disabled={savingEdit} className="cdc-btn"
                style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 14px", border: "none", background: "var(--ink)", color: "var(--paper)", fontSize: 13, fontWeight: 600, cursor: savingEdit ? "default" : "pointer", opacity: savingEdit ? 0.6 : 1 }}>
                <Save size={15} /> {savingEdit ? "Salvando..." : "Salvar alterações"}
              </button>
              <button type="button" onClick={() => setEditing(false)} className="cdc-btn" style={{ ...secondaryBtn, flex: "0 0 auto" }}>
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <>
            <div style={{ fontSize: 11, letterSpacing: "0.08em", color: "var(--ink-soft)", marginBottom: 8 }}>
              {entry.type === "receita" ? "ENTRADA" : "SAÍDA"} · {formatDateFull(entry.date)}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 11, marginBottom: 6 }}>
              <CategoryIcon category={entry.category} size={38} iconSize={19} />
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: 19, fontWeight: 700, margin: 0, color: "var(--ink)" }}>{entry.desc}</h2>
                <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>
                  {entry.category}{entry.authorName ? ` · lançado por ${entry.authorName}` : ""}
                </div>
              </div>
            </div>

            <div
              className="mono"
              style={{
                fontSize: 26,
                fontWeight: 700,
                color: entry.type === "receita" ? "var(--income)" : "var(--expense)",
                margin: "14px 0 18px",
              }}
            >
              {entry.type === "receita" ? "+" : "−"}{formatBRL(entry.amount)}
            </div>

            {(entry.notaItens?.length > 0 || entry.notaUrl) && (
              <button
                type="button"
                className="cdc-btn-ghost"
                onClick={() => setVerItens(true)}
                style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", justifyContent: "center", marginBottom: 14 }}
              >
                <Receipt size={15} /> {entry.notaItens?.length ? `Ver os ${entry.notaItens.length} itens da nota` : "Ver a nota fiscal"}
              </button>
            )}
            {verItens && <ItensNotaDialog entry={entry} onClose={() => setVerItens(false)} />}

            {entry.type === "despesa" && entry.notaItens?.length > 0 && onSalvarDivisao && !divisaoEdit && (
              <button
                type="button"
                className="cdc-btn-ghost"
                disabled={somenteLeitura} onClick={abrirDivisao}
                style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", justifyContent: "center", marginBottom: 14 }}
              >
                <Users size={15} /> {entry.divisaoId || entry.notaItens.some((i) => i.dono) ? "Editar a divisão pelos itens" : "Dividir pelos itens da nota"}
              </button>
            )}

            {divisaoEdit && (
              <div style={{ marginBottom: 16 }}>
                <DivisaoCompra
                  divisao={divisaoEdit}
                  setDivisao={setDivisaoEdit}
                  total={entry.amount}
                  cartao={entry.cardId ? (cartoes || []).find((c) => c.id === entry.cardId) || null : null}
                  vencimento={
                    entry.cardId && (cartoes || []).some((c) => c.id === entry.cardId)
                      ? vencimentoDaFatura(entry.faturaMes || entry.date.slice(0, 7), cartoes.find((c) => c.id === entry.cardId))
                      : hojeISO()
                  }
                  hoje={hojeISO()}
                  nomesSugeridos={nomesSugeridos}
                />
                {erroDivisao && <div style={{ fontSize: 12, color: "var(--expense)", marginTop: 8 }}>{erroDivisao}</div>}
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button
                    type="button"
                    onClick={salvarDivisaoEdit}
                    disabled={salvandoDivisao}
                    style={{ flex: 1, padding: "10px 14px", border: "none", background: "var(--ink)", color: "var(--paper)", fontSize: 13, fontWeight: 600, cursor: salvandoDivisao ? "default" : "pointer", opacity: salvandoDivisao ? 0.6 : 1 }}
                  >
                    {salvandoDivisao ? "Salvando..." : divisaoEdit.ativa ? "Salvar divisão" : "Salvar sem divisão"}
                  </button>
                  <button type="button" onClick={() => setDivisaoEdit(null)} style={{ ...secondaryBtn, flex: "0 0 auto" }}>
                    Cancelar
                  </button>
                </div>
                <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 6, lineHeight: 1.5 }}>
                  Salvar de novo atualiza a parte de cada pessoa, sem duplicar. O total da compra não muda.
                </div>
              </div>
            )}

            {entry.divisaoId && (() => {
              const ligados = (allEntries || []).filter((e) => e.divisaoId === entry.divisaoId && e.id !== entry.id);
              if (entry.type === "despesa") {
                const aReceber = ligados.filter((e) => e.type === "receita");
                const dosOutros = aReceber.reduce((s, e) => s + e.amount, 0);
                return (
                  <div style={{ border: "1px solid var(--line-strong)", borderRadius: 12, padding: 12, marginBottom: 16, fontSize: 13 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "var(--ink-soft)", marginBottom: 6 }}>COMPRA DIVIDIDA</div>
                    {aReceber.map((e) => (
                      <div key={e.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "3px 0" }}>
                        <span>{e.devedor}</span>
                        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <strong className="mono" style={{ color: "var(--income)" }}>{formatBRL(e.amount)}</strong>
                          <span style={{ color: "var(--ink-soft)" }}>{(e.status || "pago") === "pago" ? "já pagou" : `a receber ${formatDateShort(e.date)}`}</span>
                          <button
                            type="button"
                            className="cdc-btn-ghost"
                            disabled={somenteLeitura || shareState === "busy"} onClick={() => handleShareDivisao(entry, e)}
                            title={`Copiar link para ${e.devedor || "a pessoa"} ver os itens e o total dela`}
                            style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "3px 8px" }}
                          >
                            {shareState === "copied" ? <Check size={12} /> : <Share2 size={12} />}
                            {shareState === "copied" ? "Copiado!" : "Link"}
                          </button>
                        </span>
                      </div>
                    ))}
                    {shareState === "error" && (
                      <div style={{ color: "var(--expense)", marginTop: 6 }}>Não foi possível gerar o link agora. Tente de novo.</div>
                    )}
                    {aReceber.length === 0 && <div style={{ color: "var(--ink-soft)" }}>As partes a receber foram apagadas.</div>}
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, paddingTop: 6, marginTop: 4, borderTop: "1px dashed var(--line)" }}>
                      <span>Sua parte</span>
                      <strong className="mono">{formatBRL(Math.max(0, entry.amount - dosOutros))}</strong>
                    </div>
                  </div>
                );
              }
              const compra = ligados.find((e) => e.type === "despesa");
              return (
                <div style={{ border: "1px solid var(--line-strong)", borderRadius: 12, padding: 12, marginBottom: 16, fontSize: 13 }}>
                  {entry.devedor} te deve essa parte{compra ? ` da compra "${compra.desc}" de ${formatBRL(compra.amount)} (${formatDateShort(compra.date)})` : " de uma compra dividida"}. Quando receber, toque em Já caiu.
                  <button
                    type="button"
                    className="cdc-btn-ghost"
                    disabled={somenteLeitura || shareState === "busy"} onClick={() => handleShareDivisao(compra)}
                    style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}
                  >
                    {shareState === "copied" ? <Check size={13} /> : <Share2 size={13} />}
                    {shareState === "copied" ? "Link copiado!" : `Copiar link para ${entry.devedor || "a pessoa"} acompanhar`}
                  </button>
                  {shareState === "error" && (
                    <div style={{ color: "var(--expense)", marginTop: 6 }}>Não foi possível gerar o link agora. Tente de novo.</div>
                  )}
                </div>
              );
            })()}

            {entry.type === "despesa" ? (
              <div style={{ border: `1px solid ${isPaid ? "rgba(31,138,99,0.35)" : "rgba(192,71,46,0.35)"}`, background: isPaid ? "rgba(31,138,99,0.07)" : "rgba(192,71,46,0.06)", borderRadius: 12, padding: 14, marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "var(--ink-soft)", marginBottom: 8 }}>SITUAÇÃO</div>
                <div className="cdc-seg" style={{ width: "100%", marginBottom: 10 }}>
                  <button
                    type="button"
                    disabled={somenteLeitura}
                    title={somenteLeitura ? "Modo só leitura: escolha um plano ou resgate um código para voltar a marcar como pago" : undefined}
                    onClick={() => {
                      if (isPaid || somenteLeitura) return;
                      // Pergunta a conta sempre, inclusive lançamento de cartão
                      // marcado pago direto (fatura lançada como um item só):
                      // sem a conta, o saldo não mexe.
                      if (contas.length === 0) alternarSituacao("pago");
                      else setPagando({ conta: contas.some((b) => b.key === entry.banco) ? entry.banco : "" });
                    }}
                    className={isPaid ? "ativo entrada" : ""}
                    style={{ flex: 1 }}
                  >
                    <CheckCircle2 size={15} /> Pago
                  </button>
                  <button type="button" disabled={somenteLeitura} onClick={() => isPaid && alternarSituacao("pendente")} className={!isPaid ? "ativo saida" : ""} style={{ flex: 1 }}>
                    <Clock size={15} /> A pagar
                  </button>
                </div>
                {somenteLeitura && !isPaid && (
                  <div style={{ fontSize: 12, color: "var(--ink-soft)", marginBottom: 10 }}>
                    Modo só leitura: para marcar como pago, escolha um plano ou resgate um código de liberação. Nada foi alterado neste lançamento.
                  </div>
                )}
                {pagando && !isPaid && !somenteLeitura && (
                  <div style={{ borderTop: "1px dashed var(--line)", paddingTop: 10, marginBottom: 10 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Pago com dinheiro de qual conta?</div>
                    <EscolherConta contas={contas} valor={pagando.conta} onChange={(conta) => setPagando({ conta })} />
                    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await alternarSituacao("pago", pagando.conta);
                          if (ok) setPagando(null);
                        }}
                        style={{ flex: 1, padding: "8px 12px", border: "none", background: "var(--income)", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                      >
                        Confirmar pagamento
                      </button>
                      <button type="button" onClick={() => setPagando(null)} style={{ padding: "8px 12px", border: "1px solid var(--line)", background: "#fff", fontSize: 13, cursor: "pointer" }}>
                        Cancelar
                      </button>
                    </div>
                    <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 6 }}>O valor sai do saldo dessa conta hoje. Sem conta, não mexe no saldo.</div>
                  </div>
                )}
                <div style={{ fontSize: 13, lineHeight: 1.5, color: "var(--ink)" }}>
                  {(() => {
                    const cartao = entry.cardId ? (cartoes || []).find((c) => c.id === entry.cardId) : null;
                    const fatura = cartao && entry.faturaMes ? ` de ${monthLabelLong(entry.faturaMes).toLowerCase()}` : "";
                    if (isPaid) {
                      const deOnde = entry.pagoDe ? ` com dinheiro da conta ${(contas.find((b) => b.key === entry.pagoDe) || { nome: entry.pagoDe }).nome}` : "";
                      return cartao
                        ? `Pago${deOnde}. Essa compra estava na fatura${fatura} do cartão ${cartao.nome} e a fatura já foi paga.`
                        : `Pago${deOnde}. Esse dinheiro já saiu e entra nos gastos do mês.`;
                    }
                    return cartao
                      ? `Ainda não pago. Vai na fatura${fatura} do cartão ${cartao.nome} e fica em "A pagar no mês" até você pagar a fatura.`
                      : `Ainda não pago. Fica em "A pagar no mês", separado do seu livre para gastar, até você marcar como pago.`;
                  })()}
                </div>
              </div>
            ) : (
              <div style={{ border: `1px solid ${isPaid ? "rgba(31,138,99,0.35)" : "rgba(201,162,39,0.45)"}`, background: isPaid ? "rgba(31,138,99,0.07)" : "rgba(201,162,39,0.08)", borderRadius: 12, padding: 14, marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "var(--ink-soft)", marginBottom: 8 }}>SITUAÇÃO</div>
                <div className="cdc-seg" style={{ width: "100%", marginBottom: 10 }}>
                  <button type="button" disabled={somenteLeitura} onClick={() => !isPaid && alternarSituacao("pago")} className={isPaid ? "ativo entrada" : ""} style={{ flex: 1 }}>
                    <CheckCircle2 size={15} /> {isPaid ? "Recebido" : "Já caiu"}
                  </button>
                  <button type="button" disabled={somenteLeitura} onClick={() => isPaid && alternarSituacao("pendente")} className={!isPaid ? "ativo" : ""} style={{ flex: 1 }}>
                    <Clock size={15} /> A receber
                  </button>
                </div>
                <div style={{ fontSize: 13, lineHeight: 1.5, display: "flex", gap: 8 }}>
                  <CheckCircle2 size={16} color={isPaid ? "var(--income)" : "var(--ink-faint)"} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>
                    {!isPaid
                      ? `Ainda não caiu. Previsto para ${formatDateFull(entry.date)}${entry.regraDia ? ` (${textoRegra(entry.regraDia)})` : ""}. Conta no mês, mas só entra no saldo da conta quando você tocar em Já caiu. Se caiu outro valor, edite o lançamento.`
                      : adiantamento
                        ? `Parte do salário recebida adiantada. Entra no dinheiro deste mês e sai do salário de ${monthLabel(somarMeses(entry.adiantamentoMes || mesEntry, 1))}, por isso não conta duas vezes.`
                        : temSalario
                          ? "Salário líquido: o que realmente caiu na conta neste mês."
                          : "Entrada. Esse valor somou no seu dinheiro do mês."}
                  </span>
                </div>
              </div>
            )}

            {temSalario && (
              <div style={{ border: "1px solid var(--line)", padding: 14, marginBottom: 16, background: "rgba(255,255,255,0.5)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 8 }}>SALÁRIO DE {monthLabel(mesEntry).toUpperCase()}</div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                  <span>Salário bruto</span>
                  <span className="mono" style={{ fontWeight: 600 }}>{formatBRL(entry.salarioBruto)}</span>
                </div>
                {entry.salarioDescontos?.adiantamento > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span>Adiantamento de {monthLabel(entry.salarioDescontos.adiantamentoMes)}</span>
                    <span className="mono" style={{ fontWeight: 600, color: "var(--expense)" }}>−{formatBRL(entry.salarioDescontos.adiantamento)}</span>
                  </div>
                )}
                {(entry.salarioDescontos?.outros || []).map((d, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span>{d.nome}</span>
                    <span className="mono" style={{ fontWeight: 600, color: "var(--expense)" }}>−{formatBRL(d.valor)}</span>
                  </div>
                ))}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, borderTop: "1px solid var(--line)", paddingTop: 6, marginTop: 4 }}>
                  <span style={{ fontWeight: 600 }}>Líquido que cai na conta</span>
                  <span className="mono" style={{ fontWeight: 700, color: entry.amount >= 0 ? "var(--income)" : "var(--expense)" }}>{formatBRL(entry.amount)}</span>
                </div>
                {entry.amount < 0 && (
                  <div style={{ marginTop: 6, fontSize: 11, color: "var(--expense)" }}>Os descontos passam do salário bruto deste mês.</div>
                )}
              </div>
            )}

            {adiantamento && (
              <div style={{ border: "1px solid var(--line)", padding: 14, marginBottom: 16, background: "rgba(255,255,255,0.5)", fontSize: 13, lineHeight: 1.5 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 6 }}>ADIANTAMENTO DO SALÁRIO</div>
                {entry.adiantamentoManual ? (
                  <>
                    Valor ajustado só neste mês. Os outros meses seguem a configuração do salário.
                    <button
                      disabled={somenteLeitura} onClick={() => executarAcao(() => onUpdate(entry.id, { adiantamentoManual: false }), "Não foi possível voltar ao valor automático. O ajuste manual continua valendo.")}
                      className="cdc-btn"
                      style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, border: "1px solid var(--line)", background: "#fff", color: "var(--ink)", padding: "6px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                    >
                      <Repeat size={13} /> Voltar ao valor automático
                    </button>
                  </>
                ) : (
                  "Valor calculado pela configuração do salário. Edite o lançamento para mudar só este mês."
                )}
              </div>
            )}

            {group && (
              <div style={{ border: "1px solid var(--line)", padding: 14, marginBottom: 16, background: "rgba(255,255,255,0.5)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, gap: 8, flexWrap: "wrap" }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)" }}>
                    PARCELA {entry.installmentIndex} DE {entry.installmentTotal}
                  </div>
                  <button
                    disabled={somenteLeitura || shareState === "busy"} onClick={handleShare}
                    className="cdc-btn"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      border: "1px solid var(--line)",
                      background: shareState === "copied" ? "var(--income)" : "#fff",
                      color: shareState === "copied" ? "#fff" : "var(--ink)",
                      padding: "5px 10px",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: shareState === "busy" ? "default" : "pointer",
                    }}
                  >
                    {shareState === "copied" ? <Check size={12} /> : <Share2 size={12} />}
                    {shareState === "copied" ? "Link copiado!" : "Compartilhar"}
                  </button>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                  <span>Valor total da compra</span>
                  <span className="mono" style={{ fontWeight: 600 }}>{formatBRL(totalCompra)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                  <span>Já pago ({parcelasPagas}x)</span>
                  <span className="mono" style={{ fontWeight: 600, color: "var(--income)" }}>{formatBRL(valorPago)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span>Falta quitar</span>
                  <span className="mono" style={{ fontWeight: 600, color: faltaCompra > 0 ? "var(--expense)" : "var(--income)" }}>{formatBRL(faltaCompra)}</span>
                </div>
                {shareState === "error" && (
                  <div style={{ marginTop: 8, fontSize: 11, color: "var(--expense)" }}>Não foi possível gerar o link. Tente novamente.</div>
                )}
                {shareState === "copied" && (
                  <div style={{ marginTop: 8, fontSize: 11, color: "var(--ink-soft)" }}>
                    Envie esse link para quem você quer que acompanhe. Não precisa de login, e atualiza sozinho conforme as parcelas forem pagas.
                  </div>
                )}
              </div>
            )}

            {fixa && (
              <div style={{ border: "1px solid var(--line)", padding: 14, marginBottom: 16, background: "rgba(255,255,255,0.5)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 8 }}>
                  <Repeat size={13} /> {entradaFixa ? "ENTRADA FIXA" : "DESPESA FIXA"}, TODO MÊS{fixaAte ? ` ATÉ ${monthLabel(fixaAte).toUpperCase()}` : ""}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                  <span>{temSalario ? "Salário bruto por mês" : "Valor por mês"}</span>
                  <span className="mono" style={{ fontWeight: 600 }}>{formatBRL(temSalario ? entry.salarioBruto : entry.amount)}</span>
                </div>
                {entradaFixa ? (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 4 }}>
                      <span>Dia de recebimento</span>
                      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span className="mono" style={{ fontWeight: 600 }}>{textoRegra(entry.regraDia, entry.date.slice(8))}</span>
                        {onMudarRegra && !regraEdit && (
                          <button
                            type="button"
                            onClick={() => setRegraEdit({ tipo: entry.regraDia ? "util" : "dia", n: entry.regraDia?.n || 5, sabado: entry.regraDia ? entry.regraDia.sabado !== false : true, dia: Number(entry.date.slice(8)) })}
                            style={{ border: "none", background: "none", padding: 0, fontSize: 12, fontWeight: 600, color: "var(--teal)", cursor: "pointer" }}
                          >
                            Mudar
                          </button>
                        )}
                      </span>
                    </div>
                    {regraEdit && (
                      <div style={{ border: "1px dashed var(--line)", padding: 10, margin: "6px 0 10px" }}>
                        <RegraDiaCampos valor={regraEdit} onChange={setRegraEdit} mostrarDia />
                        <div style={{ fontSize: 11, color: "var(--ink-soft)", margin: "8px 0", lineHeight: 1.5 }}>
                          Vale deste mês em diante. Os meses que ainda não chegaram ficam a receber. Os meses passados não mudam.
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            disabled={working}
                            onClick={async () => {
                              const dia = Math.max(1, Math.min(31, parseInt(regraEdit.dia, 10) || 1));
                              const regra = regraEdit.tipo === "util"
                                ? { tipo: "util", n: Math.max(1, Math.min(22, parseInt(regraEdit.n, 10) || 5)), sabado: regraEdit.sabado !== false }
                                : null;
                              setWorking(true);
                              const ok = await executarAcao(() => onMudarRegra(entry, regra, dia), "Não foi possível salvar o dia de recebimento. A regra anterior continua valendo.");
                              setWorking(false);
                              if (ok) setRegraEdit(null);
                            }}
                            style={{ flex: 1, padding: "8px 12px", border: "none", background: "var(--ink)", color: "var(--paper)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                          >
                            {working ? "Salvando..." : "Salvar dia"}
                          </button>
                          <button type="button" onClick={() => setRegraEdit(null)} style={{ padding: "8px 12px", border: "1px solid var(--line)", background: "#fff", fontSize: 12, cursor: "pointer" }}>
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span>Meses já pagos</span>
                    <span className="mono" style={{ fontWeight: 600, color: "var(--income)" }}>{fixaPagas}</span>
                  </div>
                )}
                {fixaAte && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                    <span>Total do período ({fixa.length} meses)</span>
                    <span className="mono" style={{ fontWeight: 600 }}>{formatBRL(fixa.reduce((s, e) => s + e.amount, 0))}</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span>Lançada até</span>
                  <span className="mono" style={{ fontWeight: 600 }}>{fixaUltima ? formatDateFull(fixaUltima) : "?"}</span>
                </div>

                {mesesRestantes <= 2 && !fixaAte && (
                  <div style={{ marginTop: 10, fontSize: 11, color: "var(--gold)", lineHeight: 1.5 }}>
                    Está chegando ao fim dos meses lançados. Estenda para continuar aparecendo.
                  </div>
                )}

                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  {!fixaAte && <button
                    disabled={somenteLeitura} onClick={() => executarAcao(() => onExtendRecurring(entry), "Não foi possível estender a despesa fixa. Confira os meses antes de tentar de novo.")}
                    className="cdc-btn"
                    style={{ display: "flex", alignItems: "center", gap: 6, border: "1px solid var(--line)", background: "#fff", color: "var(--ink)", padding: "7px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                  >
                    <Repeat size={13} /> Estender 12 meses
                  </button>}
                  <button
                    disabled={somenteLeitura} onClick={() => executarAcao(() => onEndRecurring(entry), "Não foi possível encerrar a despesa fixa. Confira os meses antes de tentar de novo.")}
                    className="cdc-btn"
                    style={{ display: "flex", alignItems: "center", gap: 6, border: "1px solid var(--line)", background: "#fff", color: "var(--expense)", padding: "7px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                  >
                    <CircleSlash size={13} /> Encerrar daqui em diante
                  </button>
                  {entradaFixa && onSalvarSalario && !configurando && (
                    <button
                      disabled={somenteLeitura} onClick={() => setConfigurando(true)}
                      className="cdc-btn"
                      style={{ display: "flex", alignItems: "center", gap: 6, border: "1px solid var(--line)", background: "#fff", color: "var(--ink)", padding: "7px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                    >
                      <Pencil size={13} /> {configAtiva(cfgSalario) ? "Adiantamento e descontos" : "Tem adiantamento?"}
                    </button>
                  )}
                </div>

                {entradaFixa && !configurando && configAtiva(cfgSalario) && (
                  <div style={{ marginTop: 10, fontSize: 11, color: "var(--ink-soft)", lineHeight: 1.6 }}>
                    {cfgSalario.adiantamento?.ativo && (
                      <div>
                        Adiantamento todo dia {cfgSalario.adiantamento.dia}:{" "}
                        {cfgSalario.adiantamento.tipo === "pct" ? `${String(cfgSalario.adiantamento.valor).replace(".", ",")}% do salário` : formatBRL(cfgSalario.adiantamento.valor)}
                        , desde {monthLabel(cfgSalario.adiantamento.inicio)}
                      </div>
                    )}
                    {(cfgSalario.descontos || []).map((d) => (
                      <div key={d.id}>
                        Desconto {d.nome}: {formatBRL(d.valor)} de {monthLabel(d.inicio)}{d.fim ? ` até ${monthLabel(d.fim)}` : " sem fim"}
                      </div>
                    ))}
                  </div>
                )}

                {configurando && (
                  <SalarioConfig
                    config={cfgSalario}
                    mesSalario={mesEntry}
                    bruto={brutoDe(entry)}
                    onCancel={() => setConfigurando(false)}
                    onSave={async (cfg) => {
                      const ok = await executarAcao(() => onSalvarSalario(entry, cfg), "Não foi possível salvar a configuração do salário. A configuração anterior continua valendo.");
                      if (ok) setConfigurando(false);
                      return ok;
                    }}
                  />
                )}
              </div>
            )}

            {debt && (
              <div style={{ border: "1px solid var(--line)", padding: 14, marginBottom: 16, background: "rgba(255,255,255,0.5)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 8 }}>
                  PAGAMENTO DA DESPESA: {debt.desc.toUpperCase()}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                  <span>Valor total da despesa</span>
                  <span className="mono" style={{ fontWeight: 600 }}>{formatBRL(debt.totalAmount)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span>Falta quitar</span>
                  <span className="mono" style={{ fontWeight: 600, color: debtRemaining > 0 ? "var(--expense)" : "var(--income)" }}>{formatBRL(debtRemaining)}</span>
                </div>
              </div>
            )}

            {false && (
              <button
                onClick={() => alternarSituacao(isPaid ? "pendente" : "pago")}
                className="cdc-btn"
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "10px 14px",
                  border: `1px solid ${isPaid ? "var(--line)" : "var(--income)"}`,
                  background: isPaid ? "#fff" : "var(--income)",
                  color: isPaid ? "var(--ink-soft)" : "#fff",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  marginBottom: 10,
                }}
              >
                {isPaid ? <Circle size={15} /> : <CheckCircle2 size={15} />}
                {isPaid ? "Marcar como pendente" : "Marcar como paga"}
              </button>
            )}

            {!somenteLeitura && (
            <button onClick={startEdit} className="cdc-btn" style={{ ...secondaryBtn, width: "100%", marginBottom: 10 }}>
              <Pencil size={15} /> Editar lançamento
            </button>
            )}

            {!somenteLeitura && entry.type === "despesa" && !fixa && (
              <button
                onClick={convertToFixed}
                disabled={working}
                className="cdc-btn"
                style={{ ...secondaryBtn, width: "100%", marginBottom: 10 }}
              >
                <Repeat size={15} /> Transformar em despesa fixa
              </button>
            )}

            {somenteLeitura ? null : !confirmingDelete ? (
              <button
                onClick={() => { setErroAcao(null); setDeleteScope("este"); setConfirmingDelete(true); }}
                className="cdc-btn"
                style={{ ...secondaryBtn, width: "100%", background: "none", color: "var(--expense)" }}
              >
                <Trash2 size={15} /> Excluir lançamento
              </button>
            ) : (
              <div style={{ border: "1px solid var(--expense)", padding: 14, background: "rgba(180,67,42,0.06)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--expense)", marginBottom: 10 }}>
                  Excluir o quê?
                </div>

                {emGrupo && (
                  <ScopePicker value={deleteScope} onChange={setDeleteScope} label="Alcance da exclusão:" />
                )}

                <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 12, lineHeight: 1.5 }}>
                  {emGrupo
                    ? `Vai apagar ${quantosNoEscopo(deleteScope)} de ${tamanhoGrupo} ${group ? "parcelas" : "meses"}. Não dá para desfazer.`
                    : adiantamento
                      ? `O adiantamento deste mês sai e o salário de ${monthLabel(somarMeses(entry.adiantamentoMes || mesEntry, 1))} volta a vir sem esse desconto. Os outros meses continuam.`
                      : "Você está excluindo este lançamento. Ele vai sair do extrato. Não dá para desfazer. Deseja fazer isso mesmo?"}
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={confirmDelete}
                    disabled={working}
                    className="cdc-btn"
                    style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 14px", border: "none", background: "var(--expense)", color: "#fff", fontSize: 13, fontWeight: 600, cursor: working ? "default" : "pointer", opacity: working ? 0.6 : 1 }}
                  >
                    <Trash2 size={15} /> {working ? "Excluindo..." : "Confirmar exclusão"}
                  </button>
                  <button
                    onClick={() => setConfirmingDelete(false)}
                    className="cdc-btn"
                    style={{ ...secondaryBtn, flex: "0 0 auto" }}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      {elementoConfirmacao}
    </div>
  );
}
