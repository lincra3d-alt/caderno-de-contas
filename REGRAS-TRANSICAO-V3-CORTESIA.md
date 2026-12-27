# Regras de transição v3: cortesia e separação de pagamento

A v3 é a v2 (publicada em 27/12/2026) com **todas** as mudanças
necessárias de uma vez, para publicar uma vez só:

1. Plano `cortesia` na lista de planos que o administrador pode gravar.
2. Campo novo `acessoPago`, que separa dois conceitos que antes se
   confundiam:
   - `pagouDeVerdade`: "já pagou alguma vez". Governa o desbloqueio
     do plano anual e é preservado em cortesia e resgate de código.
   - `acessoPago`: "o acesso atual é pago". Governa o status
     pagante, o contador de pagantes e a receita estimada. Só o
     pagamento confirmado pelo painel marca `true`. Cortesia e
     código marcam `false`, mesmo para quem já pagou um dia, então
     período liberado de graça nunca conta como receita.

Sem publicar a v3, com a v2 valendo, a prévia nova é recusada pelo
banco ao liberar cortesia, ao liberar pagamento pelo painel e ao
resgatar código, porque os três gravam `acessoPago` (e a cortesia
grava o plano `cortesia`), que a v2 não conhece. Cadastro novo e uso
normal do site atual não são afetados: o app não grava `acessoPago`
na criação, e a v3 aceita o campo ausente ou `false`.

As regras completas da branch (`firestore.rules`) já trazem todas
estas mudanças e continuam entrando só junto com o site novo.

## O que muda, linha a linha

São quatro trechos, todos no bloco de transição (função
`resgateCodigoValido` e `match /assinantes`). Nada fora deles muda:
cadernos, lançamentos, convites, links e PIN ficam como na v2, e a
v3 continua sem exigir assinatura para abrir os cadernos.

### 1. Comentário do resgate (só texto, sem efeito)

Antes (v2):

```
    // Código não é pagamento: pagouDeVerdade precisa sair igual ao que
    // já era (cadastros antigos sem o campo: pagoAte sem ultimoCodigo
    // conta como pagamento pelo painel) e quem nunca pagou fica com
    // plano 'codigo', nunca mensal/anual, então código não desbloqueia
    // o anual nem conta como pagante.
```

Depois (v3):

```
    // Código não é pagamento. Dois conceitos separados:
    // pagouDeVerdade ("já pagou alguma vez", desbloqueia o anual)
    // precisa sair igual ao que já era (cadastros antigos sem o
    // campo: pagoAte sem ultimoCodigo conta como pagamento pelo
    // painel); acessoPago ("o acesso atual é pago", conta como
    // pagante e na receita) precisa sair false, com plano 'codigo',
    // mesmo para quem já pagou um dia. Assim o período do código
    // nunca conta como receita e o anual continua desbloqueado para
    // quem já pagou.
```

### 2. Campos que o resgate pode mudar

Antes (v2):

```
             && changed().hasOnly(['pagoAte', 'plano', 'ultimoCodigo', 'pagouDeVerdade'])
```

Depois (v3):

```
             && changed().hasOnly(['pagoAte', 'plano', 'ultimoCodigo', 'pagouDeVerdade', 'acessoPago'])
```

### 3. Resultado do resgate: plano e acessoPago

Antes (v2), quem já tinha pagado mantinha plano mensal/anual no
resgate, e por isso voltava a contar como pagante e na receita:

```
             && request.resource.data.get('pagouDeVerdade', false) == jaPagou
             && ((jaPagou && ((request.resource.data.plano == resource.data.plano
                               && request.resource.data.plano in ['mensal', 'anual'])
                              || (!(resource.data.plano in ['mensal', 'anual'])
                                  && request.resource.data.plano == 'mensal')))
                 || (!jaPagou && request.resource.data.plano == 'codigo'));
```

Depois (v3), o resgate sempre sai como código sem pagamento atual,
preservando só o "já pagou alguma vez":

