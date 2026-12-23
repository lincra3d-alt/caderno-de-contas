import React, { useEffect, useRef, useState } from "react";
import { X, Camera, FileUp, Upload, QrCode, Loader2, ClipboardPaste, ArrowLeft, ExternalLink } from "lucide-react";
import { acharQR, interpretarQR } from "../lib/qrNota";
import { lerQR, lerFoto, lerDocumento } from "../lib/notaFiscal";
import { interpretarPaginaNFCe } from "../lib/paginaNFCe";

// Câmera para ler a nota: o QR Code é lido sozinho assim que aparece. Também
// dá para tirar foto (lê o texto todo), escolher um arquivo ou importar extrato.
export default function LerNotaDialog({ onClose, onResultado, onImportarExtrato, modoInicial = "camera", linkSefaz = null }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const arquivoRef = useRef(null);
  const fotoRef = useRef(null);
  const ocupadoRef = useRef(false);
  const notaParcialRef = useRef(null);
  const [camera, setCamera] = useState("abrindo"); // abrindo | ligada | indisponivel | negada
  const [lendo, setLendo] = useState(null);
  const [erro, setErro] = useState(null);
  const [outroQR, setOutroQR] = useState(false);
  // "colar": a pessoa copia a página da nota na Sefaz e cola aqui.
  const [modo, setModo] = useState(modoInicial);
  const [colado, setColado] = useState("");
  // QR lido mas a Sefaz recusou a consulta: guarda o que o QR trouxe e pede
  // uma foto dos itens do cupom, sem sair do app.
  const [notaParcial, setNotaParcial] = useState(null);

  function desligar() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    if (modo !== "camera") return undefined;
    setCamera("abrindo");
    let vivo = true;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera("indisponivel");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (!vivo) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCamera("ligada");
      } catch (e) {
        setCamera(e?.name === "NotAllowedError" ? "negada" : "indisponivel");
      }
    })();
    return () => {
      vivo = false;
      desligar();
    };
  }, [modo]);

  // Procura o QR Code no vídeo algumas vezes por segundo.
  useEffect(() => {
    if (camera !== "ligada") return undefined;
    let parar = false;
    const t = setInterval(async () => {
      const v = videoRef.current;
      if (parar || ocupadoRef.current || notaParcialRef.current || !v || v.readyState < 2) return;
      ocupadoRef.current = true;
      try {
        const conteudo = await acharQR(v);
        if (conteudo && !parar) {
          if (interpretarQR(conteudo)) {
            parar = true;
            await concluir((prog) => lerQR(conteudo, prog), "Li o QR Code. Buscando a nota...", true);
            return;
          }
          setOutroQR(true);
        }
      } catch {
        /* tenta no próximo quadro */
      }
      ocupadoRef.current = false;
    }, 350);
    return () => {
      parar = true;
      clearInterval(t);
    };
  }, [camera]); // eslint-disable-line react-hooks/exhaustive-deps

  async function concluir(ler, etapa, fotoSeSefazRecusar = false) {
    ocupadoRef.current = true;
    setErro(null);
    setLendo({ etapa, progresso: 0.1 });
    try {
      let doc = await ler((e, p) => setLendo({ etapa: e, progresso: p }));
      // A Sefaz recusou a consulta automática: em vez de mandar a pessoa
      // para o site dela copiar e colar, pede a foto dos itens do cupom
      // aqui mesmo e junta com os dados que o QR já trouxe.
      if (fotoSeSefazRecusar && doc?.sefazFalhou && !doc.itens?.length) {
        notaParcialRef.current = doc;
        setNotaParcial(doc);
        setLendo(null);
        ocupadoRef.current = false;
        setErro(
          `Li o QR Code${doc.nome ? ` de ${doc.nome}` : ""}. A Sefaz não deixa o app buscar os itens sozinho, mas é rápido: abra a nota no site dela, baixe ou copie a página, volte e traga pra cá que os itens entram certinhos.`
        );
        return;
      }
      if (notaParcial && doc) {
        doc = {
          ...doc,
          nome: notaParcial.nome || doc.nome,
          valor: doc.valor || notaParcial.valor,
          data: notaParcial.data || doc.data,
          url: notaParcial.url,
          chave: notaParcial.chave,
          sefazFalhou: false,
        };
      }
      if (!doc || (!doc.valor && !doc.nome)) {
        setErro("Não consegui ler essa nota. Tente uma foto mais nítida, de frente e com boa luz.");
        setLendo(null);
        ocupadoRef.current = false;
        return;
      }
      desligar();
      onResultado(doc);
    } catch (e) {
      console.error(e);
      setErro(e?.message && /XML/.test(e.message) ? e.message : "Não consegui ler. Confira a internet (na primeira leitura o app baixa o leitor de texto) e tente de novo.");
      setLendo(null);
      ocupadoRef.current = false;
    }
  }

  function tirarFoto() {
    const v = videoRef.current;
    if (camera !== "ligada" || !v?.videoWidth) {
      fotoRef.current?.click();
      return;
    }
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    concluir((prog) => lerFoto(c, prog), "Lendo a foto...");
  }

  function escolheu(ev, foto) {
    const arquivo = ev.target.files?.[0];
    ev.target.value = "";
    if (!arquivo) return;
    concluir((prog) => (foto ? lerFoto(arquivo, prog) : lerDocumento(arquivo, prog)), "Abrindo o arquivo...");
  }

  function usarColado(texto) {
    const doc = interpretarPaginaNFCe(texto);
    if (!doc || (!doc.valor && !doc.itens.length)) {
      setErro("Não reconheci a nota nesse texto. Na página da Sefaz, selecione tudo (desde o nome da loja até a chave de acesso), copie e cole aqui.");
      return;
    }
    setErro(null);
    onResultado({
      ...doc,
      nome: notaParcial?.nome || doc.nome,
      valor: doc.valor || notaParcial?.valor || null,
      data: notaParcial?.data || doc.data,
      url: linkSefaz || notaParcial?.url || null,
      chave: notaParcial?.chave || doc.chave || null,
    });
  }

  async function colarDaAreaDeTransferencia() {
    try {
      const t = await navigator.clipboard.readText();
      setColado(t);
      if (t.trim()) usarColado(t);
    } catch {
      setErro("O navegador não deixou colar sozinho. Toque e segure na caixa abaixo e escolha Colar.");
    }
  }

  const fechar = () => !lendo && onClose();
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && fechar();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const opcao = (Icon, titulo, sub, onClick) => (
    <button
      type="button"
      onClick={onClick}
      disabled={Boolean(lendo)}
      style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "12px 14px", border: "1px solid var(--line)", borderRadius: 12, background: "var(--surface)", cursor: lendo ? "default" : "pointer", textAlign: "left", font: "inherit", color: "inherit", opacity: lendo ? 0.5 : 1 }}
    >
      <span className="cdc-kpi-icon" style={{ background: "var(--teal-soft)", color: "var(--teal)", flex: "0 0 auto" }}>
        <Icon size={17} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ display: "block", fontSize: 14 }}>{titulo}</strong>
        <span style={{ fontSize: 12, color: "var(--ink-soft)" }}>{sub}</span>
      </span>
    </button>
  );

  return (
    <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && fechar()} style={{ zIndex: 120, paddingTop: 32 }}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label="Ler nota ou recibo" style={{ maxWidth: 480 }}>
        <div className="cdc-dialog-head">
          <div>
            <div style={{ fontSize: 17, fontWeight: 700 }}>Ler nota ou recibo</div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>
              {modo === "colar" ? "Copie a página da nota na Sefaz e cole aqui" : "Aponte a câmera para o QR Code da nota"}
            </div>
          </div>
          <button className="cdc-icon-btn" onClick={fechar} aria-label="Fechar" style={{ border: "none" }}>
            <X size={18} />
          </button>
        </div>

        {modo === "colar" ? (
          <div className="cdc-dialog-body" style={{ display: "grid", gap: 10 }}>
            <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, lineHeight: 1.6, color: "var(--ink)" }}>
              <li>
                Abra a nota no site da Sefaz
                {(linkSefaz || notaParcial?.url) && (
                  <a href={linkSefaz || notaParcial.url} target="_blank" rel="noopener noreferrer" style={{ marginLeft: 6, color: "var(--teal)", fontWeight: 600 }}>
                    abrir agora <ExternalLink size={12} style={{ verticalAlign: "-1px" }} />
                  </a>
                )}
              </li>
              <li>Baixe o arquivo da nota, ou selecione tudo e copie: no celular, toque e segure no texto e escolha Selecionar tudo</li>
              <li>Volte aqui e traga o arquivo ou cole o texto</li>
            </ol>
            <button type="button" className="cdc-btn-primary" onClick={colarDaAreaDeTransferencia} style={{ justifyContent: "center" }}>
              <ClipboardPaste size={15} /> Colar a nota copiada
            </button>
            {opcao(FileUp, "Escolher o arquivo baixado", "XML, PDF ou foto da nota baixada da Sefaz", () => arquivoRef.current?.click())}
            <input ref={arquivoRef} type="file" accept="image/*,application/pdf,.pdf,.xml,text/xml,application/xml" onChange={(e) => escolheu(e, false)} style={{ display: "none" }} />
            <textarea
              className="cdc-input"
              rows={5}
              value={colado}
              onChange={(e) => setColado(e.target.value)}
              onPaste={(e) => {
                const t = e.clipboardData?.getData("text") || "";
                if (t.trim()) setTimeout(() => usarColado(t), 0);
              }}
              placeholder="Ou cole aqui o texto da página da nota"
              style={{ fontSize: 12, resize: "vertical" }}
            />
            {colado.trim() && (
              <button type="button" className="cdc-btn-ghost" onClick={() => usarColado(colado)}>
                Ler o texto colado
              </button>
            )}
            {erro && <div style={{ fontSize: 13, color: "var(--expense)" }}>{erro}</div>}
            <button type="button" className="cdc-btn-ghost" onClick={() => { setErro(null); setModo("camera"); }} style={{ justifySelf: "start", fontSize: 12 }}>
              <ArrowLeft size={13} /> Voltar para a câmera
            </button>
          </div>
        ) : (
        <div className="cdc-dialog-body" style={{ display: "grid", gap: 10 }}>
          <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", background: "#111", aspectRatio: "4 / 3", display: camera === "ligada" || camera === "abrindo" ? "block" : "none" }}>
            <video ref={videoRef} playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <div style={{ position: "absolute", inset: "18% 26%", border: "3px solid rgba(255,255,255,0.85)", borderRadius: 16, boxShadow: "0 0 0 2000px rgba(0,0,0,0.25)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 10, textAlign: "center", color: "#fff", fontSize: 13, fontWeight: 600, textShadow: "0 1px 3px rgba(0,0,0,0.6)" }}>
              {camera === "abrindo" ? "Abrindo a câmera..." : lendo ? "" : notaParcial ? "Enquadre os itens do cupom" : outroQR ? "Esse QR Code não é de nota fiscal" : "Procurando o QR Code..."}
            </div>
            {lendo && (
              <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, padding: 20, textAlign: "center" }}>
                <Loader2 size={28} className="cdc-spin" />
                <div style={{ fontSize: 14, fontWeight: 600 }}>{lendo.etapa}</div>
                <div style={{ width: "70%", height: 6, borderRadius: 999, background: "rgba(255,255,255,0.25)", overflow: "hidden" }}>
                  <div style={{ width: `${Math.round((lendo.progresso || 0) * 100)}%`, height: "100%", background: "#fff", transition: "width .3s" }} />
                </div>
              </div>
            )}
          </div>

          {(camera === "negada" || camera === "indisponivel") && (
            <div style={{ fontSize: 13, color: "var(--ink-soft)", background: "var(--paper)", border: "1px solid var(--line)", borderRadius: 12, padding: "10px 12px", lineHeight: 1.5 }}>
              <QrCode size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
              {camera === "negada"
                ? "O navegador bloqueou a câmera. Libere o acesso para ler o QR Code, ou tire uma foto da nota abaixo."
                : "Câmera não disponível aqui. Tire uma foto da nota ou escolha um arquivo."}
              {lendo && <div style={{ marginTop: 6, color: "var(--teal)", fontWeight: 600 }}>{lendo.etapa}</div>}
            </div>
          )}

          {erro && <div style={{ fontSize: 13, color: notaParcial ? "var(--ink)" : "var(--expense)", lineHeight: 1.5 }}>{erro}</div>}

          {notaParcial?.url && (
            <a
              href={notaParcial.url}
              target="_blank"
              rel="noopener noreferrer"
              className="cdc-btn-primary"
              style={{ justifyContent: "center", textDecoration: "none" }}
            >
              <ExternalLink size={15} /> Abrir a nota na Sefaz
            </a>
          )}
          {notaParcial &&
            opcao(ClipboardPaste, "Já baixei ou copiei, trazer pra cá", "Cole a página da Sefaz ou escolha o arquivo baixado", () => {
              desligar();
              setErro(null);
              setModo("colar");
            })}

          {opcao(
            Camera,
            notaParcial ? "Tirar foto dos itens" : "Tirar foto da nota",
            notaParcial ? "Lê os itens do cupom e junta com o QR Code já lido" : "Lê o total, os itens e a forma de pagamento",
            tirarFoto
          )}
          {opcao(FileUp, "Escolher arquivo", "Foto, PDF ou XML da nota fiscal", () => arquivoRef.current?.click())}
          {opcao(ClipboardPaste, "Colar a nota da Sefaz", "Abriu a nota no site da Sefaz? Copie a página e cole aqui", () => {
            desligar();
            setErro(null);
            setModo("colar");
          })}
          {opcao(Upload, "Importar extrato do banco", "Vários lançamentos de uma vez, com arquivo OFX ou CSV", () => {
            desligar();
            onImportarExtrato();
          })}

          <input ref={fotoRef} type="file" accept="image/*" capture="environment" onChange={(e) => escolheu(e, true)} style={{ display: "none" }} />
          <input ref={arquivoRef} type="file" accept="image/*,application/pdf,.pdf,.xml,text/xml,application/xml" onChange={(e) => escolheu(e, false)} style={{ display: "none" }} />
        </div>
        )}
      </div>
    </div>
  );
}
