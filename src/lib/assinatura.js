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

export function statusAssinatura(assinante, agora = new Date()) {
  if (!assinante) return "sem-cadastro";
  if (assinante.bloqueado) return "bloqueado";
  const pagoAte = paraData(assinante.pagoAte);
  if (pagoAte && pagoAte > agora) return "pagante";
  const testeAte = paraData(assinante.testeAte);
  if (testeAte && testeAte > agora) return "teste";
  return "vencido";
}

export function acessoLiberado(user, assinante, agora = new Date()) {
  if (ehAdmin(user)) return true;
  const status = statusAssinatura(assinante, agora);
  return status === "teste" || status === "pagante";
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

// Dias que faltam para o plano pago vencer. Null se nunca pagou ou se
// já venceu (aí quem vale é a tela de acesso vencido, sem aviso duplicado).
export function diasRestantesPlano(assinante, agora = new Date()) {
  return diasRestantesAte(assinante?.pagoAte, agora);
}

export function formatarData(valor) {
  const data = paraData(valor);
  if (!data) return "—";
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
