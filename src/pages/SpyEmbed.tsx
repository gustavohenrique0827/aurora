import { useEffect, useRef, useState } from "react";
import { ExternalLink, Menu as MenuIcon, MessageCircleQuestion } from "lucide-react";
import HojeNoSpy from "./HojeNoSpy";
import { SPY_URL, supabase, sessaoValida } from "../lib/supabase";

export const ROTA_HOJE = "hoje";
export const TELAS_SPY: Array<{ rota: string; nome: string }> = [
  { rota: ROTA_HOJE, nome: "Hoje" },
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
  if (!(await sessaoValida())) return ""; // login apagado no servidor: a Aurora volta para a tela de entrada
  let { data } = await supabase.auth.getSession();
  // token perto de vencer: a Aurora renova o dela antes de entregar, para o SPY receber um token com vida cheia
  if (data.session && (data.session.expires_at ?? 0) - Date.now() / 1000 < 30 * 60) {
    const r = await supabase.auth.refreshSession();
    if (r.data.session) data = { session: r.data.session } as typeof data;
  }
  const s = data.session;
  return s ? `#access_token=${encodeURIComponent(s.access_token)}&refresh_token=so-aurora&expires_in=${Math.max(60, (s.expires_at ?? 0) - Math.floor(Date.now() / 1000))}&token_type=bearer` : "";
};

/** O SPY sempre abre dentro da Aurora (moldura), no celular e no computador. */
export default function SpyEmbed({ rota, trocar, perguntar, tasks, reunioes, admin }: { admin: boolean; rota: string; trocar: (r: string) => void; perguntar?: (texto: string) => void; tasks: any[]; reunioes: any[] }) {
  const [menuAoAbrir, setMenuAoAbrir] = useState(false); // vindo de "Hoje": abre o SPY e já mostra o menu de módulos
  if (rota === ROTA_HOJE) {
    return (
      <div className="aa-embed">
        <BarraDoSpy rota={rota} trocar={trocar} />
        <HojeNoSpy admin={admin} tasks={tasks} reunioes={reunioes} abrir={trocar} verModulos={() => { setMenuAoAbrir(true); trocar("/app/dashboard"); }} />
      </div>
    );
  }
  return <SpyMoldura rota={rota} trocar={trocar} perguntar={perguntar} menuAoAbrir={menuAoAbrir} menuFeito={() => setMenuAoAbrir(false)} />;
}

function BarraDoSpy({ rota, trocar, onMenu }: { rota: string; trocar: (r: string) => void; onMenu?: () => void }) {
  return (
    <div className="aa-embed-bar">
      <div className="aa-embed-tabs" role="tablist">
        {TELAS_SPY.map((t) => <button key={t.rota} role="tab" aria-selected={rota === t.rota} className={rota === t.rota ? "on" : ""} onClick={() => trocar(t.rota)}>{t.nome}</button>)}
      </div>
      {onMenu && <button className="aa-embed-fora" onClick={onMenu} aria-label="Todos os módulos do SPY"><MenuIcon size={17} /><span>Módulos</span></button>}
      {rota !== ROTA_HOJE && <a className="aa-embed-fora" href={`${SPY_URL}${rota}`} target="_blank" rel="noreferrer" title="Abrir em uma nova aba"><ExternalLink size={17} /><span>Abrir fora</span></a>}
    </div>
  );
}

/** Nome da tela para a pessoa (e para a Aurora saber de que tela se fala). */
export function nomeDaTela(caminho: string): string {
  const achada = TELAS_SPY.find((t) => caminho === t.rota || caminho.startsWith(`${t.rota}/`));
  if (achada) return achada.nome;
  const resto = caminho.replace(/^\/app\/?/, "").split("/")[0];
  return resto ? resto.charAt(0).toUpperCase() + resto.slice(1).replace(/-/g, " ") : "Painel";
}

function SpyMoldura({ rota, trocar, perguntar, menuAoAbrir, menuFeito }: { rota: string; trocar: (r: string) => void; perguntar?: (texto: string) => void; menuAoAbrir: boolean; menuFeito: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [tela, setTela] = useState<string | null>(null); // tela em que o SPY diz estar (só o caminho, sem dados)
  const pedirMenu = () => frame.current?.contentWindow?.postMessage({ spyAurora: 1, tipo: "menu" }, new URL(SPY_URL).origin);
  useEffect(() => {
    // vindo de "Hoje": assim que o SPY avisa que abriu, a Aurora pede o menu de módulos (uma vez)
    if (menuAoAbrir && tela) { pedirMenu(); menuFeito(); }
  }, [menuAoAbrir, tela]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const origemSpy = new URL(SPY_URL).origin;
    const ouvir = (e: MessageEvent) => {
      if (e.origin !== origemSpy || e.source !== frame.current?.contentWindow) return;
      const d = e.data as { spyAurora?: unknown; tipo?: unknown; caminho?: unknown } | null;
      if (d && d.spyAurora === 1 && d.tipo === "tela" && typeof d.caminho === "string" && d.caminho.startsWith("/app")) setTela(d.caminho.slice(0, 300));
    };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, []);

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
      <BarraDoSpy rota={rota} trocar={trocar} onMenu={pedirMenu} />
      {perguntar && tela && (
        <button className="aa-embed-pergunta" onClick={() => perguntar(`Sobre a tela ${nomeDaTela(tela)} do SPY (${tela}): `)}>
          <MessageCircleQuestion size={18} /> Perguntar sobre isto
        </button>
      )}
      {url ? <iframe ref={frame} key={rota} title="SPY" src={url} allow="clipboard-write; microphone; fullscreen" onLoad={() => setCarregou(true)} /> : <div className="aa-vazio"><p>Abrindo o SPY…</p></div>}
      {(!url || !carregou) && demora && (
        <div className="aa-embed-aviso" role="status">
          <p>O SPY está demorando para abrir aqui dentro.</p>
          <a href={`${SPY_URL}${rota}`} target="_blank" rel="noreferrer">Abrir o SPY em outra aba</a>
        </div>
      )}
    </div>
  );
}
