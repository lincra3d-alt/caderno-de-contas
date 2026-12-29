import React, { useState, useMemo } from "react";
import { Plus, ChevronDown, ChevronUp, Trash2, CreditCard, CheckCircle2, Pencil, AlertTriangle, Info } from "lucide-react";
import { db } from "../firebase";
import { collection, addDoc, deleteDoc, doc, updateDoc, deleteField } from "firebase/firestore";
import { formatBRL, formatDateShort, monthLabel } from "../lib/theme";
import CategoryIcon from "../lib/categoryIcons";
import BancoLogo, { BancoPicker } from "./BancoLogo";
import { bancoDoCartao, infoBanco, detectarBanco, bancosEmUso } from "../lib/bancos";
import PagarDialog from "./PagarDialog";
import { contaDoLimite } from "../lib/limite";
import { useConfirmacao } from "./ConfirmDialog";
import { AvisoSomenteLeitura, barrarEnvioSomenteLeitura, useSomenteLeitura } from "./SomenteLeitura";
import { useAvisosGravacao } from "./AvisosGravacao";

// A coleção no banco continua se chamando "dividas" para aproveitar as regras
// que já estão publicadas e não perder nada que já foi cadastrado.
// Documentos com tipo "cartao" são cartões de crédito. Os antigos, sem tipo,
// são as contas a quitar do modelo anterior.

// Em qual fatura a compra cai.
// O mês é decidido na hora de lançar e fica gravado em `faturaMes`, porque
// só ali dá para saber se foi uma compra nova (que o fechamento empurra para
// o mês seguinte) ou uma parcela, cuja data já é o mês dela.
// Lançamentos antigos, sem `faturaMes`, entram na fatura do próprio mês.
export function faturaDoLancamento(entry) {
  return entry.faturaMes || entry.date.slice(0, 7);
}

