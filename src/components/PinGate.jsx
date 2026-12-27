import React, { useState } from "react";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { signOutUser } from "../firebase";
import {
  buscarPin,
  conferirPin,
  marcarDesbloqueado,
  pinValido,
  reautenticarGoogle,
  removerPin,
  salvarPin,
} from "../lib/pin";
import { globalStyle, theme } from "../lib/theme";
import { useConfirmacao } from "./ConfirmDialog";

const AVISO = "O PIN protege o acesso pelo app neste aparelho. Sua conta Google continua sendo a chave principal da conta, então cuide bem dela também.";

function CampoPin({ valor, onChange, placeholder, autoFocus }) {
  return (
    <input
      className="cdc-input"
      type="password"
      inputMode="numeric"
      autoComplete="off"
      maxLength={6}
      autoFocus={autoFocus}
      value={valor}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
      placeholder={placeholder}
      style={{ textAlign: "center", fontSize: 22, letterSpacing: "0.45em", padding: "14px 12px" }}
    />
  );
}

// Tela cheia: cadastro obrigatório do admin, desbloqueio e recuperação.
// O modo é derivado do registro atual, nunca congelado na abertura: se a
// leitura do PIN terminar depois da tela abrir e já existir PIN, a tela
// vira desbloqueio. Cadastro sem saber o PIN antigo só após a recuperação
// com reautenticação Google.
export default function PinGate({ user, admin, registro, modoInicial, erroLeitura, onTentarDeNovo, onPronto }) {
  const [recuperando, setRecuperando] = useState(false);
  const [pin, setPin] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const temPin = Boolean(registro?.hash);
  const cadastrando = recuperando || (!temPin && modoInicial === "cadastrar");

  async function cadastrar(e) {
    e.preventDefault();
    setErro(null);
    if (temPin && !recuperando) return setErro("Você já tem um PIN. Digite o PIN atual para desbloquear.");
    if (!pinValido(pin)) return setErro("O PIN precisa ter exatamente 6 dígitos.");
    if (pin !== confirmacao) return setErro("A confirmação não bate com o PIN.");
    setOcupado(true);
    try {
      await salvarPin(user.uid, pin);
      onPronto();
    } catch (err) {
      console.error(err);
      setErro("Não foi possível salvar o PIN. Confira as regras do Firestore.");
    } finally { setOcupado(false); }
  }

  async function desbloquear(e) {
    e.preventDefault();
    setErro(null);
    if (!pinValido(pin)) return setErro("Digite os 6 dígitos do seu PIN.");
    setOcupado(true);
    try {
      if (await conferirPin(user.uid, pin, registro)) {
        marcarDesbloqueado(user.uid);
        onPronto();
      } else {
        setErro("PIN incorreto. Tente de novo.");
        setPin("");
      }
    } catch (err) {
      console.error(err);
      setErro("Não foi possível conferir seu PIN agora. Tente de novo.");
    } finally { setOcupado(false); }
  }

  async function esqueci() {
    setErro(null);
    setOcupado(true);
    try {
      await reautenticarGoogle();
      setPin(""); setConfirmacao("");
      setRecuperando(true);
    } catch (err) {
      console.error(err);
      setErro("Não foi possível confirmar sua conta Google. Tente de novo.");
    } finally { setOcupado(false); }
  }

  async function tentarDeNovo() {
    setOcupado(true);
    try { await onTentarDeNovo?.(); } finally { setOcupado(false); }
  }

  // Erro ao ler o PIN (ex.: regras do Firestore ainda não publicadas):
  // bloqueia com mensagem clara e nova tentativa. Não pede PIN, não diz
  // "PIN incorreto" e não libera acesso.
  if (erroLeitura) {
    return (
      <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", color: "var(--ink)", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif", padding: "32px 18px" }}>
        <style>{globalStyle}</style>
        <main style={{ maxWidth: 460, margin: "6vh auto 0" }}>
          <section className="cdc-card" style={{ padding: "34px 30px", borderRadius: 20 }}>
            <span style={{ width: 52, height: 52, borderRadius: 15, background: "var(--teal-soft)", color: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
              <ShieldCheck size={25} />
            </span>
            <h1 style={{ fontSize: 26, letterSpacing: "-0.02em", margin: "0 0 10px" }}>
              Não foi possível conferir seu PIN
            </h1>
            <p style={{ color: "var(--ink-soft)", fontSize: 15, lineHeight: 1.65, margin: "0 0 20px" }}>
              {erroLeitura}
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="cdc-btn-primary" disabled={ocupado} onClick={tentarDeNovo} style={{ padding: "13px 16px", fontSize: 15, fontWeight: 700 }}>
                <KeyRound size={16} /> {ocupado ? "Tentando..." : "Tentar de novo"}
              </button>
              <button type="button" className="cdc-btn-ghost" onClick={signOutUser} style={{ marginLeft: "auto" }}>
                <LogOut size={16} /> Sair
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", color: "var(--ink)", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif", padding: "32px 18px" }}>
      <style>{globalStyle}</style>
      <main style={{ maxWidth: 460, margin: "6vh auto 0" }}>
        <section className="cdc-card" style={{ padding: "34px 30px", borderRadius: 20 }}>
          <span style={{ width: 52, height: 52, borderRadius: 15, background: "var(--teal-soft)", color: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
            <ShieldCheck size={25} />
          </span>
          <h1 style={{ fontSize: 26, letterSpacing: "-0.02em", margin: "0 0 10px" }}>
            {cadastrando ? "Cadastre seu PIN" : "Digite seu PIN"}
          </h1>
          <p style={{ color: "var(--ink-soft)", fontSize: 15, lineHeight: 1.65, margin: "0 0 20px" }}>
            {cadastrando
              ? admin
                ? "Como administrador, você precisa de um PIN de 6 dígitos. Ele será pedido toda vez que abrir o painel."
                : "Escolha um PIN de 6 dígitos para proteger o acesso ao seu caderno."
              : `Conta ${user?.email}. Digite seu PIN de 6 dígitos para continuar.`}
          </p>
          <form onSubmit={cadastrando ? cadastrar : desbloquear} style={{ display: "grid", gap: 12 }}>
            <CampoPin valor={pin} onChange={setPin} placeholder="••••••" autoFocus />
            {cadastrando && <CampoPin valor={confirmacao} onChange={setConfirmacao} placeholder="confirme" />}
            {erro && <p style={{ color: "var(--expense)", fontSize: 14, margin: 0 }}>{erro}</p>}
            <button type="submit" className="cdc-btn-primary" disabled={ocupado} style={{ padding: "13px 16px", fontSize: 15, fontWeight: 700 }}>
              <KeyRound size={16} /> {ocupado ? "Aguarde..." : cadastrando ? "Salvar PIN e entrar" : "Desbloquear"}
            </button>
          </form>
          {cadastrando && <p style={{ color: "var(--ink-faint)", fontSize: 13, lineHeight: 1.6, margin: "18px 0 0" }}>{AVISO}</p>}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 22 }}>
            {!cadastrando && (
              <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={esqueci}>Esqueci meu PIN</button>
            )}
            <button type="button" className="cdc-btn-ghost" onClick={signOutUser} style={{ marginLeft: "auto" }}>
              <LogOut size={16} /> Sair
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

// Formulário de cadastrar, trocar e remover o PIN. Usado pelo convite
// (PinBanner) e pelas configurações (PinSettings), para o comportamento
// ser o mesmo nos dois lugares. Quem já tem PIN precisa digitar o PIN
// atual para trocar ou remover: PIN atual errado não troca nem remove.
// A conferência busca o registro na hora, para não usar estado velho.
// Administrador troca (com o PIN atual), mas não remove: para ele o
// PIN é obrigatório. Quem esqueceu usa a recuperação com reautenticação
// Google na tela de desbloqueio.
function GerenciarPin({ user, temPin, admin, onMudou, onFechar }) {
  const [pinAtual, setPinAtual] = useState("");
  const [pin, setPin] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, elementoConfirmacao] = useConfirmacao();

  // Retorna true só se o PIN atual digitado confere. Sem PIN cadastrado,
  // não há o que conferir (cadastro inicial).
  async function conferirAtual() {
    if (!temPin) return true;
    if (!pinValido(pinAtual)) {
      setErro("Digite seu PIN atual de 6 dígitos para continuar.");
      return false;
    }
    const registro = await buscarPin(user.uid);
    if (!registro?.hash) {
      setErro("Não foi possível conferir seu PIN atual. Tente de novo.");
      return false;
    }
    if (!(await conferirPin(user.uid, pinAtual, registro))) {
      setErro("PIN atual incorreto. Nada foi alterado.");
      setPinAtual("");
      return false;
    }
    return true;
  }

  async function salvar(e) {
    e.preventDefault();
    setErro(null);
    if (!pinValido(pin)) return setErro("O PIN precisa ter exatamente 6 dígitos.");
    if (pin !== confirmacao) return setErro("A confirmação não bate com o PIN.");
    setOcupado(true);
    try {
      if (!(await conferirAtual())) return;
      await salvarPin(user.uid, pin);
      setPinAtual(""); setPin(""); setConfirmacao("");
      onMudou?.(temPin ? "trocado" : "cadastrado");
      onFechar?.();
    } catch (err) {
      console.error(err);
      setErro("Não foi possível salvar o PIN.");
    } finally { setOcupado(false); }
  }

  async function remover() {
    const ok = await confirmar({ titulo: "Remover PIN", mensagem: "Você está removendo o PIN de segurança. O caderno passa a abrir sem pedir o PIN neste aparelho. Você pode cadastrar um novo PIN depois, nas configurações.", textoConfirmar: "Remover PIN", perigo: true });
    if (!ok) return;
    setErro(null);
    setOcupado(true);
    try {
      if (!(await conferirAtual())) return;
      await removerPin(user.uid);
      setPinAtual("");
      onMudou?.("removido");
      onFechar?.();
    } catch (err) {
      console.error(err);
      setErro("Não foi possível remover o PIN.");
    } finally { setOcupado(false); }
  }

  return (
    <form onSubmit={salvar} style={{ display: "grid", gap: 10, marginTop: 14 }}>
      {temPin && <CampoPin valor={pinAtual} onChange={setPinAtual} placeholder="PIN atual" autoFocus />}
      <CampoPin valor={pin} onChange={setPin} placeholder="novo PIN" autoFocus={!temPin} />
      <CampoPin valor={confirmacao} onChange={setConfirmacao} placeholder="confirme" />
      <p style={{ color: "var(--ink-faint)", fontSize: 12, lineHeight: 1.55, margin: 0 }}>{AVISO}</p>
      {erro && <p style={{ color: "var(--expense)", fontSize: 13, margin: 0 }}>{erro}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="submit" className="cdc-btn-primary" disabled={ocupado} style={{ padding: "10px 14px", fontWeight: 700 }}>
          {temPin ? "Trocar PIN" : "Cadastrar PIN"}
        </button>
        {temPin && !admin && (
          <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={remover} style={{ color: "var(--expense)" }}>Remover PIN</button>
        )}
        <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={onFechar}>Cancelar</button>
      </div>
      {elementoConfirmacao}
    </form>
  );
}

// PIN nas configurações: cadastrar, trocar ou remover quando quiser,
// mesmo depois de dispensar o convite com "Agora não".
export function PinSettings({ user, temPin, admin, onMudou }) {
  const [aberto, setAberto] = useState(false);
  const [aviso, setAviso] = useState(null);

  function mudou(acao) {
    setAviso(
      acao === "removido"
        ? "PIN removido. O caderno não pede mais PIN ao abrir."
        : acao === "trocado"
          ? "PIN trocado com sucesso."
          : "PIN cadastrado. Ele será pedido ao abrir o caderno."
    );
    onMudou?.(acao);
  }

  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: "14px 16px", background: "var(--surface)" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <ShieldCheck size={20} color="var(--teal)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ flex: "1 1 240px", minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            PIN de segurança{temPin ? " ativo" : ""}
          </div>
          <div style={{ fontSize: 13, color: "var(--ink-soft)", lineHeight: 1.55, marginTop: 2 }}>
            {admin
              ? "Como administrador, o PIN é obrigatório e é pedido ao abrir o painel. Para trocar, informe o PIN atual."
              : temPin
                ? "Seu caderno pede o PIN de 6 dígitos ao abrir. Para trocar ou remover, informe o PIN atual."
                : "Um PIN de 6 dígitos protege o acesso ao seu caderno neste aparelho. Cadastre quando quiser, aqui nas configurações."}
          </div>
          {aviso && <div style={{ fontSize: 13, color: "var(--income)", fontWeight: 600, marginTop: 6 }}>{aviso}</div>}
        </div>
        {!aberto && (
          <button type="button" className="cdc-btn-ghost" onClick={() => { setAviso(null); setAberto(true); }} style={{ flexShrink: 0 }}>
            {temPin ? "Trocar PIN" : "Cadastrar PIN"}
          </button>
        )}
      </div>
      {aberto && (
        <GerenciarPin
          user={user}
          temPin={temPin}
          admin={admin}
          onMudou={mudou}
          onFechar={() => setAberto(false)}
        />
      )}
    </div>
  );
}

