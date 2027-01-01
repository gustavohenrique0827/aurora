import { useEffect, useRef, useState } from "react";
import { Building2, Briefcase, Users, Target, Search, Plus, Trash2, Pencil, Link2, X, Mic, MessageSquare, ChartColumn, TrendingUp, Radar as R, Phone, Workflow, Zap, Menu, Bell, Check, ArrowRight, Eye, EyeOff, Mail, Lock, UserRound, Sparkles } from "lucide-react";
import { useA2, type Papel } from "./ctx";
import { Botao, Caixa, Capsula, Filtros, Linha, Radio, Rotulo, Topo, Vazio, ic, compacto } from "./ui";
import { CapivaraGrande, CapivaraPequena } from "./Capivara";
import { useAuroraVoice, MENSAGEM_DE_ERRO_DE_VOZ } from "../hooks/useAuroraVoice";
import { diaSemanaMes, hora } from "../lib/tempo";
import { supabase } from "../lib/supabase";
import { planoNome } from "./dados2";

export function Splash({ fim }: { fim: () => void }) {
  return (
    <>
      <div className="a2-hero" style={{ gap: 6 }}>
        <div className="a2-gcard" style={{ width: 240, height: 240, marginBottom: 12 }}><CapivaraGrande estado="acenando" tamanho={240} /></div>
        <h1 style={{ fontSize: 40 }}>Aurora</h1>
        <p style={{ fontSize: 16 }}>Inteligência Comercial</p>
        <h2 style={{ fontSize: 22, margin: "24px 0 4px", maxWidth: 280 }}>A IA que transforma dados em vendas.</h2>
        <div className="a2-steps" style={{ marginTop: 8 }}><i className="on" style={{ width: 18 }} /><i style={{ width: 6 }} /><i style={{ width: 6 }} /></div>
      </div>
      <div className="a2-form">
        <Botao onClick={fim}>Começar agora {ic(ArrowRight, 18)}</Botao>
        <Botao t="t" onClick={fim}>Já tenho uma conta</Botao>
      </div>
    </>
  );
}

const BENEF = [
  { t: "Converse. A Aurora faz.", d: "Peça em linguagem natural. Tudo é configurado pelo chat, sem telas complicadas.", i: MessageSquare },
  { t: "Dados reais do seu SPY", d: "Cada número vem com a fonte. Quando o SPY não tem o dado, a Aurora diz, em vez de inventar.", i: ChartColumn },
  { t: "Você aprova antes de enviar", d: "Nada sai para clientes sem a sua confirmação. Tudo fica registrado: quem aprovou, quando e o resultado.", i: Check },
] as const;
export function Beneficios({ fim, voltar }: { fim: () => void; voltar: () => void }) {
  const [n, setN] = useState(0); const b = BENEF[n]; const ult = n === BENEF.length - 1;
  return (
    <>
      <Topo titulo="Como a Aurora ajuda" voltar={voltar} />
      <div className="a2-hero">
        <div className="a2-gcard" style={{ width: 120, height: 120, color: "var(--acc)" }}>{ic(b.i, 52)}</div>
        <h1 style={{ fontSize: 28, marginTop: 16 }}>{b.t}</h1>
        <p style={{ fontSize: 16, maxWidth: 300 }}>{b.d}</p>
        <div className="a2-steps" style={{ marginTop: 20 }} aria-hidden>{BENEF.map((_, i) => <i key={i} className={i === n ? "on" : ""} style={{ width: i === n ? 18 : 6 }} />)}</div>
      </div>
      <div className="a2-form">
        <Botao onClick={() => (ult ? fim() : setN(n + 1))}>{ult ? "Começar" : "Continuar"} {ic(ArrowRight, 18)}</Botao>
        {!ult && <Botao t="t" onClick={fim}>Pular</Botao>}
      </div>
    </>
  );
}

