import { useEffect, useRef, useState } from "react";
import { diaSemanaMes } from "../lib/tempo";
import { Copy, RotateCcw, Bot, Building2, Link2, MessageSquare, Brain, Bell, Calendar, ShieldCheck, Check, Circle, ChartColumn, Users, Target, Workflow } from "lucide-react";
import { useA2, type Bloco, type Msg } from "./ctx";
import { Botao, Capsula, Linha, Folha, Toggle, TopoChat, Rotulo, ic } from "./ui";
import { CapivaraGrande, CapivaraPequena } from "./Capivara";
import { trechosDaResposta } from "../lib/auroraChat";
import { cadastroEmpresa, planoNome, whatsConectados } from "./dados2";

const Texto = ({ t }: { t: string }) => <>{trechosDaResposta(t).map((x, i) => (x.negrito ? <b key={i}>{x.texto}</b> : <span key={i}>{x.texto}</span>))}</>;
const iconeKpi = (l: string) => (/lead|quent/i.test(l) ? Users : /convers|resultado/i.test(l) ? Target : ChartColumn);
const ROT = (c: string) => (/pessoal|prefer/i.test(c ?? "") ? "Sobre você" : /projeto/i.test(c ?? "") ? "Projetos" : "Sobre a empresa");
const mil = (n: number) => `${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;

export function BlocoView({ b }: { b: Bloco }) {
  const a = useA2(); const d = a.dados;
  switch (b.k) {
    case "kpis": return <div className="a2-card"><span>Aqui estão os números do seu SPY:</span>{b.itens.map((i) => { const I = iconeKpi(i.l); return <div key={i.l} style={{ display: "flex", alignItems: "center", gap: 12, borderTop: "1px solid var(--line)", paddingTop: 10 }}><span style={{ color: "var(--ink)" }}>{ic(I)}</span><span style={{ flex: 1 }}><span className="a2-note" style={{ display: "block" }}>{i.l}</span><b style={{ font: "700 18px Sora" }}>{i.v}</b></span></div>; })}<span className="a2-note" style={{ fontSize: 12 }}>Fonte: SPY CRM · mês atual</span></div>;
    case "grafico": { const m = Math.max(1, ...b.barras.map((x) => x.v)); return <div className="a2-card"><h3>{b.titulo}</h3><div className="a2-bars">{b.barras.map((x) => <div key={x.n}><i style={{ height: `${(x.v / m) * 100}%` }} />{x.n}</div>)}</div></div>; }
    case "acoes": return <div className="a2-chips" style={{ flexWrap: "wrap" }}>{b.itens.map((i) => <button key={i.nome} className="a2-chip sg" onClick={() => a.fazer(i)}>{i.nome}</button>)}</div>;
    case "chips": return <div className="a2-chips" style={{ flexWrap: "wrap" }}>{b.itens.map((i) => <button key={i} className="a2-chip sg" onClick={() => (i === "Mudar tema" ? a.mudarTema(a.tema === "claro" ? "escuro" : "claro") : a.enviar(i))}>{i === "Mudar tema" ? `Mudar para tema ${a.tema === "claro" ? "escuro" : "claro"}` : i}</button>)}</div>;
    case "tabela": return <div className="a2-card" style={{ overflowX: "auto" }}><table style={{ borderCollapse: "collapse", fontSize: 13 }}><thead><tr>{b.cols.map((c) => <th key={c} style={{ textAlign: "left", padding: "4px 10px 6px 0", color: "var(--mute)" }}>{c}</th>)}</tr></thead><tbody>{b.linhas.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j} style={{ padding: "4px 10px 4px 0" }}>{c}</td>)}</tr>)}</tbody></table></div>;
    case "aprovacao": {
      const p = d.aprovacoes[0];
      return p ? <div className="a2-card"><Rotulo>Aprovação necessária</Rotulo><b>{p.descricao ?? "Disparo de mensagens"}</b><span className="a2-note">{p.total != null ? `${p.total} destinatário(s) · ` : ""}{p.canal ?? "WhatsApp"}</span><Botao onClick={() => a.abrirAprovacao(p.id)}>Revisar e aprovar</Botao></div>
        : <div className="a2-card"><span className="a2-note">Nada esperando a sua aprovação agora.</span></div>;
    }
    case "config": return (
      <>
        {([["alertaRisco", "Alerta de risco", "Automação", Bell], ["resumoDiario", "Resumo diário", "Automação", Calendar], ["repescagem", "Repescagem automática", "Prepara; o envio pede a sua aprovação", Workflow]] as const).map(([k, n, s, I]) => (
          <Linha key={k} icone={I} t1={n} t2={`${s} · ${a.cfg[k] ? "ativada" : "desativada"}`} fim={<Toggle on={a.cfg[k]} nome={n} mudar={(v) => a.mudarCfg(k, v)} />} />))}
        <Linha icone={Brain} t1="Tema claro" t2="Aparência do app" fim={<Toggle on={a.tema === "claro"} nome="Tema claro" mudar={(v) => a.mudarTema(v ? "claro" : "escuro")} />} />
      </>);
    case "conexao": return (
      <>
        <Linha icone={Link2} t1="SPY CRM" t2="Conexão · essencial" tag="Conectado" />
        <Linha icone={MessageSquare} t1="WhatsApp" t2={whatsConectados(d.canais).total ? `${whatsConectados(d.canais).ok} de ${whatsConectados(d.canais).total} número(s) conectado(s)` : "Conexão · falta conectar no SPY"} tag={whatsConectados(d.canais).ok ? "Conectado" : whatsConectados(d.canais).total ? "Desconectado" : "Pendente"} />
        <Linha icone={Calendar} t1="Google Calendar" t2="Conexão · planejada" tag="Planejado" />
      </>);
    case "memoria": return (
      <div className="a2-card"><Rotulo>Memória da empresa</Rotulo>
        {cadastroEmpresa(d.empresa).slice(0, 2).map((c) => <div key={c.id} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}><span style={{ flex: 1 }}><span className="a2-note" style={{ display: "block" }}>{c.rotulo}</span><b style={{ fontWeight: 600 }}>{c.texto}</b></span><span className="a2-tag">SPY</span></div>)}
        {d.memoria.length === 0 ? <span className="a2-note">Ainda não aprendi mais nada. Vou guardando conforme conversamos.</span> : d.memoria.slice(0, 4).map((m) => (
          <div key={m.id} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}><span style={{ flex: 1 }}><span className="a2-note" style={{ display: "block" }}>{ROT(m.category)}</span><b style={{ fontWeight: 600 }}>{m.content}</b></span><span className="a2-tag">{m.is_platform_wide ? "Padrão" : "Empresa"}</span></div>))}
      </div>);
    case "uso": return (
      <div className="a2-card"><Rotulo>Plano {planoNome(d.empresa?.plano)} · uso</Rotulo>
        {[["Hoje", d.usoSemana[d.usoSemana.length - 1]?.tokens ?? 0], ["Esta semana", d.usoSemana.reduce((s, x) => s + x.tokens, 0)], ["Este mês", d.usoTotalMes]].map(([n, v]) => <div key={n as string} className="a2-pair"><span>{n}</span><b>{mil(v as number)} tokens</b></div>)}
      </div>);
    case "agentes": return <>{d.agentes.length === 0 ? <div className="a2-card"><span className="a2-note">Nenhum agente cadastrado no SPY.</span></div> : d.agentes.slice(0, 5).map((g) => <Linha key={g.id} icone={Bot} t1={g.name} t2={g.role ?? g.description ?? ""} tag={g.active ? "Ativa" : "Pausada"} />)}</>;
    case "empresa": return <Linha icone={Building2} t1={d.empresa?.nome ?? "Sua empresa"} t2={d.empresa?.plano ? `Plano ${planoNome(d.empresa.plano)}` : "Empresa ativa"} tag="Atual" />;
  }
}

export async function compartilharConversa(titulo: string, msgs: Msg[], aviso: (m: string) => void) {
  const texto = `Aurora · ${titulo}\n\n` + msgs.map((m) => `${m.role === "user" ? "Você" : "Aurora"}: ${m.texto}`).join("\n\n");
  try {
    if (navigator.share) { await navigator.share({ title: `Aurora · ${titulo}`, text: texto }); return; }
    await navigator.clipboard.writeText(texto); aviso("Conversa copiada. É só colar onde quiser.");
  } catch (e: any) { if (e?.name !== "AbortError") aviso("Não consegui compartilhar agora."); }
}
function rotuloDia(ts: number): string {
  const ini = new Date(); ini.setHours(0, 0, 0, 0); const d0 = new Date(ts); d0.setHours(0, 0, 0, 0);
  const n = Math.round((+ini - +d0) / 86400000);
  return n <= 0 ? "Hoje" : n === 1 ? "Ontem" : diaSemanaMes(new Date(ts));
}
function Bolha({ m, ultima }: { m: Msg; ultima?: boolean }) {
  const a = useA2();
  const copiar = async () => { try { await navigator.clipboard.writeText(m.texto ?? ""); a.aviso("Mensagem copiada."); } catch { a.aviso("Não consegui copiar agora."); } };
  const ultimaPergunta = () => { for (let i = a.conv.msgs.length - 1; i >= 0; i--) if (a.conv.msgs[i].role === "user") return a.conv.msgs[i].texto; return ""; };
  const acoes = (
    <div className="a2-acoes">
      {m.texto && <button aria-label="Copiar mensagem" title="Copiar" onClick={copiar}>{ic(Copy, 15)}</button>}
      {m.role !== "user" && ultima && !a.ocupado && ultimaPergunta() && <button aria-label="Perguntar de novo" title="Perguntar de novo" onClick={() => a.enviar(ultimaPergunta())}>{ic(RotateCcw, 15)}</button>}
    </div>
  );
  if (m.role === "user") return <div className="a2-msg u"><div className="a2-ub">{m.texto}</div>{acoes}</div>;
  return (
    <div className="a2-msg"><div className="a2-av"><CapivaraPequena estado={m.estado as any} tamanho={32} /></div>
      <div className="a2-ab">{m.texto && <div className="bub"><Texto t={m.texto} /></div>}{m.blocos?.map((b, i) => <BlocoView key={i} b={b} />)}{acoes}</div></div>
  );
}

function Trabalhando() {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => Math.min(2, x + 1)), 1600); return () => clearInterval(t); }, []);
  const passos = ["Lendo os dados no SPY", "Comparando com o período anterior", "Escrevendo a leitura"];
  return (
    <div className="a2-card" style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <div className="a2-gcard" style={{ width: 104, height: 104, borderRadius: 22, flex: "none" }}><CapivaraGrande estado="analisando" tamanho={104} /></div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}><b style={{ fontFamily: "Sora", fontSize: 16 }}>Trabalhando nisso...</b>
        {passos.map((p, i) => <span key={p} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: i <= n ? "var(--text)" : "var(--mute)" }}><span style={{ color: "var(--ink)" }}>{ic(i < n ? Check : Circle, 14)}</span>{p}</span>)}</div>
    </div>
  );
}

export function ConversaTela() {
  const a = useA2(); const [t, setT] = useState(""); const fim = useRef<HTMLDivElement>(null);
  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [a.conv.msgs.length, a.ocupado]);
  const sub = a.ocupado ? "Trabalhando no seu pedido" : /configura|alerta|conex|mem[oó]ria|uso/i.test(a.conv.titulo) ? "Configurações pelo chat" : "Inteligência Comercial";
  return (
    <>
      <TopoChat estado={a.ocupado ? "analisando" : "assistente"} sub={sub} voltar={a.podeVoltar ? a.voltar : undefined} abrirMenu={a.abrirMenu} sino={() => a.ir("avisos")} compartilhar={a.conv.msgs.length ? () => void compartilharConversa(a.conv.titulo, a.conv.msgs, a.aviso) : undefined} />
      <div className="a2-chat" role="log" aria-live="polite">
        {a.conv.msgs.length === 0 && <div className="a2-msg"><div className="a2-av"><CapivaraPequena tamanho={32} /></div><div className="a2-ab"><div className="bub">Oi! Me conte o que você quer ver ou fazer. Eu busco no seu SPY e, se for enviar algo, peço a sua aprovação antes.</div></div></div>}
        {a.conv.msgs.map((m, i) => { const d = m.ts ? new Date(m.ts).toDateString() : ""; const ant = a.conv.msgs[i - 1]?.ts ? new Date(a.conv.msgs[i - 1].ts!).toDateString() : ""; return <div key={m.id} style={{ display: "contents" }}>{m.ts && d !== ant && <div className="a2-dia">{rotuloDia(m.ts)}</div>}<Bolha m={m} ultima={i === a.conv.msgs.length - 1} /></div>; })}
        {a.ocupado && <Trabalhando />}
        <div ref={fim} />
      </div>
      {a.erro && <div className="a2-err" role="alert">{a.erro}</div>}
      <Capsula valor={t} mudar={setT} ocupado={a.ocupado} enviar={(x) => { a.enviar(x); setT(""); }} voz={() => a.ir("voz")} />
    </>
  );
}

export function FolhaAprovacao() {
  const a = useA2(); const p = a.apro!.d; const [env, setEnv] = useState(false);
  const canal = p.canal ?? "WhatsApp";
  const linhas: [string, string][] = [["Canal", canal], ["Executa", "Aurora"], ["Destinatários", p.total != null ? `${p.total} contatos` : "Conforme o filtro do SPY"], ["Registro", "SPY CRM"]];
  return (
    <Folha titulo="Aprovar envio" fechar={a.fecharAprovacao}>
      <div className="a2-lbl" style={{ color: "var(--ink)", display: "flex", gap: 6, alignItems: "center" }}>{ic(ShieldCheck, 16)} Aprovação necessária</div>
      <h2 style={{ fontSize: 22 }}>Enviar {p.descricao ? p.descricao.toLowerCase() : "mensagens"} pelo {canal}?</h2>
      <span className="a2-note" style={{ fontSize: 14 }}>A Aurora preparou a mensagem. Nada é enviado sem a sua confirmação.</span>
      <div>{linhas.map(([k, v]) => <div key={k} className="a2-pair" style={{ padding: "10px 0", borderBottom: "1px solid var(--line)", fontSize: 14 }}><span className="a2-note" style={{ fontSize: 14 }}>{k}</span><b style={{ fontWeight: 600, textAlign: "right" }}>{v}</b></div>)}</div>
      {p.mensagem_sugerida && <div className="a2-card" style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{p.mensagem_sugerida}</div>}
      <Botao disabled={env} onClick={() => { setEnv(true); a.aprovarEnviar(); }}>{env ? "Enviando…" : <>Aprovar e enviar {ic(Check, 18)}</>}</Botao>
      <Botao t="s" onClick={() => { a.fecharAprovacao(); a.enviar("Quero revisar a mensagem do disparo antes de aprovar"); }}>Revisar mensagem</Botao>
      <Botao t="t" onClick={a.fecharAprovacao}>Agora não</Botao>
    </Folha>
  );
}
