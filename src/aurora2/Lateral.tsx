import { useEffect } from "react";
import { X, Plus, Sparkles, MessageSquare, ChartColumn, Radar as R, ListChecks, Workflow, Bot, Brain, Link2, Gauge, LayoutGrid, LogOut, Building2, Users, FileText, Video, Library, Wallet, Megaphone, TrendingUp } from "lucide-react";
import { useA2, type TelaId } from "./ctx";
import { CapivaraPequena } from "./Capivara";
import { ic } from "./ui";

const GRUPOS: { t: string; itens: { id: TelaId; nome: string; i: any }[] }[] = [
  { t: "Comercial", itens: [{ id: "leads", nome: "Leads", i: Users }, { id: "propostas", nome: "Propostas", i: FileText }, { id: "clientes", nome: "Clientes", i: Building2 }] },
  { t: "Aurora", itens: [{ id: "analises", nome: "Análises", i: ChartColumn }, { id: "radar", nome: "Radar", i: R }, { id: "tarefas", nome: "Tarefas", i: ListChecks }, { id: "conexoes", nome: "Conexões", i: Link2 }] },
  { t: "Empresa", itens: [{ id: "empresa", nome: "Empresa", i: Building2 }, { id: "mais", nome: "Tudo em Mais", i: LayoutGrid }] },
];

/** Menu lateral: um único chat principal + chats paralelos + atalhos. */
export function Lateral({ docada }: { docada?: boolean }) {
  const a = useA2();
  useEffect(() => { if (docada) return; const f = (e: KeyboardEvent) => { if (e.key === "Escape") a.fecharMenu(); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, [a, docada]);
  const princ = a.conversas.find((c) => c.id === "principal");
  const par = a.conversas.filter((c) => c.id !== "principal").slice(0, 8);
  const mais = a.conversas.filter((c) => c.id !== "principal").length - par.length;
  const ir = (id: TelaId) => { a.fecharMenu(); a.aba("inicio"); a.ir(id); };
  return (
    <div className={docada ? "a2-lat-wrap" : "a2-lat-scrim"} onClick={docada ? undefined : a.fecharMenu}>
      <aside className={"a2-lat" + (docada ? " a2-lat-dock" : "")} role={docada ? "navigation" : "dialog"} aria-label="Menu" onClick={(e) => e.stopPropagation()}>
        <div className="lh">
          <span className="av"><CapivaraPequena tamanho={40} /></span>
          <div className="tt"><b>Aurora</b><span>{a.dados.empresa?.nome ?? "Sua empresa"}</span></div>
          {!docada && <button className="a2-ib" aria-label="Fechar menu" onClick={a.fecharMenu}>{ic(X, 20)}</button>}
        </div>
        <div className="lb">
          <button className={"lp" + (a.conv.id === "principal" ? " on" : "")} onClick={() => { a.fecharMenu(); a.irChat(); }}>
            {ic(Sparkles, 20)}<span><b>Chat principal</b><small>{princ?.msgs.slice(-1)[0]?.texto.slice(0, 48) || "Sua conversa de sempre com a Aurora"}</small></span>
          </button>
          <div className="ls"><span>Chats paralelos</span><button onClick={a.novaConversa} aria-label="Novo chat paralelo">{ic(Plus, 16)} Novo</button></div>
          {par.length === 0 && <p className="lv">Abra um chat paralelo para tratar um assunto sem misturar com o principal.</p>}
          {par.map((c) => <button key={c.id} className={"li" + (a.conv.id === c.id ? " on" : "")} onClick={() => a.abrirConversa(c.id)}>{ic(MessageSquare, 18)}<span>{c.titulo}</span></button>)}
          {mais > 0 && <button className="li mu" onClick={() => ir("conversas")}>Ver todos (+{mais})</button>}
          {GRUPOS.map((g) => <div key={g.t}><div className="ls"><span>{g.t}</span></div>{g.itens.map((x) => <button key={x.id} className="li" onClick={() => ir(x.id)}>{ic(x.i, 18)}<span>{x.nome}</span></button>)}</div>)}
        </div>
        <div className="lf"><span>{a.perfil.nome}</span><button className="a2-ib" aria-label="Sair" onClick={a.sair}>{ic(LogOut, 18)}</button></div>
      </aside>
    </div>
  );
}
