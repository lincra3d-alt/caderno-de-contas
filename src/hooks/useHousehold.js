import { useState, useEffect, useCallback, useRef } from "react";
import { db } from "../firebase";
import {
  doc,
  collection,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  arrayUnion,
  arrayRemove,
  FieldPath,
  Timestamp,
} from "firebase/firestore";

// Convite: código curto, sem letras que se confundem (0/O, 1/I/L).
const ALFABETO_CONVITE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const DIAS_CONVITE = 7;

function gerarCodigo() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALFABETO_CONVITE[b % ALFABETO_CONVITE.length]).join("");
}

export function normalizarCodigo(texto) {
  return (texto || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export const DEFAULT_CATEGORIES = [
  "Alimentação",
  "Transporte",
  "Moradia",
  "Lazer",
  "Saúde",
  "Salário",
  "Outros",
];

function activeStorageKey(uid) {
  return `cdc-active-household-${uid}`;
}

// Decide qual tela aparece enquanto os cadernos carregam. Sem esta
// decisão central, o primeiro instante da abertura (carregamento
// ainda não começou e caderno ainda não existe) caía na tela de
// acesso terminado para qualquer status, inclusive pagante em dia.
// Erro de carregamento também nunca vira tela de vencido: vira tela
// de erro com recarregar, qualquer que seja a assinatura.
export function decidirTelaCadernos({ householdId, carregado, loading, error, status }) {
  if (householdId) return "caderno";
  if (!carregado || loading) return "carregando";
  if (error) return "erro-carregamento";
  if (status === "vencido") return "vencido-sem-caderno";
  return "sem-caderno";
}

// Escolhe o caderno ativo depois de carregar. Caderno compartilhado
// só fica como principal em modo só leitura, quando a pessoa não tem
// caderno próprio para abrir. Ao sair do só leitura, volta para o
// caderno próprio existente ou recém-criado: lançamento novo nunca
// vai para o caderno de outra pessoa sem escolha explícita dela.
export function escolherCadernoAtivo({ valid, uid, atual, stored, somenteLeitura }) {
  const own = valid.filter((h) => h.ownerId === uid);
  const atualValido = valid.find((h) => h.id === atual);
  if (atualValido && (somenteLeitura || atualValido.ownerId === uid || own.length === 0)) {
    return atualValido.id;
  }
  if (own.some((h) => h.id === stored)) return stored;
  return own[0]?.id || valid[0]?.id || null;
}

// Cada "caderno" (household) tem um dono, uma lista de membros e categorias.
// Uma pessoa pode pertencer a vários cadernos (um compartilhado com o parceiro,
// outro só dela, etc). Para entrar num caderno é preciso um convite, que o
// dono gera e que vale por alguns dias. O ID do caderno sozinho não basta.
export function useHousehold(user, { somenteLeitura = false } = {}) {
  const [households, setHouseholds] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Usuário cujos cadernos já terminaram de carregar. Não basta o
  // loading: no primeiro instante ele ainda pode estar falso e o
  // caderno ainda não existir, e era daí que vinha a tela de acesso
  // terminado piscando para todo mundo. Trocar de estado de acesso
  // (vencer ou ser liberado com o app aberto) roda o efeito de novo,
  // mas não volta para "carregando" nem apaga o caderno aberto: isso
  // desmontava a tela e a pessoa perdia o texto digitado e a
  // mensagem de sucesso do resgate de código.
  const [carregadoPara, setCarregadoPara] = useState(null);
  const carregadoRef = useRef(null);
  const tentativaRef = useRef(0);
  const [recarga, setRecarga] = useState(0);

  const recarregar = useCallback(() => setRecarga((n) => n + 1), []);

  useEffect(() => {
    if (!user) {
      tentativaRef.current += 1;
      carregadoRef.current = null;
      setCarregadoPara(null);
      setHouseholds([]);
      setActiveId(null);
      setError(null);
      setLoading(false);
      return;
    }

    const tentativa = tentativaRef.current + 1;
    tentativaRef.current = tentativa;
    const aindaVale = () => tentativaRef.current === tentativa;
    (async () => {
      // Loading ligado não desmonta caderno já aberto: quem decide a
      // tela só usa loading quando ainda não há caderno ativo. Sem
      // caderno, ele impede a tela de vencido de piscar numa nova
      // tentativa depois de um erro.
      setLoading(true);
      // Nova tentativa começa sem o erro anterior. Se der certo, o
      // erro continua limpo; se falhar, entra o erro desta tentativa.
      setError(null);
      try {
        const userRef = doc(db, "users", user.uid);
        // Perfil que os outros membros podem ver: só nome e foto. Em
        // modo só leitura nada grava, nem esta sincronização automática.
        if (!somenteLeitura) {
          setDoc(doc(db, "perfis", user.uid), { name: user.displayName || "", photo: user.photoURL || "" }).catch((e) =>
            console.warn("Não foi possível salvar o perfil público:", e)
          );
        }
        const userSnap = await getDoc(userRef);
        const userData = userSnap.exists() ? userSnap.data() : {};

        let ids = userData.householdIds;
        if ((!ids || ids.length === 0) && somenteLeitura) {
          // Vencido sem caderno registrado: não cria nada em só leitura.
          ids = userData.householdId ? [userData.householdId] : [];
        } else if (!ids || ids.length === 0) {
          if (userData.householdId) {
            ids = [userData.householdId];
            await setDoc(userRef, { householdIds: ids }, { merge: true });
          } else {
            const newId = user.uid;
            await setDoc(doc(db, "households", newId), {
              ownerId: user.uid,
              name: "Meu caderno",
              members: [user.uid],
              categories: DEFAULT_CATEGORIES,
              createdAt: Date.now(),
            });
            ids = [newId];
            await setDoc(
              userRef,
              {
                email: user.email,
                name: user.displayName,
                householdId: newId,
                householdIds: ids,
              },
              { merge: true }
            );
          }
        }

        const fetched = await Promise.all(
          ids.map(async (id) => {
            const hSnap = await getDoc(doc(db, "households", id));
            if (!hSnap.exists()) return null;
            const data = hSnap.data();
            return {
              id,
              name: data.name || "Caderno",
              ownerId: data.ownerId,
              members: data.members || [],
              categories: data.categories || DEFAULT_CATEGORIES,
              regras: data.regras || {},
            };
          })
        );
        const valid = fetched.filter(Boolean);

        // Caderno de outra pessoa vira só consulta. Se a pessoa não é dona de
        // nenhum, criamos um caderno dela para receber o que for puxado.
        if (!somenteLeitura && !valid.some((h) => h.ownerId === user.uid)) {
          const ref = doc(collection(db, "households"));
          await setDoc(ref, {
            ownerId: user.uid,
            name: "Meu caderno",
            members: [user.uid],
            categories: DEFAULT_CATEGORIES,
            createdAt: Date.now(),
          });
          await setDoc(userRef, { householdIds: arrayUnion(ref.id) }, { merge: true });
          valid.unshift({ id: ref.id, name: "Meu caderno", ownerId: user.uid, members: [user.uid], categories: DEFAULT_CATEGORIES });
        }
        if (!aindaVale()) return;
        setHouseholds(valid);
        carregadoRef.current = user.uid;
        setCarregadoPara(user.uid);
        setError(null);

        const stored = localStorage.getItem(activeStorageKey(user.uid));
        // Na recarga silenciosa, mantém o caderno próprio que já
        // estava aberto, sem pular de tela no vencimento. Se o
        // principal era compartilhado só por falta de caderno
        // próprio e a pessoa foi liberada, volta para o próprio
        // existente ou recém-criado nesta mesma carga.
        setActiveId((atual) =>
          escolherCadernoAtivo({ valid, uid: user.uid, atual, stored, somenteLeitura })
        );
      } catch (err) {
        if (!aindaVale()) return;
        console.error(err);
        // Mesmo com erro, o carregamento terminou para este usuário:
        // a tela certa é a de erro com recarregar, nunca a de vencido.
        carregadoRef.current = user.uid;
        setCarregadoPara(user.uid);
        setError("Não foi possível carregar seus cadernos.");
      } finally {
        if (aindaVale()) setLoading(false);
      }
    })();
    return () => {
      // Resposta antiga não sobrescreve estado mais novo quando o
      // acesso muda ou a pessoa troca de conta no meio da carga.
      if (tentativaRef.current === tentativa) tentativaRef.current += 1;
    };
  }, [user, somenteLeitura, recarga]);

  const switchHousehold = useCallback(
    (id) => {
      setActiveId(id);
      if (user) localStorage.setItem(activeStorageKey(user.uid), id);
    },
    [user]
  );

  const createHousehold = useCallback(
    async (name) => {
      if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
      if (!user) return;
      const clean = (name || "").trim() || "Novo caderno";
      try {
        const ref = doc(collection(db, "households"));
        await setDoc(ref, {
          ownerId: user.uid,
          name: clean,
          members: [user.uid],
          categories: DEFAULT_CATEGORIES,
          createdAt: Date.now(),
        });
        await setDoc(
          doc(db, "users", user.uid),
          { householdIds: arrayUnion(ref.id) },
          { merge: true }
        );
        const newHousehold = { id: ref.id, name: clean, ownerId: user.uid, members: [user.uid], categories: DEFAULT_CATEGORIES };
        setHouseholds((prev) => [...prev, newHousehold]);
        switchHousehold(ref.id);
        return { ok: true, id: ref.id };
      } catch (err) {
        console.error(err);
        return { ok: false, message: "Não foi possível criar o caderno." };
      }
    },
    [user, switchHousehold, somenteLeitura]
  );

  const joinHousehold = useCallback(
    async (code) => {
      if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
      const codigo = normalizarCodigo(code);
      if (!user || !codigo) return { ok: false, message: "Código vazio." };
      if (codigo.length > 12) {
        return { ok: false, message: "Esse é um código antigo e não vale mais. Peça a quem criou o caderno um convite novo." };
      }
      try {
        const conviteSnap = await getDoc(doc(db, "convites", codigo));
        if (!conviteSnap.exists()) {
          return { ok: false, message: "Convite não encontrado ou cancelado." };
        }
        const convite = conviteSnap.data();
        if (convite.expiraEm?.toMillis && convite.expiraEm.toMillis() < Date.now()) {
          return { ok: false, message: "Esse convite expirou. Peça um novo." };
        }
        const targetId = convite.householdId;
        const targetRef = doc(db, "households", targetId);
        if (!households.some((h) => h.id === targetId)) {
          await updateDoc(targetRef, {
            members: arrayUnion(user.uid),
            convite: codigo,
          });
        }
        const targetSnap = await getDoc(targetRef);
        if (!targetSnap.exists()) {
          return { ok: false, message: "Esse caderno não existe mais." };
        }
        const data = targetSnap.data();
        await setDoc(
          doc(db, "users", user.uid),
          { householdIds: arrayUnion(targetId) },
          { merge: true }
        );
        setHouseholds((prev) => {
          if (prev.some((h) => h.id === targetId)) return prev;
          return [
            ...prev,
            {
              id: targetId,
              name: data.name || "Caderno",
              ownerId: data.ownerId,
              members: data.members || [],
              categories: data.categories || DEFAULT_CATEGORIES,
              regras: data.regras || {},
            },
          ];
        });
        if (data.ownerId === user.uid) {
          switchHousehold(targetId);
          return { ok: true };
        }
        return { ok: true, shared: true, id: targetId };
      } catch (err) {
        console.error(err);
        return { ok: false, message: "Não foi possível entrar com esse convite." };
      }
    },
    [user, households, switchHousehold, somenteLeitura]
  );

  // O dono gera um convite novo para o caderno. Vale por alguns dias.
  const criarConvite = useCallback(
    async (id) => {
      if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
      const target = households.find((h) => h.id === id);
      if (!user || !target || target.ownerId !== user.uid) return { ok: false, message: "Só quem criou o caderno pode convidar." };
      const expira = Date.now() + DIAS_CONVITE * 24 * 60 * 60 * 1000;
      try {
        const codigo = gerarCodigo();
        await setDoc(doc(db, "convites", codigo), {
          householdId: id,
          householdName: target.name || "Caderno",
          criadoPor: user.uid,
          criadoEm: Timestamp.now(),
          expiraEm: Timestamp.fromMillis(expira),
        });
        return { ok: true, codigo, expiraEm: expira };
      } catch (err) {
        console.error(err);
        return { ok: false, message: "Não foi possível gerar o convite." };
      }
    },
    [user, households, somenteLeitura]
  );

  const cancelarConvite = useCallback(async (codigo) => {
    if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
    try {
      await deleteDoc(doc(db, "convites", codigo));
      return { ok: true };
    } catch (err) {
      console.error(err);
      return { ok: false, message: "Não foi possível cancelar o convite." };
    }
  }, [somenteLeitura]);

  const renameHousehold = useCallback(async (id, name) => {
    if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
    if (!households.some((h) => h.id === id && h.ownerId === user?.uid)) return { ok: false, message: "Só quem criou o caderno pode renomear." };
    const clean = (name || "").trim();
    if (!clean) return { ok: false, message: "Informe o novo nome do caderno." };
    try {
      await updateDoc(doc(db, "households", id), { name: clean });
      setHouseholds((prev) => prev.map((h) => (h.id === id ? { ...h, name: clean } : h)));
      return { ok: true };
    } catch (err) {
      console.error(err);
      return { ok: false, message: "Não foi possível renomear o caderno. O nome anterior continua valendo." };
    }
  }, [somenteLeitura, households, user]);

  // Tira o caderno da lista local e escolhe outro como ativo.
  const dropLocal = useCallback(
    (id) => {
      const rest = households.filter((h) => h.id !== id);
      setHouseholds(rest);
      if (activeId === id) {
        const next = rest.find((h) => h.ownerId === user?.uid)?.id || null;
        setActiveId(next);
        if (user && next) localStorage.setItem(activeStorageKey(user.uid), next);
      }
    },
    [households, activeId, user]
  );

  // Exclui o caderno com todos os lançamentos e cartões. Só o dono pode.
  const deleteHousehold = useCallback(
    async (id) => {
      if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
      const target = households.find((h) => h.id === id);
      if (!user || !target) return { ok: false, message: "Caderno não encontrado." };
      if (target.ownerId !== user.uid) return { ok: false, message: "Só quem criou o caderno pode excluir." };
      if (households.filter((h) => h.ownerId === user.uid).length <= 1) return { ok: false, message: "Você precisa ter pelo menos um caderno seu." };
      try {
        for (const sub of ["lancamentos", "dividas"]) {
          const snap = await getDocs(collection(db, "households", id, sub));
          await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
        }
        await deleteDoc(doc(db, "households", id));
        await setDoc(doc(db, "users", user.uid), { householdIds: arrayRemove(id) }, { merge: true });
        dropLocal(id);
        return { ok: true };
      } catch (err) {
        console.error(err);
        return { ok: false, message: "Não foi possível excluir o caderno." };
      }
    },
    [user, households, dropLocal, somenteLeitura]
  );

  // Sai de um caderno compartilhado. Os lançamentos continuam lá para os outros.
  const leaveHousehold = useCallback(
    async (id) => {
      if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
      const target = households.find((h) => h.id === id);
      if (!user || !target) return { ok: false, message: "Caderno não encontrado." };
      if (target.ownerId === user.uid) return { ok: false, message: "Quem criou o caderno não pode sair dele. Exclua o caderno se não precisar mais." };
      try {
        // A lista de cadernos da pessoa vem do documento dela, então tirar o
        // caderno dali já basta para ele sumir. Tirar a pessoa dos membros do
        // caderno é um extra: as regras do Firebase podem não deixar, porque o
        // caderno é de outra conta, e isso não deve impedir a saída.
        await setDoc(doc(db, "users", user.uid), { householdIds: arrayRemove(id) }, { merge: true });
        try {
          await updateDoc(doc(db, "households", id), { members: arrayRemove(user.uid) });
        } catch (err) {
          console.warn("Não foi possível tirar a pessoa da lista de membros do caderno:", err);
        }
        dropLocal(id);
        return { ok: true };
      } catch (err) {
        console.error(err);
        return { ok: false, message: "Não foi possível sair do caderno." };
      }
    },
    [user, households, dropLocal, somenteLeitura]
  );

  // O dono tira outra pessoa do caderno.
  const removeMember = useCallback(
    async (id, uid) => {
      if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
      const target = households.find((h) => h.id === id);
      if (!user || !target || target.ownerId !== user.uid || uid === user.uid) return { ok: false };
      try {
        await updateDoc(doc(db, "households", id), { members: arrayRemove(uid) });
        setHouseholds((prev) =>
          prev.map((h) => (h.id === id ? { ...h, members: h.members.filter((m) => m !== uid) } : h))
        );
        return { ok: true };
      } catch (err) {
        console.error(err);
        return { ok: false, message: "Não foi possível remover a pessoa." };
      }
    },
    [user, households, somenteLeitura]
  );

  const addCategory = useCallback(
    async (name) => {
      if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
      const clean = name.trim();
      const active = households.find((h) => h.id === activeId);
      if (!clean || !active || active.ownerId !== user?.uid) return { ok: false, message: "Não foi possível adicionar a categoria neste caderno." };
      if (active.categories.some((c) => c.toLowerCase() === clean.toLowerCase())) return { ok: true, jaExistia: true };
      try {
        await updateDoc(doc(db, "households", activeId), {
          categories: arrayUnion(clean),
        });
        setHouseholds((prev) =>
          prev.map((h) => (h.id === activeId ? { ...h, categories: [...h.categories, clean] } : h))
        );
        return { ok: true };
      } catch (err) {
        console.error(err);
        return { ok: false, message: "Não foi possível salvar a categoria. Ela não foi adicionada." };
      }
    },
    [households, activeId, somenteLeitura, user]
  );

  // Regra de categoria: "posto ipiranga" -> Transporte. Fica no caderno.
  const saveRule = useCallback(
    async (chave, categoria) => {
      if (somenteLeitura) return { ok: false, message: "Modo só leitura: escolha um plano ou resgate um código para voltar a alterar o caderno." };
      if (!activeId || !chave || !categoria) return { ok: false, message: "Não foi possível salvar a regra de categoria." };
      if (!households.some((h) => h.id === activeId && h.ownerId === user?.uid)) return { ok: false, message: "Não foi possível salvar a regra neste caderno." };
      try {
        await updateDoc(doc(db, "households", activeId), new FieldPath("regras", chave), categoria);
        setHouseholds((prev) =>
          prev.map((h) => (h.id === activeId ? { ...h, regras: { ...(h.regras || {}), [chave]: categoria } } : h))
        );
        return { ok: true };
      } catch (err) {
        console.error(err);
        return { ok: false, message: "Não foi possível salvar a regra de categoria. Ela não foi gravada." };
      }
    },
    [activeId, somenteLeitura, households, user]
  );

  const active = households.find((h) => h.id === activeId);
  const own = households.filter((h) => h.ownerId === user?.uid);
  const shared = households.filter((h) => h.ownerId !== user?.uid);

  return {
    householdId: activeId,
    households: own,
    sharedHouseholds: shared,
    members: active?.members || [],
    categories: active?.categories || DEFAULT_CATEGORIES,
    regras: active?.regras || {},
    saveRule,
    loading,
    carregado: Boolean(user && carregadoPara === user.uid),
    error,
    recarregar,
    switchHousehold,
    createHousehold,
    renameHousehold,
    joinHousehold,
    criarConvite,
    cancelarConvite,
    deleteHousehold,
    leaveHousehold,
    removeMember,
    addCategory,
  };
}
