import React from "react";
import { Users, Plus, X, ListChecks } from "lucide-react";
import { formatBRL, formatDateShort } from "../lib/theme";
import { parseValorBR } from "../lib/quickParse";

// Divisão de uma compra: parte do total é de outra pessoa, que vai devolver.
// Cada pessoa vira uma entrada "a receber" ligada à compra.

let seq = 0;
const novoId = () => `p${Date.now().toString(36)}${(seq += 1)}`;

export function divisaoVazia(itens = []) {
  return { ativa: false, pessoas: [], itens: itens.map((i) => ({ ...i, dono: "" })) };
}

export function novaPessoa(nome = "") {
  return { id: novoId(), nome, valor: "", quando: "fatura", data: "" };
}

// Quando o total pago é diferente da soma dos itens (taxa de serviço, outras
// despesas ou desconto), a diferença é repartida na proporção dos itens.
export function fatorDosItens(divisao, total) {
  const soma = divisao.itens.reduce((s, i) => s + i.valor, 0);
  if (!total || !soma || Math.abs(total - soma) < 0.01) return 1;
  return total / soma;
}

// Valor de cada pessoa: a soma dos itens marcados para ela (com a parte dela
// na taxa) ou o valor digitado.
export function valorDaPessoa(divisao, p, total = 0) {
  const dosItens = divisao.itens.filter((i) => i.dono === p.id).reduce((s, i) => s + i.valor, 0);
  if (dosItens > 0) return Math.round(dosItens * fatorDosItens(divisao, total) * 100) / 100;
  return parseValorBR(p.valor);
}

export function pessoasValidas(divisao, total = 0) {
  if (!divisao?.ativa) return [];
  return divisao.pessoas
    .map((p) => ({ ...p, nome: p.nome.trim(), total: valorDaPessoa(divisao, p, total) }))
    .filter((p) => p.nome && p.total > 0);
}

