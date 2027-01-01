import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, sessaoValida } from "./lib/supabase";
import { carregarPerfil, listarReunioes, listarTarefas, type Perfil } from "./lib/dados";
import Login from "./pages/Login";
import AuroraApp from "./pages/AuroraApp";
import Aurora2 from "./aurora2/Aurora2";
import Login2 from "./aurora2/Login2";
const V1 = typeof location !== "undefined" && (new URLSearchParams(location.search).get("v") === "1" || localStorage.getItem("aurora_v1") === "1");
import { PrefsProvider } from "./lib/preferencias";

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

/**
 * Aurora App — aplicativo separado do SPY, ligado a ele: mesmo login (Supabase), mesmas permissões (a RLS do banco),
 * mesma Aurora (POST /api/ai/aurora-chat no SPY, que repassa ao n8n) e os mesmos dados (tarefas, ideias, reuniões).
 */
function Conteudo() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [reunioes, setReunioes] = useState<any[]>([]);

  useEffect(() => {
    if (!supabase) { setSessao(null); return; }
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    // login apagado no servidor: volta para a tela de entrada em vez de ficar com telas vazias
    void sessaoValida();
    const volta = () => { if (!document.hidden) void sessaoValida(); };
    document.addEventListener("visibilitychange", volta);
    return () => { data.subscription.unsubscribe(); document.removeEventListener("visibilitychange", volta); };
  }, []);

  // Quem é a pessoa (nome, empresa, colaborador) e o que mostrar; sempre filtrado pela empresa dela.
  const recarregar = useCallback(async (p?: Perfil | null) => {
    const alvo = p ?? perfil;
    if (!alvo?.tenantId) return;
    const [t, r] = await Promise.all([listarTarefas(alvo.tenantId), listarReunioes(alvo.tenantId)]);
    setTasks(t); setReunioes(r);
  }, [perfil]);

  useEffect(() => {
    if (!sessao) { setPerfil(null); setTasks([]); setReunioes([]); return; }
    let vivo = true;
    carregarPerfil(sessao.user.id, (sessao.user.user_metadata?.name as string) || "").then((p) => { if (vivo) { setPerfil(p); void recarregar(p); } });
    return () => { vivo = false; };
  }, [sessao?.user.id]);

  useEffect(() => {
    if (!perfil?.tenantId) return;
    const t = setInterval(() => void recarregar(perfil), 120000);
    return () => clearInterval(t);
  }, [perfil, recarregar]);

  if (sessao === undefined) return <div className="aa-boot" />;
  if (!sessao) return V1 ? <Login /> : <Login2 />;
  if (!perfil) return <div className="aa-boot" />;
  if (!V1) return <Aurora2 key={perfil.id} perfil={perfil} tasks={tasks} reunioes={reunioes} recarregar={() => void recarregar()} onSair={() => supabase?.auth.signOut({ scope: "local" })} />;
  return <AuroraApp key={perfil.id} perfil={perfil} tasks={tasks} reunioes={reunioes} recarregar={() => void recarregar()} onSair={() => supabase?.auth.signOut({ scope: "local" })} />;
}

export default function App() { return <Protecao><PrefsProvider><Conteudo /></PrefsProvider></Protecao>; }
