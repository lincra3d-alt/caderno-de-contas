// Tema Ocean Depths: azul marinho profundo, verde azulado, verde água e creme.
export const theme = {
  "--paper": "#F4F8F6",
  "--paper-dark": "#E6EFEC",
  "--surface": "#FFFFFF",
  "--ink": "#1A2332",
  "--ink-soft": "#5B6B7A",
  "--ink-faint": "#8A98A5",
  "--line": "#DCE6E3",
  "--line-strong": "#C5D5D2",
  "--expense": "#C0472E",
  "--expense-soft": "rgba(192,71,46,0.10)",
  "--income": "#1F8A63",
  "--income-soft": "rgba(31,138,99,0.10)",
  "--gold": "#2D8B8B",
  "--teal": "#2D8B8B",
  "--teal-soft": "rgba(45,139,139,0.10)",
  "--seafoam": "#A8DADC",
  "--cream": "#F1FAEE",
  "--radius": "14px",
  "--radius-sm": "9px",
  "--shadow": "0 1px 2px rgba(26,35,50,0.04), 0 6px 20px rgba(26,35,50,0.05)",
};

export const cardShadow = "0 1px 2px rgba(26,35,50,0.04), 0 6px 20px rgba(26,35,50,0.05)";

export const globalStyle = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600&display=swap');

  * { box-sizing: border-box; }
  :root { --cdc-reserva-inferior: 72px; }
  body { margin: 0; background: #F4F8F6; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
  button { font-family: inherit; }

  /* Números: mesma fonte do texto, com algarismos alinhados. */
  .mono { font-family: 'Inter', ui-sans-serif, system-ui, sans-serif; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
  .code { font-family: 'JetBrains Mono', ui-monospace, monospace; }

  /* Estrutura da página */
  .cdc-shell { display: flex; min-height: 100vh; }
  .cdc-sidebar {
    width: 264px; flex: 0 0 264px; background: var(--ink); color: var(--cream);
    position: sticky; top: 0; height: 100vh; display: flex; flex-direction: column;
    overflow-y: auto; z-index: 40;
  }
  .cdc-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
  .cdc-topbar {
    position: sticky; top: 0; z-index: 30; background: rgba(244,248,246,0.86);
    backdrop-filter: saturate(1.4) blur(10px); -webkit-backdrop-filter: saturate(1.4) blur(10px);
    border-bottom: 1px solid var(--line);
  }
  .cdc-topbar-inner { max-width: 1120px; margin: 0 auto; padding: 16px 32px; display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
  .cdc-page { max-width: 1120px; width: 100%; margin: 0 auto; padding: 28px 32px calc(var(--cdc-reserva-inferior) + 16px); }
  .cdc-page-narrow > * { max-width: 780px; }

  .cdc-nav-section { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(241,250,238,0.45); padding: 0 12px; margin: 22px 0 8px; }
  .cdc-nav-item {
    display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 12px; border: none; border-radius: 9px;
    background: transparent; color: rgba(241,250,238,0.72); font-size: 14px; font-weight: 500; cursor: pointer; text-align: left;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .cdc-nav-item:hover { background: rgba(241,250,238,0.07); color: var(--cream); }
  .cdc-nav-item.ativo { background: rgba(168,218,220,0.14); color: var(--cream); font-weight: 600; box-shadow: inset 3px 0 0 var(--seafoam); }
  .cdc-nav-item .cdc-nav-count { margin-left: auto; font-size: 11px; font-weight: 600; color: rgba(241,250,238,0.5); font-variant-numeric: tabular-nums; }
  .cdc-nav-item .cdc-nav-badge { margin-left: auto; font-size: 11px; font-weight: 700; background: var(--expense); color: #fff; border-radius: 999px; padding: 1px 7px; font-variant-numeric: tabular-nums; }

  /* Cartões e blocos */
  .cdc-card { border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); box-shadow: var(--shadow); }
  .cdc-stat-card { flex: 1 1 200px; border: 1px solid var(--line); border-left-width: 3px; border-radius: var(--radius); padding: 16px 18px; background: var(--surface); box-shadow: var(--shadow); }
  .cdc-section-title { font-size: 15px; font-weight: 700; color: var(--ink); letter-spacing: -0.01em; margin: 0; }
  .cdc-section-sub { font-size: 13px; color: var(--ink-soft); margin-top: 2px; }
  .cdc-accent { padding-left: 12px; border-left: 3px solid var(--teal); }

  .cdc-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
  .cdc-kpi { padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .cdc-kpi-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; font-weight: 500; color: var(--ink-soft); }
  .cdc-kpi-icon { width: 34px; height: 34px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; }
  .cdc-kpi-value { font-size: 24px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cdc-kpi-foot { font-size: 12px; color: var(--ink-faint); }

  .cdc-grid-2 { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 20px; align-items: start; }
  .cdc-grid-2 > * { margin-bottom: 0 !important; }
  .cdc-stack > * + * { margin-top: 20px; }

  /* Controles */
  .cdc-seg { display: inline-flex; background: var(--paper-dark); border-radius: 10px; padding: 3px; gap: 2px; border: none !important; box-shadow: none !important; }
  .cdc-seg > button { border: none !important; border-radius: 8px; padding: 7px 14px !important; font-size: 13px !important; font-weight: 600; cursor: pointer; background: transparent !important; color: var(--ink-soft) !important; transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
  .cdc-seg > button.ativo { background: var(--surface) !important; color: var(--ink) !important; box-shadow: 0 1px 3px rgba(26,35,50,0.12); }
  .cdc-seg > button.ativo.saida { color: var(--expense) !important; }
  .cdc-seg > button.ativo.entrada { color: var(--income) !important; }

  .cdc-label { display: block; font-size: 12px; font-weight: 600; color: var(--ink-soft); margin-bottom: 6px; }
  .cdc-input, .cdc-field {
    width: 100%; padding: 10px 12px; border: 1px solid var(--line-strong); border-radius: var(--radius-sm);
    background: var(--surface); color: var(--ink); font-size: 14px; font-family: inherit; transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  input, select, textarea { border-radius: var(--radius-sm); font-family: inherit; }
  input:focus, select:focus, textarea:focus { outline: none; border-color: var(--teal) !important; box-shadow: 0 0 0 3px rgba(45,139,139,0.18); }

  .cdc-btn { border-radius: var(--radius-sm); transition: transform 0.12s ease, box-shadow 0.15s ease, background 0.15s ease; }
  .cdc-btn:active { transform: scale(0.98); }
  .cdc-btn-primary {
    display: inline-flex; align-items: center; gap: 7px; border: none; border-radius: var(--radius-sm); background: var(--ink); color: var(--cream);
    padding: 10px 16px; font-size: 14px; font-weight: 600; cursor: pointer; box-shadow: 0 1px 2px rgba(26,35,50,0.2);
    transition: background 0.15s ease, transform 0.12s ease;
  }
  .cdc-btn-primary:hover { background: #24324a; }
  .cdc-btn-primary:active { transform: scale(0.98); }
  .cdc-btn-ghost {
    display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--line-strong); border-radius: var(--radius-sm);
    background: var(--surface); color: var(--ink); padding: 8px 12px; font-size: 13px; font-weight: 600; cursor: pointer;
  }
  .cdc-btn-ghost:hover { background: var(--paper); }
  .cdc-icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; border: 1px solid var(--line-strong); border-radius: 9px; background: var(--surface); color: var(--ink); cursor: pointer; }
  .cdc-icon-btn:disabled { opacity: 0.35; cursor: default; }

  /* Linhas, listas e detalhes que já existiam */
  .cdc-row { transition: background 0.12s ease; cursor: pointer; border-radius: 10px; }
  .cdc-row:hover { background: var(--paper); }
  .cdc-toggle { transition: background 0.15s ease, color 0.15s ease; }
  .cdc-del { opacity: 0.35; transition: opacity 0.15s ease; }
  .cdc-row:hover .cdc-del { opacity: 1; }
  .cdc-tab { transition: background 0.15s ease, color 0.15s ease; }
  .cdc-status-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; margin-right: 5px; }
  .cdc-badge { display: inline-flex; align-items: center; gap: 3px; font-size: 10px; font-weight: 600; padding: 2px 7px; border: 1px solid var(--line); border-radius: 999px; color: var(--ink-soft); white-space: nowrap; }
  .cdc-list-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }
  .cdc-list-row:last-child { border-bottom: none; }
  form { border-radius: var(--radius); }
  ::selection { background: var(--seafoam); color: var(--ink); }

  /* Janelas sobre a página */
  .cdc-overlay { position: fixed; inset: 0; background: rgba(26,35,50,0.45); z-index: 60; display: flex; align-items: flex-start; justify-content: center; padding: 64px 16px var(--cdc-reserva-inferior); overflow-y: auto; animation: cdcFade 0.15s ease; }
  .cdc-pin-banner { position: fixed; right: 16px; bottom: var(--cdc-reserva-inferior); z-index: 60; max-width: 360px; width: calc(100vw - 32px); }
  .cdc-sticky-actions { position: sticky; bottom: var(--cdc-reserva-inferior); }
  .cdc-dialog { width: 100%; max-width: 620px; background: var(--surface); border-radius: 16px; box-shadow: 0 24px 60px rgba(26,35,50,0.3); animation: cdcRise 0.18s ease; }
  .cdc-dialog-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 22px; border-bottom: 1px solid var(--line); }
  .cdc-dialog-body { padding: 20px 22px 22px; }
  @keyframes cdcFade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes cdcRise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  @keyframes cdcSpin { to { transform: rotate(360deg); } }
  .cdc-spin { animation: cdcSpin 0.9s linear infinite; }

  /* Celular */
  .cdc-mobilebar, .cdc-bottomnav, .cdc-scrim { display: none; }
  @media (max-width: 1100px) {
    .cdc-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 960px) {
    .cdc-grid-2 { grid-template-columns: minmax(0, 1fr); }
    .cdc-sidebar { position: fixed; left: 0; top: 0; transform: translateX(-100%); transition: transform 0.22s ease; box-shadow: 0 0 40px rgba(0,0,0,0.3); }
    .cdc-sidebar.aberta { transform: none; }
    .cdc-scrim.aberta { display: block; position: fixed; inset: 0; background: rgba(26,35,50,0.45); z-index: 35; }
    .cdc-mobilebar { display: flex; align-items: center; gap: 12px; padding: 12px 16px; background: var(--ink); color: var(--cream); position: sticky; top: 0; z-index: 31; }
    .cdc-topbar { top: 58px; }
    .cdc-topbar-inner { padding: 14px 16px; }
    :root { --cdc-reserva-inferior: 144px; }
    .cdc-page { padding: 20px 16px calc(var(--cdc-reserva-inferior) + 24px); }
    .cdc-bottomnav {
      display: flex; position: fixed; bottom: calc(64px + env(safe-area-inset-bottom)); left: 8px; right: 8px; z-index: 32; background: var(--surface);
      border: 1px solid var(--line); border-radius: 16px; box-shadow: 0 10px 30px rgba(26,35,50,0.16); padding: 6px 4px;
    }
    .cdc-bottomnav button { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; border: none; background: none; padding: 6px 2px; font-size: 11px; font-weight: 600; color: var(--ink-faint); cursor: pointer; position: relative; }
    .cdc-bottomnav button.ativo { color: var(--ink); }
    .cdc-bottomnav .cdc-dot { position: absolute; top: 2px; right: calc(50% - 16px); min-width: 16px; height: 16px; border-radius: 999px; background: var(--expense); color: #fff; font-size: 10px; display: flex; align-items: center; justify-content: center; padding: 0 4px; }
  }
  @media (max-width: 560px) {
    .cdc-kpis { grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .cdc-kpi-value { font-size: 22px; }
    .cdc-hide-sm { display: none !important; }
    .cdc-del { opacity: 0.6; }
  }
`;

export const MONTH_NAMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function formatBRL(value) {
  return (value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatDateShort(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y.slice(2)}`;
}

export function formatDateFull(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function addMonths(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  // Dia 31 num mês de 30 dias fica no último dia do mês, sem pular para o seguinte.
  const ultimo = new Date(y, m + n, 0).getDate();
  const date = new Date(y, m - 1 + n, Math.min(d, ultimo));
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function monthKey(iso) {
  return iso.slice(0, 7);
}

export function monthLabel(key) {
  const [y, m] = key.split("-");
  return `${MONTH_NAMES[parseInt(m, 10) - 1]}/${y.slice(2)}`;
}

const MONTH_FULL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function monthLabelLong(key) {
  const [y, m] = key.split("-");
  return `${MONTH_FULL[parseInt(m, 10) - 1]} de ${y}`;
}
