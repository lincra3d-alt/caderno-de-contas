import React, { useEffect, useMemo, useState } from "react";
import { X, Search, ChevronDown, MessageCircleQuestion, Lightbulb, Send, CheckCircle2, PlayCircle } from "lucide-react";
import { normalizar } from "../lib/quickParse";
import TutorialVideo from "./TutorialVideo";
import { TUTORIAIS } from "../lib/tutoriais";

// Perguntas frequentes. "chaves" são pedaços de palavra que puxam a resposta
// quando aparecem no que a pessoa digitou.
const FAQ = [
  {
    p: "Como lançar um gasto rápido?",
    video: "rapido",
    r: "Na tela Novo lançamento, escreva do jeito que você falaria, por exemplo \"almoço 45 no crédito nubank\" ou \"uber 23,50 ontem\". O app separa valor, categoria, data e cartão sozinho. Também dá para tocar no microfone e falar. Confira os detalhes que aparecem embaixo e clique em Lançar.",
    chaves: ["lanc", "rapid", "gasto", "anotar", "adicionar", "registr", "nova despesa", "como coloc", "inserir", "voz", "falar", "microfone"],
  },
  {
    p: "Como lançar uma compra parcelada?",
    video: "parcelada",
    r: "Escreva o número de parcelas na frase, por exemplo \"geladeira 10x 280 no cartão\", ou em Ajustar detalhes escolha Parcelada e informe quantas vezes. O valor é o de cada parcela. Antes de salvar, o app mostra como ficam os próximos meses com essa parcela.",
    chaves: ["parcel", "vezes", "10x", "12x", "prestac", "dividir compra"],
  },
  {
    p: "Como cadastrar uma conta ou entrada fixa que se repete todo mês?",
    video: "fixa",
    r: "Escreva \"fixo\" ou \"todo mês\" na frase, por exemplo \"netflix 55,90 fixo\", ou em Novo lançamento escolha Fixa. Se ela tem fim, escolha Até um mês e informe o último mês, ou use os atalhos de 6, 12 e 24 meses. Sem fim, o app lança os próximos meses e avisa quando for estender. Para salário, escolha Entrada: o dia da data vira o dia de recebimento. Um lançamento que já existe também pode virar fixo: abra ele e use a opção de transformar em despesa fixa.",
    chaves: ["fix", "todo mes", "mensal", "recorr", "repet", "assinatura", "aluguel", "conta de luz"],
  },
  {
    p: "Como separar os gastos por banco (Nubank, Itaú...)?",
    r: "Na aba Contas, use Adicionar banco e comece a escrever o nome: \"nu\" já mostra o Nubank. Dentro do banco você cadastra cartões, empréstimos e cofrinhos. No lançamento rápido, diga o banco na frase: \"mercado 80 no débito itaú\" vai para a conta, \"almoço 45 no crédito nubank\" vai para o cartão e \"guardei 200 no cofrinho nubank\" vai para o cofrinho. A Visão geral continua somando tudo junto.",
    chaves: ["banco", "conta", "nubank", "itau", "cofrinho", "caixinha", "emprest", "open finance", "debito", "pix"],
  },
  {
    p: "Como cadastrar meu cartão de crédito?",
    video: "cartao",
    r: "Em Contas e cartões, abra o banco e adicione o cartão. Informe o nome, o limite, o dia de fechamento e o dia de vencimento. Com isso, cada compra cai na fatura do mês certo: o que for comprado depois do fechamento vai para a fatura seguinte. Toque em Limite disponível para ver a conta completa: limite total, tudo a cobrar e a fatura do mês. Se passar do limite, o cartão mostra Limite estourado e quanto passou.",
    chaves: ["cartao", "credito", "fatura", "limite", "fechamento", "vencimento", "nubank", "cadastrar cart"],
  },
  {
    p: "Como pagar a fatura do cartão?",
    video: "fatura",
    r: "Em Despesas, as compras de cada cartão aparecem juntas como uma fatura. Toque em Pagar fatura e confirme: todas as compras daquela fatura ficam pagas de uma vez. O mesmo botão aparece nos avisos da Visão geral e na tela do cartão.",
    chaves: ["pagar fatura", "quitar", "fatura paga", "paguei a fatura"],
  },
  {
    p: "Como marcar uma conta como paga?",
    video: "pago",
    r: "Clique no lançamento na lista de Despesas e marque como pago. Na lista também existem as abas Pendente e Paga para ver o que ainda falta pagar.",
    chaves: ["pago", "paga", "pendente", "marcar", "a pagar", "quitad", "baixa"],
  },
  {
    p: "O que é o \"Livre para gastar\"?",
    r: "É o que sobra de verdade no mês: suas entradas menos o que você já pagou, menos o que ainda vai vencer (faturas, contas e parcelas) e menos o que você guardou. O app também mostra quanto dá para gastar por dia até o fim do mês.",
    chaves: ["livre", "sobra", "saldo", "quanto posso", "por dia", "comprometido", "disponivel"],
  },
  {
    p: "Como funcionam os cofrinhos e a Reserva?",
    r: "Dentro de cada banco, em Contas e cartões, você cria cofrinhos e usa Guardar e Resgatar. Lançamentos na categoria Reserva (ou Investimento, Poupança) não contam como gasto: eles saem do livre para gastar como dinheiro guardado. Os cofrinhos aparecem no Saldo nas contas, separados e fora do total.",
    chaves: ["guardad", "reserva", "poupan", "invest", "economi", "guardar"],
  },
  {
    p: "Como importar o extrato do banco?",
    video: "importar",
    r: "No menu lateral, clique em Importar extrato. Escolha o arquivo OFX ou CSV que você baixa no app ou site do seu banco (normalmente em Extrato, opção exportar ou salvar). Diga se é da conta ou de um cartão, revise as categorias e importe. Linhas que parecem repetidas ficam desmarcadas.",
    chaves: ["import", "extrato", "ofx", "csv", "banco", "arquivo", "planilha", "trazer"],
  },
  {
    p: "O app pode errar a categoria. Como ensinar?",
    r: "Quando você troca a categoria de um lançamento, o app pergunta se deve lembrar. Se disser que sim, da próxima vez que aparecer a mesma descrição ele já usa a categoria certa, tanto no lançamento rápido quanto na importação.",
    chaves: ["categoria", "errad", "errou", "ensinar", "regra", "lembrar", "classific"],
  },
  {
    p: "Como criar uma categoria nova?",
    r: "Na tela de lançamento, abra Ajustar detalhes e use a opção de nova categoria. Ela fica disponível para todo o caderno.",
    chaves: ["nova categoria", "criar categoria", "adicionar categoria"],
  },
  {
    p: "Como editar ou apagar um lançamento?",
    r: "Clique no lançamento na lista para abrir os detalhes. Lá você edita ou exclui. Se for parcela ou conta fixa, o app pergunta se a mudança vale só para aquele mês ou para os seguintes também.",
    chaves: ["editar", "apagar", "excluir lanc", "corrigir", "alterar", "mudar valor", "remover lanc", "deletar"],
  },
  {
    p: "Como dividir o caderno com outra pessoa?",
    video: "convite",
    r: "No menu lateral, clique em Convidar pessoas e gere um código de convite. Mande o código para a pessoa, que entra em Pessoas e convite e cola o código. O convite vale por 7 dias e você pode cancelar quando quiser.",
    chaves: ["convid", "compartilh", "dividir", "parceir", "esposa", "marido", "familia", "outra pessoa", "juntos", "membro"],
  },
  {
    p: "Meu código de convite não funciona",
    r: "Os convites valem por 7 dias e podem ter sido cancelados. Códigos antigos, que eram bem longos, não funcionam mais. Peça a quem criou o caderno para gerar um convite novo.",
    chaves: ["codigo", "convite", "nao funciona", "expir", "invalido", "nao encontrado"],
  },
  {
    p: "O que são os cadernos compartilhados comigo?",
    r: "São cadernos de outras pessoas em que você entrou. Eles ficam só para consulta: você vê os lançamentos e os cartões, compara com os seus e pode puxar o que quiser para o seu próprio caderno.",
    chaves: ["compartilhados comigo", "consulta", "puxar", "caderno de outr", "simular", "comparar"],
  },
  {
    p: "Posso ter mais de um caderno?",
    r: "Sim. No menu lateral, em Meus cadernos, clique em Novo caderno. Dá para separar, por exemplo, as contas da casa das contas da empresa. Em Configurações você renomeia ou exclui o caderno.",
    chaves: ["mais de um", "novo caderno", "varios caderno", "separar", "empresa", "renomear", "excluir caderno"],
  },
  {
    p: "Como sair de um caderno compartilhado?",
    r: "Abra o caderno e vá em Configurações, opção Sair do caderno. Os lançamentos continuam lá para as outras pessoas. Para voltar, você vai precisar de um convite novo.",
    chaves: ["sair", "deixar caderno", "abandonar"],
  },
  {
    p: "Como baixar meus dados?",
    r: "Em Configurações do caderno, use Exportar lançamentos. O app gera um arquivo CSV que abre no Excel ou no Google Planilhas.",
    chaves: ["exportar", "baixar", "backup", "excel", "salvar dados", "copia"],
  },
  {
    p: "Como mandar o acompanhamento de uma parcela para alguém?",
    r: "Abra uma compra parcelada e use a opção de compartilhar. O app copia um link que a pessoa abre sem login e acompanha quais parcelas já foram pagas. O link expira 180 dias depois da última parcela; compartilhar de novo renova o prazo. Quem tiver o link consegue ver, então mande só para a pessoa certa.",
    chaves: ["link", "acompanhar parcela", "mandar parcela", "devendo", "me deve", "emprest"],
  },
  {
    p: "Meus dados estão seguros?",
    r: "Você entra com a sua conta Google, sem criar senha. Seus lançamentos só podem ser vistos por quem participa do caderno, e só entra quem recebe um convite seu. O app não pede senha do banco e não acessa sua conta bancária.",
    chaves: ["segur", "privac", "dados", "senha", "hacker", "vazar", "quem ve", "banco acess"],
  },
  {
    p: "O app é pago?",
    r: "Não. É grátis para usar.",
    chaves: ["pago", "gratis", "preco", "custa", "assinar", "valor do app", "cobra"],
  },
  {
    p: "Como usar no celular como aplicativo?",
    r: "Abra o site no navegador do celular. No Chrome (Android), toque nos três pontinhos e em Adicionar à tela inicial. No Safari (iPhone), toque em Compartilhar e depois em Adicionar à Tela de Início. Ele passa a abrir como um app.",
    chaves: ["celular", "aplicativo", "instalar", "tela inicial", "iphone", "android", "baixar app"],
  },
  {
    p: "O app avisou que o lançamento parece repetido",
    r: "Quando você lança algo com o mesmo valor e descrição parecida no mesmo dia, o app pergunta antes de salvar para evitar lançamento duplicado. Se for mesmo outro gasto, é só confirmar.",
    chaves: ["repetid", "duplic", "dobrad", "duas vezes"],
  },
  {
    p: "Como ver o saldo de todas as contas juntas?",
    video: "saldo",
    r: "Na Visão geral, toque no card Saldo nas contas. Abre a lista de cada conta com o saldo dela e o total somado. O que você lança numa conta (entradas que já caíram, débito e Pix pagos) já aparece no saldo dela. Para o valor bater com o banco, toque em Informar e coloque o saldo que aparece no app do banco: dali em diante ele anda com os lançamentos. Compras no cartão não mexem no saldo, então depois de pagar uma fatura use Atualizar. Os cofrinhos aparecem embaixo, fora do total.",
    chaves: ["saldo", "quanto tenho", "conta corrente", "todas as contas", "dinheiro na conta", "total das contas"],
  },
  {
    p: "Como controlar o dinheiro em espécie (em papel)?",
    r: "No card Saldo nas contas, toque em Adicionar Dinheiro em espécie. Ele vira uma conta como as outras. Use Informar para colocar quanto tem na carteira. Quando sacar, use Transferir entre contas, do banco para Dinheiro em espécie. Ao lançar um gasto pago em dinheiro, escolha Dinheiro em espécie na forma de pagamento, ou escreva \"no dinheiro\" no lançamento rápido. Sem conta não é dinheiro em papel: quer dizer só que o app não sabe de onde saiu, e esse lançamento não mexe em nenhum saldo.",
    chaves: ["especie", "dinheiro em papel", "dinheiro vivo", "carteira", "saque", "sacar", "sem conta", "cash"],
  },
  {
    p: "Como transferir dinheiro de uma conta para outra?",
    r: "No card Saldo nas contas, toque em Transferir entre contas. Escolha de qual conta sai, para qual entra, o valor e a data. A transferência só move o dinheiro entre as suas contas: não conta como gasto nem como entrada do mês. As últimas transferências aparecem embaixo e dá para apagar uma lançada errado.",
    chaves: ["transfer", "passar dinheiro", "mover dinheiro", "de uma conta para outra", "pix entre contas", "saque"],
  },
  {
    p: "Como saber quanto devo até um dia do mês?",
    video: "devo",
    r: "Em Despesas, ao lado da busca, toque em Quanto devo até. Escolha a data ou use os atalhos Hoje, Dia 10, Dia 15, Dia 20 e Fim do mês. O app soma as contas pendentes que vencem do dia 1 até a data, mostra a lista e separa as atrasadas de meses anteriores. Compras no cartão contam pela data de vencimento da fatura.",
    chaves: ["devo", "ate o dia", "ate hoje", "quanto falta", "vence ate", "data"],
  },
  {
    p: "Como procurar os gastos de um banco ou cartão?",
    video: "busca",
    r: "Na busca de Despesas, escreva o nome do banco ou do cartão, como \"itau\" ou \"nubank\". Não precisa de acento. A busca também acha pela forma de pagamento: crédito, débito, Pix, empréstimo e cofrinho, em todos os meses.",
    chaves: ["procurar", "buscar", "pesquis", "filtrar", "achar", "por banco", "por cartao"],
  },
  {
    p: "Como cadastrar o salário no 5º dia útil?",
    video: "fixa",
    r: "Em Novo lançamento, escolha Entrada, coloque o valor, escolha Fixa e em Dia do recebimento toque em Dia útil e informe 5. O app calcula a data de cada mês sem contar domingos e feriados nacionais. Pela CLT o sábado conta como dia útil; se você só recebe em dia de banco, desmarque o sábado. Os meses que ainda não chegaram ficam a receber. Quando o dia chega, a Visão geral pergunta se caiu: toque em Já caiu e o valor entra no saldo da conta. Se o salário já existe, abra ele e use Mudar no Dia de recebimento.",
    chaves: ["dia util", "5 dia", "quinto dia", "caiu", "ja caiu", "receber", "a receber", "virar o mes", "salario"],
  },
  {
    p: "Como lançar o salário com adiantamento?",
    video: "salario",
    r: "Abra o seu salário, que deve ser uma entrada fixa, e no quadro da entrada fixa toque em Tem adiantamento. Informe o dia do adiantamento, se o valor é fixo em reais ou uma porcentagem do salário, e o mês do primeiro adiantamento. O app cria o adiantamento no dia escolhido e desconta o mesmo valor do salário do mês seguinte, mostrando bruto, desconto e líquido. O primeiro adiantamento pode ser antes do primeiro salário programado.",
    chaves: ["adiant", "vale", "salario", "quinzena", "metade do salario"],
  },
  {
    p: "O adiantamento conta como renda a mais?",
    r: "Não. Ele é parte do salário recebida antes. Entra no mês em que o dinheiro cai e o salário seguinte vem pelo líquido, já sem esse valor. Somando os meses, o total é o salário bruto. O resumo Salário no mês mostra o adiantamento recebido, o salário líquido e o total do salário no ciclo.",
    chaves: ["renda", "duas vezes", "dobrado", "conta dobrada", "liquido", "bruto"],
  },
  {
    p: "Como mudar o adiantamento ou o salário só de um mês?",
    r: "Abra o adiantamento daquele mês e edite o valor: muda só ele, e o desconto no salário seguinte acompanha. Para voltar ao cálculo normal, use Voltar ao valor automático. No salário, edite o valor bruto e escolha Só este mês. Para tirar o adiantamento de um mês, exclua o lançamento dele; dá para trazer de volta na configuração.",
    chaves: ["so um mes", "so este mes", "valor real", "mudar adiant", "editar salario", "mes especifico"],
  },
  {
    p: "Como descontar algo fixo do salário até um mês?",
    video: "desconto",
    r: "Na configuração de adiantamento e descontos do salário, use Adicionar desconto. Informe o nome, o valor por mês, o primeiro salário com desconto e o último. Serve para um bem comprado pela empresa e descontado em parcelas. O desconto aparece no detalhamento de cada salário e para sozinho depois do mês final.",
    chaves: ["desconto", "descontar", "empresa", "folha", "consignado"],
  },
  {
    p: "Como cadastrar um empréstimo e o saldo devedor?",
    video: "emprestimo",
    r: "Em Contas e cartões, abra o banco e use Empréstimo. Informe o valor da parcela, quantas são e quantas já pagou: as que faltam entram como a pagar. O saldo devedor é o principal que falta pagar, sem os juros. Ele é usado quando o cartão do mesmo banco divide o limite com os empréstimos, e pode ser atualizado abrindo o empréstimo.",
    chaves: ["emprest", "saldo devedor", "financiamento", "credito pessoal", "principal"],
  },
  {
    p: "O limite do meu cartão é dividido com empréstimos. Como mostrar o certo?",
    video: "cartao",
    r: "Edite o cartão e ligue Limite compartilhado com empréstimos. Depois informe o saldo devedor de cada empréstimo do mesmo banco. O disponível passa a ser o limite menos as compras a cobrar menos o saldo devedor, e o cartão mostra quanto do uso é do cartão e quanto é dos empréstimos.",
    chaves: ["limite compartilhado", "limite dividido", "disponivel errado", "limite errado", "estourado"],
  },
  {
    p: "Qual a diferença entre A pagar no mês e Total do mês?",
    r: "A pagar no mês é só o que ainda falta pagar, as contas pendentes. Total do mês (inclui pagos) soma tudo que saiu ou vai sair no mês, pagas e pendentes. A lista de Despesas mostra quantas são de cada tipo.",
    chaves: ["a pagar no mes", "total do mes", "diferenca", "comprometido", "inclui pagos"],
  },
];
function buscar(texto) {
  const t = normalizar(texto);
  if (t.length < 3) return [];
  const palavras = t.split(/\s+/).filter((w) => w.length >= 4);
  return FAQ.map((f) => {
    let pontos = 0;
    f.chaves.forEach((c) => {
      if (t.includes(c)) pontos += c.includes(" ") ? 3 : 2;
    });
    const pergunta = normalizar(f.p);
    palavras.forEach((w) => {
      if (pergunta.includes(w.slice(0, 5))) pontos += 1;
    });
    return { f, pontos };
  })
    .filter((x) => x.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, 3)
    .map((x) => x.f);
}

