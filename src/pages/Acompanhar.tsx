import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Bell, BookOpen, CalendarClock, ChartColumn, ExternalLink, FileText, Globe, Lightbulb, MessagesSquare, Plug, ShieldCheck, Target, TriangleAlert, Activity } from "lucide-react";
import {
  carregarAprovacoes, carregarAtividade, carregarBiblioteca, carregarCanais, carregarConectores, carregarEspacos, carregarFeed, carregarMetas, carregarProximos, carregarRelatorios,
  type ItemFeed, type Perfil,
} from "../lib/dados";
import { dia, diaMes, diaSemanaMes, hora } from "../lib/tempo";

/** As telas de acompanhamento da Aurora: Feed, Próximos, Atividade, Aprovações, Biblioteca e Metas. Só leitura: o que cada pessoa vê é o que o login dela já pode ver no SPY. */
export type Acompanhar = "feed" | "proximos" | "atividade" | "aprovacoes" | "biblioteca" | "metas" | "relatorios" | "espacos" | "conectores" | "canais";

export const TELAS: Record<Acompanhar, { nome: string; sub: string; icone: typeof Bell }> = {
  feed: { nome: "Feed", sub: "O que mudou e merece atenção", icone: Bell },
  proximos: { nome: "Próximos", sub: "Reuniões e prazos dos próximos dias", icone: CalendarClock },
  atividade: { nome: "Atividade", sub: "O que a Aurora fez na sua empresa", icone: Activity },
  aprovacoes: { nome: "Aprovações", sub: "Disparos esperando o seu pode ir", icone: ShieldCheck },
  biblioteca: { nome: "Biblioteca", sub: "Propostas e conteúdos", icone: BookOpen },
  metas: { nome: "Metas", sub: "Metas do mês", icone: Target },
  relatorios: { nome: "Relatórios", sub: "Relatórios compartilhados da empresa", icone: ChartColumn },
  espacos: { nome: "Espaços", sub: "Páginas e formulários do SPY", icone: Globe },
  conectores: { nome: "Conectores", sub: "Automações e contas ligadas", icone: Plug },
  canais: { nome: "Canais", sub: "Números de WhatsApp da empresa", icone: MessagesSquare },
};

