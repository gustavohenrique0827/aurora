import { useMemo, useState } from "react";
import { AlertTriangle, TrendingUp, Clock, Sparkles, Bell, Plus, ShieldCheck, ArrowRight, Workflow, Bot, MessageSquare, Calendar, Users, RefreshCw, Settings2, X } from "lucide-react";
import { useA2 } from "./ctx";
import { Botao, Caixa, Erro, Esqueleto, Filtros, Linha, Rotulo, Toggle, Topo, Vazio, ic, compacto } from "./ui";
import { CapivaraPequena } from "./Capivara";
import { ConversaoVista, EquipeVista, FunilVista, MetasVista } from "./Inteligencia";
import { marcarTarefa, criarTarefa } from "../lib/dados";
import { acaoLegivel } from "./dados2";
import { diaSemanaMes, dia, hora } from "../lib/tempo";

type Cat = "oportunidades" | "riscos" | "pendencias" | "recomendacoes";
interface ItemRadar { id: string; cat: Cat; titulo: string; texto: string; quando?: string; gravidade?: string; aprov?: string }
const ICONE = { oportunidades: TrendingUp, riscos: AlertTriangle, pendencias: Clock, recomendacoes: Sparkles };
const ROTULO = { oportunidades: "Oportunidade", riscos: "Risco", pendencias: "Pendência", recomendacoes: "Recomendação" };

function useRadar(): ItemRadar[] {
  const a = useA2();
  return useMemo(() => {
    const l: ItemRadar[] = [];
    for (const f of a.dados.feed.filter((x) => x.tipo === "insight")) {
      const t = `${f.titulo} ${f.texto}`;
      const cat: Cat = /oportunidade|quente|reativ|retomar|interess/i.test(t) ? "oportunidades" : /alta|alto|crit|high|urgent/i.test(f.gravidade ?? "") || /risco|parad|esfri|atras|perd|inativ/i.test(t) ? "riscos" : "recomendacoes";
      l.push({ id: f.id, cat, titulo: f.titulo, texto: f.texto, quando: f.quando, gravidade: f.gravidade });
    }
    for (const p of a.dados.aprovacoes) l.push({ id: `a${p.id}`, cat: "pendencias", titulo: p.descricao ?? "Disparo aguardando aprovação", texto: p.resumo_interpretado ?? "", quando: p.created_at, aprov: p.id });
    const hoje = dia(new Date());
    for (const t of a.tarefas.filter((x) => x.status !== "Concluída" && x.due_date && dia(x.due_date) < hoje).slice(0, 10)) l.push({ id: `t${t.id}`, cat: "pendencias", titulo: `Tarefa atrasada: ${t.title}`, texto: `Prazo era ${diaSemanaMes(t.due_date)}.`, quando: t.due_date });
    return l;
  }, [a.dados.feed, a.dados.aprovacoes, a.tarefas]);
}

export function Radar() {
  const a = useA2(); const [f, setF] = useState<Cat>("oportunidades"); const itens = useRadar();
  const l = itens.filter((i) => i.cat === f);
  return (
    <>
      <Topo titulo="Radar" />
      <div className="a2-body">
        <p className="a2-muted" style={{ margin: "-4px 0 0" }}>O que a Aurora encontrou no SPY sem você pedir.</p>
        <Filtros<Cat> itens={[{ id: "oportunidades", nome: "Oportunidades" }, { id: "riscos", nome: "Riscos" }, { id: "pendencias", nome: "Pendências" }, { id: "recomendacoes", nome: "Recomendações" }]} valor={f} mudar={setF} />
        {!a.dados.carregado ? <Esqueleto /> : l.length === 0 ? <Vazio titulo="Radar limpo" texto="Nada a sinalizar nesta categoria agora. Peça à Aurora para olhar o SPY." estado="assistente" acao={<Botao pequeno onClick={() => a.enviarNova("Procure oportunidades no SPY agora")}>Pedir à Aurora</Botao>} />
          : l.map((i) => <Linha key={i.id} icone={ICONE[i.cat]} t1={i.titulo} t2={i.texto.split("\n")[0]} onClick={() => (i.aprov ? a.abrirAprovacao(i.aprov) : a.ir("oportunidade", i))} />)}
      </div>
    </>
  );
}

