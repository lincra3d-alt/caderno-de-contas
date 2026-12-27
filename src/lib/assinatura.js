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

// Pagamento real é diferente de liberação por código de emergência:
// quem só resgatou código tem acesso até pagoAte, mas nunca pagou, então
// não conta como pagante, não entra na receita e não desbloqueia o anual.
// O campo pagouDeVerdade é gravado pelo painel ao liberar um pagamento
// confirmado e preservado no resgate de código. Cadastros antigos, sem o
// campo: pagoAte sem ultimoCodigo indica liberação pelo painel (pagamento);
// com ultimoCodigo, a última liberação foi por código.
export function pagouDeVerdade(assinante) {
  if (!assinante) return false;
  if (typeof assinante.pagouDeVerdade === "boolean") return assinante.pagouDeVerdade;
  return Boolean(assinante.pagoAte && !assinante.ultimoCodigo);
}

// Origem da liberação vigente de quem não pagou de verdade: código de
// emergência resgatado pela pessoa (plano "codigo") ou cortesia dada
// pelo administrador no painel (plano "cortesia", para a conta pessoal
// do dono e para presentear). As duas são o mesmo estado "liberado":
// fora dos pagantes, fora da receita e sem desbloquear o anual. O plano
// guarda a origem da última liberação para o painel não confundir uma
// com a outra.
export function origemLiberacao(assinante) {
  if (assinante?.plano === "cortesia") return "cortesia";
  if (assinante?.plano === "codigo") return "codigo";
  return null;
}

// Dados que a cortesia do painel grava no assinante. Soma os dias a
// partir da base (teste ou acesso vigente não se perdem) e preserva o
// pagamento real de quem já pagou: essa pessoa continua pagante, com o
// plano mensal/anual que tinha. Quem nunca pagou fica liberado sem
// pagamento, com plano "cortesia": não vira pagante, não entra na
// receita e não desbloqueia o anual. Não inventa ultimoCodigo.
export function dadosCortesia(assinante, dias, agora = new Date()) {
  const jaPagou = pagouDeVerdade(assinante);
  const base = baseLiberacao(assinante, agora);
  return {
    pagoAte: new Date(base.getTime() + dias * 24 * 60 * 60 * 1000),
    plano: jaPagou ? (assinante?.plano === "anual" ? "anual" : "mensal") : "cortesia",
    pagouDeVerdade: jaPagou,
    bloqueado: false,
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
  if (pagoAte && pagoAte > agora) return pagouDeVerdade(assinante) ? "pagante" : "liberado";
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
