import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, Plus } from "lucide-react";
import { criarTarefa, marcarTarefa, type Perfil } from "../lib/dados";

const FUSO = "America/Sao_Paulo";
const dia = (d: Date | string) => new Date(d).toLocaleDateString("en-CA", { timeZone: FUSO });
const quando = (iso: string) => {
  const h = new Date(iso).toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
  const d = new Date(iso).toLocaleDateString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" });
  return `${d} · ${h}`;
};

interface Props { perfil: Perfil; tasks: any[]; recarregar: () => void; avisar: (m: string) => void; abrirNoSpy: (rota: string) => void }

/** Checklist = tarefas do SPY. Marcar, desmarcar e criar aqui grava no SPY na hora (mesma regra de acesso do SPY). */
export default function Checklist({ perfil, tasks, recarregar, avisar, abrirNoSpy }: Props) {
  const [lista, setLista] = useState<any[]>(tasks);
  const [titulo, setTitulo] = useState("");
  const [prazo, setPrazo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [area, setArea] = useState<"tudo" | "atrasadas" | "hoje" | "proximas" | "sem" | "feitas">("tudo");
  useEffect(() => setLista(tasks), [tasks]);

  const grupos = useMemo(() => {
    const hoje = dia(new Date());
    const pend = lista.filter((t) => t.status !== "Concluída" && t.status !== "Cancelado");
    const porPrazo = (a: any, b: any) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9");
    return {
      atrasadas: pend.filter((t) => t.due_date && dia(t.due_date) < hoje).sort(porPrazo),
      hoje: pend.filter((t) => t.due_date && dia(t.due_date) === hoje).sort(porPrazo),
      proximas: pend.filter((t) => t.due_date && dia(t.due_date) > hoje).sort(porPrazo),
      sem: pend.filter((t) => !t.due_date),
      feitas: lista.filter((t) => t.status === "Concluída"),
    };
  }, [lista]);

  const alternar = async (t: any) => {
    const feita = t.status !== "Concluída";
    setLista((l) => l.map((x) => (x.id === t.id ? { ...x, status: feita ? "Concluída" : "Em Aberto" } : x)));
    try { navigator.vibrate?.(10); } catch { /* sem vibração */ }
    const erro = await marcarTarefa(t.id, feita);
    if (erro) { setLista((l) => l.map((x) => (x.id === t.id ? t : x))); avisar(erro); } else recarregar();
  };

  const adicionar = async (e: React.FormEvent) => {
    e.preventDefault();
    const nome = titulo.trim();
    if (!nome || salvando) return;
    setSalvando(true);
    const erro = await criarTarefa(perfil, nome, prazo ? new Date(prazo).toISOString() : null);
    setSalvando(false);
    if (erro) { avisar(erro); return; }
    setTitulo(""); setPrazo(""); recarregar();
  };

  const Linha = ({ t, atrasada }: { t: any; atrasada?: boolean }) => {
    const feita = t.status === "Concluída";
    return (
      <li className={`aa-task${feita ? " feita" : ""}${atrasada ? " atrasada" : ""}`}>
        <button className="aa-check" role="checkbox" aria-checked={feita} aria-label={feita ? `Desmarcar: ${t.title}` : `Concluir: ${t.title}`} onClick={() => alternar(t)}>{feita && <Check size={16} strokeWidth={3.4} />}</button>
        <div className="aa-task-t"><span>{t.title}</span>{t.due_date && <small>{atrasada ? "Atrasada · " : ""}{quando(t.due_date)}</small>}</div>
        {t.priority === "Alta" && !feita && <i className="aa-prio" title="Prioridade alta" />}
      </li>
    );
  };
  const Bloco = ({ titulo: tt, itens, atrasada }: { titulo: string; itens: any[]; atrasada?: boolean }) =>
    itens.length ? <section className="aa-bloco"><h3>{tt} <em>{itens.length}</em></h3><ul>{itens.map((t) => <Linha key={t.id} t={t} atrasada={atrasada} />)}</ul></section> : null;

  const vazio = !grupos.atrasadas.length && !grupos.hoje.length && !grupos.proximas.length && !grupos.sem.length;
  return (
    <div className="aa-view">
      <div className="aa-view-in">
        <form className="aa-add" onSubmit={adicionar}>
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Nova tarefa…" aria-label="Nova tarefa" maxLength={200} />
          <input type="datetime-local" value={prazo} onChange={(e) => setPrazo(e.target.value)} aria-label="Prazo (opcional)" />
          <button type="submit" disabled={!titulo.trim() || salvando} aria-label="Adicionar tarefa"><Plus size={22} /></button>
        </form>
        {vazio && area === "tudo" && <div className="aa-vazio"><Check size={34} /><p>Tudo em dia. Nenhuma tarefa pendente.</p></div>}
        <div className="aa-areas" role="tablist" aria-label="Área das tarefas">
          {([["tudo", "Pendentes", grupos.atrasadas.length + grupos.hoje.length + grupos.proximas.length + grupos.sem.length], ["atrasadas", "Atrasadas", grupos.atrasadas.length], ["hoje", "Hoje", grupos.hoje.length], ["proximas", "Próximas", grupos.proximas.length], ["sem", "Sem prazo", grupos.sem.length], ["feitas", "Concluídas", grupos.feitas.length]] as const).map(([k, nome, n]) => (
            <button key={k} role="tab" aria-selected={area === k} className={area === k ? "on" : ""} onClick={() => setArea(k)}>{nome}<em>{n}</em></button>
          ))}
        </div>
        {area === "tudo" ? (
          <>
            <Bloco titulo="Atrasadas" itens={grupos.atrasadas} atrasada />
            <Bloco titulo="Hoje" itens={grupos.hoje} />
            <Bloco titulo="Próximas" itens={grupos.proximas} />
            <Bloco titulo="Sem prazo" itens={grupos.sem} />
          </>
        ) : area === "feitas" ? (
          grupos.feitas.length ? <ul className="aa-solta">{grupos.feitas.map((t) => <Linha key={t.id} t={t} />)}</ul> : <div className="aa-vazio"><p>Nenhuma tarefa concluída recente.</p></div>
        ) : (
          grupos[area].length ? <ul className="aa-solta">{grupos[area].map((t) => <Linha key={t.id} t={t} atrasada={area === "atrasadas"} />)}</ul> : <div className="aa-vazio"><p>Nada nesta área.</p></div>
        )}
        <button className="aa-spylink" onClick={() => abrirNoSpy("/app/tarefas")}><ExternalLink size={16} /> Ver o quadro completo no SPY</button>
      </div>
    </div>
  );
}