// Convite discreto + gerenciamento do PIN opcional do usuário comum.
// Dispensar com "Agora não" só esconde o convite nesta sessão: o PIN
// continua disponível nas configurações.
export function PinBanner({ user, temPin, onMudou }) {
  const [aberto, setAberto] = useState(false);
  const [dispensado, setDispensado] = useState(() => {
    try { return sessionStorage.getItem("cdc-pin-convite") === "1"; } catch { return false; }
  });

  if (dispensado && !aberto) return null;

  return (
    <div style={{ ...theme, position: "fixed", right: 16, bottom: 16, zIndex: 60, maxWidth: 360, width: "calc(100vw - 32px)" }}>
      <div className="cdc-card" style={{ padding: 16, borderRadius: 16, boxShadow: "0 12px 32px rgba(26,35,50,0.18)" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <ShieldCheck size={20} color="var(--teal)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 14, lineHeight: 1.55 }}>
            <strong>{temPin ? "PIN de segurança ativo" : "Deseja aumentar sua segurança? Cadastre seu PIN"}</strong>
            <div style={{ color: "var(--ink-soft)", marginTop: 2 }}>
              {temPin
                ? "Seu caderno pede o PIN ao abrir. Para trocar ou remover, informe o PIN atual, aqui ou nas configurações."
                : "Um PIN de 6 dígitos protege o acesso ao seu caderno neste aparelho. Se deixar para depois, ele fica nas configurações."}
            </div>
          </div>
        </div>
        {aberto ? (
          <GerenciarPin user={user} temPin={temPin} onMudou={onMudou} onFechar={() => setAberto(false)} />
        ) : (
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button type="button" className="cdc-btn-primary" onClick={() => setAberto(true)} style={{ padding: "9px 14px", fontWeight: 700 }}>
              {temPin ? "Gerenciar PIN" : "Cadastrar PIN"}
            </button>
            <button
              type="button"
              className="cdc-btn-ghost"
              onClick={() => { try { sessionStorage.setItem("cdc-pin-convite", "1"); } catch { /* ok */ } setDispensado(true); }}
            >
              Agora não
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
