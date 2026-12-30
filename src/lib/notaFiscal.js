// Lê nota fiscal, cupom ou recibo e devolve estabelecimento, valor, data e
// forma de pagamento. Aceita foto (texto lido no próprio aparelho), PDF e o
// XML da NF-e / NFC-e. A imagem não sai do aparelho: só os arquivos do leitor
// de texto (programa e idioma) são baixados na primeira vez.

import { normalizar } from "./quickParse";
import { interpretarQR, nomePeloCnpj, acharQR } from "./qrNota";
import { interpretarHTMLNFCe } from "./paginaNFCe";

const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function valorBR(bruto) {
  if (!bruto) return null;
  let t = String(bruto).replace(/\s/g, "").replace(/[oO]/g, "0");
  // "1.234,56" ; "1,234.56" ; "45,90" ; "45.90"
  const ultimo = Math.max(t.lastIndexOf(","), t.lastIndexOf("."));
  if (ultimo === -1) return parseFloat(t) || null;
  const inteiro = t.slice(0, ultimo).replace(/[.,]/g, "");
  const dec = t.slice(ultimo + 1);
  const n = parseFloat(`${inteiro}.${dec}`);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

// Valores com centavos: "1.234,56", "45,90", "R$ 12.50"
const RE_DINHEIRO = /(\d{1,3}(?:[.\s]\d{3})+[,.]\d{2}|\d+[,.]\d{2})(?!\d)/g;

function dinheiroNaLinha(linha) {
  const achados = [...linha.matchAll(RE_DINHEIRO)].map((m) => valorBR(m[1])).filter(Boolean);
  return achados.length ? achados[achados.length - 1] : null;
}

function dataValida(dia, mes, ano) {
  let a = parseInt(ano, 10);
  if (a < 100) a += 2000;
  const m = parseInt(mes, 10);
  const d = parseInt(dia, 10);
  if (m < 1 || m > 12 || d < 1 || d > 31 || a < 2000) return null;
  const iso = `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  // Nota com data no futuro (mais de 2 dias) é leitura errada.
  const limite = new Date();
  limite.setDate(limite.getDate() + 2);
  if (new Date(`${iso}T00:00:00`) > limite) return null;
  return iso;
}

function acharData(linhas) {
  const re = /\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})\b/g;
  const prioridade = linhas.findIndex((l) => /emiss|data/.test(normalizar(l)));
  const ordem = prioridade >= 0 ? [...linhas.slice(prioridade, prioridade + 2), ...linhas] : linhas;
  for (const l of ordem) {
    for (const m of l.matchAll(re)) {
      const iso = dataValida(m[1], m[2], m[3]);
      if (iso) return iso;
    }
  }
  // Recibo por extenso: "18 de dezembro de 2026"
  const meses = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const tudo = normalizar(linhas.join(" "));
  const mx = tudo.match(/\b(\d{1,2}) de ([a-z]+) de (\d{4})\b/);
  if (mx && meses.includes(mx[2])) return dataValida(mx[1], meses.indexOf(mx[2]) + 1, mx[3]);
  return null;
}

// Rótulos do total, do mais confiável para o menos.
const ROTULOS_TOTAL = [
  /valor\s*a\s*pagar/,
  /total\s*a\s*pagar/,
  /valor\s*total\s*(da\s*nota|r\$)?/,
  /total\s*(geral|da\s*compra|r\$)/,
  /valor\s*pago/,
  /importancia\s*de/,
  /\btotal\b/,
  /\bvalor\b/,
];

function acharTotal(linhas) {
  const norm = linhas.map((l) => normalizar(l));
  for (const re of ROTULOS_TOTAL) {
    for (let i = 0; i < norm.length; i += 1) {
      if (!re.test(norm[i])) continue;
      // Linhas de imposto e de troco não são o total.
      if (/tributo|imposto|icms|troco|desconto|acrescimo|qtd|quantidade|itens/.test(norm[i])) continue;
      const v = dinheiroNaLinha(linhas[i]) || (linhas[i + 1] ? dinheiroNaLinha(linhas[i + 1]) : null);
      if (v) return v;
    }
  }
  // Sem rótulo: o maior valor com centavos do documento.
  const todos = linhas.flatMap((l) => [...l.matchAll(RE_DINHEIRO)].map((m) => valorBR(m[1]))).filter((v) => v && v < 1000000);
  return todos.length ? Math.max(...todos) : null;
}

const NAO_E_NOME = /(cnpj|cpf|\bie\b|inscri|danfe|documento auxiliar|nota fiscal|nfc|cupom|consumidor|eletronic|\brua\b|\bav\b|avenida|rodovia|\bcep\b|bairro|telefone|\btel\b|fone|www|http|@|extrato|sat\b|\d{4,})/;

function acharEstabelecimento(linhas) {
  for (const l of linhas.slice(0, 8)) {
    const n = normalizar(l);
    const letras = n.replace(/[^a-z]/g, "");
    if (letras.length < 4 || NAO_E_NOME.test(n)) continue;
    if (/^(recibo|recebi|recebemos)/.test(n)) continue;
    return limparNome(l);
  }
  return null;
}

function limparNome(nome) {
  let t = String(nome || "")
    .replace(/\b(ltda|me|epp|eireli|s\/?a|sa|comercio de|com\.?|ind\.?)\b\.?/gi, " ")
    .replace(/[0-9]/g, " ")
    .replace(/[^\p{L}\s&']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length > 40) t = t.slice(0, 40).replace(/\s\S*$/, "");
  // "SUPERMERCADO BOM PRECO" vira "Supermercado Bom Preco"
  return t.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
}

function acharPagamento(texto) {
  const n = normalizar(texto);
  if (/cart[a-z]*\s*(de\s*)?credito|\bcredito\b/.test(n)) return "credito";
  if (/cart[a-z]*\s*(de\s*)?debito|\bdebito\b/.test(n)) return "debito";
  if (/\bpix\b/.test(n)) return "pix";
  if (/\bdinheiro\b|\bespecie\b/.test(n)) return "dinheiro";
  return null;
}

// Recibo: "Recebi de Fulano a importância de R$ 150,00 referente a conserto do portão"
function acharReferente(texto) {
  const m = normalizar(texto).match(/(?:referente|referentes|relativo|correspondente)\s+(?:a|ao|aos|as|à)?\s*([a-z\s]{4,60})/);
  if (!m) return null;
  const t = m[1].split(/\s(?:pelo|pela|no dia|em|para clareza|e para)\s/)[0].replace(/\s+/g, " ").trim().slice(0, 40);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function nomeDoItem(t) {
  const limpo = String(t || "").replace(/\s+/g, " ").trim().slice(0, 50);
  if (!limpo) return "";
  const minusc = limpo === limpo.toUpperCase() ? limpo.toLowerCase() : limpo;
  return minusc.charAt(0).toUpperCase() + minusc.slice(1);
}

// Itens do cupom: "001 ARROZ 5KG 1 UN X 27,90 27,90". A linha precisa ter
// quantidade/unidade ou código no começo, e termina com o valor do item.
const RE_QTD = /\s(\d+(?:[.,]\d+)?)\s*(un|und|kg|g|lt|l|pc|pct|cx|ml|m|dz)\b|\s[xX]\s/i;

function acharItens(linhas) {
  const itens = [];
  linhas.forEach((l) => {
    const n = normalizar(l);
    if (/total|subtotal|pagar|troco|desconto|tributo|imposto|credito|debito|dinheiro|pix|cnpj|valor pago|qtd/.test(n)) return;
    const comCodigo = /^\d{1,14}\s+\S/.test(l);
    const temQtd = RE_QTD.test(l);
    if (!comCodigo && !temQtd) return;
    const valores = [...l.matchAll(RE_DINHEIRO)];
    if (!valores.length) return;
    const ultimo = valores[valores.length - 1];
    const valor = valorBR(ultimo[1]);
    if (!valor || valor > 100000) return;
    let nome = l.slice(0, ultimo.index);
    const q = nome.search(RE_QTD);
    if (q > 0) nome = nome.slice(0, q);
    nome = nome.replace(/^\d{1,14}\s+/, "").replace(/\s\d{8,14}\b/g, " ");
    nome = nome.replace(/[^\p{L}\p{N}\s.,%/]/gu, " ");
    if (nome.replace(/[^\p{L}]/gu, "").length < 2) return;
    itens.push({ desc: nomeDoItem(nome), valor });
  });
  return itens;
}

export function interpretarTexto(texto) {
  const linhas = String(texto || "")
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const ehRecibo = /\b(recibo|recebi|recebemos)\b/.test(normalizar(linhas.slice(0, 6).join(" ")));
  const nome = (ehRecibo && acharReferente(texto)) || acharEstabelecimento(linhas);
  return {
    nome: nome || (ehRecibo ? "Recibo" : null),
    valor: acharTotal(linhas),
    data: acharData(linhas),
    pagamento: acharPagamento(texto),
    tipoDoc: ehRecibo ? "recibo" : "nota",
    itens: ehRecibo ? [] : acharItens(linhas),
  };
}

// XML da NF-e / NFC-e: dados exatos, sem leitura de imagem.
const TPAG = { "01": "dinheiro", "03": "credito", "04": "debito", "17": "pix", "20": "pix" };

export function interpretarXML(xmlTexto) {
  const doc = new DOMParser().parseFromString(xmlTexto, "application/xml");
  const tag = (nome, raiz = doc) => raiz.getElementsByTagName(nome)[0]?.textContent?.trim() || "";
  const emit = doc.getElementsByTagName("emit")[0];
  if (!emit) return null;
  const nome = tag("xFant", emit) || tag("xNome", emit);
  const valor = parseFloat(tag("vNF")) || null;
  const dh = tag("dhEmi") || tag("dEmi");
  const tPag = tag("tPag");
  const itens = Array.from(doc.getElementsByTagName("det")).map((det) => {
    const bruto = parseFloat(tag("vProd", det)) || 0;
    const desconto = parseFloat(tag("vDesc", det)) || 0;
    return { desc: nomeDoItem(tag("xProd", det)), valor: Math.round((bruto - desconto) * 100) / 100 };
  }).filter((i) => i.desc && i.valor > 0);
  return {
    itens,
    nome: limparNome(nome),
    valor,
    data: dh ? dh.slice(0, 10) : null,
    pagamento: TPAG[tPag] || null,
    tipoDoc: "xml",
  };
}

// Imagem grande demora para ler e não melhora o resultado: limita o tamanho,
// passa para cinza e aumenta o contraste.
async function prepararImagem(fonte) {
  const img = fonte instanceof HTMLCanvasElement ? fonte : await createImageBitmap(fonte);
  const max = 2200;
  const min = 1200;
  let escala = 1;
  const maior = Math.max(img.width, img.height);
  if (maior > max) escala = max / maior;
  else if (maior < min) escala = min / maior;
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const dados = ctx.getImageData(0, 0, c.width, c.height);
  const p = dados.data;
  for (let i = 0; i < p.length; i += 4) {
    const cinza = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    const v = Math.max(0, Math.min(255, (cinza - 128) * 1.4 + 128));
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  ctx.putImageData(dados, 0, 0);
  return c;
}

// Busca a página da nota na Sefaz pelo servidor do app. A Sefaz pode recusar
// (ela bloqueia alguns endereços); nesse caso devolve null.
export async function consultarSefaz(url) {
  if (!url) return null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    // /api/nfce existe nas duas hospedagens: função da Cloudflare Pages e,
    // na Netlify, rewrite do netlify.toml para a função de lá.
    const r = await fetch(`/api/nfce?url=${encodeURIComponent(url)}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    if (!j?.ok || !j.html) return null;
    const doc = interpretarHTMLNFCe(j.html);
    return doc && (doc.valor || doc.itens.length) ? { ...doc, url } : null;
  } catch {
    return null;
  }
}

