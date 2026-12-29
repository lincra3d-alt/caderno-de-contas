import React, { createContext, useCallback, useContext, useReducer } from "react";

// Aviso único de erro de gravação do caderno.
//
// Erro de carregamento e erro de gravação são coisas diferentes e
// não podem limpar um ao outro. Quando o banco recusa uma gravação,
// o Firebase pode atualizar a lista logo em seguida. Essa atualização
// prova que a leitura voltou, não que a alteração foi salva. Por
// isso o erro de gravação fica visível até a pessoa fechar o aviso
// ou concluir outra gravação manual com sucesso.
export const TEXTO_ERRO_GRAVACAO =
  "Não foi possível concluir a gravação. Confira o caderno antes de tentar de novo, para não duplicar. Se era um lançamento novo e ele não estiver no extrato, ele não foi salvo.";

export const estadoInicialAvisoGravacao = { erro: null };

export function reduzirAvisoGravacao(estado, acao) {
  switch (acao?.tipo) {
    case "erro":
      return { erro: acao.mensagem || TEXTO_ERRO_GRAVACAO };
    case "sucesso":
    case "fechar":
      return estado.erro ? { erro: null } : estado;
    case "carregamento-sucesso":
      // Leitura boa nunca apaga erro de gravação.
      return estado;
    default:
      return estado;
  }
}

const ContextoAvisosGravacao = createContext(null);

export function ProvedorAvisosGravacao({ children }) {
  const [estado, despachar] = useReducer(
    reduzirAvisoGravacao,
    estadoInicialAvisoGravacao
  );

  const registrarErroGravacao = useCallback((mensagem) => {
    despachar({ tipo: "erro", mensagem });
  }, []);
  const registrarSucessoGravacao = useCallback(() => {
    despachar({ tipo: "sucesso" });
  }, []);
  const fecharErroGravacao = useCallback(() => {
    despachar({ tipo: "fechar" });
  }, []);
  // Executa uma gravação manual direta. Sucesso limpa o aviso de
  // erro anterior. Recusa registra o aviso persistente e devolve
  // false, para a tela manter formulário e texto como estavam.
  const executarGravacao = useCallback(
    async (operacao, mensagemErro) => {
      try {
        const resultado = await operacao();
        registrarSucessoGravacao();
        return resultado === undefined ? true : resultado;
      } catch (err) {
        console.error(err);
        registrarErroGravacao(mensagemErro);
        return false;
      }
    },
    [registrarErroGravacao, registrarSucessoGravacao]
  );

  return (
    <ContextoAvisosGravacao.Provider
      value={{ registrarErroGravacao, registrarSucessoGravacao, fecharErroGravacao, executarGravacao }}
    >
      {children}
      {estado.erro && (
        <div
          role="alert"
          style={{
            position: "fixed",
            top: 16,
            left: "50%",
            transform: "translateX(-50%)",
            // Abaixo dos modais: formulários com erro local mostram
            // o próprio aviso, e este continua aqui ao fechar.
            zIndex: 50,
            width: "min(720px, calc(100vw - 32px))",
            boxSizing: "border-box",
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            padding: "13px 16px",
            border: "1px solid var(--expense, #c0472e)",
            borderRadius: 14,
            background: "var(--expense-soft, #fdecea)",
            color: "var(--ink, #1b2a3d)",
            boxShadow: "0 12px 32px rgba(27,42,61,0.22)",
            fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif",
            fontSize: 14,
            lineHeight: 1.55,
          }}
        >
          <span style={{ flex: "1 1 auto" }}>{estado.erro}</span>
          <button
            type="button"
            onClick={fecharErroGravacao}
            style={{
              flex: "0 0 auto",
              border: "1px solid currentColor",
              borderRadius: 9,
              background: "transparent",
              color: "inherit",
              cursor: "pointer",
              font: "inherit",
              fontWeight: 700,
              padding: "7px 11px",
            }}
          >
            Fechar
          </button>
        </div>
      )}
    </ContextoAvisosGravacao.Provider>
  );
}

export function useAvisosGravacao() {
  return (
    useContext(ContextoAvisosGravacao) || {
      registrarErroGravacao: () => {},
      registrarSucessoGravacao: () => {},
      fecharErroGravacao: () => {},
      executarGravacao: async (operacao) => {
        try {
          const resultado = await operacao();
          return resultado === undefined ? true : resultado;
        } catch (err) {
          console.error(err);
          return false;
        }
      },
    }
  );
}
