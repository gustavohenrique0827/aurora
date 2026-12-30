import type { AuroraCoreMode } from "./auroraCoreStates";

/** Estados da personagem: os da Aurora + os que mostram o que ela está fazendo por você. */
export type MascoteModo = AuroraCoreMode | "typing" | "writing" | "viewing" | "happy";

/** Aurora holograma em 2D: usada nos tamanhos pequenos e quando o aparelho não tem WebGL. */
export function AuroraMascote({ modo, size }: { modo: MascoteModo; size: number; cabeca?: boolean }) {
  const feliz = modo === "happy" || modo === "success";
  const erro = modo === "error" || modo === "warning";
  const fala = modo === "speaking" || modo === "listening";
  const cor = erro ? "#ff6b8a" : "#7ce8ff";
  return (
    <svg className={`ap ap-${modo}`} viewBox="0 0 100 100" width={size} height={size} role="img" aria-label="Aurora">
      <defs>
        <linearGradient id="ap-hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5eead4" /><stop offset=".5" stopColor="#a78bfa" /><stop offset="1" stopColor="#f472b6" /></linearGradient>
        <radialGradient id="ap-fundo" cx="50%" cy="45%" r="60%"><stop offset="0" stopColor="#3b2a78" /><stop offset="1" stopColor="#140d2a" /></radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#ap-fundo)" />
      <circle className="ap-anel" cx="50" cy="50" r="45" fill="none" stroke="#8b7bff" strokeOpacity=".55" strokeWidth="1.4" strokeDasharray="2 4" />
      <path d="M26 52 C22 30 34 14 50 14 C66 14 78 30 74 52 C78 66 76 82 70 92 L30 92 C24 82 22 66 26 52Z" fill="none" stroke="url(#ap-hair)" strokeWidth="3.4" strokeLinecap="round" opacity=".9" />
      <ellipse cx="50" cy="50" rx="19" ry="25" fill="none" stroke={cor} strokeOpacity=".5" strokeWidth="1.4" />
      <path d="M50 20 l3 5 -3 6 -3 -6z" fill="#5eead4" className="ap-joia" />
      <g className="ap-olhos" stroke={cor} strokeWidth="2.2" strokeLinecap="round" fill="none">
        {feliz ? <><path d="M35 46 Q40 41 45 46" /><path d="M55 46 Q60 41 65 46" /></>
          : <><path d="M35 47 Q41 42 46 46 L49 44" /><path d="M65 47 Q59 42 54 46 L51 44" /><circle cx="41" cy="47" r="1.8" fill="#fff" stroke="none" /><circle cx="59" cy="47" r="1.8" fill="#fff" stroke="none" /></>}
      </g>
      {fala || feliz ? <ellipse cx="50" cy="66" rx="5.5" ry={feliz ? 4 : 3} fill="#ff4f9a" fillOpacity=".7" stroke="#ff7cc4" strokeWidth="1.6" />
        : <path d={erro ? "M43 68 Q50 63 57 68" : "M43 65 Q50 70 57 65"} fill="none" stroke="#ff7cc4" strokeWidth="2.2" strokeLinecap="round" />}
    </svg>
  );
}