// QR Code: tenta trazer a nota completa da Sefaz (loja, itens, total). Se a
// Sefaz recusar, fica com o que o próprio QR traz: loja pelo CNPJ, data e, às
// vezes, o valor.
export async function lerQR(conteudo, aoProgredir) {
  const qr = interpretarQR(conteudo);
  if (!qr) return null;
  aoProgredir?.("Buscando a nota na Sefaz...", 0.4);
  const [sefaz, loja] = await Promise.all([consultarSefaz(qr.url), nomePeloCnpj(qr.cnpj)]);
  if (sefaz) return { ...sefaz, nome: sefaz.nome || (loja?.nome ? limparNome(loja.nome) : null), atividade: loja?.atividade || "", chave: qr.chave };
  return {
    nome: loja?.nome ? limparNome(loja.nome) : null,
    atividade: loja?.atividade || "",
    valor: qr.valor,
    data: qr.data,
    pagamento: null,
    tipoDoc: "qr",
    itens: [],
    url: qr.url,
    chave: qr.chave,
    sefazFalhou: Boolean(qr.url),
  };
}

async function carregarImagem(arquivo) {
  const bmp = await createImageBitmap(arquivo);
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext("2d").drawImage(bmp, 0, 0);
  return c;
}

// Foto da nota: procura o QR Code e lê o texto. O QR acerta a loja e a data;
// o texto traz o total, os itens e a forma de pagamento.
export async function lerFoto(fonte, aoProgredir) {
  const canvas = fonte instanceof HTMLCanvasElement ? fonte : await carregarImagem(fonte);
  aoProgredir?.("Procurando o QR Code...", 0.03);
  const conteudoQR = await acharQR(canvas).catch(() => null);
  const [doQR, texto] = await Promise.all([conteudoQR ? lerQR(conteudoQR) : null, lerImagem(canvas, aoProgredir)]);
  const doTexto = interpretarTexto(texto);
  if (!doQR) return { ...doTexto, texto };
  // A Sefaz respondeu: dados exatos, melhores que a leitura da foto.
  if (doQR.tipoDoc === "sefaz") return doQR;
  return {
    ...doTexto,
    nome: doQR.nome || doTexto.nome,
    atividade: doQR.atividade,
    valor: doQR.valor || doTexto.valor,
    data: doQR.data || doTexto.data,
    url: doQR.url,
    chave: doQR.chave,
    sefazFalhou: doQR.sefazFalhou,
    texto,
  };
}

