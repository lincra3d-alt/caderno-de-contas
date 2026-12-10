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
