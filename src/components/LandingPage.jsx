import React, { useEffect, useState } from "react";
import {
  Wallet,
  Zap,
  Mic,
  Lock,
  PiggyBank,
  CreditCard,
  Repeat,
  Upload,
  Users,
  CheckCircle2,
  Circle,
  Tag,
  CalendarDays,
  AlertTriangle,
  ShieldCheck,
  Smartphone,
  BookOpen,
  Landmark,
  PlayCircle,
  ReceiptText,
  QrCode,
  Link2,
  BadgeCheck,
} from "lucide-react";
import TutorialVideo from "./TutorialVideo";
import { TUTORIAIS, TUTORIAIS_VITRINE } from "../lib/tutoriais";
import { signInWithGoogle } from "../firebase";
import { parseRapido } from "../lib/quickParse";
import { PRAZO_LIBERACAO } from "../lib/assinatura";
import { VersaoRodape } from "./SobreApp";
import { theme, globalStyle, formatBRL, formatDateShort } from "../lib/theme";

const FRASES = ["almoço 45 no crédito nubank", "uber 23,50 ontem", "recebi salário 3200", "netflix 55,90 fixo", "geladeira 10x 280 no cartão"];
const CONTEXTO = {
  categories: ["Alimentação", "Transporte", "Moradia", "Lazer", "Saúde", "Salário", "Outros"],
  cartoes: [{ id: "nu", nome: "Nubank" }],
  regras: {},
};

