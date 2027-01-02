import { Bell, Brain, ChartColumn, Lightbulb, LayoutGrid, Menu, MessageCircle, Phone, Share2, SquareCheckBig, SquarePlus, UserPlus, UserRound, Building2 } from "lucide-react";
import { useA2, type TelaId } from "./ctx";
import { CapivaraPequena } from "./Capivara";
import { ic } from "./ui";
import { compartilharConversa } from "./TelasB";

/** Versão web (janela larga): trilho de ícones à esquerda, como no Muse. O mascote fica no topo do trilho. */
export function Trilho() {
  const a = useA2();
  const t = a.telaId;
  const item = (id: TelaId | "chat" | "novo", nome: string, I: any, ativo: boolean, clique: () => void, extra?: React.ReactNode) => (
    <button key={id} className={"a2-rl" + (ativo ? " on" : "")} aria-label={nome} title={nome} aria-current={ativo ? "page" : undefined} onClick={clique}>{ic(I, 22)}{extra}</button>
  );
  const vai = (id: TelaId) => () => { a.fecharMenu(); a.aba("inicio"); a.ir(id); };
  return (
    <nav className="a2-rail" aria-label="Navegação principal">
      <span className="a2-rail-av"><CapivaraPequena tamanho={40} /></span>
      <div className="a2-rail-mid">
        {item("chat", "Chat principal", MessageCircle, t === "conversa" && a.conv.id === "principal", () => { a.fecharMenu(); a.irChat(); })}
        {item("analises", "Análises", ChartColumn, t === "analises", vai("analises"))}
        {item("radar", "Radar", Lightbulb, t === "radar" || t === "oportunidade", vai("radar"))}
        {item("tarefas", "Tarefas", SquareCheckBig, t === "tarefas" || t === "tarefa", vai("tarefas"))}
        {item("memoria", "Memória da Aurora", Brain, t === "memoria", vai("memoria"))}
        <i className="a2-rail-div" aria-hidden />
        {item("mais", "Tudo em Mais", LayoutGrid, t === "mais", vai("mais"))}
        {item("empresa", "Empresa", Building2, t === "empresa", vai("empresa"))}
        {item("novo", "Novo chat", SquarePlus, false, () => a.novaConversa())}
      </div>
      <div className="a2-rail-bot">
        {item("avisos", a.naoLidos ? `Avisos, ${a.naoLidos} novos` : "Avisos", Bell, t === "avisos", vai("avisos"), a.naoLidos > 0 ? <i className="a2-dot">{a.naoLidos > 9 ? "9+" : a.naoLidos}</i> : null)}
        {item("conta", "Conta e segurança", UserRound, t === "conta", vai("conta"))}
      </div>
    </nav>
  );
}

/** Botões flutuantes do topo: Conversas (lista de chats) à esquerda; Ligar e Convidar à direita. */
export function PilulasWeb() {
  const a = useA2();
  return (
    <>
      <div className="a2-pills l"><button className="a2-pill" onClick={a.abrirMenu}>{ic(Menu, 20)}Conversas</button></div>
      <div className="a2-pills r">
        {a.telaId === "conversa" && a.conv.msgs.length > 0 && <button className="a2-pill" onClick={() => void compartilharConversa(a.conv.titulo, a.conv.msgs, a.aviso)}>{ic(Share2, 18)}Compartilhar</button>}
        <button className="a2-pill" onClick={() => a.ir("voz")}>{ic(Phone, 18)}Ligar</button>
        <button className="a2-pill" onClick={() => a.ir("equipe")}>{ic(UserPlus, 18)}Convidar</button>
      </div>
    </>
  );
}