export function Oportunidade() {
  const a = useA2(); const i: ItemRadar | undefined = a.param;
  if (!i) return <><Topo titulo="Oportunidade" voltar={a.voltar} /><Vazio titulo="Item não encontrado" texto="Volte ao Radar." /></>;
  const sug = i.texto.split("\n").find((x) => x.startsWith("Sugestão:"))?.replace("Sugestão:", "").trim();
  const ctx = i.texto.split("\n").filter((x) => !x.startsWith("Sugestão:")).join("\n");
  const porque = [i.gravidade ? `Gravidade ${i.gravidade}.` : "", i.quando ? `Detectada em ${diaSemanaMes(i.quando)}.` : ""].filter(Boolean).join(" ");
  return (
    <>
      <Topo titulo={i.cat === "oportunidades" ? "Oportunidade" : ROTULO[i.cat]} voltar={a.voltar} />
      <div className="a2-body">
        <div style={{ display: "flex", gap: 8 }}><span className="a2-tag">{ROTULO[i.cat]}</span><span className="a2-tag">SPY CRM</span></div>
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{i.titulo}</h2>
        <div className="a2-card"><Rotulo>Contexto</Rotulo><span style={{ whiteSpace: "pre-wrap" }}>{ctx || "Sem detalhes adicionais no SPY."}</span></div>
        <div className="a2-card"><Rotulo>Por que a Aurora sinalizou</Rotulo><span>{porque || "Padrão encontrado nos dados do SPY."}</span></div>
        <div className="a2-card"><Rotulo>Impacto estimado</Rotulo><span>Só aparece quando os dados do SPY sustentam a conta. Aqui ainda não sustentam, então não vou chutar.</span></div>
        <div className="a2-card"><Rotulo>Responsável e próxima ação</Rotulo><span>{sug ?? "Defina a próxima ação com a Aurora."} Você aprova antes do envio.</span></div>
      </div>
      <div className="a2-form">
        <Botao onClick={() => a.enviarNova(`Prepare a repescagem para este caso e me mande para aprovar: ${i.titulo}`)}>Preparar repescagem {ic(ArrowRight, 18)}</Botao>
        <Botao t="s" onClick={() => a.fazer({ nome: "", fazer: "tarefa", p: i.titulo })}>Transformar em tarefa</Botao>
      </div>
    </>
  );
}

export function Analises() {
  const a = useA2(); type F = "geral" | "vendas" | "leads" | "conversao" | "funil" | "equipe" | "metas"; const [f, setF] = useState<F>("geral");
  const r = a.dados.resumo; const metas = a.dados.metas;
  const barras = metas.slice(0, 8).map((m) => ({ n: String(m.nome).slice(0, 5), v: m.valor_meta ? Math.min(100, Math.round((m.valor_realizado / m.valor_meta) * 100)) : 0 }));
  const leitura = r?.financeiro ? [
    `A receita do mês está em ${compacto(r.financeiro.receitaMes)} e o resultado em ${compacto(r.financeiro.resultadoMes)}.`,
    r.financeiro.vencidoReceber.count ? `Há ${compacto(r.financeiro.vencidoReceber.value)} vencidos a receber (${r.financeiro.vencidoReceber.count}).` : "",
    r.pipeline ? `No funil, ${compacto(r.pipeline.valorAberto)} em aberto e ${r.pipeline.quentes} lead(s) quente(s).` : "",
  ].filter(Boolean).join(" ") : "";
  const m = Math.max(1, ...barras.map((x) => x.v));
  return (
    <>
      <Topo titulo="Análises" />
      <div className="a2-body">
        <Filtros<F> itens={[{ id: "geral", nome: "Visão geral" }, { id: "vendas", nome: "Vendas" }, { id: "leads", nome: "Leads" }, { id: "conversao", nome: "Conversão" }, { id: "funil", nome: "Funil" }, { id: "equipe", nome: "Equipe" }, { id: "metas", nome: "Metas" }]} valor={f} mudar={setF} />
        {f === "conversao" ? <ConversaoVista /> : f === "funil" ? <FunilVista /> : f === "equipe" ? <EquipeVista /> : f === "metas" ? <MetasVista /> : !a.dados.carregado ? <Esqueleto n={3} /> : !r ? <Erro texto="Não consegui ler os números do SPY agora." de_novo={a.recarregarDados} /> : <>
          {(f === "geral" || f === "vendas") && r.financeiro && <div className="a2-card"><span className="a2-note">Resultados do mês</span><div className="a2-big">{compacto(r.financeiro.receitaMes)}</div>
            {barras.length > 0 && <div className="a2-bars">{barras.map((x, i) => <div key={i}><i style={{ height: `${(x.v / m) * 100}%`, opacity: i === barras.length - 1 ? 1 : 0.35 }} /></div>)}</div>}
            {barras.length > 0 && <span className="a2-note">Barras: % da meta de cada item do mês.</span>}</div>}
          {(f === "geral" || f === "leads") && r.pipeline && <div className="a2-kpis"><div className="a2-kpi"><span>Leads ativos</span><b>{r.pipeline.ativos}</b></div><div className="a2-kpi"><span>Quentes</span><b>{r.pipeline.quentes}</b></div><div className="a2-kpi"><span>Pipeline</span><b>{compacto(r.pipeline.valorAberto)}</b></div></div>}
          <span className="a2-note" style={{ fontSize: 12 }}>Fonte: SPY CRM · mês atual</span>
          {f === "geral" && leitura && <div className="a2-card" style={{ flexDirection: "row", gap: 10 }}><CapivaraPequena estado="analisando" tamanho={32} /><span style={{ fontSize: 14 }}>{leitura}</span></div>}
        </>}
        {f === "geral" && a.dados.carregado && <>
          <Rotulo>Funil agora</Rotulo><FunilVista />
          <Rotulo>Conversão, últimos 30 dias</Rotulo><ConversaoVista />
          <Rotulo>Metas do mês</Rotulo><MetasVista />
        </>}
        <Botao t="s" onClick={() => a.enviarNova("Analise o resultado do mês e me diga o que fazer")}>Perguntar à Aurora sobre isso {ic(ArrowRight, 18)}</Botao>
      </div>
    </>
  );
}

