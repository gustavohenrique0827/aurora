import { useEffect, useMemo, useState } from "react";
import { Wallet } from "lucide-react";
import { supabase } from "../lib/supabase";
import { diaSemanaMes } from "../lib/tempo";
import { useA2 } from "./ctx";
import { Esqueleto, Filtros, Linha, Topo, Vazio, compacto, falha, Erro, useFalha } from "./ui";

/** Mesma regra do SPY: administrador vê; os demais precisam do módulo "financeiro" no cargo (cargo sem lista de módulos = sem restrição). */
async function podeVerFinanceiro(uid: string, tenantId: string, admin: boolean): Promise<boolean> {
  if (admin) return true;
  if (!supabase) return false;
  const [u, c, cs] = await Promise.all([
    supabase.from("users").select("role").eq("id", uid).maybeSingle(),
    supabase.from("colaboradores").select("cargos").eq("user_id", uid).limit(1).maybeSingle(),
    supabase.from("cargos").select("nome,modulos").eq("tenant_id", tenantId),
  ]);
  const roles: string[] = Array.isArray(c.data?.cargos) ? (c.data!.cargos as string[]).filter(Boolean) : [];
  const nomes = roles.length ? roles : u.data?.role ? [u.data.role as string] : [];
  const achados = (cs.data ?? []).filter((x: any) => nomes.includes(x.nome));
  if (achados.length === 0) return true;
  const listas = achados.map((x: any) => (Array.isArray(x.modulos) && x.modulos.length > 0 ? (x.modulos as string[]) : null));
  if (listas.some((l) => l === null)) return true;
  return listas.flat().includes("financeiro");
}

const ehReceita = (t: string) => t === "Receber" || t === "Receita";
const feito = (s: string) => s === "Pago" || s === "Recebido";

/** Financeiro do mês: resumo e lançamentos. Só aparece para quem tem o módulo no cargo; leitura direta do banco do SPY. */
export function Financeiro() {
  const a = useA2(); const tid = a.perfil.tenantId;
  const [ok, setOk] = useState<boolean | null>(null); const [l, setL] = useState<any[] | null>(null); const [f, setF] = useState("receber");
  const { erro, marcar, tentar, tent } = useFalha(setL);
  useEffect(() => {
    if (!tid) { setOk(false); return; }
    void podeVerFinanceiro(a.perfil.id, tid, !!a.perfil.isAdmin).then(setOk).catch(() => setOk(false));
  }, [tid, a.perfil.id, a.perfil.isAdmin]);
  useEffect(() => {
    if (!ok || !supabase || !tid) return;
    const ini = new Date(); ini.setDate(1); const fim = new Date(ini.getFullYear(), ini.getMonth() + 1, 0);
    const d = (x: Date) => x.toLocaleDateString("en-CA");
    void Promise.all([
      supabase.from("finance_entries").select("id,description,type,status,value,date_normalized,counterparty,nao_operacional").eq("tenant_id", tid).gte("date_normalized", d(ini)).lte("date_normalized", d(fim)).order("date_normalized", { ascending: true }).limit(900),
      supabase.from("finance_entries").select("id,description,type,status,value,date_normalized,counterparty,nao_operacional").eq("tenant_id", tid).eq("status", "Atrasado").lt("date_normalized", d(ini)).limit(100),
    ]).then(([m, at]) => setL(marcar(m.error) ? [] : [...(m.data ?? []), ...(at.data ?? [])].filter((x: any) => !x.nao_operacional)));
  }, [ok, tid, tent]);
  const r = useMemo(() => {
    const s = { recebido: 0, areceber: 0, pago: 0, apagar: 0, atrasados: 0 };
    for (const x of l ?? []) { const v = Number(x.value) || 0; if (ehReceita(x.type)) { if (feito(x.status)) s.recebido += v; else s.areceber += v; } else if (x.type === "Pagar") { if (feito(x.status)) s.pago += v; else s.apagar += v; } if (x.status === "Atrasado") s.atrasados++; }
    return s;
  }, [l]);
  const vis = (l ?? []).filter((x) => (f === "receber" ? ehReceita(x.type) : f === "pagar" ? x.type === "Pagar" : x.status === "Atrasado")).sort((x, y) => String(x.date_normalized).localeCompare(String(y.date_normalized)));
  if (ok === null) return <><Topo titulo="Financeiro" voltar={a.voltar} /><div className="a2-body"><Esqueleto n={3} /></div></>;
  if (!ok) return <><Topo titulo="Financeiro" voltar={a.voltar} /><Vazio titulo="Sem acesso ao financeiro" texto="O seu cargo não inclui o módulo Financeiro no SPY. Peça a um administrador para liberar." /></>;
  const kpi = (t: string, v: number) => <div className="a2-card" style={{ flex: 1, minWidth: 140 }}><span className="a2-note" style={{ fontSize: 13 }}>{t}</span><b style={{ fontSize: 20 }}>{compacto(v)}</b></div>;
  return (
    <>
      <Topo titulo="Financeiro" voltar={a.voltar} />
      <div className="a2-body">
        <span className="a2-note">Lançamentos operacionais do mês atual, mais os atrasados de meses anteriores.</span>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{kpi("Recebido", r.recebido)}{kpi("A receber", r.areceber)}</div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{kpi("Pago", r.pago)}{kpi("A pagar", r.apagar)}</div>
        <Filtros itens={[{ id: "receber", nome: "Receitas" }, { id: "pagar", nome: "Despesas" }, { id: "atraso", nome: `Atrasados (${r.atrasados})` }]} valor={f} mudar={setF} />
        {l === null ? <Esqueleto n={3} /> : erro ? <Erro texto="Não consegui carregar esta lista agora." de_novo={tentar} /> : vis.length === 0 ? <Vazio titulo="Nenhum lançamento" texto="Não há lançamentos neste filtro." /> : <div>{vis.slice(0, 80).map((x) => <Linha key={x.id} icone={Wallet} t1={x.description ?? x.counterparty ?? "Lançamento"} t2={[compacto(Number(x.value) || 0), x.status, x.date_normalized ? diaSemanaMes(x.date_normalized) : ""].filter(Boolean).join(" · ")} />)}</div>}
      </div>
    </>
  );
}