```
             && request.resource.data.get('pagouDeVerdade', false) == jaPagou
             && request.resource.data.get('acessoPago', false) == false
             && request.resource.data.plano == 'codigo';
```

Usuário comum continua sem poder se marcar como pago: no resgate,
`pagouDeVerdade` precisa sair igual ao que já era e `acessoPago`
precisa sair `false`.

### 4. Cadastro inicial (create)

Antes (v2):

```
                    && request.resource.data.keys().hasOnly(['nome', 'email', 'criadoEm', 'testeAte', 'pagoAte', 'bloqueado', 'plano', 'pagouDeVerdade'])
```

Depois (v3):

```
                    && request.resource.data.keys().hasOnly(['nome', 'email', 'criadoEm', 'testeAte', 'pagoAte', 'bloqueado', 'plano', 'pagouDeVerdade', 'acessoPago'])
```

E logo abaixo de
`request.resource.data.get('pagouDeVerdade', false) == false`,
acrescentar:

```
                    && request.resource.data.get('acessoPago', false) == false
```

Cadastro novo nasce sem pagamento e sem acesso pago, como antes. O
app não grava o campo na criação; a regra aceita ausente ou `false`
e recusa `true`.

### 5. Update do administrador

Antes (v2):

```
                      && request.resource.data.keys().hasOnly(['nome', 'email', 'criadoEm', 'testeAte', 'pagoAte', 'bloqueado', 'plano', 'ultimoCodigo', 'pagouDeVerdade'])
```

Depois (v3):

```
                      && request.resource.data.keys().hasOnly(['nome', 'email', 'criadoEm', 'testeAte', 'pagoAte', 'bloqueado', 'plano', 'ultimoCodigo', 'pagouDeVerdade', 'acessoPago'])
```

E o fim do bloco do administrador:

Antes (v2):

```
                      && request.resource.data.get('pagouDeVerdade', false) is bool
                      && request.resource.data.bloqueado is bool
                      && request.resource.data.plano in ['teste', 'mensal', 'anual', 'admin', 'codigo']
```

Depois (v3):

```
                      && request.resource.data.get('pagouDeVerdade', false) is bool
                      && request.resource.data.get('acessoPago', false) is bool
                      && request.resource.data.bloqueado is bool
                      && request.resource.data.plano in ['teste', 'mensal', 'anual', 'admin', 'codigo', 'cortesia']
                      // Coerência: acesso atual pago só existe com
                      // pagamento real por trás e plano mensal/anual.
                      // Cortesia e código sempre com acessoPago false.
                      && (request.resource.data.get('acessoPago', false) == false
                          || (request.resource.data.get('pagouDeVerdade', false) == true
                              && request.resource.data.plano in ['mensal', 'anual']))
```

A cláusula de coerência impede gravar `acessoPago: true` com plano
`cortesia` ou `codigo`, ou sem pagamento real por trás. Bloquear e
desbloquear continuam funcionando em qualquer cadastro, inclusive
antigo sem o campo, porque o campo ausente é lido como `false`.

## Ordem de publicação

1. Aplicar os cinco trechos acima no arquivo das regras de transição
   (`firestore.transicao.rules` no computador do Junior), gerando a
   v3. Guardar cópia da v2 como caminho de volta.
2. Revisar a v3 antes de publicar, comparando com a v2: só os
   trechos acima podem ter mudado.
3. Publicar a v3 em Firebase > Firestore > Regras **antes** de
   testar cortesia, liberação pelo painel e resgate de código na
   prévia nova. Depois de publicar, conferir o site atual abrindo o
   caderno e salvando um lançamento, porque as regras valem para
   todo mundo.
4. Testar na prévia com conta de teste: cortesia em quem nunca
   pagou e em quem já pagou, resgate de código, e pagamento pelo
   painel depois da cortesia voltando a contar na receita.
5. As regras completas continuam entrando só junto com o site novo,
   nunca antes. Elas já trazem o plano `cortesia`, o campo
   `acessoPago` e a mesma cláusula de coerência.
