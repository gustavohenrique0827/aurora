/**
 * Esqueleto da Aurora: deforma a própria imagem (WebGL) para a cabeça inclinar, o braço levantado acenar e o outro
 * balançar, enquanto o corpo respira. Nada de vídeo nem serviço externo: é a arte oficial movida por código.
 */
export interface Pose { head: number; hx: number; hy: number; armR: number; armL: number; breath: number; sway: number; lean: number; bounce: number }

const W = 810, H = 1060; // sistema de coordenadas da arte recortada
const VS = `attribute vec2 a; varying vec2 v; void main(){ v = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`;
const FS = `precision highp float; uniform sampler2D T; varying vec2 v;
uniform float uH, uR, uL, uLean; uniform vec2 uHd;
const vec2 SZ = vec2(${W}., ${H}.);
vec2 rot(vec2 d, float a){ float c=cos(a), s=sin(a); return vec2(c*d.x - s*d.y, s*d.x + c*d.y); }
void main(){
  vec2 q = v * SZ;
  // peso do corpo: pés firmes, do quadril para cima o corpo se inclina de um lado para o outro
  q.x -= uLean * (1. - smoothstep(560., 1010., q.y));
  // cabeça (elipse suave) gira em torno do pescoço
  vec2 e = (q - vec2(335.,255.)) / vec2(330.,262.);
  float wh = 1. - smoothstep(.80, 1.0, length(e));
  vec2 hp = vec2(385., 490.);
  vec2 qh = hp + rot(q - hp, -uH * wh) - uHd * wh;
  // braço levantado (direita da imagem) gira no ombro
  vec2 sr = vec2(600., 600.);
  float wr = smoothstep(540.,610.,q.x) * smoothstep(300.,380.,q.y) * (1. - smoothstep(540.,650.,q.y)) * (1. - wh) * smoothstep(15.,150.,length(q - sr));
  vec2 qr = sr + rot(qh - sr, -uR * wr);
  // braço de baixo (esquerda) gira no ombro dele
  vec2 sl = vec2(300., 575.);
  float wl = (1. - smoothstep(250.,330.,q.x)) * smoothstep(560.,640.,q.y) * (1. - smoothstep(740.,820.,q.y)) * smoothstep(20.,170.,length(q - sl));
  vec2 ql = sl + rot(qr - sl, -uL * wl);
  vec2 uv = ql / SZ;
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) { gl_FragColor = vec4(0.); return; }
  gl_FragColor = texture2D(T, uv);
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
  const uLean = U("uLean"); const uH = U("uH"), uR = U("uR"), uL = U("uL"), uHd = U("uHd");
  const tex = gl.createTexture();
  let pronta = false, ultimo: Pose = { head: 0, hx: 0, hy: 0, armR: 0, armL: 0, breath: 1, sway: 0, lean: 0, bounce: 0 };
  const img = new Image();
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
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
    gl.uniform1f(uH, p.head * rad); gl.uniform1f(uR, p.armR * rad); gl.uniform1f(uL, p.armL * rad);
    gl.uniform2f(uHd, p.hx, p.hy); gl.uniform1f(uLean, p.lean);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  return { desenhar, destruir() { gl.getExtension("WEBGL_lose_context")?.loseContext(); } };
}

export const PIVO_CABECA = { x: 385 / W, y: 490 / H };
export const ESCALA = { W, H };
