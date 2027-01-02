import { useEffect, useMemo, useState } from "react";
import { Building2, FileSignature, Search } from "lucide-react";
import { supabase } from "../lib/supabase";
import { diaSemanaMes } from "../lib/tempo";
import { useA2 } from "./ctx";
import { Botao, Esqueleto, Filtros, Linha, Rotulo, Topo, Vazio, compacto, ic, falha, Erro, useFalha } from "./ui";

const par = (linhas: [string, string][]) => <div className="a2-card">{linhas.map(([k, v]) => <div key={k} className="a2-pair" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", fontSize: 14 }}><span className="a2-note" style={{ fontSize: 14 }}>{k}</span><b style={{ fontWeight: 600, textAlign: "right" }}>{v}</b></div>)}</div>;
const limpa = (s: string) => s.replace(/[%,()]/g, " ").trim();
const dia = (d?: string | null) => (d ? diaSemanaMes(d) : "—");

/** Clientes da empresa: busca e detalhe, leitura direta do banco do SPY. */
export function Clientes() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [l, setL] = useState<any[] | null>(null); const [q, setQ] = useState("");
  const { erro, marcar, tentar, tent } = useFalha(setL);
  useEffect(() => {
    if (!supabase || !tid) { setL([]); return; }
    const t = setTimeout(() => {
      let c = supabase!.from("clientes").select("id,name,industry,city,state,status,phone").eq("tenant_id", tid).order("created_at", { ascending: false }).limit(60);
      const b = limpa(q); if (b) c = c.or(`name.ilike.%${b}%,phone.ilike.%${b}%,email.ilike.%${b}%`);
      void c.then(({ data, error }) => setL(marcar(error) ? [] : data ?? []));
    }, 250);
    return () => clearTimeout(t);
  }, [q, tid, tent]);
  return (
    <>
      <Topo titulo="Clientes" voltar={a.voltar} />
      <div className="a2-body">
        <div className="a2-inp">{ic(Search, 18)}<input placeholder="Buscar por nome, telefone ou e-mail" aria-label="Buscar cliente" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {l === null ? <Esqueleto n={4} /> : erro ? <Erro texto="Não consegui carregar esta lista agora." de_novo={tentar} /> : l.length === 0 ? <Vazio titulo="Nenhum cliente" texto={q ? "Tente outro nome, telefone ou e-mail." : "Os clientes do SPY aparecem aqui."} /> : <div>{l.map((c) => <Linha key={c.id} icone={Building2} t1={c.name ?? "Sem nome"} t2={[c.industry, [c.city, c.state].filter(Boolean).join("/"), c.status].filter(Boolean).join(" · ")} onClick={() => a.ir("cliente", { id: c.id })} />)}</div>}
      </div>
    </>
  );
}

export function ClienteDetalhe() {
  const a = useA2(); const id = (a.param as any)?.id; const tid = a.perfil.tenantId;
  const [c, setC] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase || !tid || !id) { setC(null); return; }
    void supabase.from("clientes").select("id,name,industry,city,state,phone,email,status,notes,last_contact_at,created_at").eq("tenant_id", tid).eq("id", id).maybeSingle().then(({ data }) => setC(data ?? null));
  }, [tid, id]);
  if (c === undefined) return <><Topo titulo="Cliente" voltar={a.voltar} /><div className="a2-body"><Esqueleto n={3} /></div></>;
  if (!c) return <><Topo titulo="Cliente" voltar={a.voltar} /><Vazio titulo="Cliente não encontrado" texto="Ele pode ter sido removido ou ser de outra empresa." /></>;
  return (
    <>
      <Topo titulo="Cliente" voltar={a.voltar} />
      <div className="a2-body">
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{c.name ?? "Sem nome"}</h2>
        {par([["Segmento", c.industry ?? "—"], ["Cidade", [c.city, c.state].filter(Boolean).join("/") || "—"], ["Situação", c.status ?? "—"], ["Telefone", c.phone ?? "—"], ["E-mail", c.email ?? "—"], ["Último contato", dia(c.last_contact_at)], ["Cliente desde", dia(c.created_at)]])}
        {c.notes && <div className="a2-card"><Rotulo>Observações</Rotulo><span style={{ whiteSpace: "pre-wrap" }}>{c.notes}</span></div>}
        <Botao onClick={() => a.enviarNova(`Me conte o que sei sobre o cliente ${c.name ?? ""} e sugira a melhor forma de fazer uma nova venda ou recompra.`)}>Pedir análise à Aurora</Botao>
      </div>
    </>
  );
}

