# Roteiro de publicação do pacote de venda

Checklist ordenado para publicar o pacote de venda do Caderno de Contas
(teste de 7 dias, mensal R$ 9,90, anual R$ 99,90 após o primeiro mês
pago, Pix manual, painel do administrador, código de liberação e PIN).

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
  cortesia ou código em cliente pagante em dia. "Já pagou alguma vez"
  (`pagouDeVerdade`) continua governando o desbloqueio do anual.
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
  plano, cortesia curta ou código), sem esperar a tela atualizar.
- As **regras de transição v3** foram **publicadas em 29/12/2026** e
  o site atual foi conferido funcionando depois da publicação. Elas
  conhecem cortesia, trecho pago, histórico e edição do teste por
  conta, continuando sem exigir assinatura para abrir os cadernos.
- As **regras de transição v4** estão preparadas e ainda **não foram
  publicadas**. O arquivo completo é o
  `firestore-transicao-v4.rules.txt`, gerado a partir da v3 publicada
  e documentado em `REGRAS-TRANSICAO-V3-CORTESIA.md`. A v4 só muda o
  cabeçalho, o comentário do histórico e a validação do evento de
  cadastro: cada nascimento de cadastro usa um id único, para a
  pessoa voltar com teste depois de uma exclusão feita pelo
  administrador, sem alterar o histórico antigo. Antes de testar
  exclusão e recadastro na prévia atualizada, guardar cópia da v3,
  revisar a v4 comparando com a v3, publicar a v4 inteira e conferir
  o site atual abrindo o caderno e salvando um lançamento. A correção
  do legado que já pagou e usou código na v2 é só no app e não exige
  lógica nova de regra.
- As **regras completas** (`firestore.rules` da branch) ainda **não**
  foram publicadas. São elas que exigem assinatura válida para acessar
  os dados e que fazem o link público de parcelas expirar de verdade
  no banco. Elas substituem as regras de transição que estiverem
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
      caderno logado, nota fiscal, tela de acesso vencido, painel de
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
      Não deixar para o dia seguinte: sem as regras completas, o
      bloqueio de quem venceu é só na tela, não no banco.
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
      em teste em 26/12/2026 e, sem liberação, cai na tela de acesso
      vencido no próprio caderno quando o teste acabar. Tem que ser
      cortesia, não os botões +30/+365 de pagamento: cortesia não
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
- [ ] Deixar o teste dessa conta vencido e confirmar que ela cai na
      tela de acesso vencido, com planos, chave Pix, beneficiário,
      suporte e o prazo de liberação após o comprovante.
      Pelo painel, na conta de teste: botão **Editar teste** e
      **Encerrar teste agora** (ou deixar poucos minutos de teste),
      confirmando no modal que mostra o novo fim exato. Vale só para
      aquela conta, o padrão de 7 dias dos cadastros novos não muda.
      Se a conta estiver bloqueada, desbloquear antes ou depois:
      código não desbloqueia conta bloqueada. Recarregar o app logado
      com a conta de teste: ela tem que cair na tela de acesso vencido.
- [ ] Pix manual: pagar de verdade o mensal (ou simular o fluxo
      inteiro), enviar o comprovante para o suporte informando o
      e-mail da conta e liberar +30 dias pelo painel. A tela de
      vencido tem que sair sozinha e o aviso de renovação só pode
      aparecer na última semana.
- [ ] Código de liberação: gerar um código no painel, deixar a conta
      de teste vencida de novo e resgatar o código na tela de vencido.
      Conferir que o mesmo código não resgata duas vezes. Para vencer
      de novo depois da liberação do item anterior, o painel também
      não tem botão: ajustar o campo **`pagoAte`** do documento da
      conta de teste para uma data passada no console do Firebase
      (Firestore Database > Dados > `assinantes`, conferindo o campo
      `email` antes de mexer, só na conta de teste), ou esperar o
      período liberado acabar.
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
