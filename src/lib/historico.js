// Histórico de assinatura por pessoa, para auditoria do administrador:
// quando entrou, o que pagou, o que foi cortesia, código, bloqueio,
// desbloqueio e remoção. Coleção própria no topo (historicoAssinatura),
// fora do documento do assinante, para sobreviver à exclusão da
// assinatura. Ninguém edita nem apaga histórico pelo app, nem o
// administrador: isso é garantido pelas regras do Firestore.
// Eventos anteriores a esta função não existem e não são inventados.
import { addDoc, collection, doc, serverTimestamp, setDoc, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { formatarDataHora, paraData } from "./assinatura";

export const TIPOS_HISTORICO = {
  cadastro: "Cadastro e teste iniciado",
  pagamento: "Pagamento liberado pelo painel",
  cortesia: "Cortesia liberada",
  codigo_gerado: "Código de liberação gerado",
  codigo_resgatado: "Código resgatado",
  codigo_apagado: "Código apagado",
  bloqueio: "Acesso bloqueado",
  desbloqueio: "Acesso desbloqueado",
  assinatura_excluida: "Assinatura excluída",
  teste_editado: "Período de teste editado",
};

// Monta os campos de um evento. Função pura, para teste sem banco.
// Campos planos e opcionais: as regras validam tipo e tamanho de
// cada um, e usuário comum só consegue gravar cadastro e resgate do
// próprio código, amarrados aos documentos reais.
export function montarEventoHistorico({
  tipo,
  assinanteId = "",
  nome = "",
  email = "",
  autor = "administrador",
  plano = null,
  dias = null,
  duracaoTexto = null,
  valorReferencia = null,
  codigo = null,
  acessoAte = null,
  trechoPagoAte = null,
  testeAte = null,
  testeAnteriorAte = null,
} = {}) {
  const evento = {
    tipo,
    assinanteId: assinanteId || "",
    nome: nome || "",
    email: email || "",
    autor,
  };
  if (plano) evento.plano = plano;
  if (dias !== null && dias !== undefined) evento.dias = dias;
  if (duracaoTexto) evento.duracaoTexto = duracaoTexto;
  if (valorReferencia !== null && valorReferencia !== undefined) evento.valorReferencia = valorReferencia;
  if (codigo) evento.codigo = codigo;
  const acesso = paraData(acessoAte);
  if (acesso) evento.acessoAte = Timestamp.fromDate(acesso);
  const trecho = paraData(trechoPagoAte);
  if (trecho) evento.trechoPagoAte = Timestamp.fromDate(trecho);
  const teste = paraData(testeAte);
  if (teste) evento.testeAte = Timestamp.fromDate(teste);
  const testeAnterior = paraData(testeAnteriorAte);
  if (testeAnterior) evento.testeAnteriorAte = Timestamp.fromDate(testeAnterior);
  return evento;
}

export function refHistorico(id) {
  return id ? doc(db, "historicoAssinatura", id) : doc(collection(db, "historicoAssinatura"));
}

// Grava um evento solto. Nas ações do painel, prefira gravar no mesmo
// lote da alteração do assinante, para não ficar ação sem histórico
// nem histórico sem ação.
export async function registrarHistorico(evento, id = null) {
  const ref = refHistorico(id);
  await setDoc(ref, { ...evento, criadoEm: serverTimestamp() });
  return ref.id;
}

export async function registrarHistoricoAuto(evento) {
  const ref = await addDoc(collection(db, "historicoAssinatura"), {
    ...evento,
    criadoEm: serverTimestamp(),
  });
  return ref.id;
}

// Texto legível de um evento para a linha do tempo do painel.
export function descreverEventoHistorico(evento) {
  const titulo = TIPOS_HISTORICO[evento?.tipo] || evento?.tipo || "Evento";
  const partes = [];
  if (evento?.plano) partes.push(`plano ${evento.plano}`);
  if (evento?.duracaoTexto) partes.push(evento.duracaoTexto);
  else if (evento?.dias) partes.push(`${evento.dias} dia(s)`);
  if (evento?.valorReferencia) {
    partes.push(`valor de referência ${evento.valorReferencia.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`);
  }
  if (evento?.codigo) partes.push(`código ${evento.codigo}`);
  if (evento?.acessoAte) partes.push(`acesso até ${formatarDataHora(evento.acessoAte)}`);
  if (evento?.trechoPagoAte) partes.push(`trecho pago até ${formatarDataHora(evento.trechoPagoAte)}`);
  if (evento?.testeAte) partes.push(`teste até ${formatarDataHora(evento.testeAte)}`);
  if (evento?.testeAnteriorAte) partes.push(`antes até ${formatarDataHora(evento.testeAnteriorAte)}`);
  const autor = evento?.autor === "administrador"
    ? "pelo administrador"
    : evento?.autor === "pessoa"
      ? "pela própria pessoa"
      : "pelo sistema";
  return { titulo, detalhe: [...partes, autor].join(", ") };
}
