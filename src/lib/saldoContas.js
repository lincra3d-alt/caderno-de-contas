// Saldo das contas bancárias.
//
// O app não lê o banco, então o ponto de partida é o saldo que a pessoa
// informa (com a data). Sem saldo informado, a conta parte do zero e mostra
// só o que foi lançado nela. Daí em diante ele anda sozinho com o que foi lançado
// naquela conta: entradas somam, débito e Pix pagos saem, e guardar ou
// resgatar do cofrinho move o dinheiro entre a conta e o cofrinho.
// Compra no cartão só mexe no saldo quando a fatura é paga dizendo de qual
// conta saiu. Por isso vale atualizar o saldo de vez em quando.

import { bancosEmUso, bancoDoLancamento } from "./bancos";

export function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;

export function saldoCofrinho(c, entries) {
  return r2(
    entries
      .filter((e) => e.cofrinhoId === c.id)
      .reduce((s, e) => s + (e.type === "receita" ? -e.amount : e.amount), Number(c.saldoInicial) || 0)
  );
}

export function docDoBanco(key, debts) {
  return debts.find((d) => d.tipo === "banco" && d.banco === key) || null;
}

// Dia em que o dinheiro realmente entrou ou saiu: o dia em que a pessoa
// marcou como pago ou recebido. Lançamento antigo, sem esse registro, usa a
// própria data.
const diaEfetivo = (e) => e.pagoEm || e.date;

// Conta onde o dinheiro entra ou sai: a escolhida ao pagar ("pago com qual
// conta"); sem escolha, a conta do lançamento. Compra no cartão só mexe na
// conta quando a fatura é paga dizendo de qual conta saiu.
function contaDoMovimento(e, debts) {
  if (e.pagoDe) return e.pagoDe;
  if (e.cardId) return null;
  return bancoDoLancamento(e, debts);
}

// Saldo da conta. Ele só anda com dinheiro de verdade:
//   entra  o que já caiu (entrada recebida)
//   sai    o que você pagou (débito, Pix, parcela marcada como paga)
// Conta a pagar ainda não paga não diminui nada: dívida não é saldo.
//
// Ponto de partida:
//   com saldo informado, o valor informado, e contam os movimentos depois dele.
//   Movimento no mesmo dia em que o saldo foi informado só conta se aconteceu
//   depois de informar (pagoEmTs maior que saldoAtualizadoEm): o saldo que a
//   pessoa viu no banco já incluía tudo o que tinha acontecido até ali.
//   Sem saldo informado, zero a partir da primeira entrada que caiu na conta.
//   Antes disso o app não sabe quanto tinha, então não inventa saldo negativo.
export function saldoDaConta(key, debts, entries, hoje = hojeISO()) {
  const d = docDoBanco(key, debts);
  const informado = Boolean(d && d.saldoConta != null && d.saldoData);
  const movs = entries.filter(
    (e) => contaDoMovimento(e, debts) === key && (e.status || "pago") !== "pendente" && diaEfetivo(e) <= hoje
  );
  // Transferência entre contas: sai de uma e entra na outra, sem ser gasto
  // nem renda.
  const transf = debts.filter((t) => t.tipo === "transferencia" && t.data <= hoje && (t.de === key || t.para === key));
  let inicio = null;
  if (!informado) {
    const chegadas = [
      ...movs.filter((e) => e.type === "receita").map(diaEfetivo),
      ...transf.filter((t) => t.para === key).map((t) => t.data),
    ].sort();
    inicio = chegadas[0] || null;
    if (!inicio) return { informado: false, temMovimento: false, base: 0, data: null, entradas: 0, saidas: 0, transferido: 0, saldo: 0 };
  }
  const conta = (dia, ts) => {
    if (!informado) return dia >= inicio;
    if (dia !== d.saldoData) return dia > d.saldoData;
    return Boolean(ts && d.saldoAtualizadoEm && ts > d.saldoAtualizadoEm);
  };
  let entradas = 0;
  let saidas = 0;
  movs.forEach((e) => {
    if (!conta(diaEfetivo(e), e.pagoEmTs)) return;
    if (e.type === "receita") entradas += e.amount;
    else saidas += e.amount;
  });
  let transferido = 0;
  transf.forEach((t) => {
    if (!conta(t.data, t.createdAt)) return;
    transferido += t.para === key ? Number(t.valor) : -Number(t.valor);
  });
  const base = informado ? r2(d.saldoConta) : 0;
  return {
    informado,
    temMovimento: true,
    base,
    data: informado ? d.saldoData : inicio,
    entradas: r2(entradas),
    saidas: r2(saidas),
    transferido: r2(transferido),
    saldo: r2(base + entradas - saidas + transferido),
  };
}

export function saldosDasContas(debts, entries, hoje = hojeISO()) {
  const bancos = bancosEmUso(debts, entries);
  const contas = bancos.map((b) => ({ banco: b, ...saldoDaConta(b.key, debts, entries, hoje) }));
  const cofrinhos = debts
    .filter((d) => d.tipo === "cofrinho")
    .map((c) => ({ cofrinho: c, banco: bancos.find((b) => b.key === c.banco) || null, saldo: saldoCofrinho(c, entries) }));
  const informadas = contas.filter((c) => c.informado);
  const comValor = contas.filter((c) => c.informado || c.temMovimento);
  return {
    contas,
    cofrinhos,
    total: r2(comValor.reduce((s, c) => s + c.saldo, 0)),
    qtdInformadas: informadas.length,
    qtdComValor: comValor.length,
    totalCofrinhos: r2(cofrinhos.reduce((s, c) => s + c.saldo, 0)),
  };
}
