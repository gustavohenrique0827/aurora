import { useState } from "react";
import { Megaphone, Wallet, FileText, Video, Building2, Bot, Check, Library, Workflow, Link2, Brain, Gauge, Users, Sun, MessageSquare, Calendar, Mail, Folder, LayoutGrid, UserRound, ChevronRight, Plus, Trash2, Zap, Target, ChartColumn, RefreshCw, TrendingUp, Radar as R } from "lucide-react";
import { useA2, type TelaId } from "./ctx";
import { descobrirLocal, gravarLocal, lerLocal, periodo, saudacao, type Local } from "../lib/contexto";
import { fusoAtual } from "../lib/tempo";
import { ASSUNTOS } from "./Aurora2";
import { AGENTES_POR_MODULO, cadastroEmpresa, esquecerMemoria, planoNome, whatsConectados } from "./dados2";
import { Botao, Esqueleto, Filtros, Linha, Toggle, Topo, Vazio, ic, Rotulo, real } from "./ui";
import { diaSemanaMes } from "../lib/tempo";

const GRUPOS_MAIS: { t: string; itens: { id: string; i: any; n: string }[] }[] = [
  { t: "Vendas", itens: [{ id: "leads", i: Users, n: "Leads" }, { id: "propostas", i: FileText, n: "Propostas" }, { id: "clientes", i: Building2, n: "Clientes" }, { id: "contratos", i: FileText, n: "Contratos" }, { id: "reunioes", i: Video, n: "Reuniões" }, { id: "previsao", i: TrendingUp, n: "Previsão" }] },
  { t: "Marketing e entrega", itens: [{ id: "campanhas", i: Megaphone, n: "Campanhas" }, { id: "conteudos", i: Library, n: "Conteúdos" }, { id: "implementacoes", i: Workflow, n: "Implementações" }, { id: "financeiro", i: Wallet, n: "Financeiro" }] },
  { t: "Aurora", itens: [{ id: "tarefas", i: Check, n: "Tarefas e aprovações" }, { id: "agentes", i: Bot, n: "Agentes" }, { id: "automacoes", i: Workflow, n: "Automações" }, { id: "playbooks", i: Library, n: "Playbooks e biblioteca" }, { id: "memoria", i: Brain, n: "Memória da Aurora" }, { id: "conexoes", i: Link2, n: "Conexões" }] },
  { t: "Empresa e conta", itens: [{ id: "empresas", i: Building2, n: "Empresa" }, { id: "equipe", i: Users, n: "Equipe e permissões" }, { id: "uso", i: Gauge, n: "Plano e uso" }, { id: "configuracoes", i: Sun, n: "Configurações" }, { id: "conta", i: UserRound, n: "Conta e segurança" }] },
];
/** Itens que abrem uma tela própria (o resto vira assunto no chat). "empresas" abre a tela Empresa. */
const TELA_PROPRIA: Record<string, TelaId> = { empresas: "empresa", equipe: "equipe", conta: "conta", leads: "leads", propostas: "propostas", reunioes: "reunioes", clientes: "clientes", contratos: "contratos", conteudos: "conteudos", implementacoes: "implementacoes", financeiro: "financeiro", campanhas: "campanhas", previsao: "previsao" };
const PAPEL: Record<string, string> = { proprietario: "Proprietário", gestor: "Gestor", vendedor: "Vendedor", consultor: "Consultor" };
export function Mais() {
  const a = useA2();
  return (
    <>
      <Topo titulo="Mais" />
      <div className="a2-body">
        <Linha icone={UserRound} t1={a.perfil.nome || "Você"} t2={`${a.papel ? PAPEL[a.papel] : "Usuário"} · ${a.dados.empresa?.nome ?? "Sua empresa"}`}
          fim={<button className="a2-tag" aria-label="Trocar tema" onClick={() => a.mudarTema(a.tema === "claro" ? "escuro" : "claro")}>{a.tema === "claro" ? "Claro" : "Dark"}</button>} />
        {GRUPOS_MAIS.map((g) => (
          <div key={g.t}>
            <div className="a2-lbl" style={{ padding: "14px 4px 6px" }}>{g.t}</div>
            {g.itens.map((x) => <button key={x.id} className="a2-li" onClick={() => (TELA_PROPRIA[x.id] ? a.ir(TELA_PROPRIA[x.id]) : a.abrirAssunto(x.id))}>{ic(x.i, 20)}<span>{x.n}</span><span style={{ flex: "none", color: "var(--mute)" }}>{ic(ChevronRight, 20)}</span></button>)}
          </div>
        ))}
        <Botao t="t" onClick={a.sair}>Sair</Botao>
      </div>
    </>
  );
}

