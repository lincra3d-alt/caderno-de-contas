import React, { useState, useMemo, useRef, useEffect } from "react";
import { Mic, MicOff, Zap, SlidersHorizontal, CreditCard, CalendarDays, Tag, Repeat, CheckCircle2, Circle } from "lucide-react";
import { parseRapido, criarReconhecimentoVoz } from "../lib/quickParse";
import { formatBRL, formatDateShort } from "../lib/theme";
import { PiggyBank } from "lucide-react";
import BancoLogo from "./BancoLogo";
import { infoBanco } from "../lib/bancos";

const EXEMPLOS = ["almoço 45 no crédito nubank", "mercado 80 no débito itaú", "recebi salário 3200 no itaú", "guardei 200 no cofrinho nubank", "netflix 55,90 fixo", "geladeira 10x 280 no cartão"];

// Lançamento em uma linha: a pessoa escreve ou fala e o app preenche o resto.
export default function QuickEntry({ categories, cartoes, bancos = [], cofrinhos = [], regras, onSave, onDetalhar, autoFocus = false }) {
  const [texto, setTexto] = useState("");
  const [ouvindo, setOuvindo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const reconRef = useRef(null);
  const [vozDisponivel] = useState(() => Boolean(criarReconhecimentoVoz()));
  const [exemplo, setExemplo] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setExemplo((i) => (i + 1) % EXEMPLOS.length), 3500);
    return () => clearInterval(t);
  }, []);

  const r = useMemo(() => (texto.trim() ? parseRapido(texto, { categories, cartoes, bancos, cofrinhos, regras }) : null), [texto, categories, cartoes, bancos, cofrinhos, regras]);
  const cartao = r?.cardId ? cartoes.find((c) => c.id === r.cardId) : null;
  const cofrinho = r?.cofrinhoId ? cofrinhos.find((c) => c.id === r.cofrinhoId) : null;
  const bancoConta = !cartao && r?.banco ? bancos.find((b) => b.key === r.banco) || infoBanco(r.banco) : null;

  function falar() {
    if (ouvindo) {
      reconRef.current?.stop();
      return;
    }
    const rec = criarReconhecimentoVoz();
    if (!rec) return;
    reconRef.current = rec;
    setAviso(null);
    rec.onresult = (ev) => {
      const frase = Array.from(ev.results).map((x) => x[0].transcript).join(" ");
      setTexto(frase);
    };
    rec.onerror = (ev) => {
      setAviso({ ok: false, text: ev.error === "not-allowed" ? "O navegador bloqueou o microfone. Libere o acesso e tente de novo." : "Não entendi. Tente falar de novo." });
    };
    rec.onend = () => setOuvindo(false);
    setOuvindo(true);
    rec.start();
  }

  async function salvar(e) {
    e?.preventDefault();
    if (!r?.valido || salvando) return;
    setSalvando(true);
    const ok = await onSave(r);
    setSalvando(false);
    if (ok) {
      setAviso({ ok: true, text: `${r.type === "receita" ? "Entrada" : "Saída"} "${r.desc}" de ${formatBRL(r.value)} lançada.` });
      setTexto("");
    }
  }

  const chip = (Icon, conteudo, cor) => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 999, background: "var(--paper)", border: "1px solid var(--line)", color: cor || "var(--ink)" }}>
      <Icon size={13} /> {conteudo}
    </span>
  );

  return (
    <form onSubmit={salvar} className="cdc-card" style={{ padding: "18px 20px", marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <span style={{ width: 26, height: 26, borderRadius: 8, background: "var(--teal-soft)", color: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <Zap size={15} />
        </span>
        <h2 className="cdc-section-title">Lançamento rápido</h2>
        <span className="cdc-hide-sm" style={{ fontSize: 12, color: "var(--ink-faint)" }}>escreva ou fale do jeito que você falaria</span>
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <input
          type="text"
          className="cdc-input"
          value={texto}
          autoFocus={autoFocus}
          onChange={(e) => {
            setTexto(e.target.value);
            setAviso(null);
          }}
          placeholder={`Ex: ${EXEMPLOS[exemplo]}`}
          style={{ fontSize: 15, padding: "12px 14px" }}
          aria-label="Lançamento rápido"
        />
        {vozDisponivel && (
          <button
            type="button"
            onClick={falar}
            className="cdc-icon-btn"
            aria-label={ouvindo ? "Parar de ouvir" : "Falar o lançamento"}
            title={ouvindo ? "Parar de ouvir" : "Falar o lançamento"}
            style={{ width: 46, height: 46, flex: "0 0 auto", background: ouvindo ? "var(--expense)" : "var(--surface)", color: ouvindo ? "#fff" : "var(--ink)", borderColor: ouvindo ? "var(--expense)" : undefined }}
          >
            {ouvindo ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}
        <button type="submit" className="cdc-btn-primary" disabled={!r?.valido || salvando} style={{ flex: "0 0 auto", opacity: !r?.valido || salvando ? 0.45 : 1, cursor: !r?.valido ? "default" : "pointer" }}>
          {salvando ? "Salvando..." : "Lançar"}
        </button>
      </div>

      {ouvindo && <div style={{ marginTop: 8, fontSize: 13, color: "var(--expense)", fontWeight: 600 }}>Ouvindo... fale o gasto, o valor e o banco ou cartão.</div>}

      {r && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
          {r.value ? (
            <span className="mono" style={{ fontSize: 15, fontWeight: 700, marginRight: 4, color: r.type === "receita" ? "var(--income)" : "var(--expense)" }}>
              {r.type === "receita" ? "+" : "−"} {formatBRL(r.value)}
            </span>
          ) : (
            <span style={{ fontSize: 12, color: "var(--expense)", fontWeight: 600, marginRight: 4 }}>Falta o valor</span>
          )}
          {r.desc && <strong style={{ fontSize: 13, marginRight: 4 }}>{r.desc}</strong>}
          {r.category && chip(Tag, r.category)}
          {chip(CalendarDays, formatDateShort(r.date))}
          {cartao && chip(CreditCard, cartao.nome)}
          {cofrinho && chip(PiggyBank, `cofrinho ${cofrinho.nome}`, "var(--teal)")}
          {bancoConta && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, padding: "3px 10px 3px 3px", borderRadius: 999, background: "var(--paper)", border: "1px solid var(--line)" }}>
              <BancoLogo banco={bancoConta} size={20} /> {cofrinho ? bancoConta.nome : `conta ${bancoConta.nome}`}
            </span>
          )}
          {r.repeticao === "parcelada" && chip(Repeat, `${r.numParcelas}x de ${formatBRL(r.value || 0)}`)}
          {r.repeticao === "fixa" && chip(Repeat, "todo mês")}
          {r.type === "despesa" && chip(r.jaPago ? CheckCircle2 : Circle, r.jaPago ? "já pago" : "a pagar", r.jaPago ? "var(--income)" : "var(--expense)")}
          <button
            type="button"
            onClick={() => onDetalhar(r)}
            style={{ display: "inline-flex", alignItems: "center", gap: 5, marginLeft: "auto", border: "none", background: "none", cursor: "pointer", color: "var(--teal)", fontSize: 12, fontWeight: 600, padding: 0 }}
          >
            <SlidersHorizontal size={13} /> Ajustar detalhes
          </button>
        </div>
      )}

      {aviso && <div style={{ marginTop: 10, fontSize: 13, color: aviso.ok ? "var(--income)" : "var(--expense)" }}>{aviso.text}</div>}
    </form>
  );
}
