import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowUp, Check, ChevronDown, Copy, Heart, MicOff, PhoneOff, Share2, ClipboardList, Clock, Download, Gift, LayoutGrid, Lightbulb, List, Mic, MessageCircle,
  LogOut, Menu, Phone, Plus, Search, ShieldCheck, Sparkles, SquarePlus, SquareCheckBig, Trash2,
} from "lucide-react";
import { SPY_URL, spyFetch } from "../lib/supabase";
import { createContext, useContext } from "react";
import type { Perfil } from "../lib/dados";
import { Palette, Pencil, Zap, Sparkles as Brilho, Volume2, Laptop, TriangleAlert, ScanSearch, ChartColumn } from "lucide-react";
import { usePrefs, type Prefs } from "../lib/preferencias";
import AcompanharTela, { TELAS, type Acompanhar } from "./Acompanhar";
import PainelAurora from "../components/PainelAurora";
import { carregarCanais } from "../lib/dados";
import { dia, hora, diaSemanaMes } from "../lib/tempo";
import { boasVindas, comando, fechamento, ORDEM, pergunta, responder, type Etapa } from "../lib/configPorConversa";
import Personalizar from "../components/Personalizar";
import Checklist from "./Checklist";
import Ideias from "./Ideias";
import SpyEmbed from "./SpyEmbed";
import { ATALHOS_AURORA, primeiroNome, saudacaoDaAurora, trechosDaResposta } from "../lib/auroraChat";
import { useAuroraVoice, MENSAGEM_DE_ERRO_DE_VOZ, type ErroDeVoz } from "../hooks/useAuroraVoice";
import { AuroraMascote, type MascoteModo } from "../components/AuroraMascote";

import "../aurora-app.css";

interface Msg { id: string; role: "aurora" | "user"; text: string; opcoes?: string[]; novo?: boolean; curtiu?: boolean; local?: boolean }
interface Conversa { id: string; titulo: string; msgs: Msg[]; atualizada: number }

const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

/** "em 4 min", "em 2 h" ou "ter., 14:30" para reuniões mais distantes. */
function quando(iso: string): string {
  const min = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `em ${min} min`;
  if (min < 24 * 60) return `em ${Math.round(min / 60)} h`;
  return `${diaSemanaMes(iso)}, ${hora(iso)}`;
}

/** Negrito (**assim**) dentro de uma linha. */
const AbrirLink = createContext<(destino: string) => void>(() => {});
const PADRAO_LINK = /(https?:\/\/[^\s)<>]+|\/app\/[^\s)<>]*)/g;
/** Endereços na resposta viram link: os do SPY abrem aqui dentro, os de fora abrem em nova aba. */
function ComLinks({ texto }: { texto: string }) {
  const abrir = useContext(AbrirLink);
  return <>{texto.split(PADRAO_LINK).map((p, i) => {
    if (i % 2 === 0) return <span key={i}>{p}</span>;
    const limpo = p.replace(/[.,;:!?]+$/, ""); const resto = p.slice(limpo.length);
    return <span key={i}><a className="aa-link" href={limpo} onClick={(e) => { e.preventDefault(); abrir(limpo); }}>{limpo.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a>{resto}</span>;
  })}</>;
}
function Inline({ texto }: { texto: string }) {
  return <>{trechosDaResposta(texto).map((t, i) => (t.negrito ? <b key={i}><ComLinks texto={t.texto} /></b> : <span key={i}><ComLinks texto={t.texto} /></span>))}</>;
}

/** Resposta da Aurora: parágrafos e listas ("- item", "• item", "1. item"), como no app de referência. */
function Corpo({ texto }: { texto: string }) {
  const blocos: Array<{ lista: boolean; linhas: string[]; tabela?: boolean }> = [];
  for (const bruta of texto.replace(/\r/g, "").split("\n")) {
    const linha = bruta.trim();
    if (!linha) { blocos.push({ lista: false, linhas: [] }); continue; }
    const item = linha.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/);
    const ultimo = blocos[blocos.length - 1];
    if ((linha.match(/\|/g) ?? []).length >= 2) {
      if (ultimo && ultimo.tabela) ultimo.linhas.push(linha); else blocos.push({ lista: false, tabela: true, linhas: [linha] });
    } else if (item) {
      if (ultimo && ultimo.lista) ultimo.linhas.push(item[1]);
      else blocos.push({ lista: true, linhas: [item[1]] });
    } else if (ultimo && !ultimo.lista && ultimo.linhas.length) ultimo.linhas.push(linha);
    else blocos.push({ lista: false, linhas: [linha] });
  }
  return (
    <>
      {blocos.filter((b) => b.linhas.length).map((b, i) =>
        b.tabela
          ? <pre key={i} className="aa-pre">{b.linhas.filter((l) => !/^\|?[\s:|-]+\|?$/.test(l)).join("\n")}</pre>
          : b.lista
          ? <ul key={i}>{b.linhas.map((l, j) => <li key={j}><Inline texto={l} /></li>)}</ul>
          : <p key={i}><Inline texto={b.linhas.join("\n")} /></p>
      )}
    </>
  );
}

/** Resposta nova da Aurora aparece aos poucos (palavra por palavra), como em app de conversa. Toque para mostrar tudo. */
function Digitando({ texto, aoCrescer, aoTerminar }: { texto: string; aoCrescer: () => void; aoTerminar: () => void }) {
  const partes = useMemo(() => texto.split(/(\s+)/), [texto]);
  const [n, setN] = useState(0);
  const cresce = useRef(aoCrescer); cresce.current = aoCrescer;
  const termina = useRef(aoTerminar); termina.current = aoTerminar;
  useEffect(() => {
    if (n >= partes.length) { termina.current(); return; }
    const t = setTimeout(() => { setN((x) => Math.min(partes.length, x + 3)); cresce.current(); }, 34);
    return () => clearTimeout(t);
  }, [n, partes.length]);
  let parcial = partes.slice(0, n).join("");
  if ((parcial.match(/\*\*/g) ?? []).length % 2) parcial += "**";   // negrito ainda aberto não aparece como asteriscos
  return <Corpo texto={parcial} />;
}

