// Códigos de liberação de emergência gerados pelo administrador.
// Uso único, com dias de acesso e validade para resgate.
import { doc, runTransaction, serverTimestamp, setDoc, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { baseLiberacao, pagouDeVerdade, paraData } from "./assinatura";

// Sem caracteres confusos (0/O, 1/I/L).
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function gerarCodigoTexto() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map((b) => ALFABETO[b % ALFABETO.length]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8, 12)]
    .map((g) => g.join(""))
    .join("-");
}

export function normalizarCodigo(texto) {
  const limpo = String(texto || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (limpo.length !== 12) return limpo;
  return `${limpo.slice(0, 4)}-${limpo.slice(4, 8)}-${limpo.slice(8, 12)}`;
}

export async function criarCodigo(dias, validadeDias) {
  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + validadeDias * 24 * 60 * 60 * 1000);
  // Tenta até achar um código livre (colisão é raríssima).
  for (let tentativa = 0; tentativa < 5; tentativa += 1) {
    const codigo = gerarCodigoTexto();
    try {
      await setDoc(doc(db, "codigosLiberacao", codigo), {
        dias,
        criadoEm: serverTimestamp(),
        expiraEm: Timestamp.fromDate(expiraEm),
        usadoPor: null,
        usadoEm: null,
      });
      return codigo;
    } catch (err) {
      if (tentativa === 4) throw err;
    }
  }
  throw new Error("nao-foi-possivel-gerar");
}

export function statusCodigo(codigo, agora = new Date()) {
  if (codigo.usadoPor) return "usado";
  const expira = paraData(codigo.expiraEm);
  if (expira && expira <= agora) return "expirado";
  return "ativo";
}

// Resgata em transação: marca o código como usado e soma os dias a
// partir da maior data entre hoje, o pagoAte vigente e o fim do teste
// vigente, para não apagar dias de teste ou de acesso que restavam.
// Código não é pagamento: preserva pagouDeVerdade e, para quem nunca
// pagou, grava plano "codigo" em vez de mensal/anual, então não
// desbloqueia o anual nem conta como pagante. As regras do Firestore
// conferem a consistência dos dois documentos na mesma transação.
export async function resgatarCodigo(user, texto) {
  const codigo = normalizarCodigo(texto);
  if (codigo.length !== 14) throw new Error("codigo-invalido");
  const refCodigo = doc(db, "codigosLiberacao", codigo);
  const refAssinante = doc(db, "assinantes", user.uid);
  return runTransaction(db, async (tx) => {
    const [snapCodigo, snapAssinante] = await Promise.all([tx.get(refCodigo), tx.get(refAssinante)]);
    if (!snapCodigo.exists()) throw new Error("codigo-nao-encontrado");
    const dados = snapCodigo.data();
    if (dados.usadoPor) throw new Error("codigo-ja-usado");
    const expira = paraData(dados.expiraEm);
    if (expira && expira <= new Date()) throw new Error("codigo-expirado");
    if (!snapAssinante.exists()) throw new Error("sem-assinatura");
    const assinante = snapAssinante.data();
    if (assinante.bloqueado) throw new Error("conta-bloqueada");
    const base = baseLiberacao(assinante);
    const novoPagoAte = new Date(base.getTime() + dados.dias * 24 * 60 * 60 * 1000);
    const jaPagou = pagouDeVerdade(assinante);
    tx.update(refCodigo, { usadoPor: user.uid, usadoEm: serverTimestamp() });
    tx.update(refAssinante, {
      pagoAte: Timestamp.fromDate(novoPagoAte),
      plano: jaPagou ? (assinante.plano === "anual" ? "anual" : "mensal") : "codigo",
      pagouDeVerdade: jaPagou,
      ultimoCodigo: codigo,
    });
    return { dias: dados.dias, pagoAte: novoPagoAte };
  });
}

export function mensagemErroCodigo(err) {
  switch (err?.message) {
    case "codigo-invalido": return "Confira o código: são 12 caracteres, em três grupos de quatro.";
    case "codigo-nao-encontrado": return "Código não encontrado. Confira se digitou certo.";
    case "codigo-ja-usado": return "Esse código já foi usado.";
    case "codigo-expirado": return "Esse código expirou. Peça um novo ao suporte.";
    case "conta-bloqueada": return "Sua conta está bloqueada. Fale com o suporte.";
    default: return "Não foi possível resgatar o código. Tente de novo ou fale com o suporte.";
  }
}
