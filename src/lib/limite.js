// Conta do limite de um cartão de crédito.
//
// O limite é consumido por tudo que ainda vai ser cobrado no cartão: a fatura
// do mês e as parcelas que caem nas faturas seguintes. Em alguns bancos
// (Shopee, por exemplo) os empréstimos usam o mesmo limite; nesse caso entra
// também o saldo devedor dos empréstimos do banco, que é o principal que
// falta pagar, sem os juros das parcelas.

import { bancoDoCartao } from "./bancos";

const pendente = (e) => (e.status || "pago") === "pendente";
const centavos = (v) => Math.round(v * 100) / 100;

export function contaDoLimite(card, entries = [], debts = [], mesFatura = null) {
  const limite = Number(card?.limite) || 0;
  const doCartao = entries.filter((e) => e.cardId === card.id && e.type !== "receita");

  // Tudo que ainda vai ser cobrado neste cartão, em qualquer fatura.
  const futuro = centavos(doCartao.filter(pendente).reduce((s, e) => s + e.amount, 0));
  const faturaMes = mesFatura
    ? centavos(doCartao.filter((e) => (e.faturaMes || (e.date || "").slice(0, 7)) === mesFatura).reduce((s, e) => s + e.amount, 0))
    : 0;

  const compartilhado = Boolean(card?.limiteCompartilhado);
  const banco = bancoDoCartao(card);
  const emprestimos = compartilhado && banco ? debts.filter((d) => d.tipo === "emprestimo" && d.banco === banco) : [];
  // Empréstimo quitado não ocupa mais limite, mesmo que o saldo tenha ficado gravado.
  const ativos = emprestimos.filter((d) => entries.some((e) => e.emprestimoId === d.id && pendente(e)));
  const saldoEmprestimos = centavos(ativos.reduce((s, d) => s + (Number(d.saldoDevedor) || 0), 0));
  const semSaldo = ativos.filter((d) => !(Number(d.saldoDevedor) > 0));

  const utilizado = centavos(futuro + saldoEmprestimos);
  const sobra = centavos(limite - utilizado);

  return {
    limite,
    futuro,
    faturaMes,
    compartilhado,
    emprestimos: ativos,
    saldoEmprestimos,
    semSaldo,
    utilizado,
    disponivel: limite > 0 ? Math.max(sobra, 0) : null,
    excesso: limite > 0 && sobra < 0 ? centavos(-sobra) : 0,
    usoPct: limite > 0 ? Math.min((utilizado / limite) * 100, 100) : 0,
  };
}
