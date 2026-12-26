import { useCallback, useEffect, useRef, useState } from "react";
import { buscarPin, sessaoDesbloqueada } from "../lib/pin";

// Estado do PIN da conta logada.
// - Administrador: PIN obrigatório (cadastra no primeiro acesso).
// - Usuário comum: PIN opcional; se cadastrou, pede ao abrir o app.
//
// Segurança: enquanto a leitura não termina, registro fica undefined
// (carregando) e nem cadastro nem desbloqueio são oferecidos. Cadastro
// só aparece quando a leitura confirma que não existe PIN (registro
// null). Erro de leitura é um estado próprio (erroLeitura): bloqueia o
// acesso com mensagem e nova tentativa, sem fingir PIN incorreto.
export function usePin(user, admin) {
  const [registro, setRegistro] = useState(undefined); // undefined = carregando, null = sem PIN
  const [desbloqueado, setDesbloqueado] = useState(false);
  const [erroLeitura, setErroLeitura] = useState(null);
  const uidRef = useRef(null);
  const leituraRef = useRef(0);

  const recarregar = useCallback(async () => {
    if (!user) {
      uidRef.current = null;
      leituraRef.current += 1;
      setRegistro(null);
      setDesbloqueado(false);
      setErroLeitura(null);
      return;
    }
    // Troca de conta: volta para "carregando" para nunca reaproveitar o
    // estado (nem a ausência de PIN) da conta anterior.
    if (uidRef.current !== user.uid) {
      uidRef.current = user.uid;
      setRegistro(undefined);
      setDesbloqueado(false);
    }
    setErroLeitura(null);
    const leitura = ++leituraRef.current;
    try {
      const dados = await buscarPin(user.uid);
      if (leitura !== leituraRef.current) return; // resposta antiga, ignora
      if (dados && !dados.hash) throw new Error("pin-registro-invalido");
      setRegistro(dados);
      setDesbloqueado(Boolean(dados && sessaoDesbloqueada(user.uid)));
      setErroLeitura(null);
    } catch (err) {
      if (leitura !== leituraRef.current) return;
      console.error(err);
      // Erro de leitura não é PIN inexistente nem PIN incorreto: mantém
      // registro em "carregando" e expõe o erro para a tela bloquear com
      // mensagem clara e botão de tentar de novo, sem liberar acesso.
      setRegistro(undefined);
      setDesbloqueado(false);
      setErroLeitura(
        "Não foi possível conferir seu PIN. Verifique sua conexão e tente de novo. Se o problema continuar, pode ser a configuração de acesso do app (regras do Firestore) ainda não publicada."
      );
    }
  }, [user]);

  useEffect(() => { recarregar(); }, [recarregar]);

  const temPin = Boolean(registro?.hash);
  const loading = Boolean(user) && registro === undefined && !erroLeitura;
  const bloqueadoPorErro = Boolean(user) && Boolean(erroLeitura);
  // Cadastro somente com leitura concluída confirmando ausência de PIN.
  const precisaCadastrar = Boolean(user) && admin && !loading && !bloqueadoPorErro && registro === null;
  const precisaDesbloquear = Boolean(user) && !loading && !bloqueadoPorErro && temPin && !desbloqueado;

  return {
    loading,
    temPin,
    erro: erroLeitura,
    erroLeitura,
    bloqueadoPorErro,
    precisaCadastrar,
    precisaDesbloquear,
    registro,
    recarregar,
    marcarDesbloqueado: () => setDesbloqueado(true),
  };
}
