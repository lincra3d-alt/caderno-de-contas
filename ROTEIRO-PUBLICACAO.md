# Roteiro de publicação do pacote de venda

Checklist ordenado para publicar o pacote de venda do Caderno de Contas
(teste de 7 dias, mensal R$ 9,90 e trimestral R$ 24,75 liberados
desde o início, semestral R$ 49,50 e anual R$ 99,90 liberados após
o primeiro mês pago, Pix
manual, painel do administrador, código de liberação, PIN e modo só
leitura no vencimento).

Estado conhecido em 29/12/2026:

- O pacote está na branch de prévia `previa-pacote-venda`, testado
  localmente contra o banco real. Nada dele está no site no ar.
- As **regras de transição v1** foram publicadas no Firestore em
  26/12/2026 (acrescentam assinantes, códigos e PIN sem exigir
  assinatura para abrir os cadernos). O painel abriu e o PIN do
  administrador foi gravado com elas. A **v1 não conhece** o campo
  `pagouDeVerdade` nem o plano `codigo`: com ela valendo, liberar
  pelo painel e resgatar código na prévia são recusados pelo banco.
- As **regras de transição v2** (mesma transição, mais
  `pagouDeVerdade`, plano `codigo` e resgate somando a partir do fim
  do teste vigente) foram **publicadas em 27/12/2026 substituindo a
  v1**. Depois da publicação, o Junior conferiu o site atual
  funcionando, com o caderno abrindo normalmente. A v2 continua sem
  exigir assinatura para abrir os cadernos, então ela não muda o
  acesso de quem usa o site atual. A cópia da v1 fica guardada como
  caminho de volta. Com a v2 valendo, liberar pelo painel e resgatar
  código na prévia já podem ser testados.
- A **liberação de cortesia** do painel (liberar sem pagamento, fora
  da receita, para a conta pessoal do Junior e para presentear) é só
  personalizada, em minutos, horas, dias ou meses, sem atalhos. O
  **trecho pago** (`trechoPagoAte`) é separado do presente: cortesia
  e código somam no fim do acesso total sem apagar o trecho pago,
  então quem tem plano pago em dia continua pagante e na receita até
  o trecho pago acabar, e o presente fica depois dele. Quando só
  resta presente, a pessoa sai da receita. Não é mais preciso evitar
  cortesia ou código em cliente pagante em dia. Mensal e trimestral
  são liberados desde o início, inclusive para quem nunca pagou.
  "Já pagou alguma vez" (`pagouDeVerdade`) governa só o desbloqueio
  do semestral e do anual, pagáveis depois do primeiro mês pago,
  como recompensa de quem continua. A trava é só da vitrine para o
  cliente: o administrador libera qualquer plano pelo painel, para
  qualquer pessoa, com modal e histórico.
- O **histórico de assinatura** por pessoa (cadastro, pagamento,
  cortesia, código gerado e resgatado, bloqueio, desbloqueio e
  exclusão da assinatura) fica na coleção `historicoAssinatura`, fora
  do documento do assinante, e aparece no botão Histórico do painel.
  Só o administrador lê, ninguém edita nem apaga pelo app. Eventos
  anteriores à ativação desta função não existem.
- Toda ação do painel que grava algo abre **modal de confirmação**
  com a informação da ação antes de gravar, e excluir qualquer coisa
  no caderno também pede confirmação em modal.
- Com o app aberto, o acesso **fecha na hora do vencimento** (teste,
  plano, cortesia curta ou código), sem esperar a tela atualizar, e a
  pessoa entra em **modo só leitura**: vê tudo, lançamentos, dívidas,
  gráficos e contas, mas não lança, edita, exclui nem grava nada até
  pagar um plano ou resgatar código. Quem renova ou é liberado volta
  a gravar na hora, sem sair e entrar. Conta bloqueada continua fora,
  sem ver dados. A trava no banco fica nas regras completas, que
  exigem assinatura vigente para gravar e mantêm a leitura de quem
  venceu sem estar bloqueado.
- As **regras de transição v3** foram **publicadas em 29/12/2026** e
  o site atual foi conferido funcionando depois da publicação. Elas
  conhecem cortesia, trecho pago, histórico e edição do teste por
  conta, continuando sem exigir assinatura para abrir os cadernos.
