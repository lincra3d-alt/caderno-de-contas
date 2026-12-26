import { useCallback, useEffect, useState } from "react";
import { buscarPin, sessaoDesbloqueada } from "../lib/pin";

// Estado do PIN da conta logada.
// - Administrador: PIN obrigatório (cadastra no primeiro acesso).
// - Usuário comum: PIN opcional; se cadastrou, pede ao abrir o app.
export function usePin(user, admin) {
  const [registro, setRegistro] = useState(undefined); // undefined = carregando
  const [desbloqueado, setDesbloqueado] = useState(false);
  const [erro, setErro] = useState(null);

  const recarregar = useCallback(async () => {
    if (!user) { setRegistro(null); setDesbloqueado(false); return; }
    try {
      const dados = await buscarPin(user.uid);
      setRegistro(dados);
      setDesbloqueado(Boolean(dados && sessaoDesbloqueada(user.uid)));
      setErro(null);
    } catch (err) {
      console.error(err);
      // Sem conseguir ler o PIN: administrador não entra (segurança),
      // usuário comum não fica trancado fora do próprio caderno.
      setRegistro(admin ? { hash: "indisponivel" } : null);
      setErro("Não foi possível conferir seu PIN.");
    }
  }, [user, admin]);

  useEffect(() => { recarregar(); }, [recarregar]);

  const temPin = Boolean(registro?.hash);
  const loading = Boolean(user) && registro === undefined;
  const precisaCadastrar = Boolean(user) && admin && !loading && !temPin;
  const precisaDesbloquear = Boolean(user) && !loading && temPin && !desbloqueado;

  return {
    loading,
    temPin,
    erro,
    precisaCadastrar,
    precisaDesbloquear,
    registro,
    recarregar,
    marcarDesbloqueado: () => setDesbloqueado(true),
  };
}
