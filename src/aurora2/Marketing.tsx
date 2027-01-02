import { useEffect, useMemo, useState } from "react";
import { Mail, Megaphone, TrendingUp } from "lucide-react";
import { supabase } from "../lib/supabase";
import { diaSemanaMes } from "../lib/tempo";
import { useA2 } from "./ctx";
import { Botao, Esqueleto, Filtros, Linha, Topo, Vazio, compacto, falha, Erro, useFalha } from "./ui";

const par = (linhas: [string, string][]) => <div className="a2-card">{linhas.map(([k, v]) => <div key={k} className="a2-pair" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", fontSize: 14 }}><span className="a2-note" style={{ fontSize: 14 }}>{k}</span><b style={{ fontWeight: 600, textAlign: "right" }}>{v}</b></div>)}</div>;
const dia = (d?: string | null) => (d ? diaSemanaMes(d) : "—");
const n = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR"));
const pct = (a: number | null | undefined, b: number | null | undefined) => (a != null && b ? `${Math.round((a / b) * 100)}%` : "—");

/** Campanhas de anúncios e de e-mail (as apagadas ficam de fora). Leitura direta do banco do SPY. */
export function Campanhas() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [ads, setAds] = useState<any[] | null>(null); const [em, setEm] = useState<any[] | null>(null); const { erro, marcar, tentar, tent } = useFalha((v) => { setAds(v); setEm(v); }); const [f, setF] = useState("ads");
  useEffect(() => {
    if (!supabase || !tid) { setAds([]); setEm([]); return; }
    void supabase.from("marketing_campaigns").select("id,name,platform,status,budget,amount_spent,leads_generated,cpl,roi_percent,start_date,end_date").eq("tenant_id", tid).is("deleted_at", null).order("created_at", { ascending: false }).limit(60).then(({ data, error }) => setAds(marcar(error) ? [] : data ?? []));
    void supabase.from("email_campaigns").select("id,name,subject,status,total,sent,failed,opened,clicked,started_at,agendada_para,created_at").eq("tenant_id", tid).neq("status", "deleted").order("created_at", { ascending: false }).limit(60).then(({ data, error }) => setEm(marcar(error) ? [] : data ?? []));
  }, [tid, tent]);
  return (
    <>
      <Topo titulo="Campanhas" voltar={a.voltar} />
      <div className="a2-body">
        <Filtros itens={[{ id: "ads", nome: "Anúncios" }, { id: "email", nome: "E-mail" }]} valor={f} mudar={setF} />
        {f === "ads" ? (ads === null ? <Esqueleto n={3} /> : erro ? <Erro texto="Não consegui carregar as campanhas agora." de_novo={tentar} /> : ads.length === 0 ? <Vazio titulo="Nenhuma campanha de anúncios" texto="As campanhas cadastradas no SPY aparecem aqui." /> : <div>{ads.map((c) => <Linha key={c.id} icone={Megaphone} t1={c.name ?? "Campanha"} t2={[c.platform, c.status, c.leads_generated != null ? `${n(c.leads_generated)} leads` : "", c.amount_spent ? `gasto ${compacto(Number(c.amount_spent))}` : ""].filter(Boolean).join(" · ")} />)}</div>)
          : (em === null ? <Esqueleto n={3} /> : erro ? <Erro texto="Não consegui carregar as campanhas agora." de_novo={tentar} /> : em.length === 0 ? <Vazio titulo="Nenhuma campanha de e-mail" texto="Os envios de e-mail do SPY aparecem aqui." /> : <div>{em.map((c) => <Linha key={c.id} icone={Mail} t1={c.name ?? c.subject ?? "Campanha"} t2={[c.status, `${n(c.sent)} enviados`, c.sent ? `${pct(c.opened, c.sent)} abertos` : "", c.started_at ? dia(c.started_at) : ""].filter(Boolean).join(" · ")} onClick={() => a.ir("campanha", { id: c.id })} />)}</div>)}
      </div>
    </>
  );
}

export function CampanhaDetalhe() {
  const a = useA2(); const id = (a.param as any)?.id; const tid = a.perfil.tenantId;
  const [x, setX] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    if (!supabase || !tid || !id) { setX(null); return; }
    void supabase.from("email_campaigns").select("id,name,subject,status,total,sent,failed,opened,clicked,started_at,finished_at,agendada_para").eq("tenant_id", tid).eq("id", id).neq("status", "deleted").maybeSingle().then(({ data }) => setX(data ?? null));
  }, [tid, id]);
  if (x === undefined) return <><Topo titulo="Campanha" voltar={a.voltar} /><div className="a2-body"><Esqueleto n={3} /></div></>;
  if (!x) return <><Topo titulo="Campanha" voltar={a.voltar} /><Vazio titulo="Campanha não encontrada" texto="Ela pode ter sido apagada ou ser de outra empresa." /></>;
  return (
    <>
      <Topo titulo="Campanha de e-mail" voltar={a.voltar} />
      <div className="a2-body">
        <h2 style={{ fontSize: 24, fontWeight: 800 }}>{x.name ?? x.subject ?? "Campanha"}</h2>
        {x.subject && x.name && <span className="a2-note">Assunto: {x.subject}</span>}
        {par([["Situação", x.status ?? "—"], ["Destinatários", n(x.total)], ["Enviados", n(x.sent)], ["Falhas", n(x.failed)], ["Aberturas", `${n(x.opened)} (${pct(x.opened, x.sent)})`], ["Cliques", `${n(x.clicked)} (${pct(x.clicked, x.sent)})`], ["Início", dia(x.started_at)], ["Fim", dia(x.finished_at)], ["Agendada para", dia(x.agendada_para)]])}
        <Botao onClick={() => a.enviarNova(`Analise o resultado da campanha de e-mail "${x.name ?? x.subject ?? ""}" e sugira como melhorar a taxa de abertura e de cliques.`)}>Pedir análise à Aurora</Botao>
      </div>
    </>
  );
}

