// Configuração comercial e regras de acesso do Caderno de Contas.
// Troque os placeholders abaixo antes de publicar a cobrança.
export const ADMIN_EMAIL = "moneyday3d@gmail.com";
export const DIAS_TESTE = 7;
// Aviso de renovação para quem já paga: aparece quando faltam até
// 7 dias para o plano vencer (pagoAte).
export const DIAS_AVISO_RENOVACAO = 7;
export const PRECO_MENSAL = 9.9;
export const PRECO_TRIMESTRAL = 24.75;
export const PRECO_SEMESTRAL = 49.5;
export const PRECO_ANUAL = 99.9;

// Catálogo único dos planos vendáveis, usado na tela de planos, na
// landing, no banner, nas configurações e no painel do administrador.
// Trimestral é 2,5 meses de mensal por 90 dias e semestral é 5 meses
// de mensal por 180 dias. Mensal e trimestral são liberados desde o
// início, inclusive para quem nunca pagou. Semestral e anual só
// desbloqueiam depois do primeiro mês pago, como recompensa de quem
// continua.
export const PLANOS_ASSINATURA = [
  { id: "mensal", nome: "Mensal", preco: PRECO_MENSAL, dias: 30, meses: 1, periodo: "/mês", descricao: "30 dias de acesso após a confirmação do pagamento." },
  { id: "trimestral", nome: "Trimestral", preco: PRECO_TRIMESTRAL, dias: 90, meses: 3, periodo: "/3 meses", descricao: "90 dias de acesso após a confirmação. Você paga 2 meses e meio e usa 3." },
  { id: "semestral", nome: "Semestral", preco: PRECO_SEMESTRAL, dias: 180, meses: 6, periodo: "/6 meses", descricao: "180 dias de acesso após a confirmação. Você paga 5 meses e usa 6." },
  { id: "anual", nome: "Anual", preco: PRECO_ANUAL, dias: 365, meses: 12, periodo: "/ano", descricao: "365 dias de acesso após a confirmação. Você paga 10 meses e usa 12." },
];
export const PLANOS_PAGOS = PLANOS_ASSINATURA.map((plano) => plano.id);

export function planoAssinaturaPorId(planoId) {
  return PLANOS_ASSINATURA.find((plano) => plano.id === planoId) || null;
}

export function nomePlanoAssinatura(planoId) {
  return planoAssinaturaPorId(planoId)?.nome.toLowerCase() || planoId || "mensal";
}

// Mensal e trimestral são liberados desde o início. Semestral e
// anual só são pagáveis depois do primeiro mês pago. A trava é só da
// vitrine para o cliente: o administrador libera qualquer plano pelo
// painel, para qualquer pessoa.
export function planoPagavel(planoId, jaPagou) {
  if (planoId === "mensal" || planoId === "trimestral") return true;
  if (PLANOS_PAGOS.includes(planoId)) return Boolean(jaPagou);
  return false;
}

// Receita mensal estimada de um pagante: preço do plano dividido
// pelos meses dele. Plano desconhecido ou legado conta como mensal.
export function receitaMensalDoPlano(planoId) {
  const plano = planoAssinaturaPorId(planoId) || planoAssinaturaPorId("mensal");
  return plano.preco / plano.meses;
}

// Plano pago que continua gravado enquanto o trecho pago está
// vigente e cortesia ou código soma presente depois dele.
function planoPagoPreservado(assinante) {
  return PLANOS_PAGOS.includes(assinante?.plano) ? assinante.plano : "mensal";
}
export const CHAVE_PIX = "e4a97966-24b0-4644-bff7-ee90f075de24";
export const BENEFICIARIO_PIX = "Robson da Silva Adriano";
export const EMAIL_SUPORTE = "moneyday3d@gmail.com";
// Prazo prometido ao cliente para liberar o acesso depois que ele envia
// o comprovante do Pix para o suporte. Texto editável num lugar só: é
// exibido na modo só leitura do vencido, no modal de planos e na landing.
export const PRAZO_LIBERACAO = "em até 24 horas úteis";

export function ehAdmin(user) {
  return Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);
}

