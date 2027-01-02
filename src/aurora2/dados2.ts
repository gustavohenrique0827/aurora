import { supabase, spyFetch } from "../lib/supabase";
import { leitura, carregarAprovacoes, carregarCanais, carregarConectores, carregarFeed, carregarMetas, carregarResumoEmpresa, carregarBiblioteca, carregarProgramadas, type ItemFeed, type ResumoEmpresa } from "../lib/dados";

/** Tudo que as telas mostram vem do SPY (RLS decide o que cada pessoa vê). Falha de uma fonte nunca derruba as outras. */
export interface Dados2 {
  empresa: { id: string; nome: string; plano: string | null; nicho?: string | null; fuso?: string | null; modulos?: Record<string, boolean> } | null;
  resumo: ResumoEmpresa | null;
  feed: ItemFeed[]; aprovacoes: any[]; metas: any[]; canais: any[];
  conectores: { automacoes: any[]; google: any[] };
  agentes: any[]; memoria: any[]; auditoria: any[]; biblioteca: { propostas: any[]; conteudos: any[] }; programadas: any[];
  usoSemana: { dia: string; tokens: number }[]; usoTotalMes: number; auditoriaSemana: number;
  carregado: boolean;
  falhas?: number;
}
export const VAZIO: Dados2 = { empresa: null, resumo: null, feed: [], aprovacoes: [], metas: [], canais: [], conectores: { automacoes: [], google: [] }, agentes: [], memoria: [], auditoria: [], biblioteca: { propostas: [], conteudos: [] }, programadas: [], usoSemana: [], usoTotalMes: 0, auditoriaSemana: 0, carregado: false };

let falhas = 0;
const seguro = async <T,>(p: PromiseLike<T> | Promise<T>, f: T): Promise<T> => { try { return await p; } catch { falhas++; return f; } };

