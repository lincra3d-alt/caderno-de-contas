import React, { useState, useMemo } from "react";
import { infoBanco, sugerirBancos, chaveCustom } from "../lib/bancos";

// Selo do banco: quadrado com a cor da marca e o nome curto.
export default function BancoLogo({ banco, nome, size = 36 }) {
  const b = typeof banco === "string" || !banco ? infoBanco(banco, nome) : banco;
  const marca = b.marca || b.nome.slice(0, 2);
  const fonte = size * (marca.length <= 2 ? 0.42 : marca.length <= 4 ? 0.3 : marca.length <= 6 ? 0.22 : 0.17);
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.26,
        background: b.cor,
        color: b.texto,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flex: "0 0 auto",
        fontWeight: 800,
        fontSize: fonte,
        letterSpacing: marca.length > 4 ? "-0.03em" : "-0.01em",
        fontFamily: "'Inter', sans-serif",
        boxShadow: b.cor === "#FCFC30" || b.cor === "#FFD400" ? "inset 0 0 0 1px rgba(0,0,0,0.08)" : "none",
        position: "relative",
        overflow: "hidden",
        lineHeight: 1,
      }}
    >
      {marca}
      {b.acento && <span style={{ position: "absolute", right: 0, bottom: 0, width: "34%", height: "18%", background: b.acento }} />}
    </span>
  );
}

// Campo com sugestão de banco: a pessoa escreve "nu" e o Nubank aparece.
// onPick recebe { key, nome } do banco escolhido.
export function BancoPicker({ value, onChange, onPick, placeholder = "Digite o banco (ex: nu, itaú)", autoFocus = false, permitirOutro = true }) {
  const [aberto, setAberto] = useState(false);
  const sugestoes = useMemo(() => sugerirBancos(value), [value]);

  function escolher(b) {
    onPick({ key: b.key, nome: b.nome });
    setAberto(false);
  }

  return (
    <div style={{ position: "relative", flex: "2 1 200px" }}>
      <input
        type="text"
        className="cdc-input"
        value={value}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && aberto && sugestoes.length) {
            e.preventDefault();
            escolher(sugestoes[0]);
          }
        }}
        aria-label="Banco"
      />
      {aberto && value.trim() && (
        <div
          role="listbox"
          style={{ position: "absolute", zIndex: 30, top: "calc(100% + 4px)", left: 0, right: 0, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, boxShadow: "0 10px 30px rgba(0,0,0,0.12)", overflow: "hidden" }}
        >
          {sugestoes.map((b) => (
            <button
              key={b.key}
              type="button"
              role="option"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => escolher(b)}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 10px", border: "none", background: "none", cursor: "pointer", textAlign: "left", fontSize: 13 }}
            >
              <BancoLogo banco={b} size={28} />
              <span style={{ fontWeight: 600 }}>{b.nome}</span>
            </button>
          ))}
          {permitirOutro && !sugestoes.some((b) => b.nome.toLowerCase() === value.trim().toLowerCase()) && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => escolher({ key: chaveCustom(value), nome: value.trim() })}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 10px", border: "none", borderTop: sugestoes.length ? "1px solid var(--line)" : "none", background: "none", cursor: "pointer", textAlign: "left", fontSize: 13, color: "var(--ink-soft)" }}
            >
              <BancoLogo banco={chaveCustom(value)} nome={value.trim()} size={28} />
              Usar "{value.trim()}"
            </button>
          )}
        </div>
      )}
    </div>
  );
}