// Id do evento de cadastro no histórico. Cada nascimento de cadastro
// ganha um sufixo único: se o administrador excluir a assinatura e a
// pessoa entrar de novo, o novo cadastro grava um evento novo, sem
// tentar alterar o evento antigo, que continua imutável na linha do
// tempo. As regras só aceitam esse evento quando ainda não existe
// assinante antes do lote e o assinante criado no mesmo lote é o da
// própria pessoa, então usuário comum não forja cadastro de outra
// pessoa nem repete evento com a assinatura já existente.
export function idEventoCadastro(uid, sufixo = null) {
  const unico = sufixo || globalThis.crypto?.randomUUID?.();
  if (!uid || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(unico || "")) {
    throw new Error("Não foi possível gerar o registro do cadastro.");
  }
  return `cadastro-${uid}-${unico.toLowerCase()}`;
}

// Registro de assinante da conta administradora. O e-mail é a referência
// principal; o plano "admin" só pode ser gravado para essa conta (regras
// do Firestore), então também serve como identificação.
export function assinanteEhAdmin(assinante) {
  if (!assinante) return false;
  return Boolean(
    (assinante.email && assinante.email.toLowerCase() === ADMIN_EMAIL) ||
    assinante.plano === "admin"
  );
}

export function paraData(valor) {
  if (!valor) return null;
  if (typeof valor.toDate === "function") return valor.toDate();
  if (typeof valor.toMillis === "function") return new Date(valor.toMillis());
  const data = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(data.getTime()) ? null : data;
}

// Dois conceitos separados, que antes se confundiam num campo só:
//
// 1. "Já pagou alguma vez" (pagouDeVerdade): governa o desbloqueio
//    dos planos semestral e anual. É gravado pelo painel ao liberar
//    um pagamento confirmado e preservado em cortesia e resgate de
//    código, então quem já pagou um dia continua com semestral e
//    anual desbloqueados mesmo
//    durante um período de cortesia ou de código. Cadastros antigos,
//    sem o campo: pagoAte sem ultimoCodigo indica liberação pelo
//    painel (pagamento); com ultimoCodigo, a última liberação foi por
//    código e não prova pagamento.
export function pagouDeVerdade(assinante) {
  if (!assinante) return false;
  if (typeof assinante.pagouDeVerdade === "boolean") return assinante.pagouDeVerdade;
  return Boolean(assinante.pagoAte && !assinante.ultimoCodigo);
}

// 2. Trecho pago versus trecho de presente. O acesso total vai até
//    pagoAte. Dentro dele, o trecho pago vai até trechoPagoAte: é o
//    que conta como pagante e na receita. Cortesia e código somam no
//    fim do acesso total sem apagar o trecho pago: quem tem 300 dias
//    de anual pagos e ganha 1 dia de cortesia continua pagante e na
//    receita pelos 300 dias, e o dia extra é presente. Quando o
//    trecho pago acaba e só resta presente, o status vira liberado e
//    sai da receita. origemPresente guarda a origem do presente
//    vigente ("cortesia" ou "codigo"), para o selo e os textos
//    continuarem certos mesmo com o plano mensal/anual preservado
//    durante o trecho pago.
//
//    Inferência de legado, igual no app e nas regras do Firestore:
//    sem trechoPagoAte, acessoPago true significa trecho pago até
//    pagoAte e acessoPago false significa sem trecho pago. Sem
//    acessoPago, só pagoAte sem ultimoCodigo indica trecho pago até
//    pagoAte. pagouDeVerdade true, sozinho, prova apenas que a pessoa
//    já pagou alguma vez: se também há ultimoCodigo e não há
//    acessoPago nem trechoPagoAte, a última liberação conhecida foi
//    por código e o cadastro legado não guarda onde terminava um
//    eventual trecho pago anterior. Nesse caso não se inventa trecho
//    pago até pagoAte, porque isso contaria dias de código como
//    receita e ainda divergia da regra, que recusava outro resgate.
//    Limite: esse cadastro pode ficar fora da receita mesmo se ainda
//    havia dias pagos por baixo do código, até uma liberação nova
//    gravar trechoPagoAte explicitamente e congelar a leitura.
export function trechoPagoAte(assinante) {
  if (!assinante) return null;
  if ("trechoPagoAte" in assinante) return paraData(assinante.trechoPagoAte);
  const eraPago = typeof assinante.acessoPago === "boolean"
    ? assinante.acessoPago
    : Boolean(assinante.pagoAte && !assinante.ultimoCodigo);
  return eraPago ? paraData(assinante.pagoAte) : null;
}

// "O acesso atual é pago": o trecho pago ainda está vigente. Governa
// o status pagante, o contador de pagantes e a receita estimada.
export function acessoPago(assinante, agora = new Date()) {
  const trecho = trechoPagoAte(assinante);
  return Boolean(trecho && trecho > agora);
}

