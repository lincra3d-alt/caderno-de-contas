// Dia de recebimento de uma entrada fixa: dia fixo do mês ou "Nº dia útil".
//
// Regra guardada no lançamento, campo `regraDia`:
//   { tipo: "util", n: 5, sabado: true }
// Pela CLT o sábado conta como dia útil para o pagamento do salário; domingo
// e feriado nacional não contam. Quem recebe só em dia de banco desmarca o
// sábado.

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Domingo de Páscoa (algoritmo de Meeus).
function pascoa(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

const cache = {};
export function feriadosNacionais(ano) {
  if (cache[ano]) return cache[ano];
  const fixos = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"].map((md) => `${ano}-${md}`);
  const p = pascoa(ano);
  const desloca = (n) => {
    const d = new Date(p);
    d.setDate(d.getDate() + n);
    return iso(d);
  };
  // Carnaval (segunda e terça), Sexta-feira Santa e Corpus Christi.
  const moveis = [desloca(-48), desloca(-47), desloca(-2), desloca(60)];
  cache[ano] = new Set([...fixos, ...moveis]);
  return cache[ano];
}

export function ehDiaUtil(d, sabado = true) {
  const dow = d.getDay();
  if (dow === 0) return false;
  if (dow === 6 && !sabado) return false;
  return !feriadosNacionais(d.getFullYear()).has(iso(d));
}

// N-ésimo dia útil do mês "AAAA-MM". Devolve "AAAA-MM-DD".
export function nesimoDiaUtil(mes, n = 5, sabado = true) {
  const [y, m] = mes.split("-").map(Number);
  const d = new Date(y, m - 1, 1);
  let conta = 0;
  while (d.getMonth() === m - 1) {
    if (ehDiaUtil(d, sabado)) {
      conta += 1;
      if (conta >= n) return iso(d);
    }
    d.setDate(d.getDate() + 1);
  }
  return iso(new Date(y, m, 0));
}

// Data do lançamento no mês pela regra; sem regra, mantém o dia de referência.
export function dataPelaRegra(mes, regra, diaRef) {
  if (regra && regra.tipo === "util") return nesimoDiaUtil(mes, Number(regra.n) || 5, regra.sabado !== false);
  const [y, m] = mes.split("-").map(Number);
  const ultimo = new Date(y, m, 0).getDate();
  return `${mes}-${String(Math.min(Number(diaRef) || 1, ultimo)).padStart(2, "0")}`;
}

export function textoRegra(regra, diaRef) {
  if (regra && regra.tipo === "util") return `${regra.n}º dia útil${regra.sabado === false ? " (sem sábado)" : ""}`;
  return `todo dia ${Number(diaRef)}`;
}
