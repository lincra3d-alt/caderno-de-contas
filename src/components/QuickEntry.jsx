import React, { useState, useMemo, useRef, useEffect } from "react";
import { Mic, MicOff, Zap, Camera, Users, ExternalLink, SlidersHorizontal, CreditCard, CalendarDays, Tag, Repeat, CheckCircle2, Circle } from "lucide-react";
import { parseRapido, criarReconhecimentoVoz, sugerirCategoria } from "../lib/quickParse";
import { formatBRL, formatDateShort, monthLabel } from "../lib/theme";
import { faturaPrevista } from "../lib/fatura";
import { PiggyBank } from "lucide-react";
import BancoLogo from "./BancoLogo";
import { infoBanco } from "../lib/bancos";
import { fraseDoDocumento } from "../lib/notaFiscal";
import { pistaDaAtividade } from "../lib/qrNota";
import LerNotaDialog from "./LerNotaDialog";
import { AvisoSomenteLeitura, TEXTO_NADA_SALVO_SOMENTE_LEITURA, barrarEnvioSomenteLeitura, useSomenteLeitura } from "./SomenteLeitura";

const EXEMPLOS = ["almoço 45 no crédito nubank", "geladeira 280 parcela 5 de 10 nubank", "mercado 80 no débito itaú", "recebi salário 3200 no itaú", "guardei 200 no cofrinho nubank", "netflix 55,90 fixo", "geladeira 10x 280 no cartão"];

