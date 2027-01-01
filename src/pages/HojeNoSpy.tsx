import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, Flame, ListChecks, LayoutGrid, Menu as MenuIcon, Wallet } from "lucide-react";
import { carregarResumoEmpresa, type ResumoEmpresa } from "../lib/dados";
import { dia, diaMes, hora } from "../lib/tempo";

const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

interface Props {
  /** Números da empresa (funil e financeiro) só para quem administra a empresa; os demais veem só o que é deles. */
  admin: boolean;
  tasks: any[];
  reunioes: any[];
  abrir: (rota: string) => void;
  verModulos: () => void;
}

/**
 * "Hoje no SPY": porta de entrada. Mostra só o que precisa da pessoa agora (tarefas atrasadas e de hoje, próximas
 * reuniões), com os dados que a Aurora já carrega com o login dela (a regra de acesso é a do banco). Tocar leva à tela certa do SPY.
 */
export default function HojeNoSpy({ admin, tasks, reunioes, abrir, verModulos }: Props) {
  const { atrasadas, hoje } = useMemo(() => {
    const h = dia(new Date());
    const pend = (tasks ?? []).filter((t) => t.status !== "Concluída" && t.status !== "Cancelado" && t.due_date);
    return { atrasadas: pend.filter((t) => dia(t.due_date) < h), hoje: pend.filter((t) => dia(t.due_date) === h) };
  }, [tasks]);
  const [resumo, setResumo] = useState<ResumoEmpresa | null>(null);
  useEffect(() => {
    if (!admin) return;
    let vivo = true;
    carregarResumoEmpresa().then((r) => { if (vivo) setResumo(r); });
    return () => { vivo = false; };
  }, [admin]);
  const proximas = (reunioes ?? []).slice(0, 3);
  const fin = resumo?.financeiro ?? null;
  const pipe = resumo?.pipeline ?? null;
  const tudoEmDia = atrasadas.length === 0 && hoje.length === 0 && proximas.length === 0 && !fin && !pipe;

  return (
    <div className="aa-hoje">
      <h2>Hoje no SPY</h2>
      {tudoEmDia && <p className="aa-hoje-vazio">Nada urgente agora. Use “Todos os módulos” para abrir qualquer tela.</p>}

      {atrasadas.length > 0 && (
        <button className="aa-hoje-card aviso" onClick={() => abrir("/app/tarefas")}>
          <AlertTriangle size={22} aria-hidden />
          <span><strong>{atrasadas.length} {atrasadas.length === 1 ? "tarefa atrasada" : "tarefas atrasadas"}</strong><small>Toque para resolver</small></span>
        </button>
      )}
      {hoje.length > 0 && (
        <button className="aa-hoje-card" onClick={() => abrir("/app/tarefas")}>
          <ListChecks size={22} aria-hidden />
          <span><strong>{hoje.length} {hoje.length === 1 ? "tarefa para hoje" : "tarefas para hoje"}</strong><small>{hoje[0].title}</small></span>
        </button>
      )}
      {proximas.map((r) => (
        <button key={r.id} className="aa-hoje-card" onClick={() => abrir("/app/agenda/reunioes")}>
          <CalendarClock size={22} aria-hidden />
          <span><strong>Reunião · {diaMes(r.scheduledAt)} {hora(r.scheduledAt)}</strong><small>{r.companyName || r.leadName || "Sem nome"}</small></span>
        </button>
      ))}

      {fin && fin.vencidoReceber.count > 0 && (
        <button className="aa-hoje-card aviso" onClick={() => abrir("/app/financeiro")}>
          <Wallet size={22} aria-hidden />
          <span><strong>{fin.vencidoReceber.count} {fin.vencidoReceber.count === 1 ? "cobrança vencida" : "cobranças vencidas"}</strong><small>{reais(fin.vencidoReceber.value)} a receber em atraso</small></span>
        </button>
      )}
      {pipe && (
        <button className="aa-hoje-card" onClick={() => abrir("/app/crm/pipeline")}>
          <Flame size={22} aria-hidden />
          <span><strong>{reais(pipe.valorAberto)} no funil</strong><small>{pipe.ativos} leads ativos{pipe.quentes > 0 ? ` · ${pipe.quentes} quentes` : ""}</small></span>
        </button>
      )}
      {fin && (
        <button className="aa-hoje-card" onClick={() => abrir("/app/financeiro")}>
          <Wallet size={22} aria-hidden />
          <span><strong>{fin.resultadoMes >= 0 ? "Resultado do mês" : "Resultado do mês (negativo)"}: {reais(fin.resultadoMes)}</strong><small>Receita {reais(fin.receitaMes)} · hoje entrou {reais(fin.hoje.entradas)}, saiu {reais(fin.hoje.saidas)}</small></span>
        </button>
      )}

      <div className="aa-hoje-atalhos">
        <button onClick={() => abrir("/app/dashboard")}><LayoutGrid size={20} aria-hidden /> Painel do mês</button>
        <button onClick={verModulos}><MenuIcon size={20} aria-hidden /> Todos os módulos</button>
      </div>
    </div>
  );
}
