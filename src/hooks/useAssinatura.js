import { useEffect, useState } from "react";
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, Timestamp } from "firebase/firestore";
import { db } from "../firebase";
import { DIAS_TESTE, acessoLiberado, ehAdmin, statusAssinatura } from "../lib/assinatura";

// Cria o documento inicial no primeiro acesso e acompanha alterações feitas
// pelo administrador em tempo real. O usuário não consegue alterar pagoAte
// nem bloqueado: isso é garantido pelas regras do Firestore.
export function useAssinatura(user) {
  const [assinante, setAssinante] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
          const agora = new Date();
          const testeAte = new Date(agora.getTime() + DIAS_TESTE * 24 * 60 * 60 * 1000);
          await setDoc(ref, {
            nome: user.displayName || "",
            email: user.email || "",
            criadoEm: serverTimestamp(),
            testeAte: Timestamp.fromDate(testeAte),
            pagoAte: null,
            bloqueado: false,
            plano: ehAdmin(user) ? "admin" : "teste",
          });
        }
        if (!ativo) return;
        cancelar = onSnapshot(
          ref,
          (docSnap) => {
            if (!ativo) return;
            setAssinante(docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null);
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

  return {
    assinante,
    loading,
    error,
    status: ehAdmin(user) ? "admin" : statusAssinatura(assinante),
    liberado: acessoLiberado(user, assinante),
    admin: ehAdmin(user),
  };
}