// Lançamento em uma linha: a pessoa escreve ou fala e o app preenche o resto.
export default function QuickEntry({ categories, cartoes, bancos = [], cofrinhos = [], regras, onSave, onDetalhar, onImportarExtrato, autoFocus = false }) {
  const somenteLeitura = useSomenteLeitura();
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
  // Leitura de nota fiscal, cupom ou recibo (QR Code, foto, PDF ou XML).
  const inputRef = useRef(null);
  const [lerNotaAberto, setLerNotaAberto] = useState(false);
  // Categoria sugerida pela atividade da loja (vinda do CNPJ da nota).
  const [categoriaDaLoja, setCategoriaDaLoja] = useState(null);
  // Última nota lida: itens (para a divisão e para guardar na compra), link
  // da Sefaz e taxas. Some quando a frase é apagada ou lançada.
  const [nota, setNota] = useState(null);
  const itensNota = nota?.itens || [];
  const [notaDialogo, setNotaDialogo] = useState("camera");

  useEffect(() => {
    const t = setInterval(() => setExemplo((i) => (i + 1) % EXEMPLOS.length), 3500);
    return () => clearInterval(t);
  }, []);

  const r = useMemo(() => {
    if (!texto.trim()) return null;
    const lido = parseRapido(texto, { categories, cartoes, bancos, cofrinhos, regras });
    if (categoriaDaLoja && lido.type === "despesa" && (!lido.category || lido.category === "Outros")) return { ...lido, category: categoriaDaLoja };
    return lido;
  }, [texto, categories, cartoes, bancos, cofrinhos, regras, categoriaDaLoja]);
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

  // Nota lida vai direto para o formulário completo, já preenchido: no
  // lançamento rápido os itens e a divisão ficavam embolados.
  function aplicarNota(doc) {
    setLerNotaAberto(false);
    setTexto("");
    setNota(null);
    setCategoriaDaLoja(null);
    setAviso(null);
    const lido = parseRapido(fraseDoDocumento(doc), { categories, cartoes, bancos, cofrinhos, regras });
    // Categoria pelos itens da nota (e pela atividade da loja, quando o QR
    // traz): nota de restaurante com peixe, suco e sobremesa é alimentação,
    // nunca a categoria padrão que sobrou do nome da loja.
    const pista = [pistaDaAtividade(doc.atividade), ...(doc.itens || []).map((i) => i.desc)].filter(Boolean).join(" ");
    const categoria = pista ? sugerirCategoria(pista, categories, regras) : null;
    onDetalhar(
      {
        ...lido,
        desc: doc.nome || lido.desc || "Compra",
        value: doc.valor || lido.value || 0,
        // Data da emissão da nota, não a do dia em que ela foi importada.
        date: doc.data || lido.date,
        type: "despesa",
        repeticao: "unica",
        // Nota fiscal emitida já foi paga (Pix, débito, dinheiro...). A
        // escolha da conta/cartão continua no formulário; se a pessoa
        // escolher cartão, o lançamento segue a regra da fatura.
        jaPago: true,
        ...(categoria ? { category: categoria } : {}),
      },
      {
        itens: doc.itens || [],
        url: doc.url || null,
        chave: doc.chave || null,
        outrasDespesas: doc.outrasDespesas || 0,
        descontos: doc.descontos || 0,
        pagamento: doc.pagamento || null,
        // Com itens lidos, a divisão já abre mostrando os itens para marcar.
        dividir: Boolean(doc.itens?.length),
      }
    );
  }

  // Troca a forma de pagamento no fim da frase lida da nota.
  function trocarPagamento(trecho) {
    const base = texto.replace(/\s+(no|na|em)\s+(cr[eé]dito|d[eé]bito|pix|dinheiro|cart[aã]o)\b.*$/i, "").trim();
    setTexto(`${base} ${trecho}`);
  }

  async function salvar(e) {
    if (barrarEnvioSomenteLeitura(e, somenteLeitura, () => setAviso({ ok: false, text: TEXTO_NADA_SALVO_SOMENTE_LEITURA }))) return;
    if (!r?.valido || salvando) return;
    setSalvando(true);
    const comNota = nota ? { ...r, nota } : r;
    const ok = await onSave(faturaFinal ? { ...comNota, faturaMes: faturaFinal } : comNota);
    setSalvando(false);
    if (ok) {
      setAviso({ ok: true, text: `${r.type === "receita" ? "Entrada" : "Saída"} "${r.desc}" de ${formatBRL(r.value)} lançada.` });
      setTexto("");
      setNota(null);
      setCategoriaDaLoja(null);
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
      <fieldset disabled={somenteLeitura} style={{ border: "none", margin: 0, padding: 0, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <span style={{ width: 26, height: 26, borderRadius: 8, background: "var(--teal-soft)", color: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <Zap size={15} />
        </span>
        <h2 className="cdc-section-title">Lançamento rápido</h2>
        <span className="cdc-hide-sm" style={{ fontSize: 12, color: "var(--ink-faint)" }}>{somenteLeitura ? "modo só leitura, escolha um plano ou resgate um código para voltar a lançar" : "escreva ou fale do jeito que você falaria"}</span>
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
            if (!e.target.value.trim()) {
              setNota(null);
              setCategoriaDaLoja(null);
            }
            setAviso(null);
          }}
          placeholder={`Ex: ${EXEMPLOS[exemplo]}`}
          style={{ fontSize: 15, padding: "12px 14px" }}
          aria-label="Lançamento rápido"
        />
        <button
          type="button"
          onClick={() => {
            setNotaDialogo("camera");
            setLerNotaAberto(true);
          }}
          className="cdc-icon-btn"
          aria-label="Ler nota fiscal ou recibo"
          title="Ler nota fiscal ou recibo: QR Code, foto, arquivo ou extrato"
          style={{ width: 46, height: 46, flex: "0 0 auto" }}
        >
          <Camera size={18} />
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
              onClick={() => onDetalhar(r, { ...nota, itens: itensNota, dividir: true })}
              style={{ display: "inline-flex", alignItems: "center", gap: 5, marginLeft: "auto", border: "none", background: "none", cursor: "pointer", color: "var(--teal)", fontSize: 12, fontWeight: 600, padding: 0 }}
              title={itensNota.length ? "Separar os itens da nota entre você e outras pessoas" : "Parte da compra é de outra pessoa"}
            >
              <Users size={13} /> Dividir{itensNota.length ? ` ${itensNota.length} itens` : " com alguém"}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDetalhar(r, { ...nota, itens: itensNota })}
            style={{ display: "inline-flex", alignItems: "center", gap: 5, marginLeft: r.type === "despesa" && r.repeticao === "unica" ? 12 : "auto", border: "none", background: "none", cursor: "pointer", color: "var(--teal)", fontSize: 12, fontWeight: 600, padding: 0 }}
          >
            <SlidersHorizontal size={13} /> Ajustar detalhes
          </button>
        </div>
      )}

      {r && nota && r.type === "despesa" && cartoes.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
          <span style={{ fontSize: 12, color: "var(--ink-soft)", fontWeight: 600, marginRight: 2 }}>Pagou com:</span>
          {cartoes.map((c) => {
            const ativo = r.cardId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => trocarPagamento(`no crédito ${c.nome}`)}
                style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 999, cursor: "pointer", background: ativo ? "var(--teal-soft)" : "var(--surface)", border: `1px solid ${ativo ? "var(--teal)" : "var(--line-strong)"}`, color: ativo ? "var(--teal)" : "var(--ink)" }}
              >
                <CreditCard size={12} /> {c.nome}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => trocarPagamento("no débito")}
            style={{ fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 999, cursor: "pointer", background: !r.cardId ? "var(--teal-soft)" : "var(--surface)", border: `1px solid ${!r.cardId ? "var(--teal)" : "var(--line-strong)"}`, color: !r.cardId ? "var(--teal)" : "var(--ink)" }}
          >
            Débito, pix ou dinheiro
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

      {aviso && (somenteLeitura || aviso.text !== TEXTO_NADA_SALVO_SOMENTE_LEITURA) && (
        <div style={{ marginTop: 10, fontSize: 13, color: aviso.info ? "var(--ink-soft)" : aviso.ok ? "var(--income)" : "var(--expense)" }}>
          {aviso.text}
          {aviso.link && (
            <a href={aviso.link} target="_blank" rel="noopener noreferrer" style={{ marginLeft: 8, color: "var(--teal)", fontWeight: 600, whiteSpace: "nowrap" }}>
              Ver a nota na Sefaz <ExternalLink size={12} style={{ verticalAlign: "-1px" }} />
            </a>
          )}
          {aviso.colar && (
            <button
              type="button"
              onClick={() => {
                setNotaDialogo("colar");
                setLerNotaAberto(true);
              }}
              style={{ marginLeft: 10, border: "none", background: "none", padding: 0, cursor: "pointer", color: "var(--teal)", fontWeight: 600, fontSize: 13 }}
            >
              Colar da Sefaz
            </button>
          )}
        </div>
      )}

      {lerNotaAberto && (
        <LerNotaDialog
          onClose={() => setLerNotaAberto(false)}
          onResultado={aplicarNota}
          modoInicial={notaDialogo}
          linkSefaz={nota?.url || null}
          onImportarExtrato={() => {
            setLerNotaAberto(false);
            onImportarExtrato?.();
          }}
        />
      )}
      </fieldset>
      <AvisoSomenteLeitura visivel={somenteLeitura && Boolean(texto.trim())} />
    </form>
  );
}
