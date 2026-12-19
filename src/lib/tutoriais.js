// Roteiros dos vídeos de passo a passo (tocados pelo TutorialVideo).
// Os valores são de exemplo.

const titulo = (txt) => ({ t: "titulo", txt });
const campo = (id, rotulo, valor, extra = {}) => ({ t: "campo", id, rotulo, valor, ...extra });
const botao = (id, txt, primario = false, extra = {}) => ({ t: "botao", id, txt, primario, ...extra });
const seg = (id, itens, ativo) => ({ t: "seg", id, itens, ativo });
const check = (id, txt, on) => ({ t: "check", id, txt, on });
const card = (id, rotulo, valor, extra = {}) => ({ t: "card", id, rotulo, valor, ...extra });
const linha = (id, txt, valor, extra = {}) => ({ t: "linha", id, txt, valor, ...extra });
const aviso = (id, txt, cor) => ({ t: "aviso", id, txt, cor });
const lado = (...itens) => ({ t: "lado", itens });

const VERDE = "var(--income)";
const VERMELHO = "var(--expense)";

// 1. Lançamento rápido
const rapido = (() => {
  const base = (valor, extra = []) => [
    titulo("Lançamento rápido"),
    lado(campo("frase", "", valor, { dica: "Ex.: mercado 80 no débito itaú", flex: 4 }), botao("lancar", "Lançar", true)),
    ...extra,
  ];
  const previa = [
    linha("prev1", "Almoço", "− R$ 45,00", { cor: VERMELHO }),
    linha("prev2", "Alimentação · Cartão Nubank · a pagar"),
  ];
  return {
    id: "rapido",
    titulo: "Lançar um gasto em segundos",
    passos: [
      { tela: "Visão geral", els: base("almoço 45 no crédito nubank"), foco: "frase", digitar: "frase", legenda: "Escreva o gasto do jeito que você falaria. Também dá para tocar no microfone e falar." },
      { tela: "Visão geral", els: base("almoço 45 no crédito nubank", previa), foco: "prev2", legenda: "O app separa sozinho o valor, a categoria, a data e o cartão." },
      { tela: "Visão geral", els: base("almoço 45 no crédito nubank", previa), foco: "lancar", clique: true, legenda: "Confira e toque em Lançar." },
      { tela: "Visão geral", els: base("", [aviso("ok", "\"Almoço\": R$ 45,00 na fatura de janeiro do cartão Nubank.")]), foco: "ok", legenda: "Pronto. A compra já entrou na fatura certa." },
    ],
  };
})();

// 2. Parcelada
const parcelada = (() => {
  const tela = (o = {}) => [
    titulo("Novo lançamento"),
    lado(campo("desc", "Descrição", o.desc ?? "Geladeira", { flex: 2 }), campo("valor", "Valor de cada parcela", o.valor ?? "280,00")),
    seg("rep", ["Única", "Parcelada", "Fixa"], o.rep || "Única"),
    ...(o.rep === "Parcelada" ? [lado(campo("qtd", "Quantas parcelas", o.qtd ?? "10"), campo("pri", "Primeira parcela", "jan/2027"))] : []),
    ...(o.previa
      ? [linha("p1", "jan/27 · com a parcela, sobra", "R$ 1.150", { cor: VERDE }), linha("p2", "mar/27 · com a parcela, sobra", "R$ 380", { cor: VERMELHO })]
      : []),
    botao("lancar", "Lançar", true),
  ];
  return {
    id: "parcelada",
    titulo: "Lançar uma compra parcelada",
    passos: [
      { tela: "Novo lançamento", els: tela({ desc: "Geladeira", valor: "" }), foco: "desc", digitar: "desc", legenda: "Em Novo lançamento, escreva o que comprou." },
      { tela: "Novo lançamento", els: tela({ valor: "280,00" }), foco: "valor", digitar: "valor", legenda: "Coloque o valor de cada parcela, não o total." },
      { tela: "Novo lançamento", els: tela(), foco: "rep", clique: true, legenda: "Escolha Parcelada." },
      { tela: "Novo lançamento", els: tela({ rep: "Parcelada", qtd: "10" }), foco: "qtd", digitar: "qtd", legenda: "Diga em quantas vezes. Compra antiga? Informe a parcela em que ela está." },
      { tela: "Novo lançamento", els: tela({ rep: "Parcelada", previa: true }), foco: "p2", legenda: "Antes de salvar, veja quanto sobra em cada mês com a parcela." },
      { tela: "Novo lançamento", els: tela({ rep: "Parcelada", previa: true }), foco: "lancar", clique: true, legenda: "Toque em Lançar. Cada parcela entra no seu mês." },
    ],
  };
})();