/** A Aurora (personagem). Tocar nela faz ela acenar e ficar feliz. */
/** Objetos que aparecem junto da Aurora no retrato redondo, conforme o que ela faz: notebook escrevendo, painel que escaneia, gráfico, pensamentos, ondas. */
function Adereco({ est }: { est: string }) {
  if (est === "trab") return (
    <div className="aa-ad aa-ad-note" aria-hidden>
      <svg viewBox="0 0 120 80" width="100%" height="100%">
        <rect x="14" y="2" width="92" height="56" rx="6" fill="#1d1238" stroke="#a78bfa" strokeWidth="2.4" />
        {[0, 1, 2, 3].map((i) => <path key={i} className="aa-escreve" style={{ animationDelay: `${i * 0.55}s` }} d={`M24 ${14 + i * 11} H${52 + ((i * 23) % 40)}`} stroke={i % 2 ? "#5eead4" : "#e9e1ff"} strokeWidth="3.4" strokeLinecap="round" fill="none" />)}
        <rect className="aa-cursor" x="96" y="46" width="4" height="8" rx="1" fill="#c4b5fd" />
        <path d="M2 62 H118 L120 72 Q120 78 112 78 H8 Q0 78 0 72 Z" fill="#cdbdf6" stroke="#8b5cf6" strokeWidth="1.6" />
        <rect x="44" y="66" width="32" height="4" rx="2" fill="#8b5cf6" opacity=".55" />
      </svg>
      <em className="aa-teclas"><u /><u /><u /></em>
    </div>
  );
  if (est === "analisa") return (
    <div className="aa-ad aa-ad-scan" aria-hidden>
      <svg viewBox="0 0 80 64" width="100%" height="100%"><rect x="1.5" y="1.5" width="77" height="61" rx="8" fill="rgba(124,58,237,.28)" stroke="#c4b5fd" strokeWidth="1.6" />
        <circle cx="34" cy="28" r="13" fill="none" stroke="#e9e1ff" strokeWidth="3" /><path d="M44 38 L58 52" stroke="#e9e1ff" strokeWidth="4" strokeLinecap="round" /></svg>
      <b className="aa-varre" />
    </div>
  );
  if (est === "olha") return (
    <div className="aa-ad aa-ad-holo" aria-hidden>
      <svg viewBox="0 0 80 64" width="100%" height="100%"><rect x="1.5" y="1.5" width="77" height="61" rx="8" fill="rgba(124,58,237,.3)" stroke="#c4b5fd" strokeWidth="1.6" />
        {[0, 1, 2, 3].map((i) => <rect key={i} className="am-barra" style={{ animationDelay: `${i * 0.18}s` }} x={12 + i * 16} y="26" width="10" height="28" rx="2.5" fill="#e9e1ff" />)}
        <path className="am-linha" d="M10 22 L28 14 L46 19 L62 8 L72 11" fill="none" stroke="#5eead4" strokeWidth="2.2" strokeLinecap="round" /></svg>
    </div>
  );
  if (est === "pensa") return <div className="aa-ad aa-ad-dots" aria-hidden><u /><u /><u /></div>;
  if (est === "ouve") return <div className="aa-ad aa-ad-ondas" aria-hidden><i /><i /><i /></div>;
  return null;
}

/** Retrato redondo da Aurora (rosto e fones sobre fundo preto), como o perfil do Muse; o lápis abre a personalização. */
function Retrato({ modo, d, editar }: { modo: MascoteModo; d: number; editar?: () => void }) {
  const S = Math.round(d * 1.5);
  const est = modo === "listening" ? "ouve" : modo === "thinking" ? "pensa" : modo === "analyzing" || modo === "typing" ? "analisa" : modo === "speaking" ? "fala" : modo === "executing" || modo === "writing" ? "trab" : modo === "viewing" ? "olha" : modo === "error" || modo === "warning" ? "erro" : "";
  const rotulo: Record<string, string> = { ouve: "Ouvindo", pensa: "Pensando", analisa: "Analisando", fala: "Falando", trab: "Trabalhando", olha: "Olhando os dados", erro: "Algo deu errado" };
  const ic = d > 100 ? 18 : 14; // altura da mascote inteira; só o rosto aparece no círculo
  return (
    <div className={`aa-retrato${est ? ` aa-st-${est}` : ""}`} style={{ width: d, height: d }}>
      {est && <i className="aa-ring" aria-hidden />}
      <div className="aa-retrato-in" style={{ width: d, height: d }}>
        <div style={{ position: "absolute", left: d / 2 - 0.381 * S, top: d * 0.5 - 0.236 * S }}>
          <Avatar modo={modo} tamanho={S} />
        </div>
        <Adereco est={est} />
      </div>
      {est && <span className="aa-badge" role="status" aria-label={rotulo[est]} title={rotulo[est]}>
        {est === "ouve" ? <span className="aa-eq"><u /><u /><u /><u /></span> : est === "pensa" ? <Brilho size={ic} /> : est === "analisa" ? <ScanSearch size={ic} /> : est === "fala" ? <Volume2 size={ic} /> : est === "trab" ? <Laptop size={ic} /> : est === "olha" ? <ChartColumn size={ic} /> : <TriangleAlert size={ic} />}
      </span>}
      {editar && <button className="aa-retrato-lapis" onClick={editar} aria-label="Personalizar a Aurora"><Pencil size={d > 150 ? 22 : 16} /></button>}
    </div>
  );
}

function Avatar({ modo, tamanho }: { modo: MascoteModo; tamanho: number }) {
  const [feliz, setFeliz] = useState(false);
  const toque = () => {
    if (tamanho < 90) return;
    setFeliz(true); try { navigator.vibrate?.(12); } catch { /* sem vibração */ }
    setTimeout(() => setFeliz(false), 1600);
  };
  return (
    <div className="aa-avatar" style={{ width: tamanho, height: tamanho }} onClick={toque}>
      <AuroraMascote modo={feliz ? "happy" : modo} size={tamanho} />
    </div>
  );
}

const ICONE = 26;

/**
 * Aurora como aplicativo: página em tela cheia (/aurora), instalável no celular e no computador (PWA própria,
 * com ícone e nome "Aurora"). Fala com o mesmo POST /api/ai/aurora-chat do balão do SPY — quem decide quem é a
 * pessoa e o que ela pode ver continua sendo o n8n, a partir do token de login.
 */
type Vista = "chat" | "checklist" | "ideias" | "spy" | Acompanhar;

