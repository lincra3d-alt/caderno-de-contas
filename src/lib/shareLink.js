// Expiração do link público de acompanhamento de parcelas/divisão.
//
// O link abre sem login: quem tiver a URL lê os dados. A proteção real
// é a expiração gravada no documento `shares/{id}` e conferida nas
// regras do Firestore (allow read só enquanto expiresAt > agora).
// Links antigos, sem expiresAt, continuam valendo (compatibilidade);
// eles ganham expiração na próxima vez que o dono compartilhar ou
// mexer numa parcela do grupo.
//
// Prazo: 180 dias depois da última parcela (ou de hoje, o que for
// maior). Link de compra longa vive enquanto a compra vive; depois de
// quitada e passado meio ano, morre sozinho. Compartilhar de novo
// renova o prazo.
//
// O teto nas regras do Firestore é de 15 anos (5475 dias) a partir de
// agora: cobre o máximo do app, 120 parcelas mensais (10 anos), mais
// os 180 dias, com folga. Não baixar esse teto sem conferir aqui.
export const DIAS_EXPIRACAO_SHARE = 180;
export const DIAS_TETO_EXPIRACAO_SHARE = 5475;

function paraData(valor) {
  if (!valor) return null;
  if (typeof valor.toDate === "function") return valor.toDate();
  if (typeof valor === "number") {
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof valor === "string") {
    // Datas de parcela vêm como "YYYY-MM-DD": meio-dia local para não
    // escorregar de dia por fuso.
    const m = valor.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
  return null;
}

// Data de expiração para um link com as datas de parcela informadas.
// Retorna Date (gravada no Firestore como timestamp).
export function expiracaoShare(datasParcelas = [], agora = new Date()) {
  let base = agora;
  for (const valor of datasParcelas || []) {
    const d = paraData(valor);
    if (d && d > base) base = d;
  }
  return new Date(base.getTime() + DIAS_EXPIRACAO_SHARE * 24 * 60 * 60 * 1000);
}

// true se o documento do link tem expiração e ela já passou.
// Sem expiresAt (link antigo) retorna false: continua valendo.
export function shareExpirado(data, agora = new Date()) {
  const expira = paraData(data?.expiresAt);
  return Boolean(expira && expira <= agora);
}
