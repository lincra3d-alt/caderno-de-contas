// Recebe a dica ou dúvida do app (Dúvidas e dicas) e encaminha para o
// Netlify Forms, que é onde o email de destino está configurado hoje.
// Na Cloudflare, sem este encaminhamento o envio cairia no site estático e
// a mensagem sumiria sem aviso, com a tela dizendo que deu certo.
//
// Versão Netlify, alcançada pelo rewrite /api/dicas do netlify.toml. A
// gêmea da Cloudflare fica em functions/api/dicas.js, então o app chama o
// mesmo caminho nas duas hospedagens. Manter as duas iguais.
//
// Antes de aposentar a Netlify de vez, trocar o destino daqui: sem o site
// da Netlify no ar, este encaminhamento para de entregar.

const DESTINO = "https://lincramoney.netlify.app/";
const LIMITE = 64 * 1024;

function json(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export default async (req) => {
  if (req.method !== "POST") return json({ ok: false, motivo: "metodo" }, 405);
  const texto = await req.text().catch(() => "");
  if (!texto || texto.length > LIMITE) return json({ ok: false, motivo: "corpo" }, 400);
  const campos = new URLSearchParams(texto);
  // Campo isca preenchido é robô: responde como se tivesse dado certo e
  // não encaminha nada, igual ao comportamento do Netlify Forms.
  if (campos.get("bot-field")) return json({ ok: true });
  if (!(campos.get("mensagem") || "").trim()) return json({ ok: false, motivo: "mensagem" }, 400);
  campos.set("form-name", "dicas");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(DESTINO, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: campos.toString(),
    });
    if (!r.ok) return json({ ok: false, motivo: "falhou" }, 502);
    return json({ ok: true });
  } catch {
    return json({ ok: false, motivo: "falhou" }, 502);
  } finally {
    clearTimeout(t);
  }
};
