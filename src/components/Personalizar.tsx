import { MessageCircle, RotateCcw, X } from "lucide-react";
import { AuroraMascote } from "./AuroraMascote";
import { CORES, usePrefs } from "../lib/preferencias";
import { FUSOS, nomeDoFuso } from "../lib/configPorConversa";
import { fusoDoAparelho } from "../lib/tempo";

/**
 * Tudo que dá para ajustar: nome, cor, fuso, horário, listas e tela inicial. Vale na hora, no app inteiro, e fica
 * guardado no seu login (vale em qualquer aparelho). Também dá para pedir tudo isto conversando com a Aurora.
 */
export default function Personalizar({ onClose, onConversar }: { onClose: () => void; onConversar: () => void }) {
  const { prefs, mudar, restaurar } = usePrefs();
  const fusos = FUSOS.some((f) => f.id === prefs.fuso) ? FUSOS : [...FUSOS, { id: prefs.fuso, nome: nomeDoFuso(prefs.fuso), apelidos: [] }];
  const Seg = <T extends string | boolean>({ valor, opcoes, aoMudar }: { valor: T; opcoes: Array<[T, string]>; aoMudar: (v: T) => void }) => (
    <div className="aa-poses">{opcoes.map(([v, nome]) => <button key={String(v)} className={valor === v ? "on" : ""} onClick={() => aoMudar(v)}>{nome}</button>)}</div>
  );
  return (
    <div className="aa-modal" role="dialog" aria-label="Personalizar a Aurora" onClick={onClose}>
      <div className="aa-modal-in" onClick={(e) => e.stopPropagation()}>
        <header><h3>Personalizar</h3><button onClick={onClose} aria-label="Fechar"><X size={22} /></button></header>
        <div className="aa-pers">
          <div className="aa-pers-prev">
            <div className="aa-avatar" style={{ width: 220, height: 220 }}><AuroraMascote modo="idle" size={220} /></div>
            <button className="aa-pers-conversar" onClick={onConversar}><MessageCircle size={18} /> Configurar conversando com {prefs.nome.trim() || "a Aurora"}</button>
          </div>
          <div className="aa-pers-form">
            <label>Como a assistente se chama<input value={prefs.nome} maxLength={14} onChange={(e) => mudar({ nome: e.target.value })} placeholder="Aurora" /></label>
            <label>Subtítulo<input value={prefs.subtitulo} maxLength={32} onChange={(e) => mudar({ subtitulo: e.target.value })} placeholder="Inteligência Comercial" /></label>
            <label>Como ela te chama<input value={prefs.chamar} maxLength={20} onChange={(e) => mudar({ chamar: e.target.value })} placeholder="Seu nome ou apelido" /></label>
            <label>O que você faz<input value={prefs.funcao} maxLength={40} onChange={(e) => mudar({ funcao: e.target.value })} placeholder="Vendas, gestão, marketing…" /></label>
            <div className="aa-pers-sec">Cor</div>
            <div className="aa-cores">{CORES.map((c) => (
              <button key={c.id} className={prefs.cor === c.id ? "on" : ""} style={{ background: c.cor }} aria-label={c.nome} title={c.nome} onClick={() => mudar({ cor: c.id })} />
            ))}</div>
            <div className="aa-pers-sec">Aparência</div>
            <Seg valor={prefs.tema} opcoes={[["escuro", "Escuro"], ["claro", "Claro"], ["auto", "Automático"]]} aoMudar={(v) => mudar({ tema: v })} />
            <label>Fuso horário (o do seu aparelho é usado por padrão)
              <select value={prefs.fuso} onChange={(e) => mudar({ fuso: e.target.value })}>
                {fusos.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select>
            </label>
            <button className="aa-pers-link" onClick={() => mudar({ fuso: fusoDoAparelho() })}>Usar o fuso do meu aparelho</button>
            <div className="aa-pers-sec">Horário</div>
            <Seg valor={prefs.hora24} opcoes={[[true, "24 horas"], [false, "12 horas"]]} aoMudar={(v) => mudar({ hora24: v })} />
            <div className="aa-pers-sec">Listas</div>
            <Seg valor={prefs.densidade} opcoes={[["confortavel", "Confortáveis"], ["compacto", "Compactas"]]} aoMudar={(v) => mudar({ densidade: v })} />
            <div className="aa-pers-sec">Ao abrir o app</div>
            <Seg valor={prefs.telaInicial} opcoes={[["chat", "Conversa"], ["checklist", "Checklist"], ["ideias", "Ideias"]]} aoMudar={(v) => mudar({ telaInicial: v })} />
            <p className="aa-pers-nota">Fica guardado no seu login e vale em qualquer aparelho. O jeito de a Aurora responder continua o mesmo.</p>
            <button className="aa-pers-reset" onClick={restaurar}><RotateCcw size={16} /> Restaurar o padrão</button>
          </div>
        </div>
      </div>
    </div>
  );
}
