import { useEffect, useMemo, useState } from "react";
import { Megaphone, Rocket } from "lucide-react";
import { supabase } from "../lib/supabase";
import { diaSemanaMes } from "../lib/tempo";
import { useA2 } from "./ctx";
import { Botao, Esqueleto, Filtros, Linha, Rotulo, Topo, Vazio, falha, Erro, useFalha } from "./ui";

const par = (linhas: [string, string][]) => <div className="a2-card">{linhas.map(([k, v]) => <div key={k} className="a2-pair" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", fontSize: 14 }}><span className="a2-note" style={{ fontSize: 14 }}>{k}</span><b style={{ fontWeight: 600, textAlign: "right" }}>{v}</b></div>)}</div>;
const dia = (d?: string | null) => (d ? diaSemanaMes(d) : "—");
const n = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR"));

/** Conteúdos de marketing (ideias ficam de fora, como na biblioteca). Leitura direta. */
export function Conteudos() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [l, setL] = useState<any[] | null>(null); const [f, setF] = useState("todos");
  const { erro, marcar, tentar, tent } = useFalha(setL);
  useEffect(() => {
    if (!supabase || !tid) { setL([]); return; }
    void supabase.from("marketing_content").select("id,title,platform,status,publish_date").eq("tenant_id", tid).is("deleted_at", null).order("created_at", { ascending: false }).limit(100).then(({ data, error }) => setL(marcar(error) ? [] : data ?? []));
  }, [tid, tent]);
  const status = useMemo(() => [...new Set((l ?? []).map((x) => x.status).filter(Boolean))] as string[], [l]);
  const vis = (l ?? []).filter((x) => f === "todos" || x.status === f);
  return (
    <>
      <Topo titulo="Conteúdos" voltar={a.voltar} />
      <div className="a2-body">
        {status.length > 1 && <Filtros itens={[{ id: "todos", nome: "Todos" }, ...status.map((s) => ({ id: s, nome: s }))]} valor={f} mudar={setF} />}
        {l === null ? <Esqueleto n={3} /> : erro ? <Erro texto="Não consegui carregar esta lista agora." de_novo={tentar} /> : vis.length === 0 ? <Vazio titulo="Nenhum conteúdo" texto="Os conteúdos de marketing do SPY aparecem aqui." /> : <div>{vis.map((x) => <Linha key={x.id} icone={Megaphone} t1={x.title ?? "Conteúdo"} t2={[x.platform, x.status, x.publish_date ? dia(x.publish_date) : ""].filter(Boolean).join(" · ")} onClick={() => a.ir("conteudo", { id: x.id })} />)}</div>}
      </div>
    </>
  );
}

export function ConteudoDetalhe() {
  const a = useA2(); const id = (a.param as any)?.id; const tid = a.perfil.tenantId;
  const [x, setX] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase || !tid || !id) { setX(null); return; }
    void supabase.from("marketing_content").select("id,title,description,platform,status,publish_date,likes,comments,shares,views,priority").eq("tenant_id", tid).eq("id", id).is("deleted_at", null).maybeSingle().then(({ data }) => setX(data ?? null));
  }, [tid, id]);
  if (x === undefined) return <><Topo titulo="Conteúdo" voltar={a.voltar} /><div className="a2-body"><Esqueleto n={3} /></div></>;
  if (!x) return <><Topo titulo="Conteúdo" voltar={a.voltar} /><Vazio titulo="Conteúdo não encontrado" texto="Ele pode ter sido removido ou ser de outra empresa." /></>;
  return (
    <>
      <Topo titulo="Conteúdo" voltar={a.voltar} />
      <div className="a2-body">
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{x.title ?? "Conteúdo"}</h2>
        {par([["Plataforma", x.platform ?? "—"], ["Situação", x.status ?? "—"], ["Prioridade", x.priority ?? "—"], ["Publicação", dia(x.publish_date)], ["Visualizações", n(x.views)], ["Curtidas", n(x.likes)], ["Comentários", n(x.comments)], ["Compartilhamentos", n(x.shares)]])}
        {x.description && <div className="a2-card"><Rotulo>Descrição</Rotulo><span style={{ whiteSpace: "pre-wrap" }}>{x.description}</span></div>}
        <Botao onClick={() => a.enviarNova(`Me ajude a melhorar este conteúdo de ${x.platform ?? "marketing"}: "${x.title ?? ""}". Sugira ajustes e um título melhor.`)}>Pedir ajuda à Aurora</Botao>
      </div>
    </>
  );
}

