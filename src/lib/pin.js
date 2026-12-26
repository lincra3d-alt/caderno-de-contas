// PIN de 6 dígitos: guardado só como hash SHA-256 com salt do uid.
// O PIN protege o acesso pelo app nesta sessão; a conta Google continua
// sendo a chave principal da conta.
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { GoogleAuthProvider, reauthenticateWithPopup } from "firebase/auth";
import { auth, db } from "../firebase";

const CHAVE_SESSAO = "cdc-pin-desbloqueado";

export function pinValido(pin) {
  return /^\d{6}$/.test(String(pin || ""));
}

export async function hashPin(uid, pin) {
  const dados = new TextEncoder().encode(`${uid}:${pin}`);
  const buffer = await crypto.subtle.digest("SHA-256", dados);
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function buscarPin(uid) {
  const snap = await getDoc(doc(db, "pins", uid));
  return snap.exists() ? snap.data() : null;
}

export async function salvarPin(uid, pin) {
  await setDoc(doc(db, "pins", uid), {
    hash: await hashPin(uid, pin),
    atualizadoEm: serverTimestamp(),
  });
  marcarDesbloqueado(uid);
}

export async function removerPin(uid) {
  await deleteDoc(doc(db, "pins", uid));
  sessionStorage.removeItem(CHAVE_SESSAO);
}

export async function conferirPin(uid, pin, registro) {
  if (!registro?.hash) return false;
  return (await hashPin(uid, pin)) === registro.hash;
}

export function marcarDesbloqueado(uid) {
  try { sessionStorage.setItem(CHAVE_SESSAO, uid); } catch { /* sessão indisponível */ }
}

export function sessaoDesbloqueada(uid) {
  try { return sessionStorage.getItem(CHAVE_SESSAO) === uid; } catch { return false; }
}

export async function reautenticarGoogle() {
  if (!auth.currentUser) throw new Error("sem-usuario");
  await reauthenticateWithPopup(auth.currentUser, new GoogleAuthProvider());
}
