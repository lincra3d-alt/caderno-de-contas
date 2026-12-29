import { useEffect, useRef, useState } from "react";
import { doc, getDoc, onSnapshot, serverTimestamp, Timestamp, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { DIAS_TESTE, acessoLiberado, ehAdmin, idEventoCadastro, podeVerCaderno, proximaAtualizacaoAssinatura, proximoVencimentoAcesso, somenteLeitura, statusAssinatura } from "../lib/assinatura";
import { montarEventoHistorico, refHistorico } from "../lib/historico";

// Cria o documento inicial no primeiro acesso, junto com o evento de
// cadastro no histórico, e acompanha alterações feitas pelo
// administrador em tempo real. O usuário não consegue alterar pagoAte
// nem bloqueado: isso é garantido pelas regras do Firestore.
//
// Fechamento na hora do vencimento: com o app aberto, quando o
// acesso total acaba (teste, plano, cortesia curta ou código), o
// status é recalculado no instante do término e a pessoa entra em
// modo só leitura sem precisar atualizar a página: continua vendo
// tudo, mas não grava nada até pagar um plano ou resgatar código.
// Quem renova ou é liberado volta a gravar na hora, pelo mesmo
// acompanhamento em tempo real, sem sair e entrar. O timer é
// reagendado a cada mudança do assinante, então quem renova ou é
// liberado nesse meio tempo não é derrubado: antes de bloquear, o
// estado mais recente é relido pelo novo agendamento. Voltar para a
// aba também recalcula, para relógio adiantado ou aba dormindo.
// Administrador nunca é derrubado.
export function useAssinatura(user) {
  const [assinante, setAssinante] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [agora, setAgora] = useState(() => new Date());
  const assinanteRef = useRef(null);
  assinanteRef.current = assinante;

  useEffect(() => {
    if (!user) {
      setAssinante(null);
      setLoading(false);
      setError(null);
      return undefined;
    }

    let ativo = true;
    let cancelar = () => {};
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const ref = doc(db, "assinantes", user.uid);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          const inicio = new Date();
          const testeAte = new Date(inicio.getTime() + DIAS_TESTE * 24 * 60 * 60 * 1000);
          const lote = writeBatch(db);
          lote.set(ref, {
            nome: user.displayName || "",
            email: user.email || "",
            criadoEm: serverTimestamp(),
            testeAte: Timestamp.fromDate(testeAte),
            pagoAte: null,
            trechoPagoAte: null,
            origemPresente: null,
            bloqueado: false,
            plano: ehAdmin(user) ? "admin" : "teste",
          });
          // Id único por nascimento de cadastro: se a assinatura for
          // excluída pelo administrador e a pessoa entrar de novo, o
          // novo evento não colide com o antigo, que continua
          // imutável no histórico. A regra amarra o evento à criação
          // do assinante no mesmo lote.
          lote.set(refHistorico(idEventoCadastro(user.uid)), {
            ...montarEventoHistorico({
              tipo: "cadastro",
              assinanteId: user.uid,
              nome: user.displayName || "",
              email: user.email || "",
              autor: "sistema",
              plano: ehAdmin(user) ? "admin" : "teste",
              dias: DIAS_TESTE,
              acessoAte: testeAte,
            }),
            criadoEm: serverTimestamp(),
          });
          await lote.commit();
        }
        if (!ativo) return;
        cancelar = onSnapshot(
          ref,
          (docSnap) => {
            if (!ativo) return;
            setAssinante(docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null);
            // Leitura boa limpa erro antigo: assinatura excluída com
            // o app aberto precisa mostrar sem cadastro, não falha
            // velha de uma tentativa anterior.
            setError(null);
            setAgora(new Date());
            setLoading(false);
          },
          (err) => {
            console.error(err);
            if (!ativo) return;
            setError("Não foi possível conferir sua assinatura.");
            setLoading(false);
          }
        );
      } catch (err) {
        console.error(err);
        if (!ativo) return;
        setError("Não foi possível conferir sua assinatura.");
        setLoading(false);
      }
    })();

    return () => {
      ativo = false;
      cancelar();
    };
  }, [user]);

  // Timer do vencimento e da contagem do card, um relógio só: agenda
  // para o próximo instante que importa (virada de minuto dentro da
  // janela de aviso de 7 dias, entrada nessa janela, fim do trecho
  // pago ou vencimento do acesso total) e recalcula o status ali.
  // Teto do setTimeout é respeitado em pedaços, sem loop: cada
  // disparo ou recalcula e reagenda pelo efeito, ou o acesso já
  // venceu e não há novo timer.
  useEffect(() => {
    if (!user || ehAdmin(user) || !assinante) return undefined;
    const vencimento = proximoVencimentoAcesso(user, assinante, new Date());
    const proxima = proximaAtualizacaoAssinatura(user, assinante, new Date());
    if (!proxima) return undefined;
    const restante = proxima.getTime() - Date.now();
    if (restante <= 0) {
      setAgora(new Date());
      return undefined;
    }
    const TETO = 2147483647;
    const timer = setTimeout(() => {
      // Relê o assinante mais recente: se renovou ou foi liberado, o
      // novo vencimento é outro e o efeito reagenda sem derrubar.
      const atual = assinanteRef.current;
      const novoVencimento = proximoVencimentoAcesso(user, atual, new Date());
      setAgora(new Date());
      if (novoVencimento && novoVencimento > vencimento) {
        // O efeito roda de novo pelo setAgora e agenda o novo prazo.
      }
    }, Math.min(restante + 250, TETO));
    return () => clearTimeout(timer);
  }, [user, assinante, agora]);

  // Aba voltando ao foco recalcula na hora, cobrindo relógio mudado
  // e timer atrasado por aba dormindo.
  useEffect(() => {
    if (!user) return undefined;
    const recalcular = () => {
      if (document.visibilityState === "visible") setAgora(new Date());
    };
    document.addEventListener("visibilitychange", recalcular);
    window.addEventListener("focus", recalcular);
    return () => {
      document.removeEventListener("visibilitychange", recalcular);
      window.removeEventListener("focus", recalcular);
    };
  }, [user]);

  return {
    assinante,
    loading,
    error,
    agora,
    status: ehAdmin(user) ? "admin" : statusAssinatura(assinante, agora),
    liberado: acessoLiberado(user, assinante, agora),
    somenteLeitura: somenteLeitura(user, assinante, agora),
    podeVer: podeVerCaderno(user, assinante, agora),
    admin: ehAdmin(user),
  };
}