// Origem do presente vigente, quando existe trecho de presente além
// do trecho pago ou sem trecho pago. Vale também para quem já pagou
// um dia. Cadastros antigos sem origemPresente: o plano cortesia ou
// codigo indica a origem, como antes.
export function origemPresente(assinante) {
  if (!assinante) return null;
  if (assinante.origemPresente === "cortesia" || assinante.origemPresente === "codigo") {
    return assinante.origemPresente;
  }
  if (assinante.plano === "cortesia") return "cortesia";
  if (assinante.plano === "codigo") return "codigo";
  return null;
}

// Origem do acesso quando ele já é só presente (status liberado):
// código de emergência ou cortesia. As duas são o mesmo estado
// "liberado": fora dos pagantes e fora da receita.
export function origemLiberacao(assinante, agora = new Date()) {
  if (!assinante || acessoPago(assinante, agora)) return null;
  return origemPresente(assinante);
}

// Existe trecho de presente depois do trecho pago?
export function temPresenteAposPago(assinante, agora = new Date()) {
  const total = paraData(assinante?.pagoAte);
  if (!total || total <= agora) return false;
  const trecho = trechoPagoAte(assinante);
  return Boolean(origemPresente(assinante) && (!trecho || total > trecho));
}

// Cortesia personalizada do painel: o administrador libera quanto
// quiser, em minutos, horas, dias ou meses. Mês vale 30 dias, a
// mesma conta do plano mensal (30 dias) e do anual (365 dias), para
// não haver duas contas de mês no app. Teto de 10 anos em qualquer
// unidade, o mesmo teto de dias do código de liberação (3650 dias):
// acima disso é erro de digitação, não cortesia.
export const UNIDADES_CORTESIA = [
  { id: "minutos", label: "minutos", singular: "minuto", minutos: 1 },
  { id: "horas", label: "horas", singular: "hora", minutos: 60 },
  { id: "dias", label: "dias", singular: "dia", minutos: 24 * 60 },
  { id: "meses", label: "meses", singular: "mês", minutos: 30 * 24 * 60 },
];
export const TETO_CORTESIA_MINUTOS = 3650 * 24 * 60;

export function unidadeCortesia(unidade) {
  return UNIDADES_CORTESIA.find((u) => u.id === unidade) || null;
}

// Valida quantidade + unidade da cortesia personalizada. Devolve
// { ok, minutos, erro }: minutos é a duração total quando ok.
export function validarCortesiaPersonalizada(quantidade, unidade) {
  const def = unidadeCortesia(unidade);
  if (!def) return { ok: false, minutos: 0, erro: "Escolha a unidade da cortesia: minutos, horas, dias ou meses." };
  const numero = typeof quantidade === "string" ? Number(quantidade.replace(",", ".")) : Number(quantidade);
  if (!Number.isFinite(numero) || numero <= 0) {
    return { ok: false, minutos: 0, erro: "Informe uma quantidade maior que zero para a cortesia." };
  }
  if (!Number.isInteger(numero)) {
    return { ok: false, minutos: 0, erro: "Use uma quantidade inteira, sem casas decimais." };
  }
  const minutos = numero * def.minutos;
  if (minutos > TETO_CORTESIA_MINUTOS) {
    return { ok: false, minutos: 0, erro: "A cortesia pode liberar no máximo 10 anos de uma vez. Confira a quantidade e a unidade." };
  }
  return { ok: true, minutos, erro: null };
}

export function textoDuracaoCortesia(quantidade, unidade) {
  const def = unidadeCortesia(unidade);
  if (!def) return `${quantidade} ${unidade}`;
  return `${quantidade} ${Number(quantidade) === 1 ? def.singular : def.label}`;
}

// Dados que a cortesia do painel grava no assinante, por duração em
// minutos. Soma no fim do acesso total a partir da base (teste ou
// acesso vigente não se perdem) e preserva o trecho pago: quem tem
// plano pago em dia continua pagante e na receita até o trecho pago
// acabar, e a cortesia é o presente depois dele. Quem não tem trecho
// pago vigente fica liberado por cortesia, fora da receita.
// pagouDeVerdade é preservado, então quem já pagou mantém semestral
// e anual desbloqueados. Não inventa ultimoCodigo.
export function dadosCortesiaDuracao(assinante, minutos, agora = new Date()) {
  const base = baseLiberacao(assinante, agora);
  const trecho = trechoPagoAte(assinante);
  const trechoVigente = Boolean(trecho && trecho > agora);
  return {
    pagoAte: new Date(base.getTime() + minutos * 60 * 1000),
    trechoPagoAte: trecho,
    plano: trechoVigente ? planoPagoPreservado(assinante) : "cortesia",
    origemPresente: "cortesia",
    pagouDeVerdade: pagouDeVerdade(assinante),
    acessoPago: trechoVigente,
    bloqueado: false,
  };
}

