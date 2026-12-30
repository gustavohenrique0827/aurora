import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import Login from "./pages/Login";
import AuroraApp from "./pages/AuroraApp";

const FUSO = "America/Sao_Paulo";
const dia = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: FUSO });

/**
 * Aurora App — aplicativo separado do SPY, ligado a ele por três coisas: o mesmo login (Supabase), as mesmas
 * permissões (a RLS do banco) e a mesma Aurora (POST /api/ai/aurora-chat no SPY, que repassa ao n8n).
 */
class Protecao extends Component<{ children: ReactNode }, { caiu: boolean }> {
  state = { caiu: false };
  static getDerivedStateFromError() { return { caiu: true }; }
  render() {
    if (!this.state.caiu) return this.props.children;
    return (
      <div className="aa-login"><form onSubmit={(e) => { e.preventDefault(); location.reload(); }}>
        <h1>Algo deu errado</h1><p>A Aurora encontrou um problema. Recarregue para continuar.</p>
        <button type="submit">Recarregar</button>
      </form></div>
    );
  }
}

function Conteudo() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);
  const [nome, setNome] = useState("");
  const [tasks, setTasks] = useState<any[]>([]);
  const [reunioes, setReunioes] = useState<any[]>([]);

  useEffect(() => {
    if (!supabase) { setSessao(null); return; }
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Nome, tarefas de ontem/hoje e próximas reuniões (a RLS já limita ao que a pessoa pode ver).
  const carregar = useCallback(async (uid: string) => {
    if (!supabase) return;
    const ini = new Date(Date.now() - 2 * 86400000).toISOString();
    const fim = new Date(Date.now() + 2 * 86400000).toISOString();
    const [u, t, r] = await Promise.all([
      supabase.from("users").select("name").eq("id", uid).maybeSingle(),
      supabase.from("tasks").select("id,title,status,due_date,deleted_at").is("deleted_at", null).gte("due_date", ini).lte("due_date", fim).order("due_date").limit(200),
      supabase.from("reunioes").select('id,leadName,companyName,closerName,scheduledAt,status').eq("status", "Agendada").gte("scheduledAt", new Date(Date.now() - 5 * 60000).toISOString()).order("scheduledAt").limit(6),
    ]);
    setNome(u.data?.name ?? "");
    setTasks((t.data ?? []).filter((x: any) => [dia(new Date()), dia(new Date(Date.now() - 86400000))].includes(dia(new Date(x.due_date)))));
    setReunioes(r.data ?? []);
  }, []);

  useEffect(() => {
    if (!sessao) return;
    carregar(sessao.user.id);
    const t = setInterval(() => carregar(sessao.user.id), 120000);
    return () => clearInterval(t);
  }, [sessao, carregar]);

  if (sessao === undefined) return <div className="aa-boot" />;
  if (!sessao) return <Login />;
  return (
    <AuroraApp
      key={sessao.user.id}
      user={{ id: sessao.user.id, name: nome || (sessao.user.user_metadata?.name as string) || "" }}
      tasks={tasks}
      reunioes={reunioes}
      onSair={() => supabase?.auth.signOut()}
    />
  );
}

export default function App() { return <Protecao><Conteudo /></Protecao>; }
