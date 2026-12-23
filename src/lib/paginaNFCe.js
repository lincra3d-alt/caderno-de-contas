// Lê a página de consulta da NFC-e (o mesmo layout usado pela Sefaz RJ e por
// vários estados): loja, itens, total, taxas, forma de pagamento e data.
// Serve tanto para o HTML buscado pelo servidor quanto para o texto que a
// pessoa copia da página e cola no app.

function valor(bruto) {
  if (!bruto) return null;
  const t = String(bruto).trim().replace(/\./g, "").replace(",", ".");
  const n = parseFloat(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function capitalizar(t) {
  const limpo = String(t || "").replace(/\s+/g, " ").trim();
  if (!limpo) return "";
  const base = limpo === limpo.toUpperCase() ? limpo.toLowerCase() : limpo;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function nomeDaLoja(t) {
  return String(t || "")
    .replace(/\s+/g, " ")
    .replace(/\s*[-–]\s*(matriz|filial)\b.*$/i, "")
    .replace(/\b(ltda|eireli|epp|me|s\/?a)\b\.?/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
}

// "APEROL SPRITZ - Drink - NOVO" vira "Aperol spritz"
function nomeDoItem(t) {
  const primeiro = String(t || "").split(/\s+[-–]\s+/)[0];
  return capitalizar(primeiro).slice(0, 60);
}

function pagamentoDe(t) {
  const n = String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/credito/.test(n)) return "credito";
  if (/debito/.test(n)) return "debito";
  if (/\bpix\b/.test(n)) return "pix";
  if (/dinheiro/.test(n)) return "dinheiro";
  return null;
}

// O "�" cobre página salva com acento corrompido na codificação.
const RE_ITEM = /\(\s*C[oó�]digo:\s*[^)]*\)\s*Qtde\.?:\s*([\d.,]+)\s*UN:\s*(\S+)\s*Vl\.?\s*Unit\.?:\s*([\d.,]+)\s*Vl\.?\s*Total\s*([\d.,]+)/gi;

export function pareceNFCe(texto) {
  const t = String(texto || "");
  return /Qtde\.?:/i.test(t) && /Vl\.?\s*Total/i.test(t) && /(Valor a pagar|Valor total)/i.test(t);
}

// texto: o conteúdo da página, com ou sem quebras de linha.
// nomeHTML: o nome da loja quando veio do HTML (mais confiável).
export function interpretarPaginaNFCe(texto, { nomeHTML = null } = {}) {
  const t = String(texto || "").replace(/\u00a0/g, " ").replace(/&nbsp;?/gi, " ").replace(/\s+/g, " ");
  if (!pareceNFCe(t)) return null;

  // Loja: o texto antes do CNPJ, depois do título do documento.
  let nome = nomeHTML;
  const iCnpj = t.search(/CNPJ:/i);
  if (!nome && iCnpj > 0) {
    let antes = t.slice(0, iCnpj);
    const titulo = antes.search(/ELETR[OÔ]NICA/i);
    if (titulo >= 0) antes = antes.slice(titulo).replace(/^ELETR[OÔ]NICA\s*/i, "");
    nome = antes.trim().split(/\s{2,}/).pop().slice(-80);
  }

  // Itens: o nome de cada item fica entre o fim do item anterior e "(Código".
  // O primeiro começa depois do endereço, que termina com a UF (", RJ").
  const itens = [];
  let inicio = 0;
  if (iCnpj >= 0) {
    const resto = t.slice(iCnpj);
    const uf = resto.match(/,\s*[A-Z]{2}\s+(?=[^\s,])/);
    inicio = iCnpj + (uf ? uf.index + uf[0].length : resto.search(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/) + 18);
  }
  for (const m of t.matchAll(RE_ITEM)) {
    const bruto = t.slice(inicio, m.index).replace(/Filtrar itens\.*/i, "").replace(/Clear text/gi, "").trim();
    inicio = m.index + m[0].length;
    const total = valor(m[4]);
    if (!total) continue;
    itens.push({ desc: nomeDoItem(bruto) || "Item", valor: total, qtd: valor(m[1]) || 1, un: m[2] });
  }

  const pegar = (re) => {
    const m = t.match(re);
    return m ? valor(m[1]) : null;
  };
  const aPagar = pegar(/Valor a pagar R\$:?\s*([\d.,]+)/i);
  const totalItens = pegar(/Valor total R\$:?\s*([\d.,]+)/i);
  const outras = pegar(/Outras despesas R\$:?\s*([\d.,]+)/i) || 0;
  const descontos = pegar(/Descontos? R\$:?\s*([\d.,]+)/i) || 0;

  const mPag = t.match(/Valor pago R\$:?\s*(.+?)\s+[\d.,]+\s/i);
  const pagamento = pagamentoDe(mPag ? mPag[1] : t.slice(t.search(/Forma de pagamento/i)));

  const mData = t.match(/Emiss[aã�]o:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  const data = mData ? `${mData[3]}-${mData[2]}-${mData[1]}` : null;

  const mChave = t.match(/Chave de acesso:?\s*((?:\d{4}\s?){11})/i);
  const chave = mChave ? mChave[1].replace(/\s/g, "") : null;

  return {
    nome: nome ? nomeDaLoja(nome) : null,
    valor: aPagar || totalItens,
    data,
    pagamento,
    tipoDoc: "sefaz",
    itens,
    totalItens: totalItens || itens.reduce((s, i) => s + i.valor, 0),
    outrasDespesas: outras,
    descontos,
    chave,
  };
}

// HTML da página da Sefaz: usa o nome da loja do topo e passa o resto para
// texto. Só no navegador (usa DOMParser).
export function interpretarHTMLNFCe(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const nomeHTML = doc.querySelector("#u20, .txtTopo")?.textContent?.trim() || null;
  doc.querySelectorAll("script, style").forEach((n) => n.remove());
  doc.querySelectorAll("br, div, tr, li, p").forEach((n) => n.append(" "));
  return interpretarPaginaNFCe(doc.body?.textContent || "", { nomeHTML });
}
