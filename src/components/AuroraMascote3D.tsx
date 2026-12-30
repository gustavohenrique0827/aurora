import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { MascoteModo } from "./AuroraMascote";
import { AuroraMascote } from "./AuroraMascote";

/**
 * Aurora, holograma: busto feminino feito só de luz (nuvem de pontos), com joia na testa (como o Visão), cabelo nas
 * cores de aurora, anéis de interface em volta (como o Jarvis) e um projetor na base. Cada estado muda postura, olhar,
 * boca, anéis e brilho. Sem WebGL, cai no desenho 2D.
 */
const sen = Math.sin, cl = (x: number) => Math.max(0, Math.min(1, x));
const acaso = (n: number) => { const x = sen(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const RX = 0.78, RY = 1.0, RZ = 0.8;
const taper = (y: number) => (y < 0 ? 1 - 0.3 * Math.pow(Math.min(1, -y / RY), 1.5) : 1);
const zAt = (x: number, y: number) => { const rx = RX * taper(y); return RZ * Math.sqrt(Math.max(0.02, 1 - (x / rx) ** 2 - (y / RY) ** 2)); };

const VERT = /* glsl */ `
  uniform float uTime, uScan, uPix, uFlick, uWave, uHair, uAlert, uBoost;
  attribute float aSeed, aSize;
  varying vec3 vCol; varying float vA;
  void main() {
    vec3 p = position;
    p.x += uWave * sin(uTime * 1.5 + p.y * 2.6 + aSeed * 6.2) * 0.05 * (0.4 + (0.9 - p.y) * 0.25);
    p.z += uWave * cos(uTime * 1.2 + p.y * 2.1 + aSeed * 5.0) * 0.04;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 n = normalize(mat3(modelViewMatrix) * normalize(p - vec3(0.0, 0.0, 0.0)));
    float rim = pow(1.0 - abs(n.z), 1.4);
    float scan = exp(-pow((p.y - uScan) * 3.2, 2.0));
    vec3 teal = vec3(0.37, 0.92, 0.83), violet = vec3(0.65, 0.55, 0.98), pink = vec3(0.96, 0.45, 0.71), cyan = vec3(0.45, 0.85, 1.0);
    vec3 c;
    if (uHair > 0.5) { float t = clamp((0.9 - p.y) / 2.6, 0.0, 1.0); c = t < 0.5 ? mix(teal, violet, t * 2.0) : mix(violet, pink, (t - 0.5) * 2.0); }
    else { c = mix(cyan, violet, clamp((0.8 - p.y) * 0.45 + 0.25 * sin(aSeed * 6.2), 0.0, 1.0)); c = mix(c, pink, smoothstep(0.55, 0.95, abs(p.x)) * 0.35); }
    c = mix(c, vec3(1.0, 0.3, 0.42), uAlert);
    vCol = c + vec3(0.9) * scan * 0.55;
    vA = (0.22 + 0.7 * rim + 1.1 * scan) * uFlick * uBoost * (0.6 + 0.6 * aSeed);
    gl_PointSize = uPix * aSize * (1.0 + 1.6 * scan) * (11.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = /* glsl */ `
  varying vec3 vCol; varying float vA;
  void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vCol, vA * a); }`;

function montar() {
  const cena = new THREE.Group();
  const U = { uTime: { value: 0 }, uScan: { value: 0 }, uPix: { value: 1 }, uFlick: { value: 1 }, uAlert: { value: 0 }, uBoost: { value: 1 } };
  const mats: THREE.ShaderMaterial[] = [];
  const pontos = (pos: number[], seed: number[], tam: number, onda = 0, cabelo = 0) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
    geo.setAttribute("aSize", new THREE.Float32BufferAttribute(seed.map((s) => tam * (0.6 + s * 0.8)), 1));
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...U, uWave: { value: onda }, uHair: { value: cabelo } } });
    mats.push(m);
    return new THREE.Points(geo, m);
  };
  const esferaFib = (n: number, fx: (x: number, y: number, z: number) => [number, number, number] | null) => {
    const pos: number[] = [], seed: number[] = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      const p = fx(Math.cos(th) * r, y, Math.sin(th) * r); if (!p) continue;
      pos.push(...p); seed.push(acaso(i));
    }
    return { pos, seed };
  };

  const raiz = new THREE.Group(); cena.add(raiz);
  const busto = new THREE.Group(); raiz.add(busto);
  const cabeca = new THREE.Group(); cabeca.position.set(0, 0, 0); busto.add(cabeca);

  // cabeça (nuvem de pontos) + curvas de nível
  { const { pos, seed } = esferaFib(5200, (x, y, z) => [x * RX * taper(y * RY), y * RY, z * RZ]); cabeca.add(pontos(pos, seed, 2.6)); }
  const contorno = new THREE.Group(); cabeca.add(contorno);
  for (let k = -7; k <= 8; k++) {
    const y = k / 8.2 * RY, rx = RX * taper(y) * Math.sqrt(Math.max(0, 1 - (y / RY) ** 2)), rz = RZ * Math.sqrt(Math.max(0, 1 - (y / RY) ** 2));
    const pts: THREE.Vector3[] = []; for (let a = 0; a < 64; a++) pts.push(new THREE.Vector3(Math.cos(a / 64 * 6.2832) * rx, y, Math.sin(a / 64 * 6.2832) * rz));
    contorno.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x8b7bff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false })));
  }
  // pescoço e ombros
  { const pos: number[] = [], seed: number[] = [];
    for (let i = 0; i < 360; i++) { const a = i * 2.399963, y = -0.95 - (i % 40) / 40 * 0.5; pos.push(Math.cos(a) * 0.28, y, Math.sin(a) * 0.24); seed.push(acaso(i + 9)); }
    busto.add(pontos(pos, seed, 1.5)); }
  { const { pos, seed } = esferaFib(3400, (x, y, z) => (y > -0.15 ? [x * 1.9, -1.75 + y * 0.75, z * 0.8] : null)); busto.add(pontos(pos, seed, 2.4)); }

  // cabelo (cortinas laterais + topo) com onda no shader
  { const pos: number[] = [], seed: number[] = []; let c = 0;
    for (const s of [-1, 1]) for (let k = 0; k < 46; k++) for (let j = 0; j < 70; j++) {
      const u = j / 70, f = k / 46;
      pos.push(s * (0.72 + 0.26 * sen(u * 2.3) + f * (0.14 + 0.32 * u) + u * 0.12) + (acaso(c) - 0.5) * 0.03, 0.82 - u * 2.6 - f * 0.1 * u, 0.32 - u * 0.5 - f * 0.55 + (acaso(c + 1) - 0.5) * 0.03);
      seed.push(acaso(c++));
    }
    const cap = esferaFib(1800, (x, y, z) => (y > 0.15 && z < 0.55 ? [x * RX * 1.07, y * RY * 1.05, z * RZ * 1.07] : null));
    pos.push(...cap.pos); seed.push(...cap.seed);
    cabeca.add(pontos(pos, seed, 2.2, 1, 1)); }

  // rosto: linhas brilhantes
  const brilho = (cor: number, op = 0.95) => new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const tubo = (pts: number[][], r: number, mat: THREE.Material) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2] ?? 0))), 24, r, 6, false), mat);
  const mCiano = brilho(0x7ce8ff), mRosa = brilho(0xff7cc4), mBranco = brilho(0xffffff);
  const rosto = new THREE.Group(); cabeca.add(rosto);
  const olhoY = 0.1, olhoX = 0.31;
  const olhos = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * olhoX, olhoY, zAt(s * olhoX, olhoY) + 0.03); rosto.add(g);
    const abre = new THREE.Group(); g.add(abre);
    abre.add(tubo([[-.14 * s, -.01], [-.07 * s, .06], [.04 * s, .075], [.13 * s, .035], [.19 * s, .075]], 0.012, mCiano));   // pálpebra + cílio
    abre.add(tubo([[-.12 * s, -.015], [-.02 * s, -.05], [.1 * s, -.02]], 0.007, mCiano));
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.052, 24), mBranco); iris.position.z = 0.01; abre.add(iris);
    const brilhoI = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), brilho(0x7ce8ff, 0.4)); brilhoI.position.z = 0.005; abre.add(brilhoI);
    const feliz = tubo([[-.13 * s, 0], [-.02 * s, .07], [.13 * s, 0]], 0.016, mCiano); feliz.visible = false; g.add(feliz);
    return { g, abre, iris, brilhoI, feliz, s };
  });
  const sobrancelhas = [-1, 1].map((s) => { const m = tubo([[-.14 * s, 0], [0, .035], [.15 * s, -.01]], 0.009, mCiano); m.position.set(s * olhoX, 0.3, zAt(s * olhoX, 0.3) + 0.03); rosto.add(m); return m; });
  const nariz = tubo([[0, 0.02], [0.012, -0.1], [0.05, -0.17], [-0.03, -0.18]], 0.007, mCiano); nariz.position.set(0, 0, zAt(0, -0.1) + 0.04); rosto.add(nariz);
  const boca = new THREE.Group(); boca.position.set(0, -0.42, zAt(0, -0.42) + 0.03); rosto.add(boca);
  const labioSup = tubo([[-.17, 0], [-.085, .04], [0, .022], [.085, .04], [.17, 0]], 0.013, mRosa); boca.add(labioSup);
  const labioInfG = new THREE.Group(); boca.add(labioInfG);
  const labioInf = tubo([[-.17, 0], [-.085, -.045], [0, -.062], [.085, -.045], [.17, 0]], 0.013, mRosa); labioInfG.add(labioInf);
  const interior = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), brilho(0xff4f9a, 0.35)); interior.scale.set(1, 0.01, 1); interior.position.z = -0.005; boca.add(interior);
  // joia da testa (como o Visão)
  const joia = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), brilho(0x5eead4, 1)); joia.scale.set(0.8, 1.35, 0.8); joia.position.set(0, 0.64, zAt(0, 0.64) + 0.05); rosto.add(joia);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), brilho(0xa78bfa, 0.22)); halo.position.set(0, 0.64, zAt(0, 0.64) + 0.04); rosto.add(halo);

  // anéis de interface (Jarvis)
  const aneis = new THREE.Group(); raiz.add(aneis); aneis.position.y = -0.4;
  const anel = (r: number, n: number, tam: number, incX: number, incZ: number) => {
    const pos: number[] = [], seed: number[] = [];
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); seed.push(acaso(i * 3 + r * 10)); }
    const p = pontos(pos, seed, tam); const g = new THREE.Group(); g.add(p);
    const marc: THREE.Vector3[] = []; for (let i = 0; i < 96; i++) marc.push(new THREE.Vector3(Math.cos(i / 96 * 6.2832) * r, 0, Math.sin(i / 96 * 6.2832) * r));
    g.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(marc), new THREE.LineBasicMaterial({ color: 0x8b7bff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })));
    const sat = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), mBranco); sat.position.set(r, 0, 0); g.add(sat);
    g.rotation.set(incX, 0, incZ); aneis.add(g); return { g, sat, r };
  };
  const an = [anel(2.15, 200, 2.4, 1.18, 0.15), anel(2.45, 240, 2.0, 1.3, -0.25), anel(2.75, 280, 1.8, 1.05, 0.4)];

  // projetor na base
  const base = new THREE.Group(); base.position.y = -2.35; raiz.add(base);
  { const pos: number[] = [], seed: number[] = []; for (let r = 0.4; r <= 1.9; r += 0.3) for (let i = 0; i < r * 60; i++) { const a = i / (r * 60) * 6.2832; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r * 0.9); seed.push(acaso(i + r * 50)); }
    base.add(pontos(pos, seed, 2.0)); }
  const feixe = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.5, 2.2, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying float vy; void main(){ vy = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
    fragmentShader: "varying float vy; uniform float uBoost; void main(){ gl_FragColor = vec4(0.55,0.45,1.0, (1.0-vy)*0.09*uBoost); }", uniforms: { uBoost: U.uBoost } }));
  feixe.position.y = 1.0; base.add(feixe);

  type E = { t: number; u: number; modo: MascoteModo; fala: number; olhar: number; olharY: number; entra: number; pix: number };
  let piscaEm = 2.2, piscaAte = 0, abreSuave = 0, brilhoSuave = 1;
  const animar = ({ t, u, modo, fala, olhar, olharY, entra, pix }: E) => {
    const ouvindo = modo === "listening", feliz = modo === "happy" || modo === "success";
    const pensando = modo === "thinking" || modo === "analyzing" || modo === "executing";
    const digitando = modo === "typing", escrevendo = modo === "writing", vendo = modo === "viewing", erro = modo === "error" || modo === "warning";
    const e = cl(entra / 1.1), surge = 1 - Math.pow(1 - e, 3);
    U.uTime.value = t; U.uPix.value = pix;
    U.uScan.value = -1.9 + ((t * (pensando ? 1.5 : 0.5)) % 1) * 4.2;
    U.uAlert.value += ((erro ? 1 : 0) - U.uAlert.value) * 0.1;
    // oscilação de energia (cintilação rara)
    const glitch = acaso(Math.floor(t * 8)) > 0.985 ? 0.5 : 1;
    U.uFlick.value = (0.92 + sen(t * 13) * 0.04) * glitch * surge;
    brilhoSuave += ((fala > 0.1 || feliz || ouvindo ? 1.35 : pensando ? 1.2 : 1) - brilhoSuave) * 0.1; U.uBoost.value = brilhoSuave;

    // postura da cabeça
    let ry = olhar * 0.4, rx = olharY * 0.16, rz = sen(t * 0.7) * 0.015;
    if (pensando) { ry = 0.3; rx = -0.1; rz = 0.05; }
    else if (digitando || escrevendo) { ry = 0; rx = 0.22; }
    else if (vendo) { ry = 0.5; rx = 0.02; }
    else if (ouvindo) { rz = sen(t * 1.5) * 0.1; rx = -0.03; }
    else if (fala > 0.1) { rz = sen(t * 2.4) * 0.04; rx = sen(t * 3.3) * 0.035; }
    else if (erro) { rx = 0.14; rz = 0.06; }
    cabeca.rotation.y += (ry - cabeca.rotation.y) * 0.1; cabeca.rotation.x += (rx - cabeca.rotation.x) * 0.1; cabeca.rotation.z += (rz - cabeca.rotation.z) * 0.1;
    busto.rotation.y += (olhar * 0.12 - busto.rotation.y) * 0.08;
    raiz.position.y = sen(t * 1.3) * 0.05 + (feliz ? Math.abs(sen(u * 6)) * 0.18 * cl(1 - u / 2.4) : 0) - (1 - surge) * 0.8;
    raiz.scale.setScalar(0.85 + surge * 0.15);
    busto.scale.y = 1 + sen(t * 1.3) * 0.006;

    // olhos
    const pisca = t > piscaEm && (piscaAte = t + 0.12, piscaEm = t + 2.2 + Math.random() * 3.2, true);
    const fechado = t < piscaAte;
    abreSuave += ((fechado ? 0.08 : erro ? 0.6 : ouvindo ? 1.15 : 1) - abreSuave) * 0.5; void pisca;
    const gx = pensando ? 0.04 : vendo ? 0.05 : digitando || escrevendo ? 0 : olhar * 0.035, gy = pensando ? 0.035 : digitando || escrevendo ? -0.04 : -olharY * 0.025;
    olhos.forEach((o) => {
      o.abre.visible = !feliz; o.feliz.visible = feliz;
      o.abre.scale.y = abreSuave; o.iris.position.x += (gx * o.s - o.iris.position.x) * 0.2; o.iris.position.y += (gy - o.iris.position.y) * 0.2;
      o.brilhoI.position.x = o.iris.position.x; o.brilhoI.position.y = o.iris.position.y;
    });
    sobrancelhas.forEach((b, i) => { b.rotation.z = (erro ? (i === 0 ? -0.3 : 0.3) : pensando && i === 1 ? 0.2 : 0) * (i === 0 ? 1 : 1); b.position.y = 0.3 + (pensando && i === 1 ? 0.05 : 0) + (ouvindo ? 0.03 : 0); });

    // boca
    const amp = fala > 0.1 ? 0.25 + Math.abs(sen(t * 13) * sen(t * 5.1)) * 0.75 : feliz ? 0.55 : ouvindo ? 0.18 : pensando ? 0.1 : 0;
    labioInfG.position.y += (-amp * 0.075 - labioInfG.position.y) * 0.35;
    interior.scale.set(1, Math.max(0.01, amp * 0.5), 1); interior.position.y = -amp * 0.035;
    boca.scale.x += ((feliz ? 1.25 : erro ? 0.85 : 1) - boca.scale.x) * 0.2;
    boca.rotation.z = 0; labioSup.position.y = erro ? -0.02 : 0;

    // joia e anéis
    const pulso = fala > 0.1 ? 0.5 + amp * 0.9 : pensando ? 0.6 + 0.5 * sen(t * 6) : feliz ? 1.2 : 0.55 + 0.15 * sen(t * 2);
    joia.rotation.y = t * 1.6; joia.scale.set(0.8 * (0.8 + pulso * 0.4), 1.35 * (0.8 + pulso * 0.4), 0.8);
    (joia.material as THREE.MeshBasicMaterial).color.setHSL(0.47 + 0.3 * (0.5 + 0.5 * sen(t * 0.9)), 0.8, 0.62);
    halo.scale.setScalar(0.8 + pulso * 0.7);
    const giro = pensando ? 2.4 : ouvindo ? 1.1 : fala > 0.1 ? 0.9 : feliz ? 2.8 : 0.35;
    an.forEach((a, i) => {
      a.g.rotation.y += (0.004 * giro) * (i % 2 ? -1 : 1) * (1 + i * 0.3);
      const pul = ouvindo ? 1 + 0.05 * sen(t * 4 - i * 0.8) : fala > 0.1 ? 1 + amp * 0.05 * (i + 1) : feliz ? 1 + 0.12 * Math.max(0, sen(u * 8 - i)) : 1;
      a.g.scale.setScalar(pul * (0.9 + surge * 0.1));
      a.sat.position.set(Math.cos(t * (0.8 + i * 0.4) * giro + i) * a.r, 0, Math.sin(t * (0.8 + i * 0.4) * giro + i) * a.r);
    });
    aneis.position.y = -0.4 + sen(t * 1.3 + 1) * 0.03;
    base.scale.setScalar(1 + (fala > 0.1 ? amp * 0.06 : 0));
  };
  return { cena, animar, mats, U };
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
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pr); renderer.setSize(size, size);
    host.appendChild(renderer.domElement); renderer.domElement.style.display = "block";
    const cena = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    cam.position.set(0, -0.2, 10.4); cam.lookAt(0, -0.3, 0);
    const m = montar(); cena.add(m.cena);

    const alvo = { x: 0, y: 0 };
    const mover = (e: PointerEvent) => { const r = host.getBoundingClientRect(); alvo.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 450)); alvo.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.35)) / 450)); };
    window.addEventListener("pointermove", mover, { passive: true });

    const inicio = performance.now();
    let raf = 0, olhar = 0, olharY = 0, fala = 0, modoAntes = modoRef.current, desde = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const t = (performance.now() - inicio) / 1000, mo = modoRef.current;
      if (mo !== modoAntes) { modoAntes = mo; desde = t; }
      fala += ((mo === "speaking" ? 1 : 0) - fala) * 0.2;
      olhar += (alvo.x - olhar) * 0.1; olharY += (alvo.y - olharY) * 0.1;
      m.animar({ t, u: t - desde, modo: mo, fala, olhar, olharY, entra: t, pix: pr * size / 280 });
      renderer.render(cena, cam);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf); window.removeEventListener("pointermove", mover);
      cena.traverse((o) => { const x = o as THREE.Mesh; if (x.geometry) x.geometry.dispose(); });
      m.mats.forEach((k) => k.dispose()); renderer.dispose(); renderer.domElement.remove();
    };
  }, [size]);

  if (falhou) return <AuroraMascote modo={modo} size={size} />;
  return <div ref={caixa} style={{ width: size, height: size }} aria-label="Aurora" role="img" />;
}
