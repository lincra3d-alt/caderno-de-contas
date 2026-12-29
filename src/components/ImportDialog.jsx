import React, { useState, useMemo, useEffect } from "react";
import { X, Upload, FileText, CheckSquare, Square, AlertTriangle, CheckCircle2, CreditCard, Landmark } from "lucide-react";
import { parseExtrato, decodificar } from "../lib/importParse";
import { sugerirCategoria, chaveRegra } from "../lib/quickParse";
import { formatBRL, formatDateShort } from "../lib/theme";
import { useSomenteLeitura } from "./SomenteLeitura";
import { useAvisosGravacao } from "./AvisosGravacao";

function diasEntre(a, b) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
}

// Importação de extrato: o arquivo é lido no aparelho, a pessoa revisa e só
// então os lançamentos são gravados. Repetidos já chegam desmarcados.
export default function ImportDialog({ categories, cartoes, regras, entries, onImport, saveRule, onClose }) {
  const somenteLeitura = useSomenteLeitura();
  const { registrarErroGravacao } = useAvisosGravacao();
  const [arquivo, setArquivo] = useState(null);
  const [itens, setItens] = useState([]);
  const [erro, setErro] = useState(null);
  const [origem, setOrigem] = useState("conta");
  const [positivoEhGasto, setPositivoEhGasto] = useState(false);
  const [selecionados, setSelecionados] = useState(() => new Set());
  const [categoriaEscolhida, setCategoriaEscolhida] = useState({});
  const [filtro, setFiltro] = useState("todos");
  const [arrastando, setArrastando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !salvando && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, salvando]);

  // Fatura de cartão costuma trazer gasto como número positivo.
  useEffect(() => {
    setPositivoEhGasto(origem !== "conta");
  }, [origem]);

  const importados = useMemo(() => new Set(entries.map((e) => e.importId).filter(Boolean)), [entries]);

  const linhas = useMemo(() => {
    return itens.map((it) => {
      const gasto = positivoEhGasto ? it.valor > 0 : it.valor < 0;
      const type = gasto ? "despesa" : "receita";
      const amount = Math.abs(it.valor);
      let situacao = "novo";
      let parecido = null;
      if (importados.has(it.id)) situacao = "importado";
      else {
        parecido = entries.find((e) => e.type === type && Math.abs(e.amount - amount) < 0.005 && Math.abs(diasEntre(e.date, it.date)) <= 2);
        if (parecido) situacao = "repetido";
      }
      // Em fatura de cartão, a linha com sinal contrário é o pagamento da
      // fatura ou um estorno: não é renda, então vem desmarcada.
      const pagamentoFatura = origem !== "conta" && type === "receita";
      const sugerida = sugerirCategoria(it.desc, categories, regras);
      const padrao = sugerida || (categories.includes("Outros") ? "Outros" : categories[0] || "");
      return { ...it, type, amount, situacao, parecido, pagamentoFatura, sugerida: padrao, category: categoriaEscolhida[it.id] || padrao };
    });
  }, [itens, positivoEhGasto, importados, entries, origem, categories, regras, categoriaEscolhida]);

  // Marca automaticamente só o que é novo.
  useEffect(() => {
    setSelecionados(new Set(linhas.filter((l) => l.situacao === "novo" && !l.pagamentoFatura).map((l) => l.id)));
  }, [itens, origem, positivoEhGasto]); // eslint-disable-line react-hooks/exhaustive-deps

  async function lerArquivo(file) {
    if (!file) return;
    setErro(null);
    setResultado(null);
    setCategoriaEscolhida({});
    try {
      const buffer = await file.arrayBuffer();
      const texto = decodificar(buffer);
      const r = parseExtrato(file.name, texto);
      if (r.erro) {
        setErro(r.erro);
        setItens([]);
        return;
      }
      setArquivo({ nome: file.name, formato: r.formato });
      setItens(r.itens.sort((a, b) => b.date.localeCompare(a.date)));
    } catch (err) {
      console.error(err);
      setErro("Não foi possível ler este arquivo.");
    }
  }

  const visiveis = linhas.filter((l) => (filtro === "novos" ? l.situacao === "novo" : filtro === "repetidos" ? l.situacao !== "novo" : true));
  const marcadas = linhas.filter((l) => selecionados.has(l.id) && l.situacao !== "importado");
  const totalSaidas = marcadas.filter((l) => l.type === "despesa").reduce((s, l) => s + l.amount, 0);
  const totalEntradas = marcadas.filter((l) => l.type === "receita").reduce((s, l) => s + l.amount, 0);
  const contagem = {
    novos: linhas.filter((l) => l.situacao === "novo").length,
    repetidos: linhas.filter((l) => l.situacao !== "novo").length,
  };
  const todasVisiveisMarcadas = visiveis.filter((l) => l.situacao !== "importado").every((l) => selecionados.has(l.id));

  function alternar(id) {
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function alternarTodas() {
    setSelecionados((prev) => {
      const next = new Set(prev);
      visiveis.forEach((l) => {
        if (l.situacao === "importado") return;
        if (todasVisiveisMarcadas) next.delete(l.id);
        else next.add(l.id);
      });
      return next;
    });
  }

  async function importar() {
    if (somenteLeitura) return;
    if (!marcadas.length) return;
    setSalvando(true);
    const cardId = origem === "conta" ? "" : origem;
    const qtd = await onImport(
      marcadas.map((l) => ({ desc: l.desc, amount: l.amount, type: l.type, category: l.category, date: l.date, importId: l.id })),
      { cardId, arquivo: arquivo?.nome || "" }
    );
    setSalvando(false);
    if (!qtd) {
      registrarErroGravacao("Não foi possível concluir a importação. Confira o extrato antes de importar de novo, para não duplicar.");
      setErro("Não foi possível concluir a importação. Confira o extrato antes de importar de novo, para não duplicar.");
      return;
    }

    // Categorias trocadas na mão viram regra, se a pessoa quiser.
    const trocas = {};
    marcadas.forEach((l) => {
      if (categoriaEscolhida[l.id] && categoriaEscolhida[l.id] !== l.sugerida) {
        const chave = chaveRegra(l.desc);
        if (chave) trocas[chave] = categoriaEscolhida[l.id];
      }
    });
    const n = Object.keys(trocas).length;
    if (n && saveRule && window.confirm(`Você trocou a categoria de ${n} ${n === 1 ? "descrição" : "descrições"}. Lembrar essas escolhas nas próximas importações e lançamentos?`)) {
      const resultados = await Promise.all(Object.entries(trocas).map(([k, c]) => saveRule(k, c)));
      if (resultados.some((r) => !r?.ok)) {
        registrarErroGravacao("Os lançamentos foram importados, mas nem todas as regras de categoria foram salvas.");
        setErro("Os lançamentos foram importados, mas nem todas as regras de categoria foram salvas.");
      }
    }
    setResultado(qtd);
    setItens([]);
    setArquivo(null);
  }

  const badge = (l) => {
    if (l.situacao === "importado") return <span className="cdc-badge" style={{ color: "var(--ink-faint)" }}>já importado</span>;
    if (l.situacao === "repetido")
      return (
        <span className="cdc-badge" title={`Parecido com "${l.parecido.desc}" em ${formatDateShort(l.parecido.date)}`} style={{ color: "var(--expense)", borderColor: "rgba(192,71,46,0.35)" }}>
          <AlertTriangle size={11} /> possível repetido
        </span>
      );
    if (l.pagamentoFatura) return <span className="cdc-badge">pagamento ou estorno</span>;
    return <span className="cdc-badge" style={{ color: "var(--income)", borderColor: "rgba(31,138,99,0.35)" }}>novo</span>;
  };

  return (
    <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && !salvando && onClose()}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label="Importar extrato" style={{ maxWidth: 920 }}>
        <div className="cdc-dialog-head">
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>Importar extrato</div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>
              {arquivo ? `${arquivo.nome} · ${arquivo.formato} · ${linhas.length} movimentações` : "Arquivo OFX ou CSV exportado do app ou site do banco"}
            </div>
          </div>
          <button onClick={onClose} disabled={salvando} className="cdc-icon-btn" aria-label="Fechar" style={{ border: "none" }}>
            <X size={18} />
          </button>
        </div>

        <div className="cdc-dialog-body">
          {resultado && (
            <div className="cdc-card" style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", marginBottom: 16, fontSize: 14, color: "var(--income)", background: "rgba(31,138,99,0.06)", borderColor: "rgba(31,138,99,0.3)" }}>
              <CheckCircle2 size={16} /> {resultado} {resultado === 1 ? "lançamento importado" : "lançamentos importados"}. Pode importar outro arquivo se quiser.
            </div>
          )}

          {!arquivo && (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setArrastando(true);
              }}
              onDragLeave={() => setArrastando(false)}
              onDrop={(e) => {
                e.preventDefault();
                setArrastando(false);
                lerArquivo(e.dataTransfer.files?.[0]);
              }}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 10,
                padding: "40px 20px",
                border: `2px dashed ${arrastando ? "var(--teal)" : "var(--line-strong)"}`,
                borderRadius: 14,
                background: arrastando ? "var(--teal-soft)" : "var(--paper)",
                cursor: "pointer",
                textAlign: "center",
              }}
            >
              <span style={{ width: 48, height: 48, borderRadius: 14, background: "var(--teal-soft)", color: "var(--teal)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Upload size={22} />
              </span>
              <div style={{ fontSize: 15, fontWeight: 700 }}>Escolha ou arraste o arquivo do extrato</div>
              <div style={{ fontSize: 13, color: "var(--ink-soft)", maxWidth: 460, lineHeight: 1.5 }}>
                No app ou site do banco, procure por <strong>Exportar extrato</strong> e escolha <strong>OFX</strong> (recomendado) ou <strong>CSV</strong>. O arquivo é lido aqui no seu aparelho e nada é gravado antes da sua revisão.
              </div>
              <input type="file" accept=".ofx,.csv,.txt" onChange={(e) => lerArquivo(e.target.files?.[0])} style={{ display: "none" }} />
              <span className="cdc-btn-primary" style={{ marginTop: 4 }}>
                <FileText size={15} /> Escolher arquivo
              </span>
            </label>
          )}

          {erro && <div style={{ marginTop: 12, fontSize: 13, color: "var(--expense)" }}>{erro}</div>}

          {arquivo && (
            <>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 14, flexWrap: "wrap", marginBottom: 14 }}>
                <div style={{ flex: "1 1 240px" }}>
                  <label className="cdc-label" htmlFor="imp-origem">De onde é este extrato?</label>
                  <select id="imp-origem" className="cdc-input" value={origem} onChange={(e) => setOrigem(e.target.value)}>
                    <option value="conta">Conta corrente, Pix ou débito (entra como pago)</option>
                    {cartoes.map((c) => (
                      <option key={c.id} value={c.id}>Fatura do cartão {c.nome} (entra na fatura, a pagar)</option>
                    ))}
                  </select>
                </div>
                <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: "var(--ink-soft)", cursor: "pointer", paddingBottom: 10 }}>
                  <input type="checkbox" checked={positivoEhGasto} onChange={(e) => setPositivoEhGasto(e.target.checked)} />
                  Valores positivos são gastos
                </label>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                <div className="cdc-seg">
                  <button className={filtro === "todos" ? "ativo" : ""} onClick={() => setFiltro("todos")}>Todos {linhas.length}</button>
                  <button className={filtro === "novos" ? "ativo entrada" : ""} onClick={() => setFiltro("novos")}>Novos {contagem.novos}</button>
                  <button className={filtro === "repetidos" ? "ativo saida" : ""} onClick={() => setFiltro("repetidos")}>Repetidos {contagem.repetidos}</button>
                </div>
                <button onClick={alternarTodas} style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, color: "var(--ink-soft)" }}>
                  {todasVisiveisMarcadas ? <CheckSquare size={15} /> : <Square size={15} />}
                  {todasVisiveisMarcadas ? "Desmarcar todos" : "Marcar todos"}
                </button>
              </div>

              <div style={{ border: "1px solid var(--line)", borderRadius: 12, maxHeight: "48vh", overflowY: "auto" }}>
                {visiveis.length === 0 && <div style={{ padding: 20, fontSize: 13, color: "var(--ink-soft)", textAlign: "center" }}>Nada neste filtro.</div>}
                {visiveis.map((l) => {
                  const bloqueado = l.situacao === "importado";
                  const marcado = selecionados.has(l.id) && !bloqueado;
                  return (
                    <div
                      key={l.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: "10px 14px",
                        borderBottom: "1px solid var(--line)",
                        background: marcado ? "var(--surface)" : "var(--paper)",
                        opacity: bloqueado ? 0.55 : 1,
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        onClick={() => !bloqueado && alternar(l.id)}
                        disabled={bloqueado}
                        aria-label={marcado ? "Desmarcar" : "Marcar"}
                        style={{ border: "none", background: "none", padding: 0, display: "flex", cursor: bloqueado ? "default" : "pointer", color: marcado ? "var(--teal)" : "var(--ink-faint)" }}
                      >
                        {marcado ? <CheckSquare size={18} /> : <Square size={18} />}
                      </button>
                      <span className="mono" style={{ fontSize: 12, color: "var(--ink-soft)", width: 62, flex: "0 0 auto" }}>{formatDateShort(l.date)}</span>
                      <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={l.desc}>{l.desc}</div>
                        <div style={{ marginTop: 3 }}>{badge(l)}</div>
                      </div>
                      <select
                        value={l.category}
                        onChange={(e) => setCategoriaEscolhida((prev) => ({ ...prev, [l.id]: e.target.value }))}
                        disabled={bloqueado}
                        className="cdc-input"
                        style={{ width: 150, flex: "0 0 auto", padding: "6px 8px", fontSize: 13 }}
                        aria-label="Categoria"
                      >
                        {categories.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <span className="mono" style={{ width: 110, flex: "0 0 auto", textAlign: "right", fontSize: 14, fontWeight: 700, color: l.type === "receita" ? "var(--income)" : "var(--expense)" }}>
                        {l.type === "receita" ? "+" : "−"} {formatBRL(l.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
                <div style={{ fontSize: 13, color: "var(--ink-soft)", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {origem === "conta" ? <Landmark size={15} /> : <CreditCard size={15} />}
                  <strong style={{ color: "var(--ink)" }}>{marcadas.length}</strong> marcados
                  {totalSaidas > 0 && <span className="mono" style={{ color: "var(--expense)" }}>− {formatBRL(totalSaidas)}</span>}
                  {totalEntradas > 0 && <span className="mono" style={{ color: "var(--income)" }}>+ {formatBRL(totalEntradas)}</span>}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className="cdc-btn-ghost"
                    onClick={() => {
                      setArquivo(null);
                      setItens([]);
                    }}
                    disabled={salvando}
                  >
                    Trocar arquivo
                  </button>
                  <button className="cdc-btn-primary" onClick={importar} disabled={somenteLeitura || salvando || !marcadas.length} style={{ opacity: salvando || !marcadas.length ? 0.5 : 1 }}>
                    <Upload size={15} /> {salvando ? "Importando..." : `Importar ${marcadas.length}`}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
