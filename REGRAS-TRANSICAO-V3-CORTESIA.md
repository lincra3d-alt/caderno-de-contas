# Regras de transição v3: cortesia, trecho pago e histórico

A v3 é a v2 (publicada em 27/12/2026) com **todas** as mudanças
necessárias de uma vez, para publicar uma vez só. O arquivo completo
pronto para colar é o `firestore-transicao-v3.rules.txt` entregue ao
Junior, regenerado a partir da v2 salva com somente os trechos
abaixo. Nada fora do bloco de transição muda: cadernos, lançamentos,
convites, links e PIN ficam como na v2, e a v3 continua sem exigir
assinatura para abrir os cadernos, então publicar a v3 não muda o
acesso de quem usa o site atual.

## O que a v3 acrescenta sobre a v2

1. **Plano `cortesia`** na lista de planos que o administrador pode
   gravar.
2. **Campo `acessoPago`**: "o acesso atual é pago". Conta como
   pagante e na receita. `pagouDeVerdade` continua sendo "já pagou
   alguma vez" e governa o desbloqueio do anual.
3. **Campo `trechoPagoAte`**: até quando o acesso é pago, dentro do
   acesso total que vai até `pagoAte`. Cortesia e código somam no
   fim do acesso total e preservam o trecho pago: quem tem plano
   pago em dia continua pagante e na receita, e o presente fica
   depois do trecho pago. Quando só resta presente, sai da receita.
4. **Campo `origemPresente`** (`cortesia`, `codigo` ou nulo): origem
   do presente vigente, para selo e textos continuarem certos mesmo
   com o plano mensal/anual preservado durante o trecho pago.
5. **Resgate de código** preservando o trecho pago: a regra confere
   que `trechoPagoAte` sai igual ao que já era (com a inferência de
   legado para cadastros sem o campo), que `pagouDeVerdade` é
   preservado, que `acessoPago` sai igual a "trecho pago vigente" e
   que o plano continua mensal/anual com trecho vigente, ou vira
   `codigo` sem trecho vigente.
6. **Cadastro novo** nasce sem trecho pago e sem presente:
   `trechoPagoAte` e `origemPresente` ausentes ou nulos,
   `pagouDeVerdade` e `acessoPago` ausentes ou `false`. Usuário
   comum não consegue se marcar pago nem estender trecho pago.
7. **Coleção `historicoAssinatura`**: histórico de assinatura por
   pessoa para auditoria (cadastro, pagamento, cortesia, código
   gerado e resgatado, código apagado, bloqueio, desbloqueio e
   exclusão da assinatura). Fica fora do documento do assinante para
   sobreviver à exclusão dele. Só o administrador lê. Ninguém edita
   nem apaga pelo app, nem o administrador. Usuário comum só grava o
   próprio cadastro, com id determinístico `cadastro-{uid}` amarrado
   ao assinante criado no mesmo lote, e o próprio resgate, com id
   `resgate-{codigo}` amarrado ao código marcado como usado e ao
   `ultimoCodigo` na mesma transação. Todo o resto é só do
   administrador, com autor `administrador`.

8. **Edição do período de teste de uma conta** pelo painel (botão
   Editar teste, para testes na prévia): o administrador pode mudar o
   `testeAte` de uma conta específica, com novo fim em até 90 dias a
   partir de agora, inclusive encerrar o teste agora. A regra recusa
   editar o teste da conta administradora e recusa novo fim depois de
   um acesso liberado vigente, para não estender acesso pago,
   cortesia ou código. O padrão de 7 dias dos cadastros novos não
   muda. Usuário comum continua sem conseguir mudar o próprio
   `testeAte`. A edição grava evento `teste_editado` no histórico, com
   o novo fim (`testeAte`) e o fim anterior (`testeAnteriorAte`), no
   mesmo lote; só o administrador grava esse tipo de evento.

Sem publicar a v3, com a v2 valendo, a prévia nova é recusada pelo
banco ao liberar cortesia, ao liberar pagamento pelo painel, ao
resgatar código e ao gravar histórico, porque essas ações gravam
campos e coleção que a v2 não conhece. Cadastro novo também grava o
evento de histórico no mesmo lote, então cadastro novo na prévia
nova também depende da v3. O site atual, na versão antiga, não grava
nada disso e não é afetado.

As regras completas da branch (`firestore.rules`) já trazem todas
estas mudanças e continuam entrando só junto com o site novo, nunca
antes.

## Estado e ordem de publicação da v3

A v3 foi **publicada em 29/12/2026** e o site atual foi conferido
funcionando depois da publicação. A cópia da v2 guardada continua
sendo o caminho de volta dessa etapa.

## Transição v4: recadastro depois de exclusão