const DESIGN = [
  { n: "Aurora Central", d: "Coordenação e inteligência geral", i: Bot, chave: /central/i, ativa: true }, { n: "Júlia SDR", d: "Qualificação e atendimento de leads", i: MessageSquare, chave: /j[uú]lia|sdr/i },
  { n: "Radar", d: "Identificação de oportunidades", i: R, chave: /radar/i }, { n: "Analista Comercial", d: "Análises e desempenho", i: ChartColumn, chave: /analista/i }, { n: "Estratégia Comercial", d: "Planejamento e recomendações", i: Target, chave: /estrat/i },
];
export function Agentes() {
  const a = useA2(); const reais = a.dados.agentes;
  const mods = a.dados.empresa?.modulos ?? {};
  const porModulo = AGENTES_POR_MODULO.filter((m) => mods[m.mod] && !reais.some((x) => m.chave.test(x.name)));
  const faltam = DESIGN.filter((g) => !g.ativa && !reais.some((x) => g.chave.test(x.name)) && !porModulo.some((m) => m.chave.test(g.n)));
  return (
    <>
      <Topo titulo="Agentes" voltar={a.voltar} />
      <div className="a2-body">
        <p className="a2-muted" style={{ margin: 0 }}>Você fala com a Aurora. Ela aciona o especialista certo por trás.</p>
        <Linha icone={Bot} t1="Aurora Central" t2="Coordenação e inteligência geral" tag="Ativa" onClick={() => a.enviarNova("Me explique o que a Aurora Central faz")} />
        {!a.dados.carregado && <Esqueleto n={3} />}
        {reais.map((x) => <Linha key={x.id} icone={Bot} t1={x.name} t2={[x.role ?? x.description, x.last_execution_at ? `última execução ${diaSemanaMes(x.last_execution_at)}` : ""].filter(Boolean).join(" · ")} tag={x.active ? "Ativa" : "Pausada"} onClick={() => a.enviarNova(`Me explique o que o agente ${x.name} faz e quais permissões ele tem`)} />)}
        {porModulo.map((m) => <Linha key={m.mod} icone={Bot} t1={m.nome} t2={m.desc} tag="Módulo ligado" onClick={() => a.enviarNova(`Me explique o que o agente ${m.nome} faz e quais permissões ele tem`)} />)}
        {faltam.length > 0 && <><Rotulo>Propostos</Rotulo>{faltam.map((g) => <Linha key={g.n} icone={g.i} t1={g.n} t2={g.d} tag="Proposto" />)}</>}
        <p className="a2-note">Cada agente tem ficha com função, fontes, permissões e histórico.</p>
      </div>
    </>
  );
}

const PLAYS = [["Prospecção no WhatsApp", MessageSquare], ["Qualificação de leads", Users], ["Follow-up de vendas", TrendingUp], ["Recuperação de clientes", RefreshCw], ["Upsell e expansão", ChartColumn]] as const;
export function Playbooks() {
  const a = useA2(); const b = a.dados.biblioteca; type F = "play" | "bib" | "fer"; const [f, setF] = useState<F>("play");
  return (
    <>
      <Topo titulo="Playbooks" voltar={a.voltar} />
      <div className="a2-body">
        <Filtros<F> itens={[{ id: "play", nome: "Playbooks" }, { id: "bib", nome: "Biblioteca" }, { id: "fer", nome: "Ferramentas" }]} valor={f} mudar={setF} />
        {f === "play" && PLAYS.map(([n, I]) => <Linha key={n} icone={I} t1={n} onClick={() => a.enviarNova(`Quero usar o playbook "${n}" na minha empresa`)} />)}
        {f === "bib" && (b.propostas.length + b.conteudos.length === 0 ? <Vazio titulo="Biblioteca vazia" texto="Propostas e conteúdos do SPY aparecem aqui." estado="assistente" />
          : <>{b.propostas.slice(0, 15).map((p) => <Linha key={p.id} icone={Library} t1={p.titulo ?? "Proposta"} t2={[p.cliente, p.valor ? real(p.valor) : ""].filter(Boolean).join(" · ")} tag={p.status} />)}{b.conteudos.slice(0, 15).map((c) => <Linha key={c.id} icone={LayoutGrid} t1={c.title} t2={c.platform} tag={c.status} />)}</>)}
        {f === "fer" && <Vazio titulo="Ferramentas em breve" texto="As ferramentas que a Aurora pode usar vão aparecer aqui." estado="assistente" />}
        <p className="a2-note">O conhecimento da empresa fica aqui, fora das conversas antigas.</p>
      </div>
    </>
  );
}

