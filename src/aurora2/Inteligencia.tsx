import { useEffect, useState } from "react";
import { Filter, Users } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useA2 } from "./ctx";
import { Erro, Esqueleto, Filtros, Linha, Rotulo, compacto } from "./ui";

interface Funil { id: string; nome: string; etapas: string[] }

/** Leads por etapa de cada funil ativo (contagem exata no SPY, uma consulta por etapa). */
export function FunilVista() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [funis, setFunis] = useState<Funil[] | null>(null); const [fid, setFid] = useState(""); const [cont, setCont] = useState<number[] | null>(null);
  const [erro, setErro] = useState(false); const [tent, setTent] = useState(0);
  useEffect(() => {
    if (!supabase || !tid) { setFunis([]); return; }
    void supabase.from("crm_funis").select("id,nome,etapas").eq("tenant_id", tid).eq("ativo", true).order("created_at").limit(10).then(({ data, error }) => {
      if (error) { setErro(true); setFunis([]); return; }
      const l = ((data ?? []) as any[]).filter((f) => Array.isArray(f.etapas) && f.etapas.length).map((f) => ({ id: f.id, nome: f.nome, etapas: f.etapas as string[] }));
      setFunis(l); if (l[0]) setFid(l[0].id);
    });
  }, [tid, tent]);
  const funil = funis?.find((f) => f.id === fid);
  useEffect(() => {
    if (!funil || !supabase || !tid) { setCont(null); return; }
    setCont(null); let vivo = true;
    void Promise.all(funil.etapas.map((_, i) => supabase!.from("leads").select("id", { count: "exact", head: true }).eq("tenant_id", tid).eq("stageId", `${funil.id}-${i}`).is("deleted_at", null).then((r) => (r.error ? null : r.count ?? 0))))
      .then((c) => { if (!vivo) return; if (c.some((x) => x === null)) { setErro(true); return; } setCont(c as number[]); });
    return () => { vivo = false; };
  }, [funil, tid, tent]);
  const max = Math.max(1, ...(cont ?? [1]));
  if (erro) return <Erro texto="Não consegui ler o funil no SPY agora." de_novo={() => { setErro(false); setFunis(null); setCont(null); setTent((n) => n + 1); }} />;
  if (funis === null) return <Esqueleto n={2} />;
  if (funis.length === 0) return <Linha icone={Filter} t1="Nenhum funil ativo" t2="Os funis vêm da configuração do CRM no SPY." />;
  return (
    <>
      <div className="a2-card">
        <div className="a2-pair" style={{ alignItems: "center" }}>
          <label htmlFor="a2-funil" className="a2-note" style={{ fontSize: 14 }}>Funil</label>
          <select id="a2-funil" className="a2-sel" value={fid} onChange={(e) => setFid(e.target.value)} disabled={funis.length < 2} aria-label="Escolher o funil">{funis.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select>
        </div>
        {cont && <div className="a2-pair" style={{ fontSize: 13 }}><span className="a2-note">Total no funil</span><b style={{ fontWeight: 600 }}>{cont.reduce((s, n) => s + n, 0).toLocaleString("pt-BR")} leads</b></div>}
        {funil?.etapas.map((e, i) => <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4, padding: "6px 0" }}>
        <div className="a2-pair" style={{ fontSize: 14 }}><span>{e}</span><b style={{ fontWeight: 600 }}>{cont ? cont[i].toLocaleString("pt-BR") : "…"}</b></div>
        <div style={{ height: 6, borderRadius: 3, background: "var(--chip)" }}><div style={{ height: 6, borderRadius: 3, background: "var(--acc)", width: `${cont ? Math.max(cont[i] ? 2 : 0, (cont[i] / max) * 100) : 0}%`, transition: "width .3s" }} /></div>
      </div>)}<span className="a2-note">Leads por etapa. Fonte: SPY CRM.</span></div>
    </>
  );
}

