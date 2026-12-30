import { ExternalLink } from "lucide-react";
import { SPY_URL } from "../lib/supabase";

export const TELAS_SPY: Array<{ rota: string; nome: string }> = [
  { rota: "/app/dashboard", nome: "Painel" },
  { rota: "/app/crm/pipeline", nome: "Central de Vendas" },
  { rota: "/app/tarefas", nome: "Tarefas" },
  { rota: "/app/agenda/reunioes", nome: "Reuniões" },
  { rota: "/app/marketing", nome: "Marketing" },
  { rota: "/app/financeiro", nome: "Financeiro" },
];

/** O próprio SPY dentro da Aurora (moldura). O SPY só aceita ser aberto aqui porque libera este endereço. */
export default function SpyEmbed({ rota, trocar }: { rota: string; trocar: (r: string) => void }) {
  const url = `${SPY_URL}${rota}${rota.includes("?") ? "&" : "?"}embed=aurora`;
  return (
    <div className="aa-embed">
      <div className="aa-embed-bar">
        <div className="aa-embed-tabs" role="tablist">
          {TELAS_SPY.map((t) => <button key={t.rota} role="tab" aria-selected={rota === t.rota} className={rota === t.rota ? "on" : ""} onClick={() => trocar(t.rota)}>{t.nome}</button>)}
        </div>
        <a className="aa-embed-fora" href={`${SPY_URL}${rota}`} target="_blank" rel="noreferrer" title="Abrir em uma nova aba"><ExternalLink size={17} /><span>Abrir fora</span></a>
      </div>
      <iframe key={rota} title="SPY" src={url} allow="clipboard-write; microphone; fullscreen" />
    </div>
  );
}
