import React, { useEffect, useState } from "react";
import { X, CheckCircle2 } from "lucide-react";
import { formatBRL } from "../lib/theme";
import BancoLogo from "./BancoLogo";

// Escolha da conta de onde o dinheiro saiu. É isso que faz o saldo da conta
// cair: a conta a pagar sozinha não mexe no saldo.
export function EscolherConta({ contas, valor, onChange }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {contas.map((b) => (
        <button
          key={b.key}
          type="button"
          onClick={() => onChange(b.key)}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px 5px 5px", borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", border: `1.5px solid ${valor === b.key ? "var(--ink)" : "var(--line)"}`, background: valor === b.key ? "var(--paper)" : "#fff", color: "var(--ink)" }}
        >
          <BancoLogo banco={b} size={20} /> {b.nome}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange("")}
        style={{ padding: "5px 10px", borderRadius: 999, fontSize: 12, cursor: "pointer", fontFamily: "inherit", border: `1.5px solid ${valor === "" ? "var(--ink)" : "var(--line)"}`, background: "#fff", color: "var(--ink-soft)" }}
      >
        Não informar
      </button>
    </div>
  );
}

// Confirmação de pagamento (fatura do cartão), com a conta de onde saiu.
export default function PagarDialog({ titulo, descricao, total, contas, sugestao = "", onConfirm, onClose }) {
  const [conta, setConta] = useState(sugestao);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && !salvando && onClose()} style={{ zIndex: 120 }}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label={titulo} style={{ maxWidth: 460 }}>
        <div className="cdc-dialog-head">
          <div>
            <div style={{ fontSize: 17, fontWeight: 700 }}>{titulo}</div>
            {descricao && <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>{descricao}</div>}
          </div>
          <button className="cdc-icon-btn" onClick={onClose} aria-label="Fechar" style={{ border: "none" }}>
            <X size={18} />
          </button>
        </div>
        <div className="cdc-dialog-body">
          <div className="mono" style={{ fontSize: 26, fontWeight: 800, color: "var(--expense)", textAlign: "center", marginBottom: 16 }}>{formatBRL(total)}</div>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Pago com dinheiro de qual conta?</div>
          <EscolherConta contas={contas} valor={conta} onChange={setConta} />
          <div style={{ fontSize: 12, color: "var(--ink-soft)", margin: "10px 0 16px", lineHeight: 1.5 }}>
            {conta ? "O valor sai do saldo dessa conta hoje." : "Sem conta escolhida, o pagamento não mexe no saldo das contas."}
          </div>
          <button
            className="cdc-btn-primary"
            disabled={salvando}
            onClick={async () => {
              setSalvando(true);
              await onConfirm(conta);
              setSalvando(false);
            }}
            style={{ width: "100%", justifyContent: "center", background: "var(--income)" }}
          >
            <CheckCircle2 size={15} /> {salvando ? "Salvando..." : "Confirmar pagamento"}
          </button>
        </div>
      </div>
    </div>
  );
}
