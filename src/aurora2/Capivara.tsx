import { useEffect, useRef } from "react";

/**
 * A capivara oficial da Aurora (modelo 3D em /capivara.html). Nunca redesenhada: só escolhemos a animação.
 * Estados do app → animação do modelo. Grande só em boas-vindas, login, voz e telas vazias; pequena é a imagem
 * recortada do próprio modelo (/capivara-<estado>.png), para não abrir um 3D por mensagem.
 */
export type Estado = "assistente" | "analisando" | "estrategica" | "resultado" | "alerta" | "inatividade" | "acenando" | "ouvindo" | "enviando" | "venda";
const ANIM: Record<Estado, string> = {
  assistente: "pronta", analisando: "analisando", estrategica: "estrategica", resultado: "resultado", alerta: "alerta",
  inatividade: "descansando", acenando: "acenando", ouvindo: "ouvindo", enviando: "enviando", venda: "venda",
};

export function CapivaraGrande({ estado, tamanho = 240 }: { estado: Estado; tamanho?: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const anim = ANIM[estado];
  // trocar de estado não recarrega o 3D: só muda o hash, que a página escuta
  useEffect(() => {
    const w = ref.current?.contentWindow;
    try { if (w && w.location.hash !== `#${anim}`) w.location.hash = anim; } catch { /* ainda carregando */ }
  }, [anim]);
  return (
    <div className="a2-cv" style={{ width: tamanho, height: tamanho }}>
      <iframe ref={ref} src={`/capivara.html?embed=1#${anim}`} title="Aurora, a capivara" />
    </div>
  );
}

const PEQ = new Set(["assistente", "analisando", "estrategica", "resultado", "alerta", "inatividade"]);
const LACO: Record<string, number> = { assistente: 3.6, analisando: 3, estrategica: 3.6, resultado: 2.2, alerta: 2.4, inatividade: 4.8 };
/** Capivara pequena animada: tira de 24 quadros tirada do próprio modelo 3D (funciona em qualquer aparelho, sem WebGL). Parada se o aparelho pedir menos movimento. */
export function CapivaraPequena({ estado = "assistente", tamanho = 32 }: { estado?: Estado; tamanho?: number }) {
  const e = PEQ.has(estado) ? estado : "assistente";
  return <span className="a2-spr" role="img" aria-label="Aurora" style={{ width: tamanho, height: tamanho, ["--w" as any]: `${tamanho}px`, ["--dur" as any]: `${LACO[e]}s`, backgroundImage: `url(/capivara-${e}-anim.webp)` }} />;
}
