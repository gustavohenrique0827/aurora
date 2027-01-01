/**
 * Esqueleto da Aurora: deforma a própria imagem (WebGL) para a cabeça inclinar e os braços balançarem, enquanto o corpo respira. Nada de vídeo nem serviço externo: é a arte oficial movida por código.
 */
export interface Pose { head: number; hx: number; hy: number; armR: number; armL: number; breath: number; sway: number; lean: number; bounce: number }

const W = 810, H = 1060; // sistema de coordenadas da arte recortada
export const PAD = 90;      // folga lateral: o braço pode passar da borda da arte sem cortar
const WP = W + PAD * 2;
// contorno do braço levantado (na arte): vira uma máscara para o braço ser uma camada própria
const VS = `attribute vec2 a; varying vec2 v; void main(){ v = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`;
const FS = `precision highp float; uniform sampler2D T; varying vec2 v;
uniform float uH, uR, uL, uLean; uniform vec2 uHd;
const vec2 SZ = vec2(${W}., ${H}.);
const vec2 SL = vec2(262., 476.);
const vec2 SR = vec2(586., 486.);
vec2 rot(vec2 d, float a){ float c=cos(a), s=sin(a); return vec2(c*d.x - s*d.y, s*d.x + c*d.y); }
vec4 amostra(vec2 p){ vec2 u = p / SZ; if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) return vec4(0.); return texture2D(T, u); }
void main(){
  vec2 q = vec2(v.x * ${WP}. - ${PAD}., v.y * ${H}.);
  // peso do corpo: pés firmes, do quadril para cima o corpo se inclina de um lado para o outro
  q.x -= uLean * (1. - smoothstep(560., 1010., q.y));
  // cabeça (elipse suave, com os fones) gira em torno do pescoço
  vec2 e = (q - vec2(404.,215.)) / vec2(380.,265.);
  float wh = 1. - smoothstep(.86, 1.1, length(e));
  vec2 hp = vec2(404., 444.);
  vec2 qb = hp + rot(q - hp, -uH * wh) - uHd * wh;
  // braços: balançam de leve no ombro (o peso some perto do tronco e das pernas)
  float x0 = mix(285., 235., smoothstep(500., 700., q.y));
  float wy = smoothstep(520., 600., q.y) * (1. - smoothstep(730., 790., q.y));
  float wl = (1. - smoothstep(x0 - 40., x0, q.x)) * wy * smoothstep(20., 150., length(q - SL));
  float wr = smoothstep(810. - x0, 850. - x0, q.x) * wy * smoothstep(20., 150., length(q - SR));
  qb = SL + rot(qb - SL, -uL * wl);
  qb = SR + rot(qb - SR, -uR * wr);
  gl_FragColor = amostra(qb);
}`;

export interface Rig { desenhar(p: Pose): void; destruir(): void }

/** Cria o desenhista WebGL em um canvas; devolve null se o aparelho não suportar (aí usa-se a imagem parada). */
export function criarRig(canvas: HTMLCanvasElement, src: string, pronto: () => void): Rig | null {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return null;
  const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return null;
  const pr = gl.createProgram()!; gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(pr, n);
  const uLean = U("uLean"); const uT = U("T"); const uH = U("uH"), uR = U("uR"), uL = U("uL"), uHd = U("uHd");
  const tex = gl.createTexture();
  gl.uniform1i(uT, 0);
  let pronta = false, ultimo: Pose = { head: 0, hx: 0, hy: 0, armR: 0, armL: 0, breath: 1, sway: 0, lean: 0, bounce: 0 };
  const img = new Image();
  img.onload = () => {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    pronta = true; desenhar(ultimo); pronto();
  };
  img.src = src;
  const rad = Math.PI / 180;
  function desenhar(p: Pose) {
    ultimo = p;
    if (!pronta || !gl) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uH, p.head * rad); gl.uniform1f(uR, Math.max(-4, Math.min(4, p.armR)) * rad); gl.uniform1f(uL, Math.max(-4, Math.min(4, p.armL)) * rad);
    gl.uniform2f(uHd, p.hx, p.hy); gl.uniform1f(uLean, p.lean);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  return { desenhar, destruir() { gl.getExtension("WEBGL_lose_context")?.loseContext(); } };
}

export const PIVO_CABECA = { x: 404 / W, y: 444 / H };
export const ESCALA = { W, H, WP };
