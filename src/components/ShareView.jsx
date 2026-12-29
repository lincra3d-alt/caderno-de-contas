import React, { useEffect, useState } from "react";
import { CheckCircle2, Circle, PartyPopper } from "lucide-react";
import { db } from "../firebase";
import { doc, onSnapshot } from "firebase/firestore";
import { theme, cardShadow, globalStyle, formatBRL, formatDateShort } from "../lib/theme";
import { shareExpirado } from "../lib/shareLink";

export default function ShareView({ id }) {
  const [data, setData] = useState(undefined); // undefined = loading, null = not found

  // Link de acompanhamento não é para buscador indexar.
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "shares", id),
      (snap) => setData(snap.exists() ? snap.data() : null),
      () => setData(null)
    );
    return () => unsub();
  }, [id]);

  if (data === undefined) {
    return <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)" }} />;
  }

  // Expirado não mostra nada, mesmo que as regras ainda deixem ler
  // (regras de transição). Nas regras completas a leitura já é negada
  // e cai no "não encontrado" abaixo.
  if (data !== null && shareExpirado(data)) {
    return (
      <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif", padding: 24 }}>
        <style>{globalStyle}</style>
        <div style={{ textAlign: "center", color: "var(--ink-soft)", fontSize: 14, lineHeight: 1.6 }}>
          Este link expirou.
          <br />
          Peça um link novo para quem compartilhou com você.
        </div>
      </div>
    );
  }

  if (data === null) {
    return (
      <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif", padding: 24 }}>
        <style>{globalStyle}</style>
        <div style={{ textAlign: "center", color: "var(--ink-soft)", fontSize: 14 }}>
          Link não encontrado ou expirado.
        </div>
      </div>
    );
  }

  const parcelas = data.parcelas || [];
  const total = data.installmentTotal || parcelas.length;
  const paidCount = parcelas.filter((p) => (p.status || "pago") === "pago").length;
  const totalAmount = data.parcelaAmount * total;
  const paidAmount = data.parcelaAmount * paidCount;
  const remaining = Math.max(totalAmount - paidAmount, 0);
  const done = paidCount >= total;

  return (
    <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", color: "var(--ink)", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif" }}>
      <style>{globalStyle}</style>

      <div style={{ background: "var(--ink)", color: "var(--paper)" }}>
        <div style={{ maxWidth: 480, margin: "0 auto", padding: "28px 24px 20px" }}>
          <div className="mono" style={{ fontSize: 11, letterSpacing: "0.18em", opacity: 0.65, marginBottom: 6 }}>
            {data.devedor ? `PARTE DE ${data.devedor.toUpperCase()} NA COMPRA` : "ACOMPANHAMENTO DE COMPRA PARCELADA"}
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, letterSpacing: "-0.01em" }}>{data.desc}</h1>
          {data.sharedByName && (
            <div style={{ fontSize: 12, opacity: 0.7, marginTop: 4 }}>compartilhado por {data.sharedByName}</div>
          )}
        </div>
      </div>
      <div className="cdc-perf" />

      <div style={{ maxWidth: 480, margin: "0 auto", padding: "28px 24px 96px" }}>
        <div
          style={{
            border: `1px solid ${done ? "var(--income)" : "var(--gold)"}`,
            background: done ? "rgba(47,110,79,0.08)" : "rgba(176,138,52,0.08)",
            padding: 18,
            marginBottom: 22,
            textAlign: "center",
          }}
        >
          {done ? (
            <>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 6, color: "var(--income)" }}>
                <PartyPopper size={22} />
              </div>
              <div style={{ fontWeight: 700, color: "var(--income)" }}>
                Quitado! Todas as {total} parcelas foram pagas.
              </div>
            </>
          ) : (
            <>
              <div className="mono" style={{ fontSize: 22, fontWeight: 700, color: "var(--expense)" }}>{formatBRL(remaining)}</div>
              <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 4 }}>
                ainda falta pagar · {paidCount} de {total} parcelas quitadas
              </div>
            </>
          )}
          <div style={{ height: 6, background: "var(--line)", marginTop: 12, borderRadius: 3, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${total ? (paidCount / total) * 100 : 0}%`, background: done ? "var(--income)" : "var(--gold)" }} />
          </div>
        </div>

        <div className="cdc-card">
          {parcelas.map((p) => {
            const isPaid = (p.status || "pago") === "pago";
            return (
              <div key={p.index} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", borderBottom: "1px dotted var(--line)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {isPaid ? <CheckCircle2 size={16} color="var(--income)" /> : <Circle size={16} color="var(--ink-soft)" />}
                  <span style={{ fontSize: 13 }}>Parcela {p.index}/{total}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ fontSize: 12, color: "var(--ink-soft)" }}>{formatDateShort(p.date)}</span>
                  <span className="mono" style={{ fontSize: 13, fontWeight: 600, color: isPaid ? "var(--income)" : "var(--expense)" }}>{formatBRL(data.parcelaAmount)}</span>
                </div>
              </div>
            );
          })}
        </div>

        {data.itens?.length > 0 && (
          <div className="cdc-card" style={{ marginTop: 22 }}>
            <div style={{ padding: "12px 14px", fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "var(--ink-soft)", borderBottom: "1px solid var(--line)" }}>
              SEUS ITENS NESSA COMPRA
            </div>
            {data.itens.map((it, i) => (
              <div key={i} style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, padding: "10px 14px", borderBottom: "1px dotted var(--line)", fontSize: 13 }}>
                <span>
                  {it.desc}
                  {it.qtd && it.qtd !== 1 ? <span style={{ color: "var(--ink-faint)", marginLeft: 6 }}>x{String(it.qtd).replace(".", ",")}</span> : null}
                </span>
                <span className="mono" style={{ fontWeight: 600 }}>{formatBRL(it.valor)}</span>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 14px", fontSize: 13, fontWeight: 700 }}>
              <span>Total dos seus itens</span>
              <span className="mono">{formatBRL(data.itens.reduce((s, i) => s + i.valor, 0))}</span>
            </div>
          </div>
        )}

        <div style={{ marginTop: 20, textAlign: "center", fontSize: 11, color: "var(--ink-soft)" }}>
          Página somente leitura · Caderno de Contas
        </div>
      </div>
    </div>
  );
}
