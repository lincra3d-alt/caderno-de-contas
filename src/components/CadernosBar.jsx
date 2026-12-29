import React, { useState, useEffect } from "react";
import { Plus, Trash2, LogOut, Users, Copy, Check, BookOpen, Pencil, Settings, Download, UserMinus, Eye, X, Wallet, Upload, MessageCircleQuestion, ShieldCheck } from "lucide-react";
import HelpDialog from "./HelpDialog";
import { PlanoAtual } from "./AssinaturaBanner";
import { SobreApp } from "./SobreApp";
import { PinSettings } from "./PinGate";
import { signOutUser } from "../firebase";
import { ehAdmin } from "../lib/assinatura";
import { useConfirmacao } from "./ConfirmDialog";
import { TEXTO_NADA_SALVO_SOMENTE_LEITURA, barrarEnvioSomenteLeitura, useSomenteLeitura } from "./SomenteLeitura";
import { useAvisosGravacao } from "./AvisosGravacao";

function exportarCSV(caderno, entries, cartoes) {
  const nomeCartao = Object.fromEntries(cartoes.map((c) => [c.id, c.nome]));
  const esc = (v) => {
    const t = String(v ?? "");
    return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const linhas = [
    ["Data", "Descrição", "Categoria", "Tipo", "Valor", "Situação", "Cartão", "Lançado por"],
    ...[...entries]
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
      .map((e) => [
        e.date ? e.date.split("-").reverse().join("/") : "",
        e.desc || "",
        e.category || "",
        e.type === "receita" ? "Receita" : "Despesa",
        Number(e.amount || 0).toFixed(2).replace(".", ","),
        e.status === "pendente" ? "Pendente" : "Paga",
        e.cardId ? nomeCartao[e.cardId] || "" : "",
        e.authorName || "",
      ]),
  ];
  const csv = "﻿" + linhas.map((l) => l.map(esc).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  const nomeArquivo = (caderno.name || "").replace(/[\\/:*?"<>|]+/g, "").trim() || "caderno";
  a.download = `${nomeArquivo}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function Dialog({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <div className="cdc-dialog-head">
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>{title}</div>
            {subtitle && <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>{subtitle}</div>}
          </div>
          <button onClick={onClose} className="cdc-icon-btn" aria-label="Fechar" style={{ border: "none" }}>
            <X size={18} />
          </button>
        </div>
        <div className="cdc-dialog-body">{children}</div>
      </div>
    </div>
  );
}

// Barra lateral: marca, cadernos, compartilhados, menu das seções e usuário.
// As janelas de pessoas e de configurações do caderno também moram aqui.
export default function CadernosBar({
  user,
  householdId,
  households,
  switchHousehold,
  createHousehold,
  renameHousehold,
  members,
  joinHousehold,
  criarConvite,
  cancelarConvite,
  deleteHousehold,
  leaveHousehold,
  removeMember,
  profiles,
  entries,
  cartoes,
  sharedHouseholds = [],
  openSharedId,
  onOpenShared,
  navItems = [],
  aba,
  onTab,
  onImportar,
  mobileOpen,
  onCloseMobile,
  assinatura,
  temPin,
  onPinMudou,
}) {
  const [panel, setPanel] = useState(null);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [joinMsg, setJoinMsg] = useState(null);
  const [joining, setJoining] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [optMsg, setOptMsg] = useState(null);
  const [convite, setConvite] = useState(null); // { codigo, expiraEm, householdId }
  const [gerando, setGerando] = useState(false);
  const [confirmar, elementoConfirmacao] = useConfirmacao();
  const somenteLeitura = useSomenteLeitura();
  const { registrarErroGravacao, registrarSucessoGravacao } = useAvisosGravacao();

  function registrarResultado(resultado, mensagemPadrao) {
    if (resultado?.ok) registrarSucessoGravacao();
    else registrarErroGravacao(resultado?.message || mensagemPadrao);
  }

  // O ativo pode ser compartilhado quando a pessoa vencida só tem
  // caderno de outra pessoa. Nome, membros, configurações e
  // exportação precisam reconhecê-lo, sem liberar ação de dono.
  const active = [...households, ...sharedHouseholds].find((h) => h.id === householdId);
  const isOwner = active?.ownerId === user.uid;
  const ownerName = active && !isOwner ? profiles[active.ownerId]?.name : null;
  const isLast = households.length <= 1;
  const consultando = Boolean(openSharedId);

  function abrir(name) {
    setOptMsg(null);
    setJoinMsg(null);
    setPanel(name);
    onCloseMobile?.();
  }

  const conviteAtual = convite && convite.householdId === householdId ? convite : null;

  async function handleGerarConvite() {
    if (somenteLeitura) return;
    setGerando(true);
    setOptMsg(null);
    const r = await criarConvite(householdId);
    registrarResultado(r, "Não foi possível gerar o convite.");
    setGerando(false);
    if (r.ok) setConvite({ codigo: r.codigo, expiraEm: r.expiraEm, householdId });
    else setOptMsg({ ok: false, text: r.message });
  }

  async function handleCancelarConvite() {
    if (somenteLeitura) return;
    if (!conviteAtual) return;
    const ok = await confirmar({ titulo: "Cancelar convite", mensagem: "Você está cancelando o convite deste caderno. Esse código deixa de funcionar e quem recebeu não consegue mais entrar com ele.", textoConfirmar: "Cancelar convite", perigo: true });
    if (!ok) return;
    const r = await cancelarConvite(conviteAtual.codigo);
    registrarResultado(r, "Não foi possível cancelar o convite.");
    if (r.ok) {
      setConvite(null);
      setOptMsg({ ok: true, text: "Convite cancelado. Esse código não funciona mais." });
    } else setOptMsg({ ok: false, text: r.message });
  }

  async function handleCopy() {
    if (!conviteAtual) return;
    try {
      await navigator.clipboard.writeText(conviteAtual.codigo);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }

  async function handleJoin(e) {
    if (barrarEnvioSomenteLeitura(e, somenteLeitura, () => setJoinMsg({ ok: false, text: TEXTO_NADA_SALVO_SOMENTE_LEITURA }))) return;
    setJoining(true);
    setJoinMsg(null);
    const result = await joinHousehold(code);
    registrarResultado(result, "Não foi possível entrar no caderno.");
    setJoining(false);
    if (result.ok) {
      setCode("");
      if (result.shared) {
        setPanel(null);
        onOpenShared?.(result.id);
      } else {
        setJoinMsg({ ok: true, text: "Você entrou no caderno!" });
      }
    } else {
      setJoinMsg({ ok: false, text: result.message });
    }
  }

  async function handleCreate() {
    if (somenteLeitura) return;
    const name = window.prompt("Nome do novo caderno (ex: Pessoal, Casa, Viagem):", "Meu caderno pessoal");
    if (name === null) return;
    setCreating(true);
    setOptMsg(null);
    const resultado = await createHousehold(name);
    setCreating(false);
    registrarResultado(resultado, "Não foi possível criar o caderno.");
    if (!resultado?.ok) {
      setOptMsg({ ok: false, text: resultado?.message || "Não foi possível criar o caderno." });
      return;
    }
    onOpenShared?.(null);
    onCloseMobile?.();
  }

  async function handleRename() {
    if (somenteLeitura) return;
    if (!active || !isOwner) return;
    const name = window.prompt("Novo nome do caderno:", active.name);
    if (name === null || !name.trim()) return;
    setOptMsg(null);
    const resultado = await renameHousehold(active.id, name);
    registrarResultado(resultado, "Não foi possível renomear o caderno.");
    if (!resultado?.ok) setOptMsg({ ok: false, text: resultado?.message || "Não foi possível renomear o caderno." });
  }

  function handleExport() {
    if (!active) return;
    if (entries.length === 0) {
      setOptMsg({ ok: false, text: "Este caderno ainda não tem lançamentos para exportar." });
      return;
    }
    exportarCSV(active, entries, cartoes);
    setOptMsg({ ok: true, text: `${entries.length} lançamentos exportados.` });
  }

  async function handleDelete() {
    if (somenteLeitura) return;
    if (!active) return;
    const typed = window.prompt(
      `Excluir "${active.name}" apaga os ${entries.length} lançamentos e os cartões dele, para todas as pessoas do caderno. Não dá para desfazer.\n\nPara confirmar, digite o nome do caderno:`
    );
    if (typed === null) return;
    if (typed.trim().toLowerCase() !== active.name.trim().toLowerCase()) {
      setOptMsg({ ok: false, text: "O nome digitado não confere. Nada foi excluído." });
      return;
    }
    setBusy(true);
    const result = await deleteHousehold(active.id);
    registrarResultado(result, "Não foi possível excluir o caderno.");
    setBusy(false);
    if (result.ok) setPanel(null);
    else setOptMsg({ ok: false, text: result.message });
  }

  async function handleLeave() {
    if (somenteLeitura) return;
    if (!active) return;
    const ok = await confirmar({ titulo: "Sair do caderno", mensagem: `Você está saindo de "${active.name}". Os lançamentos continuam lá para as outras pessoas. Para voltar, você vai precisar do código de convite.`, textoConfirmar: "Sair do caderno", perigo: true });
    if (!ok) return;
    setBusy(true);
    const result = await leaveHousehold(active.id);
    registrarResultado(result, "Não foi possível sair do caderno.");
    setBusy(false);
    if (result.ok) setPanel(null);
    else setOptMsg({ ok: false, text: result.message });
  }

  async function handleRemoveMember(uid) {
    if (somenteLeitura) return;
    const nome = profiles[uid]?.name || "esta pessoa";
    const ok = await confirmar({ titulo: "Remover pessoa do caderno", mensagem: `Você está tirando ${nome} deste caderno. Os lançamentos que essa pessoa fez continuam no caderno, e ela deixa de ver e lançar aqui.`, textoConfirmar: "Remover", perigo: true });
    if (!ok) return;
    const result = await removeMember(active.id, uid);
    registrarResultado(result, "Não foi possível remover a pessoa.");
    if (!result.ok && result.message) setOptMsg({ ok: false, text: result.message });
  }

  const optionBtn = (danger, disabled) => ({
    display: "flex",
    alignItems: "center",
    gap: 12,
    width: "100%",
    textAlign: "left",
    padding: "12px 14px",
    border: "1px solid var(--line)",
    borderRadius: 10,
    background: "var(--surface)",
    cursor: disabled ? "default" : "pointer",
    opacity: disabled ? 0.5 : 1,
    color: danger ? "var(--expense)" : "var(--ink)",
    fontSize: 14,
    fontWeight: 600,
  });
  const optionHint = { fontSize: 12, fontWeight: 400, color: "var(--ink-soft)", marginTop: 2 };
  const msgBox = (m) =>
    m && <div style={{ marginTop: 12, fontSize: 13, color: m.ok ? "var(--income)" : "var(--expense)" }}>{m.text}</div>;

  return (
    <>
      <div className={`cdc-scrim${mobileOpen ? " aberta" : ""}`} onClick={onCloseMobile} />
      <aside className={`cdc-sidebar${mobileOpen ? " aberta" : ""}`}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "22px 20px 6px" }}>
          <span style={{ width: 34, height: 34, borderRadius: 10, background: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto" }}>
            <Wallet size={18} color="#fff" />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.01em" }}>Caderno de Contas</div>
            <div style={{ fontSize: 12, color: "rgba(241,250,238,0.5)" }}>Finanças da casa</div>
          </div>
        </div>

        <nav style={{ padding: "0 12px", flex: "1 1 auto" }}>
          <div className="cdc-nav-section">Menu</div>
          {navItems.map(({ key, label, Icon, badge, badgeTitle }) => (
            <button
              key={key}
              className={`cdc-nav-item${aba === key && !consultando ? " ativo" : ""}`}
              onClick={() => {
                onOpenShared?.(null);
                onTab(key);
                onCloseMobile?.();
              }}
            >
              <Icon size={17} />
              {label}
              {badge ? <span className="cdc-nav-badge" title={badgeTitle} aria-label={badgeTitle}>{badge}</span> : null}
            </button>
          ))}

          <div className="cdc-nav-section">Meus cadernos</div>
          {households.map((h) => (
            <button
              key={h.id}
              className={`cdc-nav-item${h.id === householdId && !consultando ? " ativo" : ""}`}
              onClick={() => {
                switchHousehold(h.id);
                onOpenShared?.(null);
                onCloseMobile?.();
              }}
            >
              <BookOpen size={16} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.name}</span>
              {h.members.length > 1 && <span className="cdc-nav-count">{h.members.length} pessoas</span>}
            </button>
          ))}
          <button className="cdc-nav-item" onClick={handleCreate} disabled={creating || somenteLeitura} title={somenteLeitura ? "Modo só leitura" : undefined} style={{ color: "rgba(241,250,238,0.5)" }}>
            <Plus size={16} /> Novo caderno
          </button>

          {sharedHouseholds.length > 0 && (
            <>
              <div className="cdc-nav-section">Compartilhados comigo</div>
              {sharedHouseholds.map((h) => (
                <button
                  key={h.id}
                  className={`cdc-nav-item${h.id === openSharedId ? " ativo" : ""}`}
                  onClick={() => {
                    onOpenShared?.(h.id);
                    onCloseMobile?.();
                  }}
                >
                  <Eye size={16} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.name}</span>
                </button>
              ))}
            </>
          )}

          <div className="cdc-nav-section">Caderno atual</div>
          {onImportar && (
            <button
              className="cdc-nav-item"
              onClick={() => {
                onImportar();
                onCloseMobile?.();
              }}
            >
              <Upload size={16} /> Importar extrato
            </button>
          )}
          <button className="cdc-nav-item" onClick={() => abrir("membros")}>
            <Users size={16} /> {members.length > 1 ? "Pessoas e convite" : "Convidar pessoas"}
          </button>
          <button className="cdc-nav-item" onClick={() => abrir("opcoes")}>
            <Settings size={16} /> Configurações
          </button>

          <div className="cdc-nav-section">Ajuda</div>
          <button className="cdc-nav-item" onClick={() => abrir("ajuda")}>
            <MessageCircleQuestion size={16} /> Dúvidas e dicas
          </button>
          {ehAdmin(user) && (
            <>
              <div className="cdc-nav-section">Administrador</div>
              <a className="cdc-nav-item" href="/admin" style={{ textDecoration: "none" }}>
                <ShieldCheck size={16} /> Assinantes
              </a>
            </>
          )}
        </nav>

        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 18px", margin: "12px", borderRadius: 12, background: "rgba(241,250,238,0.06)" }}>
          {user.photoURL ? (
            <img src={user.photoURL} alt="" style={{ width: 34, height: 34, borderRadius: "50%", flex: "0 0 auto" }} />
          ) : (
            <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--teal)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>
              {(user.displayName || "?").charAt(0)}
            </span>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.displayName}</div>
            <div style={{ fontSize: 11, color: "rgba(241,250,238,0.5)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.email}</div>
          </div>
          <button onClick={signOutUser} title="Sair da conta" aria-label="Sair da conta" style={{ border: "none", background: "none", cursor: "pointer", color: "rgba(241,250,238,0.6)", display: "flex", padding: 4 }}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      {panel === "ajuda" && <HelpDialog user={user} onClose={() => setPanel(null)} />}

      {panel === "membros" && (
        <Dialog title="Pessoas e convite" subtitle={active?.name} onClose={() => setPanel(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 22 }}>
            {members.map((uid) => {
              const p = profiles[uid] || {};
              const dono = uid === active?.ownerId;
              return (
                <div key={uid} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 10 }}>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--teal-soft)", color: "var(--teal)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, flex: "0 0 auto" }}>
                    {(p.name || "?").charAt(0).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>
                      {p.name || "Alguém"}
                      {uid === user.uid ? " (você)" : ""}
                    </div>
                    {p.email && <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>{p.email}</div>}
                  </div>
                  {dono && <span className="cdc-badge">Dono</span>}
                  {isOwner && !dono && (
                    <button disabled={somenteLeitura} onClick={() => handleRemoveMember(uid)} className="cdc-btn-ghost" style={{ color: "var(--expense)" }}>
                      <UserMinus size={14} /> Remover
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <label className="cdc-label">Convidar alguém para este caderno</label>
          {!isOwner ? (
            <p style={{ fontSize: 13, color: "var(--ink-soft)", margin: "0 0 20px" }}>Só quem criou o caderno pode gerar convites.</p>
          ) : conviteAtual ? (
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", gap: 8 }}>
                <div className="code cdc-input" style={{ flex: 1, background: "var(--paper)", fontSize: 18, fontWeight: 700, letterSpacing: "0.18em", textAlign: "center" }}>
                  {conviteAtual.codigo}
                </div>
                <button onClick={handleCopy} className="cdc-btn-ghost">
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Copiado" : "Copiar"}
                </button>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 8, fontSize: 12, color: "var(--ink-soft)" }}>
                <span>Vale até {new Date(conviteAtual.expiraEm).toLocaleDateString("pt-BR")}. Mande só para quem você confia.</span>
                <button disabled={somenteLeitura} onClick={handleCancelarConvite} className="cdc-btn-ghost" style={{ color: "var(--expense)", padding: "4px 8px", fontSize: 12 }}>
                  Cancelar convite
                </button>
              </div>
            </div>
          ) : (
            <div style={{ marginBottom: 20 }}>
              <button onClick={handleGerarConvite} disabled={gerando || somenteLeitura} className="cdc-btn-primary">
                <Plus size={14} /> {gerando ? "Gerando..." : "Gerar código de convite"}
              </button>
              <p style={{ fontSize: 12, color: "var(--ink-soft)", margin: "8px 0 0" }}>O código vale por 7 dias e pode ser cancelado a qualquer momento.</p>
            </div>
          )}

          <form onSubmit={handleJoin}>
            <label className="cdc-label">Recebeu um código? Entre em outro caderno</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input disabled={somenteLeitura} type="text" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex.: K7QM4XPA" className="cdc-input code" style={{ flex: 1, fontSize: 13 }} />
              <button type="submit" disabled={joining || somenteLeitura} className="cdc-btn-primary">
                Entrar
              </button>
            </div>
          </form>
          {msgBox(!somenteLeitura && joinMsg?.text === TEXTO_NADA_SALVO_SOMENTE_LEITURA ? null : joinMsg)}
          {msgBox(optMsg)}
        </Dialog>
      )}

      {panel === "opcoes" && active && (
        <Dialog
          title="Configurações"
          subtitle={`${active.name} · ${isOwner ? "criado por você" : `compartilhado${ownerName ? ` por ${ownerName}` : " com você"}`} · ${entries.length} ${entries.length === 1 ? "lançamento" : "lançamentos"}`}
          onClose={() => setPanel(null)}
        >
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ink-faint)", marginBottom: 10 }}>
            Caderno atual
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 10 }}>
            <button disabled={somenteLeitura || !isOwner} onClick={handleRename} className="cdc-btn" style={optionBtn(false, somenteLeitura || !isOwner)}>
              <Pencil size={17} />
              <div>
                Renomear caderno
                <div style={optionHint}>{isOwner ? "Muda o nome para todas as pessoas" : "Só quem criou o caderno pode renomear"}</div>
              </div>
            </button>
            <button onClick={() => abrir("membros")} className="cdc-btn" style={optionBtn(false, false)}>
              <Users size={17} />
              <div>
                Pessoas e convite
                <div style={optionHint}>Ver quem participa e convidar alguém</div>
              </div>
            </button>
            <button onClick={handleExport} className="cdc-btn" style={optionBtn(false, false)}>
              <Download size={17} />
              <div>
                Exportar lançamentos
                <div style={optionHint}>Planilha CSV para abrir no Excel</div>
              </div>
            </button>
            {isOwner ? (
              <button onClick={handleDelete} disabled={busy || isLast || somenteLeitura} className="cdc-btn" style={optionBtn(true, busy || isLast)}>
                <Trash2 size={17} />
                <div>
                  Excluir caderno
                  <div style={optionHint}>{isLast ? "Crie outro caderno antes de excluir este" : "Apaga o caderno e tudo que tem nele"}</div>
                </div>
              </button>
            ) : (
              <button onClick={handleLeave} disabled={busy || somenteLeitura} className="cdc-btn" style={optionBtn(true, busy)}>
                <LogOut size={17} />
                <div>
                  Sair do caderno
                  <div style={optionHint}>Os lançamentos ficam para os outros</div>
                </div>
              </button>
            )}
          </div>
          {msgBox(optMsg)}

          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ink-faint)", margin: "24px 0 10px" }}>
            Minha conta
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            {assinatura && (
              <PlanoAtual
                user={user}
                assinante={assinatura.assinante}
                status={assinatura.status}
                admin={assinatura.admin}
                agora={assinatura.agora}
              />
            )}
            {!somenteLeitura && (
              <PinSettings
                user={user}
                temPin={Boolean(temPin)}
                admin={Boolean(assinatura?.admin)}
                onMudou={onPinMudou}
              />
            )}
            <SobreApp />
          </div>
        </Dialog>
      )}
      {elementoConfirmacao}
    </>
  );
}