const css = `
  .lp { font-family: 'Inter', ui-sans-serif, system-ui, sans-serif; color: var(--ink); background: var(--paper); }
  .lp-wrap { max-width: 1160px; margin: 0 auto; padding: 0 28px; }
  .lp-nav { position: sticky; top: 0; z-index: 20; background: rgba(26,35,50,0.92); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
  .lp-nav-in { display: flex; align-items: center; gap: 12px; height: 64px; }
  .lp-hero { background: radial-gradient(1200px 500px at 85% -10%, rgba(45,139,139,0.45), transparent 60%), var(--ink); color: var(--cream); padding: 72px 0 96px; overflow: hidden; }
  .lp-hero-grid { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 56px; align-items: center; }
  .lp-eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--seafoam); background: rgba(168,218,220,0.12); border: 1px solid rgba(168,218,220,0.25); padding: 6px 12px; border-radius: 999px; }
  .lp-h1 { font-size: 52px; line-height: 1.06; font-weight: 800; letter-spacing: -0.035em; margin: 20px 0 18px; }
  .lp-h1 em { font-style: normal; color: var(--seafoam); }
  .lp-lead { font-size: 18px; line-height: 1.6; color: rgba(241,250,238,0.78); max-width: 540px; margin: 0 0 30px; }
  .lp-google { display: inline-flex; align-items: center; gap: 12px; border: none; border-radius: 12px; background: #fff; color: var(--ink); padding: 15px 24px; font-size: 16px; font-weight: 700; cursor: pointer; box-shadow: 0 10px 30px rgba(0,0,0,0.25); transition: transform 0.15s ease, box-shadow 0.15s ease; font-family: inherit; }
  .lp-google:hover { transform: translateY(-1px); box-shadow: 0 14px 34px rgba(0,0,0,0.3); }
  .lp-google:disabled { opacity: 0.6; cursor: default; transform: none; }
  .lp-trust { display: flex; flex-wrap: wrap; gap: 18px; margin-top: 22px; font-size: 13px; color: rgba(241,250,238,0.65); }
  .lp-trust span { display: inline-flex; align-items: center; gap: 6px; }
  .lp-shot { background: #fff; color: var(--ink); border-radius: 18px; box-shadow: 0 30px 80px rgba(0,0,0,0.35); padding: 18px; }
  .lp-section { padding: 88px 0; }
  .lp-kicker { font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--teal); }
  .lp-h2 { font-size: 36px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.15; margin: 10px 0 14px; }
  .lp-sub { font-size: 17px; color: var(--ink-soft); line-height: 1.6; max-width: 640px; margin: 0; }
  .lp-features { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; margin-top: 44px; }
  .lp-feature { background: #fff; border: 1px solid var(--line); border-radius: 18px; overflow: hidden; display: flex; flex-direction: column; box-shadow: var(--shadow); transition: transform 0.2s ease, box-shadow 0.2s ease; }
  .lp-feature:hover { transform: translateY(-3px); box-shadow: 0 14px 40px rgba(26,35,50,0.1); }
  .lp-feature-shot { background: linear-gradient(160deg, #EAF3F1, #F6FAF9); padding: 22px; min-height: 196px; display: flex; align-items: center; justify-content: center; border-bottom: 1px solid var(--line); }
  .lp-feature-body { padding: 20px 22px 24px; }
  .lp-feature-body h3 { font-size: 17px; font-weight: 700; margin: 0 0 6px; letter-spacing: -0.01em; display: flex; align-items: center; gap: 8px; }
  .lp-feature-body p { font-size: 14px; line-height: 1.6; color: var(--ink-soft); margin: 0; }
  .lp-mini { width: 100%; background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 12px; box-shadow: 0 6px 18px rgba(26,35,50,0.08); font-size: 12px; }
  .lp-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; margin-top: 40px; }
  .lp-step { padding: 24px; border-radius: 18px; background: #fff; border: 1px solid var(--line); }
  .lp-step-n { width: 36px; height: 36px; border-radius: 10px; background: var(--ink); color: var(--seafoam); display: flex; align-items: center; justify-content: center; font-weight: 800; margin-bottom: 14px; }
  .lp-creator { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 64px; align-items: center; }
  .lp-collage { position: relative; height: 500px; }
  .lp-photo { position: absolute; background: #fff; padding: 10px 10px 34px; border-radius: 6px; box-shadow: 0 18px 50px rgba(26,35,50,0.22); transition: transform 0.3s ease; }
  .lp-photo img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 3px; }
  .lp-photo figcaption { position: absolute; left: 0; right: 0; bottom: 8px; text-align: center; font-size: 12px; font-weight: 600; color: var(--ink-soft); }
  .lp-photo:hover { transform: rotate(0deg) scale(1.03) !important; z-index: 5; }
  .lp-cta { background: var(--ink); color: var(--cream); border-radius: 24px; padding: 56px 48px; display: flex; align-items: center; justify-content: space-between; gap: 28px; flex-wrap: wrap; background-image: radial-gradient(600px 300px at 100% 0%, rgba(45,139,139,0.5), transparent 70%); }
  .lp-caret { display: inline-block; width: 2px; height: 1.05em; background: var(--teal); margin-left: 2px; vertical-align: -2px; animation: lpBlink 1s steps(1) infinite; }
  @keyframes lpBlink { 50% { opacity: 0; } }
  @keyframes lpFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
  .lp-float { animation: lpFloat 6s ease-in-out infinite; }
  .lp-videos { display: grid; grid-template-columns: minmax(0, 300px) minmax(0, 1fr); gap: 22px; margin-top: 32px; align-items: start; }
  .lp-video-lista { display: flex; flex-direction: column; gap: 8px; }
  .lp-video-lista button { display: flex; align-items: center; gap: 8px; text-align: left; border: 1px solid var(--line); background: #fff; color: var(--ink); border-radius: 12px; padding: 12px 14px; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; }
  .lp-video-lista button.ativo { background: var(--ink); color: var(--cream); border-color: var(--ink); }
  .lp-pricing { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px; max-width: 820px; margin: 42px auto 0; }
  .lp-price { background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 28px; box-shadow: var(--shadow); }
  .lp-price.destaque { border: 2px solid var(--teal); background: linear-gradient(160deg, #fff, var(--teal-soft)); }
  .lp-price-value { font-size: 42px; font-weight: 800; letter-spacing: -0.035em; margin: 10px 0 4px; }
  .lp-price ul { list-style: none; padding: 0; margin: 20px 0 24px; display: grid; gap: 10px; color: var(--ink-soft); font-size: 14px; }
  .lp-price li { display: flex; gap: 8px; align-items: flex-start; }
  .lp-faq { max-width: 820px; margin: 38px auto 0; display: grid; gap: 12px; }
  .lp-faq details { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 18px 20px; }
  .lp-faq summary { cursor: pointer; font-weight: 700; }
  .lp-faq p { color: var(--ink-soft); line-height: 1.65; margin: 12px 0 0; font-size: 14px; }
  @media (max-width: 980px) {
    .lp-videos { grid-template-columns: minmax(0, 1fr); }
    .lp-video-lista { flex-direction: row; flex-wrap: wrap; }
    .lp-hero-grid, .lp-creator { grid-template-columns: minmax(0, 1fr); gap: 40px; }
    .lp-features { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .lp-h1 { font-size: 40px; }
  }
  @media (max-width: 640px) {
    .lp-wrap { padding: 0 18px; }
    .lp-hero { padding: 44px 0 64px; }
    .lp-h1 { font-size: 33px; }
    .lp-lead { font-size: 16px; }
    .lp-features, .lp-steps, .lp-pricing { grid-template-columns: minmax(0, 1fr); }
    .lp-section { padding: 60px 0; }
    .lp-h2 { font-size: 28px; }
    .lp-collage { height: 400px; }
    .lp-photo:nth-child(1) { height: 380px !important; top: 0 !important; }
    .lp-cta { padding: 36px 24px; }
    .lp-nav-cta-text { display: none; }
    .lp-google { width: 100%; justify-content: center; }
  }
`;

function GoogleIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.9 32.4 29.4 35.5 24 35.5c-6.4 0-11.7-5.2-11.7-11.7S17.6 12.1 24 12.1c3 0 5.7 1.1 7.8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20c11 0 19.6-7.9 19.6-20 0-1.2-.1-2.3-.3-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.6 18.9 12.1 24 12.1c3 0 5.7 1.1 7.8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.2 4 9.5 8.4 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.5-5.2l-6.2-5.3c-2 1.5-4.6 2.5-7.3 2.5-5.4 0-9.9-3.1-11.4-7.6l-6.5 5C9.4 39.6 16.1 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-0.8 2.2-2.2 4.1-4 5.5l6.2 5.3C40.9 36 44 30.5 44 24c0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  );
}

// Digita as frases de exemplo uma letra por vez.
function useDigitacao() {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  useEffect(() => {
    const frase = FRASES[i];
    const t =
      n < frase.length
        ? setTimeout(() => setN(n + 1), 55)
        : setTimeout(() => {
            setN(0);
            setI((i + 1) % FRASES.length);
          }, 2200);
    return () => clearTimeout(t);
  }, [i, n]);
  return FRASES[i].slice(0, n);
}

function Chip({ icon: Icon, children, cor }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 999, background: "var(--paper)", border: "1px solid var(--line)", color: cor || "var(--ink)" }}>
      <Icon size={11} /> {children}
    </span>
  );
}