async function lerImagem(fonte, aoProgredir) {
  const { createWorker } = await import("tesseract.js");
  aoProgredir?.("Preparando o leitor de texto...", 0.05);
  const worker = await createWorker("por", 1, {
    logger: (m) => {
      if (m.status === "recognizing text") aoProgredir?.("Lendo o documento...", 0.3 + m.progress * 0.7);
      else if (/load|initializ/.test(m.status)) aoProgredir?.("Preparando o leitor de texto...", 0.05 + (m.progress || 0) * 0.25);
    },
  });
  try {
    const canvas = await prepararImagem(fonte);
    const { data } = await worker.recognize(canvas);
    return data.text || "";
  } finally {
    await worker.terminate();
  }
}

async function lerPDF(arquivo, aoProgredir) {
  aoProgredir?.("Abrindo o PDF...", 0.05);
  const pdfjs = await import("pdfjs-dist");
  const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjs.getDocument({ data: await arquivo.arrayBuffer() }).promise;
  const paginas = Math.min(pdf.numPages, 3);
  let texto = "";
  for (let i = 1; i <= paginas; i += 1) {
    const pagina = await pdf.getPage(i);
    const conteudo = await pagina.getTextContent();
    // Junta os pedaços por linha usando a posição vertical.
    let ultimoY = null;
    conteudo.items.forEach((it) => {
      const y = Math.round(it.transform[5]);
      texto += ultimoY !== null && Math.abs(y - ultimoY) > 2 ? `\n${it.str}` : ` ${it.str}`;
      ultimoY = y;
    });
    texto += "\n";
  }
  if (texto.replace(/\s/g, "").length > 40) return texto;
  // PDF escaneado (só imagem): desenha a primeira página e lê como foto.
  const pagina = await pdf.getPage(1);
  const vp = pagina.getViewport({ scale: 2 });
  const c = document.createElement("canvas");
  c.width = vp.width;
  c.height = vp.height;
  await pagina.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
  return lerImagem(c, aoProgredir);
}

