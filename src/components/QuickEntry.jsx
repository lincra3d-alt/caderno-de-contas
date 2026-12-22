import React, { useState, useMemo, useRef, useEffect } from "react";
import { Mic, MicOff, Zap, ScanText, Loader2, Users, SlidersHorizontal, CreditCard, CalendarDays, Tag, Repeat, CheckCircle2, Circle } from "lucide-react";
import { parseRapido, criarReconhecimentoVoz } from "../lib/quickParse";
import { formatBRL, formatDateShort, monthLabel } from "../lib/theme";
import { faturaPrevista } from "../lib/fatura";
import { PiggyBank } from "lucide-react";
import BancoLogo from "./BancoLogo";
import { infoBanco } from "../lib/bancos";
import { lerDocumento, fraseDoDocumento } from "../lib/notaFiscal";

const EXEMPLOS = ["almoço 45 no crédito nubank", "geladeira 280 parcela 5 de 10 nubank", "mercado 80 no débito itaú", "recebi salário 3200 no itaú", "guardei 200 no cofrinho nubank", "netflix 55,90 fixo", "geladeira 10x 280 no cartão"];

// Lançamento em uma linha: a pessoa escreve ou fala e o app preenche o resto.
export default function QuickEntry({ categories, cartoes, bancos = [], cofrinhos = [], regras, onSave, onDetalhar, autoFocus = false }) {
  const [texto, setTexto] = useState("");
  const [ouvindo, setOuvindo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const reconRef = useRef(null);
  const [vozDisponivel] = useState(() => Boolean(criarReconhecimentoVoz()));
  const [exemplo, setExemplo] = useState(0);
  // Quando o fechamento empurra a compra para a fatura seguinte, a pessoa pode
  // trazer de volta para a fatura do mês da data com um toque.
  const [usarMesDaData, setUsarMesDaData] = useState(false);
  // Leitura de nota fiscal, cupom ou recibo (foto, PDF ou XML).
  const arquivoRef = useRef(null);
  const inputRef = useRef(null);
  const [lendo, setLendo] = useState(null);
  // Itens da última nota lida, para separar na divisão da compra.
  const [itensNota, setItensNota] = useState([]);

  useEffect(() => {
    const t = setInterval(() => setExemplo((i) => (i + 1) % EXEMPLOS.length), 3500);
    return () => clearInterval(t);
  }, []);

  const r = useMemo(() => (texto.trim() ? parseRapido(texto, { categories, cartoes, bancos, cofrinhos, regras }) : null), [texto, categories, cartoes, bancos, cofrinhos, regras]);
  const cartao = r?.cardId ? cartoes.find((c) => c.id === r.cardId) : null;
  const cofrinho = r?.cofrinhoId ? cofrinhos.find((c) => c.id === r.cofrinhoId) : null;
  const bancoConta = !cartao && r?.banco ? bancos.find((b) => b.key === r.banco) || infoBanco(r.banco) : null;
  const faturaAuto = r && cartao ? faturaPrevista(r.date, r.repeticao, cartao) : null;
  const empurrada = Boolean(faturaAuto && r.repeticao === "unica" && faturaAuto !== r.date.slice(0, 7));
  const faturaFinal = faturaAuto ? (empurrada && usarMesDaData ? r.date.slice(0, 7) : faturaAuto) : null;

  useEffect(() => {
    if (!empurrada) setUsarMesDaData(false);
  }, [empurrada]);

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

  async function lerArquivo(ev) {
    const arquivo = ev.target.files?.[0];
    ev.target.value = "";
    if (!arquivo || lendo) return;
    setAviso(null);
    setLendo({ etapa: "Abrindo o arquivo...", progresso: 0 });
    try {
      const doc = await lerDocumento(arquivo, (etapa, progresso) => setLendo({ etapa, progresso }));
      if (!doc.valor && !doc.nome) {
        setAviso({ ok: false, text: "Não consegui ler esse documento. Tente uma foto mais nítida, de frente e com boa luz." });
        return;
      }
      setTexto(fraseDoDocumento(doc));
      setItensNota(doc.itens || []);
      setAviso({
        ok: true,
        info: true,
        text: doc.valor
          ? `Lido ${doc.tipoDoc === "recibo" ? "do recibo" : "da nota"}. Confira o nome, o valor e a forma de pagamento antes de lançar.`
          : "Não achei o valor total. Digite o valor na frase antes de lançar.",
      });
      setTimeout(() => inputRef.current?.focus(), 0);
    } catch (err) {
      console.error(err);
      setAviso({ ok: false, text: err?.message && /XML/.test(err.message) ? err.message : "Não consegui ler esse arquivo. Confira a internet (na primeira leitura o app baixa o leitor de texto) e tente de novo." });
    } finally {
      setLendo(null);
    }
  }

  async function salvar(e) {
    e?.preventDefault();
    if (!r?.valido || salvando) return;
    setSalvando(true);
    const ok = await onSave(faturaFinal ? { ...r, faturaMes: faturaFinal } : r);
    setSalvando(false);
    if (ok) {
      setAviso({ ok: true, text: `${r.type === "receita" ? "Entrada" : "Saída"} "${r.desc}" de ${formatBRL(r.value)} lançada.` });
      setTexto("");
      setItensNota([]);
      setUsarMesDaData(false);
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
          ref={inputRef}
          autoFocus={autoFocus}
          onChange={(e) => {
            setTexto(e.target.value);
            if (!e.target.value.trim()) setItensNota([]);
            setAviso(null);
          }}
          placeholder={`Ex: ${EXEMPLOS[exemplo]}`}
          style={{ fontSize: 15, padding: "12px 14px" }}
          aria-label="Lançamento rápido"
        />
        <input ref={arquivoRef} type="file" accept="image/*,application/pdf,.pdf,.xml,text/xml,application/xml" onChange={lerArquivo} style={{ display: "none" }} />
        <button
          type="button"
          onClick={() => arquivoRef.current?.click()}
          disabled={Boolean(lendo)}
          className="cdc-icon-btn"
          aria-label="Ler nota fiscal ou recibo"
          title="Ler nota fiscal ou recibo (foto, PDF ou XML)"
          style={{ width: 46, height: 46, flex: "0 0 auto", color: lendo ? "var(--teal)" : "var(--ink)" }}
        >
          {lendo ? <Loader2 size={18} className="cdc-spin" /> : <ScanText size={18} />}
        </button>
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

      {lendo && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 13, color: "var(--teal)", fontWeight: 600, marginBottom: 6 }}>{lendo.etapa}</div>
          <div style={{ height: 6, borderRadius: 999, background: "var(--paper)", border: "1px solid var(--line)", overflow: "hidden" }}>
            <div style={{ width: `${Math.round((lendo.progresso || 0) * 100)}%`, height: "100%", background: "var(--teal)", transition: "width .3s" }} />
          </div>
        </div>
      )}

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
          {cartao && chip(CreditCard, `${cartao.nome} · fatura ${monthLabel(faturaFinal)}`, empurrada && !usarMesDaData ? "var(--gold)" : undefined)}
          {cofrinho && chip(PiggyBank, `cofrinho ${cofrinho.nome}`, "var(--teal)")}
          {bancoConta && (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, padding: "3px 10px 3px 3px", borderRadius: 999, background: "var(--paper)", border: "1px solid var(--line)" }}>
              <BancoLogo banco={bancoConta} size={20} /> {cofrinho ? bancoConta.nome : `conta ${bancoConta.nome}`}
            </span>
          )}
          {r.repeticao === "parcelada" &&
            chip(Repeat, r.parcelaAtual > 1 ? `parcelas ${r.parcelaAtual} a ${r.numParcelas} de ${formatBRL(r.value || 0)}` : `${r.numParcelas}x de ${formatBRL(r.value || 0)}`)}
          {r.repeticao === "fixa" && chip(Repeat, "todo mês")}
          {r.type === "despesa" && chip(r.jaPago ? CheckCircle2 : Circle, r.jaPago ? "já pago" : "a pagar", r.jaPago ? "var(--income)" : "var(--expense)")}
          {r.type === "despesa" && r.repeticao === "unica" && (
            <button
              type="button"
              onClick={() => onDetalhar(r, { itens: itensNota, dividir: true })}
              style={{ display: "inline-flex", alignItems: "center", gap: 5, marginLeft: "auto", border: "none", background: "none", cursor: "pointer", color: "var(--teal)", fontSize: 12, fontWeight: 600, padding: 0 }}
              title={itensNota.length ? "Separar os itens da nota entre você e outras pessoas" : "Parte da compra é de outra pessoa"}
            >
              <Users size={13} /> Dividir{itensNota.length ? ` ${itensNota.length} itens` : " com alguém"}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDetalhar(r, { itens: itensNota })}
            style={{ display: "inline-flex", alignItems: "center", gap: 5, marginLeft: r.type === "despesa" && r.repeticao === "unica" ? 12 : "auto", border: "none", background: "none", cursor: "pointer", color: "var(--teal)", fontSize: 12, fontWeight: 600, padding: 0 }}
          >
            <SlidersHorizontal size={13} /> Ajustar detalhes
          </button>
        </div>
      )}

      {r && empurrada && (
        <div style={{ marginTop: 8, fontSize: 12, color: "var(--ink-soft)", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span>
            {usarMesDaData
              ? `Vai na fatura de ${monthLabel(faturaFinal)}, como você escolheu.`
              : `Depois do fechamento do ${cartao.nome} (dia ${cartao.diaFechamento}), por isso vai para a fatura de ${monthLabel(faturaAuto)}.`}
          </span>
          <button
            type="button"
            onClick={() => setUsarMesDaData((v) => !v)}
            style={{ border: "none", background: "none", padding: 0, cursor: "pointer", color: "var(--teal)", fontSize: 12, fontWeight: 600 }}
          >
            {usarMesDaData ? `Voltar para ${monthLabel(faturaAuto)}` : `Lançar na fatura de ${monthLabel(r.date.slice(0, 7))}`}
          </button>
        </div>
      )}

      {aviso && <div style={{ marginTop: 10, fontSize: 13, color: aviso.info ? "var(--ink-soft)" : aviso.ok ? "var(--income)" : "var(--expense)" }}>{aviso.text}</div>}
    </form>
  );
}
