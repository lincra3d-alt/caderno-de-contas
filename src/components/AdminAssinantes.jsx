import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Ban, CalendarPlus, CheckCircle2, Search, ShieldCheck, Unlock, Users, Wallet } from "lucide-react";
import { collection, doc, onSnapshot, Timestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { PRECO_ANUAL, PRECO_MENSAL, formatarData, paraData, statusAssinatura } from "../lib/assinatura";
import { formatBRL, globalStyle, theme } from "../lib/theme";

const STATUS = {
  teste: { label: "Em teste", cor: "var(--teal)", fundo: "var(--teal-soft)" },
  pagante: { label: "Pagante", cor: "var(--income)", fundo: "var(--income-soft)" },
  vencido: { label: "Vencido", cor: "var(--expense)", fundo: "var(--expense-soft)" },
  bloqueado: { label: "Bloqueado", cor: "#fff", fundo: "var(--expense)" },
};

export default function AdminAssinantes() {
  const [assinantes, setAssinantes] = useState([]);
  const [busca, setBusca] = useState("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(null);

  useEffect(() => {
    return onSnapshot(
      collection(db, "assinantes"),
      (snap) => {
        setAssinantes(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setErro("Não foi possível carregar os assinantes. Confira se as regras do Firestore já foram publicadas.");
        setLoading(false);
      }
    );
  }, []);

  const ordenados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return [...assinantes]
      .filter((a) => !termo || `${a.nome || ""} ${a.email || ""}`.toLowerCase().includes(termo))
      .sort((a, b) => (paraData(b.criadoEm)?.getTime() || 0) - (paraData(a.criadoEm)?.getTime() || 0));
  }, [assinantes, busca]);

  const totais = useMemo(() => {
    const contagem = { teste: 0, pagante: 0, vencido: 0, bloqueado: 0 };
    let receitaMensalEstimada = 0;
    assinantes.forEach((a) => {
      const status = statusAssinatura(a);
      if (contagem[status] !== undefined) contagem[status] += 1;
      if (status === "pagante") {
        receitaMensalEstimada += a.plano === "anual" ? PRECO_ANUAL / 12 : PRECO_MENSAL;
      }
    });
    return { ...contagem, receitaMensalEstimada };
  }, [assinantes]);

  async function liberar(assinante, dias) {
    setSalvando(assinante.id);
    setErro(null);
    try {
      const agora = new Date();
      const pagoAteAtual = paraData(assinante.pagoAte);
      const base = pagoAteAtual && pagoAteAtual > agora ? pagoAteAtual : agora;
      const novoPagoAte = new Date(base.getTime() + dias * 24 * 60 * 60 * 1000);
      await updateDoc(doc(db, "assinantes", assinante.id), {
        pagoAte: Timestamp.fromDate(novoPagoAte),
        plano: dias >= 365 ? "anual" : "mensal",
        bloqueado: false,
      });
    } catch (err) {
      console.error(err);
      setErro("Não foi possível liberar o acesso. Confira as regras do Firestore.");
    } finally {
      setSalvando(null);
    }
  }

  async function alternarBloqueio(assinante) {
    setSalvando(assinante.id);
    setErro(null);
    try {
      await updateDoc(doc(db, "assinantes", assinante.id), { bloqueado: !assinante.bloqueado });
    } catch (err) {
      console.error(err);
      setErro("Não foi possível alterar o bloqueio. Confira as regras do Firestore.");
    } finally {
      setSalvando(null);
    }
  }

  const cards = [
    { label: "Em teste", valor: totais.teste, Icon: Users },
    { label: "Pagantes", valor: totais.pagante, Icon: CheckCircle2 },
    { label: "Vencidos", valor: totais.vencido, Icon: Ban },
    { label: "Receita mensal estimada", valor: formatBRL(totais.receitaMensalEstimada), Icon: Wallet },
  ];

  return (
    <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", color: "var(--ink)", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif" }}>
      <style>{globalStyle}</style>
      <header style={{ background: "var(--ink)", color: "var(--cream)", padding: "22px 0" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <a href="/" style={{ color: "var(--seafoam)", display: "inline-flex", alignItems: "center", gap: 7, textDecoration: "none", fontWeight: 600, fontSize: 14 }}>
            <ArrowLeft size={17} /> Voltar ao caderno
          </a>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <ShieldCheck size={24} color="var(--seafoam)" />
            <div>
              <h1 style={{ fontSize: 24, margin: 0, letterSpacing: "-0.02em" }}>Administrador</h1>
              <div style={{ color: "rgba(241,250,238,0.65)", fontSize: 13 }}>Assinantes, liberações e bloqueios</div>
            </div>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 24px 64px" }}>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14, marginBottom: 22 }}>
          {cards.map(({ label, valor, Icon }) => (
            <article key={label} className="cdc-card" style={{ padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--ink-soft)", fontSize: 13, fontWeight: 600 }}>
                {label}<Icon size={18} color="var(--teal)" />
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{valor}</div>
            </article>
          ))}
        </section>

        <section className="cdc-card" style={{ padding: 20 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: 18, margin: 0 }}>Assinantes</h2>
              <div style={{ color: "var(--ink-soft)", fontSize: 13, marginTop: 3 }}>{assinantes.length} cadastrado(s) no total</div>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 280px", maxWidth: 420 }}>
              <Search size={17} color="var(--ink-faint)" />
              <input className="cdc-input" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou e-mail" />
            </label>
          </div>

          {erro && <div style={{ background: "var(--expense-soft)", color: "var(--expense)", borderRadius: 10, padding: "12px 14px", marginBottom: 14, fontSize: 14 }}>{erro}</div>}
          {loading ? (
            <p style={{ color: "var(--ink-soft)" }}>Carregando assinantes...</p>
          ) : ordenados.length === 0 ? (
            <p style={{ color: "var(--ink-soft)" }}>Nenhum assinante encontrado.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900, fontSize: 13 }}>
                <thead>
                  <tr style={{ color: "var(--ink-faint)", textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                    <th style={{ padding: "10px 8px" }}>Assinante</th>
                    <th style={{ padding: "10px 8px" }}>Cadastro</th>
                    <th style={{ padding: "10px 8px" }}>Fim do teste</th>
                    <th style={{ padding: "10px 8px" }}>Pago até</th>
                    <th style={{ padding: "10px 8px" }}>Plano</th>
                    <th style={{ padding: "10px 8px" }}>Status</th>
                    <th style={{ padding: "10px 8px", textAlign: "right" }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {ordenados.map((a) => {
                    const status = statusAssinatura(a);
                    const visual = STATUS[status] || STATUS.vencido;
                    const ocupado = salvando === a.id;
                    return (
                      <tr key={a.id} style={{ borderBottom: "1px solid var(--line)" }}>
                        <td style={{ padding: "13px 8px" }}>
                          <div style={{ fontWeight: 700 }}>{a.nome || "Sem nome"}</div>
                          <div style={{ color: "var(--ink-soft)", marginTop: 2 }}>{a.email || "Sem e-mail"}</div>
                        </td>
                        <td style={{ padding: "13px 8px" }}>{formatarData(a.criadoEm)}</td>
                        <td style={{ padding: "13px 8px" }}>{formatarData(a.testeAte)}</td>
                        <td style={{ padding: "13px 8px", fontWeight: 700 }}>{formatarData(a.pagoAte)}</td>
                        <td style={{ padding: "13px 8px", textTransform: "capitalize" }}>{a.plano || "teste"}</td>
                        <td style={{ padding: "13px 8px" }}>
                          <span style={{ display: "inline-flex", borderRadius: 999, padding: "4px 9px", fontWeight: 700, color: visual.cor, background: visual.fundo }}>{visual.label}</span>
                        </td>
                        <td style={{ padding: "13px 8px" }}>
                          <div style={{ display: "flex", gap: 7, justifyContent: "flex-end", flexWrap: "wrap" }}>
                            <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => liberar(a, 30)}>
                              <CalendarPlus size={15} /> +30 dias
                            </button>
                            <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => liberar(a, 365)}>
                              <CalendarPlus size={15} /> +365 dias
                            </button>
                            <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => alternarBloqueio(a)} style={{ color: a.bloqueado ? "var(--income)" : "var(--expense)" }}>
                              {a.bloqueado ? <Unlock size={15} /> : <Ban size={15} />} {a.bloqueado ? "Desbloquear" : "Bloquear"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
