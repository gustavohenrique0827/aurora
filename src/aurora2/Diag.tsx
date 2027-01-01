import { useEffect, useState } from "react";

/** Medição da tela para achar problemas de layout no aparelho: segure o nome "Aurora" no Início por 1 segundo. */
export function useDiag() {
  const [txt, setTxt] = useState<string | null>(null);
  const medir = () => {
    const sonda = document.createElement("div");
    sonda.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);visibility:hidden";
    document.body.appendChild(sonda);
    const cs = getComputedStyle(sonda);
    const env = `${cs.paddingTop}/${cs.paddingRight}/${cs.paddingBottom}/${cs.paddingLeft}`;
    sonda.remove();
    const r = (s: string) => { const e = document.querySelector(s) as HTMLElement | null; if (!e) return "—"; const b = e.getBoundingClientRect(); return `top ${Math.round(b.top)} bottom ${Math.round(b.bottom)} h ${Math.round(b.height)}`; };
    const vv = window.visualViewport;
    setTxt([
      `janela ${innerWidth}x${innerHeight}`, `tela ${screen.width}x${screen.height}`, `visualViewport ${vv ? `${Math.round(vv.width)}x${Math.round(vv.height)} off ${Math.round(vv.offsetTop)}` : "—"}`,
      `env top/dir/base/esq ${env}`, `standalone ${(navigator as any).standalone ? "sim" : "não"}`, `dpr ${devicePixelRatio}`,
      `.a2 ${r(".a2")}`, `.a2-frame ${r(".a2-frame")}`, `.a2-nav ${r(".a2-nav")}`, `.a2-screen ${r(".a2-screen")}`,
    ].join("\n"));
  };
  return { txt, medir, fechar: () => setTxt(null) };
}
export function DiagVista({ txt, fechar }: { txt: string; fechar: () => void }) {
  useEffect(() => { const t = setTimeout(fechar, 60000); return () => clearTimeout(t); }, [fechar]);
  return <><i style={{ position: "fixed", left: 0, right: 0, bottom: 0, height: 6, background: "#CBFF9C", zIndex: 99, pointerEvents: "none" }} /><i style={{ position: "fixed", left: 0, right: 0, top: 0, height: 6, background: "#FF4FD8", zIndex: 99, pointerEvents: "none" }} /><pre onClick={fechar} style={{ position: "absolute", left: 8, right: 8, top: 90, zIndex: 50, margin: 0, padding: 12, background: "#000c", color: "#CBFF9C", font: "12px/1.4 ui-monospace,monospace", borderRadius: 12, whiteSpace: "pre-wrap" }}>{"FAIXA VERDE = fim da tela do app (embaixo). ROSA = começo (em cima).\nToque aqui para fechar.\n\n" + txt}</pre></>;
}