const Passo = ({ n, voltar }: { n: number; voltar?: () => void }) => <Topo titulo={`Passo ${n} de 3`} voltar={voltar} />;
const PAPEIS: { id: Papel; nome: string; desc: string; i: any }[] = [
  { id: "proprietario", nome: "Proprietário", desc: "Visão do negócio inteiro e aprovações", i: Building2 },
  { id: "gestor", nome: "Gestor", desc: "Equipe, metas e desempenho comercial", i: Users },
  { id: "vendedor", nome: "Vendedor", desc: "Meus leads, follow-ups e tarefas", i: Target },
  { id: "consultor", nome: "Consultor", desc: "Várias empresas, análises e planos", i: Briefcase },
];
export function PerfilTela() {
  const a = useA2(); const [p, setP] = useState<Papel | null>(a.papel);
  return (
    <>
      <Passo n={1} voltar={a.voltar} />
      <div className="a2-body">
        <h1 style={{ fontSize: 26 }}>Qual é o seu papel?</h1>
        <p className="a2-muted" style={{ margin: 0 }}>A Aurora ajusta o que mostra e o que pode executar conforme o seu perfil.</p>
        {PAPEIS.map((x) => <Linha key={x.id} icone={x.i} t1={x.nome} t2={x.desc} on={p === x.id} onClick={() => setP(x.id)} fim={<Radio on={p === x.id} />} />)}
      </div>
      <div className="a2-form"><Botao disabled={!p} onClick={() => { a.definirPapel(p!); a.ir("empresas"); }}>Continuar</Botao></div>
    </>
  );
}
export function Empresas() {
  const a = useA2(); const e = a.dados.empresa;
  return (
    <>
      <Passo n={2} voltar={a.voltar} />
      <div className="a2-body">
        <h1 style={{ fontSize: 26 }}>Com qual empresa vamos trabalhar?</h1>
        <p className="a2-muted" style={{ margin: 0 }}>Cada empresa tem memória, permissões e histórico próprios. A Aurora nunca mistura os dados.</p>
        <Linha icone={Building2} t1={e?.nome ?? (a.dados.carregado ? "Empresa do SPY" : "Carregando…")} t2={e?.plano ? `Plano ${planoNome(e.plano)}` : "Empresa ativa"} tag="Atual" />
        <Botao t="s" onClick={() => a.enviarNova("Quero cadastrar outra empresa")}>Cadastrar outra empresa {ic(Plus, 18)}</Botao>
      </div>
      <div className="a2-form"><Botao onClick={() => a.ir("conectar")}>Continuar</Botao></div>
    </>
  );
}
export function ConectarSpy({ fim }: { fim: () => void }) {
  const a = useA2(); const ok = !!a.perfil.tenantId;
  return (
    <>
      <Passo n={3} voltar={a.voltar} />
      <div className="a2-body">
        <h1 style={{ fontSize: 26 }}>Conecte o SPY CRM</h1>
        <p className="a2-muted" style={{ margin: 0 }}>É dos dados reais do SPY que saem as análises e recomendações da Aurora.</p>
        <Linha icone={Link2} t1="SPY CRM" t2="Base comercial" tag="Essencial" />
        <Linha icone={MessageSquare} t1="WhatsApp" t2="Canal de conversa e execução" tag="Essencial" />
        <div className="a2-card"><Rotulo>A Aurora vai ler</Rotulo>{["Leads e oportunidades", "Empresas e vendedores", "Funil e etapas de venda", "Indicadores e metas"].map((x) => <div key={x} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14 }}><span style={{ color: "var(--ink)" }}>{ic(Check, 18)}</span>{x}</div>)}</div>
      </div>
      <div className="a2-form"><Botao disabled={!ok} onClick={fim}>Autorizar acesso</Botao><Botao t="t" onClick={fim}>Conectar depois</Botao></div>
    </>
  );
}