export default function CardsSection({ householdId, user, cards, entries, selectedMonth, onSelectEntry, bancoFiltro = null, titulo = "Meus cartões", mostrarLegado = true }) {
  const somenteLeitura = useSomenteLeitura();
  const { executarGravacao } = useAvisosGravacao();
  const [confirmar, elementoConfirmacao] = useConfirmacao();
  const [showForm, setShowForm] = useState(false);
  const [nome, setNome] = useState("");
  const [bancoTexto, setBancoTexto] = useState("");
  const [banco, setBanco] = useState(null); // { key, nome }
  const [limite, setLimite] = useState("");
  const [fechamento, setFechamento] = useState("");
  const [vencimento, setVencimento] = useState("");
  const [compartilhado, setCompartilhado] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [detalheLimite, setDetalheLimite] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [avisoLeitura, setAvisoLeitura] = useState(false);

  function abrirEdicao(card) {
    setEditForm({
      nome: card.nome,
      limite: card.limite ? String(card.limite).replace(".", ",") : "",
      fechamento: String(card.diaFechamento || ""),
      vencimento: String(card.diaVencimento || ""),
      banco: bancoDoCartao(card),
      bancoTexto: bancoDoCartao(card) ? infoBanco(bancoDoCartao(card)).nome : "",
      compartilhado: Boolean(card.limiteCompartilhado),
    });
    setEditandoId(card.id);
  }

  async function salvarEdicao(e, card) {
    if (barrarEnvioSomenteLeitura(e, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    if (!editForm.nome.trim()) return;
    const valor = parseFloat(String(editForm.limite).replace(",", "."));
    setBusy(true);
    const ok = await executarGravacao(() => updateDoc(doc(db, "households", householdId, "dividas", card.id), {
      nome: editForm.nome.trim(),
      limite: valor > 0 ? valor : 0,
      diaFechamento: Math.min(28, Math.max(1, parseInt(editForm.fechamento, 10) || 1)),
      diaVencimento: Math.min(28, Math.max(1, parseInt(editForm.vencimento, 10) || 10)),
      banco: editForm.banco || null,
      limiteCompartilhado: Boolean(editForm.compartilhado),
    }), "Não foi possível salvar o cartão. Os dados anteriores continuam valendo.");
    setBusy(false);
    if (ok) setEditandoId(null);
  }

  const cartoes = useMemo(
    () => cards.filter((c) => c.tipo === "cartao" && (!bancoFiltro || bancoDoCartao(c) === bancoFiltro)),
    [cards, bancoFiltro]
  );
  const legado = useMemo(() => (mostrarLegado ? cards.filter((c) => !c.tipo) : []), [cards, mostrarLegado]);

  async function handleCreate(e) {
    if (barrarEnvioSomenteLeitura(e, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    const valor = parseFloat(String(limite).replace(",", "."));
    // Sem nome escrito, o cartão leva o nome do banco escolhido.
    const nomeFinal = nome.trim() || (banco ? banco.nome : bancoTexto.trim());
    if (!nomeFinal) return;
    const bancoKey = bancoFiltro || (banco ? banco.key : detectarBanco(nomeFinal)?.key) || null;
    setBusy(true);
    const ok = await executarGravacao(() => addDoc(collection(db, "households", householdId, "dividas"), {
      tipo: "cartao",
      nome: nomeFinal,
      banco: bancoKey,
      limite: valor > 0 ? valor : 0,
      diaFechamento: Math.min(28, Math.max(1, parseInt(fechamento, 10) || 1)),
      diaVencimento: Math.min(28, Math.max(1, parseInt(vencimento, 10) || 10)),
      limiteCompartilhado: compartilhado,
      createdAt: Date.now(),
      addedBy: user.uid,
      authorName: user.displayName,
    }), "Não foi possível criar o cartão. Ele não foi salvo.");
    setBusy(false);
    if (!ok) return;
    setNome("");
    setBancoTexto("");
    setBanco(null);
    setLimite("");
    setFechamento("");
    setVencimento("");
    setCompartilhado(false);
    setShowForm(false);
  }

  async function handleDeleteCard(card) {
    if (somenteLeitura) return;
    const ok = await confirmar({ titulo: "Excluir cartão", mensagem: `Você está excluindo o cartão "${card.nome}". Os lançamentos que você fez nele continuam no extrato, só deixam de ficar ligados a este cartão. Não dá para desfazer.`, textoConfirmar: "Excluir", perigo: true });
    if (!ok) return;
    const gravou = await executarGravacao(
      () => deleteDoc(doc(db, "households", householdId, "dividas", card.id)),
      "Não foi possível excluir o cartão. Ele continua no caderno."
    );
    if (gravou) setOpenId(null);
  }

  async function handleDeleteLegado(item) {
    if (somenteLeitura) return;
    const ok = await confirmar({ titulo: "Excluir conta a quitar", mensagem: `Você está excluindo "${item.desc}" da lista de contas a quitar. Não dá para desfazer.`, textoConfirmar: "Excluir", perigo: true });
    if (!ok) return;
    await executarGravacao(
      () => deleteDoc(doc(db, "households", householdId, "dividas", item.id)),
      "Não foi possível excluir a conta a quitar. Ela continua na lista."
    );
  }

  const [faturaPagar, setFaturaPagar] = useState(null); // { card, abertas, total }
  const contasPagar = bancosEmUso(cards, entries);

  function handlePagarFatura(card, compras) {
    const abertas = compras.filter((c) => (c.status || "pago") === "pendente");
    if (abertas.length === 0) return;
    setFaturaPagar({ card, abertas, total: abertas.reduce((s, c) => s + c.amount, 0) });
  }

  async function confirmarFatura(conta) {
    if (somenteLeitura) return;
    setBusy(true);
    const ok = await executarGravacao(
      () => Promise.all(
        faturaPagar.abertas.map((c) =>
          updateDoc(doc(db, "households", householdId, "lancamentos", c.id), { status: "pago", pagoEm: hojePago(), pagoEmTs: Date.now(), pagoDe: conta || deleteField() })
        )
      ),
      "Não foi possível concluir o pagamento da fatura. Confira as compras antes de tentar de novo."
    );
    setBusy(false);
    if (ok) setFaturaPagar(null);
  }

  return (
    <div style={{ marginBottom: 34 }}>
      {faturaPagar && (
        <PagarDialog
          titulo={`Pagar a fatura ${faturaPagar.card.nome}`}
          descricao={`Fatura de ${monthLabel(selectedMonth)}: ${faturaPagar.abertas.length} ${faturaPagar.abertas.length === 1 ? "compra" : "compras"}, todas ficam pagas.`}
          total={faturaPagar.total}
          contas={contasPagar}
          sugestao={contasPagar.some((b) => b.key === bancoDoCartao(faturaPagar.card)) ? bancoDoCartao(faturaPagar.card) : ""}
          onConfirm={confirmarFatura}
          onClose={() => setFaturaPagar(null)}
        />
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div>
          <h2 className="cdc-section-title">{titulo}</h2>
          <div className="cdc-section-sub">Clique num cartão para ver a fatura do mês</div>
        </div>
        <button
          disabled={somenteLeitura}
          title={somenteLeitura ? "Modo só leitura" : undefined}
          onClick={() => setShowForm((s) => !s)}
          className="cdc-btn"
          style={{ display: "flex", alignItems: "center", gap: 4, border: "none", background: "none", color: "var(--ink)", cursor: "pointer", fontSize: 12, fontWeight: 600 }}
        >
          <Plus size={14} /> Novo cartão
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} style={{ border: "1px dashed var(--line)", padding: 14, marginBottom: 14, background: "rgba(255,255,255,0.5)" }}>
          <AvisoSomenteLeitura visivel={avisoLeitura} />
          {!bancoFiltro && (
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
              {banco && <BancoLogo banco={banco.key} nome={banco.nome} size={34} />}
              <BancoPicker
                value={bancoTexto}
                autoFocus
                onChange={(v) => {
                  setBancoTexto(v);
                  setBanco(null);
                }}
                onPick={(b) => {
                  setBanco(b);
                  setBancoTexto(b.nome);
                  if (!nome.trim()) setNome(b.nome);
                }}
              />
            </div>
          )}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            <input
              type="text"
              placeholder={banco ? `Nome do cartão (ex: ${banco.nome} Platinum)` : "Nome do cartão (ex: Nubank)"}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              style={{ flex: "2 1 180px", padding: "8px 10px", border: "1px solid var(--line)", background: "var(--paper)", fontSize: 13 }}
            />
            <input
              type="text"
              inputMode="decimal"
              placeholder="Limite total"
              value={limite}
              onChange={(e) => setLimite(e.target.value)}
              className="mono"
              style={{ flex: "1 1 110px", padding: "8px 10px", border: "1px solid var(--line)", background: "var(--paper)", fontSize: 13 }}
            />
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--ink-soft)" }}>
              Fecha dia
              <input
                type="number"
                min={1}
                max={28}
                placeholder="20"
                value={fechamento}
                onChange={(e) => setFechamento(e.target.value)}
                className="mono"
                style={{ width: 56, padding: "7px 8px", border: "1px solid var(--line)", background: "var(--paper)", fontSize: 13 }}
              />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--ink-soft)" }}>
              Vence dia
              <input
                type="number"
                min={1}
                max={28}
                placeholder="27"
                value={vencimento}
                onChange={(e) => setVencimento(e.target.value)}
                className="mono"
                style={{ width: 56, padding: "7px 8px", border: "1px solid var(--line)", background: "var(--paper)", fontSize: 13 }}
              />
            </label>
            <button type="submit" disabled={busy} className="cdc-btn" style={{ marginLeft: "auto", border: "none", background: "var(--ink)", color: "var(--paper)", padding: "8px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
              Criar cartão
            </button>
          </div>
          <InterruptorCompartilhado ligado={compartilhado} onChange={setCompartilhado} />
          <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 10, lineHeight: 1.5 }}>
            O dia de fechamento é o que faz a conta bater: compra feita depois dele já cai na fatura do mês seguinte.
          </div>
        </form>
      )}

      {cartoes.length === 0 && legado.length === 0 ? (
        <div style={{ padding: "20px 16px", textAlign: "center", color: "var(--ink-soft)", border: "1px dashed var(--line)", fontSize: 13 }}>
          Nenhum cartão cadastrado. Cadastre um para lançar compras parceladas e acompanhar a fatura de cada mês.
        </div>
      ) : null}

      {cartoes.map((card) => {
        const compras = entries.filter(
          (e) => e.cardId === card.id && faturaDoLancamento(e) === selectedMonth
        );
        const totalFatura = compras.reduce((s, e) => s + e.amount, 0);
        const conta = contaDoLimite(card, entries, cards, selectedMonth);
        const detalheAberto = detalheLimite === card.id;
        const isOpen = openId === card.id;
        const faturaPaga = compras.length > 0 && compras.every((c) => (c.status || "pago") === "pago");
        const bancoKey = bancoDoCartao(card);
        const corBanco = bancoKey ? infoBanco(bancoKey).cor : null;

        return (
          <div key={card.id} className="cdc-card" style={{ padding: "14px 16px", marginBottom: 10, borderLeft: corBanco ? `4px solid ${corBanco}` : undefined }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, cursor: "pointer" }} onClick={() => setOpenId(isOpen ? null : card.id)}>
              <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                {bancoKey ? (
                  <BancoLogo banco={bancoKey} size={36} />
                ) : (
                  <span style={{ width: 36, height: 36, borderRadius: 8, background: "rgba(60,110,159,0.14)", color: "#3C6E9F", display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto" }}>
                    <CreditCard size={18} />
                  </span>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{card.nome}</div>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                    fecha dia {card.diaFechamento} · vence dia {card.diaVencimento}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "0 0 auto" }}>
                <div style={{ textAlign: "right" }}>
                  <div className="mono" style={{ fontSize: 14, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: faturaPaga ? "var(--income)" : "var(--expense)" }}>
                    {formatBRL(totalFatura)}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                    fatura de {monthLabel(selectedMonth)}
                  </div>
                </div>
                {isOpen ? <ChevronUp size={16} color="var(--ink-soft)" /> : <ChevronDown size={16} color="var(--ink-soft)" />}
              </div>
            </div>

            {card.limite > 0 && (
              <ResumoLimite
                conta={conta}
                mes={selectedMonth}
                aberto={detalheAberto}
                onToggle={() => setDetalheLimite(detalheAberto ? null : card.id)}
              />
            )}

            {compras.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, color: faturaPaga ? "var(--income)" : "var(--ink-soft)" }}>
                  {faturaPaga
                    ? `Fatura de ${monthLabel(selectedMonth)} paga`
                    : `A pagar ${formatBRL(compras.filter((c) => (c.status || "pago") === "pendente").reduce((s, c) => s + c.amount, 0))}`}
                </span>
                {!faturaPaga && (
                  <button
                    onClick={() => handlePagarFatura(card, compras)}
                    disabled={busy || somenteLeitura}
                    className="cdc-btn"
                    style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "var(--income)", color: "#fff", padding: "7px 13px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                  >
                    <CheckCircle2 size={14} /> Pagar fatura
                  </button>
                )}
              </div>
            )}

            {isOpen && (
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px dotted var(--line)" }}>
                <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", color: "var(--ink-soft)", marginBottom: 8 }}>
                  COMPRAS NA FATURA DE {monthLabel(selectedMonth).toUpperCase()}
                </div>

                {compras.length === 0 ? (
                  <div style={{ fontSize: 12, color: "var(--ink-soft)", padding: "10px 0" }}>
                    Nenhuma compra nesta fatura.
                  </div>
                ) : (
                  compras
                    .slice()
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((c) => (
                      <div
                        key={c.id}
                        className="cdc-row"
                        onClick={() => onSelectEntry && onSelectEntry(c)}
                        title="Abrir para editar, mudar de fatura ou excluir"
                        style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 6px", fontSize: 12 }}
                      >
                        <CategoryIcon category={c.category} size={26} iconSize={13} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.desc}</div>
                          <div style={{ fontSize: 10, color: "var(--ink-soft)" }}>{formatDateShort(c.date)}</div>
                        </div>
                        <div className="mono" style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums", color: (c.status || "pago") === "pendente" ? "var(--expense)" : "var(--ink-soft)", whiteSpace: "nowrap" }}>
                          {formatBRL(c.amount)}
                        </div>
                        <Pencil size={12} color="var(--ink-soft)" style={{ flex: "0 0 auto" }} />
                      </div>
                    ))
                )}

                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  <button
                    disabled={somenteLeitura}
                    onClick={() => abrirEdicao(card)}
                    className="cdc-btn"
                    style={{ display: "flex", alignItems: "center", gap: 6, border: "1px solid var(--line)", background: "#fff", color: "var(--ink)", padding: "8px 14px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                  >
                    <Pencil size={14} /> Editar cartão
                  </button>
                  <button
                    disabled={somenteLeitura}
                    onClick={() => handleDeleteCard(card)}
                    className="cdc-btn"
                    style={{ display: "flex", alignItems: "center", gap: 6, border: "1px solid var(--line)", background: "#fff", color: "var(--expense)", padding: "8px 14px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                  >
                    <Trash2 size={14} /> Excluir cartão
                  </button>
                </div>

                {editandoId === card.id && editForm && (
                  <form onSubmit={(e) => salvarEdicao(e, card)} style={{ marginTop: 12, paddingTop: 12, borderTop: "1px dotted var(--line)" }}>
                    <AvisoSomenteLeitura visivel={avisoLeitura} />
                    <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", color: "var(--ink-soft)", marginBottom: 10 }}>
                      EDITANDO O CARTÃO
                    </div>
                    <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10 }}>
                      {editForm.banco && <BancoLogo banco={editForm.banco} size={34} />}
                      <BancoPicker
                        value={editForm.bancoTexto}
                        onChange={(v) => setEditForm({ ...editForm, bancoTexto: v, banco: v.trim() ? editForm.banco : null })}
                        onPick={(b) => setEditForm({ ...editForm, banco: b.key, bancoTexto: b.nome })}
                      />
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                      <input
                        type="text"
                        value={editForm.nome}
                        onChange={(ev) => setEditForm({ ...editForm, nome: ev.target.value })}
                        placeholder="Nome do cartão"
                        style={{ flex: "2 1 170px", padding: "8px 10px", border: "1px solid var(--line)", background: "var(--paper)", fontSize: 13 }}
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        value={editForm.limite}
                        onChange={(ev) => setEditForm({ ...editForm, limite: ev.target.value })}
                        placeholder="Limite total"
                        className="mono"
                        style={{ flex: "1 1 110px", padding: "8px 10px", border: "1px solid var(--line)", background: "var(--paper)", fontSize: 13 }}
                      />
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--ink-soft)" }}>
                        Fecha dia
                        <input
                          type="number"
                          min={1}
                          max={28}
                          value={editForm.fechamento}
                          onChange={(ev) => setEditForm({ ...editForm, fechamento: ev.target.value })}
                          className="mono"
                          style={{ width: 56, padding: "7px 8px", border: "1px solid var(--line)", background: "var(--paper)", fontSize: 13 }}
                        />
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--ink-soft)" }}>
                        Vence dia
                        <input
                          type="number"
                          min={1}
                          max={28}
                          value={editForm.vencimento}
                          onChange={(ev) => setEditForm({ ...editForm, vencimento: ev.target.value })}
                          className="mono"
                          style={{ width: 56, padding: "7px 8px", border: "1px solid var(--line)", background: "var(--paper)", fontSize: 13 }}
                        />
                      </label>
                      <button type="submit" disabled={busy} className="cdc-btn" style={{ marginLeft: "auto", border: "none", background: "var(--ink)", color: "var(--paper)", padding: "8px 16px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                        Salvar
                      </button>
                      <button type="button" onClick={() => setEditandoId(null)} style={{ border: "none", background: "none", color: "var(--ink-soft)", fontSize: 12, cursor: "pointer" }}>
                        Cancelar
                      </button>
                    </div>
                    <InterruptorCompartilhado ligado={editForm.compartilhado} onChange={(v) => setEditForm({ ...editForm, compartilhado: v })} />
                  </form>
                )}
              </div>
            )}
          </div>
        );
      })}

      {legado.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", color: "var(--ink-soft)", marginBottom: 8 }}>
            CONTAS A QUITAR (CADASTRADAS ANTES)
          </div>
          {legado.map((item) => {
            const pago = entries.filter((e) => e.debtId === item.id).reduce((s, e) => s + e.amount, 0);
            const falta = Math.max((item.totalAmount || 0) - pago, 0);
            return (
              <div key={item.id} className="cdc-card" style={{ padding: "11px 14px", marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                  <CategoryIcon category={item.category} size={30} iconSize={15} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.desc}</div>
                    <div className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                      falta {formatBRL(falta)} de {formatBRL(item.totalAmount || 0)}
                    </div>
                  </div>
                </div>
                <button
                  disabled={somenteLeitura}
                  onClick={() => handleDeleteLegado(item)}
                  aria-label="Excluir"
                  className="cdc-btn"
                  style={{ flex: "0 0 auto", border: "none", background: "none", cursor: "pointer", color: "var(--ink-soft)", display: "flex" }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {elementoConfirmacao}
    </div>
  );
}

// Barra do limite com o disponível, o alerta de estouro e, ao clicar, a conta
// completa: limite total, o que ainda vai ser cobrado, a fatura do mês e,
// quando o limite é dividido com empréstimos, o saldo devedor deles.
function ResumoLimite({ conta, mes, aberto, onToggle }) {
  const { limite, futuro, faturaMes, compartilhado, saldoEmprestimos, semSaldo, utilizado, disponivel, excesso, usoPct } = conta;
  const pctCartao = limite > 0 ? Math.min((futuro / limite) * 100, 100) : 0;
  const pctEmprestimo = Math.max(Math.min(usoPct - pctCartao, 100 - pctCartao), 0);
  const linha = (rotulo, valor, opts = {}) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "3px 0", fontWeight: opts.forte ? 700 : 400, color: opts.cor || "var(--ink)" }}>
      <span style={{ color: opts.forte ? undefined : "var(--ink-soft)" }}>{rotulo}</span>
      <span className="mono">{valor}</span>
    </div>
  );
  return (
    <div onClick={(ev) => ev.stopPropagation()}>
      <div style={{ height: 6, background: "var(--line)", marginTop: 12, borderRadius: 3, overflow: "hidden", display: "flex" }}>
        <div style={{ height: "100%", width: `${pctCartao}%`, background: excesso > 0 || usoPct > 85 ? "var(--expense)" : "var(--gold)" }} />
        {compartilhado && pctEmprestimo > 0 && <div style={{ height: "100%", width: `${pctEmprestimo}%`, background: "#5B5F8A" }} />}
      </div>

      {excesso > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, padding: "7px 10px", borderRadius: 8, background: "var(--expense-soft, rgba(192,71,46,0.1))", color: "var(--expense)", fontSize: 12, fontWeight: 700 }}>
          <AlertTriangle size={14} /> Limite estourado em <span className="mono">{formatBRL(excesso)}</span>
        </div>
      )}

      <button
        type="button"
        onClick={onToggle}
        title="Ver como o disponível é calculado"
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", gap: 8, fontSize: 11, color: "var(--ink-soft)", marginTop: 5, padding: 0, border: "none", background: "none", cursor: "pointer", font: "inherit", textAlign: "left" }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          Limite disponível <strong className="mono" style={{ color: excesso > 0 ? "var(--expense)" : "var(--ink)" }}>{formatBRL(disponivel)}</strong>
          <Info size={12} />
        </span>
        <span className="mono">de {formatBRL(limite)}</span>
      </button>

      {compartilhado && saldoEmprestimos > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 12px", fontSize: 11, color: "var(--ink-soft)", marginTop: 3 }}>
          <span>Utilizado <strong className="mono" style={{ color: "var(--ink)" }}>{formatBRL(utilizado)}</strong>:</span>
          <span><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: "var(--gold)", marginRight: 4 }} />cartão <span className="mono">{formatBRL(futuro)}</span></span>
          <span><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: "#5B5F8A", marginRight: 4 }} />empréstimos <span className="mono">{formatBRL(saldoEmprestimos)}</span></span>
        </div>
      )}

      {aberto && (
        <div style={{ marginTop: 8, padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--paper)", fontSize: 12 }}>
          {linha("Limite total", formatBRL(limite))}
          {linha("Tudo a cobrar no cartão (todas as faturas)", `− ${formatBRL(futuro)}`)}
          {compartilhado && linha("Saldo devedor dos empréstimos", `− ${formatBRL(saldoEmprestimos)}`)}
          <div style={{ borderTop: "1px dotted var(--line)", margin: "4px 0" }} />
          {excesso > 0
            ? linha("Limite estourado em", formatBRL(excesso), { forte: true, cor: "var(--expense)" })
            : linha("Disponível", formatBRL(disponivel), { forte: true })}
          <div style={{ marginTop: 6, color: "var(--ink-soft)", lineHeight: 1.5 }}>
            A fatura de {monthLabel(mes)} é <strong className="mono">{formatBRL(faturaMes)}</strong> e já está dentro do total a cobrar. O disponível desconta também as parcelas das próximas faturas, porque o banco segura o limite delas desde a compra.
            {compartilhado && " Neste banco os empréstimos usam o mesmo limite, pelo principal que falta pagar."}
          </div>
          {compartilhado && semSaldo.length > 0 && (
            <div style={{ marginTop: 6, color: "var(--gold)", lineHeight: 1.5 }}>
              Sem saldo devedor informado: {semSaldo.map((d) => d.nome).join(", ")}. Preencha no empréstimo para a conta bater.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function InterruptorCompartilhado({ ligado, onChange }) {
  return (
    <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 12, fontSize: 12, color: "var(--ink)", cursor: "pointer" }}>
      <input type="checkbox" role="switch" checked={ligado} onChange={(e) => onChange(e.target.checked)} style={{ marginTop: 2 }} />
      <span>
        <strong>Limite compartilhado com empréstimos</strong>
        <span style={{ display: "block", color: "var(--ink-soft)", fontSize: 11, lineHeight: 1.5 }}>
          Ligue se os empréstimos deste banco usam o limite do cartão (como na Shopee). O saldo devedor deles passa a sair do disponível.
        </span>
      </span>
    </label>
  );
}

function hojePago() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