- As **regras de transição v4** foram **publicadas em 29/12/2026** e
  o site atual foi conferido funcionando depois da publicação. Os
  testes reais na prévia foram aprovados no mesmo dia: encerrar o
  teste pelo painel, tela de vencido da época, cortesia de 1 dia,
  código somando no fim do acesso, exclusão de assinatura e
  recadastro com teste novo e dados intactos.
- As **regras de transição v5** foram **publicadas em 29/12/2026** e
  o site atual foi conferido funcionando depois da publicação. O
  arquivo completo é o `firestore-transicao-v5.rules.txt` (366
  linhas), gerado a partir da v4 publicada. A v5 só amplia os nomes
  de plano aceitos para incluir trimestral e semestral na assinatura,
  no histórico e na preservação do plano no resgate de código. Ela
  continua sem exigir assinatura para abrir os cadernos, então a
  trava de gravação de quem venceu ainda é só na tela: a trava no
  banco fica nas regras completas, junto com o site novo. Liberar
  trimestral ou semestral pelo painel na prévia já pode ser testado.
- As **regras completas** (`firestore.rules` da branch) ainda **não**
  foram publicadas. São elas que exigem assinatura vigente para
  gravar nos cadernos, mantêm a leitura de quem venceu sem estar
  bloqueado (modo só leitura de verdade no banco) e fazem o link
  público de parcelas expirar de verdade no banco. Elas substituem as regras de transição que estiverem
  valendo **junto com o site novo**, na ordem da seção
  "Publicação" abaixo, nunca antes do site.
- A publicação do site estava pausada por créditos do Netlify zerados
  (última publicação no ar em 23/12/2026). Conferir se liberou antes
  de começar; sem site novo no ar, não publicar as regras completas.

## Antes de publicar

- [ ] Ativar a **verificação em duas etapas** na conta administradora
      (moneyday3d@gmail.com). É a conta que libera e bloqueia todo
      mundo; o PIN do app é só uma segunda trava de tela.
- [ ] Guardar cópia das regras que estão hoje no Firebase
      (Firestore > Regras > selecionar tudo e salvar em arquivo).
      É o caminho de volta se algo der errado.
- [ ] Conferir se o Netlify voltou a publicar (créditos) e se a
      compilação no GitHub Actions está verde.
- [ ] Revisar a prévia local uma última vez: página inicial e preços,
      caderno logado, nota fiscal, modo só leitura do vencido, painel de
      assinantes, código de liberação e PIN. Lembrar que a prévia usa
      o banco real: o que lançar, editar ou apagar vale de verdade.
- [ ] Aprovação final do Junior para juntar a branch de prévia na
      `main`. Qualquer push na `main` dispara a publicação automática.

## Publicação (site e regras quase juntos)

A ordem importa. Se as regras completas entrarem antes do site novo,
quem usa o site atual perde acesso até o site novo entrar. Publicando
o site primeiro, ele já funciona com as regras de transição, e as
regras completas entram logo em seguida fechando o acesso no banco.

- [ ] Juntar `previa-pacote-venda` na `main` (um push só).
- [ ] Acompanhar a compilação no GitHub Actions e confirmar que a
      publicação entrou no Netlify (conferir o site no ar, não só o
      status do deploy).
- [ ] Abrir o site publicado e confirmar que a página inicial nova
      carrega (teste de 7 dias, preços, sem "grátis" fora do teste).
- [ ] **Logo em seguida**, colar o `firestore.rules` completo da
      branch em Firebase > Firestore > Regras e publicar.
      Não deixar para o dia seguinte: sem as regras completas, a trava
      de gravação de quem venceu é só na tela, não no banco.
- [ ] Se algo quebrar: voltar as regras para a cópia guardada e
      investigar antes de tentar de novo. Não republicar no escuro.

## Logo depois de publicar

- [ ] Entrar com a conta administradora (moneyday3d@gmail.com),
      cadastrar/confirmar o **PIN de administrador** e abrir o painel
      em `/admin`. Conferir que a linha da administradora aparece como
      "Administrador", fora dos totais e da receita.
- [ ] **Liberar a conta pessoal do Junior com cortesia
      personalizada de 12 meses pelo painel** (mês vale 30 dias, a
      mesma conta do plano mensal; 365 dias também serve). Ela nasceu
      em teste em 26/12/2026 e, sem liberação, cai em modo só leitura
      no próprio caderno quando o teste acabar. Tem que ser
      cortesia, não os botões de plano de pagamento: cortesia não
      gera receita que não existe e não conta como pagante. A
      cortesia do painel é só personalizada, em minutos, horas, dias
      ou meses, sem atalhos, e serve para presentear quem o Junior
      quiser, inclusive quem tem plano pago em dia: o presente soma
      depois do trecho pago e não tira a pessoa da receita.
