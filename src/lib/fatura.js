// Regras de qual fatura do cartão recebe cada lançamento.

// Compra nova feita depois do fechamento entra na fatura do mês seguinte.
export function faturaMesDaCompra(dateISO, diaFechamento) {
  const [y, m, d] = dateISO.split("-").map(Number);
  const fecha = Number(diaFechamento) || 0;
  if (!fecha || d <= fecha) return `${y}-${String(m).padStart(2, "0")}`;
  const next = new Date(y, m, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
}

// Soma meses a uma chave "AAAA-MM".
export function somarMeses(mesKey, n) {
  const [y, m] = mesKey.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Fatura em que cai o primeiro lançamento: a compra avulsa respeita o
// fechamento; parcela e despesa fixa entram na fatura do mês da data.
export function faturaPrevista(dateISO, repeticao, cartao) {
  if (!cartao || !dateISO) return null;
  return repeticao === "unica" ? faturaMesDaCompra(dateISO, cartao.diaFechamento) : dateISO.slice(0, 7);
}

// Mês em que o lançamento pesa no bolso: compra no cartão conta no mês da
// fatura em que cai; o resto conta no mês da data.
export function mesDoLancamento(e) {
  if (e.cardId && e.type !== "receita") return e.faturaMes || (e.date || "").slice(0, 7);
  return (e.date || "").slice(0, 7);
}

// Quantos meses vão de "de" até "ate" (as duas no formato AAAA-MM).
export function diferencaMeses(de, ate) {
  const [y1, m1] = de.split("-").map(Number);
  const [y2, m2] = ate.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}

// Dia em que a fatura de um mês vence. Se o vencimento vem antes do
// fechamento (fecha 28, vence 5), ele cai no mês seguinte.
export function vencimentoDaFatura(mesKey, cartao) {
  const fecha = Number(cartao?.diaFechamento) || 0;
  const vence = Number(cartao?.diaVencimento) || 10;
  const mes = fecha && vence <= fecha ? somarMeses(mesKey, 1) : mesKey;
  const [y, m] = mes.split("-").map(Number);
  const ultimo = new Date(y, m, 0).getDate();
  return `${mes}-${String(Math.min(vence, ultimo)).padStart(2, "0")}`;
}

// Data em que a conta precisa ser paga: compra no cartão vence junto com a
// fatura em que cai, não no dia da compra.
export function vencimentoDoLancamento(e, cartoes = []) {
  if (e.cardId && e.type !== "receita") {
    const cartao = cartoes.find((c) => c.id === e.cardId);
    if (cartao) return vencimentoDaFatura(mesDoLancamento(e), cartao);
  }
  return e.date;
}

// Mês de hoje no horário local (toISOString usa o horário de Londres e
// vira o mês antes da hora no último dia).
export function mesDeHoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
