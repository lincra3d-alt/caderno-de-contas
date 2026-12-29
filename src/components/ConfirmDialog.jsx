import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

// Modal de confirmação único do app. Antes de excluir qualquer coisa
// ou de gravar uma ação do administrador, ele mostra o que vai
// acontecer e pergunta se deseja fazer isso mesmo. Cancelar é o
// caminho seguro: fecha sem gravar nada, inclusive com Esc ou clique
// fora. Uso: const [confirmar, elementoConfirmacao] = useConfirmacao();
// if (!(await confirmar({ titulo, mensagem, textoConfirmar }))) return;
// e renderizar {elementoConfirmacao} no componente.
export function useConfirmacao() {
  const [pedido, setPedido] = useState(null);
  const resolverRef = useRef(null);

  const confirmar = useCallback((opcoes) => {
    return new Promise((resolve) => {
      // Segunda confirmação com outra aberta cancela a anterior em
      // vez de deixar a promessa dela pendurada para sempre.
      resolverRef.current?.(false);
      resolverRef.current = resolve;
      setPedido(opcoes);
    });
  }, []);

  const responder = useCallback((resposta) => {
    setPedido(null);
    const resolver = resolverRef.current;
    resolverRef.current = null;
    resolver?.(resposta);
  }, []);

  const elemento = pedido ? (
    <ConfirmDialog
      titulo={pedido.titulo}
      mensagem={pedido.mensagem}
      textoConfirmar={pedido.textoConfirmar || "Confirmar"}
      textoCancelar={pedido.textoCancelar || "Cancelar"}
      perigo={Boolean(pedido.perigo)}
      onConfirmar={() => responder(true)}
      onCancelar={() => responder(false)}
    />
  ) : null;

  return [confirmar, elemento];
}

export default function ConfirmDialog({
  titulo,
  mensagem,
  textoConfirmar = "Confirmar",
  textoCancelar = "Cancelar",
  perigo = false,
  ocupado = false,
  onConfirmar,
  onCancelar,
}) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancelar?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancelar]);

  return (
    <div
      className="cdc-overlay"
      style={{ zIndex: 110 }}
      onMouseDown={(e) => e.target === e.currentTarget && onCancelar?.()}
    >
      <div className="cdc-dialog" role="alertdialog" aria-modal="true" aria-label={titulo} style={{ maxWidth: 520 }}>
        <div className="cdc-dialog-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                background: perigo ? "var(--expense-soft)" : "var(--teal-soft)",
                color: perigo ? "var(--expense)" : "var(--teal)",
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={18} />
            </span>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>{titulo}</div>
          </div>
          <button type="button" onClick={onCancelar} className="cdc-icon-btn" aria-label="Cancelar" style={{ border: "none" }}>
            <X size={18} />
          </button>
        </div>
        <div className="cdc-dialog-body" style={{ fontSize: 14, lineHeight: 1.65, color: "var(--ink-soft)" }}>
          {typeof mensagem === "string" ? <p style={{ margin: 0, whiteSpace: "pre-line" }}>{mensagem}</p> : mensagem}
          <p style={{ margin: "14px 0 0", fontWeight: 600, color: "var(--ink)" }}>
            Deseja fazer isso mesmo?
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 18 }}>
            <button
              type="button"
              className="cdc-btn-ghost"
              onClick={onCancelar}
              disabled={ocupado}
              autoFocus
              style={{ padding: "11px 18px", fontWeight: 700 }}
            >
              {textoCancelar}
            </button>
            <button
              type="button"
              className="cdc-btn-primary"
              onClick={onConfirmar}
              disabled={ocupado}
              style={{
                padding: "11px 18px",
                fontWeight: 700,
                marginLeft: "auto",
                ...(perigo ? { background: "var(--expense)", borderColor: "var(--expense)" } : {}),
              }}
            >
              {ocupado ? "Fazendo..." : textoConfirmar}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