- [ ] Limpar os cadastros de teste do banco real (conta de teste
      gameview e qualquer código de liberação gerado só para teste),
      para o painel não contar teste como cliente. Não apagar
      lançamento nenhum sem conferir antes o que é.
- [ ] Conferir o site atual com a conta pessoal: caderno carrega,
      salva um lançamento e o aviso de plano aparece certo.
- [ ] Desligar o selo **Powered by Netlify** no projeto publicado:
      na Netlify, abrir o projeto do Caderno de Contas e entrar em
      **Project configuration > General > Powered by Netlify badge**.
      Desmarcar **Show the badge on this project**, salvar e abrir o
      site em janela anônima para conferir. A mudança vale na próxima
      requisição, sem nova publicação. Se a opção estiver bloqueada,
      a documentação da Netlify informa que equipes Free criadas a
      partir de 30/10/2026 precisam de plano Personal ou Pro para
      desligar o selo; equipes Free anteriores podem desligar. Não
      esconder o selo por CSS ou JavaScript. Enquanto ele estiver
      ligado, o app reserva espaço inferior para navegação, convite
      de PIN, ações fixas e modais não ficarem cobertos.
- [ ] Depois de desligar o selo e publicar a reserva de espaço,
      conferir no celular e no desktop: página inicial, caderno,
      navegação inferior, convite de PIN com **Cadastrar PIN** e
      **Agora não**, modal de planos, detalhe do lançamento, painel
      do administrador e fim das páginas com formulários. Nenhum
      botão, campo ou aviso pode ficar coberto no canto inferior
      direito.

## Teste de cliente novo (antes de divulgar)

Fazer com uma conta que nunca entrou, como um estranho faria:

- [ ] Cadastro novo: entra com Google, nasce o teste de 7 dias e o
      aviso "Você está no teste grátis, faltam X dias" aparece.
- [ ] Exclusão e recadastro: com uma conta de teste, excluir a
      assinatura pelo painel e entrar de novo com a mesma conta. Tem
      que nascer um cadastro novo com teste de 7 dias, sem erro de
      assinatura, e o histórico tem que mostrar o cadastro antigo, a
      exclusão e o novo cadastro.
- [ ] PIN opcional: convite aparece; clicar "Agora não" e depois
      cadastrar pelas Configurações > Minha conta funciona.
- [ ] Deixar o teste dessa conta vencido e confirmar que ela entra
      no caderno em modo só leitura: banner claro, dados visíveis,
      planos com chave Pix e beneficiário, campo de código, suporte e
      o prazo de liberação após o comprovante. Confirmar que não
      consegue lançar, editar, excluir, mexer em contas, cartões,
      dívidas, cofrinho, convidar, importar extrato nem mudar o PIN,
      e que exportar CSV continua funcionando.
      Pelo painel, na conta de teste: botão **Editar teste** e
      **Encerrar teste agora** (ou deixar poucos minutos de teste),
      confirmando no modal que mostra o novo fim exato. Vale só para
      aquela conta, o padrão de 7 dias dos cadastros novos não muda.
      Se a conta estiver bloqueada, desbloquear antes ou depois:
      código não desbloqueia conta bloqueada e conta bloqueada não vê
      dados. Recarregar o app logado com a conta de teste vencida:
      ela tem que entrar em modo só leitura, vendo os dados.
- [ ] Pix manual: pagar de verdade o mensal (ou simular o fluxo
      inteiro), enviar o comprovante para o suporte informando o
      e-mail da conta e liberar o plano mensal pelo painel. O modo só
      leitura tem que sair sozinho, sem sair e entrar, e o aviso de
      renovação só pode aparecer na última semana. Antes de pagar,
      conferir com uma conta que nunca pagou que mensal e trimestral
      estão abertos com o Pix travado de R$ 9,90 e R$ 24,75 e que
      semestral e anual aparecem com cadeado, sem abrir pagamento.
      Depois do primeiro mês pago, conferir que semestral e anual
      desbloqueiam com o valor travado de cada plano, e liberar um
      trimestral e um semestral pelo painel conferindo dias, valor de
      referência, histórico e receita.
