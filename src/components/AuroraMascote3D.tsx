import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { MascoteModo } from "./AuroraMascote";
import { AuroraMascote } from "./AuroraMascote";

/**
 * Aurora em 3D, no mesmo estilo dos mascotes de bloquinhos: forma simples, cores chapadas (roxo aurora, laço rosa),
 * e a vida vem do movimento: mola, pulinho, balanço, piscada, olhar e braços que gesticulam conforme o estado.
 * Sem WebGL, cai no desenho 2D.
 */
const sen = Math.sin, cl = (x: number) => Math.max(0, Math.min(1, x));
const mola = (x: number) => { x = cl(x); return 1 + 2.9 * Math.pow(x - 1, 3) + 1.9 * Math.pow(x - 1, 2); };   // passa do ponto e volta
const acaso = (n: number) => { const x = sen(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// poses de conversa: [braço esq, braço dir, , , inclinação, giro, pulinho]
const POSES = [[.5, .5, 0, 0, 0, 0, 0], [-.2, 1.0, 0, 0, -.09, .18, 0], [1.0, -.2, 0, 0, .09, -.18, 0], [.15, .15, 0, 0, 0, 0, .8], [.95, .95, 0, 0, 0, 0, 1],
  [-.4, .55, 0, 0, .12, .1, 0], [.55, -.4, 0, 0, -.12, -.1, 0], [.1, 1.25, 0, 0, -.05, .3, .5]];
const pose = (n: number) => POSES[Math.floor(acaso(n * 3 + 1) * POSES.length)];

function montar() {
  const liso = (cor: string) => new THREE.MeshBasicMaterial({ color: cor, toneMapped: false });
  const faces = (base: string[]) => base.map(liso);
  const roxo = faces(["#7249d8", "#7b52e2", "#b39bff", "#5a36b3", "#8b5cf6", "#5a36b3"]);
  const rosa = faces(["#d9559f", "#e063a9", "#ffa6d2", "#b83f83", "#f472b6", "#b83f83"]);
  const caixa = (pai: THREE.Object3D, l: number, a: number, p: number, x: number, y: number, z: number, mat: THREE.Material | THREE.Material[] = roxo) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(l, a, p), mat); o.position.set(x, y, z); pai.add(o); return o;
  };
  const grupo = (pai: THREE.Object3D, x: number, y: number, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g); return g; };
  const escuro = liso("#1b0f33"), branco = liso("#ffffff"), blush = liso("#ff8fc2"), vinho = liso("#4a1030"), lingua = liso("#ff6f9c");

  const g = new THREE.Group(), tronco = grupo(g, 0, -2), corpo = grupo(tronco, 0, 3);
  caixa(corpo, 8, 6, 3.2, 0, 0, 0);
  // listras de aurora no peito
  caixa(corpo, 8.02, .5, .05, 0, -2.0, 1.62, liso("#5eead4")); caixa(corpo, 8.02, .5, .05, 0, -2.6, 1.62, liso("#a78bfa")); 
  // olhos (com brilho) e cílios
  const olhos = [-2.5, 2.5].map((x) => {
    const o = grupo(corpo, x, 1.5, 1.75);
    caixa(o, 1.1, 1.3, .3, 0, 0, 0, escuro);
    caixa(o, .42, .42, .1, .22, .3, .2, branco);
    caixa(o, .6, .22, .2, x < 0 ? -.75 : .75, .78, 0, escuro);   // cílio
    return o;
  });
  const bochechas = [-3.1, 3.1].map((x) => caixa(corpo, 1.5, .85, .1, x, -.2, 1.64, blush));
  // boca: sorriso em blocos, aberta (fala) ou franzida
  const sorriso = grupo(corpo, 0, .1, 1.66);
  [[-.9, .45], [0, 0], [.9, .45]].forEach(([x, y]) => caixa(sorriso, .8, .45, .15, x, y, 0, escuro));
  const franzido = grupo(corpo, 0, .1, 1.66);
  [[-.9, 0], [0, .45], [.9, 0]].forEach(([x, y]) => caixa(franzido, .8, .45, .15, x, y, 0, escuro));
  const aberta = grupo(corpo, 0, .05, 1.66); const bocaCaixa = caixa(aberta, 1.5, 1, .2, 0, 0, 0, vinho); caixa(aberta, .9, .4, .1, 0, -.25, .12, lingua);
  // laço no alto
  const laco = grupo(corpo, 2.3, 3.55, 0); laco.rotation.z = -.2;
  caixa(laco, 1.5, 1.5, 1.2, -1, 0, 0, rosa).rotation.z = .2; caixa(laco, 1.5, 1.5, 1.2, 1, 0, 0, rosa).rotation.z = -.2; caixa(laco, .9, .9, 1.4, 0, 0, 0, liso("#5eead4"));
  // braços e pernas
  const bracos = [-1, 1].map((s) => { const ombro = grupo(corpo, 4 * s, 0); caixa(ombro, 2, 2, 2.2, s, 0, 0); return { ombro, s }; });
  const pernas = [-3.5, -1.5, 1.5, 3.5].map((x) => { const p = grupo(g, x, -2); caixa(p, 1, 2.1, 1.6, 0, -1, 0); return p; });
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(5, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .25, depthWrite: false }));
  sombra.position.set(0, -4.35, -2);
  const tudo = new THREE.Group(); tudo.add(g, sombra);

  type E = { t: number; u: number; modo: MascoteModo; fala: number; olhar: number; entra: number };
  const animar = ({ t, u, modo, fala, olhar, entra }: E) => {
    const ouvindo = modo === "listening", feliz = modo === "happy" || modo === "success";
    const pensando = modo === "thinking" || modo === "analyzing" || modo === "executing";
    const digitando = modo === "typing", escrevendo = modo === "writing", vendo = modo === "viewing", triste = modo === "error" || modo === "warning";
    const calmo = modo === "idle" || digitando || escrevendo || vendo || triste || pensando;
    const PASSO = .62, n = calmo ? 0 : Math.floor(t / PASSO), p = calmo ? 1 : mola((t / PASSO - n) * 2.1);
    const de = pose(n - 1), para = pose(n);
    let [be, bd, , , inc, giro, pulo] = calmo ? [.5, .5, 0, 0, 0, 0, 0] : de.map((v, i) => v + (para[i] - v) * p);
    if (ouvindo) { be = -.35 + sen(t * 2.3) * .12; bd = -.35 + sen(t * 2.3 + 2) * .12; inc = .07 * sen(t * 1.1); giro = 0; pulo = 0; }
    let salto = pulo * Math.max(0, sen((t / PASSO - n) * Math.PI)) * 1.1, roda = 0, olhoY = 1, grande = 1, aceno = 0, olhoDy = 0, olhoDx = 0, curva = 0;
    // aceno de "oi" de tempos em tempos quando parada
    if (modo === "idle") { const c = t % 9; if (c > 6.4) { bd = 1.15 + .5 * sen((c - 6.4) * 14); be = .1; salto += Math.abs(sen((c - 6.4) * 7)) * .55; } }
    if (feliz) { const v = cl(1 - u / 2.6); be = 1.2 + .3 * sen(t * 16); bd = 1.2 + .3 * sen(t * 16 + 1.5); salto += Math.abs(sen(u * 7)) * 3 * v;
      roda = u < .8 ? mola(u / .8) * Math.PI * 2 : 0; if (u < .45) grande = 1.35; else olhoY = u < 2.6 ? .4 : 1; }
    if (pensando) { const v = mola(u * 3); bd = 1.05 * v + sen(t * 7) * .1; be = -.2; inc = .17 * v; grande = 1.15; olhoDy = .35; olhoDx = .45; curva = .1; }
    if (digitando) { be = .45 + sen(t * 13) * .12; bd = .45 + sen(t * 13 + Math.PI) * .12; curva = .24; olhoDy = -.45; }
    if (escrevendo) { be = .3; bd = .95 + sen(t * 17) * .08; curva = .2; olhoDy = -.4; olhoDx = -.1; }
    if (vendo) { bd = .85 + .14 * sen(t * 9); be = .3; giro = .35; olhoDx = .5; }
    if (triste) { be = -.3; bd = -.3; inc = .1; olhoY = .55; curva = .16; }
    if (ouvindo) { const q = t % 1.7; aceno = q < .6 ? Math.abs(sen(q / .3 * Math.PI)) : 0; if (acaso(Math.floor(t / 1.7) + 5) > .7 && q > .9 && q < 1.35) grande = 1.4; else if (q > 1.35) olhoY = .55; }
    const ent = Math.max(0, 1 - entra / .6);
    g.position.x = ent * ent * 6 + olhar * .5 * .4 + sen(t * 1.7) * .25 + sen(t * .73) * .3;
    g.position.y = salto + fala * Math.abs(sen(t * 11.3)) * .75 + ent * Math.abs(sen(entra * 14)) * 1.8;
    const amassa = sen(t * 3.1) * .022 + fala * sen(t * 22) * .05 + (salto > .3 ? .07 : 0) - (salto < .25 && feliz && u < 2.6 ? .09 : 0) - (triste ? .04 : 0);
    tronco.scale.set(1 - amassa * .75, 1 + amassa, 1 - amassa * .4);
    corpo.rotation.x = aceno * .22 + fala * .09 * sen(t * 5.3) + (ouvindo ? .05 : 0) + curva;
    g.rotation.y = olhar * .45 + giro + sen(t * .9) * .08 + roda; g.rotation.x = .08;
    g.rotation.z = -olhar * .03 + inc + fala * sen(t * 6.7) * .05;
    const pisca = (t % 2.4) < .12 || ((t + .7) % 5.3) < .1 ? .12 : 1;
    olhos.forEach((o, i) => {
      o.scale.set(grande, pisca * olhoY * grande, 1);
      o.position.set((i ? 2.5 : -2.5) + olhar * .5 + olhoDx + (acaso(Math.floor(t * 1.6)) - .5) * .3, 1.5 + fala * .2 + olhoDy, 1.75);
    });
    bracos.forEach((b, i) => { b.ombro.rotation.z = b.s * ((i ? bd : be) * .8 + fala * .35 * sen(t * 9 + i * 2.6)); });
    const anda = ent > 0 || Math.abs(salto) > .5;
    pernas.forEach((pn, i) => { pn.rotation.x = anda ? sen(t * 15 + i * 1.7) * .55 : 0; pn.rotation.z = sen(t * 3.1 + i) * .03; });
    laco.rotation.z = -.2 + sen(t * 2.1) * .06;
    bochechas.forEach((b) => { b.scale.y = feliz ? 1.35 : 1; });
    // boca
    const abre = fala > .15 || feliz || ouvindo;
    sorriso.visible = !abre && !triste; franzido.visible = triste; aberta.visible = abre;
    if (abre) bocaCaixa.scale.set(feliz ? 1.5 : 1, fala > .15 ? .35 + Math.abs(sen(t * 13) * sen(t * 5.3)) * 1.1 : feliz ? 1.1 : .6, 1);
    const s = 1 - g.position.y * .07; sombra.scale.set(s, .2 * s, 1); sombra.position.x = g.position.x;
  };
  return { tudo, animar };
}

