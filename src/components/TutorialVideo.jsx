import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, MousePointer2 } from "lucide-react";

// Vídeo curto de passo a passo, desenhado com uma tela simulada do app.
// Cada passo tem uma tela (lista de elementos), um elemento em foco para
// onde o cursor anda, e pode clicar ou digitar num campo.
//
// Tipos de elemento:
//   { t: "titulo", txt }                       título da tela
//   { t: "campo", id, rotulo, valor }          campo de texto
//   { t: "botao", id, txt, primario }          botão
//   { t: "seg", id, itens: [...], ativo }      botões lado a lado
//   { t: "check", id, txt, on }                caixa de marcar
//   { t: "card", id, rotulo, valor, sub, cor, escuro }
//   { t: "linha", id, txt, valor, cor, forte } linha de valor
//   { t: "aviso", id, txt, cor }               mensagem
//   { t: "lado", itens: [...] }                elementos na mesma linha

const VEL_DIGITAR = 45;

function Elemento({ el, foco, digitado, cliqueEm, vazios }) {
  const ativo = foco === el.id;
  const anel = ativo ? { boxShadow: "0 0 0 2px var(--teal), 0 0 0 6px rgba(45,139,139,0.18)" } : {};
  const base = { "data-demo": el.id, style: { transition: "box-shadow .25s ease, background .25s ease", borderRadius: 8, ...anel } };
  // Campo que só vai ser digitado num passo seguinte ainda aparece vazio.
  const valorCampo = digitado && digitado.id === el.id ? digitado.txt : vazios && vazios.has(el.id) ? "" : el.valor;

  switch (el.t) {
    case "titulo":
      return <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>{el.txt}</div>;
    case "campo":
      return (
        <div {...base} style={{ ...base.style, flex: el.flex || 1, minWidth: 0 }}>
          {el.rotulo && <div style={{ fontSize: 9, color: "var(--ink-soft)", marginBottom: 2 }}>{el.rotulo}</div>}
          <div style={{ border: `1px solid ${ativo ? "var(--teal)" : "var(--line)"}`, background: "#fff", borderRadius: 7, padding: "5px 8px", fontSize: 11, minHeight: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {valorCampo || <span style={{ color: "var(--ink-faint)" }}>{el.dica || ""}</span>}
            {digitado && digitado.id === el.id && <span className="demo-caret" />}
          </div>
        </div>
      );
    case "botao":
      return (
        <div {...base} style={{ ...base.style, display: "inline-flex", alignSelf: el.esticar ? "stretch" : "flex-start", justifyContent: "center", padding: "6px 11px", fontSize: 11, fontWeight: 700, background: el.primario ? "var(--ink)" : "#fff", color: el.primario ? "var(--paper)" : el.cor || "var(--ink)", border: el.primario ? "none" : "1px solid var(--line)", transform: cliqueEm === el.id ? "scale(0.96)" : "none" }}>
          {el.txt}
        </div>
      );
    case "seg":
      return (
        <div {...base} style={{ ...base.style, display: "flex", border: "1px solid var(--line)", width: "fit-content", maxWidth: "100%", flexWrap: "wrap", background: "#fff" }}>
          {el.itens.map((it) => (
            <span key={it} style={{ padding: "4px 9px", fontSize: 10, fontWeight: 600, background: el.ativo === it ? "var(--ink)" : "transparent", color: el.ativo === it ? "var(--paper)" : "var(--ink-soft)" }}>{it}</span>
          ))}
        </div>
      );
    case "check":
      return (
        <div {...base} style={{ ...base.style, display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, padding: "2px 4px", width: "fit-content" }}>
          <span style={{ width: 13, height: 13, borderRadius: 3, border: "1.5px solid var(--ink)", background: el.on ? "var(--ink)" : "#fff", color: "#fff", fontSize: 9, display: "flex", alignItems: "center", justifyContent: "center" }}>{el.on ? "✓" : ""}</span>
          {el.txt}
        </div>
      );
    case "card":
      return (
        <div {...base} style={{ ...base.style, flex: 1, minWidth: 0, border: "1px solid var(--line)", background: el.escuro ? "var(--ink)" : "#fff", color: el.escuro ? "var(--cream)" : "var(--ink)", padding: "7px 9px" }}>
          <div style={{ fontSize: 9, opacity: 0.75 }}>{el.rotulo}</div>
          <div className="mono" style={{ fontSize: 14, fontWeight: 800, color: el.cor || "inherit" }}>{el.valor}</div>
          {el.sub && <div style={{ fontSize: 9, opacity: 0.7 }}>{el.sub}</div>}
        </div>
      );
    case "linha":
      return (
        <div {...base} style={{ ...base.style, display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11, padding: "4px 6px", background: ativo ? "rgba(45,139,139,0.06)" : "transparent", borderTop: el.forte ? "1px solid var(--line)" : "none", fontWeight: el.forte ? 700 : 400 }}>
          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{el.txt}</span>
          {el.valor && <span className="mono" style={{ fontWeight: 700, color: el.cor || "var(--ink)", whiteSpace: "nowrap" }}>{el.valor}</span>}
        </div>
      );
    case "aviso":
      return (
        <div {...base} style={{ ...base.style, fontSize: 10.5, lineHeight: 1.45, padding: "6px 8px", background: el.cor === "erro" ? "rgba(192,71,46,0.08)" : "rgba(31,138,99,0.09)", color: el.cor === "erro" ? "var(--expense)" : "var(--ink)", border: `1px solid ${el.cor === "erro" ? "rgba(192,71,46,0.3)" : "rgba(31,138,99,0.3)"}` }}>
          {el.txt}
        </div>
      );
    case "lado":
      return (
        <div style={{ display: "flex", gap: 6, alignItems: "flex-end" }}>
          {el.itens.map((x, i) => (
            <Elemento key={x.id || i} el={x} foco={foco} digitado={digitado} cliqueEm={cliqueEm} vazios={vazios} />
          ))}
        </div>
      );
    default:
      return null;
  }
}

export default function TutorialVideo({ video, autoplay = true, altura = 270 }) {
  const passos = video.passos;
  const [i, setI] = useState(0);
  const [tocando, setTocando] = useState(autoplay);
  const [nDig, setNDig] = useState(0);
  const [cliqueEm, setCliqueEm] = useState(null);
  const [cursor, setCursor] = useState({ x: 30, y: 30, visivel: false });
  const [fim, setFim] = useState(false);
  const telaRef = useRef(null);
  const passo = passos[i];

  // Texto que está sendo digitado no campo em foco.
  const alvoDigitar = passo.digitar ? acharCampo(passo.els, passo.digitar) : null;
  const digitado = alvoDigitar ? { id: passo.digitar, txt: (alvoDigitar.valor || "").slice(0, nDig) } : null;
  const vazios = new Set(passos.slice(i + 1).map((p) => p.digitar).filter((d) => d && d !== passo.digitar));

  // Leva o cursor até o elemento em foco.
  useLayoutEffect(() => {
    const tela = telaRef.current;
    if (!tela || !passo.foco) return;
    const alvo = tela.querySelector(`[data-demo="${passo.foco}"]`);
    if (!alvo) return;
    const a = alvo.getBoundingClientRect();
    const t = tela.getBoundingClientRect();
    setCursor({ x: a.left - t.left + Math.min(a.width * 0.7, a.width - 8), y: a.top - t.top + a.height * 0.6, visivel: true });
  }, [i, passo.foco]);

  useEffect(() => {
    if (!tocando) return;
    const timers = [];
    if (passo.digitar && alvoDigitar) {
      const total = (alvoDigitar.valor || "").length;
      if (nDig < total) {
        timers.push(setTimeout(() => setNDig((n) => n + 1), nDig === 0 ? 600 : VEL_DIGITAR));
        return () => timers.forEach(clearTimeout);
      }
    }
    if (passo.clique && cliqueEm !== passo.foco) {
      timers.push(setTimeout(() => setCliqueEm(passo.foco), 750));
    }
    const espera = (passo.dur || 2600) + (passo.clique ? 500 : 0);
    timers.push(
      setTimeout(() => {
        if (i < passos.length - 1) {
          setI(i + 1);
          setNDig(0);
          setCliqueEm(null);
        } else {
          setTocando(false);
          setFim(true);
        }
      }, espera)
    );
    return () => timers.forEach(clearTimeout);
  }, [tocando, i, nDig, cliqueEm]); // eslint-disable-line react-hooks/exhaustive-deps

  function irPara(n) {
    setI(n);
    setNDig(0);
    setCliqueEm(null);
    setFim(false);
  }

  function alternar() {
    if (fim) {
      irPara(0);
      setTocando(true);
      return;
    }
    setTocando((v) => !v);
  }

  // Elemento clicado: mostra o estado "depois do clique" do próximo passo só
  // quando ele chegar; aqui só o brilho do clique.
  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden", background: "#fff" }}>
      <style>{`
        .demo-caret { display: inline-block; width: 1.5px; height: 11px; background: var(--teal); margin-left: 1px; vertical-align: -1px; animation: demoBlink 1s steps(1) infinite; }
        @keyframes demoBlink { 50% { opacity: 0; } }
        @keyframes demoClick { from { transform: translate(-50%, -50%) scale(0.3); opacity: 0.7; } to { transform: translate(-50%, -50%) scale(1.6); opacity: 0; } }
        @keyframes demoIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
      `}</style>

      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", background: "var(--ink)", color: "var(--cream)", fontSize: 10.5 }}>
        <span style={{ display: "flex", gap: 4 }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#E76F51" }} />
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#E9C46A" }} />
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#2A9D8F" }} />
        </span>
        <span style={{ marginLeft: 6, opacity: 0.85 }}>Caderno de Contas · {passo.tela}</span>
      </div>

      <div ref={telaRef} style={{ position: "relative", height: altura, background: "var(--paper)", padding: 12, overflow: "hidden" }}>
        <div key={`${i}`} style={{ display: "flex", flexDirection: "column", gap: 7, animation: passo.novaTela ? "demoIn .35s ease" : "none" }}>
          {passo.els.map((el, k) => (
            <Elemento key={el.id || k} el={el} foco={passo.foco} digitado={digitado} cliqueEm={cliqueEm} vazios={vazios} />
          ))}
        </div>

        {cursor.visivel && (
          <div style={{ position: "absolute", left: cursor.x, top: cursor.y, transition: "left .6s cubic-bezier(.4,0,.2,1), top .6s cubic-bezier(.4,0,.2,1)", pointerEvents: "none", zIndex: 3 }}>
            {cliqueEm && cliqueEm === passo.foco && (
              <span key={`c${i}`} style={{ position: "absolute", left: 2, top: 2, width: 26, height: 26, borderRadius: "50%", background: "var(--teal)", animation: "demoClick .6s ease-out forwards" }} />
            )}
            <MousePointer2 size={18} fill="#fff" color="var(--ink)" style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,.3))" }} />
          </div>
        )}
      </div>

      <div style={{ padding: "9px 12px", borderTop: "1px solid var(--line)", background: "#fff" }}>
        <div style={{ fontSize: 13, lineHeight: 1.45, minHeight: 38 }}>
          <strong style={{ color: "var(--teal)" }}>Passo {i + 1} de {passos.length}.</strong> {passo.legenda}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
          <button
            type="button"
            onClick={alternar}
            aria-label={fim ? "Ver de novo" : tocando ? "Pausar" : "Tocar"}
            style={{ width: 30, height: 30, borderRadius: "50%", border: "none", background: "var(--ink)", color: "var(--paper)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
          >
            {fim ? <RotateCcw size={14} /> : tocando ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <div style={{ flex: 1, display: "flex", gap: 3 }}>
            {passos.map((_, k) => (
              <button
                key={k}
                type="button"
                onClick={() => irPara(k)}
                aria-label={`Ir para o passo ${k + 1}`}
                style={{ flex: 1, height: 5, border: "none", padding: 0, borderRadius: 3, cursor: "pointer", background: k < i || (k === i && fim) ? "var(--teal)" : k === i ? "rgba(45,139,139,0.45)" : "var(--line)" }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function acharCampo(els, id) {
  for (const el of els) {
    if (el.id === id) return el;
    if (el.t === "lado") {
      const x = acharCampo(el.itens, id);
      if (x) return x;
    }
  }
  return null;
}