// Atalho em dias, mantido para quem já chama assim.
export function dadosCortesia(assinante, dias, agora = new Date()) {
  return dadosCortesiaDuracao(assinante, dias * 24 * 60, agora);
}

// Texto da confirmação da cortesia personalizada, com a data e a
// hora finais calculadas a partir da base. O aviso é honesto nos
// dois casos: com trecho pago vigente, a pessoa continua pagante e
// na receita até o trecho pago acabar e a cortesia é presente depois
// dele; sem trecho pago, fica liberada sem pagamento e fora da
// receita. Cortesia não desbloqueia semestral e anual de quem nunca pagou.
export function textoConfirmacaoCortesia(assinante, quantidade, unidade, agora = new Date()) {
  const validacao = validarCortesiaPersonalizada(quantidade, unidade);
  const nome = assinante?.nome || assinante?.email || "esta conta";
  if (!validacao.ok) return validacao.erro;
  const dados = dadosCortesiaDuracao(assinante, validacao.minutos, agora);
  const trecho = trechoPagoAte(assinante);
  const efeitoReceita = trecho && trecho > agora
    ? `A pessoa tem trecho pago até ${formatarDataHora(trecho)} e continua pagante e na receita até lá; a cortesia é presente depois do trecho pago.`
    : "Não é pagamento: o período de cortesia não entra na receita e não conta como pagante, mesmo se a pessoa já pagou um dia.";
  const desbloqueio = assinante?.bloqueado ? " Esta conta está bloqueada e esta cortesia também desbloqueia o acesso." : "";
  return `Você está liberando cortesia de ${textoDuracaoCortesia(quantidade, unidade)} para ${nome}. O acesso fica liberado até ${formatarDataHora(dados.pagoAte)}. ${efeitoReceita}${desbloqueio} Quem já pagou mantém semestral e anual desbloqueados; quem nunca pagou continua com mensal e trimestral liberados e semestral e anual bloqueados.`;
}

// Dados que a liberação de pagamento confirmado do painel grava.
// Conta por caso, sempre somando a partir da base do acesso total:
// - pagante vigente, com ou sem presente depois: o trecho pago
//   estende pelos dias pagos e o presente continua depois dele, sem
//   ser consumido nem contado como pago. O acesso total também
//   estende pelos mesmos dias.
// - liberado por cortesia ou código vigente: o pagamento converte o
//   acesso em pago e estende o total; o trecho pago passa a cobrir
//   o acesso inteiro, porque a pessoa pagou agora e volta a contar
//   na receita já, como numa renovação antecipada.
// - em teste: soma depois do fim do teste, sem apagar os dias de
//   teste que restavam, e o trecho pago cobre o acesso liberado.
// - vencido: soma de hoje.
// É a única ação que marca quem já pagou alguma vez, desbloqueando
// semestral e anual.
export function dadosPagamento(assinante, dias, agora = new Date(), planoId = null) {
  const base = baseLiberacao(assinante, agora);
  const total = new Date(base.getTime() + dias * 24 * 60 * 60 * 1000);
  const trecho = trechoPagoAte(assinante);
  const trechoVigente = Boolean(trecho && trecho > agora);
  const trechoNovo = trechoVigente
    ? new Date(trecho.getTime() + dias * 24 * 60 * 60 * 1000)
    : total;
  return {
    pagoAte: total,
    trechoPagoAte: trechoNovo,
    plano: PLANOS_PAGOS.includes(planoId)
      ? planoId
      : (PLANOS_ASSINATURA.find((plano) => plano.dias === dias)?.id || (dias >= 365 ? "anual" : "mensal")),
    origemPresente: trechoVigente && total > trechoNovo ? origemPresente(assinante) : null,
    pagouDeVerdade: true,
    acessoPago: true,
    bloqueado: false,
  };
}