/** Implementações (clientes em entrega). Não mostra link de compartilhamento nem dados internos do cliente. */
export function Implementacoes() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [l, setL] = useState<any[] | null>(null); const [nomes, setNomes] = useState<Record<string, string>>({}); const [f, setF] = useState("todas");
  const { erro, marcar, tentar, tent } = useFalha(setL);
  useEffect(() => {
    const db = supabase; if (!db || !tid) { setL([]); return; }
    void db.from("implementations").select("id,cliente_id,status,responsavel,go_live_date,created_at").eq("tenant_id", tid).order("created_at", { ascending: false }).limit(100).then(async ({ data, error }) => {
      const r = marcar(error) ? [] : data ?? []; setL(r);
      const ids = [...new Set(r.map((x: any) => x.cliente_id).filter(Boolean))] as string[];
      if (ids.length) { const { data: cs } = await db.from("clientes").select("id,name").eq("tenant_id", tid).in("id", ids); setNomes(Object.fromEntries((cs ?? []).map((c: any) => [c.id, c.name]))); }
    });
  }, [tid, tent]);
  const status = useMemo(() => [...new Set((l ?? []).map((x) => x.status).filter(Boolean))] as string[], [l]);
  const vis = (l ?? []).filter((x) => f === "todas" || x.status === f);
  return (
    <>
      <Topo titulo="Implementações" voltar={a.voltar} />
      <div className="a2-body">
        {status.length > 1 && <Filtros itens={[{ id: "todas", nome: "Todas" }, ...status.map((s) => ({ id: s, nome: s }))]} valor={f} mudar={setF} />}
        {l === null ? <Esqueleto n={3} /> : erro ? <Erro texto="Não consegui carregar esta lista agora." de_novo={tentar} /> : vis.length === 0 ? <Vazio titulo="Nenhuma implementação" texto="Os clientes em implementação no SPY aparecem aqui." /> : <div>{vis.map((x) => <Linha key={x.id} icone={Rocket} t1={nomes[x.cliente_id] ?? "Cliente"} t2={[x.status, x.responsavel, x.go_live_date ? `go-live ${dia(x.go_live_date)}` : ""].filter(Boolean).join(" · ")} onClick={() => a.ir("implementacao", { id: x.id, nome: nomes[x.cliente_id] })} />)}</div>}
      </div>
    </>
  );
}

export function ImplementacaoDetalhe() {
  const a = useA2(); const p = a.param as any; const tid = a.perfil.tenantId;
  const [x, setX] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase || !tid || !p?.id) { setX(null); return; }
    void supabase.from("implementations").select("id,status,responsavel,go_live_date,started_at,completed_at,created_at,lead_id,contract_id").eq("tenant_id", tid).eq("id", p.id).maybeSingle().then(({ data }) => setX(data ?? null));
  }, [tid, p?.id]);
  if (x === undefined) return <><Topo titulo="Implementação" voltar={a.voltar} /><div className="a2-body"><Esqueleto n={3} /></div></>;
  if (!x) return <><Topo titulo="Implementação" voltar={a.voltar} /><Vazio titulo="Implementação não encontrada" texto="Ela pode ter sido removida ou ser de outra empresa." /></>;
  return (
    <>
      <Topo titulo="Implementação" voltar={a.voltar} />
      <div className="a2-body">
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{p?.nome ?? "Cliente"}</h2>
        {par([["Situação", x.status ?? "—"], ["Responsável", x.responsavel ?? "—"], ["Início", dia(x.started_at)], ["Go-live previsto", dia(x.go_live_date)], ["Concluída em", dia(x.completed_at)], ["Criada em", dia(x.created_at)]])}
        <Botao onClick={() => a.enviarNova(`Como está a implementação de ${p?.nome ?? "este cliente"}? Aponte riscos de prazo e o que falta.`)}>Pedir análise à Aurora</Botao>
        {x.lead_id && <Botao t="s" onClick={() => a.ir("lead", { id: x.lead_id })}>Ver o lead</Botao>}
        {x.contract_id && <Botao t="s" onClick={() => a.ir("contrato", { id: x.contract_id })}>Ver o contrato</Botao>}
      </div>
    </>
  );
}