function QuickDemo({ grande = false }) {
  const texto = useDigitacao();
  const r = texto.trim().length > 3 ? parseRapido(texto, CONTEXTO) : null;
  return (
    <div className={grande ? "" : "lp-mini"}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10, fontSize: grande ? 14 : 12, fontWeight: 700 }}>
        <span style={{ width: 22, height: 22, borderRadius: 7, background: "var(--teal-soft)", color: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <Zap size={13} />
        </span>
        Lançamento rápido
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <div style={{ flex: 1, border: "1px solid var(--teal)", boxShadow: "0 0 0 3px rgba(45,139,139,0.15)", borderRadius: 9, padding: grande ? "11px 12px" : "8px 10px", fontSize: grande ? 15 : 12, minHeight: grande ? 44 : 34, display: "flex", alignItems: "center" }}>
          <span>{texto}</span>
          <span className="lp-caret" />
        </div>
        <span style={{ width: grande ? 44 : 34, borderRadius: 9, border: "1px solid var(--line-strong)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Mic size={grande ? 17 : 14} />
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", marginTop: 10, minHeight: 24 }}>
        {r?.value ? (
          <>
            <strong className="mono" style={{ fontSize: grande ? 15 : 12, color: r.type === "receita" ? "var(--income)" : "var(--expense)" }}>
              {r.type === "receita" ? "+" : "−"} {formatBRL(r.value)}
            </strong>
            {r.desc && <strong style={{ fontSize: grande ? 13 : 11 }}>{r.desc}</strong>}
            {r.category && <Chip icon={Tag}>{r.category}</Chip>}
            <Chip icon={CalendarDays}>{formatDateShort(r.date)}</Chip>
            {r.cardId && <Chip icon={CreditCard}>Nubank</Chip>}
            {r.repeticao === "parcelada" && <Chip icon={Repeat}>{r.numParcelas}x</Chip>}
            {r.repeticao === "fixa" && <Chip icon={Repeat}>todo mês</Chip>}
            {r.type === "despesa" && (
              <Chip icon={r.jaPago ? CheckCircle2 : Circle} cor={r.jaPago ? "var(--income)" : "var(--expense)"}>
                {r.jaPago ? "já pago" : "a pagar"}
              </Chip>
            )}
          </>
        ) : (
          <span style={{ fontSize: 11, color: "var(--ink-faint)" }}>O app entende enquanto você digita...</span>
        )}
      </div>
    </div>
  );
}

function HeroShot() {
  return (
    <div className="lp-shot lp-float">
      <QuickDemo grande />
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 10, marginTop: 16 }}>
        <div style={{ background: "var(--ink)", color: "var(--cream)", borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 12, color: "rgba(241,250,238,0.7)" }}>Livre para gastar</div>
          <div className="mono" style={{ fontSize: 24, fontWeight: 800, color: "var(--seafoam)", margin: "4px 0" }}>R$ 1.284,50</div>
          <div style={{ fontSize: 11, color: "rgba(241,250,238,0.65)" }}>≈ R$ 49,40 por dia nos próximos 26 dias</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: "10px 12px" }}>
            <div style={{ fontSize: 11, color: "var(--ink-soft)", display: "flex", alignItems: "center", gap: 5 }}><Lock size={11} color="var(--expense)" /> A pagar no mês</div>
            <div className="mono" style={{ fontSize: 15, fontWeight: 700 }}>R$ 2.140,00</div>
          </div>
          <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: "10px 12px" }}>
            <div style={{ fontSize: 11, color: "var(--ink-soft)", display: "flex", alignItems: "center", gap: 5 }}><Landmark size={11} color="var(--teal)" /> Saldo nas contas</div>
            <div className="mono" style={{ fontSize: 15, fontWeight: 700, color: "var(--teal)" }}>R$ 6.300,00</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LivreShot() {
  return (
    <div className="lp-mini" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ background: "var(--ink)", color: "var(--cream)", padding: 14 }}>
        <div style={{ fontSize: 11, color: "rgba(241,250,238,0.7)" }}>Livre para gastar</div>
        <div className="mono" style={{ fontSize: 22, fontWeight: 800, color: "var(--seafoam)" }}>R$ 1.284,50</div>
        <div style={{ fontSize: 10, color: "rgba(241,250,238,0.6)" }}>≈ R$ 49,40 por dia</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", fontSize: 11 }}>
        <div style={{ padding: "10px 12px", borderRight: "1px solid var(--line)" }}>
          <div style={{ color: "var(--ink-soft)" }}>A pagar no mês</div>
          <strong className="mono">R$ 2.140,00</strong>
        </div>
        <div style={{ padding: "10px 12px" }}>
          <div style={{ color: "var(--ink-soft)" }}>Saldo nas contas</div>
          <strong className="mono" style={{ color: "var(--teal)" }}>R$ 6.300,00</strong>
        </div>
      </div>
    </div>
  );
}