export default function DivisaoCompra({ divisao, setDivisao, total, cartao, vencimento, hoje, nomesSugeridos = [] }) {
  const atualizar = (fn) => setDivisao((d) => fn(d));
  const setPessoa = (id, campo, valor) =>
    atualizar((d) => ({ ...d, pessoas: d.pessoas.map((p) => (p.id === id ? { ...p, [campo]: valor } : p)) }));
  const setDono = (idx, dono) => atualizar((d) => ({ ...d, itens: d.itens.map((it, i) => (i === idx ? { ...it, dono } : it)) }));

  const ativar = () =>
    atualizar((d) => ({ ...d, ativa: true, pessoas: d.pessoas.length ? d.pessoas : [novaPessoa()] }));

  if (!divisao.ativa) {
    return (
      <div style={{ gridColumn: "1 / -1" }}>
        <button type="button" className="cdc-btn-ghost" onClick={ativar} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Users size={14} /> Dividir a compra com alguém
        </button>
        <span style={{ fontSize: 12, color: "var(--ink-faint)", marginLeft: 10 }}>
          {divisao.itens.length ? `${divisao.itens.length} itens lidos da nota para separar` : "parte da compra é de outra pessoa, que vai te pagar"}
        </span>
      </div>
    );
  }

  const partes = divisao.pessoas.map((p) => ({ p, v: valorDaPessoa(divisao, p, total) }));
  const fator = fatorDosItens(divisao, total);
  const somaItens = divisao.itens.reduce((s, i) => s + i.valor, 0);
  const dosOutros = partes.reduce((s, x) => s + x.v, 0);
  const minha = Math.round((total - dosOutros) * 100) / 100;
  const passou = total > 0 && dosOutros > total + 0.005;
  const meusItens = divisao.itens.filter((i) => !i.dono).reduce((s, i) => s + i.valor, 0);

  return (
    <div style={{ gridColumn: "1 / -1", border: "1px solid var(--line-strong)", borderRadius: 12, padding: "14px 16px", background: "var(--paper)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 14 }}>
          <Users size={16} color="var(--teal)" /> Dividir a compra
        </div>
        <button type="button" className="cdc-icon-btn" aria-label="Não dividir" title="Não dividir" onClick={() => atualizar((d) => ({ ...d, ativa: false }))} style={{ width: 30, height: 30 }}>
          <X size={14} />
        </button>
      </div>

      {nomesSugeridos.length > 0 && <datalist id="divisao-nomes">{nomesSugeridos.map((n) => <option key={n} value={n} />)}</datalist>}

      {divisao.pessoas.map((p) => {
        const temItens = divisao.itens.some((i) => i.dono === p.id);
        return (
          <div key={p.id} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, padding: "10px 0", borderTop: "1px dashed var(--line)" }}>
            <div>
              <label className="cdc-label">Quem vai te pagar</label>
              <input className="cdc-input" list="divisao-nomes" placeholder="Ex: Sogra, João" value={p.nome} onChange={(e) => setPessoa(p.id, "nome", e.target.value)} />
            </div>
            <div>
              <label className="cdc-label">Parte dessa pessoa</label>
              {temItens ? (
                <div className="cdc-input mono" style={{ fontWeight: 600, background: "var(--surface)" }} title="Soma dos itens marcados para essa pessoa">
                  {formatBRL(valorDaPessoa(divisao, p, total))}
                </div>
              ) : (
                <div style={{ position: "relative" }}>
                  <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", fontSize: 14, color: "var(--ink-faint)", fontWeight: 600 }}>R$</span>
                  <input className="cdc-input mono" inputMode="decimal" placeholder="0,00" value={p.valor} onChange={(e) => setPessoa(p.id, "valor", e.target.value)} style={{ paddingLeft: 38, fontWeight: 600 }} />
                </div>
              )}
            </div>
            <div>
              <label className="cdc-label">Quando te paga</label>
              <select className="cdc-input" value={p.quando} onChange={(e) => setPessoa(p.id, "quando", e.target.value)}>
                <option value="fatura">{cartao ? `Quando a fatura vencer (${formatDateShort(vencimento)})` : "Hoje"}</option>
                <option value="data">Em outra data</option>
                <option value="pago">Já me pagou</option>
              </select>
            </div>
            {p.quando === "data" && (
              <div>
                <label className="cdc-label">Data combinada</label>
                <input type="date" className="cdc-input mono" min={hoje} value={p.data} onChange={(e) => setPessoa(p.id, "data", e.target.value)} />
              </div>
            )}
            {divisao.pessoas.length > 1 && (
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <button
                  type="button"
                  className="cdc-btn-ghost"
                  style={{ fontSize: 12 }}
                  onClick={() =>
                    atualizar((d) => ({
                      ...d,
                      pessoas: d.pessoas.filter((x) => x.id !== p.id),
                      itens: d.itens.map((it) => (it.dono === p.id ? { ...it, dono: "" } : it)),
                    }))
                  }
                >
                  Tirar pessoa
                </button>
              </div>
            )}
          </div>
        );
      })}

      <button type="button" className="cdc-btn-ghost" style={{ fontSize: 12, marginTop: 4 }} onClick={() => atualizar((d) => ({ ...d, pessoas: [...d.pessoas, novaPessoa()] }))}>
        <Plus size={13} /> Outra pessoa
      </button>

      {divisao.itens.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
            <ListChecks size={14} color="var(--teal)" /> Itens da nota: de quem é cada um?
          </div>
          <div style={{ maxHeight: 280, overflowY: "auto", border: "1px solid var(--line)", borderRadius: 10, background: "var(--surface)" }}>
            {divisao.itens.map((it, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderBottom: "1px dotted var(--line)", fontSize: 13 }}>
                <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.desc}</span>
                <span className="mono" style={{ fontWeight: 600 }}>{formatBRL(it.valor)}</span>
                <select className="cdc-input" value={it.dono} onChange={(e) => setDono(i, e.target.value)} style={{ width: 130, padding: "5px 8px", fontSize: 12, flex: "0 0 auto" }} aria-label={`De quem é ${it.desc}`}>
                  <option value="">Meu</option>
                  {divisao.pessoas.map((p, n) => (
                    <option key={p.id} value={p.id}>{p.nome.trim() || `Pessoa ${n + 1}`}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: "var(--ink-faint)", marginTop: 4, lineHeight: 1.5 }}>
            Itens seus somam {formatBRL(meusItens)}.
            {fator !== 1 &&
              ` A compra deu ${formatBRL(total)} e os itens somam ${formatBRL(somaItens)}: a diferença de ${formatBRL(Math.abs(total - somaItens))} (${total > somaItens ? "taxa de serviço ou outras despesas" : "desconto"}) foi repartida na proporção dos itens de cada um.`}
            {" "}Confira os valores: a leitura da foto pode errar algum número.
          </div>
        </div>
      )}

      <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--line)", fontSize: 13, display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
        {partes.filter((x) => x.v > 0).map(({ p, v }) => (
          <span key={p.id}>
            {p.nome.trim() || "Essa pessoa"} te deve <strong className="mono" style={{ color: "var(--income)" }}>{formatBRL(v)}</strong>
          </span>
        ))}
        {total > 0 && (
          <span>
            Sua parte: <strong className="mono">{formatBRL(Math.max(0, minha))}</strong>
          </span>
        )}
      </div>
      {passou && <div style={{ marginTop: 6, fontSize: 12, color: "var(--expense)" }}>A parte dos outros passou do valor da compra. Confira os valores.</div>}
      <div style={{ marginTop: 6, fontSize: 12, color: "var(--ink-soft)" }}>
        A compra entra inteira{cartao ? " na fatura" : ""}, porque é o que sai do seu bolso. A parte de cada pessoa entra como "a receber" e, quando ela pagar, é só tocar em Já caiu.
      </div>
    </div>
  );
}
