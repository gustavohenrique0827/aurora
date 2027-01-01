import { useEffect, useRef, useState } from "react";
import { usePrefs } from "../lib/preferencias";
import type { AuroraCoreMode } from "./auroraCoreStates";
import { criarRig, ESCALA, PAD, PIVO_CABECA, type Pose } from "./mascoteRig";

/** Estados da personagem: os da Aurora + os que mostram o que ela está fazendo por você. */
export type MascoteModo = AuroraCoreMode | "typing" | "writing" | "viewing" | "happy";

/**
 * Aurora, a mascote (pelúcia em pé, com fones e listras de luz). A arte é a imagem oficial recortada; a vida
 * vem de animação por cima: respira, flutua, pisca, mexe a boca ao falar, inclina para ouvir, olha o ponteiro, pula de
 * alegria. Nos tamanhos pequenos mostra só o rosto.
 */
const IMG = "/aurora-mascote-v2.webp";

export function AuroraMascote({ modo, size }: { modo: MascoteModo; size: number; cabeca?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { prefs } = usePrefs();
  // gestos: no automático ela troca sozinha de tempos em tempos (parada só respira)
  const GESTOS = ["parada"];
  const [gesto, setGesto] = useState("acena");
  useEffect(() => {
    if (size < 90) return;
    if (prefs.pose !== "auto") { setGesto(prefs.pose); return; }
    let i = 0, t: ReturnType<typeof setTimeout>;
    const prox = () => { setGesto(GESTOS[i % GESTOS.length]); i++; t = setTimeout(prox, 3000 + Math.random() * 1800); };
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

  // Esqueleto: a cabeça, os braços e a respiração são movidos por código sobre a própria imagem.
  const cv = useRef<HTMLCanvasElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const cab = useRef<HTMLDivElement>(null);
  const peito = useRef<HTMLSpanElement>(null);
  const [semGl, setSemGl] = useState(false);
  const est = useRef({ modo, gesto: "acena" });
  est.current.modo = modo; est.current.gesto = gesto;
  useEffect(() => {
    if (size < 90) return;
    const c = cv.current; if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(size * 0.764 * (ESCALA.WP / ESCALA.W) * dpr); c.height = Math.round(size * dpr);
    const r = criarRig(c, IMG, () => {});
    if (!r) { setSemGl(true); return; }
    let raf = 0, t0 = performance.now(), vivo = true;
    const k = size / ESCALA.H; // pixels da tela por pixel da arte
    const laco = (agora: number) => {
      if (!vivo) return;
      raf = requestAnimationFrame(laco);
      if (document.hidden) return;
      const t = (agora - t0) / 1000;
      const { modo: m, gesto: g } = est.current;
      const olhar = parseFloat(ref.current?.style.getPropertyValue("--olhar") || "0") || 0;
      const resp = Math.sin(t * 1.9);
      const p: Pose = { head: 2 * Math.sin(t * 0.8) + olhar * 8, hx: 0, hy: -3 * resp, armR: 5 * Math.sin(t * 1.5), armL: 4 * Math.sin(t * 1.2 + 1), breath: 1 + 0.012 * resp, sway: 0.7 * Math.sin(t * 0.7), lean: 8 * Math.sin(t * 0.9), bounce: 0 };
      const pulo = Math.abs(Math.sin(t * 4.4));
      if (m === "idle") {
        if (g === "acena") { p.armR = 28 * Math.sin(t * 6.8); p.head += 5 * Math.sin(t * 3.4); p.hx = 6 * Math.sin(t * 3.4); p.lean = 10 * Math.sin(t * 1.7); p.armL = 6 * Math.sin(t * 2.2); }
        else if (g === "danca") { p.armR = 24 * Math.sin(t * 4.4); p.armL = -22 * Math.sin(t * 4.4); p.head += 9 * Math.sin(t * 2.2); p.lean = 34 * Math.sin(t * 2.2); p.sway = 3 * Math.sin(t * 2.2); p.bounce = 10 * pulo; p.breath = 1 - 0.03 * pulo; }
        else if (g === "espia") { p.head = 12 * Math.sin(t * 0.9) + olhar * 8; p.hx = 10 * Math.sin(t * 0.9); p.armR = 12 * Math.sin(t * 2); p.lean = 14 * Math.sin(t * 0.9); }
        else if (g === "pula") { p.armR = 30 * Math.sin(t * 8.8); p.armL = -26 * Math.sin(t * 8.8); p.bounce = 26 * pulo; p.breath = 1 + 0.05 * (1 - pulo) - 0.03 * pulo; p.head += 4 * Math.sin(t * 4.4); }
        else if (g === "gira") { p.head = 10 * Math.sin(t * 1.8); p.armR = 20 * Math.sin(t * 3.6); p.armL = 18 * Math.sin(t * 3.6 + 2); p.lean = 40 * Math.sin(t * 1.8); p.sway = 4 * Math.sin(t * 1.8); p.bounce = 6 * pulo; }
        else if (g === "flutua") { p.armR = 14 * Math.sin(t * 2.2); p.armL = 12 * Math.sin(t * 2.2 + 1.5); p.head += 5 * Math.sin(t * 1.1); p.bounce = 8 + 8 * Math.sin(t * 1.4); p.lean = 14 * Math.sin(t * 1.1); }
      } else if (m === "listening") { p.head = 12 + 3 * Math.sin(t * 2); p.hx = -10; p.armR = 8 * Math.sin(t * 2.4); p.lean = -10 + 4 * Math.sin(t * 1.5); }
      else if (m === "thinking") { p.head = -10 + 3 * Math.sin(t * 1.4); p.hy -= 8; p.armR = -10 + 5 * Math.sin(t * 2); p.lean = 10 * Math.sin(t * 0.8); }
      else if (m === "analyzing" || m === "typing") { p.head = 5 * Math.sin(t * 5.5); p.hy += 5; p.armR = 12 * Math.sin(t * 8); p.armL = 12 * Math.sin(t * 8 + 2); p.lean = 5 * Math.sin(t * 4); }
      else if (m === "executing" || m === "writing") { p.head = 3 * Math.sin(t * 6); p.hy += 7; p.armR = 20 * Math.sin(t * 11); p.armL = 20 * Math.sin(t * 11 + 1.6); p.lean = 6 * Math.sin(t * 5.5); }
      else if (m === "speaking") { p.head = 5 * Math.sin(t * 5.2); p.hy -= 4 * Math.abs(Math.sin(t * 5.2)); p.armR = 16 * Math.sin(t * 3.1); p.armL = 8 * Math.sin(t * 3.1 + 1); p.lean = 12 * Math.sin(t * 1.6); }
      else if (m === "viewing") { p.head = -6 + 4 * Math.sin(t * 0.8); p.hx = 12; p.armR = 20 * Math.sin(t * 1.6) - 8; p.lean = 12 * Math.sin(t * 0.8); }
      else if (m === "happy" || m === "success") { p.armR = 34 * Math.sin(t * 9); p.armL = -28 * Math.sin(t * 9); p.head = 10 * Math.sin(t * 4.5); p.bounce = 24 * Math.abs(Math.sin(t * 4.5)); p.lean = 20 * Math.sin(t * 4.5); }
      else if (m === "error" || m === "warning") { p.head = -11 + 2 * Math.sin(t * 6); p.hy += 10; p.armR = -12; p.armL = 8; p.lean = -6; }
      // Aurora reta: em pé, sem inclinar o corpo; respira, pisca, mexe a cabeça de leve e balança os braços
      p.lean = 0; p.sway = 0; p.armL = 3 * Math.sin(t * 1.3); p.armR = 3 * Math.sin(t * 1.3 + 2.6); p.head *= 0.45; p.bounce *= 0.4;
      r.desenhar(p);
      if (rig.current) rig.current.style.transform = `translateY(${-p.bounce * k}px) rotate(${p.sway}deg) scale(${1 + (1 - p.breath) * 0.6}, ${p.breath})`;
      if (cab.current) cab.current.style.transform = `rotate(${p.head}deg) translate(${(p.hx + p.lean) * k}px, ${p.hy * k}px)`;
      if (peito.current) peito.current.style.translate = `${p.lean * 0.85 * k}px 0`;
    };
    raf = requestAnimationFrame(laco);
    return () => { vivo = false; cancelAnimationFrame(raf); r.destruir(); };
  }, [size]);

  if (size < 90) {
    return (
      <div className={`am-mini am-${modo}`} style={{ width: size, height: size }} role="img" aria-label="Aurora">
        <img src={IMG} alt="" draggable={false} style={{ width: size * 1.2, left: -size * 0.1, top: size * 0.18 }} />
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
        <div ref={rig} className="am-rig">
        {semGl ? <img className="am-img" src={IMG} alt="" draggable={false} /> : <canvas ref={cv} className="am-img am-cv" style={{ width: `${(ESCALA.WP / ESCALA.W) * 100}%`, left: `${-(PAD / ESCALA.W) * 100}%` }} />}
        <div ref={cab} className="am-cab" style={{ transformOrigin: `${PIVO_CABECA.x * 100}% ${PIVO_CABECA.y * 100}%` }}>
        <i className="am-bochecha esq" /><i className="am-bochecha dir" />
        {/* piscada / olhos felizes por cima da arte */}
        <i className={`am-pal esq${feliz ? " feliz" : ""}`} /><i className={`am-pal dir${feliz ? " feliz" : ""}`} />
        {/* boca */}
        <i className={`am-boca${fala ? " fala" : feliz ? " riso" : ouve ? " o" : ""}`}><b /></i>
        </div>
        <span ref={peito} className="am-peito" style={{ fontSize: Math.min(0.049, 0.141 / (Math.max(1, prefs.nome.length) * 0.56)) * size }}>{prefs.nome}</span>
        </div>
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
