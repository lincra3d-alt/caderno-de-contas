// Busca a página de consulta da NFC-e na Sefaz, que o navegador não deixa o
// app ler direto (a Sefaz não libera acesso de outros sites). Só aceita
// endereços do governo (.gov.br), para não virar um proxy aberto.
// Devolve o HTML; quem lê os itens e o total é o app.
//
// Versão Cloudflare Pages Functions, servida em /api/nfce. A gêmea da Netlify
// fica em netlify/functions/nfce.mjs e o netlify.toml reescreve /api/nfce
// para ela, então o app chama o mesmo caminho nas duas hospedagens.
// Manter as duas iguais: qualquer mudança aqui vai também na gêmea.

const LIMITE = 2 * 1024 * 1024;

function json(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function buscarNfce(req) {
  const alvo = new URL(req.url).searchParams.get("url") || "";
  let url;
  try {
    url = new URL(alvo);
  } catch {
    return json({ ok: false, motivo: "endereco" }, 400);
  }
  if (!/^https?:$/.test(url.protocol) || !/\.gov\.br$/i.test(url.hostname)) {
    return json({ ok: false, motivo: "endereco" }, 400);
  }

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36",
        accept: "text/html,application/xhtml+xml",
        "accept-language": "pt-BR,pt;q=0.9",
      },
    });
    const final = new URL(r.url);
    if (!/\.gov\.br$/i.test(final.hostname)) return json({ ok: false, motivo: "endereco" }, 400);
    const buf = await r.arrayBuffer();
    if (buf.byteLength > LIMITE) return json({ ok: false, motivo: "grande" }, 502);
    const tipo = r.headers.get("content-type") || "";
    const cabeca = new TextDecoder("latin1").decode(buf.slice(0, 2000));
    const charset = (tipo.match(/charset=([\w-]+)/i) || cabeca.match(/charset=["']?([\w-]+)/i) || [])[1] || "utf-8";
    let html;
    try {
      html = new TextDecoder(charset).decode(buf);
    } catch {
      html = new TextDecoder("utf-8").decode(buf);
    }
    if (/bloqueia acessos|endere[cç]os IP/i.test(html) && !/Vl\.?\s*Total/i.test(html)) {
      return json({ ok: false, motivo: "bloqueado" }, 502);
    }
    return json({ ok: true, html });
  } catch (e) {
    return json({ ok: false, motivo: e?.name === "AbortError" ? "demorou" : "falhou" }, 502);
  } finally {
    clearTimeout(t);
  }
}

export const onRequestGet = ({ request }) => buscarNfce(request);
