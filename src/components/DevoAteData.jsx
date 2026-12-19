import React, { useMemo, useState } from "react";
import { X, AlertTriangle, CreditCard, Share2 } from "lucide-react";
import { formatBRL, formatDateShort, formatDateFull, monthLabel } from "../lib/theme";
import { vencimentoDoLancamento, mesDeHoje } from "../lib/fatura";
import { gerarImagemDevo } from "../lib/imagemDevo";

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function ultimoDia(mes) {
  const [y, m] = mes.split("-").map(Number);
  return `${mes}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
}

function diaDoMes(mes, dia) {
  const fim = ultimoDia(mes);
  return `${mes}-${String(Math.min(dia, Number(fim.slice(8)))).padStart(2, "0")}`;
}

// Junta as compras de cada cartão numa linha só por fatura, como no extrato.
function agrupar(lista, cartoes) {
  const linhas = [];
  const faturas = {};
  lista.forEach(({ e, venc }) => {
    const cartao = e.cardId ? cartoes.find((c) => c.id === e.cardId) : null;
    if (!cartao) {
      linhas.push({ id: e.id, nome: e.desc, venc, valor: e.amount, qtd: 1 });
      return;
    }
    const chave = `${cartao.id}|${venc}`;
    if (!faturas[chave]) {
      faturas[chave] = { id: chave, nome: `Fatura ${cartao.nome}`, venc, valor: 0, qtd: 0, cartao: true };
      linhas.push(faturas[chave]);
    }
    faturas[chave].valor += e.amount;
    faturas[chave].qtd += 1;
  });
  return linhas.sort((a, b) => a.venc.localeCompare(b.venc) || b.valor - a.valor);
}

const soma = (l) => l.reduce((s, x) => s + x.valor, 0);

export default function DevoAteData({ entries, cartoes, mesSelecionado, onClose }) {
  const [gerando, setGerando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [imagem, setImagem] = useState(null);
  const [data, setData] = useState(() => (mesSelecionado === mesDeHoje() ? hojeISO() : ultimoDia(mesSelecionado)));
  const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(data);
  const mes = dataValida ? data.slice(0, 7) : mesSelecionado;
  const inicioMes = `${mes}-01`;
  const fimMes = ultimoDia(mes);

  const conta = useMemo(() => {
    const atrasadas = [];
    const doMesAnterior = [];
    const ateData = [];
    const hoje = hojeISO();
    const restoMes = [];
    let pagoAteData = 0;
    entries.forEach((e) => {
      if (e.type !== "despesa") return;
      const venc = vencimentoDoLancamento(e, cartoes);
      const pendente = (e.status || "pago") === "pendente";
      if (!pendente) {
        if (venc >= inicioMes && venc <= data) pagoAteData += e.amount;
        return;
      }
      // Conta de mês anterior só vira atrasada quando o vencimento já passou.
      // Se ainda vai vencer, ela pertence ao mês dela e não entra aqui.
      if (venc < inicioMes) (venc < hoje ? atrasadas : doMesAnterior).push({ e, venc });
      else if (venc <= data) ateData.push({ e, venc });
      else if (venc <= fimMes) restoMes.push({ e, venc });
    });
    return {
      atrasadas: agrupar(atrasadas, cartoes),
      doMesAnterior: agrupar(doMesAnterior, cartoes),
      ateData: agrupar(ateData, cartoes),
      restoMes: agrupar(restoMes, cartoes),
      pagoAteData,
    };
  }, [entries, cartoes, data, inicioMes, fimMes]);

  const totalAtrasadas = soma(conta.atrasadas);
  const totalAteData = soma(conta.ateData);
  const totalRestoMes = soma(conta.restoMes);
  const totalMesAnterior = soma(conta.doMesAnterior);
  const totalDevo = totalAtrasadas + totalAteData;

  // Imagem para mandar no WhatsApp. No celular abre a tela de compartilhar
  // (escolha o WhatsApp); no computador a imagem é baixada para anexar.
  function baixar(arquivo) {
    const url = URL.createObjectURL(arquivo);
    const a = document.createElement("a");
    a.href = url;
    a.download = arquivo.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function compartilharWhats() {
    setAviso("");
    setGerando(true);
    try {
      const item = (l) => ({
        nome: l.nome,
        sub: `vence ${formatDateShort(l.venc)}${l.cartao ? ` · ${l.qtd} ${l.qtd === 1 ? "compra" : "compras"}` : ""}`,
        valor: l.valor,
      });
      const secoes = [];
      if (conta.atrasadas.length) secoes.push({ titulo: "Atrasadas de meses anteriores", total: totalAtrasadas, cor: "#C0472E", itens: conta.atrasadas.map(item) });
      if (conta.ateData.length) secoes.push({ titulo: `Vencem de 01/${mes.slice(5)} até ${formatDateShort(data).slice(0, 5)}`, total: totalAteData, itens: conta.ateData.map(item) });
      const qtd = conta.atrasadas.length + conta.ateData.length;
      const blob = await gerarImagemDevo({
        titulo: `Quanto devo até ${formatDateFull(data)}`,
        total: totalDevo,
        resumo: totalDevo === 0 ? "Tudo em dia" : `${qtd} ${qtd === 1 ? "conta pendente" : "contas pendentes"}${totalAtrasadas > 0 ? `, ${formatBRL(totalAtrasadas)} atrasado` : ""}`,
        secoes,
        rodape: `Gerado em ${formatDateFull(hojeISO())}`,
        formatar: (v) => formatBRL(v).replace(/\u00a0/g, " "),
      });
      const arquivo = new File([blob], `devo-ate-${data}.png`, { type: "image/png" });
      setImagem(arquivo);
      // Celular: abre a tela de compartilhar do aparelho com a imagem.
      const celular = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      if (celular && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
        try {
          await navigator.share({ files: [arquivo] });
          setGerando(false);
          return;
        } catch (err) {
          if (err && err.name === "AbortError") {
            setGerando(false);
            return;
          }
        }
      }
      // Computador: a tela de compartilhar do Windows não copia imagem, então
      // a imagem vai direto para a área de transferência.
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setAviso("Imagem copiada. Abra a conversa e cole com Ctrl+V.");
      } catch {
        baixar(arquivo);
        setAviso("Imagem salva nos downloads. Anexe na conversa.");
      }
    } catch (err) {
      console.error(err);
      setAviso("Não foi possível gerar a imagem agora. Tente de novo.");
    }
    setGerando(false);
  }

  const atalhos = [
    ["Hoje", hojeISO()],
    ["Dia 10", diaDoMes(mes, 10)],
    ["Dia 15", diaDoMes(mes, 15)],
    ["Dia 20", diaDoMes(mes, 20)],
    ["Fim do mês", fimMes],
  ];

  const Lista = ({ linhas }) => (
    <div style={{ borderTop: "1px solid var(--line)", marginTop: 6 }}>
      {linhas.map((l) => (
        <div key={l.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "7px 0", borderBottom: "1px dashed var(--line)", fontSize: 13 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {l.cartao && <CreditCard size={13} style={{ flexShrink: 0, color: "var(--ink-soft)" }} />}
              {l.nome}
            </div>
            <div className="mono" style={{ fontSize: 10, color: "var(--ink-soft)" }}>
              vence {formatDateShort(l.venc)}{l.cartao ? ` · ${l.qtd} ${l.qtd === 1 ? "compra" : "compras"}` : ""}
            </div>
          </div>
          <div className="mono" style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{formatBRL(l.valor)}</div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="cdc-overlay" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label="Quanto devo até a data" style={{ maxWidth: 520 }}>
        <div className="cdc-dialog-head">
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>Quanto devo até a data</div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>
              Contas pendentes que vencem do dia 1 até a data escolhida
            </div>
          </div>
          <button onClick={onClose} className="cdc-icon-btn" aria-label="Fechar" style={{ border: "none" }}>
            <X size={18} />
          </button>
        </div>

        <div className="cdc-dialog-body">
          <label style={{ display: "block", fontSize: 12, color: "var(--ink-soft)", marginBottom: 6 }}>Até o dia</label>
          <input
            type="date"
            value={data}
            onChange={(ev) => setData(ev.target.value)}
            style={{ width: "100%", padding: "10px 12px", border: "1px solid var(--line)", background: "#fff", color: "var(--ink)", fontFamily: "inherit", fontSize: 14, boxSizing: "border-box" }}
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {atalhos.map(([rotulo, valor]) => (
              <button
                key={rotulo}
                onClick={() => setData(valor)}
                className="cdc-btn-ghost"
                style={{ padding: "4px 10px", fontSize: 12, fontWeight: data === valor ? 700 : 400, borderColor: data === valor ? "var(--ink)" : undefined }}
              >
                {rotulo}
              </button>
            ))}
          </div>

          {dataValida && (
            <>
              <div className="cdc-card" style={{ marginTop: 18, padding: "16px 18px", textAlign: "center" }}>
                <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>
                  Devo até {formatDateFull(data)}
                </div>
                <div className="mono" style={{ fontSize: 28, fontWeight: 700, color: totalDevo > 0 ? "var(--expense)" : "var(--income)", marginTop: 4 }}>
                  {formatBRL(totalDevo)}
                </div>
                <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 4 }}>
                  {totalDevo === 0
                    ? "Nada pendente até essa data."
                    : totalAtrasadas > 0
                      ? `${formatBRL(totalAteData)} de ${monthLabel(mes)} + ${formatBRL(totalAtrasadas)} atrasado de meses anteriores`
                      : `${conta.ateData.length} ${conta.ateData.length === 1 ? "conta" : "contas"} de ${monthLabel(mes)}`}
                </div>
              </div>

              <button
                type="button"
                onClick={compartilharWhats}
                disabled={gerando}
                style={{ opacity: gerando ? 0.7 : 1, marginTop: 10, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 14px", border: "none", borderRadius: 10, background: "var(--teal)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
              >
                <Share2 size={16} /> {gerando ? "Gerando imagem..." : "Compartilhar"}
              </button>
              {aviso && (
                <div style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 6, textAlign: "center" }}>
                  {aviso}
                  {imagem && (
                    <>
                      {" "}
                      <button type="button" onClick={() => baixar(imagem)} style={{ border: "none", background: "none", padding: 0, color: "var(--teal)", fontWeight: 600, cursor: "pointer", fontSize: 12, textDecoration: "underline" }}>
                        Baixar imagem
                      </button>
                    </>
                  )}
                </div>
              )}

              {conta.atrasadas.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: "var(--expense)" }}>
                    <AlertTriangle size={14} /> Atrasadas de meses anteriores · {formatBRL(totalAtrasadas)}
                  </div>
                  <Lista linhas={conta.atrasadas} />
                </div>
              )}

              {conta.ateData.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>
                    Vencem de 01/{mes.slice(5)} até {formatDateShort(data).slice(0, 5)} · {formatBRL(totalAteData)}
                  </div>
                  <Lista linhas={conta.ateData} />
                </div>
              )}

              <div className="mono" style={{ marginTop: 16, fontSize: 11, color: "var(--ink-soft)", lineHeight: 1.7 }}>
                <div>já pago no período: {formatBRL(conta.pagoAteData)}</div>
                {conta.doMesAnterior.length > 0 && (
                  <div>
                    fora desta conta: {formatBRL(totalMesAnterior)} de meses anteriores que ainda não venceram ({conta.doMesAnterior.length} {conta.doMesAnterior.length === 1 ? "conta" : "contas"}). Só entram aqui se passarem do vencimento sem pagar.
                  </div>
                )}
                {data < fimMes && (
                  <div>
                    ainda vence depois, até {formatDateShort(fimMes)}: {formatBRL(totalRestoMes)} ({conta.restoMes.length} {conta.restoMes.length === 1 ? "conta" : "contas"})
                  </div>
                )}
                <div>compras no cartão contam pela data de vencimento da fatura</div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