// 3. Conta ou entrada fixa com prazo
const fixa = (() => {
  const tela = (o = {}) => [
    seg("tipo", ["Saída", "Entrada"], o.tipo || "Saída"),
    lado(campo("desc", "Descrição", o.desc ?? "Aluguel", { flex: 2 }), campo("valor", "Valor", o.valor ?? "1.200,00")),
    seg("rep", ["Única", "Parcelada", "Fixa"], o.fixa ? "Fixa" : "Única"),
    ...(o.fixa ? [seg("prazo", ["Sem data para acabar", "Até um mês"], o.ate ? "Até um mês" : "Sem data para acabar")] : []),
    ...(o.ate ? [campo("mes", "Último mês", o.mes ?? "dez/2027")] : []),
    ...(o.aviso ? [aviso("ok", "\"Aluguel\": conta fixa de R$ 1.200,00 todo mês até dezembro de 2027 (12 meses).")] : []),
    botao("lancar", "Lançar", true),
  ];
  return {
    id: "fixa",
    titulo: "Conta ou entrada que se repete todo mês",
    passos: [
      { tela: "Novo lançamento", els: tela({ desc: "Aluguel", valor: "" }), foco: "desc", digitar: "desc", legenda: "Escolha Saída para conta ou Entrada para salário e escreva o nome." },
      { tela: "Novo lançamento", els: tela(), foco: "rep", clique: true, legenda: "Em repetição, escolha Fixa." },
      { tela: "Novo lançamento", els: tela({ fixa: true }), foco: "prazo", clique: true, legenda: "Se ela tem fim, escolha Até um mês. Sem fim, o app lança os próximos meses e avisa quando for estender." },
      { tela: "Novo lançamento", els: tela({ fixa: true, ate: true, mes: "dez/2027" }), foco: "mes", digitar: "mes", legenda: "Informe o último mês. Na entrada fixa, o dia da data vira o dia de recebimento." },
      { tela: "Novo lançamento", els: tela({ fixa: true, ate: true, aviso: true }), foco: "lancar", clique: true, legenda: "Lance. Todos os meses até o fim já aparecem nos meses seguintes." },
    ],
  };
})();

