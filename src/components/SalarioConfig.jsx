import React, { useState } from "react";
import { Plus, Trash2, Save } from "lucide-react";
import { monthLabel, formatBRL } from "../lib/theme";
import { somarMeses } from "../lib/fatura";
import { parseValorBR } from "../lib/quickParse";
import { useConfirmacao } from "./ConfirmDialog";
import { AvisoSomenteLeitura, barrarEnvioSomenteLeitura, useSomenteLeitura } from "./SomenteLeitura";

const rotulo = { fontSize: 11, color: "var(--ink-soft)", marginBottom: 4 };
const novoId = () => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const paraCampo = (v) => (v === undefined || v === null || v === "" ? "" : String(v).replace(".", ","));

// Formulário de adiantamento e descontos fixos de uma entrada fixa de salário.
export default function SalarioConfig({ config, mesSalario, bruto, onSave, onCancel }) {
  const somenteLeitura = useSomenteLeitura();
  const [avisoLeitura, setAvisoLeitura] = useState(false);
  const a = config?.adiantamento || {};
  const [temAdiant, setTemAdiant] = useState(Boolean(a.ativo));
  const [dia, setDia] = useState(a.dia || 20);
  const [tipo, setTipo] = useState(a.tipo || "fixo");
  const [valor, setValor] = useState(paraCampo(a.valor));
  const [inicio, setInicio] = useState(a.inicio || somarMeses(mesSalario, -1));
  const [descontos, setDescontos] = useState(() =>
    (config?.descontos || []).map((d) => ({ ...d, valor: paraCampo(d.valor) }))
  );
  const [pulados, setPulados] = useState(config?.pulados || []);
  const [salvando, setSalvando] = useState(false);
  const [erroSalvar, setErroSalvar] = useState(null);
  const [erro, setErro] = useState("");
  const [confirmar, elementoConfirmacao] = useConfirmacao();

  const valorNum = tipo === "pct" ? parseFloat(String(valor).replace(",", ".")) || 0 : parseValorBR(valor) || 0;
  const previa = tipo === "pct" ? Math.round(bruto * valorNum) / 100 : valorNum;

  function mudarDesconto(id, campo, v) {
    setDescontos((l) => l.map((d) => (d.id === id ? { ...d, [campo]: v } : d)));
  }

  async function salvar(ev) {
    if (barrarEnvioSomenteLeitura(ev, somenteLeitura, () => setAvisoLeitura(true))) return;
    setAvisoLeitura(false);
    setErro("");
    if (temAdiant) {
      const d = parseInt(dia, 10);
      if (!d || d < 1 || d > 31) return setErro("Informe o dia do adiantamento, de 1 a 31.");
      if (!valorNum || valorNum <= 0) return setErro("Informe o valor ou a porcentagem do adiantamento.");
      if (tipo === "pct" && valorNum >= 100) return setErro("A porcentagem precisa ser menor que 100.");
      if (!inicio) return setErro("Informe o mês do primeiro adiantamento.");
    }
    const limpos = [];
    for (const d of descontos) {
      const v = parseValorBR(d.valor) || 0;
      if (!v && !(d.nome || "").trim()) continue;
      if (v <= 0) return setErro(`Informe o valor do desconto "${d.nome || "sem nome"}".`);
      if (!d.inicio) return setErro(`Informe o primeiro mês do desconto "${d.nome || "sem nome"}".`);
      if (d.fim && d.fim < d.inicio) return setErro(`O mês final do desconto "${d.nome || "sem nome"}" está antes do primeiro.`);
      limpos.push({ id: d.id, nome: (d.nome || "").trim() || "Desconto", valor: v, inicio: d.inicio, fim: d.fim || "" });
    }
    const cfg = {
      adiantamento: temAdiant
        ? { ativo: true, dia: parseInt(dia, 10), tipo, valor: valorNum, inicio }
        : { ativo: false },
      descontos: limpos,
      pulados: temAdiant ? pulados : [],
    };
    setSalvando(true);
    setErroSalvar(null);
    const ok = await onSave(cfg);
    setSalvando(false);
    if (!ok) setErroSalvar("Não foi possível salvar a configuração do salário. Confira o caderno antes de tentar de novo.");
  }

  return (
    <form onSubmit={salvar} style={{ marginTop: 12, borderTop: "1px solid var(--line)", paddingTop: 12, display: "flex", flexDirection: "column", gap: 12 }}>
      <AvisoSomenteLeitura visivel={avisoLeitura} />
      {erroSalvar && <div role="alert" style={{ fontSize: 12, color: "var(--expense)", marginTop: 8, lineHeight: 1.5 }}>{erroSalvar}</div>}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
        <input type="checkbox" checked={temAdiant} onChange={(e) => setTemAdiant(e.target.checked)} />
        Tem adiantamento
      </label>

      {temAdiant && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingLeft: 4 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 90px" }}>
              <div style={rotulo}>Dia do adiantamento</div>
              <input className="cdc-field mono" type="number" min="1" max="31" value={dia} onChange={(e) => setDia(e.target.value)} />
            </div>
            <div style={{ flex: "1 1 140px" }}>
              <div style={rotulo}>Primeiro adiantamento em</div>
              <input className="cdc-field mono" type="month" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </div>
          </div>

          <div>
            <div style={rotulo}>Valor</div>
            <div className="cdc-seg" style={{ marginBottom: 6 }}>
              <button type="button" className={tipo === "fixo" ? "ativo" : ""} onClick={() => setTipo("fixo")}>Fixo em reais</button>
              <button type="button" className={tipo === "pct" ? "ativo" : ""} onClick={() => setTipo("pct")}>% do salário</button>
            </div>
            <input
              className="cdc-field mono"
              type="text"
              inputMode="decimal"
              placeholder={tipo === "pct" ? "Ex.: 40" : "Ex.: 2.000,00"}
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
          </div>

          <div style={{ fontSize: 11, color: "var(--ink-soft)", lineHeight: 1.5 }}>
            {inicio
              ? `O adiantamento de ${monthLabel(inicio)} é descontado do salário de ${monthLabel(somarMeses(inicio, 1))}, e assim por diante.`
              : ""}
            {previa > 0 && ` Hoje daria ${formatBRL(previa)} por mês${tipo === "pct" ? ` (${String(valor).replace(".", ",")}% de ${formatBRL(bruto)})` : ""}.`}
            {" "}Só entra adiantamento nos meses que têm salário lançado no mês seguinte.
          </div>

          {pulados.length > 0 && (
            <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
              Sem adiantamento em:{" "}
              {pulados.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPulados((l) => l.filter((x) => x !== m))}
                  title="Voltar a ter adiantamento neste mês"
                  style={{ border: "1px solid var(--line)", background: "#fff", padding: "2px 6px", marginRight: 4, fontSize: 11, cursor: "pointer" }}
                >
                  {monthLabel(m)} ✕
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Descontos fixos no salário</div>
        <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 8, lineHeight: 1.5 }}>
          Para algo descontado todo mês até acabar, como um bem comprado pela empresa.
        </div>
        {descontos.map((d) => (
          <div key={d.id} style={{ border: "1px solid var(--line)", padding: 10, marginBottom: 8, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="cdc-field" type="text" placeholder="Nome (ex.: Notebook)" value={d.nome || ""} onChange={(e) => mudarDesconto(d.id, "nome", e.target.value)} style={{ flex: 2 }} />
              <input className="cdc-field mono" type="text" inputMode="decimal" placeholder="Valor" value={d.valor} onChange={(e) => mudarDesconto(d.id, "valor", e.target.value)} style={{ flex: 1 }} />
              <button type="button" onClick={async () => { const ok = await confirmar({ titulo: "Tirar desconto fixo", mensagem: `Você está tirando o desconto "${d.nome || "sem nome"}" da configuração do salário. Ao salvar, ele deixa de ser descontado nos meses configurados.`, textoConfirmar: "Tirar desconto", perigo: true }); if (ok) setDescontos((l) => l.filter((x) => x.id !== d.id)); }} aria-label="Tirar desconto" style={{ border: "none", background: "none", color: "var(--expense)", cursor: "pointer" }}>
                <Trash2 size={15} />
              </button>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={rotulo}>Do salário de</div>
                <input className="cdc-field mono" type="month" value={d.inicio || ""} onChange={(e) => mudarDesconto(d.id, "inicio", e.target.value)} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={rotulo}>Até o salário de</div>
                <input className="cdc-field mono" type="month" value={d.fim || ""} onChange={(e) => mudarDesconto(d.id, "fim", e.target.value)} />
              </div>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setDescontos((l) => [...l, { id: novoId(), nome: "", valor: "", inicio: mesSalario, fim: "" }])}
          style={{ display: "flex", alignItems: "center", gap: 6, border: "1px dashed var(--line)", background: "#fff", padding: "6px 10px", fontSize: 12, cursor: "pointer" }}
        >
          <Plus size={13} /> Adicionar desconto
        </button>
      </div>

      {erro && <div style={{ fontSize: 12, color: "var(--expense)" }}>{erro}</div>}

      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="submit"
          disabled={salvando}
          style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px 12px", border: "none", background: "var(--ink)", color: "var(--paper)", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: salvando ? 0.6 : 1 }}
        >
          <Save size={14} /> {salvando ? "Salvando..." : "Salvar"}
        </button>
        <button type="button" onClick={onCancel} style={{ padding: "9px 12px", border: "1px solid var(--line)", background: "#fff", fontSize: 13, cursor: "pointer" }}>
          Cancelar
        </button>
      </div>
      {elementoConfirmacao}
    </form>
  );
}
