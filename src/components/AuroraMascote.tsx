import type { AuroraCoreMode } from "./auroraCoreStates";

/** Estados da personagem: os da Aurora + os que mostram o que ela está fazendo por você. */
export type MascoteModo = AuroraCoreMode | "typing" | "writing" | "viewing" | "happy";

/** Aurora em 2D (bloquinhos): usada nos tamanhos pequenos e quando o aparelho não tem WebGL. */
export function AuroraMascote({ modo, size, cabeca }: { modo: MascoteModo; size: number; cabeca?: boolean }) {
  const soCabeca = cabeca ?? size <= 80;
  const feliz = modo === "happy" || modo === "success";
  const triste = modo === "error" || modo === "warning";
  const fala = modo === "speaking" || modo === "listening";
  const roxo = "#8b5cf6", escuro = "#5a36b3";
  const bocaB = (x: number, y: number) => <rect key={`${x}${y}`} x={x} y={y} width="5" height="4" fill="#1b0f33" />;
  return (
    <svg className={`ap ap-${modo}`} viewBox={soCabeca ? "14 -14 92 80" : "-2 -16 124 112"} width={size} height={soCabeca ? size : size * 0.9} role="img" aria-label="Aurora" shapeRendering="crispEdges">
      {!soCabeca && <ellipse cx="60" cy="92" rx="38" ry="3.5" fill="#000" opacity=".25" />}
      <g className="ap-corpo">
        {!soCabeca && <>
          <rect x="0" y="20" width="20" height="20" fill={roxo} /><rect x="100" y="20" width="20" height="20" fill={roxo} />
          {[20, 40, 70, 90].map((x) => <rect key={x} x={x} y="60" width="10" height="21" fill={escuro} />)}
        </>}
        <rect x="20" y="0" width="80" height="60" fill={roxo} />
        <rect x="20" y="0" width="80" height="5" fill="#b39bff" />
        {!soCabeca && <><rect x="20" y="46" width="80" height="5" fill="#5eead4" /><rect x="20" y="52" width="80" height="5" fill="#a78bfa" /></>}
        {/* laço */}
        <g><rect x="70" y="-12" width="14" height="13" fill="#f472b6" /><rect x="88" y="-12" width="14" height="13" fill="#f472b6" /><rect x="82" y="-8" width="8" height="8" fill="#5eead4" /></g>
        {/* rosto */}
        <g className="ap-olhos">
          {feliz ? <><rect x="30" y="10" width="11" height="4" fill="#1b0f33" /><rect x="30" y="14" width="3" height="4" fill="#1b0f33" /><rect x="38" y="14" width="3" height="4" fill="#1b0f33" />
                    <rect x="79" y="10" width="11" height="4" fill="#1b0f33" /><rect x="79" y="14" width="3" height="4" fill="#1b0f33" /><rect x="87" y="14" width="3" height="4" fill="#1b0f33" /></>
          : <><rect x="30" y="10" width="11" height="13" fill="#1b0f33" /><rect x="36" y="11" width="4" height="4" fill="#fff" /><rect x="26" y="8" width="7" height="2" fill="#1b0f33" />
              <rect x="79" y="10" width="11" height="13" fill="#1b0f33" /><rect x="85" y="11" width="4" height="4" fill="#fff" /><rect x="87" y="8" width="7" height="2" fill="#1b0f33" /></>}
        </g>
        <rect x="21" y="25" width="15" height="8" fill="#ff8fc2" /><rect x="84" y="25" width="15" height="8" fill="#ff8fc2" />
        {fala || feliz ? <g><rect x="52" y="30" width="16" height={feliz ? 11 : 9} fill="#4a1030" /><rect x="56" y={feliz ? 37 : 35} width="8" height="4" fill="#ff6f9c" /></g>
          : triste ? <>{bocaB(51, 36)}{bocaB(57, 32)}{bocaB(63, 36)}</>
          : <>{bocaB(51, 30)}{bocaB(57, 34)}{bocaB(63, 30)}</>}
      </g>
    </svg>
  );
}