// 4. Adiantamento salarial
const salario = (() => {
  const detalhe = (o = {}) => [
    titulo("Salário · entrada fixa"),
    linha("valor", "Salário bruto por mês", "R$ 5.000,00"),
    linha("dia", "Dia de recebimento", "todo dia 5"),
    ...(!o.form ? [lado(botao("estender", "Estender 12 meses"), botao("adiant", "Tem adiantamento?"))] : []),
    ...(o.form
      ? [
          check("tem", "Tem adiantamento", o.on),
          ...(o.on
            ? [
                lado(campo("diaAd", "Dia do adiantamento", o.dia ?? "20"), campo("inicio", "Primeiro adiantamento em", o.inicio ?? "jan/2027")),
                seg("tipoAd", ["Fixo em reais", "% do salário"], "% do salário"),
                campo("pct", "Valor", o.pct ?? "40"),
                botao("salvar", "Salvar", true),
              ]
            : []),
        ]
      : []),
  ];
  return {
    id: "salario",
    titulo: "Salário com adiantamento",
    passos: [
      { tela: "Despesas", els: [titulo("Janeiro de 2027"), linha("sal", "Salário · fixa", "+ R$ 5.000,00", { cor: VERDE }), linha("l2", "Aluguel · fixa", "− R$ 1.200,00", { cor: VERMELHO })], foco: "sal", clique: true, legenda: "Abra o seu salário, que já é uma entrada fixa. Ele é reaproveitado, nada é duplicado." },
      { tela: "Detalhes", novaTela: true, els: detalhe(), foco: "adiant", clique: true, legenda: "No quadro da entrada fixa, toque em Tem adiantamento?" },
      { tela: "Detalhes", els: detalhe({ form: true, on: false }), foco: "tem", clique: true, legenda: "Marque Tem adiantamento." },
      { tela: "Detalhes", els: detalhe({ form: true, on: true, dia: "20" }), foco: "diaAd", digitar: "diaAd", legenda: "Informe o dia em que o adiantamento cai." },
      { tela: "Detalhes", els: detalhe({ form: true, on: true, inicio: "jan/2027" }), foco: "inicio", digitar: "inicio", legenda: "Escolha o mês do primeiro adiantamento. Ele pode ser antes do primeiro salário programado." },
      { tela: "Detalhes", els: detalhe({ form: true, on: true, pct: "40" }), foco: "pct", digitar: "pct", legenda: "Diga se é um valor fixo ou uma porcentagem do salário." },
      { tela: "Detalhes", els: detalhe({ form: true, on: true }), foco: "salvar", clique: true, legenda: "Salve. O adiantamento de janeiro é descontado do salário de fevereiro." },
      {
        tela: "Visão geral",
        novaTela: true,
        els: [
          titulo("Salário em fevereiro de 2027"),
          linha("r1", "Adiantamento recebido em 20/02", "R$ 2.000,00", { cor: VERDE }),
          linha("r2", "Salário líquido em 05/02", "R$ 3.000,00", { cor: VERDE }),
          linha("r3", "bruto R$ 5.000,00 − adiantamento de janeiro R$ 2.000,00"),
          linha("r4", "Total do salário no ciclo", "R$ 5.000,00", { forte: true }),
        ],
        foco: "r4",
        dur: 3600,
        legenda: "O resumo do mês mostra o adiantamento, o líquido e o total. Nada é contado duas vezes.",
      },
    ],
  };
})();

// 5. Desconto fixo no salário
const desconto = (() => {
  const form = (o = {}) => [
    titulo("Adiantamento e descontos"),
    check("tem", "Tem adiantamento", true),
    linha("info", "Descontos fixos no salário"),
    ...(o.novo
      ? [
          lado(campo("nome", "Nome", o.nome ?? "Notebook", { flex: 2 }), campo("val", "Valor", o.val ?? "300,00")),
          lado(campo("de", "Do salário de", "mar/2027"), campo("ate", "Até o salário de", o.ate ?? "dez/2027")),
        ]
      : []),
    lado(botao("add", "+ Adicionar desconto"), botao("salvar", "Salvar", true)),
  ];
  return {
    id: "desconto",
    titulo: "Desconto fixo no salário com mês final",
    passos: [
      { tela: "Detalhes do salário", els: form(), foco: "add", clique: true, legenda: "No salário, abra Adiantamento e descontos e toque em Adicionar desconto." },
      { tela: "Detalhes do salário", els: form({ novo: true, nome: "Notebook", val: "" }), foco: "nome", digitar: "nome", legenda: "Dê um nome, como um bem comprado pela empresa." },
      { tela: "Detalhes do salário", els: form({ novo: true, val: "300,00" }), foco: "val", digitar: "val", legenda: "Coloque o valor descontado por mês." },
      { tela: "Detalhes do salário", els: form({ novo: true, ate: "dez/2027" }), foco: "ate", digitar: "ate", legenda: "Informe o primeiro e o último salário com desconto." },
      { tela: "Detalhes do salário", els: form({ novo: true }), foco: "salvar", clique: true, legenda: "Salve." },
      {
        tela: "Salário de março",
        novaTela: true,
        els: [
          titulo("Salário de março de 2027"),
          linha("b", "Salário bruto", "R$ 5.000,00"),
          linha("a", "Adiantamento de fevereiro", "−R$ 2.000,00", { cor: VERMELHO }),
          linha("n", "Notebook", "−R$ 300,00", { cor: VERMELHO }),
          linha("l", "Líquido que cai na conta", "R$ 2.700,00", { forte: true, cor: VERDE }),
        ],
        foco: "n",
        dur: 3400,
        legenda: "Cada salário do período mostra o desconto. Depois do mês final, ele para sozinho.",
      },
    ],
  };
})();