A v4 é o próximo passo e ainda **não foi publicada**. O arquivo
completo pronto para colar é o
`firestore-transicao-v4.rules.txt`, gerado a partir da v3 publicada.
Ela muda só o cabeçalho e a validação do evento de cadastro no
histórico. A estrutura anterior à transição continua intacta, a v4
continua sem exigir assinatura para abrir os cadernos e `shares`
continua como na transição.

O defeito corrigido: o evento de cadastro usava o id fixo
`cadastro-{uid}`. Se o administrador excluía a assinatura de quem já
tinha esse evento e a pessoa entrava de novo, o app tentava gravar o
mesmo id, as regras recusavam alterar o histórico e o cadastro novo
inteiro era recusado.

Na v4, cada nascimento de cadastro usa
`cadastro-{uid}-{uuid}`. O histórico antigo continua existindo,
visível para o administrador e impossível de editar ou apagar pelo
app. O recadastro aparece como um novo evento de cadastro na linha do
tempo. A regra só aceita o evento quando ainda não existe assinante
antes do lote e o assinante criado no mesmo lote tem o mesmo nome,
e-mail, plano e fim de teste do evento. Assim, usuário comum não
forja cadastro de outra pessoa nem repete evento com a assinatura já
existente. Só o administrador exclui assinatura, então usuário comum
não ganha teste novo excluindo a própria assinatura. O id antigo
`cadastro-{uid}` continua aceito para compatibilidade com a prévia
anterior, sempre com as mesmas amarrações.

O segundo defeito, do legado que já pagou e usou código na v2, foi
corrigido só no app, sem lógica nova de regra: sem `trechoPagoAte` e
sem `acessoPago`, `ultimoCodigo` presente significa sem trecho pago
inferido, igual no app e na regra já publicada. `pagouDeVerdade`
continua provando que a pessoa já pagou alguma vez e mantém o anual
desbloqueado, mas não transforma dias de código em receita. O limite
é que um eventual trecho pago anterior ao código, não gravado no
cadastro legado, pode ficar fora da receita até uma liberação nova
gravar `trechoPagoAte`.

Ordem para publicar a v4:

1. Guardar cópia da v3 que está valendo, como caminho de volta.
2. Revisar o arquivo completo da v4 comparando com a v3: só o
   cabeçalho, o comentário do histórico e a validação do evento de
   cadastro mudam.
3. Colar o arquivo inteiro em Firebase > Firestore > Regras,
   substituindo tudo, e publicar.
4. Conferir o site atual abrindo o caderno e salvando um lançamento.
5. Na prévia atualizada, testar com conta de teste: excluir a
   assinatura pelo painel, entrar de novo com a mesma conta, conferir
   o teste novo e os dois eventos de cadastro no histórico, além do
   evento de exclusão.
6. Se algo der errado, voltar para a cópia da v3 e investigar antes
   de tentar de novo.

## Transição v5: planos trimestral e semestral

A v4 foi publicada em 29/12/2026 e o site atual foi conferido
funcionando. A v5 está preparada no arquivo completo
`firestore-transicao-v5.rules.txt` (366 linhas), gerada a partir da
v4 publicada, e ainda não foi publicada.

A v5 só amplia os nomes de plano aceitos para incluir `trimestral` e
`semestral` em quatro lugares: preservação do plano pago no resgate
de código, lista de planos do update do administrador, coerência de
`acessoPago` e lista de planos do histórico. Sem a v5, liberar
trimestral ou semestral pelo painel na prévia é recusado pelo banco,
porque a v4 só conhece mensal e anual.

Publicar a v5 antes do site novo não quebra o site atual: ela continua
sem exigir assinatura para abrir os cadernos e não muda o acesso de
ninguém. A trava do modo só leitura no banco, leitura para quem
venceu sem estar bloqueado e gravação só com assinatura vigente,
fica nas regras completas (`firestore.rules`), que entram junto com
o site novo, nunca antes.

Ordem para publicar a v5:

1. Guardar cópia da v4 que está valendo, como caminho de volta.
2. Revisar o arquivo completo da v5 comparando com a v4: só o
   cabeçalho e as listas de planos mudam.
3. Colar o arquivo inteiro em Firebase > Firestore > Regras,
   substituindo tudo, e publicar.
4. Conferir o site atual abrindo o caderno e salvando um lançamento.
5. Na prévia atualizada, testar com conta de teste: liberar
   trimestral e semestral pelo painel, conferir dias, valor de
   referência, histórico e receita, e resgatar código com trecho pago
   trimestral ou semestral vigente sem perder o plano.
6. Se algo der errado, voltar para a cópia da v4 e investigar antes
   de tentar de novo.