// A Sefaz baixa a nota como MHTML (página salva): o HTML vem dentro do arquivo.
// Nem sempre é quoted-printable: o arquivo real da Sefaz-RJ vem "binary", já em
// UTF-8. Desembrulhar esse como quoted-printable corrompe os acentos ("Emissão"
// e "Código" viram caracteres inválidos) e a data e os itens se perdem.
function htmlDoMHTML(conteudo) {
  if (!/multipart\/related|content-type:\s*text\/html/i.test(conteudo.slice(0, 4000))) return null;
  if (!/content-transfer-encoding:\s*quoted-printable/i.test(conteudo.slice(0, 4000))) {
    const ini = conteudo.search(/<!doctype html|<html[\s>]/i);
    return ini >= 0 ? conteudo.slice(ini) : conteudo;
  }
  const bytes = [];
  const semQuebra = conteudo.replace(/=\r?\n/g, "");
  for (let i = 0; i < semQuebra.length; i += 1) {
    if (semQuebra[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(semQuebra.slice(i + 1, i + 3))) {
      bytes.push(parseInt(semQuebra.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(semQuebra.charCodeAt(i) & 0xff);
    }
  }
  const decodificado = new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
  const ini = decodificado.search(/<!doctype html|<html[\s>]/i);
  return ini >= 0 ? decodificado.slice(ini) : decodificado;
}

export async function lerDocumento(arquivo, aoProgredir) {
  const nome = (arquivo.name || "").toLowerCase();
  const tipo = arquivo.type || "";
  // O arquivo baixado da Sefaz vem sem extensão e sem tipo; quem manda é o
  // conteúdo, não o nome.
  const cabeca = new Uint8Array(await arquivo.slice(0, 512).arrayBuffer());
  const inicio = new TextDecoder("utf-8", { fatal: false }).decode(cabeca).replace(/^﻿/, "").trimStart();
  const ehPDF = inicio.startsWith("%PDF");
  const ehTexto = inicio.startsWith("<") || /^(from:|mime-version:|content-type:|snapshot-content-location:)/i.test(inicio) || tipo.startsWith("text/") || tipo.includes("mhtml") || nome.endsWith(".xml") || nome.endsWith(".html") || nome.endsWith(".htm") || nome.endsWith(".mhtml") || nome.endsWith(".mht");
  if (ehPDF || nome.endsWith(".pdf") || tipo === "application/pdf") {
    const texto = await lerPDF(arquivo, aoProgredir);
    return { ...interpretarTexto(texto), texto };
  }
  if (ehTexto || tipo.includes("xml")) {
    const bruto = await arquivo.text();
    const conteudo = htmlDoMHTML(bruto) || bruto;
    const doXML = interpretarXML(conteudo);
    if (doXML) return doXML;
    const daPagina = interpretarHTMLNFCe(conteudo);
    if (daPagina && (daPagina.valor || daPagina.itens.length)) return daPagina;
    const doTexto = interpretarTexto(conteudo.replace(/<[^>]+>/g, "\n"));
    if (doTexto.valor || doTexto.itens?.length) return { ...doTexto, texto: conteudo };
    throw new Error("Esse arquivo não parece ser de uma nota fiscal eletrônica.");
  }
  return lerFoto(arquivo, aoProgredir);
}

// Monta a frase do lançamento rápido, para a pessoa revisar e editar antes de
// lançar. Ex: "Supermercado Bom Preço 87,45 18/12/2026 no débito"
export function fraseDoDocumento(r) {
  if (!r) return "";
  const partes = [r.nome || "Compra"];
  if (r.valor) partes.push(r.valor.toFixed(2).replace(".", ","));
  if (r.data && r.data !== hojeISO()) {
    const [a, m, d] = r.data.split("-");
    partes.push(`${d}/${m}/${a}`);
  }
  if (r.pagamento === "credito") partes.push("no crédito");
  else if (r.pagamento === "debito") partes.push("no débito");
  else if (r.pagamento === "pix") partes.push("no pix");
  else if (r.pagamento === "dinheiro") partes.push("em dinheiro");
  return partes.join(" ");
}
