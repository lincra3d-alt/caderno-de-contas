import React from "react";
import { LifeBuoy, Lock, LogOut, Wallet } from "lucide-react";
import { signOutUser } from "../firebase";
import { EMAIL_SUPORTE, formatarData } from "../lib/assinatura";
import { globalStyle, theme } from "../lib/theme";
import PlanosPagamento from "./PlanosPagamento";
import { VersaoRodape } from "./SobreApp";

// Tela de quem não pode abrir o caderno. Cada estado tem texto
// próprio e verdadeiro: bloqueado não vê dados e código não
// desbloqueia; vencido sem caderno próprio não tem o que ver em
// modo só leitura; falha ao conferir a assinatura e assinatura
// excluída com o app aberto não prometem leitura que não existe.
export default function AssinaturaVencida({ user, assinante, status, error, semCaderno = false, erroCarregamento = false, onRecarregar, onCodigoResgatado }) {
  const bloqueado = status === "bloqueado";
  const restrito = status === "restrito";
  const semCadastro = status === "sem-cadastro";
  const falha = Boolean(error) && !bloqueado && !semCaderno && !erroCarregamento;
  const vencidoSemCaderno = semCaderno && status === "vencido";
  const titulo = erroCarregamento
    ? "Não foi possível carregar seus cadernos"
    : restrito
    ? "Esta página é só para o administrador"
    : bloqueado
    ? "Seu acesso está bloqueado"
    : falha
      ? "Não foi possível conferir sua assinatura"
      : semCadastro
        ? "Sua assinatura não foi encontrada"
        : vencidoSemCaderno
          ? "Seu período de acesso terminou"
          : "Seu período de acesso terminou";
  const texto = erroCarregamento
    ? "Aconteceu uma falha ao carregar seus cadernos, então eles não abriram agora. Isso não quer dizer que seu acesso terminou e não é preciso pagar de novo. Seus dados continuam guardados. Toque em recarregar para tentar outra vez e, se continuar, fale com o suporte."
    : restrito
    ? "Sua conta não tem acesso ao painel do administrador. Volte para o seu caderno ou fale com o suporte se isso não era esperado."
    : bloqueado
    ? "Conta bloqueada só o suporte regulariza. Código de liberação é para acesso vencido e não desbloqueia esta conta. Seus dados continuam guardados."
    : falha
      ? "Aconteceu uma falha ao conferir sua assinatura, então o caderno não abriu agora. Seus dados continuam guardados. Recarregue a página para tentar de novo e, se continuar, fale com o suporte."
      : semCadastro
        ? "Não encontramos uma assinatura ativa para esta conta. Ela pode ter sido excluída pelo suporte. Saia e entre de novo para começar um cadastro novo, ou fale com o suporte se isso não era esperado."
        : vencidoSemCaderno
          ? "Seu acesso terminou e não há um caderno disponível para abrir em modo só leitura nesta conta. Escolha um plano e pague via Pix, ou resgate um código de liberação, para criar seu caderno e começar a lançar."
          : semCaderno
            ? "Não há um caderno disponível para abrir nesta conta agora. Recarregue para tentar de novo e, se continuar, fale com o suporte."
            : "Seus dados continuam guardados. Para voltar a lançar, escolha um plano e pague via Pix, ou resgate um código de liberação.";
  const mostrarPlanos = !bloqueado && !restrito && !falha && !semCadastro && !erroCarregamento && !(semCaderno && status !== "vencido");

  return (
    <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", color: "var(--ink)", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif", padding: "32px 18px 40px" }}>
      <style>{globalStyle}</style>
      <main style={{ maxWidth: 680, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
          <span style={{ width: 42, height: 42, borderRadius: 12, background: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <Wallet size={21} color="#fff" />
          </span>
          <strong style={{ fontSize: 18 }}>Caderno de Contas</strong>
        </div>

        <section className="cdc-card" style={{ padding: "34px 30px", borderRadius: 20 }}>
          <span style={{ width: 52, height: 52, borderRadius: 15, background: "var(--expense-soft)", color: "var(--expense)", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
            <Lock size={25} />
          </span>
          <h1 style={{ fontSize: 30, lineHeight: 1.15, letterSpacing: "-0.025em", margin: "0 0 12px" }}>
            {titulo}
          </h1>
          <p style={{ color: "var(--ink-soft)", fontSize: 16, lineHeight: 1.65, margin: "0 0 8px" }}>
            {texto}
          </p>
          {(assinante?.pagoAte || assinante?.testeAte) && !bloqueado && !erroCarregamento && (
            <p style={{ color: "var(--ink-faint)", fontSize: 13, margin: "0 0 24px" }}>
              {assinante?.pagoAte
                ? `Acesso encerrado em ${formatarData(assinante.pagoAte)}`
                : `Teste encerrado em ${formatarData(assinante.testeAte)}`}{" "}
              · conta {user?.email}
            </p>
          )}
          {error && !falha && !erroCarregamento && <p style={{ color: "var(--expense)", fontSize: 14 }}>{error}</p>}

          {mostrarPlanos && (
            <div style={{ marginTop: 24 }}>
              <PlanosPagamento user={user} assinante={assinante} mostrarCodigo onCodigoResgatado={onCodigoResgatado} />
            </div>
          )}
          {(falha || semCadastro || erroCarregamento || (semCaderno && status !== "vencido")) && (
            <div style={{ marginTop: 24 }}>
              <button type="button" className="cdc-btn-primary" onClick={() => (onRecarregar ? onRecarregar() : window.location.reload())} style={{ padding: "10px 16px", fontWeight: 700 }}>
                Recarregar
              </button>
            </div>
          )}
          {bloqueado && (
            <p style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.6, margin: "14px 0 0" }}>
              <LifeBuoy size={16} color="var(--teal)" style={{ flexShrink: 0 }} />
              <span>
                Fale com o suporte em{" "}
                <a href={`mailto:${EMAIL_SUPORTE}`} style={{ color: "var(--teal)", fontWeight: 700 }}>
                  {EMAIL_SUPORTE}
                </a>{" "}
                para entender o motivo do bloqueio e regularizar o acesso.
              </span>
            </p>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24, alignItems: "center" }}>
            <a
              href={`mailto:${EMAIL_SUPORTE}`}
              className="cdc-badge"
              style={{ fontSize: 12, padding: "7px 10px", color: "var(--ink-soft)", textDecoration: "none" }}
            >
              Suporte: {EMAIL_SUPORTE}
            </a>
            <button type="button" className="cdc-btn-ghost" onClick={signOutUser} style={{ marginLeft: "auto" }}>
              <LogOut size={16} /> Sair
            </button>
          </div>
          <p style={{ color: "var(--ink-faint)", fontSize: 12, margin: "18px 0 0" }}>
            <VersaoRodape />
          </p>
        </section>
      </main>
    </div>
  );
}
