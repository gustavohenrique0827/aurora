import { Check, RotateCcw, X } from "lucide-react";
import { AuroraMascote } from "./AuroraMascote";
import { CORES, POSES, usePrefs } from "../lib/preferencias";

/** Janela para deixar a Aurora do seu jeito: nome, subtítulo, pose e cor. Tudo vale na hora, no app inteiro. */
export default function Personalizar({ onClose }: { onClose: () => void }) {
  const { prefs, mudar, restaurar } = usePrefs();
  return (
    <div className="aa-modal" role="dialog" aria-label="Personalizar a Aurora" onClick={onClose}>
      <div className="aa-modal-in" onClick={(e) => e.stopPropagation()}>
        <header><h3>Personalizar</h3><button onClick={onClose} aria-label="Fechar"><X size={22} /></button></header>
        <div className="aa-pers">
          <div className="aa-pers-prev"><div className="aa-avatar" style={{ width: 220, height: 220 }}><AuroraMascote modo="idle" size={220} /></div></div>
          <div className="aa-pers-form">
            <label>Nome<input value={prefs.nome} maxLength={14} onChange={(e) => mudar({ nome: e.target.value })} placeholder="Aurora" /></label>
            <label>Subtítulo<input value={prefs.subtitulo} maxLength={32} onChange={(e) => mudar({ subtitulo: e.target.value })} placeholder="Inteligência Comercial" /></label>
            <div className="aa-pers-sec">Cor</div>
            <div className="aa-cores">{CORES.map((c) => (
              <button key={c.id} className={prefs.cor === c.id ? "on" : ""} style={{ background: c.cor }} aria-label={c.nome} title={c.nome} onClick={() => mudar({ cor: c.id })}>{prefs.cor === c.id && <Check size={18} />}</button>
            ))}</div>
            <div className="aa-pers-sec">Pose</div>
            <div className="aa-poses">{POSES.map((p) => (
              <button key={p.id} className={prefs.pose === p.id ? "on" : ""} onClick={() => mudar({ pose: p.id })} title={p.dica}>{p.nome}</button>
            ))}</div>
            <p className="aa-pers-nota">O nome aparece no app inteiro e no peito da mascote. O jeito de a Aurora responder continua o mesmo.</p>
            <button className="aa-pers-reset" onClick={restaurar}><RotateCcw size={16} /> Restaurar o padrão</button>
          </div>
        </div>
      </div>
    </div>
  );
}