// 6. Cartão com limite compartilhado
const cartao = (() => {
  const form = (o = {}) => [
    titulo("Novo cartão · Shopee"),
    lado(campo("nome", "Nome do cartão", o.nome ?? "Shopee", { flex: 2 }), campo("lim", "Limite total", o.lim ?? "4.076,58")),
    lado(campo("fec", "Fechamento", "dia 3"), campo("ven", "Vencimento", "dia 10")),
    check("comp", "Limite compartilhado com empréstimos", Boolean(o.comp)),
    botao("salvar", "Salvar", true),
  ];
  return {
    id: "cartao",
    titulo: "Cadastrar cartão e limite compartilhado",
    passos: [
      { tela: "Contas e cartões", els: form({ nome: "Shopee", lim: "" }), foco: "nome", digitar: "nome", legenda: "Em Contas e cartões, dentro do banco, adicione o cartão com o nome." },
      { tela: "Contas e cartões", els: form({ lim: "4.076,58" }), foco: "lim", digitar: "lim", legenda: "Informe o limite e os dias de fechamento e vencimento. Assim cada compra cai na fatura certa." },
      { tela: "Contas e cartões", els: form(), foco: "comp", clique: true, legenda: "Se o banco divide o limite do cartão com empréstimos, ligue esta opção." },
      { tela: "Contas e cartões", els: form({ comp: true }), foco: "salvar", clique: true, legenda: "Salve. Lembre de informar o saldo devedor de cada empréstimo do banco." },
      {
        tela: "Cartão Shopee",
        novaTela: true,
        els: [
          titulo("Cartão Shopee"),
          card("disp", "Limite disponível", "R$ 778,15", { cor: VERDE, sub: "toque para ver a conta" }),
          linha("d1", "Limite total", "R$ 4.076,58"),
          linha("d2", "Tudo a cobrar no cartão", "R$ 775,42"),
          linha("d3", "Saldo devedor dos empréstimos", "R$ 2.523,01"),
        ],
        foco: "disp",
        dur: 3600,
        legenda: "O disponível desconta as compras e os empréstimos. Se passar do limite, aparece Limite estourado.",
      },
    ],
  };
})();

// 7. Empréstimo com saldo devedor
const emprestimo = (() => {
  const form = (o = {}) => [
    titulo("Itaú · novo empréstimo"),
    lado(campo("nome", "Nome", o.nome ?? "Empréstimo pessoal", { flex: 2 }), campo("parc", "Valor da parcela", "412,30")),
    lado(campo("qtd", "Quantas parcelas", "24"), campo("pagas", "Já pagou quantas", "6")),
    campo("saldo", "Saldo devedor (opcional)", o.saldo ?? "6.180,00"),
    botao("criar", "Criar empréstimo", true),
  ];
  return {
    id: "emprestimo",
    titulo: "Cadastrar um empréstimo",
    passos: [
      { tela: "Contas e cartões", els: form({ nome: "Empréstimo pessoal" }), foco: "nome", digitar: "nome", legenda: "Abra o banco em Contas e cartões e use Empréstimo." },
      { tela: "Contas e cartões", els: form(), foco: "pagas", legenda: "Informe o valor da parcela, quantas são e quantas já pagou. As que faltam entram como a pagar." },
      { tela: "Contas e cartões", els: form({ saldo: "6.180,00" }), foco: "saldo", digitar: "saldo", legenda: "O saldo devedor é o principal que falta, sem juros. Ele entra no limite compartilhado do cartão." },
      { tela: "Contas e cartões", els: form(), foco: "criar", clique: true, legenda: "Crie. Dá para atualizar o saldo devedor depois, abrindo o empréstimo." },
    ],
  };
})();

