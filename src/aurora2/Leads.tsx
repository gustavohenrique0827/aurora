import { useCallback, useEffect, useState } from "react";
import { Search, UserRound, Plus } from "lucide-react";
import { supabase, spyFetch } from "../lib/supabase";
import { novoId } from "../lib/dados";
import { diaSemanaMes, hora } from "../lib/tempo";
import { useA2 } from "./ctx";
import { Botao, Esqueleto, Folha, Linha, Rotulo, Topo, Vazio, compacto, ic, falha, Erro, useFalha } from "./ui";

interface LeadRes { id: string; name: string | null; company: string | null; status: string | null; stageId: string | null; value: number | null; seller: string | null }
const COLS = "id,name,company,phone,email,status,stageId,value,seller,created_at,closed_at";
const limpa = (s: string) => s.replace(/[%,()]/g, " ").trim();

/** Lista de leads com busca: leitura direta do banco do SPY, só da empresa da pessoa (RLS). */
export function Leads() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [q, setQ] = useState(""); const [l, setL] = useState<LeadRes[] | null>(null);
  const { erro, marcar, tentar, tent } = useFalha(setL);
  useEffect(() => {
    if (!supabase || !tid) { setL([]); return; }
    const t = setTimeout(() => {
      let c = supabase!.from("leads").select(COLS).eq("tenant_id", tid).order("created_at", { ascending: false }).limit(40);
      const b = limpa(q); if (b) c = c.or(`name.ilike.%${b}%,company.ilike.%${b}%,phone.ilike.%${b}%`);
      void c.then(({ data, error }) => setL(marcar(error) ? [] : ((data ?? []) as LeadRes[])));
    }, 250);
    return () => clearTimeout(t);
  }, [q, tid, tent]);
  return (
    <>
      <Topo titulo="Leads" voltar={a.voltar} />
      <div className="a2-body">
        <div className="a2-inp">{ic(Search, 18)}<input placeholder="Buscar por nome, empresa ou telefone" aria-label="Buscar lead" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {l === null ? <Esqueleto n={4} /> : erro ? <Erro texto="Não consegui carregar esta lista agora." de_novo={tentar} /> : l.length === 0 ? <Vazio titulo={q ? "Nenhum lead encontrado" : "Nenhum lead ainda"} texto={q ? "Tente outro nome, empresa ou telefone." : "Os leads do SPY aparecem aqui."} /> : (
          <div>{l.map((x) => <Linha key={x.id} icone={UserRound} t1={x.name || "Sem nome"} t2={[x.company, x.status, x.value ? compacto(x.value) : ""].filter(Boolean).join(" · ")} onClick={() => a.ir("lead", { id: x.id })} />)}</div>
        )}
      </div>
    </>
  );
}

