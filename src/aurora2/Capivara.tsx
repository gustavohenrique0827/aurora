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
export function CapivaraPequena({ estado = "assistente", tamanho = 32 }: { estado?: Estado; tamanho?: number }) {
  const e = PEQ.has(estado) ? estado : "assistente";
  return <img src={`/capivara-${e}.png`} width={tamanho} height={tamanho} alt="" style={{ borderRadius: "50%", display: "block", objectFit: "cover" }} />;
}
