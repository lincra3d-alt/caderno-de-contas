import React from "react";
import { Info } from "lucide-react";
import { VERSAO_EXIBIDA } from "../lib/versao";

// Seção "Sobre" das configurações: nome do app e versão em uso, para
// a pessoa conseguir dizer qual versão está usando quando algo der
// errado e o suporte poder perguntar.
export function SobreApp() {
  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: "14px 16px", background: "var(--surface)" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <Info size={20} color="var(--teal)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ flex: "1 1 240px", minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Sobre o Caderno de Contas</div>
          <div style={{ fontSize: 13, color: "var(--ink-soft)", lineHeight: 1.55, marginTop: 2 }}>
            Versão {VERSAO_EXIBIDA}. Se algo não funcionar, informe esta versão ao falar com o suporte.
          </div>
        </div>
      </div>
    </div>
  );
}

// Versão discreta para rodapés (página inicial e tela de acesso
// vencido), onde a pessoa pode estar sem acesso às configurações.
export function VersaoRodape() {
  return <span>Caderno de Contas · Versão {VERSAO_EXIBIDA}</span>;
}