// Dados que o resgate de código grava no assinante, na mesma
// transação que marca o código como usado. Mesma conta da cortesia:
// soma no fim do acesso total e preserva o trecho pago, então quem
// tem plano pago em dia continua pagante e na receita, e o código é
// presente depois do trecho pago. Sem trecho pago vigente, fica
// liberado por código, fora da receita. pagouDeVerdade é preservado
// para semestral e anual continuarem desbloqueados para quem já pagou.
export function dadosCodigo(assinante, dias, codigo, agora = new Date()) {
  const base = baseLiberacao(assinante, agora);
  const trecho = trechoPagoAte(assinante);
  const trechoVigente = Boolean(trecho && trecho > agora);
  return {
    pagoAte: new Date(base.getTime() + dias * 24 * 60 * 60 * 1000),
    trechoPagoAte: trecho,
    plano: trechoVigente ? planoPagoPreservado(assinante) : "codigo",
    origemPresente: "codigo",
    pagouDeVerdade: pagouDeVerdade(assinante),
    acessoPago: trechoVigente,
    ultimoCodigo: codigo,
  };
}

// Base para somar dias de uma liberação (pagamento confirmado no painel,
// cortesia ou resgate de código): a maior data entre agora, o pagoAte vigente e o
// fim do teste vigente. Assim, quem paga ou resgata código durante o
// teste não perde os dias de teste que ainda restavam, e quem renova
// antes do vencimento não perde os dias já pagos/liberados.
export function baseLiberacao(assinante, agora = new Date()) {
  let base = agora;
  const pagoAte = paraData(assinante?.pagoAte);
  if (pagoAte && pagoAte > base) base = pagoAte;
  const testeAte = paraData(assinante?.testeAte);
  if (testeAte && testeAte > base) base = testeAte;
  return base;
}

export function statusAssinatura(assinante, agora = new Date()) {
  if (!assinante) return "sem-cadastro";
  if (assinante.bloqueado) return "bloqueado";
  const pagoAte = paraData(assinante.pagoAte);
  if (pagoAte && pagoAte > agora) return acessoPago(assinante, agora) ? "pagante" : "liberado";
  const testeAte = paraData(assinante.testeAte);
  if (testeAte && testeAte > agora) return "teste";
  return "vencido";
}

export function acessoLiberado(user, assinante, agora = new Date()) {
  if (ehAdmin(user)) return true;
  const status = statusAssinatura(assinante, agora);
  return status === "teste" || status === "pagante" || status === "liberado";
}

// Modo só leitura no vencimento: quem venceu entra e vê tudo,
// lançamentos, dívidas, gráficos e contas, mas não grava nada. O
// caminho para destravar é pagar um plano ou resgatar código, e a
// liberação volta a permitir gravar sem sair e entrar, porque o
// status é acompanhado em tempo real. Conta bloqueada continua fora,
// sem ver dados, e administrador nunca fica em só leitura.
export function somenteLeitura(user, assinante, agora = new Date()) {
  if (ehAdmin(user)) return false;
  return statusAssinatura(assinante, agora) === "vencido";
}

export function podeVerCaderno(user, assinante, agora = new Date()) {
  return acessoLiberado(user, assinante, agora) || somenteLeitura(user, assinante, agora);
}

export const TEXTO_SOMENTE_LEITURA = "Seu acesso terminou e o caderno está em modo só leitura. Você pode ver tudo, mas para lançar, editar ou excluir é preciso escolher um plano ou resgatar um código de liberação. Seus dados continuam guardados.";

// Edição do período de teste de UMA conta pelo painel, para testes na
// prévia (ex.: deixar uma conta de teste com 1 dia, ou encerrar o
// teste agora para ver a modo só leitura e resgatar código sem editar
// o banco no console). Não muda o padrão de DIAS_TESTE para cadastros
// novos e não toca em pagamento, cortesia, código nem receita: só o
// campo testeAte muda, com os campos de trecho pago regravados com o
// mesmo valor inferido, congelando a leitura de legado como nas
// outras ações do painel.
//
// Só faz sentido sem acesso liberado vigente: com pagoAte no futuro
// (pagante, cortesia ou código em dia), mexer no teste não muda o
// acesso de hoje e ainda poderia estender o acesso depois do fim do
// liberado, então o botão nem aparece. Conta bloqueada em teste ou
// vencida pode editar: o bloqueio continua valendo, código não
// desbloqueia, e ao desbloquear vale o novo fim do teste.
// Administradora nunca.
export const UNIDADES_TESTE = [
  { id: "minutos", label: "minutos", singular: "minuto", minutos: 1 },
  { id: "horas", label: "horas", singular: "hora", minutos: 60 },
  { id: "dias", label: "dias", singular: "dia", minutos: 24 * 60 },
];
// Teto de 90 dias para um período de teste editado: acima disso não é
// teste, é cortesia, e cortesia já tem o caminho próprio no painel.
export const TETO_TESTE_MINUTOS = 90 * 24 * 60;

