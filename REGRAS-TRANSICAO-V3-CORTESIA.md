# Regras de transição v3: ajuste para a cortesia

A liberação de cortesia do painel grava o plano `cortesia` para quem
nunca pagou de verdade. As regras de transição v2, publicadas em
27/12/2026, ainda não conhecem esse plano: com a v2 valendo, clicar
em "Cortesia +30" ou "Cortesia +365" na prévia é recusado pelo banco.
As regras completas da branch (`firestore.rules`) já incluem o ajuste.

## O que muda

Uma linha só, no bloco `assinantes`, na parte do update do
administrador. É a lista de planos que o administrador pode gravar:

Antes (v2):

```
                      && request.resource.data.plano in ['teste', 'mensal', 'anual', 'admin', 'codigo']
```

Depois (v3):

```
                      && request.resource.data.plano in ['teste', 'mensal', 'anual', 'admin', 'codigo', 'cortesia']
```

Nada mais muda: a cortesia grava só `pagoAte`, `plano`,
`pagouDeVerdade` e `bloqueado`, campos que a v2 já aceita no update
do administrador, sem tocar nome, e-mail, `criadoEm`, `testeAte` nem
`ultimoCodigo`.

## Ordem de publicação

1. Aplicar o ajuste acima no arquivo das regras de transição
   (`firestore.transicao.rules` no computador do Junior), gerando a
   v3. Guardar cópia da v2 como caminho de volta.
2. Revisar a v3 antes de publicar (comparar com a v2: só essa linha
   pode ter mudado).
3. Publicar a v3 em Firebase > Firestore > Regras **antes** de testar
   a cortesia na prévia. Depois de publicar, conferir o site atual
   abrindo o caderno e salvando um lançamento, porque as regras valem
   para todo mundo.
4. As regras completas continuam entrando só junto com o site novo,
   nunca antes. Elas já trazem o plano `cortesia` na mesma lista.