- [ ] Código de liberação: gerar um código no painel, deixar a conta
      de teste vencida de novo e resgatar o código pelo banner do modo
      só leitura.
      Conferir que o mesmo código não resgata duas vezes. Para vencer
      de novo depois da liberação do item anterior, o painel também
      não tem botão: ajustar o campo **`pagoAte`** do documento da
      conta de teste para uma data passada no console do Firebase
      (Firestore Database > Dados > `assinantes`, conferindo o campo
      `email` antes de mexer, só na conta de teste), ou esperar o
      período liberado acabar.
- [ ] Repetir na prévia depois da correção dos cinco defeitos
      menores de 29/12/2026, com a conta de teste vencida em modo só
      leitura: no detalhe de um lançamento a pagar, o botão Pago
      fica indisponível com o aviso do modo só leitura, sem abrir a
      escolha de conta nem fingir que gravou; o Pagar da fatura na
      tela inicial e o Pagar fatura da lista de faturas também ficam
      indisponíveis; os botões de compartilhar link (compra dividida
      e parcelas) ficam indisponíveis. Digitar um lançamento rápido
      e deixar o acesso vencer com o app aberto: o texto digitado
      continua na tela, sem recarregar o caderno. Resgatar um código
      pelo banner e conferir que a mensagem de sucesso continua
      visível depois da liberação. Conta vencida sem caderno próprio
      vê a tela com planos, código e suporte, sem tela em branco.
- [ ] Repetir na prévia depois da correção de 29/12/2026 dos quatro
      pontos e da varredura de pontas, sem tocar em lançamento real
      sem conferir antes:
      1. Abrir o app logado em cada estado que der para preparar com
         a conta de teste e com a conta pessoal: teste, vencido,
         liberado por cortesia, liberado por código e pagante. Em
         nenhum deles a tela "Seu período de acesso terminou" pode
         piscar na abertura. Com a internet desligada ou instável,
         pagante, pessoa em teste e vencido sem caderno aberto têm
         que ver "Não foi possível carregar seus cadernos", com botão
         Recarregar, sem planos e sem pedido de pagamento. Religar a
         internet, tocar em Recarregar e confirmar que o caderno
         abre e o erro some.
      2. Com a conta de teste perto do fim do acesso, abrir Planos,
         resgatar código de 6 dias e conferir a mensagem de sucesso.
         Repetir com código de 30 dias: o banner some porque o acesso
         sai da janela de aviso, mas o modal continua aberto, o campo
         não volta vazio por remontagem e a mensagem de sucesso
         continua visível. Repetir a liberação que tira o banner por
         cortesia ou pagamento do painel com o modal aberto.
      3. Deixar poucos minutos de teste na conta de teste, abrir um
         formulário de cada tipo e digitar texto antes de vencer:
         detalhe do lançamento, novo cartão, editar cartão, saldo da
         conta, transferência, empréstimo, saldo devedor, cofrinho,
         mover cofrinho, convite, salário, lançamento rápido e
         formulário completo. Depois do vencimento, tocar em Salvar
         ou enviar: a página não recarrega, o texto continua e aparece
         o aviso de que nada foi salvo por causa do modo só leitura.
         Conferir que código, PIN de desbloqueio e dica ao suporte
         continuam funcionando e não são barrados por esse aviso.
      4. Com uma conta de teste vencida que só tenha caderno
         compartilhado, confirmar que ela abre o compartilhado só
         para consulta, vê nome, membros e configurações sem ação de
         dono, e que puxar ou mover fica indisponível com explicação.
         Liberar essa conta com o app aberto, por código, cortesia ou
         pagamento: ela volta sozinha para o caderno próprio criado
         nesse momento. Lançar um valor de teste e conferir que ele
         entrou no caderno próprio, nunca no compartilhado. Se a
         criação do próprio falhar, a tela tem que manter o
         compartilhado só para consulta, com aviso e Recarregar.
      5. Varredura de estados: estranho na landing confere preços e
         prazos; cadastro novo nasce em teste; teste perto do fim e
         pagante perto de renovar veem aviso verdadeiro; vencido lê
         tudo e exporta CSV sem gravar; bloqueado não vê dados e
         código não desbloqueia; ex-pagante vencido mantém semestral
         e anual desbloqueados; cortesia e código somam depois do
         trecho pago sem tirar pagante da receita antes da hora;
         administrador fica fora dos totais e da receita; conta
         pessoal do Junior é liberada só por cortesia personalizada,
         nunca como pagamento. No painel, prévia de cortesia com
         trecho pago vigente diz que a receita continua até o fim do
         trecho, e modal de pagamento ou cortesia para conta
         bloqueada avisa que também desbloqueia. Toda exclusão pede
         confirmação e toda ação do administrador abre modal antes
         de gravar, com histórico registrado depois.