const TILES = [
  { n: "Analisar vendas", m: "Quais foram os resultados de vendas do último mês no SPY?", i: ChartColumn }, { n: "Qualificar leads", m: "Quais leads estão sem contato e merecem atenção?", i: Users },
  { n: "Planejar estratégia", m: "Me ajude a planejar a estratégia comercial da semana", i: Target }, { n: "Acompanhar equipe", m: "Como está o desempenho da equipe comercial?", i: TrendingUp },
  { n: "Achar oportunidades", m: "Quais oportunidades quentes estão no SPY agora?", i: Sparkles }, { n: "Automatizar processos", m: "Quero automatizar um processo comercial", i: Workflow },
];
export function Inicio({ nome }: { nome: string }) {
  const a = useA2(); const [t, setT] = useState("");
  const h = new Date().getHours(); const saud = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const top = a.dados.feed.find((f) => f.tipo === "insight");
  return (
    <>
      <div className="a2-top">
        <button className="a2-ib" aria-label="Abrir menu" onClick={a.abrirMenu}>{ic(Menu)}</button>
        <span className="av"><CapivaraPequena tamanho={40} /></span>
        <div className="tt"><b>Aurora</b><span>{a.dados.empresa?.nome ?? "Sua empresa"} · empresa ativa</span></div>
        <button className="a2-ib a2-bell" aria-label={a.naoLidos ? `Avisos, ${a.naoLidos} novos` : "Avisos"} onClick={() => a.ir("avisos")}>{ic(Bell, 20)}{a.naoLidos > 0 && <i className="a2-dot">{a.naoLidos > 9 ? "9+" : a.naoLidos}</i>}</button>
      </div>
      <div className="a2-body">
        <h1 style={{ fontSize: 26, fontWeight: 800, marginTop: 0 }}>{saud}, {nome}.</h1>
        <p className="a2-muted" style={{ margin: "-6px 0 2px", fontSize: 15 }}>O que vamos resolver hoje?</p>
        <div className="a2-tiles">{TILES.map((x) => <button key={x.n} className="a2-tile" onClick={() => a.enviarPrincipal(x.m)}>{ic(x.i, 24)}{x.n}</button>)}</div>
        {top && <div className="a2-card"><div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600, fontSize: 14 }}><span style={{ color: "var(--ink)" }}>{ic(Zap, 18)}</span>Insight da Aurora</div>
          <b style={{ fontWeight: 600 }}>{top.titulo}</b><Botao onClick={() => a.aba("radar")}>Ver oportunidades {ic(ArrowRight, 18)}</Botao></div>}
      </div>
      <Capsula valor={t} mudar={setT} enviar={() => { a.enviarPrincipal(t); setT(""); }} voz={() => a.ir("voz")} />
    </>
  );
}

const AREAS: Record<string, RegExp> = { Vendas: /venda|lead|funil|follow|resultado|oportunidade/i, Marketing: /campanha|conte[uú]do|marketing|black/i, SPY: /spy|crm|empresa|mem[oó]ria|conex/i };
const GRUPOS = ["Hoje", "Ontem", "Esta semana", "Antes"] as const;
function grupoDe(ts: number): (typeof GRUPOS)[number] {
  const ini = new Date(); ini.setHours(0, 0, 0, 0); const d = Math.floor((+ini - ts) / 86400000) + (ts >= +ini ? 0 : 1);
  return ts >= +ini ? "Hoje" : d <= 1 ? "Ontem" : d <= 7 ? "Esta semana" : "Antes";
}
export function Conversas() {
  const a = useA2(); const [q, setQ] = useState(""); const [f, setF] = useState("Todas");
  const busca = q.trim().toLowerCase();
  const l = a.conversas.filter((c) => c.id !== "principal").filter((c) => (f === "Todas" || AREAS[f].test(c.titulo)) && (!busca || c.titulo.toLowerCase().includes(busca) || c.msgs.some((m) => m.texto.toLowerCase().includes(busca))))
    .sort((x, y) => y.ts - x.ts);
  const princ = a.conversas.find((c) => c.id === "principal");
  return (
    <>
      <Topo titulo="Conversas" fim={<button className="a2-ib" aria-label="Novo chat paralelo" onClick={a.novaConversa}>{ic(Plus)}</button>} />
      <div className="a2-body">
        <div className="a2-inp"><span>{ic(Search, 20)}</span><input placeholder="Buscar nos chats e nas mensagens" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar conversa" /></div>
        <Filtros itens={["Todas", "Vendas", "Marketing", "SPY"].map((x) => ({ id: x, nome: x }))} valor={f} mudar={setF} />
        {!busca && f === "Todas" && <Linha icone={Sparkles} t1="Chat principal" t2={princ?.msgs.slice(-1)[0]?.texto.slice(0, 70) || "Sua conversa de sempre com a Aurora"} tag="Principal" onClick={a.abrirPrincipal} />}
        {l.length === 0 ? <Vazio titulo={busca ? "Nada encontrado" : "Nenhum chat paralelo ainda"} texto={busca ? "Tente outra palavra." : "Abra um chat paralelo para tratar um assunto à parte."} acao={!busca ? <Botao pequeno onClick={a.novaConversa}>Novo chat paralelo</Botao> : undefined} />
          : GRUPOS.map((g) => { const it = l.filter((c) => grupoDe(c.ts) === g); return it.length === 0 ? null : (
            <div key={g} className="a2-grp"><Rotulo>{g}</Rotulo>
              {it.map((c) => (
                <div key={c.id} className="a2-crow">
                  <button className="a2-row" onClick={() => a.abrirConversa(c.id)}>
                    <span className="a2-ico">{ic(MessageSquare)}</span>
                    <span className="tx"><span className="t1">{c.titulo}</span><span className="t2">{c.msgs[c.msgs.length - 1]?.texto.slice(0, 70) || `${diaSemanaMes(new Date(c.ts))} · ${hora(new Date(c.ts))}`}</span></span>
                    {c.canal === "WhatsApp" && <span className="a2-tag">WhatsApp</span>}
                  </button>
                  <button className="a2-ib" aria-label={`Renomear ${c.titulo}`} onClick={() => { const n = prompt("Novo nome do chat", c.titulo); if (n) a.renomearConversa(c.id, n); }}>{ic(Pencil, 18)}</button>
                  <button className="a2-ib" aria-label={`Apagar ${c.titulo}`} onClick={() => { if (confirm(`Apagar o chat "${c.titulo}"?`)) a.apagarConversa(c.id); }}>{ic(Trash2, 18)}</button>
                </div>))}
            </div>); })}
      </div>
    </>
  );
}

