import { supabase, spyFetch } from "./supabase";

/** Quem está usando o app: vem do cadastro do SPY (public.users + colaboradores). */
export interface Perfil { id: string; nome: string; tenantId: string | null; colaboradorId: string | null; isAdmin?: boolean }

/** Conta leituras que o banco recusou (sem mudar o que cada função devolve). A Aurora 2.0 usa para avisar que parte dos dados não carregou. */
export const leitura = { falhas: 0 };
const conta = (...e: unknown[]) => { for (const x of e) if (x) leitura.falhas++; };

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

// ── telas "Acompanhar" (só leitura; a RLS do SPY decide o que cada pessoa enxerga) ──
export interface ItemFeed { id: string; tipo: "insight" | "aviso"; titulo: string; texto: string; quando: string; gravidade?: string; link?: string | null; lido?: boolean }

export async function carregarFeed(tenantId: string): Promise<ItemFeed[]> {
  if (!supabase) return [];
  const [i, n] = await Promise.all([
    supabase.from("aurora_insights").select("id,title,description,severity,detected_at,status,recommended_action").eq("tenant_id", tenantId).order("detected_at", { ascending: false }).limit(30),
    supabase.from("notifications").select("id,title,description,created_at,link_url,is_read").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(40),
  ]);
  conta(i.error, n.error);
  const insights: ItemFeed[] = (i.data ?? []).filter((x: any) => !/resolvid|descartad|ignorad/i.test(x.status ?? "")).map((x: any) => ({
    id: `i${x.id}`, tipo: "insight", titulo: x.title, texto: [x.description, x.recommended_action ? `Sugestão: ${x.recommended_action}` : ""].filter(Boolean).join("\n"), quando: x.detected_at, gravidade: x.severity,
  }));
  const avisos: ItemFeed[] = (n.data ?? []).map((x: any) => ({ id: `n${x.id}`, tipo: "aviso", titulo: x.title, texto: x.description ?? "", quando: x.created_at, link: x.link_url, lido: x.is_read }));
  return [...insights, ...avisos].sort((a, b) => +new Date(b.quando) - +new Date(a.quando));
}

/** Reuniões e tarefas com prazo dos próximos 30 dias (e as de hoje), para a agenda "Próximos". */
export async function carregarProximos(tenantId: string): Promise<{ reunioes: any[]; tarefas: any[] }> {
  if (!supabase) return { reunioes: [], tarefas: [] };
  const ini = new Date(); ini.setHours(0, 0, 0, 0);
  const fim = new Date(ini.getTime() + 30 * 86400000);
  const [r, t] = await Promise.all([
    supabase.from("reunioes").select("id,leadName,companyName,closerName,scheduledAt,status").eq("tenant_id", tenantId).eq("status", "Agendada").gte("scheduledAt", ini.toISOString()).lte("scheduledAt", fim.toISOString()).order("scheduledAt").limit(60),
    supabase.from("tasks").select("id,title,status,priority,due_date").eq("tenant_id", tenantId).is("deleted_at", null).not("status", "in", "(Concluída,Cancelado)").gte("due_date", ini.toISOString()).lte("due_date", fim.toISOString()).order("due_date").limit(80),
  ]);
  return { reunioes: r.data ?? [], tarefas: t.data ?? [] };
}

/** O que a Aurora fez (só ação, quem pediu e quando; o conteúdo técnico da ação não é mostrado). */
export async function carregarAtividade(tenantId: string): Promise<Array<{ id: string; ator: string; acao: string; quando: string }>> {
  if (!supabase) return [];
  const { data } = await supabase.from("aurora_audit_log").select("id,actor,action,created_at").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(60);
  return (data ?? []).map((x: any) => ({ id: x.id, ator: x.actor, acao: x.action, quando: x.created_at }));
}

/** Disparos de mensagem esperando um "pode ir" (a aprovação em si continua sendo feita no SPY). */
export async function carregarAprovacoes(tenantId: string): Promise<any[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("tenant_message_triggers").select("id,descricao,status,resumo_interpretado,mensagem_sugerida,leads_encontrados,canal,created_at")
    .eq("tenant_id", tenantId).eq("status", "aguardando_confirmacao").order("created_at", { ascending: false }).limit(20);
  conta(error);
  return (data ?? []).map((x: any) => ({ ...x, total: Array.isArray(x.leads_encontrados) ? x.leads_encontrados.length : null, leads_encontrados: undefined }));
}

