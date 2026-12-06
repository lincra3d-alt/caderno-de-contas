// Leitura de extratos bancários (OFX e CSV) no próprio navegador.
// Devolve uma lista de movimentações: { date, desc, valor, id }, onde valor
// negativo é saída e positivo é entrada (do ponto de vista da conta).

// Muitos bancos brasileiros salvam OFX/CSV em Windows-1252. Tenta UTF-8 e,
// se aparecerem caracteres quebrados, relê no outro formato.
export function decodificar(buffer) {
  const utf8 = new TextDecoder("utf-8").decode(buffer);
  if (!utf8.includes("�")) return utf8;
  try {
    return new TextDecoder("windows-1252").decode(buffer);
  } catch {
    return utf8;
  }
}

function limparTexto(t) {
  return (t || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function lerValorBR(bruto) {
  let t = String(bruto ?? "").replace(/r\$/i, "").replace(/\s/g, "").trim();
  if (!t) return null;
  let negativo = false;
  if (/^\(.*\)$/.test(t)) {
    negativo = true;
    t = t.slice(1, -1);
  }
  if (t.endsWith("-")) {
    negativo = true;
    t = t.slice(0, -1);
  }
  if (t.startsWith("-")) {
    negativo = !negativo;
    t = t.slice(1);
  }
  if (t.startsWith("+")) t = t.slice(1);
  const temVirgula = t.includes(",");
  const temPonto = t.includes(".");
  if (temVirgula && temPonto) {
    // O separador que aparece por último é o decimal.
    if (t.lastIndexOf(",") > t.lastIndexOf(".")) t = t.replace(/\./g, "").replace(",", ".");
    else t = t.replace(/,/g, "");
  } else if (temVirgula) {
    t = t.replace(",", ".");
  } else if (temPonto && /^\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replace(/\./g, "");
  }
  const n = parseFloat(t);
  if (!Number.isFinite(n)) return null;
  return negativo ? -n : n;
}

export function lerData(bruto) {
  const t = String(bruto || "").trim();
  let m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const ano = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${ano}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

// Identificador estável para não importar a mesma linha duas vezes.
function hash(texto) {
  let h = 5381;
  for (let i = 0; i < texto.length; i += 1) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function parseOFX(texto) {
  const blocos = texto.split(/<STMTTRN>/i).slice(1);
  const tag = (bloco, nome) => {
    const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, "i"));
    return m ? m[1].trim() : "";
  };
  const conta = tag(texto, "ACCTID");
  return blocos
    .map((b) => {
      const corpo = b.split(/<\/STMTTRN>/i)[0];
      const date = lerData(tag(corpo, "DTPOSTED"));
      const valor = lerValorBR(tag(corpo, "TRNAMT").replace(",", "."));
      const memo = limparTexto(tag(corpo, "MEMO"));
      const nome = limparTexto(tag(corpo, "NAME"));
      const desc = memo && nome && !memo.toLowerCase().includes(nome.toLowerCase()) ? `${nome} ${memo}` : memo || nome || "Sem descrição";
      const fitid = tag(corpo, "FITID");
      if (!date || valor === null) return null;
      return { date, desc, valor, id: `ofx-${hash(`${conta}|${fitid || `${date}|${valor}|${desc}`}`)}` };
    })
    .filter(Boolean);
}

function dividirLinhaCSV(linha, sep) {
  const out = [];
  let atual = "";
  let aspas = false;
  for (let i = 0; i < linha.length; i += 1) {
    const c = linha[i];
    if (c === '"') {
      if (aspas && linha[i + 1] === '"') {
        atual += '"';
        i += 1;
      } else aspas = !aspas;
    } else if (c === sep && !aspas) {
      out.push(atual);
      atual = "";
    } else atual += c;
  }
  out.push(atual);
  return out.map((x) => x.trim());
}

const norm = (t) =>
  (t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

export function parseCSV(texto) {
  const linhas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (linhas.length < 2) return { itens: [], erro: "O arquivo não tem linhas suficientes." };

  const amostra = linhas.slice(0, 5).join("\n");
  const sep = (amostra.match(/;/g) || []).length >= (amostra.match(/,/g) || []).length / 2 && amostra.includes(";") ? ";" : amostra.includes("\t") ? "\t" : ",";

  // Acha a linha de cabeçalho (alguns bancos põem linhas de título antes).
  let iCab = -1;
  let cols = null;
  for (let i = 0; i < Math.min(linhas.length, 15); i += 1) {
    const c = dividirLinhaCSV(linhas[i], sep).map(norm);
    const temData = c.some((x) => /^data|^date|dt\b|lancamento$/.test(x));
    const temValor = c.some((x) => /valor|amount|value|quantia|montante/.test(x));
    if (temData && temValor) {
      iCab = i;
      cols = c;
      break;
    }
  }
  if (iCab < 0) return { itens: [], erro: "Não encontrei as colunas de data e valor neste CSV." };

  const achar = (re, evitar) => cols.findIndex((x) => re.test(x) && !(evitar && evitar.test(x)));
  const iData = achar(/^data|^date|^dt/);
  const iValor = achar(/valor|amount|value|quantia|montante/, /saldo|balance/);
  // Alguns bancos separam "histórico" (tipo) de "descrição" (com quem): junta os dois.
  let iDescs = cols
    .map((x, i) => (/descri|historic|title|titulo|estabelecimento|lancamento|memo|detalhe|favorecido|description/.test(x) && i !== iData && i !== iValor ? i : -1))
    .filter((i) => i >= 0);
  if (!iDescs.length) iDescs = cols.map((_, i) => i).filter((i) => i !== iData && i !== iValor).slice(0, 1);

  // Linhas iguais no mesmo dia (dois cafés do mesmo valor) ganham um número
  // de ordem, para continuarem diferentes sem depender da posição no arquivo.
  const vistos = {};
  const itens = linhas
    .slice(iCab + 1)
    .map((l) => {
      const c = dividirLinhaCSV(l, sep);
      const date = lerData(c[iData]);
      const valor = lerValorBR(c[iValor]);
      const partes = [];
      iDescs.forEach((i) => {
        const v = limparTexto(c[i]);
        if (v && !partes.some((x) => x.toLowerCase() === v.toLowerCase())) partes.push(v);
      });
      const desc = partes.join(" · ") || "Sem descrição";
      if (!date || valor === null || valor === 0) return null;
      const chave = `${date}|${valor}|${desc}`;
      vistos[chave] = (vistos[chave] || 0) + 1;
      return { date, desc, valor, id: `csv-${hash(`${chave}|${vistos[chave]}`)}` };
    })
    .filter(Boolean);
  return { itens, erro: itens.length ? null : "Não encontrei movimentações nas linhas do arquivo." };
}

export function parseExtrato(nomeArquivo, texto) {
  const ehOFX = /\.ofx$/i.test(nomeArquivo) || /<OFX>|OFXHEADER/i.test(texto);
  if (ehOFX) {
    const itens = parseOFX(texto);
    return { itens, formato: "OFX", erro: itens.length ? null : "Não encontrei movimentações neste OFX." };
  }
  return { ...parseCSV(texto), formato: "CSV" };
}