type N = "Tudo" | "Pessoal" | "Empresarial" | "Projetos";
export function Memoria() {
  const a = useA2(); const [n, setN] = useState<N>("Tudo");
  const nivel = (c: string): N => (/pessoal|prefer/i.test(c ?? "") ? "Pessoal" : /projeto/i.test(c ?? "") ? "Projetos" : "Empresarial");
  const CAT: Record<string, string> = { correcao_erro: "Correção", vendas_abordagem: "Abordagem de vendas", vendas_geral_abordagem: "Abordagem de vendas", vendas_tom: "Tom de voz", vendas_geral_tom: "Tom de voz" };
  const l = a.dados.memoria.filter((m) => n === "Tudo" || nivel(m.category) === n);
  const ROT: Record<string, string> = { Pessoal: "Pessoal", Empresarial: "Empresa", Projetos: "Projeto" };
  return (
    <>
      <Topo titulo="Memória da Aurora" voltar={a.voltar} />
      <div className="a2-body">
        <Filtros<N> itens={(["Tudo", "Pessoal", "Empresarial", "Projetos"] as N[]).map((x) => ({ id: x, nome: x }))} valor={n} mudar={setN} />
        {(n === "Tudo" || n === "Empresarial") && cadastroEmpresa(a.dados.empresa).map((c) => <Linha key={c.id} icone={Building2} t1={c.texto} t2={`${c.rotulo} · origem: cadastro no SPY`} tag="SPY" />)}
        {l.length === 0 ? <Vazio titulo="A Aurora ainda não aprendeu mais nada" texto="Conforme você conversa com ela e ela atende os seus clientes, o que for útil aparece aqui com a origem." estado="assistente" acao={<Botao pequeno onClick={() => a.enviarNova("Guarde uma informação importante sobre a minha empresa")}>Ensinar algo à Aurora</Botao>} />
          : l.map((m) => <Linha key={m.id} icone={Brain} t1={m.content} t2={m.is_platform_wide ? "Origem: padrão da Aurora" : "Origem: aprendido com a sua empresa"} tag={CAT[m.category] ?? ROT[nivel(m.category)]} onClick={() => a.enviarNova(`Quero corrigir esta memória: ${m.content}`)} fim={!a.perfil.isAdmin ? undefined : <button className="a2-ib" aria-label="Esquecer este item" onClick={async (e) => { e.stopPropagation(); if (!confirm(`Esquecer este item?\n\n${m.content}`)) return; const er = await esquecerMemoria(m.id); a.aviso(er ?? "Pronto, esqueci esse item."); if (!er) a.recarregarDados(); }}>{ic(Trash2, 20)}</button>} />)}
        <p className="a2-note">Cada item mostra de onde veio: conversa no app, WhatsApp ou SPY. Você pode corrigir e excluir.</p>
      </div>
      <div className="a2-form"><Botao onClick={() => a.enviarNova("Quero editar o que você lembra da minha empresa")}>Editar memórias {ic(Plus, 18)}</Botao></div>
    </>
  );
}

const Ok = () => <span style={{ width: 28, height: 28, borderRadius: 14, background: "var(--acc)", color: "var(--on)", display: "grid", placeItems: "center", flex: "none" }}>{ic(Check, 16)}</span>;
/** Hora e lugar do aparelho: o horário é automático; a localização só liga se a pessoa quiser (fica só cidade e estado neste aparelho). */
function LocalizacaoHorario() {
  const a = useA2(); const uid = a.perfil.id;
  const [loc, setLoc] = useState<Local>(() => lerLocal(uid)); const [busy, setBusy] = useState(false);
  const fuso = fusoAtual();
  const ligar = async (v: boolean) => {
    if (!v) { const n: Local = { ativa: false }; gravarLocal(uid, n); setLoc(n); a.aviso("Localização desligada."); return; }
    if (!confirm("Ligar a localização? O aparelho informa onde você está, as coordenadas são arredondadas (cerca de 1 km) e enviadas a um serviço que descobre a cidade. Só a cidade e o estado ficam guardados neste aparelho e vão junto com as suas perguntas à Aurora.")) return;
    setBusy(true); const r = await descobrirLocal(); setBusy(false);
    if ("erro" in r) { a.aviso(r.erro); return; }
    const n: Local = { ativa: true, cidade: r.cidade, uf: r.uf, em: Date.now() }; gravarLocal(uid, n); setLoc(n); a.aviso(`Localização: ${r.cidade}.`);
  };
  return (
    <div className="a2-card">
      <div className="a2-pair" style={{ alignItems: "center" }}><span style={{ fontWeight: 600 }}>Horário</span><span className="a2-note" style={{ fontSize: 14 }}>{saudacao()} · {periodo()} · {fuso}</span></div>
      <div className="a2-pair" style={{ alignItems: "center" }}>
        <span><b style={{ fontWeight: 600 }}>Localização</b><br /><span className="a2-note" style={{ fontSize: 13 }}>{busy ? "Procurando…" : loc.ativa && loc.cidade ? `${loc.cidade}${loc.uf ? `/${loc.uf}` : ""}` : "Desligada"}</span></span>
        <Toggle on={loc.ativa} mudar={(v) => void ligar(v)} nome="Usar a minha localização" />
      </div>
      {loc.ativa && <Botao t="s" pequeno disabled={busy} onClick={() => void ligar(true)}>Atualizar localização</Botao>}
      <span className="a2-note" style={{ fontSize: 12 }}>A Aurora usa o horário e a cidade para falar no tempo certo, como "bom dia" e "amanhã".</span>
    </div>
  );
}