export function Tarefas() {
  const a = useA2(); type F = "minhas" | "time" | "agenda" | "aprov" | "feitas"; const [f, setF] = useState<F>("minhas");
  const [novo, setNovo] = useState<string | null>(null); const hoje = dia(new Date()); const amanha = dia(new Date(Date.now() + 86400000));
  const eu = a.perfil.colaboradorId;
  const l = a.tarefas.filter((t) => f === "feitas" ? t.status === "Concluída" : t.status !== "Concluída" && (f === "minhas" ? !eu || t.assigned_to === eu : f === "time" ? t.assigned_to !== eu : false));
  const marcar = async (t: any) => { const e = await marcarTarefa(t.id, t.status !== "Concluída"); if (e) a.aviso(e); else a.recarregarTarefas(); };
  const prazo = (d: string) => { const x = dia(d); return `${x === hoje ? "Hoje" : x === amanha ? "Amanhã" : diaSemanaMes(d)}, ${hora(d)}`; };
  const criar = async () => { if (!novo?.trim()) return; const e = await criarTarefa(a.perfil, novo.trim(), null); a.aviso(e ?? "Tarefa criada."); if (!e) { a.recarregarTarefas(); setNovo(null); } };
  return (
    <>
      <Topo titulo="Tarefas" voltar={a.voltar} fim={<button className="a2-ib" aria-label="Nova tarefa" onClick={() => setNovo("")}>{ic(Plus)}</button>} />
      <div className="a2-body">
        <Filtros<F> itens={[{ id: "minhas", nome: "Minhas" }, { id: "time", nome: "Do time" }, { id: "agenda", nome: "Agenda" }, { id: "aprov", nome: "Aprovações" }, { id: "feitas", nome: "Concluídas" }]} valor={f} mudar={setF} />
        {novo !== null && <div className="a2-inp"><input autoFocus placeholder="Nome da tarefa" aria-label="Nome da tarefa" value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void criar()} /><button className="a2-btn p sm" onClick={() => void criar()}>Criar</button></div>}
        {f === "agenda" ? <Agenda prazo={prazo} /> : f === "aprov" ? (a.dados.aprovacoes.length === 0 ? <Vazio titulo="Nada para aprovar" texto="Quando a Aurora preparar um envio, ele aparece aqui." estado="resultado" /> : null)
          : l.length === 0 ? <Vazio titulo="Nada por aqui" texto="Nenhuma tarefa neste filtro." estado="resultado" /> : l.map((t) => {
            const feita = t.status === "Concluída";
            return <div key={t.id} className="a2-crow"><button className="a2-ib" onClick={() => void marcar(t)} aria-pressed={feita} aria-label={feita ? "Reabrir tarefa" : "Concluir tarefa"}><Caixa on={feita} /></button><button className="a2-row" onClick={() => a.ir("tarefa", t)}><span className="tx"><span className="t1">{t.title}</span><span className="t2" style={{ color: "var(--ink)" }}>{t.due_date ? prazo(t.due_date) : "Sem prazo"}</span></span></button></div>;
          })}
        {(a.dados.aprovacoes.length > 0 || a.dados.auditoria.length > 0) && <><Rotulo>Feito pela Aurora</Rotulo>{a.dados.aprovacoes.map((p) => <Linha key={p.id} icone={ShieldCheck} t1={p.descricao ?? "Disparo de mensagens"} t2="Aguardando sua aprovação" onClick={() => a.abrirAprovacao(p.id)} />)}{a.dados.auditoria.slice(0, 8).map((x) => <Linha key={x.id} icone={Bot} t1={`A Aurora ${acaoLegivel(x.action)}`} t2={`${diaSemanaMes(x.created_at)} · ${hora(x.created_at)}`} />)}</>}
      </div>
    </>
  );
}