export function AuroraMascote3D({ modo, size }: { modo: MascoteModo; size: number }) {
  const caixa = useRef<HTMLDivElement>(null);
  const modoRef = useRef<MascoteModo>(modo);
  modoRef.current = modo;
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    const host = caixa.current; if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }); } catch { setFalhou(true); return; }
    const L = size, A = Math.round(size * 1.0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(L, A);
    host.appendChild(renderer.domElement); renderer.domElement.style.display = "block";
    const cena = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(26, L / A, 0.1, 200);
    cam.position.set(0, 1.4, 36); cam.lookAt(0, 1.4, 0);
    const { tudo, animar } = montar(); cena.add(tudo);

    const alvo = { x: 0 };
    const mover = (e: PointerEvent) => { const r = host.getBoundingClientRect(); alvo.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 450)); };
    window.addEventListener("pointermove", mover, { passive: true });

    const inicio = performance.now();
    let raf = 0, olhar = 0, fala = 0, modoAntes = modoRef.current, desde = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const t = (performance.now() - inicio) / 1000;
      const m = modoRef.current;
      if (m !== modoAntes) { modoAntes = m; desde = t; }
      fala += ((m === "speaking" ? 1 : 0) - fala) * 0.2;
      olhar += (alvo.x - olhar) * 0.1;
      animar({ t, u: t - desde, modo: m, fala, olhar, entra: t });
      renderer.render(cena, cam);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf); window.removeEventListener("pointermove", mover);
      cena.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.geometry) mesh.geometry.dispose(); });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [size]);

  if (falhou) return <AuroraMascote modo={modo} size={size} />;
  return <div ref={caixa} style={{ width: size, height: size }} aria-label="Aurora" role="img" />;
}
