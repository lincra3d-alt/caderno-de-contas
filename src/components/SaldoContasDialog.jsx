import React, { useEffect, useState } from "react";
import { X, Pencil, PiggyBank, Landmark, ArrowLeftRight, Trash2, Banknote } from "lucide-react";
import { db } from "../firebase";
import { collection, addDoc, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { formatBRL, formatDateShort } from "../lib/theme";
import { parseValorBR } from "../lib/quickParse";
import { saldosDasContas, docDoBanco, hojeISO } from "../lib/saldoContas";
import BancoLogo from "./BancoLogo";
import { useConfirmacao } from "./ConfirmDialog";
import { AvisoSomenteLeitura, barrarEnvioSomenteLeitura, useSomenteLeitura } from "./SomenteLeitura";
import { useAvisosGravacao } from "./AvisosGravacao";

// Saldo de cada conta e o total delas. Cofrinhos ficam à parte, fora do total.
export default function SaldoContasDialog({ householdId, user, debts, entries, onClose }) {
  const somenteLeitura = useSomenteLeitura();
  const { registrarErroGravacao, registrarSucessoGravacao, executarGravacao } = useAvisosGravacao();
  const [confirmar, elementoConfirmacao] = useConfirmacao();
  const [editando, setEditando] = useState(null); // { key, valor, data }
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [transf, setTransf] = useState(null); // { de, para, valor, data }
  const [erroTransf, setErroTransf] = useState("");
  const [avisoLeitura, setAvisoLeitura] = useState(false);
  const transferencias = debts
    .filter((d) => d.tipo === "transferencia")
    .sort((a, b) => (b.data || "").localeCompare(a.data || "") || (b.createdAt || 0) - (a.createdAt || 0));
  const nomeConta = (key) => (s.contas.find((c) => c.banco.key === key)?.banco.nome) || key;

  async function salvarTransf(ev) {
    if (barrarEnvioSomenteLeitura(ev, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    setErroTransf("");
    const valor = parseValorBR(transf.valor);
    if (!transf.de || !transf.para) return setErroTransf("Escolha a conta de origem e a de destino.");
    if (transf.de === transf.para) return setErroTransf("A conta de origem e a de destino precisam ser diferentes.");
    if (!valor || valor <= 0) return setErroTransf("Informe o valor da transferência.");
    if (!transf.data) return setErroTransf("Informe a data.");
    setSalvando(true);
    try {
      await addDoc(collection(db, "households", householdId, "dividas"), {
        tipo: "transferencia",
        de: transf.de,
        para: transf.para,
        valor,
        data: transf.data,
        createdAt: Date.now(),
        addedBy: user.uid,
        authorName: user.displayName,
      });
      registrarSucessoGravacao();
      setTransf(null);
    } catch (err) {
      console.error(err);
      registrarErroGravacao("Não foi possível concluir a transferência. Confira os saldos antes de tentar de novo, para não duplicar.");
      setErroTransf("Não foi possível concluir a transferência. Confira os saldos antes de tentar de novo, para não duplicar.");
    }
    setSalvando(false);
  }

  async function apagarTransf(t) {
    if (somenteLeitura) return;
    const ok = await confirmar({ titulo: "Apagar transferência", mensagem: `Você está apagando a transferência de ${formatBRL(t.valor)} de ${nomeConta(t.de)} para ${nomeConta(t.para)}. Os saldos das duas contas voltam a ficar como estavam antes dela. Não dá para desfazer.`, textoConfirmar: "Apagar", perigo: true });
    if (!ok) return;
    await executarGravacao(
      () => deleteDoc(doc(db, "households", householdId, "dividas", t.id)),
      "Não foi possível apagar a transferência. Ela continua no caderno."
    );
  }
  const s = saldosDasContas(debts, entries);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function salvar(ev, banco) {
    if (barrarEnvioSomenteLeitura(ev, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    setErro("");
    const txt = String(editando.valor).trim();
    const negativo = txt.startsWith("-");
    const valor = parseValorBR(txt.replace(/^-/, ""));
    if (!/\d/.test(txt) || !Number.isFinite(valor)) return setErro("Informe o saldo, por exemplo 1.250,00.");
    if (!editando.data) return setErro("Informe a data do saldo.");
    const dados = { saldoConta: negativo ? -valor : valor, saldoData: editando.data, saldoAtualizadoEm: Date.now() };
    setSalvando(true);
    try {
      const d = docDoBanco(banco.key, debts);
      if (d) {
        await updateDoc(doc(db, "households", householdId, "dividas", d.id), dados);
      } else {
        await addDoc(collection(db, "households", householdId, "dividas"), {
          tipo: "banco",
          banco: banco.key,
          nome: banco.nome,
          createdAt: Date.now(),
          addedBy: user.uid,
          authorName: user.displayName,
          ...dados,
        });
      }
      registrarSucessoGravacao();
      setEditando(null);
    } catch (err) {
      console.error(err);
      registrarErroGravacao("Não foi possível salvar o saldo. O valor anterior continua valendo.");
      setErro("Não foi possível salvar o saldo. O valor anterior continua valendo.");
    }
    setSalvando(false);
  }

  return (
    <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label="Saldo nas contas" style={{ maxWidth: 520 }}>
        <div className="cdc-dialog-head">
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>Saldo nas contas</div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>Quanto tem em cada conta, somado. Cofrinhos ficam à parte.</div>
          </div>
          <button className="cdc-icon-btn" onClick={onClose} aria-label="Fechar" style={{ border: "none" }}>
            <X size={18} />
          </button>
        </div>

        <div className="cdc-dialog-body">
          <div className="cdc-card" style={{ padding: "14px 16px", textAlign: "center", marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>Total nas contas</div>
            <div className="mono" style={{ fontSize: 28, fontWeight: 700, color: s.total >= 0 ? "var(--income)" : "var(--expense)" }}>{formatBRL(s.total)}</div>
            <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>
              {s.qtdInformadas === s.contas.length
                ? `${s.contas.length} ${s.contas.length === 1 ? "conta" : "contas"}`
                : `${s.qtdInformadas} de ${s.contas.length} contas com saldo informado`}
            </div>
          </div>

          {s.contas.length === 0 && (
            <div style={{ fontSize: 13, color: "var(--ink-soft)", textAlign: "center", padding: 12 }}>
              Nenhum banco ainda. Adicione seus bancos em Contas e cartões.
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {s.contas.map((c) => {
              const ed = editando && editando.key === c.banco.key ? editando : null;
              return (
                <div key={c.banco.key} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "10px 12px", background: "#fff" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <BancoLogo banco={c.banco} size={30} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{c.banco.nome}</div>
                      <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                        {c.informado
                          ? `${formatBRL(c.base)} em ${formatDateShort(c.data)}${c.entradas ? ` + ${formatBRL(c.entradas)} entradas` : ""}${c.saidas ? ` − ${formatBRL(c.saidas)} saídas` : ""}${c.transferido ? ` ${c.transferido > 0 ? "+" : "−"} ${formatBRL(Math.abs(c.transferido))} transferidos` : ""}`
                          : c.temMovimento
                            ? `Desde ${formatDateShort(c.data)}: ${c.entradas ? `+ ${formatBRL(c.entradas)} que caíram` : ""}${c.saidas ? ` − ${formatBRL(c.saidas)} pagos` : ""}${c.transferido ? ` ${c.transferido > 0 ? "+" : "−"} ${formatBRL(Math.abs(c.transferido))} transferidos` : ""}. Informe o saldo para bater com o banco.`
                            : "Sem dinheiro lançado nesta conta"}
                      </div>
                    </div>
                    {(c.informado || c.temMovimento) && (
                      <div className="mono" style={{ fontWeight: 700, color: c.saldo >= 0 ? "var(--ink)" : "var(--expense)" }}>{formatBRL(c.saldo)}</div>
                    )}
                    {!ed && (
                      <button
                        disabled={somenteLeitura}
                        onClick={() => {
                          setErro("");
                          setEditando({ key: c.banco.key, valor: c.informado ? String(c.saldo).replace(".", ",") : "", data: hojeISO() });
                        }}
                        className="cdc-btn-ghost"
                        style={{ padding: "4px 8px", fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}
                      >
                        <Pencil size={12} /> {c.informado ? "Atualizar" : "Informar"}
                      </button>
                    )}
                  </div>
                  {ed && (
                    <form onSubmit={(ev) => salvar(ev, c.banco)} style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
                      <AvisoSomenteLeitura visivel={avisoLeitura} style={{ flexBasis: "100%" }} />
                      <input className="cdc-input mono" autoFocus inputMode="decimal" placeholder="Saldo, ex.: 1.250,00" value={ed.valor} onChange={(e) => setEditando({ ...ed, valor: e.target.value })} style={{ flex: "1 1 130px" }} />
                      <input className="cdc-input mono" type="date" value={ed.data} onChange={(e) => setEditando({ ...ed, data: e.target.value })} style={{ flex: "1 1 130px" }} />
                      <button type="submit" className="cdc-btn-primary" disabled={salvando}>{salvando ? "Salvando..." : "Salvar"}</button>
                      <button type="button" className="cdc-btn-ghost" onClick={() => setEditando(null)}>Cancelar</button>
                      <div style={{ flexBasis: "100%", fontSize: 11, color: "var(--ink-soft)" }}>
                        {c.banco.key === "dinheiro"
                          ? "Conte quanto tem na carteira e coloque aqui. Daqui pra frente ele soma saques e entradas em dinheiro e tira o que você pagar em dinheiro."
                          : "Coloque o saldo que aparece no app do banco. Daqui pra frente ele soma as entradas e tira os débitos e Pix que você lançar nessa conta."}
                      </div>
                    </form>
                  )}
                  {ed && erro && <div style={{ fontSize: 12, color: "var(--expense)", marginTop: 6 }}>{erro}</div>}
                </div>
              );
            })}
          </div>

          {!s.contas.some((c) => c.banco.key === "dinheiro") && (
            <button
              type="button"
              className="cdc-btn-ghost"
              disabled={salvando || somenteLeitura}
              onClick={async () => {
                setSalvando(true);
                try {
                  await addDoc(collection(db, "households", householdId, "dividas"), {
                    tipo: "banco",
                    banco: "dinheiro",
                    nome: "Dinheiro em espécie",
                    createdAt: Date.now(),
                    addedBy: user.uid,
                    authorName: user.displayName,
                  });
                  registrarSucessoGravacao();
                } catch (err) {
                  console.error(err);
                  registrarErroGravacao("Não foi possível adicionar Dinheiro em espécie. Ele não foi salvo.");
                  setErro("Não foi possível adicionar Dinheiro em espécie. Ele não foi salvo.");
                }
                setSalvando(false);
              }}
              style={{ marginTop: 8, width: "100%", justifyContent: "center", display: "flex", alignItems: "center", gap: 6 }}
            >
              <Banknote size={14} /> Adicionar Dinheiro em espécie
            </button>
          )}

          {s.contas.length > 1 && (
            <div style={{ marginTop: 16, border: "1px solid var(--line)", borderRadius: 10, padding: "10px 12px", background: "#fff" }}>
              {!transf ? (
                <button
                  type="button"
                  disabled={somenteLeitura}
                  className="cdc-btn-ghost"
                  onClick={() => {
                    setErroTransf("");
                    setTransf({ de: "", para: "", valor: "", data: hojeISO() });
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", justifyContent: "center" }}
                >
                  <ArrowLeftRight size={14} /> Transferir entre contas
                </button>
              ) : (
                <form onSubmit={salvarTransf} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <AvisoSomenteLeitura visivel={avisoLeitura} />
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700 }}>
                    <ArrowLeftRight size={14} /> Transferir entre contas
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    <select className="cdc-input" value={transf.de} onChange={(e) => setTransf({ ...transf, de: e.target.value })} style={{ flex: "1 1 140px" }} aria-label="Sai da conta">
                      <option value="">Sai da conta...</option>
                      {s.contas.map((c) => (
                        <option key={c.banco.key} value={c.banco.key}>{c.banco.nome}</option>
                      ))}
                    </select>
                    <span style={{ color: "var(--ink-soft)" }}>→</span>
                    <select className="cdc-input" value={transf.para} onChange={(e) => setTransf({ ...transf, para: e.target.value })} style={{ flex: "1 1 140px" }} aria-label="Entra na conta">
                      <option value="">Entra na conta...</option>
                      {s.contas.filter((c) => c.banco.key !== transf.de).map((c) => (
                        <option key={c.banco.key} value={c.banco.key}>{c.banco.nome}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <input className="cdc-input mono" inputMode="decimal" placeholder="Valor, ex.: 500,00" value={transf.valor} onChange={(e) => setTransf({ ...transf, valor: e.target.value })} style={{ flex: "1 1 130px" }} />
                    <input className="cdc-input mono" type="date" value={transf.data} onChange={(e) => setTransf({ ...transf, data: e.target.value })} style={{ flex: "1 1 130px" }} />
                  </div>
                  {erroTransf && <div style={{ fontSize: 12, color: "var(--expense)" }}>{erroTransf}</div>}
                  <div style={{ display: "flex", gap: 6 }}>
                    <button type="submit" className="cdc-btn-primary" disabled={salvando} style={{ flex: 1, justifyContent: "center" }}>{salvando ? "Salvando..." : "Transferir"}</button>
                    <button type="button" className="cdc-btn-ghost" onClick={() => setTransf(null)}>Cancelar</button>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>Só move o dinheiro entre as suas contas: não conta como gasto nem como entrada do mês.</div>
                </form>
              )}

              {transferencias.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 }}>Últimas transferências</div>
                  {transferencias.slice(0, 5).map((t) => (
                    <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, padding: "5px 0", borderTop: "1px dashed var(--line)" }}>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        {formatDateShort(t.data)} · {nomeConta(t.de)} → {nomeConta(t.para)}
                      </span>
                      <strong className="mono">{formatBRL(t.valor)}</strong>
                      <button type="button" disabled={somenteLeitura} onClick={() => apagarTransf(t)} aria-label="Apagar transferência" style={{ border: "none", background: "none", color: "var(--ink-soft)", cursor: "pointer", display: "flex" }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {s.cofrinhos.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700 }}>
                  <PiggyBank size={15} color="var(--teal)" /> Cofrinhos (fora do total)
                </div>
                <div className="mono" style={{ fontSize: 13, fontWeight: 700, color: "var(--teal)" }}>{formatBRL(s.totalCofrinhos)}</div>
              </div>
              {s.cofrinhos.map((c) => (
                <div key={c.cofrinho.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "7px 0", borderBottom: "1px dashed var(--line)", fontSize: 13 }}>
                  <span>
                    {c.cofrinho.nome}
                    {c.banco && <span style={{ color: "var(--ink-soft)" }}> · {c.banco.nome}</span>}
                  </span>
                  <span className="mono" style={{ fontWeight: 600 }}>{formatBRL(c.saldo)}</span>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", gap: 6, marginTop: 16, fontSize: 11, color: "var(--ink-soft)", lineHeight: 1.5 }}>
            <Landmark size={13} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Aqui é só dinheiro que você tem: o saldo cai quando você paga algo, não quando a conta vence. Faturas e parcelas a pagar não entram. Ao pagar uma fatura, escolha a conta de onde o dinheiro saiu para o saldo dela cair.
            </span>
          </div>
        </div>
      </div>
      {elementoConfirmacao}
    </div>
  );
}