export async function carregarBiblioteca(tenantId: string): Promise<{ propostas: any[]; conteudos: any[] }> {
  if (!supabase) return { propostas: [], conteudos: [] };
  const [p, c] = await Promise.all([
    supabase.from("proposals").select("id,titulo,cliente,valor,status,validade,link_pdf,created_at").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(60),
    supabase.from("marketing_content").select("id,title,platform,status,publish_date,created_at").eq("tenant_id", tenantId).is("deleted_at", null).neq("status", "ideia").order("created_at", { ascending: false }).limit(60),
  ]);
  conta(p.error, c.error);
  return { propostas: p.data ?? [], conteudos: c.data ?? [] };
}

export async function carregarMetas(tenantId: string): Promise<any[]> {
  if (!supabase) return [];
  const mes = new Date().toISOString().slice(0, 7);
  const { data, error } = await supabase.from("finance_metas").select("id,nome,tipo,mes,valor_meta,valor_realizado").eq("tenant_id", tenantId).eq("mes", mes).order("nome").limit(50);
  conta(error);
  return data ?? [];
}

// ── mais telas (só leitura). Colunas com segredo (chaves, tokens, QR code) NUNCA são pedidas ao banco ──
export async function carregarRelatorios(tenantId: string): Promise<any[]> {
  if (!supabase) return [];
  const { data } = await supabase.from("relatorio_links").select("areas,inicio,fim,criado_em,expira_em").eq("tenant_id", tenantId).order("criado_em", { ascending: false }).limit(40);
  return data ?? [];
}

export async function carregarEspacos(tenantId: string): Promise<{ paginas: any[]; formularios: any[] }> {
  if (!supabase) return { paginas: [], formularios: [] };
  const [p, f] = await Promise.all([
    supabase.from("marketing_landing_pages").select("id,name,title,url,status,views,conversions,hospedada").eq("tenant_id", tenantId).is("deleted_at", null).order("created_at", { ascending: false }).limit(50),
    supabase.from("marketing_forms").select("id,name,description,active,created_at").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(50),
  ]);
  return { paginas: p.data ?? [], formularios: f.data ?? [] };
}

export async function carregarCanais(tenantId: string): Promise<any[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("whatsapp_instances").select("id,name,phone,status,provider,finalidade").eq("tenant_id", tenantId).order("name").limit(80);
  conta(error);
  return data ?? [];
}

export async function carregarConectores(tenantId: string): Promise<{ automacoes: any[]; google: any[] }> {
  if (!supabase) return { automacoes: [], google: [] };
  const [a, g] = await Promise.all([
    supabase.from("automation_connections").select("id,nome,ativo,gatilho_tipo").eq("tenant_id", tenantId).order("nome").limit(50),
    supabase.from("google_calendar_connections").select("id,google_email,status,connected_at,last_sync_at").eq("tenant_id", tenantId).limit(20),
  ]);
  conta(a.error, g.error);
  return { automacoes: a.data ?? [], google: g.data ?? [] };
}

/** Exportações agendadas por e-mail (o que o SPY roda sozinho em dia e hora marcados). */
export async function carregarProgramadas(tenantId: string): Promise<any[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("scheduled_exports").select("id,email,weekday,time,active").eq("tenant_id", tenantId).order("weekday").limit(30);
  conta(error);
  return data ?? [];
}

/** Disparos de mensagem que já passaram pela aprovação (aprovados, executados ou com erro). */
export async function carregarHistoricoAprovacoes(tenantId: string): Promise<any[]> {
  if (!supabase) return [];
  const { data } = await supabase.from("tenant_message_triggers").select("id,descricao,status,resumo_interpretado,aprovado_em,executado_em,created_at,canal,erro")
    .eq("tenant_id", tenantId).neq("status", "aguardando_confirmacao").order("created_at", { ascending: false }).limit(30);
  return data ?? [];
}
