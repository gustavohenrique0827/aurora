import { useEffect, useRef, useState } from "react";
import { usePrefs } from "../lib/preferencias";
import type { AuroraCoreMode } from "./auroraCoreStates";

/** Estados da personagem: os da Aurora + os que mostram o que ela está fazendo por você. */
export type MascoteModo = AuroraCoreMode | "typing" | "writing" | "viewing" | "happy";

/**
 * Aurora, a mascote (pelúcia com fones, listras de luz e o "A" no peito). A arte é a imagem oficial recortada; a vida
 * vem de animação por cima: respira, flutua, pisca, mexe a boca ao falar, inclina para ouvir, olha o ponteiro, pula de
 * alegria. Nos tamanhos pequenos mostra só o rosto.
 */
const IMG = "/aurora-mascote.webp";

export function AuroraMascote({ modo, size }: { modo: MascoteModo; size: number; cabeca?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { prefs } = usePrefs();
  // gestos: no automático ela troca sozinha de tempos em tempos (parada só respira)
  const GESTOS = ["acena", "danca", "espia", "pula", "gira", "flutua"];
  const [gesto, setGesto] = useState("acena");
  useEffect(() => {
    if (size < 90) return;
    if (prefs.pose !== "auto") { setGesto(prefs.pose); return; }
    let i = 0, t: ReturnType<typeof setTimeout>;
    const prox = () => { setGesto(GESTOS[i % GESTOS.length]); i++; t = setTimeout(prox, 4200 + Math.random() * 2400); };
    prox();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.pose, size]);

  // Ela inclina a cabeça na direção do ponteiro (só nas versões grandes).
  useEffect(() => {
    if (size < 90) return;
    const el = ref.current; if (!el) return;
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 500));
      el.style.setProperty("--olhar", dx.toFixed(3));
    };
    window.addEventListener("pointermove", mover, { passive: true });
    return () => window.removeEventListener("pointermove", mover);
  }, [size]);

  if (size < 90) {
    return (
      <div className={`am-mini am-${modo}`} style={{ width: size, height: size }} role="img" aria-label="Aurora">
        <img src={IMG} alt="" draggable={false} style={{ width: size * 1.293, left: 0, top: size * 0.077 }} />
      </div>
    );
  }

  const feliz = modo === "happy" || modo === "success";
  const fala = modo === "speaking";
  const ouve = modo === "listening";
  const pensa = modo === "thinking";
  const erro = modo === "error" || modo === "warning";
  const trabalha = modo === "executing" || modo === "writing";
  const analisa = modo === "analyzing" || modo === "typing";
  const holo = modo === "viewing";
  return (
    <div ref={ref} className={`am am-${modo} am-g-${gesto}`} style={{ width: size * 0.764, height: size }} role="img" aria-label="Aurora">
      <div className="am-halo" />
      <div className="am-corpo">
        <img className="am-img" src={IMG} alt="" draggable={false} />
        <i className="am-bochecha esq" /><i className="am-bochecha dir" />
        <span className="am-peito" style={{ fontSize: Math.min(0.049, 0.141 / (Math.max(1, prefs.nome.length) * 0.56)) * size }}>{prefs.nome}</span>
        {/* piscada / olhos felizes por cima da arte */}
        <i className={`am-pal esq${feliz ? " feliz" : ""}`} /><i className={`am-pal dir${feliz ? " feliz" : ""}`} />
        {/* boca */}
        <i className={`am-boca${fala ? " fala" : feliz ? " riso" : ouve ? " o" : ""}`}><b /></i>
        {pensa && <span className="am-pensa"><u /><u /><u /></span>}
        {ouve && <span className="am-ondas"><svg viewBox="0 0 40 60" width="40" height="60" fill="none" stroke="#c4b5fd" strokeWidth="3" strokeLinecap="round"><path d="M26 14 Q12 30 26 46" /><path d="M14 4 Q-6 30 14 56" /></svg></span>}
        {analisa && <span className="am-analisa" aria-hidden><i /><i /><i /><i /><b /></span>}
        {holo && <span className="am-holo" aria-hidden>
          <svg viewBox="0 0 140 110" width="100%" height="100%"><defs><linearGradient id="amh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a78bfa" stopOpacity=".55" /><stop offset="1" stopColor="#5b36b3" stopOpacity=".18" /></linearGradient></defs>
            <rect x="1.5" y="1.5" width="137" height="107" rx="10" fill="url(#amh)" stroke="#c4b5fd" strokeWidth="1.6" />
            <g fill="#e9e1ff">{[0, 1, 2, 3, 4].map((i) => <rect key={i} className="am-barra" style={{ animationDelay: `${i * 0.18}s` }} x={16 + i * 22} y="40" width="13" height="50" rx="3" />)}</g>
            <path className="am-linha" d="M12 34 L38 24 L62 30 L88 14 L126 20" fill="none" stroke="#5eead4" strokeWidth="2.4" strokeLinecap="round" />
            <rect x="12" y="10" width="40" height="5" rx="2.5" fill="#e9e1ff" opacity=".8" />
          </svg><b /></span>}
        {trabalha && <span className="am-note" aria-hidden>
          <svg viewBox="0 0 200 124" width="100%" height="100%">
            <rect x="26" y="4" width="148" height="86" rx="9" fill="#1d1238" stroke="#a78bfa" strokeWidth="2.4" />
            <path d="M100 26 L124 66 L112 66 L100 46 L88 66 L76 66 Z" fill="#c4b5fd" className="am-note-a" />
            <path d="M6 94 H194 L200 108 Q200 116 190 116 H10 Q0 116 0 108 Z" fill="#cdbdf6" stroke="#8b5cf6" strokeWidth="2" />
            <rect x="78" y="100" width="44" height="6" rx="3" fill="#8b5cf6" opacity=".55" />
          </svg>
          <em className="am-tecla"><u /><u /><u /><u /></em></span>}
        {feliz && <span className="am-coracoes"><em>♥</em><em>♥</em><em>♥</em></span>}
        {erro && <svg className="am-gota" viewBox="0 0 24 24" width="26" height="26"><path d="M12 2C12 2 5 10 5 15a7 7 0 0 0 14 0C19 10 12 2 12 2Z" fill="#7dd3fc" /></svg>}
      </div>
    </div>
  );
}