function CartaoShot() {
  return (
    <div className="lp-mini">
      <div style={{ borderRadius: 10, padding: 12, color: "#fff", background: "linear-gradient(135deg, #6C2BD9, #3A1677)", marginBottom: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, opacity: 0.85 }}>
          <span>Nubank</span>
          <span>vence dia 20</span>
        </div>
        <div style={{ fontSize: 10, opacity: 0.75, marginTop: 8 }}>Fatura de dezembro</div>
        <div className="mono" style={{ fontSize: 18, fontWeight: 800 }}>R$ 847,30</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--ink-soft)", marginBottom: 4 }}>
        <span>Limite usado</span>
        <span className="mono">R$ 1.480 de R$ 3.000</span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: "var(--line)", overflow: "hidden", display: "flex" }}>
        <div style={{ width: "39%", height: "100%", background: "var(--gold, #C9A227)" }} />
        <div style={{ width: "29%", height: "100%", background: "#5B5F8A" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, marginTop: 5 }}>
        <span style={{ color: "var(--ink-soft)" }}>cartão R$ 847 · empréstimo R$ 633</span>
        <strong className="mono" style={{ color: "var(--income)" }}>livre R$ 1.520</strong>
      </div>
    </div>
  );
}

function ParcelaShot() {
  const linhas = [
    ["jan/27", "R$ 1.420", "R$ 1.700", "R$ 1.150", true],
    ["fev/27", "R$ 1.180", "R$ 1.460", "R$ 1.390", true],
    ["mar/27", "R$ 2.950", "R$ 3.230", "R$ 380", false],
  ];
  return (
    <div className="lp-mini" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "9px 12px", background: "var(--paper)", fontWeight: 600, fontSize: 11 }}>Geladeira em 10x de R$ 280</div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
        <thead>
          <tr style={{ color: "var(--ink-faint)", textAlign: "right" }}>
            <th style={{ textAlign: "left", padding: "6px 12px", fontWeight: 600 }}>Mês</th>
            <th style={{ padding: "6px 6px", fontWeight: 600 }}>Com a parcela</th>
            <th style={{ padding: "6px 12px", fontWeight: 600 }}>Sobra</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map(([m, , com, sobra, ok]) => (
            <tr key={m} style={{ borderTop: "1px solid var(--line)" }}>
              <td style={{ padding: "6px 12px", fontWeight: 600 }}>{m}</td>
              <td className="mono" style={{ padding: "6px 6px", textAlign: "right" }}>{com}</td>
              <td className="mono" style={{ padding: "6px 12px", textAlign: "right", fontWeight: 700, color: ok ? "var(--income)" : "var(--expense)" }}>{sobra}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ImportShot() {
  const linhas = [
    ["Posto Shell", "Transporte", "R$ 150,00", "novo"],
    ["Mercado Bom", "Alimentação", "R$ 234,56", "novo"],
    ["Netflix", "Lazer", "R$ 55,90", "repetido"],
  ];
  return (
    <div className="lp-mini" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "9px 12px", background: "var(--paper)", fontWeight: 600, fontSize: 11, display: "flex", alignItems: "center", gap: 6 }}>
        <Upload size={12} /> extrato.ofx · 3 movimentações
      </div>
      {linhas.map(([d, c, v, s]) => (
        <div key={d} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 12px", borderTop: "1px solid var(--line)", opacity: s === "repetido" ? 0.7 : 1 }}>
          {s === "novo" ? <CheckCircle2 size={13} color="var(--teal)" /> : <Circle size={13} color="var(--ink-faint)" />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 11 }}>{d}</div>
            <div style={{ fontSize: 10, color: s === "novo" ? "var(--ink-soft)" : "var(--expense)", display: "flex", alignItems: "center", gap: 3 }}>
              {s === "novo" ? c : <><AlertTriangle size={9} /> possível repetido</>}
            </div>
          </div>
          <span className="mono" style={{ fontWeight: 700, color: "var(--expense)", fontSize: 11 }}>− {v}</span>
        </div>
      ))}
    </div>
  );
}

