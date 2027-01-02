import { useEffect, useMemo, useState } from "react";
import { FileText, Video, Search } from "lucide-react";
import { supabase } from "../lib/supabase";
import { diaSemanaMes, hora } from "../lib/tempo";
import { useA2 } from "./ctx";
import { Botao, Esqueleto, Filtros, Linha, Rotulo, Topo, Vazio, compacto, ic, falha, Erro, useFalha } from "./ui";

const par = (linhas: [string, string][]) => <div className="a2-card">{linhas.map(([k, v]) => <div key={k} className="a2-pair" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", fontSize: 14 }}><span className="a2-note" style={{ fontSize: 14 }}>{k}</span><b style={{ fontWeight: 600, textAlign: "right" }}>{v}</b></div>)}</div>;
const limpa = (s: string) => s.replace(/[%,()]/g, " ").trim();

/** Propostas da empresa: lista com busca e filtro por situação. Leitura direta do banco do SPY. */
export function Propostas() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [l, setL] = useState<any[] | null>(null); const [q, setQ] = useState(""); const [f, setF] = useState("todas");
  const { erro, marcar, tentar, tent } = useFalha(setL);
  useEffect(() => {
    if (!supabase || !tid) { setL([]); return; }
    const t = setTimeout(() => {
      let c = supabase!.from("proposals").select("id,titulo,cliente,valor,status,validade,created_at").eq("tenant_id", tid).is("arquivado_em", null).order("created_at", { ascending: false }).limit(60);
      const b = limpa(q); if (b) c = c.or(`titulo.ilike.%${b}%,cliente.ilike.%${b}%`);
      void c.then(({ data, error }) => setL(marcar(error) ? [] : data ?? []));
    }, 250);
    return () => clearTimeout(t);
  }, [q, tid, tent]);
  const status = useMemo(() => [...new Set((l ?? []).map((x) => x.status).filter(Boolean))] as string[], [l]);
  const vis = (l ?? []).filter((x) => f === "todas" || x.status === f);
  return (
    <>
      <Topo titulo="Propostas" voltar={a.voltar} />
      <div className="a2-body">
        <div className="a2-inp">{ic(Search, 18)}<input placeholder="Buscar por título ou cliente" aria-label="Buscar proposta" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {status.length > 1 && <Filtros itens={[{ id: "todas", nome: "Todas" }, ...status.map((s) => ({ id: s, nome: s }))]} valor={f} mudar={setF} />}
        {l === null ? <Esqueleto n={4} /> : erro ? <Erro texto="Não consegui carregar esta lista agora." de_novo={tentar} /> : vis.length === 0 ? <Vazio titulo="Nenhuma proposta" texto={q ? "Tente outro título ou cliente." : "As propostas do SPY aparecem aqui."} /> : <div>{vis.map((p) => <Linha key={p.id} icone={FileText} t1={p.titulo ?? "Proposta"} t2={[p.cliente, p.valor ? compacto(Number(p.valor)) : "", p.status].filter(Boolean).join(" · ")} onClick={() => a.ir("proposta", { id: p.id })} />)}</div>}
      </div>
    </>
  );
}

export function PropostaDetalhe() {
  const a = useA2(); const id = (a.param as any)?.id; const tid = a.perfil.tenantId;
  const [p, setP] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase || !tid || !id) { setP(null); return; }
    void supabase.from("proposals").select("id,titulo,cliente,valor,status,validade,link_pdf,lead_id,vendedor,objetivo,conteudo_texto,probabilidade,previsao_fechamento,view_count,last_viewed_at,aceite_nome,aceite_em,created_at").eq("tenant_id", tid).eq("id", id).maybeSingle().then(({ data }) => setP(data ?? null));
  }, [tid, id]);
  if (p === undefined) return <><Topo titulo="Proposta" voltar={a.voltar} /><div className="a2-body"><Esqueleto n={3} /></div></>;
  if (!p) return <><Topo titulo="Proposta" voltar={a.voltar} /><Vazio titulo="Proposta não encontrada" texto="Ela pode ter sido arquivada ou ser de outra empresa." /></>;
  const linhas: [string, string][] = [["Cliente", p.cliente ?? "—"], ["Valor", p.valor ? compacto(Number(p.valor)) : "Sem valor"], ["Situação", p.status ?? "—"], ["Vendedor", p.vendedor ?? "—"], ["Validade", p.validade ? diaSemanaMes(p.validade) : "Sem validade"], ["Previsão de fechamento", p.previsao_fechamento ? diaSemanaMes(p.previsao_fechamento) : "—"], ["Probabilidade", p.probabilidade != null ? `${p.probabilidade}%` : "—"], ["Visualizações", p.view_count ? `${p.view_count}${p.last_viewed_at ? `, última em ${diaSemanaMes(p.last_viewed_at)}` : ""}` : "Ainda não aberta"]];
  if (p.aceite_em) linhas.push(["Aceite", `${p.aceite_nome ?? "Cliente"}, ${diaSemanaMes(p.aceite_em)}`]);
  return (
    <>
      <Topo titulo="Proposta" voltar={a.voltar} />
      <div className="a2-body">
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{p.titulo ?? "Proposta"}</h2>
        {par(linhas)}
        {p.objetivo && <div className="a2-card"><Rotulo>Objetivo</Rotulo><span style={{ whiteSpace: "pre-wrap" }}>{p.objetivo}</span></div>}
        {p.conteudo_texto && <div className="a2-card"><Rotulo>Conteúdo</Rotulo><span style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{String(p.conteudo_texto).slice(0, 3000)}</span></div>}
        <Botao onClick={() => a.enviarNova(`Me ajude a fechar a proposta "${p.titulo ?? ""}"${p.cliente ? ` para ${p.cliente}` : ""}: qual o próximo passo?`)}>Pedir ajuda à Aurora</Botao>
        {p.lead_id && <Botao t="s" onClick={() => a.ir("lead", { id: p.lead_id })}>Ver o lead</Botao>}
        {p.link_pdf && <a className="a2-btn s" href={p.link_pdf} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>Abrir o PDF</a>}
      </div>
    </>
  );
}