export function Conexoes() {
  const a = useA2(); const d = a.dados; const g = d.conectores.google; const w = whatsConectados(d.canais);
  return (
    <>
      <Topo titulo="Conexões" voltar={a.voltar} />
      <div className="a2-body">
        <LocalizacaoHorario />
        <Linha icone={Link2} t1="SPY CRM" t2="Conectado · essencial" fim={<Ok />} />
        <Linha icone={MessageSquare} t1="WhatsApp" t2={w.total ? `${w.ok} de ${w.total} número(s) conectado(s) · essencial` : "Falta conectar um número no SPY"} fim={w.ok ? <Ok /> : <span className="a2-tag">{w.total ? "Desconectado" : "Pendente"}</span>} />
        <Linha icone={Calendar} t1="Google Calendar" t2={g.length ? `Expansão · ${g[0].google_email} (no SPY)` : "Expansão"} tag="Planejado" />
        <Linha icone={Mail} t1="Gmail" t2="Expansão" tag="Planejado" />
        <Linha icone={Folder} t1="Google Drive" t2="Expansão" tag="Planejado" />
        <Linha icone={LayoutGrid} t1="Microsoft 365" t2="Expansão" tag="Planejado" />
        <Botao t="s" onClick={() => a.enviarNova("Quero adicionar uma integração")}>Adicionar integração {ic(Plus, 18)}</Botao>
      </div>
    </>
  );
}

const mil = (n: number) => `${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
export function Uso() {
  const a = useA2(); const d = a.dados; const sem = d.usoSemana.reduce((s, x) => s + x.tokens, 0); const hoje = d.usoSemana[d.usoSemana.length - 1]?.tokens ?? 0;
  const M = ({ n, v, nota }: { n: string; v: string; nota: string }) => <div style={{ display: "flex", flexDirection: "column", gap: 6 }}><div className="a2-pair"><b style={{ fontWeight: 600 }}>{n}</b><b>{v}</b></div><div className="a2-meter"><i style={{ width: 0 }} /></div><span className="a2-note" style={{ fontSize: 12 }}>{nota}</span></div>;
  return (
    <>
      <Topo titulo="Plano e uso" voltar={a.voltar} fim={d.empresa?.plano ? <span className="a2-tag">{planoNome(d.empresa.plano)}</span> : undefined} />
      <div className="a2-body">
        <p className="a2-muted" style={{ margin: 0 }}>Assim está o uso da Aurora na sua empresa.</p>
        <div className="a2-card">
          <M n="Hoje" v={`${mil(hoje)} tokens`} nota="Atualiza a cada consulta à Aurora" />
          <M n="Esta semana" v={`${mil(sem)} tokens`} nota="Últimos 7 dias" />
          <M n="Este mês" v={`${mil(d.usoTotalMes)} tokens`} nota="Desde o dia 1" />
          <M n="Créditos de execução" v="—" nota="Ainda sem fonte no SPY: depende de decisão de produto" />
        </div>
        <Linha icone={Brain} t1="Ações da Aurora na semana" t2={`${d.auditoriaSemana.toLocaleString("pt-BR")} registradas no histórico`} />
        <Linha icone={Zap} t1="Uso em dobro de fim de ano" t2="Regras ainda em definição" tag="Em breve" />
        <Linha icone={RefreshCw} t1="Recargas de limite" t2="Ainda sem fonte no SPY" tag="Em breve" />
      </div>
    </>
  );
}
export { ASSUNTOS, Rotulo, diaSemanaMes };