export function unidadeTeste(unidade) {
  return UNIDADES_TESTE.find((u) => u.id === unidade) || null;
}

export function podeEditarTeste(assinante, agora = new Date()) {
  if (!assinante || assinanteEhAdmin(assinante)) return false;
  const pagoAte = paraData(assinante.pagoAte);
  return !(pagoAte && pagoAte > agora);
}

// Valida quantidade + unidade do novo período de teste, contado a
// partir de agora. Mesmo rigor da cortesia: inteiro maior que zero,
// sem casas decimais, até o teto.
export function validarEdicaoTeste(quantidade, unidade) {
  const def = unidadeTeste(unidade);
  if (!def) return { ok: false, minutos: 0, erro: "Escolha a unidade do novo teste: minutos, horas ou dias." };
  const numero = typeof quantidade === "string" ? Number(quantidade.replace(",", ".")) : Number(quantidade);
  if (!Number.isFinite(numero) || numero <= 0) {
    return { ok: false, minutos: 0, erro: "Informe uma quantidade maior que zero para o novo período de teste." };
  }
  if (!Number.isInteger(numero)) {
    return { ok: false, minutos: 0, erro: "Use uma quantidade inteira, sem casas decimais." };
  }
  const minutos = numero * def.minutos;
  if (minutos > TETO_TESTE_MINUTOS) {
    return { ok: false, minutos: 0, erro: "O período de teste editado pode ter no máximo 90 dias. Para liberar mais tempo, use a cortesia personalizada." };
  }
  return { ok: true, minutos, erro: null };
}

export function textoDuracaoTeste(quantidade, unidade) {
  const def = unidadeTeste(unidade);
  if (!def) return `${quantidade} ${unidade}`;
  return `${quantidade} ${Number(quantidade) === 1 ? def.singular : def.label}`;
}

// Novo fim do teste: duração a partir de agora, ou agora mesmo para
// encerrar o teste já (testeAte igual a agora já lê como vencido,
// porque o status exige testeAte maior que agora).
export function novoFimTeste(quantidade, unidade, agora = new Date()) {
  const validacao = validarEdicaoTeste(quantidade, unidade);
  if (!validacao.ok) return null;
  return new Date(agora.getTime() + validacao.minutos * 60 * 1000);
}

// Dados que a edição de teste grava. Só testeAte muda de valor;
// trechoPagoAte, origemPresente, pagouDeVerdade e acessoPago são
// regravados com o mesmo significado de antes, para a regra de
// coerência do banco aceitar cadastros legados sem mudar a leitura
// de ninguém. pagoAte, plano e bloqueado não são tocados.
export function dadosEdicaoTeste(assinante, novoTesteAte, agora = new Date()) {
  const trecho = trechoPagoAte(assinante);
  const trechoVigente = Boolean(trecho && trecho > agora);
  const pagou = pagouDeVerdade(assinante);
  return {
    testeAte: novoTesteAte,
    trechoPagoAte: trecho,
    origemPresente: origemPresente(assinante),
    pagouDeVerdade: pagou,
    acessoPago: Boolean(trechoVigente && pagou && PLANOS_PAGOS.includes(assinante.plano)),
  };
}

