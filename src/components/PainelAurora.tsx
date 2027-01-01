import { useEffect, useState, type ReactNode } from "react";
import { CalendarClock, ExternalLink, Gift, History, IdCard, Mail, Palette, Pencil, Check, X } from "lucide-react";
import { AuroraMascote } from "./AuroraMascote";
import { CORES, usePrefs } from "../lib/preferencias";
import { carregarHistoricoAprovacoes, carregarProgramadas, carregarConectores, type Perfil } from "../lib/dados";
import { SPY_URL, supabase } from "../lib/supabase";
import { diaMes } from "../lib/tempo";

interface Props { perfil: Perfil; onClose: () => void; onPersonalizar: () => void; onConvidar: () => void }

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const dia = (w: unknown) => (typeof w === "number" || /^\d$/.test(String(w)) ? DIAS[Number(w)] ?? String(w) : String(w ?? ""));
const STATUS: Record<string, string> = { aprovado: "Aprovado", executado: "Enviado", erro: "Com erro", cancelado: "Cancelado", recusado: "Recusado" };

function Secao({ icone, titulo, children }: { icone: ReactNode; titulo: string; children: ReactNode }) {
  return <section className="aa-painel-sec"><h3>{icone}{titulo}</h3>{children}</section>;
}

/** Painel de configuração da Aurora (o presente ao lado do botão de ligar): identidade, tarefas programadas, histórico de aprovações, conta e e-mail. */
export default function PainelAurora({ perfil, onClose, onPersonalizar, onConvidar }: Props) {
  const { prefs, mudar } = usePrefs();
  const [editando, setEditando] = useState(false);
  const [email, setEmail] = useState("");
  const [progr, setProgr] = useState<any[] | null>(null);
  const [hist, setHist] = useState<any[] | null>(null);
  const [google, setGoogle] = useState<any[] | null>(null);

  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? "")).catch(() => {});
    if (!perfil.tenantId) { setProgr([]); setHist([]); setGoogle([]); return; }
    const t = perfil.tenantId;
    carregarProgramadas(t).then(setProgr).catch(() => setProgr([]));
    carregarHistoricoAprovacoes(t).then(setHist).catch(() => setHist([]));
    carregarConectores(t).then((c) => setGoogle(c.google)).catch(() => setGoogle([]));
  }, [perfil.tenantId]);
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [onClose]);

  const nome = prefs.nome.trim() || "Aurora";
  return (
    <div className="aa-painel-fundo" onClick={onClose}>
      <aside className="aa-painel" role="dialog" aria-label={`Configurações de ${nome}`} onClick={(e) => e.stopPropagation()}>
        <header className="aa-painel-topo">
          <button onClick={onClose} aria-label="Fechar"><X size={22} /></button>
          <strong>{nome}</strong>
          <button className={editando ? "ativo" : ""} onClick={() => setEditando((v) => !v)} aria-pressed={editando} aria-label={editando ? "Concluir a edição" : `Editar ${nome}`}>{editando ? <Check size={21} /> : <Pencil size={20} />}</button>
        </header>

        <div className="aa-painel-corpo">
          <div className="aa-painel-hero">
            <div className="aa-avatar" style={{ width: 112, height: 112 }}><AuroraMascote modo="idle" size={112} /></div>
            <h2>{nome}</h2>
            <p>{prefs.subtitulo}</p>
          </div>

          {editando && (
            <div className="aa-painel-edit">
              <label>Nome<input value={prefs.nome} maxLength={14} onChange={(e) => mudar({ nome: e.target.value })} placeholder="Aurora" /></label>
              <label>Subtítulo<input value={prefs.subtitulo} maxLength={32} onChange={(e) => mudar({ subtitulo: e.target.value })} placeholder="Inteligência Comercial" /></label>
              <div className="aa-pers-sec">Cor do avatar e do app</div>
              <div className="aa-cores">{CORES.map((c) => <button key={c.id} className={prefs.cor === c.id ? "on" : ""} style={{ background: c.cor }} aria-label={c.nome} title={c.nome} onClick={() => mudar({ cor: c.id })} />)}</div>
              <p className="aa-nota">A voz da {nome} vem do servidor do SPY e ainda não dá para trocar por aqui. O avatar é o mascote oficial; a cor acompanha o destaque escolhido.</p>
            </div>
          )}

          <Secao icone={<IdCard size={17} />} titulo="Identificação">
            <div className="aa-painel-linha"><span>Nome</span><b>{perfil.nome || "—"}</b></div>
            <div className="aa-painel-linha"><span>Login</span><b>{email || "—"}</b></div>
            <div className="aa-painel-linha"><span>Acesso</span><b>{perfil.isAdmin ? "Administrador da empresa" : "Usuário"}</b></div>
            <div className="aa-painel-linha"><span>Ela te chama de</span><b>{prefs.chamar || "(não definido)"}</b></div>
          </Secao>

          <Secao icone={<Mail size={17} />} titulo="E-mail e contas">
            {google === null ? <p className="aa-nota">Carregando…</p> : google.length === 0
              ? <p className="aa-nota">Nenhuma conta Google ligada ao SPY.</p>
              : google.map((g) => <div key={g.id} className="aa-painel-linha"><span>Google Agenda</span><b>{g.google_email}</b></div>)}
            <p className="aa-nota">Conectar um e-mail para a {nome} ler e enviar mensagens ainda não está disponível.</p>
          </Secao>

          <Secao icone={<CalendarClock size={17} />} titulo="Tarefas programadas">
            {progr === null ? <p className="aa-nota">Carregando…</p> : progr.length === 0
              ? <p className="aa-nota">Nenhuma exportação agendada. Elas são criadas no SPY e rodam sozinhas no dia e hora marcados.</p>
              : progr.map((x) => <div key={x.id} className="aa-painel-linha"><span>{dia(x.weekday)} · {String(x.time ?? "").slice(0, 5)}</span><b>{x.email}{x.active === false ? " (pausada)" : ""}</b></div>)}
          </Secao>

          <Secao icone={<History size={17} />} titulo="Histórico de aprovações">
            {hist === null ? <p className="aa-nota">Carregando…</p> : hist.length === 0
              ? <p className="aa-nota">Nenhum disparo passou por aprovação ainda.</p>
              : hist.slice(0, 10).map((h) => <div key={h.id} className="aa-painel-linha"><span>{STATUS[h.status] ?? h.status} · {diaMes(h.created_at)}</span><b>{h.resumo_interpretado || h.descricao}</b></div>)}
          </Secao>

          <div className="aa-painel-acoes">
            <button onClick={() => window.open(SPY_URL, "_blank", "noopener,noreferrer")}><ExternalLink size={18} /> Abrir o SPY no navegador</button>
            <button onClick={onPersonalizar}><Palette size={18} /> Aparência e preferências</button>
            <button onClick={onConvidar}><Gift size={18} /> Convidar alguém</button>
          </div>
        </div>
      </aside>
    </div>
  );
}
