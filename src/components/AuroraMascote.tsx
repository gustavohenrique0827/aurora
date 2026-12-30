import { useEffect, useId, useRef } from "react";
import type { AuroraCoreMode } from "./auroraCoreStates";

/** Estados da personagem: os da Aurora + os que mostram o que ela está fazendo por você. */
export type MascoteModo = AuroraCoreMode | "typing" | "writing" | "viewing" | "happy";

/**
 * Aurora, a personagem: uma criatura fofa e feminina, de pelúcia lilás com um laço e um cachecol de aurora boreal.
 * Desenho original em SVG (sem imagem), com expressão por estado: pisca, acena, ouve, pensa, fala, observa você
 * digitar, escreve, olha a tela do SPY e acompanha o ponteiro com os olhos.
 */
export function AuroraMascote({ modo, size, cabeca }: { modo: MascoteModo; size: number; cabeca?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const soCabeca = cabeca ?? size <= 80;

  // Os olhos seguem o ponteiro (só nas versões grandes, para não pesar).
  useEffect(() => {
    if (size < 90) return;
    const mover = (e: PointerEvent) => {
      const el = ref.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 420));
      const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.4)) / 420));
      el.style.setProperty("--olho-x", `${(dx * 3.2).toFixed(2)}px`);
      el.style.setProperty("--olho-y", `${(dy * 2.4).toFixed(2)}px`);
    };
    window.addEventListener("pointermove", mover, { passive: true });
    return () => window.removeEventListener("pointermove", mover);
  }, [size]);

  const g = (n: string) => `url(#${n}-${uid})`;
  const falando = modo === "speaking";
  const boca =
    falando ? <g className="am-boca-fala"><ellipse cx="100" cy="118" rx="9" ry="7" fill="#7a2742" /><ellipse cx="100" cy="122" rx="5" ry="3" fill="#ff8aa6" /></g>
    : modo === "thinking" || modo === "analyzing" || modo === "executing" ? <ellipse cx="104" cy="118" rx="4" ry="3.4" fill="#7a2742" />
    : modo === "listening" ? <ellipse cx="100" cy="118" rx="5" ry="4.6" fill="#7a2742" />
    : modo === "error" || modo === "warning" ? <path d="M90 121 Q100 114 110 121" fill="none" stroke="#7a2742" strokeWidth="3" strokeLinecap="round" />
    : modo === "happy" || modo === "success" ? <g><path d="M86 112 Q100 134 114 112 Z" fill="#7a2742" /><path d="M93 121 Q100 127 107 121 Q100 118 93 121Z" fill="#ff8aa6" /></g>
    : <path d="M89 114 Q100 126 111 114" fill="none" stroke="#7a2742" strokeWidth="3.2" strokeLinecap="round" />;

  // direção do olhar por estado
  const olhar =
    modo === "thinking" || modo === "analyzing" || modo === "executing" ? "translate(5px,-5px)"
    : modo === "typing" || modo === "writing" ? "translate(-1px,6px)"
    : modo === "viewing" ? "translate(7px,1px)"
    : "translate(var(--olho-x,0px), var(--olho-y,0px))";
  const feliz = modo === "happy" || modo === "success";

  const olho = (cx: number) => feliz
    ? <path d={`M${cx - 8} 92 Q${cx} 80 ${cx + 8} 92`} fill="none" stroke="#2a1840" strokeWidth="3.4" strokeLinecap="round" />
    : (
      <g className="am-olho">
        <g style={{ transform: olhar, transition: "transform .35s cubic-bezier(.2,.8,.2,1)" }}>
          <ellipse cx={cx} cy="90" rx="7.4" ry={modo === "listening" ? 10.4 : 9} fill="#2a1840" />
          <circle cx={cx + 2.4} cy="86.4" r="2.8" fill="#fff" /><circle cx={cx - 2.4} cy="94" r="1.3" fill="#fff" opacity=".8" />
        </g>
      </g>
    );

  const sobrancelha = modo === "error" || modo === "warning"
    ? <><path d="M71 76 L90 71" stroke="#6b4a8a" strokeWidth="2.6" strokeLinecap="round" /><path d="M129 76 L110 71" stroke="#6b4a8a" strokeWidth="2.6" strokeLinecap="round" /></>
    : modo === "thinking" || modo === "analyzing" ? <path d="M110 71 Q119 66 128 72" fill="none" stroke="#6b4a8a" strokeWidth="2.6" strokeLinecap="round" />
    : null;

  return (
    <svg ref={ref} className={`am am-${modo}${soCabeca ? " am-cabeca" : ""}`} viewBox={soCabeca ? "28 18 144 140" : "0 0 200 232"} width={size} height={soCabeca ? size : size * 1.16} role="img" aria-label="Aurora" preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id={`pelo-${uid}`} cx="40%" cy="28%" r="85%"><stop offset="0" stopColor="#e7dcff" /><stop offset=".55" stopColor="#c4aef8" /><stop offset="1" stopColor="#9a7bea" /></radialGradient>
        <radialGradient id={`pele-${uid}`} cx="50%" cy="38%" r="70%"><stop offset="0" stopColor="#fff1e4" /><stop offset="1" stopColor="#ffd9c4" /></radialGradient>
        <linearGradient id={`aurora-${uid}`} x1="0" x2="1"><stop offset="0" stopColor="#5eead4" /><stop offset=".5" stopColor="#a78bfa" /><stop offset="1" stopColor="#f472b6" /></linearGradient>
        <filter id={`fofo-${uid}`} x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="r" /><feDisplacementMap in="SourceGraphic" in2="r" scale="3.2" /></filter>
      </defs>

      {!soCabeca && <ellipse className="am-sombra" cx="100" cy="222" rx="52" ry="7" fill="#000" opacity=".28" />}
      <g className="am-flutua">
        {!soCabeca && (
          <g filter={size >= 90 ? `url(#fofo-${uid})` : undefined}>
            {/* corpo */}
            <path d="M52 150 C44 188 54 216 80 220 L120 220 C146 216 156 188 148 150 Z" fill={g("pelo")} />
            <ellipse cx="78" cy="218" rx="17" ry="9" fill="#b49cf3" /><ellipse cx="122" cy="218" rx="17" ry="9" fill="#b49cf3" />
            {/* braço esquerdo (parado) */}
            <path d="M54 158 C36 172 34 196 44 204 C52 208 58 196 60 182 Z" fill={g("pelo")} />
          </g>
        )}
        {!soCabeca && (
          <g className="am-braco" style={{ transformOrigin: "146px 160px" }} filter={size >= 90 ? `url(#fofo-${uid})` : undefined}>
            <path d="M144 158 C164 150 176 128 168 112 C160 104 150 114 150 128 C148 140 142 148 138 154 Z" fill={g("pelo")} />
          </g>
        )}
        {/* cachecol de aurora */}
        {!soCabeca && <path d="M58 146 Q100 168 142 146 L146 160 Q100 184 54 160 Z" fill={g("aurora")} opacity=".95" />}
        {/* capuz / cabeça */}
        <g filter={size >= 90 ? `url(#fofo-${uid})` : undefined}>
          <circle cx="62" cy="40" r="15" fill="#b49cf3" /><circle cx="138" cy="40" r="15" fill="#b49cf3" />
          <circle cx="62" cy="41" r="8" fill="#f3c6e8" /><circle cx="138" cy="41" r="8" fill="#f3c6e8" />
          <ellipse cx="100" cy="92" rx="68" ry="64" fill={g("pelo")} />
        </g>
        {/* laço */}
        <g className="am-laco" transform="translate(128 46) rotate(14)">
          <path d="M0 0 L-20 -13 Q-26 0 -20 13 Z" fill={g("aurora")} /><path d="M0 0 L20 -13 Q26 0 20 13 Z" fill={g("aurora")} /><circle r="5.2" fill="#fff" opacity=".9" />
        </g>
        {/* rosto */}
        <ellipse cx="100" cy="96" rx="49" ry="43" fill={g("pele")} />
        <ellipse cx="68" cy="108" rx="9" ry="6" fill="#ff9db8" opacity=".55" className="am-bochecha" /><ellipse cx="132" cy="108" rx="9" ry="6" fill="#ff9db8" opacity=".55" className="am-bochecha" />
        {olho(80)}{olho(120)}
        {/* cílios */}
        {!feliz && <g stroke="#2a1840" strokeWidth="2.4" strokeLinecap="round"><path d="M72 83 L66 79" /><path d="M71 89 L64 88" /><path d="M128 83 L134 79" /><path d="M129 89 L136 88" /></g>}
        {sobrancelha}
        {boca}
        {/* acessórios do que ela está fazendo */}
        {modo === "thinking" && <g className="am-pensa" fill="#c4b5fd"><circle cx="160" cy="40" r="3.5" /><circle cx="170" cy="28" r="5" /><circle cx="184" cy="14" r="7.5" /></g>}
        {modo === "listening" && <g className="am-ouve" fill="none" stroke="#a78bfa" strokeWidth="3" strokeLinecap="round"><path d="M22 84 Q14 92 22 100" /><path d="M12 76 Q0 92 12 108" /><path d="M178 84 Q186 92 178 100" /><path d="M188 76 Q200 92 188 108" /></g>}
        {modo === "writing" && <g className="am-lapis" transform="translate(150 150) rotate(30)"><rect x="-3.5" y="-20" width="7" height="30" rx="2" fill="#f9c74f" /><path d="M-3.5 10 L0 17 L3.5 10Z" fill="#ffd9c4" /><rect x="-3.5" y="-22" width="7" height="5" rx="2" fill="#f472b6" /></g>}
        {modo === "viewing" && <g className="am-lupa" fill="none" stroke="#a78bfa" strokeWidth="4" strokeLinecap="round"><circle cx="164" cy="104" r="11" fill="rgba(196,181,253,.18)" /><path d="M172 112 L182 122" /></g>}
        {feliz && <g className="am-coracoes" fill="#f472b6"><path d="M34 54 c-5 -7 -14 0 -7 8 l7 6 7 -6 c7 -8 -2 -15 -7 -8z" transform="scale(.7) translate(14 20)" /><path d="M34 54 c-5 -7 -14 0 -7 8 l7 6 7 -6 c7 -8 -2 -15 -7 -8z" transform="translate(130 -12) scale(.9)" /></g>}
      </g>
    </svg>
  );
}