// Texto do modal de confirmação da edição de teste: pessoa, fim
// atual, novo fim exato com data e hora, efeito na conta e o que não
// muda. Cancelar no modal não grava nada.
export function textoConfirmacaoEdicaoTeste(assinante, { quantidade, unidade, encerrar = false } = {}, agora = new Date()) {
  const nome = assinante?.nome || assinante?.email || "esta conta";
  const email = assinante?.email || "sem e-mail";
  const atual = paraData(assinante?.testeAte);
  const textoAtual = atual
    ? `O teste atual ${atual > agora ? "termina" : "terminou"} em ${formatarDataHora(atual)}.`
    : "Esta conta não tem fim de teste registrado.";
  let novoFim;
  let textoNovo;
  if (encerrar) {
    novoFim = agora;
    textoNovo = `Você está encerrando agora o período de teste de ${nome} (${email}). O teste passa a terminar em ${formatarDataHora(novoFim)}.`;
  } else {
    const validacao = validarEdicaoTeste(quantidade, unidade);
    if (!validacao.ok) return validacao.erro;
    novoFim = novoFimTeste(quantidade, unidade, agora);
    textoNovo = `Você está deixando o período de teste de ${nome} (${email}) com ${textoDuracaoTeste(quantidade, unidade)} a partir de agora. O teste passa a terminar em ${formatarDataHora(novoFim)}.`;
  }
  let efeito;
  if (assinante?.bloqueado) {
    efeito = "A conta continua bloqueada: editar o teste não desbloqueia e código de liberação não desbloqueia conta bloqueada. Ao desbloquear, vale este novo fim do teste.";
  } else if (novoFim > agora) {
    efeito = atual && atual <= agora
      ? "A pessoa volta a entrar em teste até esse momento, sem pagar nada."
      : "A pessoa continua em teste até esse momento.";
  } else {
    efeito = "Sem outro acesso vigente, a pessoa entra no caderno em modo só leitura: vê tudo, mas não lança, edita nem exclui nada até escolher um plano ou resgatar código de liberação.";
  }
  return `${textoNovo} ${textoAtual} ${efeito} Vale só para esta conta: o teste padrão de ${DIAS_TESTE} dias dos cadastros novos continua igual e nenhuma outra conta muda. Não é pagamento, não entra na receita e não mexe em trecho pago, cortesia, código nem no desbloqueio do semestral e do anual de quem já pagou. A edição fica registrada no histórico.`;
}

// Dias inteiros que faltam até uma data, arredondando para cima:
// faltando menos de 24h, ainda é "1 dia". Retorna null se a data já
// passou ou não é válida.
function diasRestantesAte(valor, agora) {
  const data = paraData(valor);
  if (!data || data <= agora) return null;
  return Math.max(1, Math.ceil((data.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000)));
}

export function diasRestantesTeste(assinante, agora = new Date()) {
  return diasRestantesAte(assinante?.testeAte, agora);
}

// Dias que faltam para o acesso liberado (pagamento ou código) vencer.
// Null se nunca foi liberado ou se já venceu (aí quem vale é a tela de
// acesso vencido, sem aviso duplicado).
export function diasRestantesPlano(assinante, agora = new Date()) {
  return diasRestantesAte(assinante?.pagoAte, agora);
}

// Dias que faltam para o trecho pago vencer. É o que governa o aviso
// de renovação: mesmo com presente depois, quem paga é avisado na
// última semana do trecho pago.
export function diasRestantesTrechoPago(assinante, agora = new Date()) {
  return diasRestantesAte(trechoPagoAte(assinante), agora);
}

// Tempo restante legível para o card de aviso, sempre arredondando
// para baixo: o texto nunca promete tempo que já não existe. Faltando
// menos de um dia, mostra horas e minutos ("3 horas e 42 minutos",
// "1 hora e 5 minutos", "42 minutos", "1 minuto" e, no último
// minuto, "menos de 1 minuto"). Faltando um dia ou mais, mostra dias
// e as horas inteiras que sobram ("2 dias e 3 horas"), sem os
// minutos, que nessa distância só poluiriam o aviso. Devolve também
// a frase com o verbo certo ("falta" ou "faltam") e a mesma frase
// começando com maiúscula, para o começo do detalhe do card. Null se
// a data já passou ou não é válida: quem chama decide o estado
// vencido, sem número negativo nem texto quebrado.
export function tempoRestanteAcesso(valor, agora = new Date()) {
  const data = paraData(valor);
  if (!data || data <= agora) return null;
  const minutosTotais = Math.floor((data.getTime() - agora.getTime()) / 60000);
  let texto;
  let singular;
  if (minutosTotais < 1) {
    texto = "menos de 1 minuto";
    singular = true;
  } else if (minutosTotais < 60) {
    texto = `${minutosTotais} minuto${minutosTotais === 1 ? "" : "s"}`;
    singular = minutosTotais === 1;
  } else if (minutosTotais < 24 * 60) {
    const horas = Math.floor(minutosTotais / 60);
    const minutos = minutosTotais % 60;
    texto = `${horas} hora${horas === 1 ? "" : "s"}`;
    if (minutos > 0) texto += ` e ${minutos} minuto${minutos === 1 ? "" : "s"}`;
    singular = horas === 1;
  } else {
    const dias = Math.floor(minutosTotais / (24 * 60));
    const horas = Math.floor((minutosTotais % (24 * 60)) / 60);
    texto = `${dias} dia${dias === 1 ? "" : "s"}`;
    if (horas > 0) texto += ` e ${horas} hora${horas === 1 ? "" : "s"}`;
    singular = dias === 1;
  }
  const frase = `${singular ? "falta" : "faltam"} ${texto}`;
  return { texto, singular, frase, fraseCapitalizada: frase.charAt(0).toUpperCase() + frase.slice(1) };
}