// 8. Pagar fatura
const fatura = {
  id: "fatura",
  titulo: "Pagar a fatura do cartão",
  passos: [
    { tela: "Despesas", els: [titulo("Janeiro de 2027"), linha("fat", "Fatura Nubank · vence 10/01", "R$ 1.240,00", { cor: VERMELHO }), botao("pagar", "Pagar fatura"), linha("l2", "Conta de luz", "R$ 180,00")], foco: "fat", legenda: "Em Despesas, as compras de cada cartão aparecem juntas como uma fatura." },
    { tela: "Despesas", els: [titulo("Janeiro de 2027"), linha("fat", "Fatura Nubank · vence 10/01", "R$ 1.240,00", { cor: VERMELHO }), botao("pagar", "Pagar fatura"), linha("l2", "Conta de luz", "R$ 180,00")], foco: "pagar", clique: true, legenda: "Toque em Pagar fatura." },
    { tela: "Despesas", els: [aviso("conf", "Pagar a fatura de jan/27 do Nubank? R$ 1.240,00 em 14 compras. Todas ficam como pagas."), botao("ok", "OK", true)], foco: "ok", clique: true, legenda: "Confirme. Todas as compras da fatura ficam pagas de uma vez." },
    { tela: "Despesas", els: [titulo("Janeiro de 2027"), linha("fat", "Fatura de jan/27 paga", "R$ 1.240,00", { cor: VERDE }), linha("l2", "Conta de luz", "R$ 180,00")], foco: "fat", legenda: "Pronto. A fatura sai do A pagar no mês." },
  ],
};

// 9. Marcar como pago
const pago = {
  id: "pago",
  titulo: "Marcar uma conta como paga",
  passos: [
    { tela: "Despesas", els: [titulo("Janeiro de 2027"), seg("filtro", ["Todas", "Pendentes", "Pagas"], "Pendentes"), linha("luz", "Conta de luz · a pagar", "R$ 180,00", { cor: VERMELHO }), linha("agua", "Água · a pagar", "R$ 95,00", { cor: VERMELHO })], foco: "luz", clique: true, legenda: "Em Despesas, use Pendentes para ver o que falta e toque na conta." },
    { tela: "Detalhes", novaTela: true, els: [titulo("Conta de luz"), card("v", "Saída", "−R$ 180,00", { cor: VERMELHO }), seg("sit", ["Pago", "A pagar"], "A pagar")], foco: "sit", clique: true, legenda: "Em Situação, toque em Pago." },
    { tela: "Detalhes", els: [titulo("Conta de luz"), card("v", "Saída", "−R$ 180,00", { cor: VERMELHO }), seg("sit", ["Pago", "A pagar"], "Pago"), aviso("ok", "Pago. Esse dinheiro já saiu e entra nos gastos do mês.")], foco: "ok", legenda: "Pronto. Ela sai do A pagar no mês." },
  ],
};