- [ ] Repetir na prévia depois da correção do aviso de erro ao
      salvar, somente com conta de teste e em ambiente seguro:
      provocar uma recusa de gravação sem tocar em dados reais, ou
      usar o caminho equivalente disponível no ambiente de teste.
      Logo depois da recusa, deixar a lista atualizar e conferir que
      o aviso de que a gravação não foi concluída continua visível,
      orientando conferir o caderno antes de lançar de novo. Fechar
      o aviso manualmente em uma tentativa e, em outra, salvar com
      sucesso para confirmar que só essas duas ações apagam o erro.
      Conferir também um formulário aberto em modo só leitura:
      liberar o acesso sem fechar o formulário e confirmar que o
      aviso de só leitura some na hora, sem apagar o texto digitado.
- [ ] Repetir na prévia depois da correção do menu dos cadernos e do
      detalhe do lançamento: entrar com a conta de teste e confirmar
      que o caderno abre sem tela em branco e que o menu dos cadernos
      desenha. Abrir Pessoas e convite e Configurações e conferir as
      ações de gerar e cancelar convite, entrar com código, criar,
      renomear, excluir, sair e remover pessoa, com sucesso e com
      falha quando der para preparar sem tocar em dados reais. No
      detalhe de um lançamento de teste, provocar falha segura ao
      editar, excluir e marcar como pago ou pendente: a janela tem
      que continuar aberta, o texto digitado tem que ficar e o erro
      tem que aparecer dentro da janela, sem depender do aviso atrás
      dela.
- [ ] Repetir na prévia depois da correção do "Encerrar daqui em
      diante", somente com conta de teste: abrir uma despesa fixa
      de teste e tocar em Encerrar daqui em diante. A confirmação
      tem que abrir na frente da janela do lançamento. Cancelar o
      encerramento: a confirmação fecha, nada é apagado e nenhum
      erro aparece. Repetir e confirmar o encerramento: as
      despesas daquele mês em diante somem e as anteriores
      continuam no histórico. Conferir também uma divisão com
      parte já recebida: cancelar "Apagar parte já recebida" não
      mostra erro nem altera a divisão.
- [ ] Repetir na prévia depois do ajuste da contagem do card de
      aviso, somente com conta de teste: pelo painel, deixar o
      teste da conta de teste com poucas horas (Editar teste) e
      entrar com ela. O card tem que mostrar as horas e os minutos
      que faltam de verdade, por exemplo "faltam 3 horas e 42
      minutos", com a data e a hora do término no detalhe. Abrir
      Configurações e conferir que "Meu plano" diz exatamente o
      mesmo tempo restante do card, também com 2 dias e 3 horas de
      teste. Deixar o app aberto e conferir a contagem descendo a
      cada minuto, sem recarregar a página, inclusive com o término
      em segundos quebrados: o número muda na virada do minuto do
      prazo, não na do relógio. Perto do fim, conferir "falta 1 minuto" e
      "falta menos de 1 minuto" e, ao vencer com o app aberto, a
      queda para o modo só leitura sem número negativo. Repetir a
      conferência com cortesia ou código de poucas horas e com o
      resgate de um código de 30 dias com o modal aberto: a
      mensagem de sucesso continua na tela.
- [ ] Link público de parcelas: compartilhar uma compra parcelada,
      abrir o link sem login e confirmar que mostra parcelas/itens.
      Link antigo (sem expiração) continua abrindo; link novo expira
      180 dias após a última parcela. Conferir também uma compra
      longa, de 120 parcelas: o compartilhamento tem que funcionar
      (teto de validade do link nas regras é de 15 anos).
- [ ] Nota fiscal dividida item a item continua funcionando no site
      publicado (correção dos itens incluída neste pacote).

## Só depois disso

- [ ] Divulgar para público de fora (conteúdo mostrando a compra
      dividida, grupos de finanças, busca). Nada de oferecer para
      funcionários, família ou círculo próximo.
