import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { MascoteModo } from "./AuroraMascote";
import { AuroraMascote } from "./AuroraMascote";

/**
 * Aurora em 3D de verdade (three.js): personagem de pelúcia lilás, feminina, modelada com luz e volume.
 * Cada estado muda postura, olhar, boca e braços; ela segue o ponteiro com a cabeça e o olhar.
 * Se o aparelho não tiver WebGL, cai no desenho 2D.
 */
export function AuroraMascote3D({ modo, size }: { modo: MascoteModo; size: number }) {
  const caixa = useRef<HTMLDivElement>(null);
  const modoRef = useRef<MascoteModo>(modo);
  modoRef.current = modo;
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    const host = caixa.current; if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }); }
    catch { setFalhou(true); return; }
    const L = size, A = Math.round(size * 1.18);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(L, A);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    const cena = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    cena.environmentIntensity = 0.75;
    const cam = new THREE.PerspectiveCamera(30, L / A, 0.1, 50);
    cam.position.set(0, -0.05, 10.4); cam.lookAt(0, -0.22, 0);

    const luzPrincipal = new THREE.DirectionalLight(0xfff1e8, 2.1); luzPrincipal.position.set(2.5, 4, 5); cena.add(luzPrincipal);
    const luzRoxa = new THREE.DirectionalLight(0xa78bfa, 2.4); luzRoxa.position.set(-4, 2, -3); cena.add(luzRoxa);
    const luzRosa = new THREE.PointLight(0xf472b6, 14, 12); luzRosa.position.set(-2.5, -1.5, 3); cena.add(luzRosa);
    cena.add(new THREE.HemisphereLight(0xe9defc, 0x5b3fb0, 0.7));

    const felpudo = (cor: number) => new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.92, metalness: 0, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xf3ecff) });
    const lilas = felpudo(0xb7a0f4), lilasEsc = felpudo(0x9d82ea);
    const pele = new THREE.MeshPhysicalMaterial({ color: 0xffdfcc, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    const escuro = new THREE.MeshStandardMaterial({ color: 0x24133d, roughness: 0.25, metalness: 0.1 });
    const branco = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const rosa = new THREE.MeshStandardMaterial({ color: 0xff9db8, roughness: 0.9, transparent: true, opacity: 0.8 });
    const esfera = (r: number, mat: THREE.Material, esc: [number, number, number], pos: [number, number, number]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), mat); m.scale.set(...esc); m.position.set(...pos); return m;
    };

    const raiz = new THREE.Group(); cena.add(raiz);
    const corpo = esfera(1, lilas, [0.95, 1.12, 0.85], [0, -1.18, 0]); raiz.add(corpo);
    const barriga = esfera(0.62, felpudo(0xe5d9ff), [1, 1.05, 0.5], [0, -1.22, 0.58]); raiz.add(barriga);
    const pesE = esfera(0.34, lilasEsc, [1.1, 0.75, 1.15], [-0.45, -2.22, 0.2]); const pesD = esfera(0.34, lilasEsc, [1.1, 0.75, 1.15], [0.45, -2.22, 0.2]); raiz.add(pesE, pesD);

    // cachecol de aurora (cores por posição)
    const cachecol = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.17, 24, 64), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    { const pos = cachecol.geometry.attributes.position; const cores = new Float32Array(pos.count * 3); const c = new THREE.Color();
      const paleta = [new THREE.Color(0x5eead4), new THREE.Color(0xa78bfa), new THREE.Color(0xf472b6)];
      for (let i = 0; i < pos.count; i++) { const t = (Math.atan2(pos.getY(i), pos.getX(i)) + Math.PI) / (2 * Math.PI); const k = t * 3; const a = Math.floor(k) % 3; c.copy(paleta[a]).lerp(paleta[(a + 1) % 3], k - Math.floor(k)); cores.set([c.r, c.g, c.b], i * 3); }
      cachecol.geometry.setAttribute("color", new THREE.BufferAttribute(cores, 3)); }
    cachecol.rotation.x = Math.PI / 2 - 0.12; cachecol.position.set(0, -0.28, 0.08); cachecol.scale.set(1.06, 1, 0.95); raiz.add(cachecol);

    // braços
    const bracoE = new THREE.Group(); bracoE.position.set(-0.98, -0.72, 0.12);
    const mE = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.62, 12, 24), lilas); mE.position.set(-0.06, -0.38, 0); mE.rotation.z = 0.16; bracoE.add(mE); raiz.add(bracoE);
    const bracoD = new THREE.Group(); bracoD.position.set(0.98, -0.72, 0.12);
    const mD = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.62, 12, 24), lilas); mD.position.set(0.06, -0.38, 0); mD.rotation.z = -0.16; bracoD.add(mD); raiz.add(bracoD);

    // cabeça
    const cabeca = new THREE.Group(); cabeca.position.set(0, 0.62, 0); raiz.add(cabeca);
    cabeca.add(esfera(1.06, lilas, [1.16, 1.02, 1.0], [0, 0, 0]));
    const orelhaE = esfera(0.36, lilasEsc, [1, 1, 0.7], [-0.86, 0.86, -0.05]), orelhaD = esfera(0.36, lilasEsc, [1, 1, 0.7], [0.86, 0.86, -0.05]);
    cabeca.add(orelhaE, orelhaD, esfera(0.2, felpudo(0xf3c6e8), [1, 1, 0.5], [-0.86, 0.86, 0.17]), esfera(0.2, felpudo(0xf3c6e8), [1, 1, 0.5], [0.86, 0.86, 0.17]));
    cabeca.add(esfera(0.8, pele, [1.0, 0.9, 0.42], [0, -0.05, 0.78]));
    cabeca.add(esfera(0.1, rosa, [1.3, 0.85, 0.3], [-0.5, -0.3, 1.04]), esfera(0.1, rosa, [1.3, 0.85, 0.3], [0.5, -0.3, 1.04]));

    // olhos
    const olhos: THREE.Group[] = [];
    const arcosFeliz: THREE.Mesh[] = [];
    for (const x of [-0.29, 0.29]) {
      const g = new THREE.Group(); g.position.set(x, 0.02, 1.07);
      g.add(esfera(0.108, escuro, [1, 1.28, 0.55], [0, 0, 0]));
      g.add(esfera(0.034, branco, [1, 1, 1], [0.035, 0.05, 0.07]), esfera(0.016, branco, [1, 1, 1], [-0.03, -0.045, 0.07]));
      cabeca.add(g); olhos.push(g);
      const arco = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 10, 24, Math.PI), escuro); arco.position.set(x, 0.02, 1.08); arco.visible = false; cabeca.add(arco); arcosFeliz.push(arco);
      const cilios = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.02), escuro); cilios.position.set(x + Math.sign(x) * 0.11, 0.17, 1.08); cilios.rotation.z = -Math.sign(x) * 0.5; cabeca.add(cilios);
    }
    const sobrancelhas = [-0.29, 0.29].map((x) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.02), felpudo(0x7a5aa8)); b.position.set(x, 0.3, 1.06); b.visible = false; cabeca.add(b); return b; });

    // boca
    const sorriso = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.024, 10, 28, Math.PI), escuro); sorriso.rotation.z = Math.PI; sorriso.position.set(0, -0.2, 1.1); cabeca.add(sorriso);
    const bocaAberta = new THREE.Group(); bocaAberta.position.set(0, -0.27, 1.08);
    bocaAberta.add(esfera(0.14, new THREE.MeshStandardMaterial({ color: 0x6b1f3d, roughness: 0.4 }), [1, 1, 0.4], [0, 0, 0]), esfera(0.07, new THREE.MeshStandardMaterial({ color: 0xff8aa6, roughness: 0.5 }), [1.3, 0.6, 0.4], [0, -0.07, 0.03]));
    bocaAberta.visible = false; cabeca.add(bocaAberta);

    // laço de aurora
    const laco = new THREE.Group(); laco.position.set(0.74, 1.0, 0.42); laco.rotation.z = -0.35; cabeca.add(laco);
    const matLaco = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5, emissive: 0x7a1f55, emissiveIntensity: 0.25 });
    const asaE = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 24), matLaco); asaE.rotation.z = -Math.PI / 2; asaE.position.x = -0.24;
    const asaD = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 24), matLaco); asaD.rotation.z = Math.PI / 2; asaD.position.x = 0.24;
    laco.add(asaE, asaD, esfera(0.12, new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.4 }), [1, 1, 1], [0, 0, 0.04]));

    // bolinhas de pensamento
    const pensa = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06 + i * 0.045, 16, 12), new THREE.MeshBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0 })); m.position.set(1.5 + i * 0.28, 1.95 + i * 0.3, 0.5); raiz.add(m); return m; });

    // ponteiro
    const alvo = { x: 0, y: 0 };
    const mover = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      alvo.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 500));
      alvo.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.35)) / 500));
    };
    window.addEventListener("pointermove", mover, { passive: true });

    const relogio = new THREE.Clock();
    let raf = 0, piscaEm = 2.5, piscando = 0;
    const suave = (a: number, b: number, k = 0.12) => a + (b - a) * k;
    const reduzir = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const t = relogio.getElapsedTime(); const m = modoRef.current;
      const feliz = m === "happy" || m === "success";
      const pensando = m === "thinking" || m === "analyzing" || m === "executing";
      const baixo = m === "typing" || m === "writing";
      const dir = m === "viewing";

      // alvo da cabeça
      let ry = alvo.x * 0.45, rx = alvo.y * 0.22, rz = Math.sin(t * 0.7) * 0.02;
      if (pensando) { ry = 0.32; rx = -0.16; rz = 0.05; }
      else if (baixo) { ry = 0; rx = 0.2; rz = Math.sin(t * 1.3) * 0.03; }
      else if (dir) { ry = 0.55; rx = 0.02; }
      else if (m === "listening") { rz = Math.sin(t * 1.4) * 0.12; rx = -0.04; }
      else if (m === "speaking") { rz = Math.sin(t * 2.2) * 0.05; rx = Math.sin(t * 3.1) * 0.04; }
      else if (m === "error" || m === "warning") { rx = 0.12; rz = 0.07; }
      cabeca.rotation.y = suave(cabeca.rotation.y, ry); cabeca.rotation.x = suave(cabeca.rotation.x, rx); cabeca.rotation.z = suave(cabeca.rotation.z, rz);

      // respiração, balanço e pulo de alegria
      const pulo = feliz ? Math.abs(Math.sin(t * 7)) * 0.22 : 0;
      raiz.position.y = reduzir ? 0 : Math.sin(t * 1.7) * 0.045 + pulo;
      raiz.rotation.y = suave(raiz.rotation.y, alvo.x * 0.18);
      const resp = 1 + Math.sin(t * 1.7) * 0.012; corpo.scale.set(0.95 * resp, 1.12 * resp, 0.85 * resp);
      laco.rotation.z = -0.35 + Math.sin(t * 1.9) * 0.05;
      orelhaE.rotation.z = Math.sin(t * 2.2) * 0.07; orelhaD.rotation.z = -Math.sin(t * 2.2) * 0.07;

      // braço direito: aceno periódico, ou animado conforme o estado
      const ciclo = t % 9;
      let aD = 0;
      if (feliz) aD = 2.6 + Math.sin(t * 11) * 0.35;
      else if (m === "speaking") aD = 0.5 + Math.sin(t * 3.4) * 0.22;
      else if (m === "writing") aD = 1.0 + Math.sin(t * 13) * 0.07;
      else if (ciclo > 6.6 && ciclo < 8.4 && m === "idle") aD = 2.5 + Math.sin((ciclo - 6.6) * 10) * 0.4;
      else if (pensando) aD = 1.7;
      bracoD.rotation.z = suave(bracoD.rotation.z, -aD, 0.14);
      bracoE.rotation.z = suave(bracoE.rotation.z, m === "listening" ? 0.35 : Math.sin(t * 1.7) * 0.03, 0.1);

      // olhar
      const ox = pensando ? 0.04 : dir ? 0.05 : baixo ? 0 : alvo.x * 0.035;
      const oy = pensando ? 0.05 : baixo ? -0.06 : dir ? 0 : -alvo.y * 0.03;
      olhos.forEach((g, i) => {
        g.visible = !feliz; arcosFeliz[i].visible = feliz;
        g.children[0].position.x = suave(g.children[0].position.x, ox); g.children[0].position.y = suave(g.children[0].position.y, oy);
        g.children[1].position.x = 0.035 + g.children[0].position.x; g.children[1].position.y = 0.05 + g.children[0].position.y;
        g.children[2].position.x = -0.03 + g.children[0].position.x; g.children[2].position.y = -0.045 + g.children[0].position.y;
        const alta = m === "listening" ? 1.14 : 1;
        g.scale.y = suave(g.scale.y, (piscando > 0 ? 0.08 : 1) * alta, 0.45);
      });
      if (t > piscaEm) { piscando = 0.13; piscaEm = t + 2.4 + Math.random() * 3; }
      if (piscando > 0) piscando -= relogio.getDelta() * 0 + 0.016;
      sobrancelhas.forEach((b, i) => { b.visible = m === "error" || m === "warning" || pensando; b.rotation.z = (m === "error" || m === "warning") ? (i === 0 ? -0.35 : 0.35) : (i === 1 ? 0.25 : 0); b.position.y = pensando && i === 1 ? 0.36 : 0.3; });

      // boca
      const fala = m === "speaking";
      const abre = fala || feliz || m === "listening" || pensando;
      bocaAberta.visible = abre; sorriso.visible = !abre;
      if (abre) { const k = fala ? 0.35 + Math.abs(Math.sin(t * 13) * Math.sin(t * 5.3)) * 0.9 : feliz ? 1.1 : pensando ? 0.3 : 0.55; bocaAberta.scale.set(feliz ? 1.5 : 1 - (fala ? 0.1 : 0), k, 1); }
      sorriso.rotation.z = (m === "error" || m === "warning") ? 0 : Math.PI;
      sorriso.position.y = (m === "error" || m === "warning") ? -0.3 : -0.2;

      // pensamento
      pensa.forEach((b, i) => { (b.material as THREE.MeshBasicMaterial).opacity = pensando ? 0.35 + 0.65 * Math.max(0, Math.sin(t * 3.2 - i * 0.9)) : 0; });
      renderer.render(cena, cam);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf); window.removeEventListener("pointermove", mover);
      cena.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.geometry) mesh.geometry.dispose(); });
      renderer.dispose(); pmrem.dispose(); renderer.domElement.remove();
    };
  }, [size]);

  if (falhou) return <AuroraMascote modo={modo} size={size} />;
  return <div ref={caixa} style={{ width: size, height: Math.round(size * 1.18) }} aria-label="Aurora" role="img" />;
}