export default function AuroraApp({ perfil, tasks, reunioes, recarregar, onSair }: { perfil: Perfil; tasks: any[]; reunioes: any[]; recarregar: () => void; onSair: () => void }) {
  const user = { id: perfil.id, name: perfil.nome };
  const { prefs, pronto, mudar, restaurar } = usePrefs();
  const nomeIA = prefs.nome.trim() || "Aurora";
  const chamar = prefs.chamar.trim() || primeiroNome(perfil.nome);
  const [personalizar, setPersonalizar] = useState(false);
  const [vista, setVista] = useState<Vista>(() => (prefs.telaInicial === "checklist" ? "checklist" : prefs.telaInicial === "ideias" ? "ideias" : "chat"));
  const [spyRota, setSpyRota] = useState("hoje");
  const [spyAberto, setSpyAberto] = useState(false); // depois da 1ª visita o SPY fica montado (escondido) para não perder onde você estava
  const [aviso, setAviso] = useState<string | null>(null);
  const toast = {
    info: (m: string) => { setAviso(m); setTimeout(() => setAviso(null), 5000); },
    success: (m: string) => { setAviso(m); setTimeout(() => setAviso(null), 3000); },
  };

  const chave = `spy_aurora_app_conversas_${user?.id ?? "anon"}`;
  const [conversas, setConversas] = useState<Conversa[]>(() => {
    try { return JSON.parse(localStorage.getItem(chave) || "[]"); } catch { return []; }
  });
  const [atualId, setAtualId] = useState<string>(() => novoId());
  const [pilha, setPilha] = useState<string[]>([]);   // conversas por onde passei, para o botão Voltar
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [falando, setFalando] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [parcial, setParcial] = useState("");
  const [gaveta, setGaveta] = useState<null | "conversas" | "menu">(null);
  const [busca, setBusca] = useState("");
  const [painel, setPainel] = useState(false);   // painel de configuração da Aurora (o presente)
  const [canais, setCanais] = useState<Array<{ id: string; name: string; status: string }>>([]);
  const [confirmando, setConfirmando] = useState<string | null>(null);   // id da conversa (ou "todas") esperando a confirmação de excluir
  const [aba, setAba] = useState<"agenda" | "atalhos">("agenda");
  const [aberto, setAberto] = useState({ prog: true, hoje: true, ontem: true });
  const [instalar, setInstalar] = useState<any>(null);
  const [semRede, setSemRede] = useState(typeof navigator !== "undefined" && navigator.onLine === false);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [chamando, setChamando] = useState(false);
  const [mudo, setMudo] = useState(false);
  const ultimaRef = useRef("");
  const tentativasRef = useRef(0);
  const toqueRef = useRef<{ x: number; y: number } | null>(null);
  const tocar = () => { try { navigator.vibrate?.(10); } catch { /* aparelho sem vibração */ } };
  const fimRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const carregandoRef = useRef(false);
  carregandoRef.current = carregando;

  useEffect(() => {
    const on = () => setSemRede(false), off = () => setSemRede(true);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  // Botão "Instalar o app": guarda o evento do navegador (Android/computador).
  useEffect(() => {
    const aoInstalar = (e: Event) => { e.preventDefault(); setInstalar(e); };
    window.addEventListener("beforeinstallprompt", aoInstalar);
    return () => window.removeEventListener("beforeinstallprompt", aoInstalar);
  }, []);

  // Saudação local (nunca enviada à Aurora) quando a conversa está vazia.
  useEffect(() => {
    const texto = saudacaoDaAurora(chamar, nomeIA);
    if (msgs.length === 0 && user) setMsgs([{ id: "saudacao", role: "aurora", text: texto }]);
    else if (msgs.length === 1 && msgs[0].id === "saudacao" && msgs[0].text !== texto) setMsgs([{ ...msgs[0], text: texto }]);
  }, [msgs.length, user, nomeIA, chamar]);

  useEffect(() => { if (msgs.length === 1 && msgs[0].id === "saudacao") return; fimRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, carregando]);

  // canais (números de WhatsApp) para o bloco "Canais" da barra lateral
  useEffect(() => { if (perfil.tenantId) carregarCanais(perfil.tenantId).then((l) => setCanais(l.map((c: any) => ({ id: c.id, name: c.name, status: c.status })))).catch(() => {}); }, [perfil.tenantId]);

  // Guarda a conversa neste aparelho (só as que têm pergunta do usuário).
  useEffect(() => {
    const reais = msgs.filter((m) => m.id !== "saudacao");
    if (!reais.some((m) => m.role === "user")) return;
    setConversas((prev) => {
      const titulo = (reais.find((m) => m.role === "user")?.text ?? "Conversa").slice(0, 60);
      const resto = prev.filter((c) => c.id !== atualId);
      const lista = [{ id: atualId, titulo, msgs: reais.map((m) => ({ ...m, novo: false })), atualizada: Date.now() }, ...resto].slice(0, 40);
      try { localStorage.setItem(chave, JSON.stringify(lista)); } catch { /* armazenamento cheio: segue sem guardar */ }
      return lista;
    });
  }, [msgs, atualId, chave]);

  // ── configuração por conversa (nome, cor, fuso, horário...): resolvida aqui, no aparelho, sem ir para a IA ──
  const etapaRef = useRef<Etapa | null>(null);
  const anteriorRef = useRef<Partial<Prefs> | null>(null);
  const iniciouRef = useRef(false);
  const navegouRef = useRef(false);
  const prefsRef = useRef(prefs); prefsRef.current = prefs;
  const falarLocal = (deUsuario: string | null, texto: string, opcoes?: string[]) =>
    setMsgs((p) => [
      ...p.filter((m) => m.id !== "saudacao" && m.id !== "sugestoes"),
      ...(deUsuario ? [{ id: novoId(), role: "user" as const, text: deUsuario }] : []),
      { id: novoId(), role: "aurora" as const, text: texto, opcoes, novo: true, local: true },
    ]);
  const aplicarMudancas = (m: Partial<Prefs>) => {
    const antes: Record<string, unknown> = {};
    for (const k of Object.keys(m)) antes[k] = (prefsRef.current as unknown as Record<string, unknown>)[k];
    anteriorRef.current = antes as Partial<Prefs>;
    mudar(m);
    prefsRef.current = { ...prefsRef.current, ...m };
  };
  const nomeSpy = primeiroNome(perfil.nome);
  const proximaEtapa = (de: Etapa | null): Etapa | null => ORDEM[(de ? ORDEM.indexOf(de) : -1) + 1] ?? null;
  const perguntar = (e: Etapa, antes?: string) => { etapaRef.current = e; const q = pergunta(e, nomeSpy, prefsRef.current.nome.trim() || "Aurora"); falarLocal(null, `${antes ? `${antes} ` : ""}${q.texto}`, q.opcoes); };
  const encerrarBoasVindas = (pulou: boolean) => { etapaRef.current = null; mudar({ onboarding: "feito" }); falarLocal(null, fechamento(prefsRef.current, pulou)); };
  const comecarBoasVindas = (manual = false) => {
    etapaRef.current = "chamar";
    const q = pergunta("chamar", nomeSpy, nomeIA);
    setMsgs([{ id: novoId(), role: "aurora", text: `${boasVindas(manual ? "" : nomeSpy, nomeIA)} ${q.texto}`, opcoes: q.opcoes, novo: true, local: true }]);
  };
  const configRef = useRef<(t: string) => boolean>(() => false);
  configRef.current = (t: string) => {
    // 1) no meio da conversa de boas-vindas
    const e = etapaRef.current;
    if (e) {
      const r = responder(e, t, prefsRef.current);
      if (r.tipo === "desvio") { etapaRef.current = null; mudar({ onboarding: "feito" }); return false; }   // a pessoa perguntou outra coisa
      if (r.tipo === "repetir") { falarLocal(t, r.dica, pergunta(e, nomeSpy, prefsRef.current.nome.trim() || "Aurora").opcoes); return true; }
      if (r.tipo === "pular") {
        const prox = proximaEtapa(e);
        if (!ORDEM.includes(e)) { setMsgs((p) => [...p.filter((m) => m.id !== "saudacao"), { id: novoId(), role: "user", text: t }]); etapaRef.current = null; falarLocal(null, "Tudo bem, mantenho o fuso do seu aparelho."); return true; }
        if (e === "chamar" || !prox) { setMsgs((p) => [...p.filter((m) => m.id !== "saudacao"), { id: novoId(), role: "user", text: t }]); encerrarBoasVindas(true); return true; }
        setMsgs((p) => [...p.filter((m) => m.id !== "saudacao"), { id: novoId(), role: "user", text: t }]); perguntar(prox, "Tudo bem, mantenho como está."); return true;
      }
      aplicarMudancas(r.mudancas);
      const prox = proximaEtapa(e);
      setMsgs((p) => [...p.filter((m) => m.id !== "saudacao"), { id: novoId(), role: "user", text: t }]);
      if (!ORDEM.includes(e)) { etapaRef.current = null; falarLocal(null, `${r.eco} Se precisar ajustar de novo, é só pedir.`); }
      else if (prox) perguntar(prox, r.eco); else { etapaRef.current = null; mudar({ onboarding: "feito" }); falarLocal(null, `${r.eco} ${fechamento({ ...prefsRef.current, ...r.mudancas }, false)}`); }
      return true;
    }
    // 2) "Desfazer" e frases de configuração a qualquer momento
    if (t.trim().toLowerCase() === "refazer a configuração") { setMsgs((p) => [...p.filter((m) => m.id !== "saudacao"), { id: novoId(), role: "user", text: t }]); perguntar("chamar", "Vamos lá."); return true; }
    const c = comando(t, prefsRef.current);
    if (!c) return false;
    if (c.acao === "desfazer") {
      const a = anteriorRef.current;
      if (a) { mudar(a); anteriorRef.current = null; falarLocal(t, "Desfeito. Voltei como estava antes."); } else falarLocal(t, "Não tenho nenhuma mudança recente para desfazer.");
      return true;
    }
    if (c.acao === "restaurar") { restaurar(); anteriorRef.current = null; falarLocal(t, "Pronto, voltei tudo ao padrão."); return true; }
    if (c.acao === "reiniciar") { setMsgs((p) => [...p.filter((m) => m.id !== "saudacao"), { id: novoId(), role: "user", text: t }]); perguntar("chamar", "Vamos lá."); return true; }
    if (c.mudancas) aplicarMudancas(c.mudancas);
    falarLocal(t, c.texto, c.opcoes);
    if (c.proxima) etapaRef.current = c.proxima;
    return true;
  };
  // primeira abertura: a Aurora puxa a conversa de configuração (só depois de saber se a pessoa já configurou em outro aparelho)
  useEffect(() => {
    if (!pronto || iniciouRef.current || prefs.onboarding !== "pendente" || vista !== "chat") return;
    if (!msgs.every((m) => m.id === "saudacao")) return;
    iniciouRef.current = true;
    comecarBoasVindas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto, prefs.onboarding, vista, msgs.length]);
  // a tela escolhida para abrir: vale quando as preferências chegam do login, se a pessoa ainda não navegou
  useEffect(() => { if (vista !== "chat") navegouRef.current = true; }, [vista]);
  useEffect(() => {
    if (!pronto || navegouRef.current) return;
    setVista(prefs.telaInicial === "checklist" ? "checklist" : prefs.telaInicial === "ideias" ? "ideias" : "chat");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto]);

  const enviar = useCallback(async (livre?: string, reenvio = false) => {
    const t = (livre ?? texto).trim();
    if (!t || carregandoRef.current) return;
    voiceRef.current?.primeAudio();
    tocar();
    if (!reenvio && configRef.current(t)) { setTexto(""); if (taRef.current) taRef.current.style.height = "auto"; return; }   // era configuração: resolvido aqui, não vai para a IA
    ultimaRef.current = t;
    if (!reenvio) setMsgs((p) => [...p.filter((m) => m.id !== "saudacao" && m.id !== "sugestoes"), { id: novoId(), role: "user", text: t }]);
    setTexto("");
    if (taRef.current) taRef.current.style.height = "auto";   // a caixa volta ao tamanho de uma linha
    setCarregando(true);
    setErro(null);
    try {
      const res = await spyFetch("/api/ai/aurora-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: t }),
      });
      if (res.status === 401) { toast.info("Sua sessão expirou. Entre de novo."); onSair(); return; }
      let data: any;
      try { data = await res.json(); } catch { throw new Error("Aurora está indisponível agora."); }
      if (!res.ok || data.error) throw new Error(data.error ?? "Aurora está indisponível agora.");
      setMsgs((p) => [...p, { id: novoId(), role: "aurora", text: data.output ?? "", novo: true }]);
      if (data.audioBase64) voiceRef.current?.playAudioBase64(data.audioBase64, () => setFalando(true), () => setFalando(false));
    } catch (e: any) {
      setErro(
        e?.name === "AbortError" ? "A Aurora está demorando mais que o normal. Tente de novo."
        : e instanceof TypeError ? "Sem conexão com a internet. Confira e tente de novo."
        : e?.message ?? "Falha ao falar com a Aurora."
      );
    } finally {
      setCarregando(false);
    }
  }, [texto, onSair]);

  const chamandoRef = useRef(false);
  chamandoRef.current = chamando;
  const voice = useAuroraVoice((t) => enviar(t));
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  // volume do microfone em tempo real: vai direto para uma variável de CSS (sem redesenhar a tela 14 vezes por segundo)
  const nivel = (n: number) => document.documentElement.style.setProperty("--nivel", n.toFixed(2));
  const iniciarEscuta = () => voice.startPushToTalk(
    () => { setOuvindo(true); setParcial(""); },
    () => { setOuvindo(false); setParcial(""); nivel(0); },
    (t) => setParcial(t),
    (e: ErroDeVoz) => {
      // na chamada, "não ouvi nada" é normal (a Aurora tenta de novo sozinha); os outros erros encerram a chamada
      if (chamandoRef.current) { if (e === "silencio") return; setChamando(false); }
      toast.info(MENSAGEM_DE_ERRO_DE_VOZ[e]);
    },
    nivel,
  );
  const alternarMic = () => {
    if (ouvindo) { voice.stopPushToTalk(); return; }
    if (!voice.isVoiceInputSupported()) { toast.info("Este navegador não tem reconhecimento de voz. Digite a mensagem."); return; }
    iniciarEscuta();
  };
  const ligar = () => {
    if (!voice.isVoiceInputSupported()) { toast.info("Este navegador não tem reconhecimento de voz. Use o Chrome ou o Safari, ou digite."); return; }
    voice.primeAudio(); tocar(); tentativasRef.current = 0; setMudo(false); setChamando(true);
  };
  const desligar = () => { voice.stopPushToTalk(); setChamando(false); setMudo(false); tocar(); };
  // Chamada: depois que a Aurora termina de responder (ou fica em silêncio), volta a ouvir sozinha, como numa ligação.
  useEffect(() => {
    if (!chamando || mudo || ouvindo || carregando || falando || erro) return;
    const t = setTimeout(() => {
      tentativasRef.current += 1;
      if (tentativasRef.current > 6) { setChamando(false); toast.info("Chamada encerrada: não ouvi nada."); return; }
      iniciarEscuta();
    }, 600);
    return () => clearTimeout(t);
  }, [chamando, mudo, ouvindo, carregando, falando, erro]);
  useEffect(() => { if (carregando) tentativasRef.current = 0; }, [carregando]);
  const ultimaAurora = [...msgs].reverse().find((m) => m.role === "aurora" && m.id !== "saudacao" && m.id !== "sugestoes" && !m.local)?.text ?? "";

  const escrevendo = msgs.some((m) => m.novo);
  const modo: MascoteModo = ouvindo ? "listening" : erro ? "error" : carregando ? "executing" : falando ? "speaking" : escrevendo ? "writing" : vista !== "chat" ? "viewing" : texto.trim() ? "analyzing" : "idle";

  const guardarAtual = () => { if (conversas.some((c) => c.id === atualId)) setPilha((p) => [...p.filter((x) => x !== atualId), atualId].slice(-20)); };
  const nova = () => {
    const vazia = msgs.every((m) => m.id === "saudacao");
    if (!vazia) guardarAtual();
    if (!vazia) { setAtualId(novoId()); setMsgs([]); }
    etapaRef.current = null;
    setErro(null); setGaveta(null); setVista("chat");
  };
  const abrir = (c: Conversa) => { if (c.id !== atualId) guardarAtual(); setAtualId(c.id); setMsgs(c.msgs); setErro(null); setGaveta(null); setVista("chat"); };
  const guardarLista = (lista: Conversa[]) => { try { localStorage.setItem(chave, JSON.stringify(lista)); } catch { /* sem armazenamento */ } };
  const excluirConversa = (id: string) => {
    const lista = conversas.filter((c) => c.id !== id);
    setConversas(lista); guardarLista(lista);
    setPilha((p) => p.filter((x) => x !== id));
    if (id === atualId) { setAtualId(novoId()); setMsgs([]); setErro(null); }   // a conversa aberta some e começa uma nova, vazia
    setConfirmando(null); toast.success("Conversa excluída.");
  };
  const excluirTodas = () => {
    setConversas([]); guardarLista([]); setPilha([]);
    setAtualId(novoId()); setMsgs([]); setErro(null);
    setConfirmando(null); toast.success("Todas as conversas foram excluídas.");
  };
  const voltar = () => {
    const lista = [...pilha];
    while (lista.length) { const id = lista.pop()!; const c = conversas.find((x) => x.id === id); if (c) { setPilha(lista); setAtualId(c.id); setMsgs(c.msgs); setErro(null); setVista("chat"); return; } }
    setPilha([]); setAtualId(novoId()); setMsgs([]); setVista("chat");
  };
  const abrirLink = (destino: string) => {
    const m = destino.match(/^https?:\/\/(?:www\.)?spycrm\.com\.br(\/app\/[^\s]*)$/i);
    if (m) ir(m[1]); else if (destino.startsWith("/app/")) ir(destino); else window.open(destino, "_blank", "noopener,noreferrer");
  };
  const sugestoes = () => {
    setAba("atalhos");
    setMsgs((p) => [...p.filter((m) => m.id !== "sugestoes"), { id: "sugestoes", role: "aurora", text: "Posso ajudar com isto agora:", opcoes: ATALHOS_AURORA }]);
  };
  const ir = (rota: string) => {
    setGaveta(null);
    if (!rota.startsWith("/app/tarefas")) setSpyAberto(true);
    if (rota.startsWith("/app/tarefas")) setVista("checklist");
    else { setSpyRota(rota); setVista("spy"); }
  };

  const curtir = (id: string) => { tocar(); setMsgs((p) => p.map((m) => (m.id === id ? { ...m, curtiu: !m.curtiu } : m))); };
  const compartilhar = async (texto: string) => {
    try {
      if (navigator.share) await navigator.share({ title: "Aurora", text: texto });
      else { await navigator.clipboard.writeText(texto); toast.success("Resposta copiada."); }
    } catch { /* compartilhamento cancelado */ }
  };
  const convidar = async () => {
    const url = window.location.origin;
    try {
      if (navigator.share) await navigator.share({ title: "Aurora", text: "Aurora, a assistente do SPY", url });
      else { await navigator.clipboard.writeText(url); toast.success("Link do app copiado."); }
    } catch { /* compartilhamento cancelado */ }
  };
  const instalarApp = async () => {
    if (instalar) { instalar.prompt(); setInstalar(null); return; }
    toast.info("No iPhone: toque em Compartilhar e depois em \"Adicionar à Tela de Início\". No Android/computador: menu do navegador > Instalar app.");
  };

  // ── dados do painel à direita ──
  const hoje = dia(new Date());
  const ontem = dia(new Date(Date.now() - 86400000));
  const tarefasDoDia = useMemo(() => {
    const vivas = (tasks ?? []).filter((t) => t && !t.deleted_at && t.status !== "Cancelado" && t.due_date);
    return {
      hoje: vivas.filter((t) => dia(t.due_date) === hoje),
      ontem: vivas.filter((t) => dia(t.due_date) === ontem),
    };
  }, [tasks, hoje, ontem]);
  const proximas = useMemo(
    () => (reunioes ?? [])
      .filter((r) => r && r.status === "Agendada" && new Date(r.scheduledAt).getTime() >= Date.now() - 5 * 60000)
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
      .slice(0, 4),
    [reunioes]
  );

  const Tarefa = ({ t }: { t: any }) => {
    const feita = t.status === "Concluída";
    return (
      <div className="aa-item" role="button" tabIndex={0} onClick={() => ir("/app/tarefas")} onKeyDown={(e) => e.key === "Enter" && ir("/app/tarefas")}>
        <div className="aa-ico">{feita ? <Check size={24} /> : <Clock size={22} />}</div>
        <div><h4>{t.title}</h4><p>{feita ? "Concluída" : t.status}{t.due_date ? ` · ${hora(t.due_date)}` : ""}</p></div>
      </div>
    );
  };
  const Secao = ({ id, titulo, children }: { id: "prog" | "hoje" | "ontem"; titulo: string; children: React.ReactNode }) => (
    <div className="aa-sec">
      <button className="aa-sec-h" onClick={() => setAberto((a) => ({ ...a, [id]: !a[id] }))}>
        <span>{titulo}</span><ChevronDown size={22} style={{ transform: aberto[id] ? "none" : "rotate(-90deg)", transition: "transform .15s" }} />
      </button>
      {aberto[id] && children}
    </div>
  );

  const pendentesHoje = useMemo(() => (tasks ?? []).filter((t) => t.status !== "Concluída" && t.status !== "Cancelado" && t.due_date && dia(t.due_date) <= hoje).length, [tasks, hoje]);
  const vazio = msgs.length === 1 && msgs[0].id === "saudacao";
  const filtradas = conversas.filter((c) => !busca || c.titulo.toLowerCase().includes(busca.toLowerCase()));
  const LinhaConversa = ({ c, lateral }: { c: Conversa; lateral?: boolean }) => confirmando === c.id ? (
    <div className={`aa-conv-confirma${lateral ? " lateral" : ""}`} role="alertdialog" aria-label="Confirmar exclusão">
      <span>Excluir esta conversa?</span>
      <button className="perigo" onClick={() => excluirConversa(c.id)}>Excluir</button>
      <button onClick={() => setConfirmando(null)}>Cancelar</button>
    </div>
  ) : (
    <div className={`aa-conv-linha${c.id === atualId && (lateral ? vista === "chat" : true) ? " on" : ""}${lateral ? " lateral" : ""}`}>
      <button className="aa-conv-abrir" onClick={() => abrir(c)} title={c.titulo}>{lateral && <MessageCircle size={16} />}<span>{c.titulo}</span></button>
      <button className="aa-conv-lixo" aria-label={`Excluir a conversa ${c.titulo}`} title="Excluir conversa" onClick={() => setConfirmando(c.id)}><Trash2 size={lateral ? 15 : 18} /></button>
    </div>
  );
  const Linhas = () => <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M4 9h18M4 17h18" /></svg>;

  return (
    <AbrirLink.Provider value={abrirLink}>
    <div className={`aa-root${vazio ? " vazio" : ""}`}>
      {/* ── barra lateral (computador) ── */}
      <nav className="aa-sb" aria-label="Navegação">
        <div className="aa-sb-brand">
          <Avatar modo={modo} tamanho={44} />
          <div><strong>{nomeIA}</strong><small><i /> {prefs.subtitulo}</small></div>
        </div>
        <button className="aa-sb-nova" onClick={nova}><SquarePlus size={19} /> Nova conversa</button>
        <div className="aa-sb-meio">
          <div className="aa-sb-abas" role="tablist" aria-label="Áreas da Aurora">
            <button role="tab" aria-selected={vista === "chat"} className={`aa-sb-aba${vista === "chat" ? " on" : ""}`} onClick={() => setVista("chat")}><MessageCircle size={20} /><span>Conversa</span></button>
            <button role="tab" aria-selected={vista === "feed"} className={`aa-sb-aba${vista === "feed" ? " on" : ""}`} onClick={() => setVista("feed")}><TELAS.feed.icone size={20} /><span>Feed</span></button>
            <button role="tab" aria-selected={vista === "proximos"} className={`aa-sb-aba${vista === "proximos" ? " on" : ""}`} onClick={() => setVista("proximos")}><TELAS.proximos.icone size={20} /><span>Próximos</span></button>
            <button role="tab" aria-selected={vista === "checklist"} className={`aa-sb-aba${vista === "checklist" ? " on" : ""}`} onClick={() => setVista("checklist")}><SquareCheckBig size={20} />{pendentesHoje > 0 && <em>{pendentesHoje}</em>}<span>Checklist</span></button>
            <button role="tab" aria-selected={vista === "ideias"} className={`aa-sb-aba${vista === "ideias" ? " on" : ""}`} onClick={() => setVista("ideias")}><Lightbulb size={20} /><span>Ideias</span></button>
            <button role="tab" aria-selected={vista === "metas"} className={`aa-sb-aba${vista === "metas" ? " on" : ""}`} onClick={() => setVista("metas")}><TELAS.metas.icone size={20} /><span>Metas</span></button>
            <button role="tab" aria-selected={vista === "aprovacoes"} className={`aa-sb-aba${vista === "aprovacoes" ? " on" : ""}`} onClick={() => setVista("aprovacoes")}><TELAS.aprovacoes.icone size={20} /><span>Aprovações</span></button>
            {perfil.isAdmin && <button role="tab" aria-selected={vista === "atividade"} className={`aa-sb-aba${vista === "atividade" ? " on" : ""}`} onClick={() => setVista("atividade")}><TELAS.atividade.icone size={20} /><span>Atividade</span></button>}
          </div>

          <div className="aa-sb-grupo">Mais</div>
          <button className={`aa-sb-item${vista === "biblioteca" ? " on" : ""}`} onClick={() => setVista("biblioteca")}><TELAS.biblioteca.icone size={19} /> Biblioteca</button>
          <button className={`aa-sb-item${vista === "relatorios" ? " on" : ""}`} onClick={() => setVista("relatorios")}><TELAS.relatorios.icone size={19} /> Relatórios</button>
          <button className={`aa-sb-item${vista === "espacos" ? " on" : ""}`} onClick={() => setVista("espacos")}><TELAS.espacos.icone size={19} /> Espaços</button>
          <button className={`aa-sb-item${vista === "conectores" ? " on" : ""}`} onClick={() => setVista("conectores")}><TELAS.conectores.icone size={19} /> Conectores</button>

          <div className="aa-sb-grupo">Canais</div>
          {canais.length === 0 && <button className={`aa-sb-item${vista === "canais" ? " on" : ""}`} onClick={() => setVista("canais")}><TELAS.canais.icone size={19} /> Ver canais</button>}
          {canais.slice(0, 5).map((c) => <button key={c.id} className={`aa-sb-item canal${vista === "canais" ? " on" : ""}`} onClick={() => setVista("canais")} title={c.name}><i className={/open|conect|work|ativ/i.test(c.status ?? "") ? "" : "off"} aria-hidden /><span>{c.name}</span></button>)}
          {canais.length > 5 && <button className="aa-sb-mais" onClick={() => setVista("canais")}>Ver todos ({canais.length})</button>}

          <div className="aa-sb-grupo">No SPY</div>
          <button className={`aa-sb-item${vista === "spy" && spyRota.startsWith("/app/crm") ? " on" : ""}`} onClick={() => ir("/app/crm/pipeline")}><ClipboardList size={19} /> Central de Vendas</button>
          <button className={`aa-sb-item${vista === "spy" && spyRota.startsWith("/app/agenda") ? " on" : ""}`} onClick={() => ir("/app/agenda/reunioes")}><Clock size={19} /> Reuniões</button>
          <button className={`aa-sb-item${vista === "spy" && !spyRota.startsWith("/app/crm") && !spyRota.startsWith("/app/agenda") ? " on" : ""}`} onClick={() => ir("/app/dashboard")}><LayoutGrid size={19} /> SPY completo</button>

          <div className="aa-sb-grupo">Conversas paralelas</div>
          {conversas.length === 0 && <div className="aa-empty" style={{ padding: "2px 12px" }}>Nenhuma guardada ainda.</div>}
          {conversas.slice(0, 6).map((c) => <LinhaConversa key={c.id} c={c} lateral />)}
          <button className="aa-sb-mais" onClick={() => setGaveta("conversas")}>{conversas.length > 6 ? `Ver todas (${conversas.length}) e buscar` : "Buscar ou excluir conversas"}</button>
        </div>
        <div className="aa-sb-pe">
          <div className="aa-sb-acoes">
            <button onClick={() => setPainel(true)} title={`Configurações da ${nomeIA}`} aria-label={`Configurações da ${nomeIA}`}><Gift size={19} /><span>Config.</span></button>
            <button onClick={() => setPersonalizar(true)} title="Aparência" aria-label="Aparência"><Palette size={19} /><span>Aparência</span></button>
            <button onClick={instalarApp} title="Instalar o app" aria-label="Instalar o app"><Download size={19} /><span>Instalar</span></button>
          </div>
          <div className="aa-sb-user">
            <span className="aa-sb-ini" aria-hidden>{(primeiroNome(user.name) || "?").charAt(0)}</span>
            <div><strong>{primeiroNome(user.name) || "Você"}</strong><small>Conta do SPY</small></div>
            <button aria-label="Sair da conta" title="Sair da conta" onClick={onSair}><LogOut size={19} /></button>
          </div>
        </div>
      </nav>

      {/* ── conversa ── */}
      <div
        className="aa-main"
        onTouchStart={(e) => { const t = e.touches[0]; toqueRef.current = { x: t.clientX, y: t.clientY }; }}
        onTouchEnd={(e) => {
          const ini = toqueRef.current; toqueRef.current = null; if (!ini) return;
          const t = e.changedTouches[0]; const dx = t.clientX - ini.x, dy = Math.abs(t.clientY - ini.y);
          if (dy > 60) return;
          if (!gaveta && ini.x < 36 && dx > 70) setGaveta("conversas");
          else if (gaveta && dx < -70) setGaveta(null);
        }}
      >
        <header className={`aa-bar${vista === "chat" ? " aa-bar-chat" : ""}`}>
          {semRede && <div className="aa-offline" role="status">Sem internet</div>}
          {vista === "chat" && pilha.length > 0
            ? <button className="aa-bar-voltar" onClick={voltar} aria-label="Voltar à conversa anterior" title="Voltar à conversa anterior"><ArrowLeft size={22} /></button>
            : vista !== "chat" ? <button className="aa-bar-voltar" onClick={() => setVista("chat")} aria-label="Voltar para a conversa" title="Voltar para a conversa"><ArrowLeft size={22} /></button> : null}
          <button className="aa-bar-menu" onClick={() => setGaveta("menu")} aria-label="Abrir o menu"><Menu size={24} /></button>
          <div className="aa-bar-titulo">
            <span className="aa-bar-orb"><Avatar modo={modo} tamanho={36} /></span>
            <div>
              <strong>{vista === "chat" ? nomeIA : vista === "checklist" ? "Checklist" : vista === "ideias" ? "Ideias" : vista === "spy" ? "SPY" : TELAS[vista].nome}</strong>
              <small>{vista === "chat" ? (ouvindo ? "Ouvindo…" : carregando ? "Pensando…" : falando ? "Falando…" : "Conectada ao SPY") : vista === "spy" ? "SPY dentro da Aurora" : "Sincronizado com o SPY"}</small>
            </div>
          </div>
          <div className="aa-bar-acoes">
            {vista === "chat" && <button className="aa-bar-btn primario" onClick={ligar} aria-label={`Ligar para ${nomeIA}`}><Phone size={20} /><span>Ligar</span></button>}
            {vista === "chat" && <button className="aa-bar-btn" onClick={() => setGaveta("conversas")} aria-label="Conversas"><List size={20} /><span>Conversas</span></button>}
            <button className="aa-bar-btn icone" onClick={() => setPainel(true)} aria-label={`Configurações de ${nomeIA}`} title={`Configurações de ${nomeIA}`}><Gift size={20} /></button>
          </div>
        </header>

        {vista === "checklist" && <Checklist perfil={perfil} tasks={tasks} recarregar={recarregar} avisar={toast.info} abrirNoSpy={ir} />}
        {vista === "ideias" && <Ideias perfil={perfil} avisar={toast.info} abrirNoSpy={ir} />}
        {vista in TELAS && <AcompanharTela qual={vista as Acompanhar} perfil={perfil} abrirNoSpy={ir} avisar={toast.info} />}
        {(vista === "spy" || spyAberto) && <div style={{ flex: 1, minHeight: 0, flexDirection: "column", display: vista === "spy" ? "flex" : "none" }}><SpyEmbed admin={perfil.isAdmin === true} tasks={tasks} reunioes={reunioes} rota={spyRota} trocar={setSpyRota} perguntar={(t) => { setTexto(t); setVista("chat"); }} /></div>}

        {vista === "chat" && <>
        <div className="aa-scroll">
          <div className="aa-thread" role="log" aria-live="polite" aria-relevant="additions">
            {vazio && (
              <div className="aa-hero">
                <div className="aa-orb"><Avatar modo={modo} tamanho={260} /></div>
                <h1>Olá{chamar ? `, ${chamar}` : ""}</h1>
                <p>Sou a {nomeIA}. Como posso ajudar?</p>
              </div>
            )}
            {msgs.filter((m) => !vazio).map((m, i, lista) => {
              const real = m.role === "aurora" && m.id !== "saudacao" && m.id !== "sugestoes" && !m.local;
              const ultima = i === lista.length - 1;
              const fim = () => setMsgs((p) => p.map((x) => (x.id === m.id ? { ...x, novo: false } : x)));
              return (
                <div key={m.id} className={`aa-msg ${m.role}`} onClick={m.novo ? fim : undefined}>
                  {m.role === "aurora"
                    ? (m.novo ? <Digitando texto={m.text} aoCrescer={() => fimRef.current?.scrollIntoView({ block: "end" })} aoTerminar={fim} /> : <Corpo texto={m.text} />)
                    : <p>{m.text}</p>}
                  {real && !m.novo && (
                    <div className="aa-acoes">
                      <button className={m.curtiu ? "on" : ""} aria-label={m.curtiu ? "Remover curtida" : "Curtir"} aria-pressed={!!m.curtiu} onClick={() => curtir(m.id)}><Heart size={19} fill={m.curtiu ? "currentColor" : "none"} /></button>
                      <button aria-label="Compartilhar" title="Compartilhar" onClick={() => compartilhar(m.text)}><Share2 size={19} /></button>
                      <button aria-label="Copiar resposta" title="Copiar" onClick={() => { navigator.clipboard?.writeText(m.text).then(() => { setCopiado(m.id); setTimeout(() => setCopiado(null), 1800); }).catch(() => toast.info("Não consegui copiar neste aparelho.")); }}>
                        {copiado === m.id ? <Check size={19} /> : <Copy size={19} />}
                      </button>
                    </div>
                  )}
                  {m.opcoes?.map((o) => <button key={o} className="aa-opt" onClick={() => enviar(o)}>{o}</button>)}
                  {real && !m.novo && ultima && !carregando && (
                    <div className="aa-follow">
                      {["Explique melhor", "Qual o próximo passo?", "Resuma em 2 linhas"].map((o) => <button key={o} onClick={() => enviar(o)}>{o}</button>)}
                    </div>
                  )}
                </div>
              );
            })}
            {carregando && <div className="aa-dots" aria-label="Aurora está respondendo"><span>•</span><span>•</span><span>•</span></div>}
            {erro && <div className="aa-error" role="alert">{erro}{ultimaRef.current && <button onClick={() => enviar(ultimaRef.current, true)}>Tentar de novo</button>}</div>}
            <div ref={fimRef} />
          </div>
        </div>

        <div className="aa-composer">
          <div className="aa-box">
            <button className="aa-ibtn" aria-label="Sugestões" onClick={sugestoes}><Plus size={26} /></button>
            <textarea
              ref={taRef}
              rows={1}
              value={ouvindo && parcial ? parcial : texto}
              placeholder="Mensagem"
              onChange={(e) => { setTexto(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`; }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(); } }}
            />
            {texto.trim() && !ouvindo
              ? <button className="aa-ibtn send" aria-label="Enviar" onClick={() => enviar()}><ArrowUp size={24} /></button>
              : <button className={`aa-ibtn${ouvindo ? " rec" : ""}`} aria-label="Falar" onClick={alternarMic}><Mic size={24} /></button>}
          </div>
          <div className="aa-hint">{ouvindo ? (<><span className="aa-medidor" aria-hidden><i /><i /><i /><i /><i /></span>{parcial ? "Transcrevendo… toque no microfone para enviar" : "Estou ouvindo… fale agora"}</>) : ""}</div>
        </div>

        </>}

        <nav className="aa-tabs" aria-label="Navegação">
          <button className={`aa-tab${vista === "chat" ? " on" : ""}`} onClick={() => setVista("chat")}><MessageCircle size={ICONE} fill={vista === "chat" ? "currentColor" : "none"} /><span>Conversa</span></button>
          <button className={`aa-tab${vista === "checklist" ? " on" : ""}`} onClick={() => setVista("checklist")}><SquareCheckBig size={ICONE} />{pendentesHoje > 0 && <em>{pendentesHoje}</em>}<span>Checklist</span></button>
          <button className={`aa-tab${vista === "ideias" ? " on" : ""}`} onClick={() => setVista("ideias")}><Lightbulb size={ICONE} /><span>Ideias</span></button>
          <button className={`aa-tab${vista === "spy" ? " on" : ""}`} onClick={() => ir(spyRota)}><LayoutGrid size={ICONE} /><span>SPY</span></button>
          <button className="aa-tab" onClick={() => setGaveta("menu")}><Menu size={ICONE} /><span>Menu</span></button>
        </nav>

        {gaveta && <div className="aa-scrim" onClick={() => setGaveta(null)} />}
        {gaveta === "conversas" && (
          <aside className="aa-drawer" aria-label="Conversas">
            <h3>Conversas</h3>
            <button className="aa-new" onClick={nova}><Plus size={20} /> Nova conversa</button>
            <input className="aa-search" placeholder="Buscar conversas" value={busca} onChange={(e) => setBusca(e.target.value)} />
            {filtradas.length === 0 && <div className="aa-empty" style={{ padding: "6px 14px" }}>Nenhuma conversa guardada neste aparelho.</div>}
            {filtradas.map((c) => <LinhaConversa key={c.id} c={c} />)}
            {conversas.length > 0 && (confirmando === "todas"
              ? <div className="aa-conv-confirma tudo" role="alertdialog" aria-label="Confirmar exclusão de todas"><span>Excluir todas as {conversas.length} conversas? Não dá para desfazer.</span><button className="perigo" onClick={excluirTodas}>Excluir todas</button><button onClick={() => setConfirmando(null)}>Cancelar</button></div>
              : <button className="aa-conv-todas" onClick={() => setConfirmando("todas")}><Trash2 size={16} /> Excluir todas as conversas</button>)}
          </aside>
        )}
        {gaveta === "menu" && (
          <aside className="aa-drawer" aria-label="Menu">
            <h3>{user?.name ? user.name.split(" ")[0] : "Menu"}</h3>
            <button className="aa-nav" onClick={() => { nova(); setVista("chat"); }}><SquarePlus size={22} /> Nova conversa</button>
            <button className="aa-nav" onClick={() => setGaveta("conversas")}><MessageCircle size={22} /> Conversas</button>
            <button className="aa-nav" onClick={() => { setVista("checklist"); setGaveta(null); }}><SquareCheckBig size={22} /> Checklist</button>
            <button className="aa-nav" onClick={() => { setVista("ideias"); setGaveta(null); }}><Lightbulb size={22} /> Ideias</button>
            <button className="aa-nav" onClick={() => { setVista("feed"); setGaveta(null); }}><TELAS.feed.icone size={22} /> Feed</button>
            <button className="aa-nav" onClick={() => { setVista("proximos"); setGaveta(null); }}><TELAS.proximos.icone size={22} /> Próximos</button>
            <button className="aa-nav" onClick={() => { setVista("aprovacoes"); setGaveta(null); }}><TELAS.aprovacoes.icone size={22} /> Aprovações</button>
            <button className="aa-nav" onClick={() => { setVista("biblioteca"); setGaveta(null); }}><TELAS.biblioteca.icone size={22} /> Biblioteca</button>
            <button className="aa-nav" onClick={() => { setVista("metas"); setGaveta(null); }}><TELAS.metas.icone size={22} /> Metas</button>
            <button className="aa-nav" onClick={() => { setVista("relatorios"); setGaveta(null); }}><TELAS.relatorios.icone size={22} /> Relatórios</button>
            <button className="aa-nav" onClick={() => { setVista("espacos"); setGaveta(null); }}><TELAS.espacos.icone size={22} /> Espaços</button>
            <button className="aa-nav" onClick={() => { setVista("conectores"); setGaveta(null); }}><TELAS.conectores.icone size={22} /> Conectores</button>
            <button className="aa-nav" onClick={() => { setVista("canais"); setGaveta(null); }}><TELAS.canais.icone size={22} /> Canais</button>
            {perfil.isAdmin && <button className="aa-nav" onClick={() => { setVista("atividade"); setGaveta(null); }}><TELAS.atividade.icone size={22} /> Atividade</button>}
            <button className="aa-nav" onClick={() => ir("/app/crm/pipeline")}><ClipboardList size={22} /> Central de Vendas</button>
            <button className="aa-nav" onClick={() => ir("/app/agenda/reunioes")}><Clock size={22} /> Reuniões</button>
            <button className="aa-nav" onClick={() => ir("/app/dashboard")}><LayoutGrid size={22} /> SPY completo</button>
            <button className="aa-nav" onClick={() => { setGaveta(null); setPersonalizar(true); }}><Palette size={22} /> Personalizar</button>
            <button className="aa-nav" onClick={convidar}><Gift size={22} /> Convidar</button>
            <button className="aa-nav" onClick={instalarApp}><Download size={22} /> Instalar o app</button>
            <button className="aa-nav" onClick={onSair}><LogOut size={22} /> Sair da conta</button>
          </aside>
        )}
      </div>

      {chamando && (
        <div className="aa-call" role="dialog" aria-label="Chamada com a Aurora">
          <div className="aa-call-top"><strong>{nomeIA}</strong><span>{ouvindo ? "Ouvindo…" : carregando ? "Pensando…" : falando ? "Falando…" : mudo ? "Microfone desligado" : "Conectada"}</span></div>
          <div className="aa-call-orb"><Avatar modo={modo} tamanho={230} /></div>
          <p className="aa-call-text" aria-live="polite">{ouvindo ? (parcial || "Pode falar…") : carregando ? "" : (ultimaAurora || "Diga o que você precisa.").replace(/\*+/g, "").slice(0, 280)}</p>
          <div className="aa-call-btns">
            <button className={mudo ? "off" : ""} aria-label={mudo ? "Ligar o microfone" : "Desligar o microfone"} onClick={() => { if (!mudo) voice.stopPushToTalk(); setMudo((m) => !m); }}>{mudo ? <MicOff size={26} /> : <Mic size={26} />}</button>
            <button className="end" aria-label="Encerrar chamada" onClick={desligar}><PhoneOff size={28} /></button>
          </div>
        </div>
      )}

      {painel && <PainelAurora perfil={perfil} onClose={() => setPainel(false)} onPersonalizar={() => { setPainel(false); setPersonalizar(true); }} onConvidar={convidar} />}
      {personalizar && <Personalizar onClose={() => setPersonalizar(false)} onConversar={() => { setPersonalizar(false); nova(); setVista("chat"); comecarBoasVindas(true); }} />}
      {aviso && <div className="aa-toast" role="status">{aviso}</div>}

      {/* ── painel da Aurora (computador) ── */}
      {vista === "chat" && <aside className="aa-side" aria-label="Perfil da Aurora">
        <div className="aa-profile">
          <Retrato modo={modo} d={250} editar={() => setPersonalizar(true)} />
          <h2>{nomeIA}</h2>
          <div className="aa-status"><i><Zap size={13} color="#0b2a12" fill="#0b2a12" strokeWidth={2} /></i> Conectada</div>
        </div>
        <div className="aa-seg" role="tablist">
          <button className={aba === "agenda" ? "on" : ""} aria-label="Agenda" onClick={() => setAba("agenda")}><List size={22} /></button>
          <button className={aba === "atalhos" ? "on" : ""} aria-label="Atalhos" onClick={() => setAba("atalhos")}><ShieldCheck size={22} /></button>
        </div>

        {aba === "agenda" ? (
          <>
            <Secao id="prog" titulo={`${proximas.length} ${proximas.length === 1 ? "reunião agendada" : "reuniões agendadas"}`}>
              {proximas.length === 0 && <div className="aa-empty">Nenhuma reunião marcada.</div>}
              {proximas.map((r) => (
                <div className="aa-item" key={r.id} role="button" tabIndex={0} onClick={() => ir("/app/agenda/reunioes")} onKeyDown={(e) => e.key === "Enter" && ir("/app/agenda/reunioes")}>
                  <div className="aa-ico clock"><Clock size={26} /></div>
                  <div><h4>{r.leadName || r.companyName || "Reunião"}</h4><p>{quando(r.scheduledAt)}</p>{r.closerName && <p>{r.closerName}</p>}</div>
                </div>
              ))}
              <button className="aa-more" onClick={() => ir("/app/agenda/reunioes")}>Ver todas as reuniões</button>
            </Secao>
            <Secao id="hoje" titulo="Hoje">
              {tarefasDoDia.hoje.length === 0 && <div className="aa-empty">Sem tarefas com prazo hoje.</div>}
              {tarefasDoDia.hoje.slice(0, 8).map((t) => <Tarefa key={t.id} t={t} />)}
            </Secao>
            <Secao id="ontem" titulo="Ontem">
              {tarefasDoDia.ontem.length === 0 && <div className="aa-empty">Sem tarefas com prazo ontem.</div>}
              {tarefasDoDia.ontem.slice(0, 8).map((t) => <Tarefa key={t.id} t={t} />)}
            </Secao>
          </>
        ) : (
          <div className="aa-sec">
            {ATALHOS_AURORA.map((a) => <button key={a} className="aa-opt" onClick={() => enviar(a)}>{a}</button>)}
          </div>
        )}
      </aside>}
    </div>
    </AbrirLink.Provider>
  );
}