export function Automacoes() {
  const a = useA2(); const au = a.dados.conectores.automacoes;
  const ICO = [["repescagem", "Follow-up de leads", MessageSquare], ["resumoDiario", "Resumo diário", Calendar], ["alertaRisco", "Alerta de risco", Bell]] as const;
  return (
    <>
      <Topo titulo="Automações" voltar={a.voltar} />
      <div className="a2-body">
        {ICO.map(([k, n, I]) => <Linha key={k} icone={I} t1={n} t2={a.cfg[k] ? "Ativo" : "Inativo"} fim={<Toggle on={a.cfg[k]} nome={n} mudar={(v) => a.mudarCfg(k, v)} />} />)}
        {au.length > 0 && <><Rotulo>No SPY</Rotulo>{au.map((x) => <Linha key={x.id} icone={Workflow} t1={x.nome} t2={x.gatilho_tipo ? `Gatilho: ${x.gatilho_tipo}` : undefined} tag={x.ativo ? "Ligada" : "Desligada"} />)}</>}
        <div className="a2-card"><Rotulo>Como um fluxo roda</Rotulo><span style={{ fontSize: 14 }}>Lead sem resposta → Aurora identifica → você aprova → WhatsApp → registro no SPY</span></div>
      </div>
      <div className="a2-form"><Botao onClick={() => a.enviarNova("Quero criar uma automação nova")}>Nova automação {ic(Plus, 18)}</Botao></div>
    </>
  );
}
export { Bot, Users, RefreshCw };