/** Contratos: lista por situação e detalhe, leitura direta. */
export function Contratos() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [l, setL] = useState<any[] | null>(null); const [f, setF] = useState("todos");
  const { erro, marcar, tentar, tent } = useFalha(setL);
  useEffect(() => {
    if (!supabase || !tid) { setL([]); return; }
    void supabase.from("contracts").select("id,title,value,mrr_value,status,end_date").eq("tenant_id", tid).is("deleted_at", null).order("created_at", { ascending: false }).limit(100).then(({ data, error }) => setL(marcar(error) ? [] : data ?? []));
  }, [tid, tent]);
  const status = useMemo(() => [...new Set((l ?? []).map((x) => x.status).filter(Boolean))] as string[], [l]);
  const vis = (l ?? []).filter((x) => f === "todos" || x.status === f);
  return (
    <>
      <Topo titulo="Contratos" voltar={a.voltar} />
      <div className="a2-body">
        {status.length > 1 && <Filtros itens={[{ id: "todos", nome: "Todos" }, ...status.map((s) => ({ id: s, nome: s }))]} valor={f} mudar={setF} />}
        {l === null ? <Esqueleto n={3} /> : erro ? <Erro texto="Não consegui carregar esta lista agora." de_novo={tentar} /> : vis.length === 0 ? <Vazio titulo="Nenhum contrato" texto="Os contratos do SPY aparecem aqui." /> : <div>{vis.map((x) => <Linha key={x.id} icone={FileSignature} t1={x.title ?? "Contrato"} t2={[x.value ? compacto(Number(x.value)) : "", x.mrr_value ? `${compacto(Number(x.mrr_value))}/mês` : "", x.status].filter(Boolean).join(" · ")} onClick={() => a.ir("contrato", { id: x.id })} />)}</div>}
      </div>
    </>
  );
}

export function ContratoDetalhe() {
  const a = useA2(); const id = (a.param as any)?.id; const tid = a.perfil.tenantId;
  const [x, setX] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase || !tid || !id) { setX(null); return; }
    void supabase.from("contracts").select("id,title,value,mrr_value,status,signed_date,start_date,end_date,file_url,notes,description,lead_id,proposal_id,payment_method,cancelled_at,cancel_reason").eq("tenant_id", tid).eq("id", id).is("deleted_at", null).maybeSingle().then(({ data }) => setX(data ?? null));
  }, [tid, id]);
  if (x === undefined) return <><Topo titulo="Contrato" voltar={a.voltar} /><div className="a2-body"><Esqueleto n={3} /></div></>;
  if (!x) return <><Topo titulo="Contrato" voltar={a.voltar} /><Vazio titulo="Contrato não encontrado" texto="Ele pode ter sido removido ou ser de outra empresa." /></>;
  const linhas: [string, string][] = [["Valor", x.value ? compacto(Number(x.value)) : "Sem valor"], ["Recorrência", x.mrr_value ? `${compacto(Number(x.mrr_value))}/mês` : "Sem recorrência"], ["Situação", x.status ?? "—"], ["Assinado em", dia(x.signed_date)], ["Início", dia(x.start_date)], ["Fim", dia(x.end_date)], ["Pagamento", x.payment_method ?? "—"]];
  if (x.cancelled_at) linhas.push(["Cancelado em", dia(x.cancelled_at)]);
  return (
    <>
      <Topo titulo="Contrato" voltar={a.voltar} />
      <div className="a2-body">
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{x.title ?? "Contrato"}</h2>
        {par(linhas)}
        {x.cancel_reason && <div className="a2-card"><Rotulo>Motivo do cancelamento</Rotulo><span>{x.cancel_reason}</span></div>}
        {(x.description || x.notes) && <div className="a2-card"><Rotulo>Detalhes</Rotulo><span style={{ whiteSpace: "pre-wrap" }}>{[x.description, x.notes].filter(Boolean).join("\n\n")}</span></div>}
        {x.lead_id && <Botao t="s" onClick={() => a.ir("lead", { id: x.lead_id })}>Ver o lead</Botao>}
        {x.proposal_id && <Botao t="s" onClick={() => a.ir("proposta", { id: x.proposal_id })}>Ver a proposta</Botao>}
        {x.file_url && <a className="a2-btn p" href={x.file_url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>Abrir o arquivo</a>}
      </div>
    </>
  );
}
