import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// No "npm run dev" não existe o Netlify: esta ponte roda a mesma função de
// netlify/functions para a consulta da NFC-e funcionar também localmente.
function funcoesNetlify() {
  return {
    name: "funcoes-netlify",
    configureServer(server) {
      server.middlewares.use("/.netlify/functions/nfce", async (req, res) => {
        try {
          const { default: nfce } = await server.ssrLoadModule("/netlify/functions/nfce.mjs");
          const resposta = await nfce(new Request(`http://localhost${req.originalUrl}`));
          res.statusCode = resposta.status;
          resposta.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await resposta.arrayBuffer()));
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, motivo: "falhou" }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), funcoesNetlify()],
});
