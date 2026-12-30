import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// No "npm run dev" não existe hospedagem: esta ponte roda a mesma função de
// netlify/functions no caminho /api/nfce, igual às duas hospedagens, para a
// consulta da NFC-e funcionar também localmente. A dica de teste local não
// encaminha nada: só responde que deu certo, para não mandar mensagem de
// verdade a cada teste.
function funcoesLocais() {
  return {
    name: "funcoes-locais",
    configureServer(server) {
      server.middlewares.use("/api/nfce", async (req, res) => {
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
      server.middlewares.use("/api/dicas", (req, res) => {
        res.statusCode = 200;
        res.setHeader("content-type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ ok: true, local: true }));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), funcoesLocais()],
});
