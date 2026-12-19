import React from "react";
import { Wallet } from "lucide-react";
import { formatBRL, formatDateShort, monthLabel } from "../lib/theme";
import { resumoSalarioDoMes } from "../lib/salario";
import { somarMeses } from "../lib/fatura";

// Resumo do salário no mês: o adiantamento que entrou, o líquido que caiu e
// quanto aquele salário rendeu no ciclo (adiantamento do mês anterior + líquido).
export default function SalarioResumo({ entries, mes, esconder = false, onOpenEntry }) {
  const resumos = resumoSalarioDoMes(entries, mes);
  // Mês que só tem adiantamento (o salário vem no mês seguinte).
  const soAdiantamento = entries.filter(
    (e) => e.adiantamentoDe && e.adiantamentoMes === mes && !resumos.some((r) => r.salario.recurringGroupId === e.adiantamentoDe)
  );
  if (!resumos.length && !soAdiantamento.length) return null;
  const v = (x) => (esconder ? "R$ ••••" : formatBRL(x));

  const linha = (rotulo, valor, opts = {}) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, padding: "3px 0", ...(opts.forte ? { borderTop: "1px solid var(--line)", marginTop: 4, paddingTop: 6 } : {}) }}>
      <span
        onClick={opts.entry && onOpenEntry ? () => onOpenEntry(opts.entry) : undefined}
        style={{ color: opts.forte ? "var(--ink)" : "var(--ink-soft)", fontWeight: opts.forte ? 700 : 400, cursor: opts.entry ? "pointer" : "default", textDecoration: opts.entry ? "underline dotted" : "none" }}
      >
        {rotulo}
      </span>
      <span className="mono" style={{ fontWeight: opts.forte ? 700 : 600, color: opts.cor || "var(--ink)" }}>{valor}</span>
    </div>
  );

  return (
    <div className="cdc-card" style={{ padding: "16px 20px", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <Wallet size={16} color="var(--income)" />
        <div style={{ fontSize: 14, fontWeight: 700 }}>Salário em {monthLabel(mes)}</div>
      </div>

      {resumos.map((r) => (
        <div key={r.id} style={{ marginBottom: resumos.length > 1 ? 12 : 0 }}>
          {resumos.length > 1 && <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 2 }}>{r.desc}</div>}
          {r.adiantamentoRecebido &&
            linha(
              `Adiantamento recebido em ${formatDateShort(r.adiantamentoRecebido.date)} (sai do salário de ${monthLabel(somarMeses(mes, 1))})`,
              v(r.adiantamentoRecebido.amount),
              { cor: "var(--income)", entry: r.adiantamentoRecebido }
            )}
          {linha(`Salário líquido em ${formatDateShort(r.salario.date)}`, v(r.liquido), { cor: "var(--income)", entry: r.salario })}
          <div style={{ fontSize: 11, color: "var(--ink-soft)", paddingBottom: 2 }}>
            bruto {v(r.bruto)}
            {r.descontoAdiant > 0 && ` − adiantamento de ${monthLabel(somarMeses(mes, -1))} ${v(r.descontoAdiant)}`}
            {r.outros.map((d) => ` − ${d.nome} ${v(d.valor)}`).join("")}
          </div>
          {linha(
            r.descontoAdiant > 0 ? "Total do salário no ciclo (adiantamento + líquido)" : "Total do salário no ciclo",
            v(r.totalCiclo),
            { forte: true }
          )}
        </div>
      ))}

      {soAdiantamento.map((e) =>
        <React.Fragment key={e.id}>
          {linha(`Adiantamento recebido em ${formatDateShort(e.date)} (sai do salário de ${monthLabel(somarMeses(mes, 1))})`, v(e.amount), { cor: "var(--income)", entry: e })}
        </React.Fragment>
      )}

      <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 8, lineHeight: 1.5 }}>
        O adiantamento é parte do salário recebida antes. Ele entra no mês em que cai e é descontado do salário seguinte, então nada é somado duas vezes.
      </div>
    </div>
  );
}