/** Lead por dentro da Aurora: dados, atividades e tarefas; registra nota e cria tarefa. Mover etapa depende de endpoint do SPY. */
export function LeadDetalhe() {
  const a = useA2(); const id = (a.param as any)?.id as string | undefined; const tid = a.perfil.tenantId;
  const [lead, setLead] = useState<any | null | undefined>(undefined); const [etapa, setEtapa] = useState<string | null>(null);
  const [funil, setFunil] = useState<{ id: string; nomes: string[] } | null>(null); const [mover, setMover] = useState(false);
  const [ativs, setAtivs] = useState<any[] | null>(null); const [tars, setTars] = useState<any[] | null>(null);
  const [nota, setNota] = useState(""); const [tarefa, setTarefa] = useState(""); const [ocupado, setOcupado] = useState(false);
  const carregar = useCallback(() => {
    if (!supabase || !tid || !id) { setLead(null); return; }
    const db = supabase;
    void db.from("leads").select(COLS).eq("tenant_id", tid).eq("id", id).maybeSingle().then(async ({ data }) => {
      setLead(data ?? null);
      const sid: string = data?.stageId ?? ""; const i = sid.lastIndexOf("-");
      if (i > 0) { const { data: f } = await db.from("crm_funis").select("etapas").eq("id", sid.slice(0, i)).maybeSingle(); const lista = ((f?.etapas as any[] | undefined) ?? []).map((e) => (typeof e === "string" ? e : e?.name ?? e?.nome ?? "")); setFunil(lista.length ? { id: sid.slice(0, i), nomes: lista } : null); setEtapa(lista[Number(sid.slice(i + 1))] || null); }
    });
    void db.from("lead_activities").select("id,type,title,description,created_at,seller").eq("tenant_id", tid).eq("lead_id", id).order("created_at", { ascending: false }).limit(30).then(({ data }) => setAtivs(data ?? []));
    void db.from("tasks").select("id,title,status,due_date").eq("tenant_id", tid).eq("lead_id", id).is("deleted_at", null).order("created_at", { ascending: false }).limit(30).then(({ data }) => setTars(data ?? []));
  }, [tid, id]);
  useEffect(carregar, [carregar]);
  const moverPara = async (idx: number) => {
    if (!id || !funil || ocupado) return; const destino = `${funil.id}-${idx}`;
    if (destino === lead?.stageId) { setMover(false); return; }
    setOcupado(true);
    const r = await spyFetch(`/api/leads/${encodeURIComponent(id)}/mover`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stageId: destino }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setOcupado(false);
    if (!r) { a.aviso("Sem conexão. Confira a internet e tente de novo."); return; }
    if (!r.ok) { a.aviso(j.error ?? "Não consegui mover o lead agora."); return; }
    setMover(false); a.aviso(`Lead movido para ${j.etapa ?? funil.nomes[idx]}.`); carregar();
  };
  const registrar = async () => {
    const t = nota.trim(); if (!t || !supabase || !tid || !id || ocupado) return; setOcupado(true);
    const { error } = await supabase.from("lead_activities").insert({ id: novoId(), tenant_id: tid, lead_id: id, type: "Nota", title: t.length > 80 ? t.slice(0, 77) + "…" : t, description: t, date: `Hoje, ${hora(new Date())}`, seller: a.perfil.nome });
    setOcupado(false); if (error) { a.aviso("Não consegui registrar a nota agora. Tente de novo."); return; } setNota(""); a.aviso("Nota registrada."); carregar();
  };
  const criar = async () => {
    const t = tarefa.trim(); if (!t || !supabase || !tid || !id || ocupado) return; setOcupado(true);
    const { error } = await supabase.from("tasks").insert({ id: novoId(), tenant_id: tid, creator_id: a.perfil.id, assigned_to: a.perfil.colaboradorId, lead_id: id, title: t, status: "Em Aberto", priority: "Média", due_date: null, filial_id: null });
    setOcupado(false); if (error) { a.aviso("Não consegui criar a tarefa agora. Tente de novo."); return; } setTarefa(""); a.aviso("Tarefa criada."); carregar(); a.recarregarTarefas();
  };
  if (lead === undefined) return <><Topo titulo="Lead" voltar={a.voltar} /><div className="a2-body"><Esqueleto n={3} /></div></>;
  if (!lead) return <><Topo titulo="Lead" voltar={a.voltar} /><Vazio titulo="Lead não encontrado" texto="Ele pode ter sido removido ou ser de outra empresa." /></>;
  const linhas: [string, string][] = [["Etapa", etapa ?? "Não identificada"], ["Status", lead.status ?? "—"], ["Valor", lead.value ? compacto(lead.value) : "Sem valor"], ["Vendedor", lead.seller || "Sem vendedor"], ["Telefone", lead.phone || "—"], ["E-mail", lead.email || "—"], ["Criado em", lead.created_at ? diaSemanaMes(lead.created_at) : "—"]];
  return (
    <>
      <Topo titulo="Lead" voltar={a.voltar} />
      <div className="a2-body">
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{lead.name || "Sem nome"}</h2>
        {lead.company && <span className="a2-note">{lead.company}</span>}
        <div className="a2-card">{linhas.map(([k, v]) => <div key={k} className="a2-pair" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", fontSize: 14 }}><span className="a2-note" style={{ fontSize: 14 }}>{k}</span><b style={{ fontWeight: 600, textAlign: "right" }}>{v}</b></div>)}</div>
        {funil && <Botao onClick={() => setMover(true)}>Mover de etapa</Botao>}
        <Botao t="s" onClick={() => a.enviarNova(`Me conte o que está acontecendo com o lead ${lead.name ?? ""}${lead.company ? ` (${lead.company})` : ""} e qual deve ser o próximo passo.`)}>Pedir análise à Aurora</Botao>
        <Rotulo>Registrar nota</Rotulo>
        <div className="a2-inp"><input placeholder="O que aconteceu com este lead?" aria-label="Nota" value={nota} onChange={(e) => setNota(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void registrar()} /><button className="a2-btn p sm" disabled={!nota.trim() || ocupado} onClick={() => void registrar()}>Salvar</button></div>
        <Rotulo>Nova tarefa para este lead</Rotulo>
        <div className="a2-inp"><input placeholder="Nome da tarefa" aria-label="Nome da tarefa" value={tarefa} onChange={(e) => setTarefa(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void criar()} /><button className="a2-btn p sm" aria-label="Criar tarefa" disabled={!tarefa.trim() || ocupado} onClick={() => void criar()}>{ic(Plus, 16)}</button></div>
        <Rotulo>Tarefas</Rotulo>
        {tars === null ? <Esqueleto n={1} /> : tars.length === 0 ? <span className="a2-note">Nenhuma tarefa para este lead.</span> : <div>{tars.map((t) => <Linha key={t.id} t1={t.title} t2={[t.status, t.due_date ? diaSemanaMes(t.due_date) : ""].filter(Boolean).join(" · ")} onClick={() => a.ir("tarefa", t)} />)}</div>}
        <Rotulo>Atividades</Rotulo>
        {ativs === null ? <Esqueleto n={2} /> : ativs.length === 0 ? <span className="a2-note">Nenhuma atividade registrada.</span> : <div>{ativs.map((x) => <Linha key={x.id} t1={x.title} t2={[x.type, x.seller, x.created_at ? diaSemanaMes(x.created_at) : ""].filter(Boolean).join(" · ")} />)}</div>}
      </div>
      {mover && funil && (
        <Folha titulo="Mover de etapa" fechar={() => setMover(false)}>
          <span className="a2-note">A etapa atual é {etapa ?? "desconhecida"}. Isso altera o funil no SPY.</span>
          <div>{funil.nomes.map((n, i) => <Linha key={i} t1={n} tag={`${funil.id}-${i}` === lead.stageId ? "Atual" : undefined} on={`${funil.id}-${i}` === lead.stageId} onClick={() => void moverPara(i)} />)}</div>
        </Folha>
      )}
    </>
  );
}
