import { supabase, spyFetch } from "../lib/supabase";
import { carregarAprovacoes, carregarCanais, carregarConectores, carregarFeed, carregarMetas, carregarResumoEmpresa, carregarBiblioteca, carregarProgramadas, type ItemFeed, type ResumoEmpresa } from "../lib/dados";

/** Tudo que as telas mostram vem do SPY (RLS decide o que cada pessoa vê). Falha de uma fonte nunca derruba as outras. */
export interface Dados2 {
  empresa: { id: string; nome: string; plano: string | null } | null;
  resumo: ResumoEmpresa | null;
  feed: ItemFeed[]; aprovacoes: any[]; metas: any[]; canais: any[];
  conectores: { automacoes: any[]; google: any[] };
  agentes: any[]; memoria: any[]; auditoria: any[]; biblioteca: { propostas: any[]; conteudos: any[] }; programadas: any[];
  usoSemana: { dia: string; tokens: number }[]; usoTotalMes: number;
  carregado: boolean;
}
export const VAZIO: Dados2 = { empresa: null, resumo: null, feed: [], aprovacoes: [], metas: [], canais: [], conectores: { automacoes: [], google: [] }, agentes: [], memoria: [], auditoria: [], biblioteca: { propostas: [], conteudos: [] }, programadas: [], usoSemana: [], usoTotalMes: 0, carregado: false };

const seguro = async <T,>(p: PromiseLike<T> | Promise<T>, f: T): Promise<T> => { try { return await p; } catch { return f; } };

export async function carregarTudo(tenantId: string): Promise<Dados2> {
  const db = supabase;
  const desde7 = new Date(Date.now() - 7 * 86400000).toISOString();
  const iniMes = new Date(); iniMes.setDate(1); iniMes.setHours(0, 0, 0, 0);
  const [emp, resumo, feed, aprovacoes, metas, canais, conectores, agentes, memoria, auditoria, biblioteca, programadas, uso7, usoMes] = await Promise.all([
    seguro(Promise.resolve(db?.from("tenants").select("id,name,plan").eq("id", tenantId).maybeSingle()).then((r: any) => (r?.data ? { id: r.data.id, nome: r.data.name, plano: r.data.plan ?? null } : null)), null),
    seguro(carregarResumoEmpresa(), null), seguro(carregarFeed(tenantId), []), seguro(carregarAprovacoes(tenantId), []),
    seguro(carregarMetas(tenantId), []), seguro(carregarCanais(tenantId), []), seguro(carregarConectores(tenantId), { automacoes: [], google: [] }),
    seguro(Promise.resolve(db?.from("aurora_agents").select("id,name,role,description,active,last_execution_at").eq("tenant_id", tenantId).order("name")).then((r: any) => r?.data ?? []), []),
    seguro(Promise.resolve(db?.from("aurora_learnings").select("id,category,content,confidence,active,created_at,is_platform_wide").eq("tenant_id", tenantId).eq("active", true).order("created_at", { ascending: false }).limit(60)).then((r: any) => r?.data ?? []), []),
    seguro(Promise.resolve(db?.from("aurora_audit_log").select("id,actor,action,details,created_at").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(40)).then((r: any) => r?.data ?? []), []),
    seguro(carregarBiblioteca(tenantId), { propostas: [], conteudos: [] }), seguro(carregarProgramadas(tenantId), []),
    seguro(Promise.resolve(db?.from("ai_usage_log").select("created_at,total_tokens").eq("tenant_id", tenantId).gte("created_at", desde7).limit(5000)).then((r: any) => r?.data ?? []), []),
    seguro(Promise.resolve(db?.from("ai_usage_log").select("total_tokens").eq("tenant_id", tenantId).gte("created_at", iniMes.toISOString()).limit(20000)).then((r: any) => r?.data ?? []), []),
  ]);
  const porDia = new Map<string, number>();
  for (let i = 6; i >= 0; i--) porDia.set(new Date(Date.now() - i * 86400000).toLocaleDateString("en-CA"), 0);
  for (const u of uso7 as any[]) { const d = new Date(u.created_at).toLocaleDateString("en-CA"); if (porDia.has(d)) porDia.set(d, (porDia.get(d) ?? 0) + (u.total_tokens ?? 0)); }
  return {
    empresa: emp, resumo, feed, aprovacoes, metas, canais, conectores, agentes, memoria, auditoria, biblioteca, programadas,
    usoSemana: [...porDia].map(([dia, tokens]) => ({ dia, tokens })), usoTotalMes: (usoMes as any[]).reduce((s, u) => s + (u.total_tokens ?? 0), 0), carregado: true,
  };
}

/** Aprovar e enviar: chama a execução do próprio SPY (o mesmo botão do app do SPY). Só roda por toque explícito. */
export async function executarDisparo(id: string): Promise<string | null> {
  try { const r = await spyFetch(`/api/message-triggers/${id}/executar`, { method: "POST" }); return r.ok ? null : "O SPY não conseguiu enviar agora. Tente de novo."; } catch { return "Sem conexão com o SPY."; }
}
/** Pergunta à Aurora (mesmo núcleo do WhatsApp). O núcleo pode devolver `blocks` estruturados; se não devolver, vai só o texto. */
export async function perguntarAurora(message: string): Promise<{ texto: string; blocos?: any[]; audio?: string }> {
  const r = await spyFetch("/api/ai/aurora-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) });
  if (r.status === 401) throw new Error("401");
  let d: any; try { d = await r.json(); } catch { throw new Error("A Aurora está indisponível agora."); }
  if (!r.ok || d.error) throw new Error(d.error ?? "A Aurora está indisponível agora.");
  return { texto: d.output ?? "", blocos: Array.isArray(d.blocks) ? d.blocks : undefined, audio: d.audioBase64 };
}

/** Esquecer um item da memória: só apaga o item (desativa), depois de confirmação na tela. */
export async function esquecerMemoria(id: string): Promise<string | null> {
  if (!supabase) return "Sem conexão com o SPY.";
  const { error } = await supabase.from("aurora_learnings").update({ active: false }).eq("id", id);
  return error ? "Você não tem permissão para apagar este item." : null;
}