/** Previsão: só propostas em aberto. Usa a probabilidade quando a proposta tem uma; sem ela, mostra o valor cheio e diz que não há peso. */
export function Previsao() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [l, setL] = useState<any[] | null>(null);
  const { erro, marcar, tentar, tent } = useFalha(setL);
  useEffect(() => {
    if (!supabase || !tid) { setL([]); return; }
    void supabase.from("proposals").select("id,titulo,cliente,valor,status,probabilidade,previsao_fechamento,validade").eq("tenant_id", tid).is("arquivado_em", null).eq("status", "Enviada").order("previsao_fechamento", { ascending: true, nullsFirst: false }).limit(200).then(({ data, error }) => setL(marcar(error) ? [] : data ?? []));
  }, [tid, tent]);
  const r = useMemo(() => {
    let total = 0, ponderado = 0, semProb = 0;
    for (const p of l ?? []) { const v = Number(p.valor) || 0; total += v; if (p.probabilidade != null) ponderado += v * (p.probabilidade / 100); else semProb++; }
    return { total, ponderado, semProb };
  }, [l]);
  return (
    <>
      <Topo titulo="Previsão" voltar={a.voltar} />
      <div className="a2-body">
        <span className="a2-note">Só propostas enviadas e ainda sem resposta. A previsão usa a probabilidade cadastrada em cada proposta; onde não há, o valor entra sem ajuste.</span>
        {l === null ? <Esqueleto n={3} /> : erro ? <Erro texto="Não consegui carregar esta lista agora." de_novo={tentar} /> : l.length === 0 ? <Vazio titulo="Nada para prever agora" texto="Não há propostas enviadas aguardando resposta." /> : (
          <>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <div className="a2-card" style={{ flex: 1, minWidth: 140 }}><span className="a2-note" style={{ fontSize: 13 }}>Em aberto</span><b style={{ fontSize: 20 }}>{compacto(r.total)}</b></div>
              <div className="a2-card" style={{ flex: 1, minWidth: 140 }}><span className="a2-note" style={{ fontSize: 13 }}>Ponderado</span><b style={{ fontSize: 20 }}>{compacto(r.ponderado)}</b></div>
            </div>
            {r.semProb > 0 && <span className="a2-note">{r.semProb} proposta(s) sem probabilidade, fora do valor ponderado.</span>}
            <div>{l.map((p) => <Linha key={p.id} icone={TrendingUp} t1={p.titulo ?? "Proposta"} t2={[p.cliente, p.valor ? compacto(Number(p.valor)) : "", p.probabilidade != null ? `${p.probabilidade}%` : "sem probabilidade", p.previsao_fechamento ? `fecha ${dia(p.previsao_fechamento)}` : ""].filter(Boolean).join(" · ")} onClick={() => a.ir("proposta", { id: p.id })} />)}</div>
          </>
        )}
      </div>
    </>
  );
}
