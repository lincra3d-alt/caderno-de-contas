import React from "react";
import { nesimoDiaUtil } from "../lib/diasUteis";
import { formatDateShort, monthLabel } from "../lib/theme";
import { somarMeses, mesDeHoje } from "../lib/fatura";

// Escolha do dia de recebimento de uma entrada fixa: um dia fixo do mês ou
// o Nº dia útil (como o salário no 5º dia útil).
// valor: { tipo: "dia" | "util", n, sabado, dia }
export default function RegraDiaCampos({ valor, onChange, mostrarDia = false }) {
  const v = valor;
  const n = Math.max(1, Math.min(22, parseInt(v.n, 10) || 5));
  const exemplos = v.tipo === "util" ? [0, 1, 2].map((k) => somarMeses(mesDeHoje(), k)) : [];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="cdc-seg" style={{ width: "fit-content" }}>
        <button type="button" className={v.tipo !== "util" ? "ativo" : ""} onClick={() => onChange({ ...v, tipo: "dia" })}>Dia fixo</button>
        <button type="button" className={v.tipo === "util" ? "ativo" : ""} onClick={() => onChange({ ...v, tipo: "util" })}>Dia útil</button>
      </div>
      {v.tipo === "util" ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13 }}>
          <input
            type="number"
            min="1"
            max="22"
            className="cdc-input mono"
            value={v.n}
            onChange={(e) => onChange({ ...v, n: e.target.value })}
            style={{ width: 70, padding: "7px 10px" }}
            aria-label="Qual dia útil"
          />
          <span>º dia útil do mês</span>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--ink-soft)", cursor: "pointer" }}>
            <input type="checkbox" checked={v.sabado !== false} onChange={(e) => onChange({ ...v, sabado: e.target.checked })} />
            Sábado conta como dia útil (regra da CLT)
          </label>
        </div>
      ) : (
        mostrarDia && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <span>Todo dia</span>
            <input
              type="number"
              min="1"
              max="31"
              className="cdc-input mono"
              value={v.dia}
              onChange={(e) => onChange({ ...v, dia: e.target.value })}
              style={{ width: 70, padding: "7px 10px" }}
              aria-label="Dia do mês"
            />
          </div>
        )
      )}
      {v.tipo === "util" && (
        <div style={{ fontSize: 12, color: "var(--ink-soft)", lineHeight: 1.5 }}>
          Próximas datas: {exemplos.map((m) => `${formatDateShort(nesimoDiaUtil(m, n, v.sabado !== false)).slice(0, 5)} (${monthLabel(m)})`).join(", ")}. Domingos e feriados nacionais não contam.
        </div>
      )}
    </div>
  );
}
