// Salário com adiantamento e descontos fixos.
//
// A configuração fica gravada em cada mês da entrada fixa do salário, no
// campo `salario`:
//   {
//     adiantamento: { ativo, dia, tipo: "fixo" | "pct", valor, inicio: "AAAA-MM" },
//     descontos: [{ id, nome, valor, inicio: "AAAA-MM", fim: "AAAA-MM" | "" }],
//     pulados: ["AAAA-MM"],   // meses em que a pessoa apagou o adiantamento
//     atualizadoEm: número
//   }
//
// Cada mês do salário guarda:
//   salarioBruto       quanto é o salário antes dos descontos
//   salarioDescontos   { adiantamento, adiantamentoMes, outros: [{ nome, valor }] }
//   amount             o líquido, o que realmente cai na conta
//
// O adiantamento do mês M é um lançamento de entrada próprio, com id fixo
// `adt_<grupo>_<M>`, e é descontado do salário do mês M+1. Por isso o
// dinheiro aparece no mês em que entra e, somando os meses, o salário nunca
// é contado duas vezes.
//
// `planejarSalario` compara o que existe com o que deveria existir e devolve
// só as diferenças. Rodar de novo, sem nada mudar, não devolve nada: é isso
// que impede lançamentos duplicados ao editar, estender ou virar o mês.

import { somarMeses, mesDoLancamento } from "./fatura";
import { normalizar } from "./quickParse";

function hojeLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;

export function idAdiantamento(grupoId, mes) {
  return `adt_${grupoId}_${mes}`;
}

function diaNoMes(mes, dia) {
  const [y, m] = mes.split("-").map(Number);
  const ultimo = new Date(y, m, 0).getDate();
  return `${mes}-${String(Math.min(Math.max(Number(dia) || 1, 1), ultimo)).padStart(2, "0")}`;
}

export function brutoDe(e) {
  return e.salarioBruto != null ? Number(e.salarioBruto) : Number(e.amount) || 0;
}

export function configAtiva(cfg) {
  if (!cfg) return false;
  return Boolean(cfg.adiantamento?.ativo) || (cfg.descontos || []).length > 0;
}

// A configuração mais recente entre os meses do grupo.
export function configDoGrupo(grupo) {
  let melhor = null;
  grupo.forEach((e) => {
    if (e.salario && (!melhor || (e.salario.atualizadoEm || 0) > (melhor.atualizadoEm || 0))) melhor = e.salario;
  });
  return melhor;
}

export function descontosDoMes(cfg, mes) {
  return (cfg?.descontos || [])
    .filter((d) => Number(d.valor) > 0 && (!d.inicio || d.inicio <= mes) && (!d.fim || d.fim >= mes))
    .map((d) => ({ nome: d.nome || "Desconto", valor: r2(d.valor) }));
}

export function valorAutomatico(cfg, brutoSeguinte) {
  const a = cfg?.adiantamento;
  if (!a?.ativo) return 0;
  return a.tipo === "pct" ? r2((brutoSeguinte * (Number(a.valor) || 0)) / 100) : r2(a.valor);
}

function nomeAdiantamento(descSalario) {
  const d = (descSalario || "").trim();
  return !d || normalizar(d) === "salario" ? "Adiantamento salário" : `Adiantamento salário · ${d}`;
}

// Comparação que não depende da ordem das chaves: o Firestore não devolve
// os campos de um mapa na mesma ordem em que foram gravados.
function estavel(v) {
  if (Array.isArray(v)) return v.map(estavel);
  if (v && typeof v === "object") {
    const o = {};
    Object.keys(v)
      .sort()
      .forEach((k) => {
        if (v[k] !== undefined) o[k] = estavel(v[k]);
      });
    return o;
  }
  return v ?? null;
}
const igual = (a, b) => JSON.stringify(estavel(a)) === JSON.stringify(estavel(b));