function Resposta({ item, aberta, onToggle }) {
  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 10, background: aberta ? "var(--paper)" : "#fff" }}>
      <button
        type="button"
        onClick={onToggle}
        style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "11px 14px", border: "none", background: "none", cursor: "pointer", textAlign: "left", font: "inherit", color: "inherit", fontSize: 14, fontWeight: 600 }}
      >
        <span style={{ flex: 1 }}>{item.p}</span>
        {item.video && <PlayCircle size={15} style={{ flex: "0 0 auto", color: "var(--teal)" }} aria-label="Tem vídeo" />}
        <ChevronDown size={16} style={{ transform: aberta ? "rotate(180deg)" : "none", transition: "transform 0.15s", flex: "0 0 auto", color: "var(--ink-soft)" }} />
      </button>
      {aberta && (
        <div style={{ padding: "0 14px 13px" }}>
          {item.video && TUTORIAIS[item.video] && (
            <div style={{ marginBottom: 10 }}>
              <TutorialVideo key={item.video} video={TUTORIAIS[item.video]} />
            </div>
          )}
          <div style={{ fontSize: 14, lineHeight: 1.6, color: "var(--ink-soft)" }}>{item.r}</div>
        </div>
      )}
    </div>
  );
}

// Envia para /api/dicas, que existe nas duas hospedagens e encaminha para o
// Netlify Forms. O email de destino fica configurado no painel do Netlify,
// então não aparece no código do site.
async function enviarMensagem(campos) {
  const corpo = new URLSearchParams({ "form-name": "dicas", ...campos }).toString();
  const resp = await fetch("/api/dicas", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: corpo,
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
}

export default function HelpDialog({ user, onClose }) {
  const [aba, setAba] = useState("duvida");
  const [videoSel, setVideoSel] = useState("rapido");
  const [pergunta, setPergunta] = useState("");
  const [aberta, setAberta] = useState(null);
  const [verTodas, setVerTodas] = useState(false);
  const [tipo, setTipo] = useState("Dica");
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [status, setStatus] = useState(null); // ok | erro

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const achadas = useMemo(() => buscar(pergunta), [pergunta]);
  const lista = pergunta.trim().length >= 3 ? achadas : verTodas ? FAQ : FAQ.slice(0, 6);

  function mandarDuvida() {
    setTipo("Dúvida");
    setMensagem(pergunta);
    setStatus(null);
    setAba("dica");
  }

  async function handleEnviar(e) {
    e.preventDefault();
    if (mensagem.trim().length < 3) return;
    setEnviando(true);
    setStatus(null);
    try {
      await enviarMensagem({
        tipo,
        mensagem: mensagem.trim(),
        nome: user?.displayName || "",
        email: user?.email || "",
        pagina: window.location.pathname,
      });
      setStatus("ok");
      setMensagem("");
    } catch (err) {
      console.error(err);
      setStatus("erro");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label="Dúvidas e dicas" style={{ maxWidth: 640 }}>
        <div className="cdc-dialog-head">
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>Dúvidas e dicas</div>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>Tire uma dúvida ou mande uma ideia para melhorar o app</div>
          </div>
          <button className="cdc-icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="cdc-seg" style={{ marginBottom: 18, width: "100%" }}>
          <button type="button" className={aba === "duvida" ? "ativo" : ""} onClick={() => setAba("duvida")} style={{ flex: 1 }}>
            <MessageCircleQuestion size={15} /> Tirar dúvida
          </button>
          <button type="button" className={aba === "videos" ? "ativo" : ""} onClick={() => setAba("videos")} style={{ flex: 1 }}>
            <PlayCircle size={15} /> Vídeos
          </button>
          <button type="button" className={aba === "dica" ? "ativo" : ""} onClick={() => { setAba("dica"); setStatus(null); }} style={{ flex: 1 }}>
            <Lightbulb size={15} /> Mandar dica
          </button>
        </div>

        {aba === "videos" ? (
          <>
            <div style={{ fontSize: 13, color: "var(--ink-soft)", marginBottom: 10 }}>Escolha uma função para ver o passo a passo.</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
              {Object.values(TUTORIAIS).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVideoSel(v.id)}
                  style={{ border: `1px solid ${videoSel === v.id ? "var(--ink)" : "var(--line)"}`, background: videoSel === v.id ? "var(--ink)" : "#fff", color: videoSel === v.id ? "var(--paper)" : "var(--ink)", borderRadius: 999, padding: "5px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}
                >
                  {v.titulo}
                </button>
              ))}
            </div>
            <TutorialVideo key={videoSel} video={TUTORIAIS[videoSel]} altura={290} />
            {(() => {
              const item = FAQ.find((f) => f.video === videoSel);
              return item ? <div style={{ marginTop: 12, fontSize: 14, lineHeight: 1.6, color: "var(--ink-soft)" }}>{item.r}</div> : null;
            })()}
          </>
        ) : aba === "duvida" ? (
          <>
            <div style={{ position: "relative", marginBottom: 14 }}>
              <Search size={16} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--ink-faint)" }} />
              <input
                className="cdc-input"
                autoFocus
                value={pergunta}
                onChange={(e) => {
                  setPergunta(e.target.value);
                  setAberta(null);
                }}
                placeholder="Escreva sua dúvida, ex.: como lançar parcelado"
                style={{ paddingLeft: 36 }}
              />
            </div>

            {pergunta.trim().length >= 3 && achadas.length > 0 && (
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 8 }}>Talvez isso ajude:</div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {lista.map((item, i) => (
                <Resposta
                  key={item.p}
                  item={item}
                  aberta={aberta === item.p || (pergunta.trim().length >= 3 && i === 0 && aberta === null)}
                  onToggle={() => setAberta(aberta === item.p ? "" : item.p)}
                />
              ))}
            </div>

            {pergunta.trim().length < 3 && !verTodas && (
              <button type="button" className="cdc-btn-ghost" onClick={() => setVerTodas(true)} style={{ marginTop: 10 }}>
                Ver todas as perguntas ({FAQ.length})
              </button>
            )}

            {pergunta.trim().length >= 3 && (
              <div style={{ marginTop: 16, padding: "12px 14px", borderRadius: 10, background: "var(--teal-soft)", fontSize: 13, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span style={{ flex: 1, minWidth: 180 }}>
                  {achadas.length ? "Não era isso?" : "Não encontrei uma resposta pronta para isso."} Mande sua dúvida para o criador do app.
                </span>
                <button type="button" className="cdc-btn-primary" onClick={mandarDuvida}>
                  <Send size={14} /> Mandar dúvida
                </button>
              </div>
            )}
          </>
        ) : status === "ok" ? (
          <div style={{ textAlign: "center", padding: "26px 10px" }}>
            <CheckCircle2 size={40} color="var(--income)" />
            <div style={{ fontSize: 16, fontWeight: 700, margin: "12px 0 6px" }}>Mensagem enviada. Obrigado!</div>
            <div style={{ fontSize: 14, color: "var(--ink-soft)", marginBottom: 18 }}>Cada sugestão é lida e ajuda a deixar o Caderno de Contas melhor.</div>
            <button type="button" className="cdc-btn-ghost" onClick={() => setStatus(null)}>
              Mandar outra
            </button>
          </div>
        ) : (
          <form onSubmit={handleEnviar}>
            <label className="cdc-label">Sobre o quê?</label>
            <div className="cdc-seg" style={{ marginBottom: 14 }}>
              {["Dica", "Dúvida", "Problema"].map((t) => (
                <button key={t} type="button" className={tipo === t ? "ativo" : ""} onClick={() => setTipo(t)}>
                  {t}
                </button>
              ))}
            </div>
            <label className="cdc-label">Sua mensagem</label>
            <textarea
              className="cdc-input"
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              rows={5}
              maxLength={2000}
              autoFocus
              placeholder={tipo === "Problema" ? "Conte o que aconteceu e em qual tela" : tipo === "Dúvida" ? "Qual a sua dúvida?" : "Que ideia deixaria o app melhor para você?"}
              style={{ resize: "vertical", minHeight: 110, fontFamily: "inherit" }}
            />
            <div style={{ fontSize: 12, color: "var(--ink-faint)", margin: "8px 0 16px" }}>
              Seu nome e email vão junto, para que a resposta possa chegar até você.
            </div>
            {status === "erro" && (
              <div style={{ fontSize: 13, color: "var(--expense)", marginBottom: 12 }}>Não foi possível enviar agora. Tente de novo em instantes.</div>
            )}
            <button type="submit" className="cdc-btn-primary" disabled={enviando || mensagem.trim().length < 3} style={{ width: "100%", justifyContent: "center" }}>
              <Send size={15} /> {enviando ? "Enviando..." : "Enviar"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
