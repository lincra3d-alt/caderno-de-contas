// Desenha o resumo "Quanto devo até" como uma imagem PNG, nas cores do app,
// para mandar no WhatsApp. Tudo é feito no aparelho, sem enviar nada a
// nenhum servidor.

const C = {
  ink: "#1A2332",
  inkSoft: "#5B6B7A",
  inkFaint: "#8A98A5",
  paper: "#F4F8F6",
  line: "#DCE6E3",
  expense: "#C0472E",
  income: "#1F8A63",
  teal: "#2D8B8B",
  seafoam: "#A8DADC",
  cream: "#F1FAEE",
};

const FONTE = "Inter, 'Segoe UI', system-ui, sans-serif";
const W = 1080;
const PAD = 64;

function retangulo(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Corta o texto com reticências para caber na largura.
function caber(ctx, texto, largura) {
  if (ctx.measureText(texto).width <= largura) return texto;
  let t = texto;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > largura) t = t.slice(0, -1);
  return `${t}…`;
}

// secoes: [{ titulo, total, cor, itens: [{ nome, sub, valor }] }]
export async function gerarImagemDevo({ titulo, total, resumo, secoes, rodape, formatar }) {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // segue com a fonte do sistema
    }
  }
  const LINHA = 92;
  const CAB_SECAO = 78;
  const altCab = 420;
  const altItens = secoes.reduce((s, sec) => s + CAB_SECAO + sec.itens.length * LINHA + 24, 0);
  const H = altCab + Math.max(altItens, 120) + 150;

  const escala = 1;
  const canvas = document.createElement("canvas");
  canvas.width = W * escala;
  canvas.height = H * escala;
  const ctx = canvas.getContext("2d");
  ctx.scale(escala, escala);

  // Fundo
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);

  // Faixa escura de cima, com brilho verde água no canto
  const grad = ctx.createRadialGradient(W * 0.9, -40, 10, W * 0.9, -40, 640);
  grad.addColorStop(0, "rgba(45,139,139,0.55)");
  grad.addColorStop(1, "rgba(45,139,139,0)");
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, W, 300);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 300);

  // Marca
  retangulo(ctx, PAD, 56, 52, 52, 14);
  ctx.fillStyle = C.teal;
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 4;
  retangulo(ctx, PAD + 13, 70, 26, 22, 5);
  ctx.stroke();
  ctx.fillStyle = C.cream;
  ctx.font = `700 30px ${FONTE}`;
  ctx.textBaseline = "middle";
  ctx.fillText("Caderno de Contas", PAD + 72, 82);

  ctx.fillStyle = "rgba(241,250,238,0.72)";
  ctx.font = `500 32px ${FONTE}`;
  ctx.fillText(titulo, PAD, 170);

  // Cartão do total
  const yCard = 210;
  ctx.save();
  ctx.shadowColor = "rgba(26,35,50,0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 12;
  retangulo(ctx, PAD, yCard, W - PAD * 2, 180, 28);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = total > 0 ? C.expense : C.income;
  ctx.font = `800 84px ${FONTE}`;
  ctx.textAlign = "center";
  ctx.fillText(formatar(total), W / 2, yCard + 82);
  ctx.fillStyle = C.inkSoft;
  ctx.font = `500 28px ${FONTE}`;
  ctx.fillText(caber(ctx, resumo, W - PAD * 2 - 60), W / 2, yCard + 145);
  ctx.textAlign = "left";

  // Seções
  let y = altCab + 20;
  if (!secoes.length) {
    ctx.fillStyle = C.income;
    ctx.font = `600 32px ${FONTE}`;
    ctx.textAlign = "center";
    ctx.fillText("Nada pendente até essa data.", W / 2, y + 40);
    ctx.textAlign = "left";
    y += 120;
  }
  secoes.forEach((sec) => {
    ctx.fillStyle = sec.cor || C.ink;
    ctx.font = `700 30px ${FONTE}`;
    ctx.fillText(sec.titulo, PAD, y + 30);
    ctx.textAlign = "right";
    ctx.fillText(formatar(sec.total), W - PAD, y + 30);
    ctx.textAlign = "left";
    ctx.fillStyle = sec.cor || C.ink;
    ctx.fillRect(PAD, y + 58, W - PAD * 2, 3);
    y += CAB_SECAO;

    sec.itens.forEach((it, i) => {
      if (i % 2 === 0) {
        retangulo(ctx, PAD - 16, y + 4, W - PAD * 2 + 32, LINHA - 8, 16);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.fill();
      }
      ctx.fillStyle = C.ink;
      ctx.font = `600 30px ${FONTE}`;
      ctx.textAlign = "right";
      const valor = formatar(it.valor);
      const largValor = ctx.measureText(valor).width;
      ctx.fillText(valor, W - PAD, y + LINHA / 2);
      ctx.textAlign = "left";
      ctx.font = `600 30px ${FONTE}`;
      ctx.fillText(caber(ctx, it.nome, W - PAD * 2 - largValor - 40), PAD, y + 34);
      ctx.fillStyle = C.inkSoft;
      ctx.font = `500 23px ${FONTE}`;
      ctx.fillText(caber(ctx, it.sub, W - PAD * 2 - largValor - 40), PAD, y + 66);
      y += LINHA;
    });
    y += 24;
  });

  // Rodapé
  ctx.fillStyle = C.line;
  ctx.fillRect(PAD, H - 110, W - PAD * 2, 2);
  ctx.fillStyle = C.inkFaint;
  ctx.font = `500 24px ${FONTE}`;
  ctx.fillText(rodape, PAD, H - 60);
  ctx.textAlign = "right";
  ctx.fillStyle = C.teal;
  ctx.font = `700 24px ${FONTE}`;
  ctx.fillText("Caderno de Contas", W - PAD, H - 60);
  ctx.textAlign = "left";

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
