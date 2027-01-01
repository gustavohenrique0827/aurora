import { useEffect, useState } from "react";
import { Briefcase, Package, Users, Target, Workflow, Filter } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useA2 } from "./ctx";
import { planoNome } from "./dados2";
import { Botao, Esqueleto, Filtros, Linha, Rotulo, Topo, ic, compacto } from "./ui";

interface Col { id: string; nome: string; cargo: string | null; departamento: string | null; status: string | null; meta_mensal: number | null }
interface Prod { id: string; name: string; price: number | null; category: string | null }
interface Funil { id: string; nome: string; etapas: string[] }
const brl = (v: number | null | undefined) => (v == null ? "—" : `R$ ${compacto(Number(v))}`);

/** Perfil empresarial: dados da empresa, equipe comercial, produtos, metas e funil, tudo lido do SPY. */
export function Empresa() {
  const a = useA2(); const tid = a.perfil.tenantId; const emp = a.dados.empresa;
  const [eq, setEq] = useState<Col[] | null>(null); const [prod, setProd] = useState<{ total: number; itens: Prod[] } | null>(null);
  const [funis, setFunis] = useState<Funil[] | null>(null); const [fid, setFid] = useState<string>(""); const [cont, setCont] = useState<number[] | null>(null);
  useEffect(() => {
    if (!supabase || !tid) { setEq([]); setProd({ total: 0, itens: [] }); setFunis([]); return; }
    void supabase.from("colaboradores").select("id,nome,cargo,departamento,status,meta_mensal").eq("tenant_id", tid).order("nome").limit(40).then(({ data }) => setEq((data ?? []) as Col[]));
    void supabase.from("products").select("id,name,price,category", { count: "exact" }).eq("tenant_id", tid).is("deleted_at", null).eq("active", true).order("name").limit(12).then(({ data, count }) => setProd({ total: count ?? (data ?? []).length, itens: (data ?? []) as Prod[] }));
    void supabase.from("crm_funis").select("id,nome,etapas").eq("tenant_id", tid).eq("ativo", true).order("created_at").limit(10).then(({ data }) => { const l = ((data ?? []) as any[]).filter((f) => Array.isArray(f.etapas) && f.etapas.length).map((f) => ({ id: f.id, nome: f.nome, etapas: f.etapas as string[] })); setFunis(l); if (l[0]) setFid(l[0].id); });
  }, [tid]);
  const funil = funis?.find((f) => f.id === fid);
  useEffect(() => {
    if (!funil || !supabase || !tid) { setCont(null); return; }
    setCont(null); let vivo = true;
    void Promise.all(funil.etapas.map((_, i) => supabase!.from("leads").select("id", { count: "exact", head: true }).eq("tenant_id", tid).eq("stageId", `${funil.id}-${i}`).is("deleted_at", null).then((r) => r.count ?? 0)))
      .then((c) => { if (vivo) setCont(c); });
    return () => { vivo = false; };
  }, [funil, tid]);
  const mods = Object.entries(emp?.modulos ?? {}).filter(([, v]) => v).map(([k]) => k.replace(/_/g, " "));
  const max = Math.max(1, ...(cont ?? [1]));
  return (
    <>
      <Topo titulo="Empresa" voltar={a.voltar} />
      <div className="a2-body">
        <div className="a2-card">
          <div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600 }}><span style={{ color: "var(--ink)" }}>{ic(Briefcase, 18)}</span>{emp?.nome ?? "Sua empresa"}</div>
          {[["Nicho", emp?.nicho || "Não informado"], ["Fuso", emp?.fuso || "Não informado"], ["Plano", planoNome(emp?.plano ?? null)], ["Módulos ligados", mods.length ? mods.join(", ") : "Nenhum"]].map(([k, v]) => <div key={k} className="a2-pair" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", fontSize: 14 }}><span className="a2-note" style={{ fontSize: 14 }}>{k}</span><b style={{ fontWeight: 600, textAlign: "right" }}>{v}</b></div>)}
          <span className="a2-note">Fonte: SPY CRM</span>
        </div>

        <Rotulo>Metas do mês</Rotulo>
        {!a.dados.carregado ? <Esqueleto n={1} /> : a.dados.metas.length === 0 ? <Linha icone={Target} t1="Nenhuma meta neste mês" t2="Cadastre metas no SPY ou peça à Aurora para registrar." />
          : a.dados.metas.slice(0, 6).map((m: any) => <Linha key={m.id} icone={Target} t1={m.nome} t2={`${brl(m.valor_realizado)} de ${brl(m.valor_meta)}${m.valor_meta ? ` · ${Math.round((Number(m.valor_realizado ?? 0) / Number(m.valor_meta)) * 100)}%` : ""}`} />)}

        <Rotulo>Equipe comercial</Rotulo>
        {eq === null ? <Esqueleto n={2} /> : eq.length === 0 ? <Linha icone={Users} t1="Nenhuma pessoa cadastrada" t2="A equipe vem do cadastro de colaboradores do SPY." />
          : eq.slice(0, 12).map((c) => <Linha key={c.id} icone={Users} t1={c.nome} t2={[c.cargo, c.departamento, c.meta_mensal ? `meta ${brl(c.meta_mensal)}` : ""].filter(Boolean).join(" · ") || "Sem cargo informado"} />)}
        {eq && eq.length > 12 && <span className="a2-note">Mostrando 12 de {eq.length}.</span>}

        <Rotulo>Produtos e serviços</Rotulo>
        {prod === null ? <Esqueleto n={2} /> : prod.itens.length === 0 ? <Linha icone={Package} t1="Nenhum produto ativo" t2="Produtos e serviços vêm do catálogo do SPY." />
          : <>{prod.itens.map((p) => <Linha key={p.id} icone={Package} t1={p.name} t2={[p.category, brl(p.price)].filter(Boolean).join(" · ")} />)}{prod.total > prod.itens.length && <span className="a2-note">Mostrando {prod.itens.length} de {prod.total} ativos.</span>}</>}

        <Rotulo>Funil de vendas</Rotulo>
        {funis === null ? <Esqueleto n={2} /> : funis.length === 0 ? <Linha icone={Filter} t1="Nenhum funil ativo" t2="Os funis vêm da configuração do CRM no SPY." />
          : <>
            {funis.length > 1 && <Filtros itens={funis.map((f) => ({ id: f.id, nome: f.nome }))} valor={fid} mudar={setFid} />}
            <div className="a2-card">{funil?.etapas.map((e, i) => <div key={i} style={{ display: "flex", flexDirection: "column", gap: 4, padding: "6px 0" }}>
              <div className="a2-pair" style={{ fontSize: 14 }}><span>{e}</span><b style={{ fontWeight: 600 }}>{cont ? cont[i].toLocaleString("pt-BR") : "…"}</b></div>
              <div style={{ height: 6, borderRadius: 3, background: "var(--chip)" }}><div style={{ height: 6, borderRadius: 3, background: "var(--acc)", width: `${cont ? Math.max(cont[i] ? 2 : 0, (cont[i] / max) * 100) : 0}%`, transition: "width .3s" }} /></div>
            </div>)}<span className="a2-note">Leads por etapa. Fonte: SPY CRM.</span></div>
          </>}
        <Botao t="s" onClick={() => a.enviarNova("Me dê uma leitura da estrutura comercial da minha empresa")}>{ic(Workflow, 18)} Pedir leitura à Aurora</Botao>
      </div>
    </>
  );
}