const ICONE_AVISO = { aprovacao: ShieldCheck, insight: TrendingUp, aviso: Bell, tarefa: Clock };
function ha(q?: string): string {
  if (!q) return "";
  const m = Math.max(0, Math.round((Date.now() - +new Date(q)) / 60000));
  return m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `${diaSemanaMes(q)} · ${hora(q)}`;
}
export function Avisos() {
  type Fl = "todos" | "novos" | "aprov" | "radar";
  const a = useA2(); const [f, setF] = useState<Fl>("todos"); const [pref, setPref] = useState(false);
  const base = a.avisos;
  const l = base.filter((x) => f === "todos" ? true : f === "novos" ? !x.lido : f === "aprov" ? x.tipo === "aprovacao" : x.tipo === "insight" || x.tipo === "aviso");
  const abrir = (x: (typeof base)[number]) => {
    a.lerAviso(x.id);
    if (x.tipo === "aprovacao" && x.ref) a.abrirAprovacao(x.ref);
    else if (x.tipo === "insight") a.ir("oportunidade", { id: x.id, cat: "recomendacoes", titulo: x.titulo, texto: x.texto, quando: x.quando, gravidade: x.gravidade });
  };
  const hoje = dia(new Date()); const ontem = dia(new Date(Date.now() - 86400000));
  const grupos = [["Hoje", (q?: string) => !!q && dia(q) === hoje], ["Ontem", (q?: string) => !!q && dia(q) === ontem], ["Antes", (q?: string) => !q || (dia(q) !== hoje && dia(q) !== ontem)]] as const;
  const est = a.notif; const pendentes = base.filter((x) => x.tipo === "aprovacao").length;
  return (
    <>
      <Topo titulo="Avisos" voltar={a.voltar} semSino fim={<>{a.naoLidos > 0 && <button className="a2-btn t sm" onClick={a.lerTodos}>Marcar como lidos</button>}<button className="a2-ib" aria-label="Preferências de aviso" aria-pressed={pref} onClick={() => setPref((p) => !p)}>{ic(Settings2, 20)}</button></>} />
      <div className="a2-body">
        {est !== "ativas" && (
          <div className="a2-card">
            <div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600 }}><span style={{ color: "var(--ink)" }}>{ic(Bell, 18)}</span>Pop-ups no celular</div>
            {est === "pedir" && <><span className="a2-note" style={{ fontSize: 14 }}>Ative para receber um aviso do sistema quando a Aurora encontrar algo que precisa de você.</span><Botao onClick={a.ativarNotif}>Ativar notificações</Botao></>}
            {est === "bloqueada" && <span className="a2-note" style={{ fontSize: 14 }}>Estão bloqueadas neste aparelho. No iPhone: Ajustes → Notificações → Aurora → Permitir notificações.</span>}
            {est === "indisponivel" && <span className="a2-note" style={{ fontSize: 14 }}>Este navegador não mostra pop-up. No iPhone, abra pelo ícone na Tela de Início (iOS 16.4 ou mais novo).</span>}
          </div>
        )}
        {pref && (
          <div className="a2-card">
            <Rotulo>Quais avisos viram pop-up</Rotulo>
            {([["aprovacao", "Aprovações pendentes"], ["insight", "Riscos e oportunidades"], ["aviso", "Avisos do SPY"]] as const).map(([k, n]) => <div key={k} className="a2-pair" style={{ alignItems: "center", padding: "6px 0" }}><span>{n}</span><Toggle on={a.npref[k]} mudar={(v) => a.mudarNpref({ [k]: v })} nome={n} /></div>)}
            <div className="a2-pair" style={{ alignItems: "center", padding: "6px 0" }}><span>Não perturbar das 22h às 7h<br /><small className="a2-note">Os avisos continuam aqui, só sem pop-up.</small></span><Toggle on={a.npref.silencio} mudar={(v) => a.mudarNpref({ silencio: v })} nome="Não perturbar à noite" /></div>
          </div>
        )}
        {pendentes > 0 && f !== "aprov" && <button className="a2-urg" onClick={() => setF("aprov")}>{ic(ShieldCheck, 18)}<span>{pendentes === 1 ? "1 aprovação espera por você" : `${pendentes} aprovações esperam por você`}</span>{ic(ArrowRight, 18)}</button>}
        <Filtros<Fl> itens={[{ id: "todos", nome: "Todos" }, { id: "novos", nome: `Novos${a.naoLidos ? ` (${a.naoLidos})` : ""}` }, { id: "aprov", nome: "Aprovações" }, { id: "radar", nome: "Radar" }]} valor={f} mudar={setF} />
        {!a.dados.carregado ? <Esqueleto /> : l.length === 0 ? <Vazio titulo={f === "novos" ? "Tudo lido" : "Sem avisos"} texto={f === "aprov" ? "Nenhum envio espera a sua aprovação." : "Quando a Aurora encontrar algo no SPY, aparece aqui."} estado="resultado" />
          : grupos.map(([nome, teste]) => { const it = l.filter((x) => teste(x.quando)); return it.length === 0 ? null : (
            <div key={nome} className="a2-grp"><Rotulo>{nome}</Rotulo>
              {it.map((x) => (
                <div key={x.id} className={"a2-crow" + (x.lido ? " lido" : "")}>
                  <button className="a2-row" onClick={() => abrir(x)}>
                    <span className="a2-ico">{ic(ICONE_AVISO[x.tipo])}</span>
                    <span className="tx"><span className="t1">{x.titulo}</span><span className="t2">{[ha(x.quando), x.texto].filter(Boolean).join(" · ")}</span></span>
                    {!x.lido && <span className="a2-tag">Novo</span>}
                  </button>
                  {x.tipo !== "aprovacao" && <button className="a2-ib" aria-label={`Dispensar ${x.titulo}`} onClick={() => a.dispensar(x.id)}>{ic(X, 18)}</button>}
                </div>))}
            </div>); })}
      </div>
    </>
  );
}