// 10. Busca por banco
const busca = (() => {
  const tela = (txt, achou) => [
    titulo("Despesas"),
    lado(campo("busca", "", txt, { dica: "Procurar por descrição, categoria ou pessoa", flex: 3 }), botao("devo", "Quanto devo até…")),
    ...(achou
      ? [linha("r0", "3 lançamentos encontrados em todos os meses"), linha("r1", "Mercado · débito Itaú", "R$ 212,40"), linha("r2", "Parcela empréstimo Itaú (7/24)", "R$ 412,30"), linha("r3", "Posto · cartão Itaú", "R$ 150,00")]
      : []),
  ];
  return {
    id: "busca",
    titulo: "Procurar por banco, cartão ou forma de pagamento",
    passos: [
      { tela: "Despesas", els: tela("itau", false), foco: "busca", digitar: "busca", legenda: "Na busca de Despesas, escreva o banco. Pode ser sem acento." },
      { tela: "Despesas", els: tela("itau", true), foco: "r2", dur: 3400, legenda: "Aparecem débito, Pix, cartão e empréstimo daquele banco, de todos os meses." },
    ],
  };
})();

// 11. Quanto devo até
const devo = (() => {
  const modal = (o = {}) => [
    titulo("Quanto devo até a data"),
    campo("data", "Até o dia", o.data ?? "15/01/2027"),
    seg("atalhos", ["Hoje", "Dia 10", "Dia 15", "Dia 20", "Fim do mês"], o.atalho || ""),
    ...(o.total
      ? [card("tot", "Devo até 15/01/2027", "R$ 1.820,00", { cor: VERMELHO, sub: "4 contas de jan/27" }), linha("c1", "Fatura Nubank · vence 10/01", "R$ 1.240,00"), linha("c2", "Conta de luz · vence 12/01", "R$ 180,00")]
      : []),
  ];
  return {
    id: "devo",
    titulo: "Quanto devo até uma data",
    passos: [
      { tela: "Despesas", els: [titulo("Despesas"), lado(campo("busca", "", "", { dica: "Procurar por descrição, categoria ou pessoa", flex: 3 }), botao("devo", "Quanto devo até…"))], foco: "devo", clique: true, legenda: "Em Despesas, ao lado da busca, toque em Quanto devo até." },
      { tela: "Quanto devo até", novaTela: true, els: modal({ data: "19/12/2026" }), foco: "atalhos", clique: true, legenda: "Escolha a data no calendário ou use um atalho, como Dia 15." },
      { tela: "Quanto devo até", els: modal({ atalho: "Dia 15", total: true }), foco: "tot", dur: 3600, legenda: "Aparece o total pendente do dia 1 até a data, com a lista. Atrasadas de meses anteriores aparecem separadas." },
    ],
  };
})();

// 12. Saldo nas contas
const saldo = (() => {
  const modal = (o = {}) => [
    titulo("Saldo nas contas"),
    card("tot", "Total nas contas", o.total ?? "R$ 0,00", { cor: VERDE }),
    lado(linha("nu", "Nubank", o.nu ?? "não informado"), botao("inf", o.nu ? "Atualizar" : "Informar")),
    ...(o.form ? [lado(campo("val", "", o.val ?? "2.350,00", { dica: "Saldo, ex.: 1.250,00", flex: 2 }), campo("dt", "", "19/12/2026"), botao("salvar", "Salvar", true))] : []),
    linha("itau", "Itaú", "R$ 830,00"),
    linha("cof", "Cofrinhos (fora do total) · Viagem", "R$ 1.200,00", { cor: "var(--teal)" }),
  ];
  return {
    id: "saldo",
    titulo: "Ver o saldo de todas as contas",
    passos: [
      { tela: "Visão geral", els: [lado(card("livre", "Livre para gastar", "R$ 1.284,50", { escuro: true }), card("saldo", "Saldo nas contas", "R$ 830,00", { cor: "var(--teal)", sub: "toque para ver cada uma" }))], foco: "saldo", clique: true, legenda: "Na Visão geral, toque em Saldo nas contas." },
      { tela: "Saldo nas contas", novaTela: true, els: modal({ total: "R$ 830,00" }), foco: "inf", clique: true, legenda: "Cada conta aparece separada. Toque em Informar na conta que ainda não tem saldo." },
      { tela: "Saldo nas contas", els: modal({ total: "R$ 830,00", form: true, val: "2.350,00" }), foco: "val", digitar: "val", legenda: "Coloque o saldo que aparece no app do banco e a data." },
      { tela: "Saldo nas contas", els: modal({ total: "R$ 830,00", form: true }), foco: "salvar", clique: true, legenda: "Salve. Dali em diante o saldo anda com as entradas, débitos e Pix lançados na conta." },
      { tela: "Saldo nas contas", els: modal({ total: "R$ 3.180,00", nu: "R$ 2.350,00" }), foco: "cof", dur: 3600, legenda: "O total soma as contas. Os cofrinhos aparecem embaixo, sem entrar no total." },
    ],
  };
})();

