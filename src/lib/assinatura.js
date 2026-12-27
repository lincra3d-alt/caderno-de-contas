// Configuração comercial e regras de acesso do Caderno de Contas.
// Troque os placeholders abaixo antes de publicar a cobrança.
export const ADMIN_EMAIL = "moneyday3d@gmail.com";
export const DIAS_TESTE = 7;
// Aviso de renovação para quem já paga: aparece quando faltam até
// 7 dias para o plano vencer (pagoAte).
export const DIAS_AVISO_RENOVACAO = 7;
export const PRECO_MENSAL = 9.9;
export const PRECO_ANUAL = 99.9;
export const CHAVE_PIX = "e4a97966-24b0-4644-bff7-ee90f075de24";
export const BENEFICIARIO_PIX = "Robson da Silva Adriano";
export const EMAIL_SUPORTE = "moneyday3d@gmail.com";
// Prazo prometido ao cliente para liberar o acesso depois que ele envia
// o comprovante do Pix para o suporte. Texto editável num lugar só: é
// exibido na tela de acesso vencido, no modal de planos e na landing.
export const PRAZO_LIBERACAO = "em até 24 horas úteis";

export function ehAdmin(user) {
  return Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);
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
// 1. "Já pagou alguma vez" (pagouDeVerdade): governa o desbloqueio do
//    plano anual. É gravado pelo painel ao liberar um pagamento
//    confirmado e preservado em cortesia e resgate de código, então
//    quem já pagou um dia continua com o anual desbloqueado mesmo
//    durante um período de cortesia ou de código. Cadastros antigos,
//    sem o campo: pagoAte sem ultimoCodigo indica liberação pelo
//    painel (pagamento); com ultimoCodigo, a última liberação foi por
//    código e não prova pagamento.
export function pagouDeVerdade(assinante) {
  if (!assinante) return false;
  if (typeof assinante.pagouDeVerdade === "boolean") return assinante.pagouDeVerdade;
  return Boolean(assinante.pagoAte && !assinante.ultimoCodigo);
}

// 2. "O acesso atual é pago" (acessoPago): governa o status pagante,
//    o contador de pagantes e a receita estimada do painel. Só o
//    pagamento confirmado pelo painel marca true. Cortesia e código
//    de emergência marcam false, mesmo para quem já pagou um dia:
//    o período liberado de graça nunca conta como receita.
//    Cadastros sem o campo (anteriores a esta separação) são lidos
//    pela regra antiga, acessoPago inferido de pagouDeVerdade, para
//    nenhum cadastro mudar de leitura sem ação do administrador ou
//    resgate. Limite da inferência: um cadastro antigo de quem já
//    pagou e depois ganhou cortesia ou código continua lido como
//    pagante até a próxima liberação gravar o campo; é o
//    comportamento de antes, preservado de propósito.
export function acessoPago(assinante) {
  if (!assinante) return false;
  if (typeof assinante.acessoPago === "boolean") return assinante.acessoPago;
  return pagouDeVerdade(assinante);
}

// Origem do acesso atual quando ele não é pago: código de emergência
// resgatado pela pessoa (plano "codigo") ou cortesia dada pelo
// administrador no painel (plano "cortesia", para a conta pessoal do
// dono e para presentear). Vale também para quem já pagou um dia: o
// plano guarda a origem do acesso vigente, não do último pagamento.
// As duas são o mesmo estado "liberado": fora dos pagantes e fora da
// receita. O desbloqueio do anual não depende daqui, e sim de
// pagouDeVerdade.
export function origemLiberacao(assinante) {
  if (!assinante || acessoPago(assinante)) return null;
  if (assinante.plano === "cortesia") return "cortesia";
  if (assinante.plano === "codigo") return "codigo";
  return null;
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
// minutos. Soma a partir da base (teste ou acesso vigente não se
// perdem). O acesso atual vira cortesia para todo mundo, inclusive
// quem já pagou um dia: acessoPago false e plano "cortesia", fora
// dos pagantes e da receita. pagouDeVerdade é preservado, então quem
// já pagou mantém o anual desbloqueado e quem nunca pagou continua
// sem desbloquear. Não inventa ultimoCodigo. Os campos gravados são
// os mesmos de antes, então as regras não mudam com a duração.
export function dadosCortesiaDuracao(assinante, minutos, agora = new Date()) {
  const base = baseLiberacao(assinante, agora);
  return {
    pagoAte: new Date(base.getTime() + minutos * 60 * 1000),
    plano: "cortesia",
    pagouDeVerdade: pagouDeVerdade(assinante),
    acessoPago: false,
    bloqueado: false,
  };
}

// Atalho em dias, mantido para quem já chama assim.
export function dadosCortesia(assinante, dias, agora = new Date()) {
  return dadosCortesiaDuracao(assinante, dias * 24 * 60, agora);
}

// Texto da confirmação da cortesia personalizada, com a data e a
// hora finais calculadas a partir da base. O aviso é honesto nos
// dois casos: cortesia não é pagamento, não entra na receita, não
// conta como pagante e não desbloqueia o anual de quem nunca pagou.
export function textoConfirmacaoCortesia(assinante, quantidade, unidade, agora = new Date()) {
  const validacao = validarCortesiaPersonalizada(quantidade, unidade);
  const nome = assinante?.nome || assinante?.email || "esta conta";
  if (!validacao.ok) return validacao.erro;
  const dados = dadosCortesiaDuracao(assinante, validacao.minutos, agora);
  return `Liberar cortesia de ${textoDuracaoCortesia(quantidade, unidade)} para ${nome}? O acesso fica liberado até ${formatarDataHora(dados.pagoAte)}. Não é pagamento: o período de cortesia não entra na receita e não conta como pagante, mesmo se a pessoa já pagou um dia. Quem já pagou mantém o anual desbloqueado; quem nunca pagou continua sem desbloquear.`;
}

// Dados que a liberação de pagamento confirmado do painel grava.
// É a única ação que marca o acesso atual como pago e a pessoa como
// quem já pagou alguma vez: volta a contar como pagante e na receita,
// inclusive depois de um período de cortesia ou de código.
export function dadosPagamento(assinante, dias, agora = new Date()) {
  const base = baseLiberacao(assinante, agora);
  return {
    pagoAte: new Date(base.getTime() + dias * 24 * 60 * 60 * 1000),
    plano: dias >= 365 ? "anual" : "mensal",
    pagouDeVerdade: true,
    acessoPago: true,
    bloqueado: false,
  };
}

// Dados que o resgate de código grava no assinante, na mesma
// transação que marca o código como usado. Mesma separação da
// cortesia: o acesso atual vira código (acessoPago false, plano
// "codigo"), fora dos pagantes e da receita mesmo para quem já pagou
// um dia, e pagouDeVerdade é preservado para o anual continuar
// desbloqueado para quem já pagou.
export function dadosCodigo(assinante, dias, codigo, agora = new Date()) {
  const base = baseLiberacao(assinante, agora);
  return {
    pagoAte: new Date(base.getTime() + dias * 24 * 60 * 60 * 1000),
    plano: "codigo",
    pagouDeVerdade: pagouDeVerdade(assinante),
    acessoPago: false,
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
  if (pagoAte && pagoAte > agora) return acessoPago(assinante) ? "pagante" : "liberado";
  const testeAte = paraData(assinante.testeAte);
  if (testeAte && testeAte > agora) return "teste";
  return "vencido";
}

export function acessoLiberado(user, assinante, agora = new Date()) {
  if (ehAdmin(user)) return true;
  const status = statusAssinatura(assinante, agora);
  return status === "teste" || status === "pagante" || status === "liberado";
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