interface Fech { value: number | null; seller: string | null }
/** Conversão dos últimos 30 dias: leads novos, fechados e perdidos, e a taxa de ganho entre os decididos. */
export function ConversaoVista() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [d, setD] = useState<{ novos: number; fechados: number; perdidos: number; valor: number; parcial: boolean } | null>(null); const [erro, setErro] = useState(false);
  useEffect(() => {
    if (!supabase || !tid) { setErro(true); return; }
    const s = supabase; const ini = new Date(Date.now() - 30 * 86400000).toISOString();
    void Promise.all([
      s.from("leads").select("id", { count: "exact", head: true }).eq("tenant_id", tid).is("deleted_at", null).gte("created_at", ini),
      s.from("leads").select("value", { count: "exact" }).eq("tenant_id", tid).is("deleted_at", null).eq("status", "Fechado").gte("closed_at", ini).limit(1000),
      s.from("leads").select("id", { count: "exact", head: true }).eq("tenant_id", tid).is("deleted_at", null).eq("status", "Perdido").gte("closed_at", ini),
    ]).then(([n, f, p]) => {
      if (n.error || f.error || p.error) { setErro(true); return; }
      const rows = (f.data ?? []) as Fech[];
      setD({ novos: n.count ?? 0, fechados: f.count ?? rows.length, perdidos: p.count ?? 0, valor: rows.reduce((t, r) => t + Number(r.value ?? 0), 0), parcial: (f.count ?? 0) > rows.length });
    });
  }, [tid]);
  if (erro) return <div className="a2-card"><span className="a2-note">Não consegui ler os leads do SPY agora.</span></div>;
  if (!d) return <Esqueleto n={2} />;
  const dec = d.fechados + d.perdidos; const taxa = dec ? Math.round((d.fechados / dec) * 100) : null;
  return (
    <>
      <div className="a2-kpis"><div className="a2-kpi"><span>Novos</span><b>{d.novos.toLocaleString("pt-BR")}</b></div><div className="a2-kpi"><span>Fechados</span><b>{d.fechados.toLocaleString("pt-BR")}</b></div><div className="a2-kpi"><span>Perdidos</span><b>{d.perdidos.toLocaleString("pt-BR")}</b></div></div>
      <div className="a2-card"><span className="a2-note">Taxa de ganho (fechados entre os decididos)</span><div className="a2-big">{taxa === null ? "—" : `${taxa}%`}</div>
        <span className="a2-note">{taxa === null ? "Nenhum lead foi fechado ou perdido nos últimos 30 dias." : `${d.fechados} fechados e ${d.perdidos} perdidos. Valor fechado: ${d.parcial ? "pelo menos " : ""}${compacto(d.valor)}.`}</span>
        <span className="a2-note">Últimos 30 dias. Fonte: SPY CRM.</span></div>
    </>
  );
}

/** Desempenho da equipe: fechamentos dos últimos 30 dias por vendedor. */
export function EquipeVista() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [l, setL] = useState<{ nome: string; n: number; v: number }[] | null>(null); const [parcial, setParcial] = useState(false);
  useEffect(() => {
    if (!supabase || !tid) { setL([]); return; }
    const ini = new Date(Date.now() - 30 * 86400000).toISOString();
    void supabase.from("leads").select("seller,value", { count: "exact" }).eq("tenant_id", tid).is("deleted_at", null).eq("status", "Fechado").gte("closed_at", ini).limit(1000).then(({ data, count }) => {
      const m = new Map<string, { n: number; v: number }>();
      for (const r of (data ?? []) as Fech[]) { const k = (r.seller ?? "").trim() || "Sem vendedor"; const o = m.get(k) ?? { n: 0, v: 0 }; o.n += 1; o.v += Number(r.value ?? 0); m.set(k, o); }
      setL([...m.entries()].map(([nome, o]) => ({ nome, ...o })).sort((x, y) => y.n - x.n).slice(0, 10)); setParcial((count ?? 0) > (data ?? []).length);
    });
  }, [tid]);
  if (!l) return <Esqueleto n={3} />;
  if (l.length === 0) return <Linha icone={Users} t1="Nenhum fechamento nos últimos 30 dias" t2="Quando houver leads fechados, o ranking aparece aqui." />;
  return <><Rotulo>Fechamentos nos últimos 30 dias</Rotulo>{l.map((x, i) => <Linha key={x.nome} icone={Users} t1={`${i + 1}. ${x.nome}`} t2={`${x.n} fechado${x.n > 1 ? "s" : ""} · ${compacto(x.v)}`} />)}<span className="a2-note">{parcial ? "Conta só os primeiros 1.000 fechamentos do período. " : ""}Fonte: SPY CRM.</span></>;
}

/** Metas do mês com progresso. */
export function MetasVista() {
  const a = useA2(); const m = a.dados.metas;
  if (!a.dados.carregado) return <Esqueleto n={2} />;
  if (m.length === 0) return <Linha icone={Filter} t1="Nenhuma meta neste mês" t2="Cadastre metas no SPY ou peça à Aurora para registrar." />;
  return <>{m.map((x: any) => { const p = x.valor_meta ? Math.min(100, Math.round((Number(x.valor_realizado ?? 0) / Number(x.valor_meta)) * 100)) : 0; return (
    <div key={x.id} className="a2-card"><div className="a2-pair"><b style={{ fontWeight: 600 }}>{x.nome}</b><span>{p}%</span></div>
      <div style={{ height: 6, borderRadius: 3, background: "var(--chip)" }}><div style={{ height: 6, borderRadius: 3, background: "var(--acc)", width: `${p}%` }} /></div>
      <span className="a2-note">{compacto(Number(x.valor_realizado ?? 0))} de {compacto(Number(x.valor_meta ?? 0))} · Fonte: SPY CRM</span></div>); })}</>;
}
