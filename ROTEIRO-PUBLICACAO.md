# Roteiro de publicação do pacote de venda

Checklist ordenado para publicar o pacote de venda do Caderno de Contas
(teste de 7 dias, mensal R$ 9,90, anual R$ 99,90 após o primeiro mês
pago, Pix manual, painel do administrador, código de liberação e PIN).

Estado conhecido em 26/12/2026:

- O pacote está na branch de prévia `previa-pacote-venda`, testado
  localmente contra o banco real. Nada dele está no site no ar.
- As **regras de transição** já foram publicadas no Firestore em
  26/12/2026 (acrescentam assinantes, códigos e PIN sem exigir
  assinatura para abrir os cadernos). O painel abriu e o PIN do
  administrador foi gravado com elas.
- As **regras completas** (`firestore.rules` da branch) ainda **não**
  foram publicadas. São elas que exigem assinatura válida para acessar
  os dados e que fazem o link público de parcelas expirar de verdade
  no banco.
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
- [ ] **Liberar a conta pessoal do Junior com +365 dias pelo painel.**
      Ela nasceu em teste em 26/12/2026 e, sem liberação, cai na tela
      de acesso vencido no próprio caderno quando o teste acabar.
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
- [ ] PIN opcional: convite aparece; clicar "Agora não" e depois
      cadastrar pelas Configurações > Minha conta funciona.
- [ ] Deixar o teste dessa conta vencido pelo painel e confirmar que
      ela cai na tela de acesso vencido, com planos, chave Pix,
      beneficiário, suporte e o prazo de liberação após o comprovante.
- [ ] Pix manual: pagar de verdade o mensal (ou simular o fluxo
      inteiro), enviar o comprovante para o suporte informando o
      e-mail da conta e liberar +30 dias pelo painel. A tela de
      vencido tem que sair sozinha e o aviso de renovação só pode
      aparecer na última semana.
- [ ] Código de liberação: gerar um código no painel, deixar a conta
      de teste vencida de novo e resgatar o código na tela de vencido.
      Conferir que o mesmo código não resgata duas vezes.
- [ ] Link público de parcelas: compartilhar uma compra parcelada,
      abrir o link sem login e confirmar que mostra parcelas/itens.
      Link antigo (sem expiração) continua abrindo; link novo expira
      180 dias após a última parcela.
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
