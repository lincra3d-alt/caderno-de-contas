// QR Code da NFC-e (e do CF-e SAT). O QR traz a chave de acesso da nota, de
// onde sai o CNPJ da loja e o mês da compra. Em alguns formatos (nota emitida
// sem internet, SAT e o modelo antigo) ele também traz o valor e o dia.
// O nome da loja vem do CNPJ, pela consulta pública da BrasilAPI.

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function dataDaChave(chave, dia) {
  const aa = chave.slice(2, 4);
  const mm = chave.slice(4, 6);
  const mes = `20${aa}-${mm}`;
  if (dia) return `${mes}-${String(dia).padStart(2, "0")}`;
  // Sem o dia, vale hoje quando o mês é o atual (quem lê o QR costuma estar
  // com a nota na mão); senão, o primeiro dia do mês da nota.
  return hoje().startsWith(mes) ? hoje() : `${mes}-01`;
}

function hexParaTexto(hex) {
  try {
    return hex.match(/.{2}/g).map((h) => String.fromCharCode(parseInt(h, 16))).join("");
  } catch {
    return "";
  }
}

// Devolve { chave, cnpj, data, valor, url } ou null se não for QR de nota.
export function interpretarQR(conteudo) {
  const t = String(conteudo || "").trim();
  let chave = null;
  let valor = null;
  let dia = null;
  let data = null;

  // Modelo antigo: ?chNFe=...&vNF=12.34&dhEmi=<hex>
  const chNFe = t.match(/chNFe=([0-9A-Z]{44})/i);
  if (chNFe) {
    chave = chNFe[1].toUpperCase();
    const v = t.match(/vNF=([\d.]+)/i);
    if (v) valor = parseFloat(v[1]);
    const dh = t.match(/dhEmi=([0-9a-f]+)/i);
    if (dh) {
      const txt = hexParaTexto(dh[1]);
      if (/^\d{4}-\d{2}-\d{2}/.test(txt)) data = txt.slice(0, 10);
    }
  }

  // Modelos 2 e 3: ?p=CHAVE|versao|ambiente|... ; sem internet: |dia|valor|
  const p = t.match(/[?&]p=([^&\s]+)/i);
  if (!chave && p) {
    const partes = decodeURIComponent(p[1]).split("|");
    if (/^[0-9A-Z]{44}$/i.test(partes[0])) {
      chave = partes[0].toUpperCase();
      if (partes.length >= 6 && /^\d{1,2}$/.test(partes[3]) && /^\d+(\.\d{1,2})?$/.test(partes[4])) {
        dia = parseInt(partes[3], 10);
        valor = parseFloat(partes[4]);
      }
    }
  }

  // CF-e SAT: CHAVE|AAAAMMDDhhmmss|valor|cpf|assinatura
  if (!chave) {
    const partes = t.split("|");
    if (/^\d{44}$/.test(partes[0]) && /^\d{14}$/.test(partes[1] || "")) {
      chave = partes[0];
      const d = partes[1];
      data = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
      valor = parseFloat(partes[2]) || null;
    }
  }

  // Só a chave (alguns leitores devolvem os 44 números)
  if (!chave) {
    const so = t.replace(/\s/g, "").match(/^[0-9A-Z]{44}$/i);
    if (so) chave = so[0].toUpperCase();
  }
  if (!chave) return null;

  return {
    chave,
    cnpj: chave.slice(6, 20),
    data: data || dataDaChave(chave, dia),
    valor: valor && valor > 0 ? valor : null,
    // Link só para site do governo (Sefaz), nunca para um endereço qualquer.
    url: /^https?:\/\/[^/?#]+\.gov\.br([/?#]|$)/i.test(t) ? t : null,
  };
}

const cacheCnpj = new Map();

// Nome da loja pelo CNPJ. Sem internet ou sem resposta, devolve null.
export async function nomePeloCnpj(cnpj) {
  if (!cnpj || !/^[0-9A-Z]{14}$/i.test(cnpj)) return null;
  if (cacheCnpj.has(cnpj)) return cacheCnpj.get(cnpj);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const j = await r.json();
    const info = { nome: j.nome_fantasia || j.razao_social || null, atividade: j.cnae_fiscal_descricao || "" };
    cacheCnpj.set(cnpj, info);
    return info;
  } catch {
    return null;
  }
}

// Procura um QR Code numa imagem (canvas, bitmap ou vídeo). Usa o leitor do
// navegador quando existe; senão, o jsQR.
let detector;
export async function acharQR(fonte) {
  if (typeof window !== "undefined" && "BarcodeDetector" in window) {
    try {
      detector = detector || new window.BarcodeDetector({ formats: ["qr_code"] });
      const achados = await detector.detect(fonte);
      if (achados.length) return achados[0].rawValue;
      // Leitor do navegador existe mas não achou: tenta o jsQR também na foto.
      if (!(fonte instanceof HTMLCanvasElement)) return null;
    } catch {
      /* cai no jsQR */
    }
  }
  const { default: jsQR } = await import("jsqr");
  let canvas = fonte;
  if (!(fonte instanceof HTMLCanvasElement)) {
    const w = fonte.videoWidth || fonte.width;
    const h = fonte.videoHeight || fonte.height;
    if (!w || !h) return null;
    canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(fonte, 0, 0, w, h);
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const r = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
  return r?.data || null;
}

// Palavras da atividade da loja (CNAE) que ajudam a escolher a categoria.
export function pistaDaAtividade(atividade) {
  const a = (atividade || "").toLowerCase();
  if (/supermercado|hipermercado|mercearia|aliment|padaria|restaurante|lanchonete|bebidas|açougue|hortifruti/.test(a)) return "mercado";
  if (/farmac|drogaria|medicament|médic|odontol|hospital/.test(a)) return "farmacia";
  if (/combust|posto/.test(a)) return "posto";
  return null;
}
