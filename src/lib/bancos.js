// Catálogo dos bancos mais comuns no Brasil, com as cores de cada marca.
// Serve para reconhecer o banco pelo nome ("nu" -> Nubank) e para desenhar
// o selo de cada conta. Tudo roda no aparelho.

export const BANCOS = [
  { key: "nubank", nome: "Nubank", cor: "#820AD1", texto: "#FFFFFF", marca: "nu", aliases: ["nubank", "nu bank", "nu", "nubanck", "roxinho"] },
  { key: "itau", nome: "Itaú", cor: "#EC7000", texto: "#13207A", marca: "itaú", aliases: ["itau", "itau unibanco", "ita"] },
  { key: "bradesco", nome: "Bradesco", cor: "#CC092F", texto: "#FFFFFF", marca: "bradesco", aliases: ["bradesco", "bradesco cartoes"] },
  { key: "santander", nome: "Santander", cor: "#EC0000", texto: "#FFFFFF", marca: "santander", aliases: ["santander"] },
  { key: "bb", nome: "Banco do Brasil", cor: "#FCFC30", texto: "#465EFF", marca: "BB", aliases: ["banco do brasil", "bb", "brasil"] },
  { key: "caixa", nome: "Caixa", cor: "#005CA9", texto: "#FFFFFF", acento: "#F39200", marca: "CAIXA", aliases: ["caixa", "caixa economica", "cef"] },
  { key: "inter", nome: "Inter", cor: "#FF7A00", texto: "#FFFFFF", marca: "inter", aliases: ["inter", "banco inter"] },
  { key: "c6", nome: "C6 Bank", cor: "#1F1F1F", texto: "#FFFFFF", marca: "C6", aliases: ["c6", "c6 bank", "c seis"] },
  { key: "picpay", nome: "PicPay", cor: "#11C76F", texto: "#FFFFFF", marca: "PicPay", aliases: ["picpay", "pic pay"] },
  { key: "mercadopago", nome: "Mercado Pago", cor: "#00B1EA", texto: "#FFFFFF", marca: "MP", aliases: ["mercado pago", "mercadopago", "mercado livre"] },
  { key: "shopee", nome: "Shopee", cor: "#EE4D2D", texto: "#FFFFFF", marca: "Shopee", aliases: ["shopee", "shoppe", "shopee pay", "shopeepay", "spaylater", "shopi"] },
  { key: "pagbank", nome: "PagBank", cor: "#00A868", texto: "#FFFFFF", marca: "Pag", aliases: ["pagbank", "pagseguro", "pag bank"] },
  { key: "btg", nome: "BTG Pactual", cor: "#0D2240", texto: "#FFFFFF", marca: "BTG", aliases: ["btg", "btg pactual"] },
  { key: "xp", nome: "XP", cor: "#000000", texto: "#FFFFFF", marca: "XP", aliases: ["xp", "xp investimentos"] },
  { key: "neon", nome: "Neon", cor: "#00D7FF", texto: "#0B1E3F", marca: "neon", aliases: ["neon"] },
  { key: "next", nome: "Next", cor: "#00E676", texto: "#000000", marca: "next", aliases: ["next"] },
  { key: "sicoob", nome: "Sicoob", cor: "#003641", texto: "#7DB61C", marca: "sicoob", aliases: ["sicoob"] },
  { key: "sicredi", nome: "Sicredi", cor: "#3FA110", texto: "#FFFFFF", marca: "sicredi", aliases: ["sicredi"] },
  { key: "original", nome: "Banco Original", cor: "#00A651", texto: "#FFFFFF", marca: "original", aliases: ["original", "banco original"] },
  { key: "will", nome: "Will Bank", cor: "#FFD400", texto: "#1A1A1A", marca: "will", aliases: ["will", "will bank"] },
  { key: "banrisul", nome: "Banrisul", cor: "#0060A8", texto: "#FFFFFF", marca: "banrisul", aliases: ["banrisul"] },
  { key: "safra", nome: "Safra", cor: "#1B2A4A", texto: "#C9A961", marca: "safra", aliases: ["safra", "banco safra"] },
  { key: "porto", nome: "Porto Bank", cor: "#0046C0", texto: "#FFFFFF", marca: "porto", aliases: ["porto", "porto seguro", "porto bank"] },
  // Não é banco: é o dinheiro em papel, controlado como uma conta.
  { key: "dinheiro", nome: "Dinheiro em espécie", cor: "#2F855A", texto: "#FFFFFF", marca: "R$", especie: true, aliases: ["dinheiro", "especie", "em especie", "dinheiro em especie", "dinheiro vivo", "cash"] },
];

