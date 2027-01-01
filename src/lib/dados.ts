import { supabase, spyFetch } from "./supabase";

/** Quem está usando o app: vem do cadastro do SPY (public.users + colaboradores). */
export interface Perfil { id: string; nome: string; tenantId: string | null; colaboradorId: string | null; isAdmin?: boolean }

export const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

/** Erro do banco em português simples (a RLS do SPY é quem decide o que cada pessoa pode ler e gravar). */
function motivo(e: { message?: string; code?: string } | null): string | null {
  if (!e) return null;
  if (e.code === "42501" || /row-level security|permission/i.test(e.message ?? "")) return "Você não tem permissão para isso no SPY.";
  if (/fetch|network/i.test(e.message ?? "")) return "Sem conexão com a internet.";
  return "Não consegui salvar agora. Tente de novo.";
}

export async function carregarPerfil(uid: string, nomeFallback: string): Promise<Perfil> {
  if (!supabase) return { id: uid, nome: nomeFallback, tenantId: null, colaboradorId: null };
  const [u, c] = await Promise.all([
    supabase.from("users").select("name,tenant_id,is_tenant_admin").eq("id", uid).maybeSingle(),
    supabase.from("colaboradores").select("id").eq("user_id", uid).limit(1).maybeSingle(),
  ]);
  return { id: uid, nome: u.data?.name || nomeFallback, tenantId: u.data?.tenant_id ?? null, colaboradorId: c.data?.id ?? null, isAdmin: u.data?.is_tenant_admin === true };
}

// ── checklist (tarefas do SPY) ──
const COLS_TAREFA = "id,title,description,status,priority,due_date,completed_at,assigned_to,lead_id,deleted_at";

/** Tarefas da empresa: todas as pendentes + as concluídas nos últimos 3 dias. Sempre filtradas pela empresa da pessoa. */
export async function listarTarefas(tenantId: string): Promise<any[]> {
  if (!supabase) return [];
  const desde = new Date(Date.now() - 3 * 86400000).toISOString();
  const [p, f] = await Promise.all([
    supabase.from("tasks").select(COLS_TAREFA).eq("tenant_id", tenantId).is("deleted_at", null).not("status", "in", "(Concluída,Cancelado)").order("due_date", { ascending: true, nullsFirst: false }).limit(300),
    supabase.from("tasks").select(COLS_TAREFA).eq("tenant_id", tenantId).is("deleted_at", null).eq("status", "Concluída").gte("completed_at", desde).order("completed_at", { ascending: false }).limit(100),
  ]);
  return [...(p.data ?? []), ...(f.data ?? [])];
}

export async function criarTarefa(p: Perfil, titulo: string, prazoISO: string | null): Promise<string | null> {
  if (!supabase || !p.tenantId) return "Não encontrei a sua empresa no SPY.";
  const { error } = await supabase.from("tasks").insert({
    id: novoId(), tenant_id: p.tenantId, creator_id: p.id, assigned_to: p.colaboradorId,
    title: titulo, status: "Em Aberto", priority: "Média", due_date: prazoISO, filial_id: null,
  });
  return motivo(error);
}

/** Marca/desmarca como concluída, do mesmo jeito que a tela de Tarefas do SPY. */
export async function marcarTarefa(id: string, feita: boolean): Promise<string | null> {
  if (!supabase) return "Sem conexão.";
  const { error } = await supabase.from("tasks").update({
    status: feita ? "Concluída" : "Em Aberto", completed_at: feita ? new Date().toISOString() : null,
  }).eq("id", id);
  return motivo(error);
}

// ── reuniões ──
export async function listarReunioes(tenantId: string): Promise<any[]> {
  if (!supabase) return [];
  const { data } = await supabase.from("reunioes").select("id,leadName,companyName,closerName,scheduledAt,status")
    .eq("tenant_id", tenantId).eq("status", "Agendada").gte("scheduledAt", new Date(Date.now() - 5 * 60000).toISOString()).order("scheduledAt").limit(8);
  return data ?? [];
}

// ── ideias (coluna "Ideias" do quadro de Marketing do SPY) ──
export async function listarIdeias(tenantId: string): Promise<any[]> {
  if (!supabase) return [];
  const { data } = await supabase.from("marketing_content").select("id,title,description,platform,status,priority,created_at")
    .eq("tenant_id", tenantId).eq("status", "ideia").is("deleted_at", null).order("created_at", { ascending: false }).limit(100);
  return data ?? [];
}

export async function criarIdeia(p: Perfil, titulo: string, descricao: string): Promise<string | null> {
  if (!supabase || !p.tenantId) return "Não encontrei a sua empresa no SPY.";
  const { error } = await supabase.from("marketing_content").insert({
    id: novoId(), tenant_id: p.tenantId, title: titulo, description: descricao || "Sem descrição.", platform: "Instagram", status: "ideia", priority: "Média",
  });
  return motivo(error);
}

export async function editarIdeia(id: string, titulo: string, descricao: string): Promise<string | null> {
  if (!supabase) return "Sem conexão.";
  const { error } = await supabase.from("marketing_content").update({ title: titulo, description: descricao || "Sem descrição." }).eq("id", id);
  return motivo(error);
}

/** Leva a ideia para a próxima coluna do quadro de Marketing ("Em Produção"). */
export async function moverIdeia(id: string, status: "producao"): Promise<string | null> {
  if (!supabase) return "Sem conexão.";
  const { error } = await supabase.from("marketing_content").update({ status }).eq("id", id);
  return motivo(error);
}

// ── resumo da empresa para "Hoje no SPY" (mesmas rotas que o painel do SPY usa; a regra de empresa é do servidor) ──
export interface ResumoEmpresa {
  pipeline: { valorAberto: number; ativos: number; quentes: number } | null;
  financeiro: { receitaMes: number; resultadoMes: number; vencidoReceber: { value: number; count: number }; hoje: { entradas: number; saidas: number } } | null;
}
const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : 0);

export async function carregarResumoEmpresa(): Promise<ResumoEmpresa> {
  const [d, f] = await Promise.all([
    spyFetch("/api/dashboard/summary").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    spyFetch("/api/finance/visao-geral-summary").then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  return {
    pipeline: d ? { valorAberto: num(d.valorPipelineAberto), ativos: num(d.activeLeadsCount), quentes: num(d.leadsQuentes) } : null,
    financeiro: f?.kpis ? {
      receitaMes: num(f.kpis.receitaMes), resultadoMes: num(f.kpis.resultadoMes),
      vencidoReceber: { value: num(f.kpis.vencidoReceber?.value), count: num(f.kpis.vencidoReceber?.count) },
      hoje: { entradas: num(f.alertas?.hoje?.entradas), saidas: num(f.alertas?.hoje?.saidas) },
    } : null,
  };
}