function Agenda({ prazo }: { prazo: (d: string) => string }) {
  const a = useA2();
  type It = { id: string; t: string; quando: string; reu: boolean; tarefa?: any };
  const it: It[] = [
    ...a.reunioes.map((r: any) => ({ id: `r${r.id}`, t: `Reunião com ${r.leadName ?? r.companyName ?? "lead"}`, quando: r.scheduledAt, reu: true })),
    ...a.tarefas.filter((x) => x.status !== "Concluída" && x.due_date).map((x) => ({ id: `t${x.id}`, t: x.title, quando: x.due_date, reu: false, tarefa: x })),
  ].sort((x, y) => +new Date(x.quando) - +new Date(y.quando)).slice(0, 40);
  if (it.length === 0) return <Vazio titulo="Agenda livre" texto="Reuniões e tarefas com prazo aparecem aqui, por dia." estado="resultado" />;
  const dias = [...new Set(it.map((x) => dia(x.quando)))];
  const hoje = dia(new Date()); const amanha = dia(new Date(Date.now() + 86400000));
  return <>{dias.map((d) => <div key={d} className="a2-grp"><Rotulo>{d === hoje ? "Hoje" : d === amanha ? "Amanhã" : d < hoje ? `Atrasadas · ${diaSemanaMes(d)}` : diaSemanaMes(d)}</Rotulo>
    {it.filter((x) => dia(x.quando) === d).map((x) => <Linha key={x.id} icone={x.reu ? Users : Clock} t1={x.t} t2={`${hora(x.quando)}${x.reu ? " · Reunião" : " · Tarefa"}`} onClick={x.tarefa ? () => a.ir("tarefa", x.tarefa) : undefined} />)}</div>)}</>;
}

export function TarefaDetalhe() {
  const a = useA2(); const t = a.param as any;
  const atual = a.tarefas.find((x) => x.id === t?.id) ?? t;
  if (!atual) return <><Topo titulo="Tarefa" voltar={a.voltar} /><Vazio titulo="Tarefa não encontrada" texto="Volte para a lista de tarefas." /></>;
  const feita = atual.status === "Concluída";
  const alternar = async () => { const e = await marcarTarefa(atual.id, !feita); if (e) a.aviso(e); else { a.recarregarTarefas(); a.aviso(feita ? "Tarefa reaberta." : "Tarefa concluída."); a.voltar(); } };
  const linhas: [string, string][] = [["Status", atual.status ?? "Em Aberto"], ["Prioridade", atual.priority ?? "Não definida"], ["Prazo", atual.due_date ? `${diaSemanaMes(atual.due_date)}, ${hora(atual.due_date)}` : "Sem prazo"], ["Responsável", atual.assigned_to && atual.assigned_to === a.perfil.colaboradorId ? "Você" : atual.assigned_to ? "Outra pessoa do time" : "Sem responsável"], ["Registro", "SPY CRM"]];
  return (
    <>
      <Topo titulo="Tarefa" voltar={a.voltar} />
      <div className="a2-body">
        <div style={{ display: "flex", gap: 8 }}><span className="a2-tag">{feita ? "Concluída" : "Aberta"}</span><span className="a2-tag">SPY CRM</span></div>
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{atual.title}</h2>
        {atual.description && <div className="a2-card"><Rotulo>Descrição</Rotulo><span style={{ whiteSpace: "pre-wrap" }}>{atual.description}</span></div>}
        <div className="a2-card">{linhas.map(([k, v]) => <div key={k} className="a2-pair" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", fontSize: 14 }}><span className="a2-note" style={{ fontSize: 14 }}>{k}</span><b style={{ fontWeight: 600, textAlign: "right" }}>{v}</b></div>)}</div>
        <Botao onClick={() => void alternar()}>{feita ? "Reabrir tarefa" : "Marcar como concluída"}</Botao>
        <Botao t="s" onClick={() => a.enviarNova(`Me ajude a resolver esta tarefa: ${atual.title}`)}>Pedir ajuda à Aurora</Botao>
        {atual.lead_id && <Botao t="t" onClick={() => a.ir("lead", { id: atual.lead_id })}>Ver o lead</Botao>}
      </div>
    </>
  );
}
