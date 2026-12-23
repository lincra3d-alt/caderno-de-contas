// Lê uma frase curta ("almoço 45 no crédito nubank", "recebi salário 3200",
// "netflix 55,90 fixo", "geladeira 3x 400 no cartão") e devolve os campos de
// um lançamento. Tudo roda no aparelho, sem serviço externo.

import { bancoDoCartao } from "./bancos";

export function normalizar(texto) {
  return (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Chave usada nas regras de categoria: sem números, parcelas e pontuação.
export function chaveRegra(desc) {
  return normalizar(desc)
    .replace(/\(\d+\/\d+\)/g, "")
    .replace(/[0-9]/g, "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Acha a regra cuja chave aparece na descrição. A mais longa vence, para
// "posto ipiranga centro" preferir a regra mais específica.
export function categoriaPorRegra(desc, regras) {
  const alvo = ` ${chaveRegra(desc)} `;
  let melhor = null;
  Object.entries(regras || {}).forEach(([chave, cat]) => {
    if (!chave) return;
    if (alvo.includes(` ${chave} `) && (!melhor || chave.length > melhor[0].length)) melhor = [chave, cat];
  });
  return melhor ? melhor[1] : null;
}

// Palavras que apontam para cada categoria padrão.
const PALAVRAS = [
  ["alimentacao", ["almoco", "janta", "jantar", "lanche", "cafe", "mercado", "supermercado", "padaria", "restaurante", "ifood", "pizza", "acougue", "feira", "comida", "hamburguer", "sorvete", "marmita", "delivery", "peixe", "salmao", "camarao", "risoto", "suco", "sobremesa", "salada", "fruta", "frutas", "refrigerante", "coca cola", "sprite", "agua mineral", "agua com gas", "agua sem gas", "frango", "carne", "massa", "macarrao", "sushi", "acai", "bolo", "doce", "chocolate", "sanduiche", "pastel", "coxinha", "tapioca", "churrasco", "feijoada", "lasanha", "omelete", "panqueca", "creme brulee", "file de peixe", "file de salmao"]],
  ["transporte", ["uber", "99", "taxi", "onibus", "metro", "gasolina", "combustivel", "posto", "estacionamento", "pedagio", "passagem", "etanol", "diesel", "oficina", "mecanico"]],
  ["moradia", ["aluguel", "condominio", "luz", "energia", "agua", "gas", "internet", "iptu", "faxina", "diarista", "reforma", "moveis"]],
  ["lazer", ["cinema", "bar", "festa", "show", "netflix", "spotify", "disney", "prime", "hbo", "jogo", "viagem", "passeio", "ingresso", "cerveja"]],
  ["saude", ["farmacia", "remedio", "medico", "consulta", "dentista", "exame", "hospital", "plano de saude", "academia", "psicologo", "terapia"]],
  ["salario", ["salario", "pagamento", "freela", "freelance", "pro labore", "prolabore", "comissao", "bonus", "decimo"]],
  ["reserva", ["reserva", "poupanca", "investimento", "investi", "guardei", "aplicacao", "cdb", "tesouro", "cofrinho", "caixinha", "cofre"]],
];

const RECEITA = /\b(recebi|recebido|receita|entrada|ganhei|salario|freela|freelance|reembolso|pix recebido|vendi|venda|comissao|bonus|pro labore|prolabore|resgatei|resgate|resgatar)\b/;

function escolherCategoria(texto, categories, regras, desc) {
  const porRegra = categoriaPorRegra(desc || texto, regras);
  if (porRegra && categories.includes(porRegra)) return porRegra;

  const lista = categories.map((c) => [c, normalizar(c)]);
  // 1. O nome de uma categoria da pessoa aparece na frase.
  const direta = lista.find(([, n]) => n.length > 2 && ` ${texto} `.includes(` ${n} `));
  if (direta) return direta[0];

  // 2. Palavra chave de uma categoria padrão que a pessoa tenha.
  for (const [base, palavras] of PALAVRAS) {
    if (palavras.some((p) => ` ${texto} `.includes(` ${p} `))) {
      const achou = lista.find(([, n]) => n.startsWith(base.slice(0, 5)) || n.includes(base));
      if (achou) return achou[0];
    }
  }
  return null;
}

function distancia(a, b) {
  const m = a.length;
  const n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j += 1) d[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[m][n];
}

function lerValor(bruto) {
  // "1.234,56" -> 1234.56 ; "45,9" -> 45.9 ; "45.90" -> 45.9 ; "3200" -> 3200
  let t = bruto.replace(/\s/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

export function parseValorBR(texto) {
  return lerValor(String(texto || "").replace(/r\$/i, "").trim()) || 0;
}

function isoHoje(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseRapido(frase, { categories = [], cartoes = [], bancos = [], cofrinhos = [], regras = {} } = {}) {
  // O reconhecimento de voz às vezes escreve "dez e trinta e cinco" como
  // horário (10:35). Aqui isso vira valor com centavos (10,35).
  const original = (frase || "").trim().replace(/\b(\d{1,4}):(\d{2})\b/g, "$1,$2");
  let texto = normalizar(original);
  const remover = [];

  // Compra antiga já no meio: "parcela 5 de 10", "parcela 5/10".
  // Sai da frase antes da data, senão "5/10" viraria 5 de outubro.
  let numParcelas = null;
  let parcelaAtual = 1;
  const mAtual = texto.match(/\bparcelas?\s+(\d{1,2})\s*(?:de|\/)\s*(\d{1,2})\b/);
  if (mAtual) {
    const atual = parseInt(mAtual[1], 10);
    const total = parseInt(mAtual[2], 10);
    if (total >= 2 && total <= 48 && atual >= 1 && atual <= total) {
      numParcelas = total;
      parcelaAtual = atual;
    }
    texto = texto.replace(mAtual[0], " ").replace(/\s+/g, " ").trim();
  }

  // Parcelas: "3x", "em 3 vezes", "parcelado em 3"
  const mParc = numParcelas ? null : texto.match(/\b(?:em\s+)?(\d{1,2})\s*(?:x|vezes)\b/) || texto.match(/\bparcelad[oa]\s+em\s+(\d{1,2})\b/);
  if (mParc) {
    const n = parseInt(mParc[1], 10);
    if (n >= 2 && n <= 48) numParcelas = n;
    remover.push(mParc[0]);
  }
  const fixa = /\b(fixo|fixa|todo mes|todos os meses|mensal|mensalidade|assinatura)\b/.test(texto);

  // Data
  let date = isoHoje();
  const mData = texto.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (/\banteontem\b/.test(texto)) {
    date = isoHoje(-2);
    remover.push("anteontem");
  } else if (/\bontem\b/.test(texto)) {
    date = isoHoje(-1);
    remover.push("ontem");
  } else if (/\bamanha\b/.test(texto)) {
    date = isoHoje(1);
    remover.push("amanha");
  } else if (mData) {
    const ano = mData[3] ? (mData[3].length === 2 ? `20${mData[3]}` : mData[3]) : String(new Date().getFullYear());
    date = `${ano}-${mData[2].padStart(2, "0")}-${mData[1].padStart(2, "0")}`;
    remover.push(mData[0]);
  } else {
    const mDia = texto.match(/\bdia\s+(\d{1,2})\b/);
    if (mDia) {
      const hoje = isoHoje();
      date = `${hoje.slice(0, 7)}-${mDia[1].padStart(2, "0")}`;
      remover.push(mDia[0]);
    }
  }
  remover.push("hoje");

  // Valor: o último número que não é parcela nem data.
  let semRuido = texto;
  remover.forEach((r) => (semRuido = semRuido.replace(r, " ")));
  const numeros = [...semRuido.matchAll(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?:\s*(?:reais|real|conto|contos|pila))?/g)];
  let value = null;
  let valorToken = null;
  for (let i = numeros.length - 1; i >= 0; i -= 1) {
    const v = lerValor(numeros[i][1]);
    if (v && v > 0) {
      value = v;
      valorToken = numeros[i][0];
      break;
    }
  }
  if (valorToken) remover.push(valorToken);

  // Tipo
  const type = RECEITA.test(texto) ? "receita" : "despesa";

  const palavras = texto.split(" ");
  const candidatos = [];
  palavras.forEach((w, i) => {
    candidatos.push([w, w]);
    if (i < palavras.length - 1) candidatos.push([`${w} ${palavras[i + 1]}`, `${w}${palavras[i + 1]}`]);
  });
  const naConta = /\b(debito|pix|conta|transferencia|ted|boleto)\b/.test(texto);
  const noCredito = /\b(credito|cartao)\b/.test(texto);
  const cofrinhoDito = /\b(cofrinho|cofrinhos|caixinha|caixinhas|cofre)\b/.test(texto);

  // Cartão: pelo nome (aceita pequenas diferenças, como "nubank" e "nu banck");
  // ou "crédito/cartão" quando só existe um cartão.
  let cardId = "";
  let banco = "";
  let cofrinhoId = "";
  if (type === "despesa" && !cofrinhoDito) {
    let melhor = null;
    cartoes.forEach((c) => {
      const alvo = normalizar(c.nome).replace(/[^a-z0-9]/g, "");
      if (alvo.length < 2) return;
      candidatos.forEach(([token, junto]) => {
        const limpo = junto.replace(/[^a-z0-9]/g, "");
        if (limpo.length < 2) return;
        const tolerancia = alvo.length >= 6 ? 2 : alvo.length >= 4 ? 1 : 0;
        const dist = distancia(limpo, alvo);
        if (dist <= tolerancia && (!melhor || dist < melhor.dist || (dist === melhor.dist && token.length > melhor.token.length))) {
          melhor = { id: c.id, token, dist };
        }
      });
    });
    if (melhor) {
      remover.push(melhor.token);
      // O nome do cartão não deve influenciar categoria nem situação.
      texto = ` ${texto} `.replace(` ${melhor.token} `, " ").trim();
      const card = cartoes.find((c) => c.id === melhor.id);
      // "no débito nubank": o nome bate com o cartão, mas o gasto foi na conta.
      if (naConta && !noCredito && bancoDoCartao(card)) banco = bancoDoCartao(card);
      else cardId = melhor.id;
    }
  }

  // Banco: só os bancos que a pessoa usa, para não confundir "inter" ou
  // "original" de uma descrição qualquer com um banco.
  if (!cardId && !banco && bancos.length) {
    let achou = null;
    bancos.forEach((b) => {
      const nomes = [normalizar(b.nome), ...(b.aliases || [])];
      candidatos.forEach(([token, junto]) => {
        nomes.forEach((n) => {
          const alvo = n.replace(/[^a-z0-9]/g, "");
          const limpo = junto.replace(/[^a-z0-9]/g, "");
          if (alvo.length < 2 || limpo.length < 2) return;
          const tol = alvo.length >= 6 ? 1 : 0;
          const d = distancia(limpo, alvo);
          if (d <= tol && (!achou || d < achou.d || (d === achou.d && token.length > achou.token.length))) achou = { key: b.key, token, d };
        });
      });
    });
    if (achou) {
      remover.push(achou.token);
      texto = ` ${texto} `.replace(` ${achou.token} `, " ").trim();
      const cardsDoBanco = cartoes.filter((c) => bancoDoCartao(c) === achou.key);
      if (type === "despesa" && !cofrinhoDito && noCredito && cardsDoBanco.length) cardId = cardsDoBanco[0].id;
      else banco = achou.key;
    }
  }

  if (!cardId && !banco && type === "despesa" && noCredito && !naConta && cartoes.length === 1) {
    cardId = cartoes[0].id;
  }

  // Cofrinho: "guardei 200 no cofrinho nubank", "resgatei 100 da caixinha".
  if (cofrinhoDito && cofrinhos.length) {
    const doBanco = banco ? cofrinhos.filter((c) => c.banco === banco) : cofrinhos;
    const nomeLimpo = (c) => normalizar(c.nome).replace(/\b(cofrinho|caixinha)\b/g, "").trim();
    const pelaPalavra = doBanco.find((c) => nomeLimpo(c).length > 2 && ` ${texto} `.includes(` ${nomeLimpo(c)} `));
    const escolhido = pelaPalavra || (doBanco.length === 1 ? doBanco[0] : null);
    if (escolhido) {
      cofrinhoId = escolhido.id;
      banco = escolhido.banco || banco;
      cardId = "";
      if (pelaPalavra) remover.push(nomeLimpo(pelaPalavra));
    }
  }

  // Situação: no cartão vai para a fatura (a pagar). Fora dele, um gasto
  // anotado na hora normalmente já foi pago.
  let jaPago = !cardId && !numParcelas && !fixa;
  if (cofrinhoId) jaPago = true;
  if (/\b(vou pagar|a pagar|pendente|boleto|vence|vencimento|devo)\b/.test(texto)) jaPago = false;
  if (/\b(paguei|pago|quitei)\b/.test(texto)) jaPago = true;

  // Descrição: a frase sem valor, data, cartão e palavras de ligação.
  const ruido = /\b(no|na|com|de|do|da|em|pelo|pela|via|pix|debito|credito|cartao|dinheiro|reais|real|r\$|hoje|paguei|pago|vou pagar|a pagar|pendente|fixo|fixa|todo mes|mensal|parcelado|parcelada|vezes|recebi|recebido|ganhei|gastei|comprei|guardei|cofrinho|caixinha|cofre|resgatei|resgate|transferencia)\b/g;
  let desc = texto;
  remover.forEach((r) => r && (desc = desc.replace(r, " ")));
  desc = desc
    // "na conta" diz onde pagou; "conta de luz" é a própria descrição.
    .replace(/\b(na|da|pela|para a|pra) conta\b/g, " ")
    .replace(ruido, " ")
    .replace(/\b(lancar|lanca|lance|lancamento|anotar|anota|anote|adicionar|adiciona|registrar|registra|colocar|coloca|coloque|botar|bota|novo|nova)\b/g, " ")
    .replace(/[:;,.!?]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Volta a acentuação original quando a palavra existe na frase digitada.
  const palavrasOriginais = original.split(/\s+/);
  desc = desc
    .split(" ")
    .map((p) => palavrasOriginais.find((o) => normalizar(o) === p) || p)
    .join(" ");
  if (!desc && cofrinhoId) {
    const cof = cofrinhos.find((c) => c.id === cofrinhoId);
    desc = type === "receita" ? `Resgate do cofrinho ${cof.nome}` : `Guardado no cofrinho ${cof.nome}`;
  }
  if (!desc && type === "receita") desc = "Entrada";
  desc = desc.charAt(0).toUpperCase() + desc.slice(1);

  // O valor sai da frase antes: "internet 99" não pode virar transporte por causa do app 99.
  const textoSemValor = valorToken ? ` ${texto} `.replace(normalizar(valorToken), " ").trim() : texto;
  const category = escolherCategoria(textoSemValor, categories, regras, desc) || (categories.includes("Outros") ? "Outros" : categories[0] || "");

  return {
    desc,
    value,
    type,
    category,
    cardId,
    banco,
    cofrinhoId,
    date,
    repeticao: numParcelas ? "parcelada" : fixa ? "fixa" : "unica",
    numParcelas: numParcelas || 2,
    parcelaAtual,
    jaPago: type === "receita" ? true : jaPago,
    valido: Boolean(desc && value),
  };
}

// Reconhecimento de voz do navegador (Chrome, Edge, Android). Devolve null
// quando o aparelho não oferece.
export function criarReconhecimentoVoz() {
  const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  if (!SR) return null;
  const r = new SR();
  r.lang = "pt-BR";
  r.interimResults = true;
  r.maxAlternatives = 1;
  return r;
}

// Sugestão de categoria para o formulário completo. Devolve null quando não
// há pista, para não trocar a escolha da pessoa à toa.
export function sugerirCategoria(desc, categories, regras) {
  if (!desc || !desc.trim()) return null;
  return escolherCategoria(normalizar(desc), categories, regras, desc);
}