const reais = (v: number) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const atras = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "agora"; if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24); return d === 1 ? "ontem" : `há ${d} dias`;
};
/** "criar_tarefa_spy" → "Criar tarefa spy" */
const humanizar = (a: string) => { const t = (a ?? "").replace(/[_.-]+/g, " ").trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Ação"; };

interface Props { qual: Acompanhar; perfil: Perfil; abrirNoSpy: (rota: string) => void; avisar: (m: string) => void }

function Vazio({ icone: I, titulo, texto, acao }: { icone: typeof Bell; titulo: string; texto: string; acao?: ReactNode }) {
  return <div className="aa-vazio"><I size={34} /><strong>{titulo}</strong><p>{texto}</p>{acao}</div>;
}
const Esqueleto = () => <div className="aa-skel" aria-busy="true" aria-label="Carregando">{[0, 1, 2].map((i) => <i key={i} />)}</div>;

export default function AcompanharTela({ qual, perfil, abrirNoSpy, avisar }: Props) {
  // os dados guardam a qual tela pertencem: ao trocar de tela nunca se mostra (nem se quebra com) o resultado da anterior
  const [res, setRes] = useState<{ q: Acompanhar; d: any } | null>(null);
  const dados = res && res.q === qual ? res.d : null;
  const [erro, setErro] = useState(false);
  const [filtro, setFiltro] = useState("todos");
  const [busca, setBusca] = useState("");

  const carregar = async () => {
    setErro(false);
    const q = qual;
    if (!perfil.tenantId) { setRes({ q, d: qual === "proximos" ? { reunioes: [], tarefas: [] } : qual === "biblioteca" ? { propostas: [], conteudos: [] } : qual === "espacos" ? { paginas: [], formularios: [] } : qual === "conectores" ? { automacoes: [], google: [] } : [] }); return; }
    try {
      const t = perfil.tenantId;
      setRes({ q, d: await ({ feed: carregarFeed, proximos: carregarProximos, atividade: carregarAtividade, aprovacoes: carregarAprovacoes, biblioteca: carregarBiblioteca, metas: carregarMetas, relatorios: carregarRelatorios, espacos: carregarEspacos, conectores: carregarConectores, canais: carregarCanais }[q])(t) });
    } catch { setErro(true); avisar("Não consegui carregar agora. Tente de novo."); }
  };
  useEffect(() => { setFiltro("todos"); setBusca(""); void carregar(); }, [qual, perfil.tenantId]);
  useEffect(() => { const t = window.setInterval(() => void carregar(), 120000); return () => window.clearInterval(t); }, [qual, perfil.tenantId]);

  const conteudo = useMemo(() => {
    if (erro) return <Vazio icone={TriangleAlert} titulo="Não deu para carregar" texto="Verifique a conexão e tente de novo." acao={<button className="aa-spylink" onClick={() => void carregar()}>Tentar de novo</button>} />;
    if (dados === null) return <Esqueleto />;

    if (qual === "feed") {
      const itens = (dados as ItemFeed[]).filter((i) => filtro === "todos" || (filtro === "insight" ? i.tipo === "insight" : i.tipo === "aviso"));
      return (<>
        <div className="aa-areas" role="tablist" aria-label="Filtrar o feed">
          {[["todos", "Tudo"], ["insight", "Da Aurora"], ["aviso", "Avisos"]].map(([k, n]) => <button key={k} role="tab" aria-selected={filtro === k} className={filtro === k ? "on" : ""} onClick={() => setFiltro(k)}>{n}</button>)}
        </div>
        {itens.length === 0 ? <Vazio icone={Bell} titulo="Nada novo por aqui" texto="Quando a Aurora perceber algo importante ou houver um aviso para você, aparece aqui." /> :
          <ul className="aa-solta">{itens.map((i) => (
            <li key={i.id} className={`aa-card aa-feed ${i.tipo}${i.gravidade ? ` g-${String(i.gravidade).toLowerCase()}` : ""}${i.lido ? " lido" : ""}`}>
              <div className="aa-feed-h"><span className="aa-selo">{i.tipo === "insight" ? <><Lightbulb size={13} /> Aurora</> : <><Bell size={13} /> Aviso</>}</span><small>{atras(i.quando)}</small></div>
              <h4>{i.titulo}</h4>
              {i.texto && <p>{i.texto}</p>}
            </li>
          ))}</ul>}
      </>);
    }

    if (qual === "proximos") {
      const { reunioes, tarefas } = dados as { reunioes: any[]; tarefas: any[] };
      const grupos = new Map<string, Array<{ id: string; hora: string; titulo: string; sub: string; tipo: "reuniao" | "tarefa" }>>();
      const add = (iso: string, it: { id: string; hora: string; titulo: string; sub: string; tipo: "reuniao" | "tarefa" }) => { const k = dia(iso); grupos.set(k, [...(grupos.get(k) ?? []), it]); };
      reunioes.forEach((r) => add(r.scheduledAt, { id: `r${r.id}`, hora: hora(r.scheduledAt), titulo: r.leadName || r.companyName || "Reunião", sub: r.closerName ? `Com ${r.closerName}` : "Reunião agendada", tipo: "reuniao" }));
      tarefas.forEach((t) => add(t.due_date, { id: `t${t.id}`, hora: hora(t.due_date), titulo: t.title, sub: `Tarefa · ${t.priority ?? "Média"}`, tipo: "tarefa" }));
      const dias = [...grupos.keys()].sort();
      if (!dias.length) return <Vazio icone={CalendarClock} titulo="Agenda livre" texto="Nenhuma reunião nem tarefa com prazo nos próximos 30 dias." acao={<button className="aa-spylink" onClick={() => abrirNoSpy("/app/agenda/reunioes")}><ExternalLink size={16} /> Abrir a agenda no SPY</button>} />;
      const hoje = dia(new Date()); const amanha = dia(new Date(Date.now() + 86400000));
      return <>{dias.map((k) => (
        <section key={k} className="aa-bloco">
          <h3>{k === hoje ? "Hoje" : k === amanha ? "Amanhã" : diaSemanaMes(`${k}T12:00:00`)}</h3>
          <ul className="aa-solta">{grupos.get(k)!.sort((a, b) => a.hora.localeCompare(b.hora)).map((i) => (
            <li key={i.id} className={`aa-card aa-linha ${i.tipo}`}><span className="aa-hora">{i.hora}</span><div><h4>{i.titulo}</h4><p>{i.sub}</p></div></li>
          ))}</ul>
        </section>
      ))}</>;
    }

    if (qual === "atividade") {
      if (!perfil.isAdmin) return <Vazio icone={ShieldCheck} titulo="Só para administradores" texto="O registro do que a Aurora fez na empresa é visível para quem administra a conta." />;
      const l = dados as Array<{ id: string; ator: string; acao: string; quando: string }>;
      if (!l.length) return <Vazio icone={Activity} titulo="Sem atividade ainda" texto="Quando a Aurora criar, atualizar ou consultar algo por você, cada ação aparece aqui." />;
      return <ul className="aa-solta">{l.map((a) => <li key={a.id} className="aa-card aa-linha"><span className="aa-bolinha" aria-hidden /><div><h4>{humanizar(a.acao)}</h4><p>{a.ator ? `${a.ator} · ` : ""}{atras(a.quando)}</p></div></li>)}</ul>;
    }

    if (qual === "aprovacoes") {
      const l = dados as any[];
      if (!l.length) return <Vazio icone={ShieldCheck} titulo="Nada esperando aprovação" texto="Quando um disparo de mensagens precisar do seu pode ir, ele aparece aqui com o texto exato." />;
      return <>
        <p className="aa-nota">Por segurança, a aprovação é feita no SPY. Aqui você vê o que está esperando.</p>
        <ul className="aa-solta">{l.map((x) => (
          <li key={x.id} className="aa-card aa-aprova">
            <div className="aa-feed-h"><span className="aa-selo alerta"><ShieldCheck size={13} /> Aguardando</span><small>{atras(x.created_at)}</small></div>
            <h4>{x.resumo_interpretado || x.descricao}</h4>
            {x.total !== null && <p>{x.total} {x.total === 1 ? "contato será alcançado" : "contatos serão alcançados"}{x.canal ? ` · ${x.canal}` : ""}</p>}
            {x.mensagem_sugerida && <blockquote>{x.mensagem_sugerida}</blockquote>}
          </li>
        ))}</ul>
        <button className="aa-spylink" onClick={() => abrirNoSpy("/app/dashboard")}><ExternalLink size={16} /> Abrir o SPY para aprovar</button>
      </>;
    }

    if (qual === "biblioteca") {
      const { propostas, conteudos } = dados as { propostas: any[]; conteudos: any[] };
      const q = busca.trim().toLowerCase();
      const ps = propostas.filter((p) => (filtro === "todos" || filtro === "propostas") && (!q || `${p.titulo} ${p.cliente}`.toLowerCase().includes(q)));
      const cs = conteudos.filter((c) => (filtro === "todos" || filtro === "conteudos") && (!q || `${c.title} ${c.platform}`.toLowerCase().includes(q)));
      return (<>
        <input className="aa-busca" type="search" placeholder="Buscar por título ou cliente" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar na biblioteca" />
        <div className="aa-areas" role="tablist" aria-label="Tipo">
          {[["todos", "Tudo"], ["propostas", `Propostas ${propostas.length}`], ["conteudos", `Conteúdos ${conteudos.length}`]].map(([k, n]) => <button key={k} role="tab" aria-selected={filtro === k} className={filtro === k ? "on" : ""} onClick={() => setFiltro(k)}>{n}</button>)}
        </div>
        {ps.length + cs.length === 0 ? <Vazio icone={BookOpen} titulo={q ? "Nada encontrado" : "Biblioteca vazia"} texto={q ? "Tente outro nome ou cliente." : "As propostas enviadas e os conteúdos produzidos aparecem aqui."} /> : <>
          {ps.length > 0 && <section className="aa-bloco"><h3>Propostas</h3><ul className="aa-solta">{ps.map((p) => (
            <li key={p.id} className="aa-card aa-linha"><span className="aa-ico"><FileText size={20} /></span><div><h4>{p.titulo || "Proposta"}</h4><p>{[p.cliente, p.valor ? reais(p.valor) : "", p.status].filter(Boolean).join(" · ")}</p></div>{p.link_pdf && <a className="aa-abrir" href={p.link_pdf} target="_blank" rel="noopener noreferrer" aria-label={`Abrir o PDF de ${p.titulo}`}><ExternalLink size={18} /></a>}</li>
          ))}</ul></section>}
          {cs.length > 0 && <section className="aa-bloco"><h3>Conteúdos</h3><ul className="aa-solta">{cs.map((c) => (
            <li key={c.id} className="aa-card aa-linha"><span className="aa-ico"><Lightbulb size={20} /></span><div><h4>{c.title}</h4><p>{[c.platform, c.status, c.publish_date ? diaMes(c.publish_date) : ""].filter(Boolean).join(" · ")}</p></div></li>
          ))}</ul></section>}
        </>}
      </>);
    }

    if (qual === "relatorios") {
      const l = dados as any[];
      if (!l.length) return <Vazio icone={ChartColumn} titulo="Nenhum relatório compartilhado" texto="Os relatórios que você compartilhar por link no SPY aparecem aqui, com o período e quando expiram." acao={<button className="aa-spylink" onClick={() => abrirNoSpy("/app/dashboard")}><ExternalLink size={16} /> Gerar um relatório no SPY</button>} />;
      return <><ul className="aa-solta">{l.map((r, i) => {
        const vencido = r.expira_em && new Date(r.expira_em) < new Date();
        return <li key={i} className="aa-card aa-linha"><span className="aa-ico"><ChartColumn size={20} /></span><div><h4>{r.areas || "Relatório"}</h4><p>{r.inicio && r.fim ? `${diaMes(`${r.inicio}T12:00:00`)} a ${diaMes(`${r.fim}T12:00:00`)}` : "Período completo"} · {vencido ? "link expirado" : r.expira_em ? `vale até ${diaMes(r.expira_em)}` : "sem prazo"}</p></div></li>;
      })}</ul><button className="aa-spylink" onClick={() => abrirNoSpy("/app/dashboard")}><ExternalLink size={16} /> Abrir os relatórios no SPY</button></>;
    }

    if (qual === "espacos") {
      const { paginas, formularios } = dados as { paginas: any[]; formularios: any[] };
      if (!paginas.length && !formularios.length) return <Vazio icone={Globe} titulo="Nenhum espaço criado" texto="As páginas de captação e os formulários que você criar no Marketing do SPY aparecem aqui." acao={<button className="aa-spylink" onClick={() => abrirNoSpy("/app/marketing")}><ExternalLink size={16} /> Criar no SPY</button>} />;
      return <>
        {paginas.length > 0 && <section className="aa-bloco"><h3>Páginas</h3><ul className="aa-solta">{paginas.map((p) => (
          <li key={p.id} className="aa-card aa-linha"><span className="aa-ico"><Globe size={20} /></span><div><h4>{p.title || p.name}</h4><p>{[p.status, `${p.views ?? 0} visitas`, `${p.conversions ?? 0} conversões`].filter(Boolean).join(" · ")}</p></div>{p.url && /^https?:\/\//.test(p.url) && <a className="aa-abrir" href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${p.title || p.name}`}><ExternalLink size={18} /></a>}</li>
        ))}</ul></section>}
        {formularios.length > 0 && <section className="aa-bloco"><h3>Formulários</h3><ul className="aa-solta">{formularios.map((f) => (
          <li key={f.id} className="aa-card aa-linha"><span className="aa-ico"><FileText size={20} /></span><div><h4>{f.name}</h4><p>{f.active === false ? "Desativado" : "Ativo"}{f.description ? ` · ${f.description}` : ""}</p></div></li>
        ))}</ul></section>}
        <button className="aa-spylink" onClick={() => abrirNoSpy("/app/marketing")}><ExternalLink size={16} /> Criar ou editar no SPY</button>
      </>;
    }

    if (qual === "conectores") {
      const { automacoes, google } = dados as { automacoes: any[]; google: any[] };
      return <>
        <section className="aa-bloco"><h3>Automações do SPY</h3>
          {automacoes.length === 0 ? <p className="aa-nota">Nenhuma automação criada.</p> : <ul className="aa-solta">{automacoes.map((a) => (
            <li key={a.id} className="aa-card aa-linha"><span className={`aa-bolinha${a.ativo ? "" : " off"}`} aria-hidden /><div><h4>{a.nome}</h4><p>{a.ativo ? "Ativa" : "Pausada"}{a.gatilho_tipo ? ` · ${a.gatilho_tipo}` : ""}</p></div></li>
          ))}</ul>}
        </section>
        <section className="aa-bloco"><h3>Contas ligadas</h3>
          <ul className="aa-solta">
            {google.map((g) => <li key={g.id} className="aa-card aa-linha"><span className={`aa-bolinha${/conect|ativ/i.test(g.status ?? "") ? "" : " off"}`} aria-hidden /><div><h4>Google Agenda</h4><p>{g.google_email} · {g.status}</p></div></li>)}
            {google.length === 0 && <li className="aa-card aa-linha"><span className="aa-bolinha off" aria-hidden /><div><h4>Google Agenda</h4><p>Não conectado. A conexão é feita no SPY.</p></div></li>}
            <li className="aa-card aa-linha"><span className="aa-bolinha off" aria-hidden /><div><h4>E-mail da Aurora</h4><p>Ainda não disponível.</p></div></li>
          </ul>
        </section>
        <button className="aa-spylink" onClick={() => abrirNoSpy("/app/dashboard")}><ExternalLink size={16} /> Gerenciar integrações no SPY</button>
      </>;
    }

    if (qual === "canais") {
      const l = dados as any[];
      if (!l.length) return <Vazio icone={MessagesSquare} titulo="Nenhum canal conectado" texto="Os números de WhatsApp conectados no SPY aparecem aqui com o estado de cada um." acao={<button className="aa-spylink" onClick={() => abrirNoSpy("/app/dashboard")}><ExternalLink size={16} /> Conectar no SPY</button>} />;
      return <ul className="aa-solta">{l.map((c) => {
        const on = /open|conect|work|ativ/i.test(c.status ?? "");
        return <li key={c.id} className="aa-card aa-linha"><span className={`aa-bolinha${on ? "" : " off"}`} aria-hidden /><div><h4>{c.name}</h4><p>{[c.phone, on ? "Conectado" : c.status || "Desconectado", c.finalidade].filter(Boolean).join(" · ")}</p></div></li>;
      })}</ul>;
    }

    // metas
    const l = dados as any[];
    if (!l.length) return <Vazio icone={Target} titulo="Nenhuma meta neste mês" texto="Quando houver metas cadastradas no Financeiro do SPY para este mês, você acompanha o progresso aqui." acao={<button className="aa-spylink" onClick={() => abrirNoSpy("/app/financeiro")}><ExternalLink size={16} /> Cadastrar no SPY</button>} />;
    return <ul className="aa-solta">{l.map((m) => {
      const pct = m.valor_meta > 0 ? Math.min(100, Math.round((Number(m.valor_realizado) / Number(m.valor_meta)) * 100)) : 0;
      return <li key={m.id} className="aa-card aa-meta"><div className="aa-feed-h"><h4>{m.nome}</h4><strong>{pct}%</strong></div><div className="aa-prog" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${m.nome}`}><i style={{ width: `${pct}%` }} /></div><p>{reais(m.valor_realizado)} de {reais(m.valor_meta)}</p></li>;
    })}</ul>;
  }, [dados, erro, qual, filtro, busca, perfil.isAdmin]);

  return (
    <div className="aa-view">
      <div className="aa-view-in">
        <p className="aa-nota">{TELAS[qual].sub}</p>
        {conteudo}
      </div>
    </div>
  );
}