- [ ] Acompanhar os primeiros pagantes no painel e o prazo prometido
      de liberação após o comprovante (`PRAZO_LIBERACAO` em
      `src/lib/assinatura.js`). Se o prazo não estiver sendo cumprido,
      ajustar o texto ou o processo, não deixar o cliente esperando
      sem saber.
- [ ] Com volume, automatizar o pagamento (Mercado Pago/Asaas) para a
      liberação não depender de conferência manual de comprovante.

## Migração da hospedagem para a Cloudflare Pages (29/12/2026)

Motivo: sair do selo "Powered by Netlify" em cima dos botões e dos
créditos do plano gratuito da Netlify, que pausam o site quando acabam.
Na Cloudflare Pages gratuita a visita é grátis e ilimitada, sem selo.
Endereço novo: `lincramoney.pages.dev`. O site da Netlify continua no ar
durante a migração e a mesma base de código serve os dois.

Como as duas hospedagens convivem:

- O app chama `/api/nfce` (consulta da nota na Sefaz) e `/api/dicas`
  (Dúvidas e dicas) nas duas. Na Cloudflare quem responde são as funções
  de `functions/api/`; na Netlify, os rewrites do `netlify.toml` apontam
  para as funções gêmeas de `netlify/functions/`. Mudança numa função vai
  também na gêmea.
- A dica continua sendo encaminhada para o Netlify Forms, onde o email de
  destino está configurado. Antes de aposentar a Netlify de vez, trocar
  esse destino, senão a dica para de entregar.
- Aplicativo de página única: a Cloudflare Pages serve o `index.html`
  para rota que não é arquivo quando não existe `404.html` na saída, e a
  nossa saída não tem. Não criar `404.html` nem `_redirects` com `/*`,
  para não arriscar cobrir as funções `/api/*`.
- `public/_headers` guarda `/assets/*` por um ano nas duas hospedagens.
- Não há variável de ambiente no build nem cabeçalho especial da Netlify
  além disso. O formulário oculto `dicas` do `index.html` continua sendo
  o que o Netlify Forms reconhece no destino do encaminhamento.

Configuração exata na tela da Cloudflare:

- [ ] Conta gratuita criada com o email pessoal do Junior.
- [ ] Workers & Pages > Create application. Na tela de criação, usar o
      link "Continue to Pages" (fluxo clássico do Pages). Sem isso a
      Cloudflare cria um Worker, o endereço vira
      `lincramoney.<conta>.workers.dev` e a pasta `functions/` não é
      reconhecida do mesmo jeito.
- [ ] Connect to Git, autorizar só o repositório
      `lincra3d-alt/caderno-de-contas`.
- [ ] Nome do projeto: `lincramoney` (é o que vira
      `lincramoney.pages.dev`). Branch de produção: `main`.
- [ ] Build command: `npm run build`. Pasta de saída: `dist`.
      Pasta raiz: a padrão. Sem variável de ambiente obrigatória.
- [ ] Antes do primeiro login no endereço novo, adicionar
      `lincramoney.pages.dev` nos domínios autorizados do Firebase
      (Authentication > Settings > Authorized domains). Sem isso o login
      com Google é recusado no endereço novo, mesmo com o site no ar.

Conferir depois de publicar na Cloudflare, antes de divulgar o endereço
novo:

- [ ] Página inicial abre sem selo, no celular e no desktop, e nenhum
      botão fica coberto.
- [ ] Login com Google funciona no endereço novo e o caderno carrega.
- [ ] Rota direta abre: `/admin` logado como administrador e um link
      compartilhado de parcelas sem login.
- [ ] Nota fiscal por QR: escanear uma nota de verdade e conferir loja,
      itens e total vindos da Sefaz pelo `/api/nfce` novo.
- [ ] Dúvidas e dicas: enviar uma dica de teste pelo endereço novo e
      confirmar que ela chegou no email de destino.
- [ ] O site da Netlify continua abrindo igual durante a conferência.

Depois que a Cloudflare estiver conferida:

- [ ] Divulgar só o endereço novo. Manter a Netlify no ar por um tempo
      como caminho de volta e porque a dica ainda é encaminhada para o
      Netlify Forms.
- [ ] Antes de desligar a Netlify: trocar o destino da dica, decidir o
      destino do endereço antigo para quem tiver o link salvo e só então
      remover o workflow de publicação da Netlify e as funções gêmeas.