export const CHAVE_DINHEIRO = "dinheiro";

export function norm(texto) {
  return (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function distancia(a, b) {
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

const PORCHAVE = Object.fromEntries(BANCOS.map((b) => [b.key, b]));

// Banco que a pessoa digitou e não está no catálogo: ganha uma chave própria.
export function chaveCustom(nome) {
  return `custom:${norm(nome).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

// Informações de exibição de um banco, inclusive os que não estão no catálogo.
export function infoBanco(key, nomeSalvo) {
  if (PORCHAVE[key]) return PORCHAVE[key];
  const nome = nomeSalvo || (key || "").replace(/^custom:/, "").replace(/-/g, " ") || "Outro banco";
  return { key, nome: nome.charAt(0).toUpperCase() + nome.slice(1), cor: "#4A5568", texto: "#FFFFFF", marca: nome.slice(0, 2).toUpperCase(), aliases: [norm(nome)] };
}

// Sugestões enquanto a pessoa digita: "nu" -> Nubank, "ita" -> Itaú.
export function sugerirBancos(texto, limite = 6) {
  const t = norm(texto);
  if (!t) return [];
  const pontuados = [];
  BANCOS.forEach((b) => {
    const nomes = [norm(b.nome), ...b.aliases];
    let melhor = null;
    nomes.forEach((n) => {
      if (n === t) melhor = Math.min(melhor ?? 9, 0);
      else if (n.startsWith(t)) melhor = Math.min(melhor ?? 9, 1);
      else if (n.split(" ").some((p) => p.startsWith(t))) melhor = Math.min(melhor ?? 9, 2);
      else if (t.length >= 4 && distancia(t, n) <= 1) melhor = Math.min(melhor ?? 9, 3);
    });
    if (melhor !== null) pontuados.push([melhor, b]);
  });
  return pontuados.sort((a, b) => a[0] - b[0]).slice(0, limite).map(([, b]) => b);
}

// Reconhece o banco num nome livre, como o nome de um cartão ("Nubank Ultravioleta").
export function detectarBanco(texto) {
  const t = ` ${norm(texto).replace(/[^a-z0-9 ]/g, " ")} `;
  let melhor = null;
  BANCOS.forEach((b) => {
    b.aliases.forEach((a) => {
      if (t.includes(` ${a} `) && (!melhor || a.length > melhor.alias.length)) melhor = { banco: b, alias: a };
    });
  });
  if (melhor) return melhor.banco;
  // Pequenas diferenças de digitação em nomes longos: "nubanck", "bradesko".
  const palavras = t.trim().split(" ");
  for (const b of BANCOS) {
    for (const a of b.aliases) {
      if (a.length < 5 || a.includes(" ")) continue;
      if (palavras.some((p) => p.length >= 4 && distancia(p, a) <= 1)) return b;
    }
  }
  return null;
}

// A qual banco um cartão pertence: o escolhido no cadastro ou o que o nome indica.
export function bancoDoCartao(card) {
  if (!card) return null;
  if (card.banco) return card.banco;
  const b = detectarBanco(card.nome);
  return b ? b.key : null;
}

// A qual banco um lançamento pertence: conta direta, cartão ou cofrinho.
export function bancoDoLancamento(entry, debts) {
  if (entry.banco) return entry.banco;
  const ligado = entry.cardId || entry.cofrinhoId || entry.emprestimoId;
  if (!ligado) return null;
  const doc = debts.find((d) => d.id === ligado);
  if (!doc) return null;
  return doc.tipo === "cartao" ? bancoDoCartao(doc) : doc.banco || null;
}

// Todos os bancos que a pessoa usa: cadastrados, de cartões, empréstimos,
// cofrinhos e lançamentos. Devolve [{ key, nome }] em ordem de cadastro.
export function bancosEmUso(debts, entries = []) {
  const mapa = new Map();
  const add = (key, nome) => {
    if (key && !mapa.has(key)) mapa.set(key, infoBanco(key, nome));
  };
  debts
    .slice()
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    .forEach((d) => {
      if (d.tipo === "banco") add(d.banco, d.nome);
      else if (d.tipo === "cartao") add(bancoDoCartao(d));
      else if (d.tipo === "emprestimo" || d.tipo === "cofrinho") add(d.banco);
    });
  entries.forEach((e) => e.banco && add(e.banco));
  return Array.from(mapa.values());
}
