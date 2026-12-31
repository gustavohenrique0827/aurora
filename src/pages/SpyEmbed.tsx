import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { SPY_URL, supabase } from "../lib/supabase";

export const TELAS_SPY: Array<{ rota: string; nome: string }> = [
  { rota: "/app/dashboard", nome: "Painel" },
  { rota: "/app/crm/pipeline", nome: "Central de Vendas" },
  { rota: "/app/tarefas", nome: "Tarefas" },
  { rota: "/app/agenda/reunioes", nome: "Reuniões" },
  { rota: "/app/marketing", nome: "Marketing" },
  { rota: "/app/financeiro", nome: "Financeiro" },
];

/**
 * O próprio SPY dentro da Aurora (moldura). O SPY guarda o login no endereço dele, que não é o da Aurora; por isso,
 * na primeira abertura, a sessão da Aurora vai no fragmento (#) do endereço (nunca vai para servidor nem para log), e o
 * SPY a reconhece sozinho. Nas trocas de tela seguintes o SPY já está logado e não precisa receber de novo.
 */
export default function SpyEmbed({ rota, trocar }: { rota: string; trocar: (r: string) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const semeado = useRef(false);
  const [carregou, setCarregou] = useState(false);
  const [demora, setDemora] = useState(false);

  useEffect(() => {
    setCarregou(false); setDemora(false);
    const t = window.setTimeout(() => setDemora(true), 12000);
    return () => window.clearTimeout(t);
  }, [rota]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      let hash = "";
      if (!semeado.current && supabase) {
        const { data } = await supabase.auth.getSession();
        const s = data.session;
        if (s) hash = `#access_token=${encodeURIComponent(s.access_token)}&refresh_token=${encodeURIComponent(s.refresh_token)}&expires_in=${Math.max(60, (s.expires_at ?? 0) - Math.floor(Date.now() / 1000))}&token_type=bearer`;
      }
      semeado.current = true;
      if (vivo) setUrl(`${SPY_URL}${rota}${rota.includes("?") ? "&" : "?"}embed=aurora${hash}`);
    })();
    return () => { vivo = false; };
  }, [rota]);

  return (
    <div className="aa-embed">
      <div className="aa-embed-bar">
        <div className="aa-embed-tabs" role="tablist">
          {TELAS_SPY.map((t) => <button key={t.rota} role="tab" aria-selected={rota === t.rota} className={rota === t.rota ? "on" : ""} onClick={() => trocar(t.rota)}>{t.nome}</button>)}
        </div>
        <a className="aa-embed-fora" href={`${SPY_URL}${rota}`} target="_blank" rel="noreferrer" title="Abrir em uma nova aba"><ExternalLink size={17} /><span>Abrir fora</span></a>
      </div>
      {url ? <iframe key={rota} title="SPY" src={url} allow="clipboard-write; microphone; fullscreen" onLoad={() => setCarregou(true)} /> : <div className="aa-vazio"><p>Abrindo o SPY…</p></div>}
      {(!url || !carregou) && demora && (
        <div className="aa-embed-aviso" role="status">
          <p>O SPY está demorando para abrir aqui dentro.</p>
          <a href={`${SPY_URL}${rota}`} target="_blank" rel="noreferrer">Abrir o SPY em outra aba</a>
        </div>
      )}
    </div>
  );
}