// Instante em que o acesso total acaba, para fechar o app aberto na
// hora do vencimento sem esperar a tela atualizar. Considera teste e
// acesso liberado; devolve null para administrador, bloqueado, sem
// cadastro ou acesso já vencido.
export function proximoVencimentoAcesso(user, assinante, agora = new Date()) {
  if (!assinante || assinante.bloqueado || ehAdmin(user)) return null;
  const candidatos = [paraData(assinante.pagoAte), paraData(assinante.testeAte)]
    .filter((d) => d && d > agora);
  if (!candidatos.length) return null;
  // O acesso vale até a maior das datas vigentes: teste e liberado se
  // somam na base das liberações, então o fim é a maior delas.
  return new Date(Math.max(...candidatos.map((d) => d.getTime())));
}

// Próximo instante em que o relógio da assinatura precisa acordar:
// é o mesmo relógio que fecha o app no vencimento, sem um segundo
// relógio no card brigando com ele. Acorda no vencimento do acesso
// total, no fim do trecho pago (pagante vira liberado pelo presente
// ou vencido), ao entrar na janela de aviso de 7 dias e, dentro
// dessa janela, a cada virada de minuto da contagem, calculada a
// partir do fim do prazo: se o acesso termina às 18:20:40, o número
// muda logo depois de 18:19:40, 18:18:40 e assim por diante, sem
// esperar a virada do minuto do relógio de parede. Fora da janela,
// nenhum tique por minuto: acorda só quando a contagem em dias de
// Configurações muda ou ao entrar na janela, o que vier primeiro.
// Administrador, bloqueado, vencido e sem cadastro não têm contagem
// para andar e devolvem null.
export function proximaAtualizacaoAssinatura(user, assinante, agora = new Date()) {
  if (!assinante || assinante.bloqueado || ehAdmin(user)) return null;
  const status = statusAssinatura(assinante, agora);
  const fimContagem = status === "teste"
    ? paraData(assinante.testeAte)
    : status === "pagante"
      ? trechoPagoAte(assinante)
      : status === "liberado"
        ? paraData(assinante.pagoAte)
        : null;
  if (!fimContagem || fimContagem <= agora) return null;
  const candidatos = [fimContagem];
  const vencimentoTotal = proximoVencimentoAcesso(user, assinante, agora);
  if (vencimentoTotal) candidatos.push(vencimentoTotal);
  const janelaMs = DIAS_AVISO_RENOVACAO * 24 * 60 * 60 * 1000;
  const restanteMs = fimContagem.getTime() - agora.getTime();
  if (restanteMs <= janelaMs) {
    // Próxima virada de minuto da contagem, a partir do fim do
    // prazo, com uma folga curta para o minuto já ter virado quando
    // o relógio acordar. Faltando menos de um minuto, o candidato do
    // próprio vencimento chega antes e fecha o app na hora exata.
    candidatos.push(new Date(agora.getTime() + (restanteMs % 60000) + 50));
  } else {
    candidatos.push(new Date(fimContagem.getTime() - janelaMs));
    // Fora da janela a contagem mostrada é em dias inteiros
    // arredondados para cima: acorda quando esse número muda, sem
    // tique por minuto.
    const diaMs = 24 * 60 * 60 * 1000;
    const diasMostrados = Math.ceil(restanteMs / diaMs);
    candidatos.push(new Date(fimContagem.getTime() - (diasMostrados - 1) * diaMs + 50));
  }
  const futuros = candidatos.filter((d) => d > agora);
  if (!futuros.length) return null;
  return new Date(Math.min(...futuros.map((d) => d.getTime())));
}

export function formatarData(valor) {
  const data = paraData(valor);
  if (!data) return "—";
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatarDataHora(valor) {
  const data = paraData(valor);
  if (!data) return "—";
  const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${formatarData(data)} às ${hora}`;
}

// Término do acesso legível: faltando menos de um dia (cortesia de
// minutos ou horas, por exemplo), mostra data e hora; faltando um
// dia ou mais, só a data, como antes.
export function formatarTerminoAcesso(valor, agora = new Date()) {
  const data = paraData(valor);
  if (!data) return "—";
  const restanteMs = data.getTime() - agora.getTime();
  if (restanteMs > 0 && restanteMs < 24 * 60 * 60 * 1000) return formatarDataHora(data);
  return formatarData(data);
}
