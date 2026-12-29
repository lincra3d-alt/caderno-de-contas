import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Ban, CalendarPlus, Check, CheckCircle2, Clock, Copy, Gift, History, KeyRound, Search, ShieldCheck, Trash2, Unlock, Users, Wallet, X } from "lucide-react";
import { collection, doc, getDocs, onSnapshot, query, serverTimestamp, Timestamp, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { PLANOS_ASSINATURA, UNIDADES_CORTESIA, UNIDADES_TESTE, assinanteEhAdmin, dadosCortesiaDuracao, dadosEdicaoTeste, dadosPagamento, formatarData, formatarDataHora, formatarTerminoAcesso, novoFimTeste, origemLiberacao, origemPresente, paraData, podeEditarTeste, statusAssinatura, temPresenteAposPago, textoConfirmacaoCortesia, textoConfirmacaoEdicaoTeste, textoDuracaoCortesia, textoDuracaoTeste, receitaMensalDoPlano, trechoPagoAte, validarCortesiaPersonalizada, validarEdicaoTeste } from "../lib/assinatura";
import { descreverEventoHistorico, montarEventoHistorico, refHistorico } from "../lib/historico";
import { useConfirmacao } from "./ConfirmDialog";
import { formatBRL, globalStyle, theme } from "../lib/theme";
import { criarCodigo, statusCodigo } from "../lib/codigos";

const STATUS = {
  admin: { label: "Administrador", cor: "#fff", fundo: "var(--ink)" },
  teste: { label: "Em teste", cor: "var(--teal)", fundo: "var(--teal-soft)" },
  pagante: { label: "Pagante", cor: "var(--income)", fundo: "var(--income-soft)" },
  liberado: { label: "Liberado sem pagamento", cor: "var(--teal)", fundo: "var(--teal-soft)" },
  liberadoCodigo: { label: "Liberado por código", cor: "var(--teal)", fundo: "var(--teal-soft)" },
  liberadoCortesia: { label: "Liberado por cortesia", cor: "var(--teal)", fundo: "var(--teal-soft)" },
  vencido: { label: "Vencido", cor: "var(--expense)", fundo: "var(--expense-soft)" },
  bloqueado: { label: "Bloqueado", cor: "#fff", fundo: "var(--expense)" },
};

export default function AdminAssinantes() {
  const [assinantes, setAssinantes] = useState([]);
  const [busca, setBusca] = useState("");
  const [loading, setLoading] = useState(true);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucessoAcao, setSucessoAcao] = useState(null);
  const [erroCarregamentoAssinantes, setErroCarregamentoAssinantes] = useState(null);
  const [erroCarregamentoCodigos, setErroCarregamentoCodigos] = useState(null);
  const [erroCarregamentoHistorico, setErroCarregamentoHistorico] = useState(null);
  const [salvando, setSalvando] = useState(null);
  const [codigos, setCodigos] = useState([]);
  const [diasCodigo, setDiasCodigo] = useState(7);
  const [diasPersonalizado, setDiasPersonalizado] = useState("");
  const [validadeCodigo, setValidadeCodigo] = useState(7);
  const [gerando, setGerando] = useState(false);
  const [ultimoCodigo, setUltimoCodigo] = useState(null);
  const [copiadoCodigo, setCopiadoCodigo] = useState(false);
  // Cortesia personalizada: qual assinante está com o formulário
  // aberto, quantidade e unidade escolhidas e erro de validação.
  const [cortesiaAberta, setCortesiaAberta] = useState(null);
  const [cortesiaQuantidade, setCortesiaQuantidade] = useState("");
  const [cortesiaUnidade, setCortesiaUnidade] = useState("dias");
  const [erroCortesia, setErroCortesia] = useState(null);
  // Edição do período de teste de uma conta: qual assinante está com
  // o formulário aberto, quantidade e unidade do novo teste contado
  // a partir de agora e erro de validação.
  const [testeAberto, setTesteAberto] = useState(null);
  const [testeQuantidade, setTesteQuantidade] = useState("");
  const [testeUnidade, setTesteUnidade] = useState("dias");
  const [erroTeste, setErroTeste] = useState(null);
  const [confirmar, elementoConfirmacao] = useConfirmacao();
  // Histórico de um assinante aberto no modal.
  const [historicoDe, setHistoricoDe] = useState(null);
  const [eventosHistorico, setEventosHistorico] = useState([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  useEffect(() => {
    return onSnapshot(
      collection(db, "assinantes"),
      (snap) => {
        setAssinantes(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setErroCarregamentoAssinantes(null);
        setLoading(false);
      },
      (err) => {
        console.error(err);
        setErroCarregamentoAssinantes("Não foi possível carregar os assinantes. A lista pode estar desatualizada. Confira se as regras do Firestore já foram publicadas.");
        setLoading(false);
      }
    );
  }, []);

  useEffect(() => {
    return onSnapshot(
      collection(db, "codigosLiberacao"),
      (snap) => {
        setCodigos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setErroCarregamentoCodigos(null);
      },
      (err) => {
        console.error(err);
        setErroCarregamentoCodigos("Não foi possível carregar os códigos de liberação. A lista pode estar desatualizada.");
      }
    );
  }, []);

  const codigosOrdenados = useMemo(
    () => [...codigos].sort((a, b) => (paraData(b.criadoEm)?.getTime() || 0) - (paraData(a.criadoEm)?.getTime() || 0)),
    [codigos]
  );

  async function gerarCodigo() {
    const dias = diasPersonalizado ? parseInt(diasPersonalizado, 10) : diasCodigo;
    if (!dias || dias < 1 || dias > 3650) { setSucessoAcao(null); setErroAcao("Informe quantos dias o código libera (1 a 3650)."); return; }
    if (!validadeCodigo || validadeCodigo < 1 || validadeCodigo > 90) { setSucessoAcao(null); setErroAcao("A validade para uso deve ser de 1 a 90 dias."); return; }
    const ok = await confirmar({
      titulo: "Gerar código de liberação",
      mensagem: `Você está gerando um código que libera ${dias} dia(s) de acesso, de uso único, válido para resgate por ${validadeCodigo} dia(s). Quem resgatar soma os dias no fim do acesso total, sem apagar trecho pago vigente e sem contar como pagamento nem receita. A geração fica registrada no histórico.`,
      textoConfirmar: "Gerar código",
    });
    if (!ok) return;
    setGerando(true); setErroAcao(null); setSucessoAcao(null);
    try {
      const codigo = await criarCodigo(dias, validadeCodigo);
      setUltimoCodigo({ codigo, dias });
      setCopiadoCodigo(false);
      setSucessoAcao(`Código gerado: libera ${dias} dia(s), de uso único.`);
    } catch (err) {
      console.error(err);
      setErroAcao("Não foi possível gerar o código. Confira as regras do Firestore.");
    } finally { setGerando(false); }
  }

  async function copiarCodigo(codigo) {
    try { await navigator.clipboard.writeText(codigo); setCopiadoCodigo(true); setTimeout(() => setCopiadoCodigo(false), 2000); } catch { /* ok */ }
  }

  async function apagarCodigo(codigo) {
    const ok = await confirmar({
      titulo: "Apagar código de liberação",
      mensagem: `Você está apagando o código ${codigo.id}, que libera ${codigo.dias} dia(s). Depois de apagado, ninguém consegue resgatar esse código. A exclusão fica registrada no histórico.`,
      textoConfirmar: "Apagar código",
      perigo: true,
    });
    if (!ok) return;
    try {
      const lote = writeBatch(db);
      lote.delete(doc(db, "codigosLiberacao", codigo.id));
      lote.set(refHistorico(), {
        ...montarEventoHistorico({ tipo: "codigo_apagado", autor: "administrador", dias: codigo.dias, codigo: codigo.id }),
        criadoEm: serverTimestamp(),
      });
      await lote.commit();
      setSucessoAcao("Código apagado. Ele não pode mais ser resgatado.");
    } catch (err) { console.error(err); setSucessoAcao(null); setErroAcao("Não foi possível apagar o código."); }
  }

  async function abrirHistorico(assinante) {
    setHistoricoDe(assinante);
    setEventosHistorico([]);
    setCarregandoHistorico(true);
    setErroCarregamentoHistorico(null);
    try {
      const snap = await getDocs(query(collection(db, "historicoAssinatura"), where("assinanteId", "==", assinante.id)));
      const eventos = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (paraData(b.criadoEm)?.getTime() || 0) - (paraData(a.criadoEm)?.getTime() || 0));
      setEventosHistorico(eventos);
    } catch (err) {
      console.error(err);
      setErroCarregamentoHistorico("Não foi possível carregar o histórico. Confira as regras do Firestore.");
    } finally {
      setCarregandoHistorico(false);
    }
  }

  const ordenados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return [...assinantes]
      .filter((a) => !termo || `${a.nome || ""} ${a.email || ""}`.toLowerCase().includes(termo))
      .sort((a, b) => {
        // Administradora primeiro, depois os clientes mais recentes.
        const adminA = assinanteEhAdmin(a) ? 1 : 0;
        const adminB = assinanteEhAdmin(b) ? 1 : 0;
        if (adminA !== adminB) return adminB - adminA;
        return (paraData(b.criadoEm)?.getTime() || 0) - (paraData(a.criadoEm)?.getTime() || 0);
      });
  }, [assinantes, busca]);

  // A conta administradora não é cliente: fora dos contadores e da receita.
  const totalClientes = useMemo(
    () => assinantes.filter((a) => !assinanteEhAdmin(a)).length,
    [assinantes]
  );

  const totais = useMemo(() => {
    const contagem = { teste: 0, pagante: 0, liberado: 0, liberadoCodigo: 0, liberadoCortesia: 0, vencido: 0, bloqueado: 0 };
    let receitaMensalEstimada = 0;
    assinantes.forEach((a) => {
      if (assinanteEhAdmin(a)) return;
      const status = statusAssinatura(a);
      if (contagem[status] !== undefined) contagem[status] += 1;
      if (status === "liberado") {
        if (origemLiberacao(a) === "cortesia") contagem.liberadoCortesia += 1;
        else contagem.liberadoCodigo += 1;
      }
      // Só acesso atual pago entra na receita: cortesia e código não
      // contam, nem para quem já pagou um dia (status pagante já
      // reflete o campo acessoPago).
      if (status === "pagante") {
        receitaMensalEstimada += receitaMensalDoPlano(a.plano);
      }
    });
    return { ...contagem, receitaMensalEstimada };
  }, [assinantes]);

  function nomeDe(assinante) {
    return assinante.nome || assinante.email || "esta conta";
  }

  async function liberar(assinante, planoEscolhido) {
    if (assinanteEhAdmin(assinante)) return;
    const { dias } = planoEscolhido;
    const dados = dadosPagamento(assinante, dias, new Date(), planoEscolhido.id);
    const plano = planoEscolhido.id;
    const valor = planoEscolhido.preco;
    const ok = await confirmar({
      titulo: `Liberar plano ${plano}`,
      mensagem: `Você está confirmando o pagamento do plano ${plano} de ${nomeDe(assinante)} (${assinante.email || "sem e-mail"}), ${dias} dias, valor de referência ${formatBRL(valor)}. O trecho pago fica até ${formatarDataHora(dados.trechoPagoAte)} e o acesso total até ${formatarDataHora(dados.pagoAte)}. A pessoa conta como pagante e entra na receita enquanto o trecho pago estiver vigente.${assinante.bloqueado ? " Esta conta está bloqueada e esta liberação também desbloqueia o acesso." : ""} A liberação fica registrada no histórico.`,
      textoConfirmar: "Confirmar pagamento",
    });
    if (!ok) return;
    setSalvando(assinante.id);
    setErroAcao(null); setSucessoAcao(null);
    try {
      const lote = writeBatch(db);
      lote.update(doc(db, "assinantes", assinante.id), {
        ...dados,
        pagoAte: Timestamp.fromDate(dados.pagoAte),
        trechoPagoAte: Timestamp.fromDate(dados.trechoPagoAte),
      });
      lote.set(refHistorico(), {
        ...montarEventoHistorico({
          tipo: "pagamento",
          assinanteId: assinante.id,
          nome: assinante.nome || "",
          email: assinante.email || "",
          autor: "administrador",
          plano,
          dias,
          valorReferencia: valor,
          acessoAte: dados.pagoAte,
          trechoPagoAte: dados.trechoPagoAte,
        }),
        criadoEm: serverTimestamp(),
      });
      await lote.commit();
      setSucessoAcao(`Pagamento confirmado para ${nomeDe(assinante)}: plano ${plano}, acesso total até ${formatarDataHora(dados.pagoAte)}.`); 
    } catch (err) {
      console.error(err);
      setErroAcao("Não foi possível liberar o acesso. Confira as regras do Firestore.");
    } finally {
      setSalvando(null);
    }
  }

  function abrirCortesia(assinante) {
    setTesteAberto(null);
    setCortesiaAberta(assinante.id);
    setCortesiaQuantidade("");
    setCortesiaUnidade("dias");
    setErroCortesia(null);
  }

  async function liberarCortesiaPersonalizada(assinante) {
    if (assinanteEhAdmin(assinante)) return;
    const validacao = validarCortesiaPersonalizada(cortesiaQuantidade, cortesiaUnidade);
    if (!validacao.ok) { setErroCortesia(validacao.erro); return; }
    const ok = await confirmar({
      titulo: "Liberar cortesia",
      mensagem: `${textoConfirmacaoCortesia(assinante, cortesiaQuantidade, cortesiaUnidade)} A cortesia fica registrada no histórico.`,
      textoConfirmar: "Liberar cortesia",
    });
    if (!ok) return;
    setSalvando(assinante.id);
    setErroAcao(null); setSucessoAcao(null);
    setErroCortesia(null);
    try {
      const dados = dadosCortesiaDuracao(assinante, validacao.minutos);
      const lote = writeBatch(db);
      lote.update(doc(db, "assinantes", assinante.id), {
        ...dados,
        pagoAte: Timestamp.fromDate(dados.pagoAte),
        trechoPagoAte: dados.trechoPagoAte ? Timestamp.fromDate(dados.trechoPagoAte) : null,
      });
      lote.set(refHistorico(), {
        ...montarEventoHistorico({
          tipo: "cortesia",
          assinanteId: assinante.id,
          nome: assinante.nome || "",
          email: assinante.email || "",
          autor: "administrador",
          duracaoTexto: textoDuracaoCortesia(cortesiaQuantidade, cortesiaUnidade),
          acessoAte: dados.pagoAte,
          trechoPagoAte: dados.trechoPagoAte,
        }),
        criadoEm: serverTimestamp(),
      });
      await lote.commit();
      setSucessoAcao(`Cortesia liberada para ${nomeDe(assinante)}: ${textoDuracaoCortesia(cortesiaQuantidade, cortesiaUnidade)}, acesso total até ${formatarDataHora(dados.pagoAte)}.`);
      setCortesiaAberta(null);
    } catch (err) {
      console.error(err);
      setErroAcao("Não foi possível liberar a cortesia. Confira as regras do Firestore.");
    } finally {
      setSalvando(null);
    }
  }

  function abrirTeste(assinante) {
    setCortesiaAberta(null);
    setTesteAberto(assinante.id);
    setTesteQuantidade("");
    setTesteUnidade("dias");
    setErroTeste(null);
  }

  // Editar o teste de uma conta só, para testes na prévia. O modal
  // mostra pessoa, fim atual, novo fim exato e o efeito antes de
  // gravar; cancelar não grava nada. Grava no mesmo lote o novo
  // testeAte e o evento no histórico da pessoa.
  async function editarTeste(assinante, encerrar = false) {
    if (!podeEditarTeste(assinante)) return;
    if (!encerrar) {
      const validacao = validarEdicaoTeste(testeQuantidade, testeUnidade);
      if (!validacao.ok) { setErroTeste(validacao.erro); return; }
    }
    const ok = await confirmar({
      titulo: encerrar ? "Encerrar período de teste" : "Editar período de teste",
      mensagem: textoConfirmacaoEdicaoTeste(assinante, { quantidade: testeQuantidade, unidade: testeUnidade, encerrar }),
      textoConfirmar: encerrar ? "Encerrar teste agora" : "Salvar novo período de teste",
      perigo: encerrar,
    });
    if (!ok) return;
    setSalvando(assinante.id);
    setErroAcao(null); setSucessoAcao(null);
    setErroTeste(null);
    try {
      const agora = new Date();
      const novoFim = encerrar ? agora : novoFimTeste(testeQuantidade, testeUnidade, agora);
      const dados = dadosEdicaoTeste(assinante, novoFim, agora);
      const lote = writeBatch(db);
      lote.update(doc(db, "assinantes", assinante.id), {
        ...dados,
        testeAte: Timestamp.fromDate(dados.testeAte),
        trechoPagoAte: dados.trechoPagoAte ? Timestamp.fromDate(dados.trechoPagoAte) : null,
      });
      lote.set(refHistorico(), {
        ...montarEventoHistorico({
          tipo: "teste_editado",
          assinanteId: assinante.id,
          nome: assinante.nome || "",
          email: assinante.email || "",
          autor: "administrador",
          duracaoTexto: encerrar ? "encerrado agora" : `${textoDuracaoTeste(testeQuantidade, testeUnidade)} a partir da edição`,
          testeAte: novoFim,
          testeAnteriorAte: paraData(assinante.testeAte),
          trechoPagoAte: dados.trechoPagoAte,
        }),
        criadoEm: serverTimestamp(),
      });
      await lote.commit();
      setSucessoAcao(encerrar ? `Teste de ${nomeDe(assinante)} encerrado agora.` : `Teste de ${nomeDe(assinante)} editado até ${formatarDataHora(novoFim)}.`);
      setTesteAberto(null);
    } catch (err) {
      console.error(err);
      setErroAcao("Não foi possível editar o período de teste. Confira as regras do Firestore.");
    } finally {
      setSalvando(null);
    }
  }

  async function alternarBloqueio(assinante) {
    if (assinanteEhAdmin(assinante)) return;
    const bloquear = !assinante.bloqueado;
    const ok = await confirmar({
      titulo: bloquear ? "Bloquear acesso" : "Desbloquear acesso",
      mensagem: bloquear
        ? `Você está bloqueando o acesso de ${nomeDe(assinante)} (${assinante.email || "sem e-mail"}). A pessoa cai para a tela de acesso bloqueado e código de liberação não desbloqueia esta conta. Os dados continuam guardados. O bloqueio fica registrado no histórico.`
        : `Você está desbloqueando o acesso de ${nomeDe(assinante)} (${assinante.email || "sem e-mail"}). A pessoa volta a usar o caderno conforme o teste ou o acesso que ainda tiver vigente. O desbloqueio fica registrado no histórico.`,
      textoConfirmar: bloquear ? "Bloquear" : "Desbloquear",
      perigo: bloquear,
    });
    if (!ok) return;
    setSalvando(assinante.id);
    setErroAcao(null); setSucessoAcao(null);
    try {
      const lote = writeBatch(db);
      lote.update(doc(db, "assinantes", assinante.id), { bloqueado: bloquear });
      lote.set(refHistorico(), {
        ...montarEventoHistorico({
          tipo: bloquear ? "bloqueio" : "desbloqueio",
          assinanteId: assinante.id,
          nome: assinante.nome || "",
          email: assinante.email || "",
          autor: "administrador",
          acessoAte: paraData(assinante.pagoAte),
          trechoPagoAte: trechoPagoAte(assinante),
        }),
        criadoEm: serverTimestamp(),
      });
      await lote.commit();
      setSucessoAcao(bloquear ? `Acesso de ${nomeDe(assinante)} bloqueado.` : `Acesso de ${nomeDe(assinante)} desbloqueado.`);
    } catch (err) {
      console.error(err);
      setErroAcao("Não foi possível alterar o bloqueio. Confira as regras do Firestore.");
    } finally {
      setSalvando(null);
    }
  }

  async function excluirAssinante(assinante) {
    if (assinanteEhAdmin(assinante)) return;
    const ok = await confirmar({
      titulo: "Excluir assinatura",
      mensagem: `Você está excluindo a assinatura de ${nomeDe(assinante)} (${assinante.email || "sem e-mail"}). O cadastro de assinatura sai do painel e a pessoa perde o acesso atual. Se ela entrar de novo, um cadastro novo nasce com teste grátis e um novo evento de cadastro entra no histórico. Os cadernos e lançamentos dela não são apagados por esta ação. A exclusão e todo o histórico anterior continuam guardados mesmo sem a assinatura.`,
      textoConfirmar: "Excluir assinatura",
      perigo: true,
    });
    if (!ok) return;
    setSalvando(assinante.id);
    setErroAcao(null); setSucessoAcao(null);
    try {
      const lote = writeBatch(db);
      lote.set(refHistorico(), {
        ...montarEventoHistorico({
          tipo: "assinatura_excluida",
          assinanteId: assinante.id,
          nome: assinante.nome || "",
          email: assinante.email || "",
          autor: "administrador",
          plano: assinante.plano || null,
          acessoAte: paraData(assinante.pagoAte),
          trechoPagoAte: trechoPagoAte(assinante),
        }),
        criadoEm: serverTimestamp(),
      });
      lote.delete(doc(db, "assinantes", assinante.id));
      await lote.commit();
      setSucessoAcao(`Assinatura de ${nomeDe(assinante)} excluída. Cadernos e lançamentos não foram apagados.`);
    } catch (err) {
      console.error(err);
      setErroAcao("Não foi possível excluir a assinatura. Confira as regras do Firestore.");
    } finally {
      setSalvando(null);
    }
  }

  const cards = [
    { label: "Em teste", valor: totais.teste, Icon: Users },
    { label: "Pagantes", valor: totais.pagante, Icon: CheckCircle2 },
    { label: "Liberados por código", valor: totais.liberadoCodigo, Icon: KeyRound },
    { label: "Liberados por cortesia", valor: totais.liberadoCortesia, Icon: Gift },
    { label: "Vencidos", valor: totais.vencido, Icon: Ban },
    { label: "Receita mensal estimada", valor: formatBRL(totais.receitaMensalEstimada), Icon: Wallet },
  ];

  return (
    <div style={{ ...theme, minHeight: "100vh", background: "var(--paper)", color: "var(--ink)", fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif" }}>
      <style>{globalStyle}</style>
      <header style={{ background: "var(--ink)", color: "var(--cream)", padding: "22px 0" }}>
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <a href="/" style={{ color: "var(--seafoam)", display: "inline-flex", alignItems: "center", gap: 7, textDecoration: "none", fontWeight: 600, fontSize: 14 }}>
            <ArrowLeft size={17} /> Voltar ao caderno
          </a>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <ShieldCheck size={24} color="var(--seafoam)" />
            <div>
              <h1 style={{ fontSize: 24, margin: 0, letterSpacing: "-0.02em" }}>Administrador</h1>
              <div style={{ color: "rgba(241,250,238,0.65)", fontSize: 13 }}>Assinantes, liberações e bloqueios</div>
            </div>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 24px 96px" }}>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14, marginBottom: 22 }}>
          {cards.map(({ label, valor, Icon }) => (
            <article key={label} className="cdc-card" style={{ padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--ink-soft)", fontSize: 13, fontWeight: 600 }}>
                {label}<Icon size={18} color="var(--teal)" />
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{valor}</div>
            </article>
          ))}
        </section>

        <section className="cdc-card" style={{ padding: 20 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: 18, margin: 0 }}>Assinantes</h2>
              <div style={{ color: "var(--ink-soft)", fontSize: 13, marginTop: 3 }}>{totalClientes} cliente(s) cadastrado(s)</div>
              <div style={{ color: "var(--ink-soft)", fontSize: 13, marginTop: 3, lineHeight: 1.55 }}>
                Os botões de plano, mensal, trimestral, semestral e anual, confirmam pagamento com os dias e o valor de referência de cada plano e entram na receita enquanto o trecho pago estiver vigente. A cortesia é personalizada, em minutos, horas, dias ou meses: soma no fim do acesso sem apagar o trecho pago, então quem tem plano pago em dia continua na receita e o presente fica depois dele. Toda ação pede confirmação em modal e fica registrada no histórico da pessoa. O botão Editar teste aparece só para quem está em teste ou vencido, sem acesso pago, cortesia ou código vigente: ele muda o período de teste daquela conta, para testes na prévia, sem mudar o padrão de 7 dias dos cadastros novos e sem entrar na receita.
              </div>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 280px", maxWidth: 420 }}>
              <Search size={17} color="var(--ink-faint)" />
              <input className="cdc-input" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou e-mail" />
            </label>
          </div>

          {[erroCarregamentoAssinantes, erroCarregamentoCodigos, erroCarregamentoHistorico].filter(Boolean).map((mensagem) => (
            <div key={mensagem} role="alert" style={{ background: "var(--expense-soft)", color: "var(--expense)", borderRadius: 10, padding: "12px 14px", marginBottom: 14, fontSize: 14 }}>{mensagem}</div>
          ))}
          {sucessoAcao && (
            <div role="status" style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", background: "var(--income-soft)", color: "var(--income)", borderRadius: 10, padding: "12px 14px", marginBottom: 14, fontSize: 14 }}>
              <span>{sucessoAcao}</span>
              <button type="button" onClick={() => setSucessoAcao(null)} style={{ border: "1px solid currentColor", background: "transparent", color: "inherit", borderRadius: 8, padding: "5px 10px", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Fechar sucesso</button>
            </div>
          )}
          {erroAcao && (
            <div role="alert" style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", background: "var(--expense-soft)", color: "var(--expense)", borderRadius: 10, padding: "12px 14px", marginBottom: 14, fontSize: 14 }}>
              <span>{erroAcao}</span>
              <button type="button" onClick={() => setErroAcao(null)} style={{ border: "1px solid currentColor", background: "transparent", color: "inherit", borderRadius: 8, padding: "5px 10px", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Fechar</button>
            </div>
          )}
          {loading ? (
            <p style={{ color: "var(--ink-soft)" }}>Carregando assinantes...</p>
          ) : ordenados.length === 0 ? (
            <p style={{ color: "var(--ink-soft)" }}>Nenhum assinante encontrado.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900, fontSize: 13 }}>
                <thead>
                  <tr style={{ color: "var(--ink-faint)", textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                    <th style={{ padding: "10px 8px" }}>Assinante</th>
                    <th style={{ padding: "10px 8px" }}>Cadastro</th>
                    <th style={{ padding: "10px 8px" }}>Fim do teste</th>
                    <th style={{ padding: "10px 8px" }}>Acesso até</th>
                    <th style={{ padding: "10px 8px" }}>Plano</th>
                    <th style={{ padding: "10px 8px" }}>Status</th>
                    <th style={{ padding: "10px 8px", textAlign: "right" }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {ordenados.map((a) => {
                    const admin = assinanteEhAdmin(a);
                    const status = admin ? "admin" : statusAssinatura(a);
                    const visual = status === "liberado"
                      ? (origemLiberacao(a) === "cortesia" ? STATUS.liberadoCortesia : STATUS.liberadoCodigo)
                      : (STATUS[status] || STATUS.vencido);
                    const ocupado = salvando === a.id;
                    const cortesiaDeste = cortesiaAberta === a.id;
                    const testeDeste = testeAberto === a.id;
                    const editavelTeste = podeEditarTeste(a);
                    const testeVigente = paraData(a.testeAte) && paraData(a.testeAte) > new Date();
                    const validacaoTeste = testeDeste ? validarEdicaoTeste(testeQuantidade, testeUnidade) : null;
                    const fimTeste = validacaoTeste?.ok ? novoFimTeste(testeQuantidade, testeUnidade) : null;
                    const validacaoCortesia = cortesiaDeste ? validarCortesiaPersonalizada(cortesiaQuantidade, cortesiaUnidade) : null;
                    const fimCortesia = validacaoCortesia?.ok ? dadosCortesiaDuracao(a, validacaoCortesia.minutos).pagoAte : null;
                    const trechoPagoVigente = trechoPagoAte(a) && trechoPagoAte(a) > new Date() ? trechoPagoAte(a) : null;
                    return (
                      <React.Fragment key={a.id}>
                      <tr style={{ borderBottom: cortesiaDeste || testeDeste ? "none" : "1px solid var(--line)" }}>
                        <td style={{ padding: "13px 8px" }}>
                          <div style={{ fontWeight: 700 }}>{a.nome || "Sem nome"}</div>
                          <div style={{ color: "var(--ink-soft)", marginTop: 2 }}>{a.email || "Sem e-mail"}</div>
                        </td>
                        <td style={{ padding: "13px 8px" }}>{formatarData(a.criadoEm)}</td>
                        <td style={{ padding: "13px 8px" }}>{admin ? "—" : formatarTerminoAcesso(a.testeAte)}</td>
                        <td style={{ padding: "13px 8px", fontWeight: 700 }}>
                          {admin ? "—" : formatarTerminoAcesso(a.pagoAte)}
                          {!admin && temPresenteAposPago(a) && (
                            <div style={{ fontWeight: 400, color: "var(--ink-soft)", fontSize: 12, marginTop: 2 }}>
                              pago até {formatarTerminoAcesso(trechoPagoAte(a))}, depois {origemPresente(a) === "cortesia" ? "cortesia" : "código"}
                            </div>
                          )}
                          {!admin && !temPresenteAposPago(a) && trechoPagoAte(a) && paraData(a.pagoAte) && trechoPagoAte(a) < paraData(a.pagoAte) && (
                            <div style={{ fontWeight: 400, color: "var(--ink-soft)", fontSize: 12, marginTop: 2 }}>
                              trecho pago até {formatarTerminoAcesso(trechoPagoAte(a))}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: "13px 8px", textTransform: admin ? "none" : "capitalize" }}>{admin ? "Administrador" : a.plano === "codigo" ? "Código" : a.plano === "cortesia" ? "Cortesia" : a.plano || "teste"}</td>
                        <td style={{ padding: "13px 8px" }}>
                          <span style={{ display: "inline-flex", borderRadius: 999, padding: "4px 9px", fontWeight: 700, color: visual.cor, background: visual.fundo }}>{visual.label}</span>
                        </td>
                        <td style={{ padding: "13px 8px" }}>
                          {admin ? (
                            <div style={{ textAlign: "right", color: "var(--ink-soft)", fontSize: 12 }}>Acesso total</div>
                          ) : (
                          <div style={{ display: "flex", gap: 7, justifyContent: "flex-end", flexWrap: "wrap" }}>
                            {PLANOS_ASSINATURA.map((plano) => (
                              <button key={plano.id} type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => liberar(a, plano)} title={`Confirmar pagamento do plano ${plano.nome.toLowerCase()}, ${plano.dias} dias, valor de referência ${formatBRL(plano.preco)}`}>
                                <CalendarPlus size={15} /> {plano.nome} +{plano.dias} dias
                              </button>
                            ))}
                            <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => (cortesiaDeste ? setCortesiaAberta(null) : abrirCortesia(a))} title="Liberar cortesia personalizada em minutos, horas, dias ou meses, sem pagamento novo" style={{ borderStyle: "dashed" }}>
                              <Gift size={15} /> Cortesia personalizada
                            </button>
                            {editavelTeste && (
                              <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => (testeDeste ? setTesteAberto(null) : abrirTeste(a))} title="Editar o período de teste só desta conta, para testes na prévia, sem mudar o padrão de 7 dias" style={{ borderStyle: "dashed" }}>
                                <Clock size={15} /> Editar teste
                              </button>
                            )}
                            <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => alternarBloqueio(a)} style={{ color: a.bloqueado ? "var(--income)" : "var(--expense)" }}>
                              {a.bloqueado ? <Unlock size={15} /> : <Ban size={15} />} {a.bloqueado ? "Desbloquear" : "Bloquear"}
                            </button>
                            <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => abrirHistorico(a)}>
                              <History size={15} /> Histórico
                            </button>
                            <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => excluirAssinante(a)} style={{ color: "var(--expense)" }}>
                              <Trash2 size={15} /> Excluir assinatura
                            </button>
                          </div>
                          )}
                        </td>
                      </tr>
                      {cortesiaDeste && !admin && (
                        <tr style={{ borderBottom: "1px solid var(--line)" }}>
                          <td colSpan={7} style={{ padding: "4px 8px 16px" }}>
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end", background: "var(--teal-soft)", borderRadius: 12, padding: "14px 16px" }}>
                              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-soft)" }}>
                                Quantidade
                                <input className="cdc-input" type="number" min="1" step="1" value={cortesiaQuantidade}
                                  onChange={(e) => { setCortesiaQuantidade(e.target.value); setErroCortesia(null); }}
                                  placeholder="Ex.: 2" style={{ width: 110, marginTop: 6, display: "block" }} />
                              </label>
                              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-soft)" }}>
                                Unidade
                                <select className="cdc-input" value={cortesiaUnidade}
                                  onChange={(e) => { setCortesiaUnidade(e.target.value); setErroCortesia(null); }}
                                  style={{ width: 130, marginTop: 6, display: "block" }}>
                                  {UNIDADES_CORTESIA.map((u) => (
                                    <option key={u.id} value={u.id}>{u.label}</option>
                                  ))}
                                </select>
                              </label>
                              <button type="button" className="cdc-btn-primary" disabled={ocupado} onClick={() => liberarCortesiaPersonalizada(a)} style={{ padding: "11px 16px", fontWeight: 700 }}>
                                <Gift size={15} /> {ocupado ? "Liberando..." : "Liberar cortesia"}
                              </button>
                              <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => setCortesiaAberta(null)}>
                                Cancelar
                              </button>
                              <div style={{ flex: "1 1 260px", fontSize: 13, color: "var(--ink-soft)", lineHeight: 1.55 }}>
                                {erroCortesia ? (
                                  <span style={{ color: "var(--expense)", fontWeight: 600 }}>{erroCortesia}</span>
                                ) : fimCortesia ? (
                                  <>Cortesia de {textoDuracaoCortesia(cortesiaQuantidade, cortesiaUnidade)}: o acesso fica liberado até <strong>{formatarDataHora(fimCortesia)}</strong>, sem apagar o tempo de teste ou de acesso que ainda resta. {trechoPagoVigente ? <>Não é pagamento novo: o trecho pago continua contando como pagante e receita até <strong>{formatarDataHora(trechoPagoVigente)}</strong>, e a cortesia fica depois dele.</> : "Não é pagamento e o período de cortesia não entra na receita."}{a.bloqueado ? " Esta conta está bloqueada e a cortesia também desbloqueia o acesso." : ""}</>
                                ) : (
                                  <>Escolha quanto tempo liberar. Mês vale 30 dias. {trechoPagoVigente ? <>O trecho pago continua contando como pagante e receita até <strong>{formatarDataHora(trechoPagoVigente)}</strong>, e a cortesia fica depois dele.</> : "Não é pagamento e o período de cortesia não entra na receita."}{a.bloqueado ? " Esta conta está bloqueada e a cortesia também desbloqueia o acesso." : ""}</>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                      {testeDeste && !admin && editavelTeste && (
                        <tr style={{ borderBottom: "1px solid var(--line)" }}>
                          <td colSpan={7} style={{ padding: "4px 8px 16px" }}>
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end", background: "var(--paper-dark)", borderRadius: 12, padding: "14px 16px" }}>
                              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-soft)" }}>
                                Novo teste a partir de agora
                                <input className="cdc-input" type="number" min="1" step="1" value={testeQuantidade}
                                  onChange={(e) => { setTesteQuantidade(e.target.value); setErroTeste(null); }}
                                  placeholder="Ex.: 1" style={{ width: 110, marginTop: 6, display: "block" }} />
                              </label>
                              <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-soft)" }}>
                                Unidade
                                <select className="cdc-input" value={testeUnidade}
                                  onChange={(e) => { setTesteUnidade(e.target.value); setErroTeste(null); }}
                                  style={{ width: 130, marginTop: 6, display: "block" }}>
                                  {UNIDADES_TESTE.map((u) => (
                                    <option key={u.id} value={u.id}>{u.label}</option>
                                  ))}
                                </select>
                              </label>
                              <button type="button" className="cdc-btn-primary" disabled={ocupado} onClick={() => editarTeste(a)} style={{ padding: "11px 16px", fontWeight: 700 }}>
                                <Clock size={15} /> {ocupado ? "Salvando..." : "Revisar e confirmar"}
                              </button>
                              {testeVigente && (
                                <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => editarTeste(a, true)} style={{ color: "var(--expense)" }} title="Encerrar o teste desta conta agora, para ver a tela de acesso vencido e testar o resgate de código">
                                  Encerrar teste agora
                                </button>
                              )}
                              <button type="button" className="cdc-btn-ghost" disabled={ocupado} onClick={() => setTesteAberto(null)}>
                                Cancelar
                              </button>
                              <div style={{ flex: "1 1 280px", fontSize: 13, color: "var(--ink-soft)", lineHeight: 1.55 }}>
                                {erroTeste ? (
                                  <span style={{ color: "var(--expense)", fontWeight: 600 }}>{erroTeste}</span>
                                ) : fimTeste ? (
                                  <>Teste de {textoDuracaoTeste(testeQuantidade, testeUnidade)} a partir de agora: termina em <strong>{formatarDataHora(fimTeste)}</strong>. Vale só para esta conta, o padrão de 7 dias dos cadastros novos não muda e não entra na receita. Antes de salvar, um modal mostra tudo para confirmar.</>
                                ) : (
                                  <>Escolha quanto tempo de teste esta conta passa a ter, contado a partir de agora, no máximo 90 dias. Minutos e horas servem para testar o vencimento sem esperar. Vale só para esta conta e não entra na receita.</>
                                )}
                                {a.bloqueado && <> Esta conta está bloqueada: editar o teste não desbloqueia, e código não desbloqueia conta bloqueada.</>}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="cdc-card" style={{ padding: 20, marginTop: 22 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 6 }}>
            <KeyRound size={19} color="var(--teal)" />
            <h2 style={{ fontSize: 18, margin: 0 }}>Códigos de liberação</h2>
          </div>
          <p style={{ color: "var(--ink-soft)", fontSize: 13, margin: "0 0 16px", lineHeight: 1.6 }}>
            Para emergências: gere um código, mande para a pessoa e ela resgata no banner do modo só leitura ou nos planos do caderno.
            Cada código vale uma vez só e expira se não for usado dentro da validade.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-soft)", marginBottom: 6 }}>Dias que libera</div>
              <div style={{ display: "flex", gap: 7 }}>
                {[1, 7, 30].map((d) => (
                  <button key={d} type="button" className="cdc-btn-ghost" onClick={() => { setDiasCodigo(d); setDiasPersonalizado(""); }}
                    style={!diasPersonalizado && diasCodigo === d ? { borderColor: "var(--teal)", color: "var(--teal)", fontWeight: 800 } : undefined}>
                    {d} {d === 1 ? "dia" : "dias"}
                  </button>
                ))}
                <input className="cdc-input" type="number" min="1" max="3650" value={diasPersonalizado}
                  onChange={(e) => setDiasPersonalizado(e.target.value)} placeholder="outro" style={{ width: 92 }} />
              </div>
            </div>
            <label style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-soft)" }}>
              Validade para uso (dias)
              <input className="cdc-input" type="number" min="1" max="90" value={validadeCodigo}
                onChange={(e) => setValidadeCodigo(parseInt(e.target.value, 10) || "")} style={{ width: 92, marginTop: 6, display: "block" }} />
            </label>
            <button type="button" className="cdc-btn-primary" disabled={gerando} onClick={gerarCodigo} style={{ padding: "11px 16px", fontWeight: 700 }}>
              <KeyRound size={15} /> {gerando ? "Gerando..." : "Gerar código"}
            </button>
          </div>
          {ultimoCodigo && (
            <div style={{ marginTop: 16, background: "var(--teal-soft)", borderRadius: 12, padding: "14px 16px", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <code style={{ fontSize: 20, fontWeight: 800, letterSpacing: "0.08em" }}>{ultimoCodigo.codigo}</code>
              <span style={{ fontSize: 13, color: "var(--ink-soft)" }}>libera {ultimoCodigo.dias} dia(s), uso único</span>
              <button type="button" className="cdc-btn-ghost" onClick={() => copiarCodigo(ultimoCodigo.codigo)} style={{ marginLeft: "auto" }}>
                {copiadoCodigo ? <Check size={15} /> : <Copy size={15} />} {copiadoCodigo ? "Copiado" : "Copiar"}
              </button>
            </div>
          )}
          {codigosOrdenados.length > 0 && (
            <div style={{ overflowX: "auto", marginTop: 18 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720, fontSize: 13 }}>
                <thead>
                  <tr style={{ color: "var(--ink-faint)", textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                    <th style={{ padding: "10px 8px" }}>Código</th>
                    <th style={{ padding: "10px 8px" }}>Libera</th>
                    <th style={{ padding: "10px 8px" }}>Criado em</th>
                    <th style={{ padding: "10px 8px" }}>Expira em</th>
                    <th style={{ padding: "10px 8px" }}>Status</th>
                    <th style={{ padding: "10px 8px", textAlign: "right" }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {codigosOrdenados.map((c) => {
                    const status = statusCodigo(c);
                    const visual = status === "ativo"
                      ? { label: "Ativo", cor: "var(--teal)", fundo: "var(--teal-soft)" }
                      : status === "usado"
                        ? { label: `Usado em ${formatarData(c.usadoEm)}`, cor: "var(--ink-soft)", fundo: "var(--paper-dark)" }
                        : { label: "Expirado", cor: "var(--expense)", fundo: "var(--expense-soft)" };
                    return (
                      <tr key={c.id} style={{ borderBottom: "1px solid var(--line)" }}>
                        <td style={{ padding: "12px 8px" }}><code style={{ fontWeight: 700, letterSpacing: "0.05em" }}>{c.id}</code></td>
                        <td style={{ padding: "12px 8px" }}>{c.dias} dia(s)</td>
                        <td style={{ padding: "12px 8px" }}>{formatarData(c.criadoEm)}</td>
                        <td style={{ padding: "12px 8px" }}>{formatarData(c.expiraEm)}</td>
                        <td style={{ padding: "12px 8px" }}>
                          <span style={{ display: "inline-flex", borderRadius: 999, padding: "4px 9px", fontWeight: 700, color: visual.cor, background: visual.fundo }}>{visual.label}</span>
                        </td>
                        <td style={{ padding: "12px 8px" }}>
                          <div style={{ display: "flex", gap: 7, justifyContent: "flex-end" }}>
                            {status === "ativo" && (
                              <button type="button" className="cdc-btn-ghost" onClick={() => copiarCodigo(c.id)}><Copy size={15} /> Copiar</button>
                            )}
                            <button type="button" className="cdc-btn-ghost" onClick={() => apagarCodigo(c)} style={{ color: "var(--expense)" }}>
                              <Trash2 size={15} /> Apagar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
      {elementoConfirmacao}
      {historicoDe && (
        <div className="cdc-overlay" onMouseDown={(e) => e.target === e.currentTarget && setHistoricoDe(null)}>
          <div className="cdc-dialog" role="dialog" aria-modal="true" aria-label={`Histórico de ${nomeDe(historicoDe)}`} style={{ maxWidth: 640 }}>
            <div className="cdc-dialog-head">
              <div>
                <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>Histórico de {nomeDe(historicoDe)}</div>
                <div style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 2 }}>{historicoDe.email || "Sem e-mail"}</div>
              </div>
              <button type="button" onClick={() => setHistoricoDe(null)} className="cdc-icon-btn" aria-label="Fechar" style={{ border: "none" }}>
                <X size={18} />
              </button>
            </div>
            <div className="cdc-dialog-body">
              <p style={{ fontSize: 13, color: "var(--ink-soft)", lineHeight: 1.6, margin: "0 0 16px" }}>
                Linha do tempo da assinatura, mais recente primeiro. O histórico registra cadastro, pagamentos, cortesias, códigos, bloqueios, edições do período de teste e exclusão a partir da ativação desta função. Eventos anteriores não existem e não foram inventados.
              </p>
              {carregandoHistorico ? (
                <p style={{ color: "var(--ink-soft)" }}>Carregando histórico...</p>
              ) : eventosHistorico.length === 0 ? (
                <p style={{ color: "var(--ink-soft)" }}>Nenhum evento registrado ainda para esta pessoa.</p>
              ) : (
                <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 0 }}>
                  {eventosHistorico.map((evento) => {
                    const { titulo, detalhe } = descreverEventoHistorico(evento);
                    return (
                      <li key={evento.id} style={{ display: "flex", gap: 12, padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
                        <History size={17} color="var(--teal)" style={{ flexShrink: 0, marginTop: 2 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 14 }}>{titulo}</div>
                          <div style={{ fontSize: 13, color: "var(--ink-soft)", lineHeight: 1.55, marginTop: 2 }}>{detalhe}</div>
                          <div style={{ fontSize: 12, color: "var(--ink-faint)", marginTop: 2 }}>{formatarDataHora(evento.criadoEm)}</div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
