import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, Home, MessageSquare, ChartColumn, Radar as RadarIco, LayoutGrid } from "lucide-react";
import type { Perfil } from "../lib/dados";
import { novoId, criarTarefa } from "../lib/dados";
import { usePrefs } from "../lib/preferencias";
import { consumirAnexos, contextoDoAparelho } from "../lib/contexto";
import { lerPrefs2, salvarPrefs2 } from "../lib/prefs2";
import { primeiroNome } from "../lib/auroraChat";
import { carregarTudo, executarDisparo, perguntarAurora, VAZIO, type Dados2 } from "./dados2";
import { Ctx, useA2, type A2, type Acao, type Aviso, type PrefNotif, type Bloco, type Cfg, type Conversa, type Msg, type Papel, type TelaId } from "./ctx";
import { ic, compacto, Capsula } from "./ui";
import { Splash, PerfilTela, Empresas, ConectarSpy, Inicio, Conversas, Voz, Beneficios } from "./TelasA";
import { ConversaTela, FolhaAprovacao } from "./TelasB";
import { Radar, Oportunidade, Analises, Tarefas, Automacoes, Avisos, TarefaDetalhe } from "./TelasC";
import { Conta } from "./Conta";
import { Empresa } from "./Empresa";
import { Equipe } from "./Equipe";
import { Leads, LeadDetalhe } from "./Leads";
import { Campanhas, CampanhaDetalhe, Previsao } from "./Marketing";
import { Financeiro } from "./Financeiro";
import { Conteudos, ConteudoDetalhe, Implementacoes, ImplementacaoDetalhe } from "./Entregas";
import { Clientes, ClienteDetalhe, Contratos, ContratoDetalhe } from "./Carteira";
import { Propostas, PropostaDetalhe, Reunioes, ReuniaoDetalhe } from "./Comercial";
import { Mais, Agentes, Playbooks, Memoria, Conexoes, Uso } from "./TelasD";
import { Trilho, PilulasWeb } from "./Web";
import { Lateral } from "./Lateral";
import { estadoNotif, pedirNotif, mostrarNotif } from "./notif";
import "./a2.css";

const ABAS: { id: TelaId; nome: string; i: any }[] = [{ id: "inicio", nome: "Início", i: Home }, { id: "conversas", nome: "Chat", i: MessageSquare }, { id: "analises", nome: "Análises", i: ChartColumn }, { id: "radar", nome: "Radar", i: RadarIco }, { id: "mais", nome: "Mais", i: LayoutGrid }];
const COM_BARRA = new Set<TelaId>(["inicio", "conversas", "analises", "radar", "mais", "tarefas", "automacoes", "agentes", "playbooks", "memoria", "conexoes", "uso", "oportunidade", "conta", "empresa", "equipe", "leads", "lead", "propostas", "proposta", "reunioes", "reuniao", "clientes", "cliente", "contratos", "contrato", "conteudos", "conteudo", "implementacoes", "implementacao", "financeiro", "campanhas", "campanha", "previsao"]);
const BARRA_ATIVA: Partial<Record<TelaId, TelaId>> = { conversa: "conversas", tarefas: "mais", automacoes: "mais", agentes: "mais", playbooks: "mais", memoria: "mais", conexoes: "mais", uso: "mais", oportunidade: "radar" };

const ler = <T,>(k: string, f: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } };
const gravar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };

const ASSUNTOS: Record<string, { titulo: string; texto: string; blocos: Bloco[]; chips?: string[] }> = {
  empresas: { titulo: "Empresas", texto: "Esta é a empresa em que estou trabalhando agora. Eu nunca misturo dados entre empresas.", blocos: [{ k: "empresa" }] },
  agentes: { titulo: "Agentes", texto: "Estes são os agentes da sua empresa e o estado de cada um.", blocos: [{ k: "agentes" }, { k: "acoes", itens: [{ nome: "Ver todos os agentes", fazer: "ir", p: "agentes" }] }] },
  tarefas: { titulo: "Tarefas e aprovações", texto: "Aqui estão o que espera por você: aprovações de envio e tarefas.", blocos: [{ k: "aprovacao" }, { k: "acoes", itens: [{ nome: "Abrir tarefas", fazer: "ir", p: "tarefas" }] }] },
  playbooks: { titulo: "Playbooks e biblioteca", texto: "Suas propostas e conteúdos salvos no SPY ficam na biblioteca.", blocos: [{ k: "acoes", itens: [{ nome: "Abrir biblioteca", fazer: "ir", p: "playbooks" }] }] },
  automacoes: { titulo: "Automações", texto: "Posso ligar e desligar aqui o que não envia nada a terceiros. O que envia mensagens sempre passa pela sua aprovação.", blocos: [{ k: "config" }, { k: "acoes", itens: [{ nome: "Ver automações", fazer: "ir", p: "automacoes" }] }] },
  conexoes: { titulo: "Conexões", texto: "O SPY CRM e o WhatsApp são essenciais. As outras chegam depois.", blocos: [{ k: "conexao" }] },
  memoria: { titulo: "Memória da Aurora", texto: "Isto é o que eu guardei sobre a sua empresa, com a origem de cada item. Você pode corrigir ou me pedir para esquecer.", blocos: [{ k: "memoria" }, { k: "acoes", itens: [{ nome: "Ver memória completa", fazer: "ir", p: "memoria" }] }] },
  uso: { titulo: "Plano e uso", texto: "Assim está o uso da Aurora na sua empresa.", blocos: [{ k: "uso" }] },
  equipe: { titulo: "Equipe e permissões", texto: "Você só vê e executa pela Aurora o que o seu cargo permite no SPY. Gerir equipe e permissões continua no SPY.", blocos: [] },
  configuracoes: { titulo: "Configurações", texto: "Ajusto aqui o que não tem efeito fora do app. O que envia algo a terceiros eu só faço com a sua confirmação.", blocos: [{ k: "config" }] },
};

