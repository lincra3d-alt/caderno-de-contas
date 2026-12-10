import { mesDoLancamento } from "../lib/fatura";
import React, { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { formatBRL, monthLabel } from "../lib/theme";

const COLORS = {
  ink: "#1A2332",
  inkSoft: "#5B6B7A",
  line: "#DCE6E3",
  paper: "#FFFFFF",
  gold: "#2D8B8B",
  income: "#1F8A63",
  expense: "#C0472E",
};

const tooltipStyle = {
  fontFamily: "'Inter', sans-serif",
  fontSize: 12,
  border: `1px solid ${COLORS.line}`,
  borderRadius: 10,
  boxShadow: "0 8px 24px rgba(26,35,50,0.12)",
  background: COLORS.paper,
};

function shortAxis(v) {
  const abs = Math.abs(v);
  if (abs >= 1000) return `${(v / 1000).toFixed(abs >= 10000 ? 0 : 1).replace(".", ",")}k`;
  return String(v);
}

export default function BalanceChart({ entries }) {
  const [mode, setMode] = useState("mes"); // mes | acumulado

  const byMonth = useMemo(() => {
    const map = {};
    entries.forEach((e) => {
      const key = mesDoLancamento(e);
      if (!map[key]) map[key] = { receitas: 0, despesas: 0 };
      if (e.type === "receita") map[key].receitas += e.amount;
      else map[key].despesas += e.amount;
    });
    return map;
  }, [entries]);

  const monthly = useMemo(() => {
    return Object.keys(byMonth)
      .sort()
      .map((key) => {
        const { receitas, despesas } = byMonth[key];
        return {
          key,
          month: monthLabel(key),
          receitas: Math.round(receitas * 100) / 100,
          despesas: Math.round(despesas * 100) / 100,
          saldo: Math.round((receitas - despesas) * 100) / 100,
        };
      });
  }, [byMonth]);

  const acumulado = useMemo(() => {
    let running = 0;
    return monthly.map((m) => {
      running += m.saldo;
      return { month: m.month, saldo: Math.round(running * 100) / 100 };
    });
  }, [monthly]);

  if (monthly.length < 2) return null;

  return (
    <div className="cdc-card" style={{ padding: "20px 20px 10px", marginBottom: 24 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        <div>
          <h2 className="cdc-section-title">{mode === "mes" ? "Entradas e saídas por mês" : "Evolução do saldo acumulado"}</h2>
          <div className="cdc-section-sub">{mode === "mes" ? "Compare quanto entrou e saiu em cada mês" : "Como o saldo cresceu ao longo do tempo"}</div>
        </div>
        <div style={{ display: "flex", border: "1px solid var(--line)" }}>
          {[
            ["mes", "Por mês"],
            ["acumulado", "Acumulado"],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setMode(key)}
              className="cdc-tab"
              style={{
                padding: "6px 12px",
                border: "none",
                cursor: "pointer",
                fontSize: 11,
                fontWeight: 600,
                background: mode === key ? "var(--ink)" : "#fff",
                color: mode === key ? "var(--paper)" : "var(--ink-soft)",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={200}>
        {mode === "mes" ? (
          <BarChart data={monthly} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={COLORS.line} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: COLORS.inkSoft }} axisLine={{ stroke: COLORS.line }} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: COLORS.inkSoft }} axisLine={false} tickLine={false} width={44} tickFormatter={shortAxis} />
            <Tooltip
              formatter={(value, name) => [formatBRL(value), name === "receitas" ? "Entradas" : "Saídas"]}
              labelFormatter={(l) => `Mês de ${l}`}
              contentStyle={tooltipStyle}
              cursor={{ fill: "rgba(27,42,61,0.05)" }}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, paddingTop: 4 }}
              formatter={(v) => (v === "receitas" ? "Entradas" : "Saídas")}
            />
            <Bar dataKey="receitas" fill={COLORS.income} radius={[2, 2, 0, 0]} maxBarSize={26} />
            <Bar dataKey="despesas" fill={COLORS.expense} radius={[2, 2, 0, 0]} maxBarSize={26} />
          </BarChart>
        ) : (
          <LineChart data={acumulado} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={COLORS.line} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: COLORS.inkSoft }} axisLine={{ stroke: COLORS.line }} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: COLORS.inkSoft }} axisLine={false} tickLine={false} width={44} tickFormatter={shortAxis} />
            <Tooltip
              formatter={(value) => [formatBRL(value), "Saldo acumulado"]}
              labelFormatter={(l) => `Até ${l}`}
              contentStyle={tooltipStyle}
            />
            <Line type="monotone" dataKey="saldo" stroke={COLORS.gold} strokeWidth={2} dot={{ r: 3, fill: COLORS.ink }} activeDot={{ r: 5 }} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
