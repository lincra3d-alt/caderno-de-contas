import React, { createContext, useContext } from "react";

// Mecanismo único do modo só leitura no vencimento. O App envolve o
// caderno neste provedor quando a assinatura está vencida, e cada
// tela que grava consulta o mesmo sinal para fechar botões, formulários
// e handlers, em vez de cada uma inventar a própria trava. A trava de
// verdade no banco fica nas regras completas do Firestore, que exigem
// assinatura vigente para gravar; esta camada é para a pessoa entender
// o que aconteceu sem esbarrar em erro feio.
const ContextoSomenteLeitura = createContext(false);

export const TEXTO_NADA_SALVO_SOMENTE_LEITURA =
  "Nada foi salvo porque o caderno está em modo só leitura. O texto digitado continua aqui. Escolha um plano ou resgate um código para voltar a alterar.";

export function ProvedorSomenteLeitura({ ativo, children }) {
  return (
    <ContextoSomenteLeitura.Provider value={Boolean(ativo)}>
      {children}
    </ContextoSomenteLeitura.Provider>
  );
}

export function useSomenteLeitura() {
  return useContext(ContextoSomenteLeitura);
}

// Todo formulário que grava no caderno chama isto como primeira
// linha do envio. O preventDefault vem antes da trava: se o acesso
// vencer com o formulário aberto, tocar em Salvar nunca recarrega a
// página nem apaga o texto digitado. Retorna true quando o envio foi
// barrado pelo modo só leitura e o aviso precisa aparecer.
export function barrarEnvioSomenteLeitura(evento, somenteLeitura, avisar) {
  evento?.preventDefault?.();
  if (!somenteLeitura) return false;
  avisar?.();
  return true;
}

export function AvisoSomenteLeitura({ visivel = true, style }) {
  const somenteLeitura = useSomenteLeitura();
  // Se o acesso for liberado com o formulário aberto, o aviso some
  // na hora. Ele não pode continuar dizendo que nada foi salvo por
  // causa do modo só leitura quando esse modo já acabou.
  if (!visivel || !somenteLeitura) return null;
  return (
    <p
      role="alert"
      style={{
        color: "var(--expense)",
        background: "var(--expense-soft)",
        border: "1px solid var(--expense)",
        borderRadius: 10,
        padding: "10px 12px",
        fontSize: 13,
        lineHeight: 1.55,
        margin: "10px 0",
        ...style,
      }}
    >
      {TEXTO_NADA_SALVO_SOMENTE_LEITURA}
    </p>
  );
}