// grupo: todos os meses da entrada fixa do salário.
// todas: todos os lançamentos do caderno (para achar os adiantamentos).
// cfg: configuração a aplicar (null desliga tudo e devolve o salário cheio).
// Retorna { criar: [{ id, dados }], atualizar: [{ id, dados }], apagar: [id] }.
// Em `atualizar`, valor null quer dizer "remover o campo".
export function planejarSalario(grupoId, grupo, todas, cfg, hoje = hojeLocal()) {
  const criar = [];
  const atualizar = [];
  const apagar = [];
  const ativa = configAtiva(cfg);

  const salarios = [...grupo].sort((a, b) => a.date.localeCompare(b.date));
  const porMes = {};
  salarios.forEach((e) => {
    porMes[mesDoLancamento(e)] = e;
  });
  const existentes = {};
  todas.forEach((e) => {
    if (e.adiantamentoDe === grupoId) existentes[e.adiantamentoMes] = e;
  });

  // 1. Adiantamentos: um por mês M que tem salário em M+1.
  const valorAdiant = {};
  const a = ativa ? cfg.adiantamento : null;
  if (a?.ativo) {
    const pulados = new Set(cfg.pulados || []);
    Object.keys(porMes).forEach((mesSalario) => {
      const mes = somarMeses(mesSalario, -1);
      if ((a.inicio && mes < a.inicio) || pulados.has(mes)) return;
      const sal = porMes[mesSalario];
      const atual = existentes[mes];
      const valor = atual?.adiantamentoManual ? r2(atual.amount) : valorAutomatico(cfg, brutoDe(sal));
      if (valor <= 0) return;
      valorAdiant[mesSalario] = valor;
      const data = atual?.adiantamentoManual ? atual.date : diaNoMes(mes, a.dia);
      if (!atual) {
        criar.push({
          id: idAdiantamento(grupoId, mes),
          dados: {
            type: "receita",
            // Adiantamento que ainda não chegou fica "a receber".
            status: data > hoje ? "pendente" : "pago",
            category: sal.category,
            desc: nomeAdiantamento(sal.desc),
            amount: valor,
            date: data,
            adiantamentoDe: grupoId,
            adiantamentoMes: mes,
            parteDoSalario: true,
            ...(sal.banco ? { banco: sal.banco } : {}),
            ...(sal.addedBy ? { addedBy: sal.addedBy } : {}),
            ...(sal.authorName ? { authorName: sal.authorName } : {}),
            ...(sal.authorPhoto ? { authorPhoto: sal.authorPhoto } : {}),
          },
        });
      } else if (r2(atual.amount) !== valor || atual.date !== data) {
        atualizar.push({ id: atual.id, dados: { amount: valor, date: data } });
      }
    });
  }
  Object.entries(existentes).forEach(([mes, e]) => {
    if (valorAdiant[somarMeses(mes, 1)] === undefined) apagar.push(e.id);
  });

  // 2. Salários: bruto, descontos e líquido de cada mês.
  salarios.forEach((e) => {
    const mes = mesDoLancamento(e);
    const bruto = r2(brutoDe(e));
    let desejado;
    if (!ativa) {
      desejado = { amount: bruto, salarioBruto: null, salarioDescontos: null, salario: null };
    } else {
      const adiant = valorAdiant[mes] || 0;
      const outros = descontosDoMes(cfg, mes);
      const liquido = r2(bruto - adiant - outros.reduce((s, d) => s + d.valor, 0));
      desejado = {
        amount: liquido,
        salarioBruto: bruto,
        salarioDescontos: { adiantamento: adiant, adiantamentoMes: adiant ? somarMeses(mes, -1) : null, outros },
        salario: cfg,
      };
    }
    const dados = {};
    Object.entries(desejado).forEach(([k, v]) => {
      const atual = k === "amount" ? r2(e.amount) : e[k];
      if (!igual(atual, v)) dados[k] = v;
    });
    if (Object.keys(dados).length) atualizar.push({ id: e.id, dados });
  });

  return { criar, atualizar, apagar };
}

export function planoVazio(p) {
  return !p.criar.length && !p.atualizar.length && !p.apagar.length;
}

// Resumo do mês para a tela: adiantamento que entrou, salário líquido que
// caiu e o total daquele salário (adiantamento do mês anterior + líquido).
export function resumoSalarioDoMes(entries, mes) {
  const salarios = entries.filter((e) => e.type === "receita" && e.salarioBruto != null && e.recurringGroupId && mesDoLancamento(e) === mes);
  return salarios.map((s) => {
    const grupoId = s.recurringGroupId;
    const recebido = entries.find((e) => e.adiantamentoDe === grupoId && e.adiantamentoMes === mes) || null;
    const anterior = entries.find((e) => e.adiantamentoDe === grupoId && e.adiantamentoMes === somarMeses(mes, -1)) || null;
    const outros = s.salarioDescontos?.outros || [];
    const descontoAdiant = s.salarioDescontos?.adiantamento || 0;
    return {
      id: s.id,
      desc: s.desc,
      salario: s,
      adiantamentoRecebido: recebido,
      adiantamentoAnterior: anterior,
      bruto: r2(s.salarioBruto),
      descontoAdiant,
      outros,
      liquido: r2(s.amount),
      totalCiclo: r2(descontoAdiant + s.amount),
    };
  });
}