/** Reuniões: próximas e passadas, leitura direta do banco. */
export function Reunioes() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [l, setL] = useState<any[] | null>(null); const [f, setF] = useState("prox");
  const { erro, marcar, tentar, tent } = useFalha(setL);
  useEffect(() => {
    if (!supabase || !tid) { setL([]); return; }
    void supabase.from("reunioes").select("id,leadName,companyName,closerName,scheduledAt,status,tipo").eq("tenant_id", tid).order("scheduledAt", { ascending: false }).limit(100).then(({ data, error }) => setL(marcar(error) ? [] : data ?? []));
  }, [tid, tent]);
  const agora = Date.now();
  const vis = (l ?? []).filter((r) => (f === "prox" ? +new Date(r.scheduledAt) >= agora : +new Date(r.scheduledAt) < agora)).sort((x, y) => (f === "prox" ? +new Date(x.scheduledAt) - +new Date(y.scheduledAt) : +new Date(y.scheduledAt) - +new Date(x.scheduledAt)));
  return (
    <>
      <Topo titulo="Reuniões" voltar={a.voltar} />
      <div className="a2-body">
        <Filtros itens={[{ id: "prox", nome: "Próximas" }, { id: "pass", nome: "Passadas" }]} valor={f} mudar={setF} />
        {l === null ? <Esqueleto n={3} /> : erro ? <Erro texto="Não consegui carregar esta lista agora." de_novo={tentar} /> : vis.length === 0 ? <Vazio titulo={f === "prox" ? "Nenhuma reunião marcada" : "Nenhuma reunião passada"} texto="As reuniões do SPY aparecem aqui." /> : <div>{vis.map((r) => <Linha key={r.id} icone={Video} t1={r.leadName ?? r.companyName ?? "Reunião"} t2={[`${diaSemanaMes(r.scheduledAt)}, ${hora(r.scheduledAt)}`, r.closerName, r.status].filter(Boolean).join(" · ")} onClick={() => a.ir("reuniao", { id: r.id })} />)}</div>}
      </div>
    </>
  );
}

export function ReuniaoDetalhe() {
  const a = useA2(); const id = (a.param as any)?.id; const tid = a.perfil.tenantId;
  const [r, setR] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase || !tid || !id) { setR(null); return; }
    void supabase.from("reunioes").select("id,leadId,leadName,companyName,closerName,scheduledAt,durationMinutes,meetLink,status,tipo,pauta,relatorio,relatorio_ia,notas_closer").eq("tenant_id", tid).eq("id", id).maybeSingle().then(({ data }) => setR(data ?? null));
  }, [tid, id]);
  if (r === undefined) return <><Topo titulo="Reunião" voltar={a.voltar} /><div className="a2-body"><Esqueleto n={3} /></div></>;
  if (!r) return <><Topo titulo="Reunião" voltar={a.voltar} /><Vazio titulo="Reunião não encontrada" texto="Ela pode ter sido removida ou ser de outra empresa." /></>;
  const linhas: [string, string][] = [["Quando", `${diaSemanaMes(r.scheduledAt)}, ${hora(r.scheduledAt)}`], ["Duração", r.durationMinutes ? `${r.durationMinutes} min` : "—"], ["Responsável", r.closerName ?? "—"], ["Situação", r.status ?? "—"], ["Tipo", r.tipo ?? "—"]];
  return (
    <>
      <Topo titulo="Reunião" voltar={a.voltar} />
      <div className="a2-body">
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{r.leadName ?? r.companyName ?? "Reunião"}</h2>
        {r.companyName && r.leadName && <span className="a2-note">{r.companyName}</span>}
        {par(linhas)}
        {r.pauta && <div className="a2-card"><Rotulo>Pauta</Rotulo><span style={{ whiteSpace: "pre-wrap" }}>{r.pauta}</span></div>}
        {(r.relatorio_ia || r.relatorio) && <div className="a2-card"><Rotulo>Relatório</Rotulo><span style={{ whiteSpace: "pre-wrap", fontSize: 14 }}>{String(r.relatorio_ia || r.relatorio).slice(0, 3000)}</span></div>}
        {r.notas_closer && <div className="a2-card"><Rotulo>Notas</Rotulo><span style={{ whiteSpace: "pre-wrap" }}>{r.notas_closer}</span></div>}
        <Botao t="s" onClick={() => a.enviarNova(`Prepare a minha reunião com ${r.leadName ?? r.companyName ?? "este lead"}: pontos de atenção e perguntas para fazer.`)}>Preparar com a Aurora</Botao>
        {r.leadId && <Botao t="t" onClick={() => a.ir("lead", { id: r.leadId })}>Ver o lead</Botao>}
        {r.meetLink && <a className="a2-btn p" href={r.meetLink} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>Entrar na reunião</a>}
      </div>
    </>
  );
}