export function Voz() {
  const a = useA2(); const [ouv, setOuv] = useState(false); const [parc, setParc] = useState(""); const [msg, setMsg] = useState("Toque no microfone para falar");
  const voz = useAuroraVoice((t) => { a.enviarPrincipal(t); });
  useEffect(() => () => { document.documentElement.style.removeProperty("--nivel"); }, []);
  const falar = () => {
    if (!voz.isVoiceInputSupported) { setMsg("Este navegador não reconhece voz. Escreva a mensagem."); return; }
    voz.startPushToTalk(() => { setOuv(true); setMsg("Estou ouvindo..."); }, () => { setOuv(false); document.documentElement.style.setProperty("--nivel", "0"); },
      (t) => setParc(t), (e) => setMsg(MENSAGEM_DE_ERRO_DE_VOZ[e]), (n) => document.documentElement.style.setProperty("--nivel", n.toFixed(2)));
  };
  return (
    <>
      <div className="a2-top"><button className="a2-ib" onClick={a.voltar} aria-label="Fechar">{ic(X)}</button><h1>Conversa por voz</h1></div>
      <div className="a2-voz">
        <div className="a2-gcard" style={{ width: 230, height: 230, borderRadius: 115 }}><CapivaraGrande estado={ouv ? "ouvindo" : "assistente"} tamanho={230} /></div>
        <h2 style={{ fontSize: 26, fontWeight: 800 }}>{ouv ? "Estou ouvindo..." : "Toque para falar"}</h2>
        <p style={{ color: "var(--mute)", maxWidth: 270, margin: 0, minHeight: 44 }} aria-live="polite">{parc || (ouv ? "Fale como falaria no WhatsApp. O histórico é o mesmo nos dois canais." : msg)}</p>
        <div className="a2-wave" aria-hidden>{Array.from({ length: 19 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 7) * 0.12}s`, animationPlayState: ouv ? "running" : "paused", height: 14 + ((i * 7) % 5) * 8 }} />)}</div>
        <div style={{ display: "flex", gap: 16 }}>
          <button className="a2-ib" style={{ width: 56, height: 56, borderRadius: 28, border: "1px solid var(--line)" }} aria-label={ouv ? "Pausar" : "Falar"} onClick={() => (ouv ? voz.stopPushToTalk() : falar())}>{ic(Mic, 24)}</button>
          <button className="a2-ib" style={{ width: 56, height: 56, borderRadius: 28, background: "var(--acc)", color: "var(--on)" }} aria-label="Concluir" onClick={() => (ouv ? voz.stopPushToTalk() : a.voltar())}>{ic(Check, 26)}</button>
        </div>
      </div>
    </>
  );
}
export { Caixa, compacto, Eye, EyeOff, Mail, Lock, UserRound, Phone, R, supabase };
