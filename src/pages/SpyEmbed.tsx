import { useEffect, useState } from "react";
import { ExternalLink, ArrowUpRight } from "lucide-react";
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
 * em toda abertura, a sessão da Aurora vai no fragmento (#) do endereço (nunca vai para servidor nem para log), e o
 * SPY a reconhece sozinho. Assim entrar na Aurora sempre entra no SPY.
 */
/**
 * O SPY recebe só o token de acesso (1 h). O token de renovação NÃO é compartilhado: se os dois lados o usassem, o
 * primeiro a renovar invalidaria o do outro e derrubaria a sessão da Aurora (erro 400 em /token e 401 nas consultas).
 */
const hashDaSessao = async () => {
  if (!supabase) return "";
  let { data } = await supabase.auth.getSession();
  // token perto de vencer: a Aurora renova o dela antes de entregar, para o SPY receber um token com vida cheia
  if (data.session && (data.session.expires_at ?? 0) - Date.now() / 1000 < 30 * 60) {
    const r = await supabase.auth.refreshSession();
    if (r.data.session) data = { session: r.data.session } as typeof data;
  }
  const s = data.session;
  return s ? `#access_token=${encodeURIComponent(s.access_token)}&refresh_token=so-aurora&expires_in=${Math.max(60, (s.expires_at ?? 0) - Math.floor(Date.now() / 1000))}&token_type=bearer` : "";
};

/** No celular o SPY abre em tela cheia (já logado pela Aurora); a moldura só no computador/tablet. */
function SpyCelular({ rota }: { rota: string }) {
  const [indo, setIndo] = useState<string | null>(null);
  const abrir = async (r: string) => { setIndo(r); window.location.assign(`${SPY_URL}${r}${await hashDaSessao()}`); };
  return (
    <div className="aa-view"><div className="aa-view-in">
      <p className="aa-spy-cel-t">O SPY abre em tela cheia no celular, já com o seu login da Aurora. Para voltar, use o voltar do navegador.</p>
      <div className="aa-spy-cel">
        {TELAS_SPY.map((t) => (
          <button key={t.rota} className={t.rota === rota ? "on" : ""} disabled={indo !== null} onClick={() => abrir(t.rota)}>
            <span>{indo === t.rota ? "Abrindo…" : t.nome}</span><ArrowUpRight size={18} />
          </button>
        ))}
      </div>
    </div></div>
  );
}

export default function SpyEmbed({ rota, trocar }: { rota: string; trocar: (r: string) => void }) {
  const celular = typeof window !== "undefined" && window.matchMedia("(max-width: 820px)").matches;
  if (celular) return <SpyCelular rota={rota} />;
  return <SpyMoldura rota={rota} trocar={trocar} />;
}

function SpyMoldura({ rota, trocar }: { rota: string; trocar: (r: string) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [carregou, setCarregou] = useState(false);
  const [demora, setDemora] = useState(false);

  const [tic, setTic] = useState(0);
  useEffect(() => {
    // antes de vencer o token entregue ao SPY, a Aurora entrega um novo
    const t = window.setTimeout(() => setTic((n) => n + 1), 50 * 60 * 1000);
    return () => window.clearTimeout(t);
  }, [tic]);

  useEffect(() => {
    setCarregou(false); setDemora(false);
    const t = window.setTimeout(() => setDemora(true), 12000);
    return () => window.clearTimeout(t);
  }, [rota]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const hash = await hashDaSessao();
      if (vivo) setUrl(`${SPY_URL}${rota}${rota.includes("?") ? "&" : "?"}embed=aurora${hash}`);
    })();
    return () => { vivo = false; };
  }, [rota, tic]);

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