const SEM_CHROME = new Set<TelaId>(["splash", "beneficios", "perfil", "empresas", "conectar", "voz"]);
const SEM_CAMPO = new Set<TelaId>(["splash", "beneficios", "perfil", "empresas", "conectar", "inicio", "conversa", "voz"]);
/** Campo "Pergunte à Aurora" presente em todas as telas que não têm o seu próprio; responde no chat principal. */
function CampoAurora() {
  const a = useA2(); const [t, setT] = useState("");
  return <Capsula valor={t} mudar={setT} ocupado={a.ocupado} enviar={(x) => { a.enviarPrincipal(x); setT(""); }} voz={() => a.ir("voz")} />;
}
/** Pedido para conversar só sobre um assunto, de forma mais pessoal: a Aurora abre um chat paralelo em vez de misturar com o principal. */
const CHAT_PESSOAL = [
  /\b(conversar|falar|papo|trocar ideia|bater um papo|tratar)\b.*\b(pessoal|com calma|em particular|separad[oa]|a s[oó]s|s[oó] sobre|somente sobre|apenas sobre)\b/i,
  /\b(abr[ae]|abrir|cri[ae]|criar|inici[ae]|iniciar|quero|vamos)\b.*\b(chat|conversa)\b.*\b(paralel[oa]|separad[oa]|particular|novo|nova)\b/i,
];
const quiserChatPessoal = (t: string) => CHAT_PESSOAL.some((r) => r.test(t));
const tituloDoAssunto = (t: string) => {
  const m = t.match(/\bsobre\s+(.+)$/i); const base = (m?.[1] ?? t).replace(/[.!?]+$/, "").trim();
  return (base.charAt(0).toUpperCase() + base.slice(1)).slice(0, 48) || "Conversa pessoal";
};
export default function Aurora2({ perfil, tasks, reunioes, recarregar, onSair }: { perfil: Perfil; tasks: any[]; reunioes: any[]; recarregar: () => void; onSair: () => void }) {
  const { prefs, mudar } = usePrefs();
  const uid = perfil.id;
  const [dados, setDados] = useState<Dados2>(VAZIO);
  const [pilha, setPilha] = useState<{ id: TelaId; p?: any }[]>(() => [{ id: ler(`a2_onb_${uid}`, false) || !!perfil.tenantId ? "inicio" : "splash" }]);
  const [papel, setPapel] = useState<Papel | null>(() => ler(`a2_papel_${uid}`, null));
  const [conversas, setConversas] = useState<Conversa[]>(() => ler(`a2_conv_${uid}`, []));
  const nova = (): Conversa => ({ id: novoId(), titulo: "Nova conversa", msgs: [], canal: "App", ts: Date.now() });
  const princ = (): Conversa => ({ id: "principal", titulo: "Chat principal", msgs: [], canal: "App", ts: Date.now() });
  const [menu, setMenu] = useState(false);
  const [lidos, setLidos] = useState<string[]>(() => ler(`a2_lidos_${uid}`, []));
  const [notif, setNotif] = useState(estadoNotif);
  const [npref, setNpref] = useState<PrefNotif>(() => ({ aprovacao: true, insight: true, aviso: true, silencio: false, ...ler(`a2_np_${uid}`, {}) }));
  const [disp, setDisp] = useState<string[]>(() => ler(`a2_disp_${uid}`, []));
  const [faixa, setFaixa] = useState<Aviso | null>(null); const faixaT = useRef<any>(0);
  const [convId, setConvId] = useState<string>(() => "__nova");
  const [rascunho, setRascunho] = useState<Conversa>(nova);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [cfg, setCfg] = useState<Cfg>(() => ({ alertaRisco: true, resumoDiario: true, repescagem: false, aprovacaoObrigatoria: true, ...ler(`a2_cfg_${uid}`, {}), }));
  const [apro, setApro] = useState<{ id: string; d: any } | null>(null);
  const [online, setOnline] = useState(typeof navigator === "undefined" || navigator.onLine);
  useEffect(() => { const f = () => setOnline(navigator.onLine); window.addEventListener("online", f); window.addEventListener("offline", f); return () => { window.removeEventListener("online", f); window.removeEventListener("offline", f); }; }, []);
  // ajustes na conta: ao entrar, o que está guardado no login vale (ou, se ainda não há nada, o deste aparelho sobe); depois, cada mudança é enviada
  const prefsSinc = useRef(false);
  useEffect(() => {
    let vivo = true; prefsSinc.current = false;
    void lerPrefs2().then((r) => {
      if (!vivo) return;
      if (r && (Object.keys(r.cfg ?? {}).length || Object.keys(r.npref ?? {}).length || r.papel)) {
        if (Object.keys(r.cfg ?? {}).length) setCfg((o) => { const n = { ...o, ...r.cfg } as Cfg; gravar(`a2_cfg_${uid}`, n); return n; });
        if (Object.keys(r.npref ?? {}).length) setNpref((o) => { const n = { ...o, ...r.npref }; gravar(`a2_np_${uid}`, n); return n; });
        if (r.papel) { setPapel(r.papel); gravar(`a2_papel_${uid}`, r.papel); }
      } else salvarPrefs2({ cfg, npref, papel });
      prefsSinc.current = true;
    });
    return () => { vivo = false; };
  }, [uid]);
  useEffect(() => { if (prefsSinc.current) salvarPrefs2({ cfg, npref, papel }); }, [cfg, npref, papel]);

  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);

  const aviso = useCallback((m: string) => { setToast(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(null), 3500); }, []);
  useEffect(() => { let ult = 0; const f = () => { if (Date.now() - ult > 4000) { ult = Date.now(); aviso("Não consegui carregar esta lista. Confira a conexão e tente de novo."); } }; window.addEventListener("a2-falha", f); return () => window.removeEventListener("a2-falha", f); }, [aviso]);
  const recarregarDados = useCallback(() => { if (perfil.tenantId) void carregarTudo(perfil.tenantId).then(setDados); }, [perfil.tenantId]);
  useEffect(() => {
    // iOS (app instalado) às vezes entrega uma janela mais curta que a tela (falta a altura da barra de status)
    const aj = () => {
      const st = (navigator as any).standalone === true || matchMedia("(display-mode: standalone)").matches;
      const h = Math.max(screen.height, screen.width);
      const falta = st && innerHeight > innerWidth && h - innerHeight >= 20 && h - innerHeight <= 90;
      document.documentElement.style.setProperty("--a2h", falta ? `${h}px` : "auto");
      document.documentElement.style.setProperty("--a2x", falta ? "40px" : "0px");
    };
    aj(); addEventListener("resize", aj); addEventListener("orientationchange", aj);
    return () => { removeEventListener("resize", aj); removeEventListener("orientationchange", aj); document.documentElement.style.removeProperty("--a2h"); document.documentElement.style.removeProperty("--a2x"); };
  }, []);
  useEffect(() => { recarregarDados(); const t = setInterval(recarregarDados, 60000); const v = () => { if (document.visibilityState === "visible") recarregarDados(); setNotif(estadoNotif()); }; document.addEventListener("visibilitychange", v); return () => { clearInterval(t); document.removeEventListener("visibilitychange", v); }; }, [recarregarDados]);
  useEffect(() => gravar(`a2_conv_${uid}`, conversas.slice(0, 40)), [conversas, uid]);

  const tela = pilha[pilha.length - 1];
  const ir = useCallback((id: TelaId, p?: any) => setPilha((s) => [...s, { id, p }]), []);
  const voltar = useCallback(() => setPilha((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const aba = useCallback((id: TelaId) => setPilha([{ id }]), []);

  useEffect(() => {
    const m = (e: MessageEvent) => { if (e.data?.tipo === "abrir") aba((e.data.tela as TelaId) ?? "avisos"); };
    navigator.serviceWorker?.addEventListener("message", m); return () => navigator.serviceWorker?.removeEventListener("message", m);
  }, [aba]);
  const avisos = useMemo<Aviso[]>(() => {
    const l: Aviso[] = [];
    for (const p of dados.aprovacoes) l.push({ id: `a${p.id}`, tipo: "aprovacao", titulo: p.descricao ?? "Disparo aguardando aprovação", texto: p.resumo_interpretado ?? "Precisa da sua aprovação antes de enviar.", quando: p.created_at, ref: p.id, lido: false });
    for (const f of dados.feed) l.push({ id: f.id, tipo: f.tipo, titulo: f.titulo, texto: f.texto.split("\n")[0], quando: f.quando, gravidade: f.gravidade, lido: !!f.lido });
    return l.filter((x) => x.tipo === "aprovacao" || !disp.includes(x.id)).map((x) => (lidos.includes(x.id) && x.tipo !== "aprovacao" ? { ...x, lido: true } : x)).sort((a, b) => +new Date(b.quando ?? 0) - +new Date(a.quando ?? 0));
  }, [dados.aprovacoes, dados.feed, lidos, disp]);
  const naoLidos = avisos.filter((x) => !x.lido).length;
  // pop-up do sistema: só para o que chegou depois da última conferência (a primeira carga apenas marca tudo como visto)
  useEffect(() => {
    if (!dados.carregado) return;
    const chave = `a2_nsv_${uid}`; const vistos = ler<string[] | null>(chave, null);
    const ids = avisos.map((x) => x.id);
    if (vistos === null) { gravar(chave, ids.slice(0, 300)); return; }
    const novos = avisos.filter((x) => !vistos.includes(x.id) && !x.lido);
    if (novos.length === 0) return;
    gravar(chave, [...ids, ...vistos].filter((v, i, a) => a.indexOf(v) === i).slice(0, 300));
    const h = new Date().getHours(); const quieto = npref.silencio && (h >= 22 || h < 7);
    const quer = novos.filter((x) => (x.tipo === "aprovacao" ? npref.aprovacao : x.tipo === "insight" ? npref.insight : npref.aviso));
    if (quer.length === 0 || quieto) return;
    if (document.visibilityState === "visible") { setFaixa(quer[0]); clearTimeout(faixaT.current); faixaT.current = setTimeout(() => setFaixa(null), 6000); return; }
    if (quer.length === 1) void mostrarNotif(quer[0].titulo, quer[0].texto, quer[0].id);
    else void mostrarNotif(`${quer.length} avisos novos da Aurora`, quer.slice(0, 3).map((x) => x.titulo).join(" · "), "a2-lote");
  }, [avisos, dados.carregado, uid, npref]);
  // número no ícone do app
  useEffect(() => { try { const n = navigator as any; if (naoLidos > 0) void n.setAppBadge?.(naoLidos); else void n.clearAppBadge?.(); } catch { /* sem suporte */ } }, [naoLidos]);

  const [largo, setLargo] = useState(() => typeof matchMedia === "function" && matchMedia("(min-width: 1024px)").matches);
  useEffect(() => { if (typeof matchMedia !== "function") return; const m = matchMedia("(min-width: 1024px)"); const f = () => setLargo(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const conv = conversas.find((c) => c.id === convId) ?? (convId === "principal" ? princ() : rascunho);
  const salvar = useCallback((c0: Conversa) => {
    const c: Conversa = { ...c0, msgs: c0.msgs.map((m) => (m.ts ? m : { ...m, ts: Date.now() })) };
    setConversas((l) => (l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [c, ...l]));
    setConvId(c.id);
  }, []);

  /** Blocos que a Aurora junta à resposta, com números reais do SPY (nunca inventados). */
  const blocosPara = useCallback((t: string): Bloco[] => {
    const r = dados.resumo; const b: Bloco[] = [];
    if (/resultado|m[eê]s|receita|faturamento|vendas|funil|pipeline|como (est[aá]|foi)/i.test(t) && r) {
      const itens: { v: string; l: string }[] = [];
      if (r.financeiro) itens.push({ v: compacto(r.financeiro.receitaMes), l: "Receita do mês" });
      if (r.pipeline) itens.push({ v: compacto(r.pipeline.valorAberto), l: "Pipeline aberto" }, { v: String(r.pipeline.quentes), l: "Leads quentes" });
      if (itens.length) b.push({ k: "kpis", itens: itens.slice(0, 3) });
    }
    if (/follow|repesca|sem contato|parad|esfri|retomar/i.test(t)) b.push({ k: "acoes", itens: [{ nome: "Preparar follow-ups", fazer: "preparar" }, { nome: "Criar tarefa", fazer: "tarefa", p: t }] });
    return b;
  }, [dados.resumo]);

  const enviar = useCallback(async (texto: string, base?: Conversa): Promise<void> => {
    const t = texto.trim(); if (!t || ocupado) return;
    let c: Conversa = base ?? conv;
    if (c.id === "principal" && quiserChatPessoal(t)) {
      const titulo = tituloDoAssunto(t);
      salvar({ ...c, ts: Date.now(), msgs: [...c.msgs, { id: novoId(), role: "user", texto: t }, { id: novoId(), role: "aurora", texto: `Certo. Abri um chat só sobre "${titulo}" para conversarmos com calma. Ele fica em Chats paralelos, e o principal continua como está.`, estado: "assistente" }] });
      c = { id: novoId(), titulo, canal: "App", ts: Date.now(), msgs: [] };
    }
    if (c.msgs.length === 0 && c.id !== "principal" && c.titulo === "Nova conversa") c = { ...c, titulo: t.slice(0, 48) };
    c = { ...c, ts: Date.now(), msgs: [...c.msgs, { id: novoId(), role: "user", texto: t }] };
    salvar(c); setOcupado(true); setErro(null);
    if (tela.id !== "conversa") ir("conversa");
    try {
      const r = await perguntarAurora(t, contextoDoAparelho(uid) + consumirAnexos());
      const blocos = [...(r.blocos ?? []), ...blocosPara(t)] as Bloco[];
      c = { ...c, msgs: [...c.msgs, { id: novoId(), role: "aurora", texto: r.texto, blocos, estado: blocos.some((x) => x.k === "kpis") ? "analisando" : "assistente", novo: true }] };
      salvar(c);
      if (/follow|disparo|enviar|mensagem/i.test(t)) recarregarDados();
    } catch (e: any) {
      if (e?.message === "401") { aviso("Sua sessão expirou. Entre de novo."); onSair(); return; }
      setErro(e instanceof TypeError ? "Sem conexão com a internet. Confira e tente de novo." : e?.message ?? "Não consegui falar com a Aurora agora.");
    } finally { setOcupado(false); }
  }, [conv, ocupado, salvar, tela.id, ir, blocosPara, recarregarDados, aviso, onSair, uid]);

  const abrirAprovacao = useCallback((id?: string) => {
    const d = id ? dados.aprovacoes.find((a) => a.id === id) : dados.aprovacoes[0];
    if (!d) { aviso("Não há nada esperando a sua aprovação agora."); return; }
    setApro({ id: d.id, d });
  }, [dados.aprovacoes, aviso]);
  const aprovarEnviar = useCallback(async () => {
    if (!apro) return;
    const e = await executarDisparo(apro.id);
    setApro(null);
    if (e) { aviso(e); return; }
    aviso("Aprovado. O SPY está enviando.");
    const c: Conversa = { ...conv, msgs: [...conv.msgs, { id: novoId(), role: "aurora", texto: "Pronto, aprovei e mandei executar. Vou registrar quem aprovou, quando e o resultado.", estado: "resultado", blocos: [{ k: "chips", itens: ["Como foi o envio?", "Criar tarefa de acompanhamento"] }] }] };
    salvar(c); recarregarDados();
  }, [apro, aviso, conv, salvar, recarregarDados]);

  const abrirAssunto = useCallback((id: string) => {
    const a = ASSUNTOS[id]; if (!a) return;
    const ja = conversas.find((x) => x.assunto === id);
    if (ja) { setConvId(ja.id); ir("conversa"); return; }
    const c: Conversa = { id: novoId(), titulo: a.titulo, assunto: id, canal: "App", ts: Date.now(), msgs: [{ id: novoId(), role: "aurora", texto: a.texto, blocos: a.blocos, estado: "assistente" }] };
    salvar(c); ir("conversa");
  }, [salvar, ir, conversas]);

  const fazer = useCallback(async (a: Acao) => {
    if (a.fazer === "ir") ir(a.p as TelaId);
    else if (a.fazer === "preparar") void enviar("Prepare follow-ups para os leads sem contato e me mande para aprovar.");
    else if (a.fazer === "tarefa") {
      const e = await criarTarefa(perfil, String(a.p ?? "Tarefa criada pela Aurora").slice(0, 120), null);
      aviso(e ?? "Tarefa criada. Está em Tarefas."); if (!e) recarregar();
    } else if (a.fazer === "aprovacao") abrirAprovacao(a.p);
  }, [ir, enviar, perfil, aviso, recarregar, abrirAprovacao]);

  const mudarCfg = useCallback((k: keyof Cfg, v: boolean) => {
    if (k === "aprovacaoObrigatoria") { aviso("A aprovação antes de enviar mensagens não pode ser desligada."); return; }
    const n = { ...cfg, [k]: v } as Cfg; setCfg(n); gravar(`a2_cfg_${uid}`, n);
    const nome = { alertaRisco: "Alertas de risco", resumoDiario: "Resumo diário", repescagem: "Repescagem automática" }[k as "alertaRisco"];
    const c: Conversa = { ...conv, msgs: [...conv.msgs, { id: novoId(), role: "aurora", estado: "resultado", texto: `${nome} ${v ? "ligado" : "desligado"}. Já vale agora.`, blocos: [{ k: "chips", itens: ["Mudar tema", "Ver conexões", "O que você lembra de mim?"] }] }] };
    salvar(c);
  }, [cfg, conv, salvar, uid, aviso]);

  const valor: A2 = useMemo(() => ({
    perfil, dados, recarregarDados, tarefas: tasks, recarregarTarefas: recarregar, papel,
    definirPapel: (p) => { setPapel(p); gravar(`a2_papel_${uid}`, p); },
    ir, voltar, aba, param: tela.p, conv, conversas, ocupado, erro,
    enviar: (t) => void enviar(t), enviarNova: (t) => void enviar(t, nova()), enviarPrincipal: (t) => void enviar(t, conversas.find((c) => c.id === "principal") ?? princ()),
    npref, mudarNpref: (p) => setNpref((o) => { const n = { ...o, ...p }; gravar(`a2_np_${uid}`, n); return n; }),
    dispensar: (id) => setDisp((l) => { const n = [id, ...l].slice(0, 400); gravar(`a2_disp_${uid}`, n); return n; }),
    abrirAviso: (id) => { const x = avisos.find((y) => y.id === id); if (!x) return; setLidos((l) => { const n = l.includes(id) ? l : [id, ...l].slice(0, 400); gravar(`a2_lidos_${uid}`, n); return n; }); setFaixa(null); if (x.tipo === "aprovacao" && x.ref) abrirAprovacao(x.ref); else ir("avisos"); },
    limparAvisos: () => { const ids = avisos.map((x) => x.id); setLidos((l) => { const n = [...new Set([...ids, ...l])].slice(0, 400); gravar(`a2_lidos_${uid}`, n); return n; }); setDisp((l) => { const n = [...new Set([...ids, ...l])].slice(0, 400); gravar(`a2_disp_${uid}`, n); return n; }); },
    lerAviso: (id) => setLidos((l) => { const n = l.includes(id) ? l : [id, ...l].slice(0, 400); gravar(`a2_lidos_${uid}`, n); return n; }), lerTodos: () => setLidos((l) => { const n = [...avisos.map((x) => x.id), ...l].filter((v, i, a) => a.indexOf(v) === i).slice(0, 400); gravar(`a2_lidos_${uid}`, n); return n; }),
    reunioes, avisos, naoLidos, notif, ativarNotif: () => { void pedirNotif().then((e) => { setNotif(e); aviso(e === "ativas" ? "Notificações ativadas." : e === "bloqueada" ? "O iPhone bloqueou as notificações. Ative em Ajustes." : "Este aparelho não aceita notificações aqui."); }); },
    irChat: () => { setConvId("principal"); setMenu(false); setPilha([{ id: "conversa" }]); },
    podeVoltar: pilha.length > 1, largo, telaId: tela.id, cheia: !SEM_CHROME.has(tela.id),
    abrirPrincipal: () => { setConvId("principal"); setMenu(false); ir("conversa"); }, menu, abrirMenu: () => setMenu(true), fecharMenu: () => setMenu(false), fazer: (a) => void fazer(a), abrirAssunto,
    novaConversa: () => { setRascunho(nova()); setConvId("__nova"); setMenu(false); ir("conversa"); },
    abrirConversa: (id) => { setConvId(id); setMenu(false); ir("conversa"); },
    renomearConversa: (id, titulo) => { const t = titulo.trim().slice(0, 60); if (t && id !== "principal") setConversas((l) => l.map((c) => (c.id === id ? { ...c, titulo: t } : c))); },
    apagarConversa: (id) => { setConversas((l) => l.filter((c) => c.id !== id || c.id === "principal")); if (convId === id) setConvId("__nova"); },
    cfg, mudarCfg, aviso, sair: onSair, apro, abrirAprovacao, fecharAprovacao: () => setApro(null), aprovarEnviar: () => void aprovarEnviar(),
    tema: prefs.tema === "claro" ? "claro" : "escuro", mudarTema: (t) => { mudar({ tema: t }); aviso(`Tema ${t === "claro" ? "claro" : "escuro"} aplicado.`); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [largo, perfil, dados, tasks, papel, tela, conv, conversas, menu, pilha, npref, reunioes, avisos, naoLidos, notif, ocupado, erro, cfg, apro, prefs.tema, enviar, fazer, mudarCfg, abrirAprovacao, aprovarEnviar]);

  const nome = primeiroNome(perfil.nome);
  const T = tela.id;
  const ativa = BARRA_ATIVA[T] ?? T;
  return (
    <Ctx.Provider value={valor}>
      <div className={"a2" + (largo ? " a2-web" : "")}>{largo && !SEM_CHROME.has(T) && <Trilho />}<div className="a2-frame">
        {!online && <div className="a2-banner" role="status">Sem conexão. O que já carregou continua aqui.</div>}
        {online && perfil.tenantId && dados.carregado && (dados.falhas ?? 0) > 0 && <div className="a2-banner" role="status">Parte dos dados não carregou e algumas telas podem aparecer vazias. <button onClick={recarregarDados}>Tentar de novo</button></div>}
        {online && !perfil.tenantId && T !== "splash" && <div className="a2-banner" role="status">SPY desconectado: respondo sem dados da sua empresa. <button onClick={() => ir("conectar")}>Conectar SPY CRM</button></div>}
        <div className="a2-screen" key={T + (T === "conversa" ? conv.id : "")}>
          {T === "splash" && <Splash fim={() => ir("beneficios")} />}
          {T === "beneficios" && <Beneficios fim={() => ir("perfil")} voltar={voltar} />}
          {T === "perfil" && <PerfilTela />}
          {T === "empresas" && <Empresas />}
          {T === "conectar" && <ConectarSpy fim={() => { gravar(`a2_onb_${uid}`, true); aba("inicio"); }} />}
          {T === "inicio" && <Inicio nome={nome} />}
          {T === "conversa" && <ConversaTela />}
          {T === "conversas" && <Conversas />}
          {T === "voz" && <Voz />}
          {T === "radar" && <Radar />}
          {T === "oportunidade" && <Oportunidade />}
          {T === "analises" && <Analises />}
          {T === "tarefas" && <Tarefas />}
          {T === "automacoes" && <Automacoes />}
          {T === "mais" && <Mais />}
          {T === "agentes" && <Agentes />}
          {T === "playbooks" && <Playbooks />}
          {T === "memoria" && <Memoria />}
          {T === "conexoes" && <Conexoes />}
          {T === "uso" && <Uso />}
          {T === "avisos" && <Avisos />}
          {T === "tarefa" && <TarefaDetalhe />}
          {T === "conta" && <Conta />}
          {T === "empresa" && <Empresa />}
          {T === "equipe" && <Equipe />}
          {T === "leads" && <Leads />}
          {T === "lead" && <LeadDetalhe />}
          {T === "propostas" && <Propostas />}
          {T === "proposta" && <PropostaDetalhe />}
          {T === "reunioes" && <Reunioes />}
          {T === "reuniao" && <ReuniaoDetalhe />}
          {T === "clientes" && <Clientes />}
          {T === "cliente" && <ClienteDetalhe />}
          {T === "contratos" && <Contratos />}
          {T === "contrato" && <ContratoDetalhe />}
          {T === "conteudos" && <Conteudos />}
          {T === "conteudo" && <ConteudoDetalhe />}
          {T === "implementacoes" && <Implementacoes />}
          {T === "implementacao" && <ImplementacaoDetalhe />}
          {T === "financeiro" && <Financeiro />}
          {T === "campanhas" && <Campanhas />}
          {T === "campanha" && <CampanhaDetalhe />}
          {T === "previsao" && <Previsao />}
          {!SEM_CAMPO.has(T) && <CampoAurora />}
        </div>
        {(COM_BARRA.has(T) || (T === "conversa" && conv.id === "principal")) && (
          <nav className="a2-nav" aria-label="Navegação principal">
            {ABAS.map((a) => <button key={a.id} className={ativa === a.id ? "on" : ""} aria-current={ativa === a.id ? "page" : undefined} onClick={() => (a.id === "conversas" ? valor.irChat() : aba(a.id))}>{ic(a.i, 24)}{a.nome}</button>)}
          </nav>
        )}
        {largo && !SEM_CHROME.has(T) && <PilulasWeb />}
        {menu && <Lateral />}
        {apro && <FolhaAprovacao />}
        {faixa && <button className="a2-faixa" onClick={() => valor.abrirAviso(faixa.id)} aria-label={`Aviso: ${faixa.titulo}`}><span className="ic">{ic(Bell, 18)}</span><span className="tx"><b>{faixa.titulo}</b><small>{faixa.texto}</small></span></button>}
        {toast && <div className="a2-toast" role="status">{toast}</div>}
      </div></div>
    </Ctx.Provider>
  );
}
export { ASSUNTOS };