function CadernoShot() {
  return (
    <div className="lp-mini">
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <BookOpen size={14} color="var(--teal)" />
        <strong style={{ fontSize: 12 }}>Casa</strong>
        <span style={{ marginLeft: "auto", fontSize: 10, color: "var(--ink-faint)" }}>2 pessoas</span>
      </div>
      {[
        ["A", "Você", "R$ 1.840", 62],
        ["M", "Parceira", "R$ 1.120", 38],
      ].map(([l, n, v, p]) => (
        <div key={n} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <span style={{ width: 22, height: 22, borderRadius: "50%", background: "var(--teal-soft)", color: "var(--teal)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 10 }}>{l}</span>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
              <span>{n}</span>
              <strong className="mono">{v}</strong>
            </div>
            <div style={{ height: 5, borderRadius: 3, background: "var(--line)", marginTop: 3 }}>
              <div style={{ width: `${p}%`, height: "100%", borderRadius: 3, background: l === "A" ? "var(--ink)" : "var(--teal)" }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ContasShot() {
  const contas = [
    ["Nubank", "R$ 2.350,00", "#820AD1"],
    ["Itaú", "R$ 830,00", "#EC7000"],
    ["Mercado Pago", "R$ 412,90", "#00B1EA"],
  ];
  return (
    <div className="lp-mini">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
        <span style={{ fontSize: 11, color: "var(--ink-soft)" }}>Saldo nas contas</span>
        <strong className="mono" style={{ fontSize: 16, color: "var(--teal)" }}>R$ 3.592,90</strong>
      </div>
      {contas.map(([n, v, c]) => (
        <div key={n} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderTop: "1px solid var(--line)" }}>
          <span style={{ width: 16, height: 16, borderRadius: 5, background: c }} />
          <span style={{ flex: 1, fontSize: 11 }}>{n}</span>
          <strong className="mono" style={{ fontSize: 11 }}>{v}</strong>
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 0 0", borderTop: "1px dashed var(--line)", fontSize: 10, color: "var(--teal)" }}>
        <PiggyBank size={11} /> Cofrinho Viagem, fora do total <strong className="mono" style={{ marginLeft: "auto" }}>R$ 650,00</strong>
      </div>
    </div>
  );
}

function SalarioShot() {
  return (
    <div className="lp-mini">
      <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 6 }}>Salário em fevereiro</div>
      {[
        ["Adiantamento em 20/02", "R$ 840,00"],
        ["Salário líquido em 05/02", "R$ 1.960,00"],
      ].map(([t, v]) => (
        <div key={t} style={{ display: "flex", justifyContent: "space-between", fontSize: 11, padding: "3px 0" }}>
          <span style={{ color: "var(--ink-soft)" }}>{t}</span>
          <strong className="mono" style={{ color: "var(--income)" }}>{v}</strong>
        </div>
      ))}
      <div style={{ fontSize: 10, color: "var(--ink-faint)", padding: "2px 0 4px" }}>bruto R$ 2.800 − adiantamento de janeiro R$ 840</div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, paddingTop: 5, borderTop: "1px solid var(--line)" }}>
        <strong>Total do salário no ciclo</strong>
        <strong className="mono">R$ 2.800,00</strong>
      </div>
    </div>
  );
}

function DevoShot() {
  return (
    <div className="lp-mini">
      <div style={{ display: "flex", gap: 4, marginBottom: 8, flexWrap: "wrap" }}>
        {["Hoje", "Dia 10", "Dia 15", "Fim do mês"].map((d) => (
          <span key={d} style={{ fontSize: 10, padding: "3px 7px", border: "1px solid var(--line)", borderRadius: 6, fontWeight: d === "Dia 15" ? 700 : 400, borderColor: d === "Dia 15" ? "var(--ink)" : "var(--line)" }}>{d}</span>
        ))}
      </div>
      <div style={{ textAlign: "center", padding: "4px 0 8px" }}>
        <div style={{ fontSize: 10, color: "var(--ink-soft)" }}>Devo até 15/01</div>
        <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: "var(--expense)" }}>R$ 1.820,00</div>
      </div>
      {[
        ["Fatura Nubank · vence 10/01", "R$ 1.240,00"],
        ["Conta de luz · vence 12/01", "R$ 180,00"],
      ].map(([t, v]) => (
        <div key={t} style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, padding: "4px 0", borderTop: "1px dashed var(--line)" }}>
          <span>{t}</span>
          <strong className="mono">{v}</strong>
        </div>
      ))}
    </div>
  );
}

function NotaShot() {
  const itens = [
    ["Arroz 5 kg", "Você", "R$ 24,90", true],
    ["Queijo muçarela", "Amigo", "R$ 18,40", false],
    ["Presunto", "Amigo", "R$ 12,75", false],
    ["Café 500 g", "Você", "R$ 16,90", true],
  ];
  return (
    <div className="lp-mini" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "10px 12px", background: "var(--ink)", color: "var(--cream)", display: "flex", alignItems: "center", gap: 7, fontWeight: 700, fontSize: 11 }}>
        <QrCode size={14} color="var(--seafoam)" /> Nota fiscal · itens divididos
      </div>
      {itens.map(([nome, dono, valor, meu]) => (
        <div key={nome} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 12px", borderTop: "1px solid var(--line)" }}>
          <span style={{ width: 18, height: 18, borderRadius: 6, display: "inline-flex", alignItems: "center", justifyContent: "center", background: meu ? "var(--teal-soft)" : "rgba(192,71,46,0.10)", color: meu ? "var(--teal)" : "var(--expense)", fontSize: 10, fontWeight: 800 }}>
            {dono.charAt(0)}
          </span>
          <span style={{ flex: 1, minWidth: 0, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nome}</span>
          <span style={{ color: "var(--ink-faint)", fontSize: 10 }}>{dono}</span>
          <strong className="mono">{valor}</strong>
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 12px", background: "var(--paper)", borderTop: "1px dashed var(--line-strong)", color: "var(--teal)", fontWeight: 700, fontSize: 11 }}>
        <Link2 size={13} /> Link para o amigo pagar R$ 31,15
      </div>
    </div>
  );
}

const RECURSOS = [
  { Icon: ReceiptText, titulo: "Nota fiscal dividida item a item", texto: "Leia o QR Code da nota, veja cada produto dentro do app e marque o que é de cada pessoa. Depois envie um link mostrando os itens e o valor que a outra pessoa precisa pagar.", Shot: NotaShot },
  { Icon: Zap, titulo: "Lançamento em 3 segundos", texto: "Escreva ou fale do jeito que você falaria: \"almoço 45 no crédito nubank\". O app separa valor, categoria, data, cartão e parcelas sozinho.", Shot: QuickDemo },
  { Icon: Wallet, titulo: "Quanto está livre de verdade", texto: "Nada de ilusão de saldo. O app desconta faturas, contas a vencer e o que você guardou, e mostra quanto dá para gastar por dia.", Shot: LivreShot },
  { Icon: Landmark, titulo: "Todas as contas num lugar", texto: "Cada banco com seus cartões, empréstimos e cofrinhos. Veja o saldo de cada conta e o total delas, com os cofrinhos à parte.", Shot: ContasShot },
  { Icon: CreditCard, titulo: "Cartões, faturas e limite real", texto: "Cada compra cai na fatura certa pelo fechamento. Pague a fatura com um toque e veja o limite livre de verdade, mesmo quando o banco divide o limite com empréstimos.", Shot: CartaoShot },
  { Icon: Repeat, titulo: "Parcelas sem susto", texto: "Antes de parcelar, veja quanto sobra em cada mês. Compra antiga? Lance só as parcelas que faltam. O total soma as parcelas de verdade.", Shot: ParcelaShot },
  { Icon: CalendarDays, titulo: "Quanto devo até o dia", texto: "Escolha uma data e veja quanto falta pagar até ela, com as atrasadas separadas. Compras no cartão contam pelo vencimento da fatura.", Shot: DevoShot },
  { Icon: Wallet, titulo: "Salário com adiantamento", texto: "Configure o adiantamento por valor ou porcentagem e descontos fixos com mês final. O app mostra bruto, desconto e líquido, sem contar duas vezes.", Shot: SalarioShot },
  { Icon: Upload, titulo: "Importe o extrato do banco", texto: "Traga dezenas de lançamentos de uma vez com o arquivo OFX ou CSV do seu banco. Repetidos são detectados antes de entrar.", Shot: ImportShot },
  { Icon: Users, titulo: "Contas da casa em conjunto", texto: "Crie cadernos separados e convide quem mora com você com um código. Todos lançam no mesmo caderno e podem comparar os gastos.", Shot: CadernoShot },
];

const FOTOS = [
  { src: "/criador/rio.jpg", legenda: "Robson Adriano", style: { width: "82%", height: 460, left: "9%", top: 6, transform: "rotate(-1.5deg)", zIndex: 1 }, pos: "29% 38%" },
];

// Vídeos curtos de passo a passo, os mesmos da ajuda dentro do app.
function VitrineVideos() {
  const [sel, setSel] = useState(TUTORIAIS_VITRINE[0]);
  return (
    <section className="lp-section" style={{ paddingTop: 0 }}>
      <div className="lp-wrap">
        <div className="lp-kicker" style={{ display: "flex", alignItems: "center", gap: 6 }}><PlayCircle size={15} /> Veja funcionando</div>
        <h2 className="lp-h2">Passo a passo de cada função</h2>
        <p className="lp-sub">Escolha uma função e veja, em poucos segundos, como fazer no app.</p>
        <div className="lp-videos">
          <div className="lp-video-lista">
            {TUTORIAIS_VITRINE.map((k) => (
              <button key={k} type="button" onClick={() => setSel(k)} className={sel === k ? "ativo" : ""}>
                <PlayCircle size={15} /> {TUTORIAIS[k].titulo}
              </button>
            ))}
          </div>
          <div style={{ minWidth: 0 }}>
            <TutorialVideo key={sel} video={TUTORIAIS[sel]} altura={300} />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  async function entrar() {
    setBusy(true);
    setErr(null);
    try {
      await signInWithGoogle();
    } catch (e) {
      console.error(e);
      setErr("Não foi possível entrar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  const botaoGoogle = (texto, extra = {}) => (
    <button className="lp-google" onClick={entrar} disabled={busy} style={extra}>
      <GoogleIcon /> {busy ? "Abrindo o Google..." : texto}
    </button>
  );

  return (
    <div className="lp" style={theme}>
      <style>{globalStyle}</style>
      <style>{css}</style>

      <header className="lp-nav">
        <div className="lp-wrap lp-nav-in">
          <span style={{ width: 34, height: 34, borderRadius: 10, background: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <Wallet size={18} color="#fff" />
          </span>
          <strong style={{ color: "var(--cream)", fontSize: 16, letterSpacing: "-0.01em" }}>Caderno de Contas</strong>
          <button
            onClick={entrar}
            disabled={busy}
            style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid rgba(241,250,238,0.25)", background: "transparent", color: "var(--cream)", borderRadius: 10, padding: "9px 14px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}
          >
            <GoogleIcon size={16} /> <span className="lp-nav-cta-text">Entrar</span>
          </button>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-wrap lp-hero-grid">
          <div>
            <span className="lp-eyebrow"><Zap size={14} /> Controle financeiro sem planilha</span>
            <h1 className="lp-h1">
              Saiba quanto você <em>pode gastar hoje</em>, não só quanto tem na conta.
            </h1>
            <p className="lp-lead">
              Anote um gasto em segundos, por texto ou voz. O Caderno de Contas junta contas, cartões, parcelas, empréstimos, salário e cofrinhos num só lugar e mostra o dinheiro que está livre de verdade.
            </p>
            {botaoGoogle("Testar 7 dias grátis com Google")}
            {err && <div style={{ marginTop: 12, fontSize: 13, color: "#FF9D85" }}>{err}</div>}
            <div className="lp-trust">
              <span><ShieldCheck size={15} /> Sem criar senha</span>
              <span><Smartphone size={15} /> Celular e computador</span>
              <span><CheckCircle2 size={15} /> 7 dias grátis, sem cartão</span>
              <span><CheckCircle2 size={15} /> Aviso antes do teste acabar</span>
            </div>
          </div>
          <HeroShot />
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-wrap">
          <div className="lp-kicker">O que dá para fazer</div>
          <h2 className="lp-h2">Tudo que você precisa para ter as contas em dia</h2>
          <p className="lp-sub">Pensado para o dia a dia de quem não tem tempo de ficar preenchendo formulário. Veja algumas telas do app.</p>
          <div className="lp-features">
            {RECURSOS.map(({ Icon, titulo, texto, Shot }) => (
              <article key={titulo} className="lp-feature">
                <div className="lp-feature-shot">
                  <Shot />
                </div>
                <div className="lp-feature-body">
                  <h3>
                    <Icon size={18} color="var(--teal)" /> {titulo}
                  </h3>
                  <p>{texto}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <VitrineVideos />

      <section className="lp-section" style={{ background: "#fff", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)" }}>
        <div className="lp-wrap">
          <div className="lp-kicker">Como funciona</div>
          <h2 className="lp-h2">Comece em menos de um minuto</h2>
          <div className="lp-steps">
            {[
              ["Entre com o Google", "Um clique e pronto. Seu caderno pessoal é criado na hora, sem cadastro e sem senha nova."],
              ["Anote ou importe", "Lance os gastos pelo lançamento rápido ou traga o extrato do banco de uma vez."],
              ["Veja o que sobra", "Acompanhe o livre para gastar, o saldo das contas, as faturas e quanto você deve até cada dia."],
            ].map(([t, d], i) => (
              <div key={t} className="lp-step" style={{ background: "var(--paper)" }}>
                <div className="lp-step-n">{i + 1}</div>
                <h3 style={{ fontSize: 17, margin: "0 0 6px", letterSpacing: "-0.01em" }}>{t}</h3>
                <p style={{ fontSize: 14, color: "var(--ink-soft)", lineHeight: 1.6, margin: 0 }}>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section" id="precos">
        <div className="lp-wrap">
          <div style={{ textAlign: "center" }}>
            <div className="lp-kicker">Preço simples</div>
            <h2 className="lp-h2">Teste por 7 dias. Depois, escolha seu plano.</h2>
            <p className="lp-sub" style={{ margin: "0 auto" }}>Sem cartão para começar e sem cobrança automática. O app avisa antes do teste acabar e antes da renovação vencer, e você só paga se decidir continuar.</p>
          </div>
          <div className="lp-pricing">
            <article className="lp-price">
              <div style={{ fontWeight: 800 }}>Mensal</div>
              <div className="lp-price-value">R$ 9,90<span style={{ fontSize: 15, color: "var(--ink-soft)", fontWeight: 600 }}>/mês</span></div>
              <div style={{ color: "var(--ink-soft)", fontSize: 14 }}>Para organizar as contas mês a mês.</div>
              <ul>
                <li><BadgeCheck size={17} color="var(--teal)" /> 7 dias grátis, sem cartão</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Todos os recursos liberados</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Aviso uma semana antes da renovação</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Pagamento via Pix</li>
              </ul>
              {botaoGoogle("Começar teste grátis")}
            </article>
            <article className="lp-price">
              <div style={{ fontWeight: 800 }}>Trimestral</div>
              <div className="lp-price-value">R$ 24,75<span style={{ fontSize: 15, color: "var(--ink-soft)", fontWeight: 600 }}>/3 meses</span></div>
              <div style={{ color: "var(--ink-soft)", fontSize: 14 }}>Liberado desde o início, já no fim do teste. Você paga 2 meses e meio e usa 3: R$ 24,75 em vez de R$ 29,70.</div>
              <ul>
                <li><BadgeCheck size={17} color="var(--teal)" /> Liberado desde o início</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Todos os recursos liberados</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Aviso uma semana antes da renovação</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Pagamento único via Pix</li>
              </ul>
              {botaoGoogle("Começar teste grátis")}
            </article>
            <article className="lp-price">
              <div style={{ fontWeight: 800 }}>Semestral</div>
              <div className="lp-price-value">R$ 49,50<span style={{ fontSize: 15, color: "var(--ink-soft)", fontWeight: 600 }}>/6 meses</span></div>
              <div style={{ color: "var(--ink-soft)", fontSize: 14 }}>Liberado após o primeiro mês pago. Você paga 5 meses e usa 6: R$ 49,50 em vez de R$ 59,40.</div>
              <ul>
                <li><BadgeCheck size={17} color="var(--teal)" /> Recompensa de quem continua</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Todos os recursos liberados</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Aviso uma semana antes da renovação</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Pagamento único via Pix</li>
              </ul>
              {botaoGoogle("Começar teste grátis")}
            </article>
            <article className="lp-price destaque">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                <strong>Anual</strong>
                <span style={{ background: "var(--teal)", color: "#fff", borderRadius: 999, padding: "4px 9px", fontSize: 11, fontWeight: 800 }}>2 MESES GRÁTIS</span>
              </div>
              <div className="lp-price-value">R$ 99,90<span style={{ fontSize: 15, color: "var(--ink-soft)", fontWeight: 600 }}>/ano</span></div>
              <div style={{ color: "var(--ink-soft)", fontSize: 14 }}>Liberado após o primeiro mês pago. Você paga 10 meses e usa 12: R$ 99,90 em vez de R$ 118,80.</div>
              <ul>
                <li><BadgeCheck size={17} color="var(--teal)" /> Recompensa de quem continua</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Todos os recursos liberados</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Aviso uma semana antes da renovação</li>
                <li><BadgeCheck size={17} color="var(--teal)" /> Pagamento único via Pix</li>
              </ul>
              {botaoGoogle("Começar teste grátis")}
            </article>
          </div>

          <div style={{ textAlign: "center", marginTop: 72 }}>
            <div className="lp-kicker">Perguntas frequentes</div>
            <h2 className="lp-h2">Antes de começar</h2>
          </div>
          <div className="lp-faq">
            <details>
              <summary>Meus dados financeiros estão seguros?</summary>
              <p>Você entra com sua conta Google, sem criar outra senha. Cada caderno só pode ser acessado por você e pelas pessoas que você convidar. O Caderno de Contas não pede senha do banco nem movimenta seu dinheiro.</p>
            </details>
            <details>
              <summary>Como funciona o teste de 7 dias?</summary>
              <p>O teste começa no primeiro acesso e libera todos os recursos por uma semana, sem pedir cartão. Dentro do app, um aviso mostra quanto tempo falta, com dias, horas e minutos na última semana, e fica mais visível nos últimos 2 dias, para o fim do teste não pegar você de surpresa. Se você não assinar, o caderno entra em modo só leitura no fim do período: você continua vendo todos os seus dados, lançamentos, dívidas e gráficos, mas não lança, edita nem exclui nada até escolher um plano. Seus dados continuam guardados.</p>
            </details>
            <details>
              <summary>Como eu pago depois do teste?</summary>
              <p>O pagamento é via Pix e não há cobrança automática. Depois do teste, você escolhe o mensal de R$ 9,90 ou o trimestral de R$ 24,75 por 3 meses, liberados desde o início. Após o primeiro mês pago, o semestral de R$ 49,50 por 6 meses e o anual de R$ 99,90 por 12 meses são desbloqueados como recompensa de quem continua, com 2 meses grátis no anual em relação a pagar mês a mês. Depois de pagar, você envia o comprovante ao suporte informando o e-mail da conta e o acesso é liberado {PRAZO_LIBERACAO} após o envio. Quem já assina também é avisado dentro do app uma semana antes de o plano vencer, para renovar sem interrupção.</p>
            </details>
            <details>
              <summary>O que acontece se meu plano vencer?</summary>
              <p>Seu caderno entra em modo só leitura. Você entra, vê tudo, lançamentos, dívidas, contas e gráficos, e pode exportar seus dados, mas não lança, edita nem exclui nada. Para voltar a lançar, escolha um plano e pague via Pix ou resgate um código de liberação. Assim que o acesso é liberado, você volta a lançar sem sair e entrar de novo.</p>
            </details>
            <details>
              <summary>Posso apagar minha conta e meus dados?</summary>
              <p>Sim. Você pode pedir a exclusão da conta e dos dados pelo suporte. Antes de apagar, também pode exportar seus lançamentos em CSV dentro do app.</p>
            </details>
            <details>
              <summary>Como falo com o suporte?</summary>
              <p>Se algo não funcionar ou você tiver dúvida sobre pagamento e acesso, fale com o suporte pelos canais informados na tela de assinatura. Informe o e-mail usado no login para a resposta ser mais rápida.</p>
            </details>
          </div>
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-wrap lp-creator">
          <div className="lp-collage">
            {FOTOS.map((f) => (
              <figure key={f.src} className="lp-photo" style={{ ...f.style, margin: 0 }}>
                <img src={f.src} alt={`Robson Adriano, ${f.legenda.toLowerCase()}`} style={{ objectPosition: f.pos }} loading="lazy" />
                <figcaption>{f.legenda}</figcaption>
              </figure>
            ))}
          </div>
          <div>
            <div className="lp-kicker">Quem criou</div>
            <h2 className="lp-h2">Criado por Robson Adriano</h2>
            <p className="lp-sub" style={{ marginBottom: 16 }}>
              Eu criei o Caderno de Contas primeiro para mim. Minha rotina é corrida, o dinheiro entra em partes, salário e adiantamento, e sai em cartão, parcela, empréstimo e conta dividida. Eu precisava anotar em segundos e saber, de verdade, quanto estava livre, sem montar planilha e sem me enganar com o saldo da conta.
            </p>
            <p className="lp-sub" style={{ marginBottom: 26 }}>
              Uso o app todos os dias para controlar as minhas próprias contas. É por isso que cada função existe: porque fez falta na prática, do adiantamento que não pode ser contado duas vezes à nota do mercado dividida item a item.
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span style={{ width: 72, height: 72, flexShrink: 0, borderRadius: "50%", overflow: "hidden", border: "3px solid #fff", boxShadow: "0 4px 14px rgba(26,35,50,0.2)", display: "inline-block" }}>
                <img src="/criador/rio.jpg" alt="" style={{ width: "100%", height: "100%", display: "block", objectFit: "cover", objectPosition: "29% 36%", transform: "scale(3.4)", transformOrigin: "29% 36%" }} />
              </span>
              <div>
                <div style={{ fontWeight: 700 }}>Robson Adriano</div>
                <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>Criador do Caderno de Contas</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section style={{ padding: "0 0 88px" }}>
        <div className="lp-wrap">
          <div className="lp-cta">
            <div style={{ maxWidth: 560 }}>
              <h2 style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.03em", margin: "0 0 10px", lineHeight: 1.15 }}>Coloque suas contas em ordem hoje</h2>
              <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: "rgba(241,250,238,0.75)" }}>Entre com sua conta Google e teste tudo por 7 dias, sem cartão. Leva menos tempo que ler esta frase.</p>
            </div>
            {botaoGoogle("Testar 7 dias grátis")}
          </div>
        </div>
      </section>

      <footer style={{ borderTop: "1px solid var(--line)", padding: "26px 0 32px", fontSize: 13, color: "var(--ink-soft)" }}>
        <div className="lp-wrap" style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <span>© {new Date().getFullYear()} Caderno de Contas</span>
          <VersaoRodape />
          <span>Criado por Robson Adriano</span>
        </div>
      </footer>

    </div>
  );
}