// 13. Importar extrato
const importar = {
  id: "importar",
  titulo: "Importar o extrato do banco",
  passos: [
    { tela: "Menu", els: [linha("m1", "Visão geral"), linha("m2", "Despesas"), linha("imp", "Importar extrato"), linha("m3", "Convidar pessoas")], foco: "imp", clique: true, legenda: "No menu, toque em Importar extrato." },
    { tela: "Importar extrato", novaTela: true, els: [titulo("Importar extrato"), botao("arq", "Escolher arquivo OFX ou CSV", true), aviso("dica", "Baixe o arquivo no app ou site do banco, na tela de extrato, opção exportar.")], foco: "arq", clique: true, legenda: "Escolha o arquivo OFX ou CSV que você baixou do banco." },
    { tela: "Importar extrato", els: [titulo("extrato.ofx · 3 movimentações"), seg("onde", ["Conta corrente", "Cartão"], "Conta corrente"), linha("i1", "✓ Posto Shell · Transporte", "R$ 150,00"), linha("i2", "✓ Mercado Bom · Alimentação", "R$ 234,56"), linha("i3", "○ Netflix · possível repetido", "R$ 55,90", { cor: VERMELHO }), botao("imp", "Importar 2 lançamentos", true)], foco: "i3", legenda: "Diga se é conta ou cartão e revise as categorias. Repetidos já vêm desmarcados." },
    { tela: "Importar extrato", els: [titulo("extrato.ofx · 3 movimentações"), seg("onde", ["Conta corrente", "Cartão"], "Conta corrente"), linha("i1", "✓ Posto Shell · Transporte", "R$ 150,00"), linha("i2", "✓ Mercado Bom · Alimentação", "R$ 234,56"), linha("i3", "○ Netflix · possível repetido", "R$ 55,90", { cor: VERMELHO }), botao("imp", "Importar 2 lançamentos", true)], foco: "imp", clique: true, legenda: "Toque em Importar." },
  ],
};

// 14. Convidar pessoas
const convite = {
  id: "convite",
  titulo: "Dividir o caderno com alguém",
  passos: [
    { tela: "Menu", els: [linha("m1", "Visão geral"), linha("m2", "Importar extrato"), linha("conv", "Convidar pessoas"), linha("m3", "Configurações")], foco: "conv", clique: true, legenda: "No menu, toque em Convidar pessoas." },
    { tela: "Pessoas e convite", novaTela: true, els: [titulo("Convidar alguém para este caderno"), botao("gerar", "Gerar código de convite", true)], foco: "gerar", clique: true, legenda: "Gere um código de convite." },
    { tela: "Pessoas e convite", els: [titulo("Convidar alguém para este caderno"), card("cod", "Código do convite", "K7P2 9QXA", { sub: "vale por 7 dias" }), aviso("dica", "A outra pessoa entra em Pessoas e convite e cola o código.")], foco: "cod", dur: 3400, legenda: "Mande o código. Quem entrar vê e lança no mesmo caderno." },
  ],
};

export const TUTORIAIS = { rapido, parcelada, fixa, salario, desconto, cartao, emprestimo, fatura, pago, busca, devo, saldo, importar, convite };

// Os que aparecem na página inicial, em ordem.
export const TUTORIAIS_VITRINE = ["rapido", "parcelada", "salario", "devo", "saldo", "cartao"];