/** O Supabase devolve no máximo 1000 linhas por pedido: pagina para não subcontar o uso. */
async function linhasDeUso(tenantId: string, desde: string): Promise<{ created_at: string; total_tokens: number | null }[]> {
  if (!supabase) return [];
  const out: any[] = [];
  for (let p = 0; p < 30; p++) {
    const { data, error } = await supabase.from("ai_usage_log").select("created_at,total_tokens").eq("tenant_id", tenantId).gte("created_at", desde).order("created_at", { ascending: false }).range(p * 1000, p * 1000 + 999);
    if (error) throw error;
    if (!data?.length) break;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export async function carregarTudo(tenantId: string): Promise<Dados2> {
  const db = supabase;
  falhas = 0; leitura.falhas = 0;
  const desde7 = new Date(Date.now() - 7 * 86400000).toISOString();
  const iniMes = new Date(); iniMes.setDate(1); iniMes.setHours(0, 0, 0, 0);
  const iniUso = new Date(Math.min(+iniMes, Date.now() - 7 * 86400000));
  const [emp, resumo, feed, aprovacoes, metas, canais, conectores, agentes, memoria, auditoria, biblioteca, programadas, usoMes, audSem] = await Promise.all([
    seguro(Promise.resolve(db?.from("tenants").select("id,name,plan,niche,timezone,modules").eq("id", tenantId).maybeSingle()).then((r: any) => (r?.data ? { id: r.data.id, nome: r.data.name, plano: r.data.plan ?? null, nicho: r.data.niche ?? null, fuso: r.data.timezone ?? null, modulos: (r.data.modules && typeof r.data.modules === "object" ? r.data.modules : {}) as Record<string, boolean> } : null)), null),
    seguro(carregarResumoEmpresa(), null), seguro(carregarFeed(tenantId), []), seguro(carregarAprovacoes(tenantId), []),
    seguro(carregarMetas(tenantId), []), seguro(carregarCanais(tenantId), []), seguro(carregarConectores(tenantId), { automacoes: [], google: [] }),
    seguro(Promise.resolve(db?.from("aurora_agents").select("id,name,role,description,active,last_execution_at").eq("tenant_id", tenantId).order("name")).then((r: any) => { if (r?.error) throw r.error; return r?.data ?? []; }), []),
    seguro(Promise.resolve(db?.from("aurora_learnings").select("id,category,content,confidence,active,created_at,is_platform_wide").eq("tenant_id", tenantId).eq("active", true).order("created_at", { ascending: false }).limit(60)).then((r: any) => { if (r?.error) throw r.error; return r?.data ?? []; }), []),
    seguro(Promise.resolve(db?.from("aurora_audit_log").select("id,actor,action,details,created_at").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(40)).then((r: any) => { if (r?.error) throw r.error; return r?.data ?? []; }), []),
    seguro(carregarBiblioteca(tenantId), { propostas: [], conteudos: [] }), seguro(carregarProgramadas(tenantId), []),
    seguro(linhasDeUso(tenantId, iniUso.toISOString()), []),
    seguro(Promise.resolve(db?.from("aurora_audit_log").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).gte("created_at", desde7)).then((r: any) => { if (r?.error) throw r.error; return r?.count ?? 0; }), 0),
  ]);
  falhas += leitura.falhas;
  const porDia = new Map<string, number>();
  for (let i = 6; i >= 0; i--) porDia.set(new Date(Date.now() - i * 86400000).toLocaleDateString("en-CA"), 0);
  for (const u of usoMes as any[]) { const d = new Date(u.created_at).toLocaleDateString("en-CA"); if (porDia.has(d)) porDia.set(d, (porDia.get(d) ?? 0) + (u.total_tokens ?? 0)); }
  return {
    empresa: emp, resumo, feed, aprovacoes, metas, canais, conectores, agentes, memoria, auditoria, biblioteca, programadas,
    usoSemana: [...porDia].map(([dia, tokens]) => ({ dia, tokens })), usoTotalMes: (usoMes as any[]).filter((u) => new Date(u.created_at) >= iniMes).reduce((s, u) => s + (u.total_tokens ?? 0), 0), auditoriaSemana: audSem as number, carregado: true, falhas,
  };
}

/** Aprovar e enviar: chama a execução do próprio SPY (o mesmo botão do app do SPY). Só roda por toque explícito. */
export async function executarDisparo(id: string): Promise<string | null> {
  try { const r = await spyFetch(`/api/message-triggers/${id}/executar`, { method: "POST" }); return r.ok ? null : "O SPY não conseguiu enviar agora. Tente de novo."; } catch { return "Sem conexão com o SPY."; }
}
/** Pergunta à Aurora (mesmo núcleo do WhatsApp). O núcleo pode devolver `blocks` estruturados; se não devolver, vai só o texto. */
export async function perguntarAurora(message: string, contexto?: string): Promise<{ texto: string; blocos?: any[]; audio?: string }> {
  const r = await spyFetch("/api/ai/aurora-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: contexto ? `${contexto}\n\n${message}` : message }) });
  if (r.status === 401) throw new Error("401");
  let d: any; try { d = await r.json(); } catch { throw new Error("A Aurora está indisponível agora."); }
  if (!r.ok || d.error) throw new Error(d.error ?? "A Aurora está indisponível agora.");
  return { texto: d.output ?? "", blocos: Array.isArray(d.blocks) ? d.blocks : undefined, audio: d.audioBase64 };
}

/** Esquecer um item da memória: só apaga o item (desativa), depois de confirmação na tela. */
export async function esquecerMemoria(id: string): Promise<string | null> {
  if (!supabase) return "Sem conexão com o SPY.";
  const { data, error } = await supabase.from("aurora_learnings").update({ active: false }).eq("id", id).select("id");
  return error || !data?.length ? "Só o administrador da empresa pode apagar itens da memória." : null;
}

export const planoNome = (p?: string | null) => (!p ? "—" : /^ent/i.test(p) ? "Enterprise" : p.charAt(0).toUpperCase() + p.slice(1));
export const whatsConectados = (canais: any[]) => ({ ok: canais.filter((c) => String(c.status).toUpperCase() === "CONNECTED").length, total: canais.length });
const ACOES: Record<string, string> = { atividade_criada: "registrou uma atividade", lead_atualizado: "atualizou um lead", memoria_comercial_atualizada: "atualizou a memória comercial", memoria_comercial_criada: "guardou algo na memória comercial", nota_adicionada: "adicionou uma nota", tarefa_criada: "criou uma tarefa", reuniao_criada: "agendou uma reunião", sla_resposta: "respondeu dentro do prazo (SLA)", sla_ignorado: "avisou sobre um prazo de resposta perdido", lead_criado: "cadastrou um lead", lead_desqualificado_pessoal: "descartou um contato pessoal" };
export const acaoLegivel = (a: string) => ACOES[a] ?? a.replace(/_/g, " ");

/** Agentes que a empresa tem por módulo ligado no SPY (o cadastro real), para quando a tabela de agentes está vazia. */
export const AGENTES_POR_MODULO: { mod: string; nome: string; desc: string; chave: RegExp }[] = [
  { mod: "agente_secreto", nome: "Agente Secreto", desc: "Atendimento aos clientes no WhatsApp", chave: /secreto/i },
  { mod: "agente_interno", nome: "Agente Interno", desc: "Apoio à equipe nos grupos por departamento", chave: /interno/i },
  { mod: "radar", nome: "Radar de Oportunidades", desc: "Identificação de oportunidades", chave: /radar/i },
  { mod: "chatbot", nome: "Chatbot", desc: "Atendimento automático", chave: /chatbot/i },
  { mod: "cs", nome: "Customer Success", desc: "Acompanhamento de clientes", chave: /customer|\bcs\b/i },
  { mod: "closer", nome: "Closer", desc: "Fechamento de vendas", chave: /closer/i },
  { mod: "sdr", nome: "SDR", desc: "Qualificação de leads", chave: /sdr|pr[eé]-venda/i },
];
/** Fatos do cadastro da empresa no SPY, mostrados como memória de origem "SPY" (nada é gravado nem inventado). */
export function cadastroEmpresa(e: Dados2["empresa"]): { id: string; rotulo: string; texto: string }[] {
  if (!e) return [];
  const l = [{ id: "c-nome", rotulo: "Sobre a empresa", texto: e.nome }];
  if (e.nicho) l.push({ id: "c-nicho", rotulo: "Segmento", texto: e.nicho });
  if (e.fuso) l.push({ id: "c-fuso", rotulo: "Fuso horário", texto: e.fuso });
  if (e.plano) l.push({ id: "c-plano", rotulo: "Plano", texto: planoNome(e.plano) });
  return l;
}
