import React, { useEffect } from "react";
import { X, ExternalLink, Receipt } from "lucide-react";
import { formatBRL, formatDateShort } from "../lib/theme";

// Itens da nota fiscal guardados numa compra.
export default function ItensNotaDialog({ entry, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const itens = entry.notaItens || [];
  const soma = itens.reduce((s, i) => s + i.valor, 0);
  // Resumo por dono, quando a compra foi dividida item a item.
  const porDono = {};
  for (const i of itens) {
    const dono = i.dono || "Meu";
    porDono[dono] = (porDono[dono] || 0) + i.valor;
  }
  const temDivisao = itens.some((i) => i.dono);
  const outras = entry.notaOutras || 0;
  const descontos = entry.notaDescontos || 0;

  return (
    <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} style={{ zIndex: 130 }}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label="Itens da nota" style={{ maxWidth: 480 }}>
        <div className="cdc-dialog-head">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
              <Receipt size={17} color="var(--teal)" /> {entry.desc}
            </div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>
              {formatDateShort(entry.date)} · {itens.length} {itens.length === 1 ? "item" : "itens"}
            </div>
          </div>
          <button className="cdc-icon-btn" onClick={onClose} aria-label="Fechar" style={{ border: "none" }}>
            <X size={18} />
          </button>
        </div>
        <div className="cdc-dialog-body">
          {itens.length > 0 ? (
            <div style={{ border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
              {itens.map((it, i) => (
                <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 10, padding: "9px 12px", borderBottom: "1px dotted var(--line)", fontSize: 13, background: i % 2 ? "var(--paper)" : "var(--surface)" }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    {it.desc}
                    {it.qtd && it.qtd !== 1 ? <span style={{ color: "var(--ink-faint)", marginLeft: 6 }}>x{String(it.qtd).replace(".", ",")}</span> : null}
                    {it.dono ? (
                      <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 700, color: "var(--teal)", border: "1px solid var(--teal)", borderRadius: 999, padding: "1px 7px", whiteSpace: "nowrap" }}>
                        {it.dono}
                      </span>
                    ) : null}
                  </span>
                  <strong className="mono">{formatBRL(it.valor)}</strong>
                </div>
              ))}
              <div style={{ padding: "10px 12px", fontSize: 13, display: "grid", gap: 4, background: "var(--paper)" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--ink-soft)" }}>Soma dos itens</span>
                  <span className="mono">{formatBRL(soma)}</span>
                </div>
                {outras > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--ink-soft)" }}>Taxa e outras despesas</span>
                    <span className="mono">{formatBRL(outras)}</span>
                  </div>
                )}
                {descontos > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--ink-soft)" }}>Descontos</span>
                    <span className="mono">−{formatBRL(descontos)}</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                  <span>Total pago</span>
                  <span className="mono" style={{ color: "var(--expense)" }}>{formatBRL(entry.amount)}</span>
                </div>
                {temDivisao &&
                  Object.entries(porDono).map(([dono, valor]) => (
                    <div key={dono} style={{ display: "flex", justifyContent: "space-between", color: "var(--ink-soft)" }}>
                      <span>{dono === "Meu" ? "Itens seus" : `Itens de ${dono}`}</span>
                      <span className="mono">{formatBRL(valor)}</span>
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>Os itens dessa nota não foram lidos.</div>
          )}
          {entry.notaUrl && (
            <a href={entry.notaUrl} target="_blank" rel="noopener noreferrer" className="cdc-btn-ghost" style={{ marginTop: 12, display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}>
              <ExternalLink size={14} /> Ver a nota na Sefaz
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
