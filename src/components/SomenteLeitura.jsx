import React, { createContext, useContext } from "react";

// Mecanismo único do modo só leitura no vencimento. O App envolve o
// caderno neste provedor quando a assinatura está vencida, e cada
// tela que grava consulta o mesmo sinal para fechar botões, formulários
// e handlers, em vez de cada uma inventar a própria trava. A trava de
// verdade no banco fica nas regras completas do Firestore, que exigem
// assinatura vigente para gravar; esta camada é para a pessoa entender
// o que aconteceu sem esbarrar em erro feio.
const ContextoSomenteLeitura = createContext(false);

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
