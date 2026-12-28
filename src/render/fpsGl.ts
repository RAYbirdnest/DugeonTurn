// 1인칭 벽 · 바닥 · 천장을 그래픽 칩(WebGL2)으로 그린다 (v7.6): 화면 해상도 그대로 또렷하게.
// 세로줄마다의 벽 거리는 fps.ts가 셈해 넘겨주고(cols), 여기서는 점마다 색만 정한다. 색과 빛의 규칙은 fps.ts의 castRays와 같게 유지한다.
// WebGL2가 없거나 느린 흉내(소프트웨어)뿐이면 false를 돌려주고, fps.ts가 예전 방식으로 그린다.
import { propImage } from './props';

export type GlTheme = 'dungeon' | 'castle' | 'inferno';

export interface GlView {
  rw: number;
  rh: number;
  hor: number;
  ph: number;
  x: number;
  y: number;
  ca: number;
  sa: number;
  px: number;
  py: number;
  gain: number;
  pulse: number;
  now: number;
  /** 가시가 솟았거나 곧 솟는다 */
  hot: boolean;
  W: number;
  H: number;
  flags: Uint8Array;
  ground: Uint8Array | undefined;
  walls: Uint8Array;
  light: Float32Array;
  /** 세로줄마다 8칸: 거리 · u · 종류(0 벽 1 문 2 금 간 벽) · 밝기 | 횃불 빛 · 구석 그늘 · u의 가로 변화 · 빈칸 */
  cols: Float32Array;
}

const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform sampler2D uCols;
uniform sampler2D uMap;
uniform sampler2D uLight;
uniform vec4 uSize;   // rw rh hor ph
uniform vec4 uEye;    // x y ca sa
uniform vec4 uSide;   // px py gain pulse
uniform vec4 uMisc;   // now(ms) hot W H
uniform float uLum[5];
uniform float uTexN;
out vec4 frag;

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + 40000);
  uint h = q.x * 374761393u + q.y * 668265263u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return float(h ^ (h >> 16)) / 4294967296.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// 그림의 점보다 화면의 점이 더 촘촘할 만큼 가까우면 잔 돌결을 얹는다 (멀면 0)
float grit(vec2 p, float texel) {
  float near = clamp((0.95 - texel) * 1.6, 0.0, 1.0);
  if (near <= 0.0) return 1.0;
  float n = noise(p * 190.0) * 0.6 + noise(p * 410.0) * 0.4 - 0.5;
  return 1.0 + n * 0.26 * near;
}
vec3 tex(float layer, vec2 p, vec2 gx, vec2 gy) {
  float texel = max(length(gx), length(gy)) * uTexN;
  return textureGrad(uTex, vec3(p, layer), gx, gy).rgb * 255.0 * uLum[int(layer)] * grit(p, texel);
}
float lightAt(vec2 p) {
  vec2 g = floor(p - 0.5);
  if (g.x < 0.0 || g.y < 0.0 || g.x >= uMisc.z - 1.0 || g.y >= uMisc.w - 1.0) return 0.0;
  vec2 f = p - 0.5 - g;
  ivec2 i = ivec2(g);
  return mix(mix(texelFetch(uLight, i, 0).r, texelFetch(uLight, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uLight, i + ivec2(0, 1), 0).r, texelFetch(uLight, i + ivec2(1, 1), 0).r, f.x), f.y);
}
ivec4 cell(ivec2 c) { return ivec4(texelFetch(uMap, c, 0) * 255.0 + 0.5); }
bool inside(ivec2 c) { return c.x >= 0 && c.y >= 0 && c.x < int(uMisc.z) && c.y < int(uMisc.w); }

float corner(int m, vec2 f) {
  float e = 0.3;
  if ((m & 1) != 0) e = min(e, f.y);
  if ((m & 2) != 0) e = min(e, 1.0 - f.x);
  if ((m & 4) != 0) e = min(e, 1.0 - f.y);
  if ((m & 8) != 0) e = min(e, f.x);
  if ((m & 16) != 0) e = min(e, length(f));
  if ((m & 32) != 0) e = min(e, length(vec2(1.0 - f.x, f.y)));
  if ((m & 64) != 0) e = min(e, length(1.0 - f));
  if ((m & 128) != 0) e = min(e, length(vec2(f.x, 1.0 - f.y)));
  float q = 1.0 - e / 0.3;
  return 1.0 - 0.5 * q * q;
}
float pitAt(ivec2 c) { return inside(c) && cell(c).g == 2 ? 1.0 : 0.0; }

vec4 mark(int f, vec2 w, vec2 i, vec2 p) {
  float pulse = uSide.w, now = uMisc.x;
  bool edge = p.x < 0.05 || p.x > 0.95 || p.y < 0.05 || p.y > 0.95;
  vec2 c = p - 0.5;
  if (f == 1) return vec4(255, 52, 30, edge ? 0.92 : pulse);
  if (f == 2) return vec4(255, 150, 30, edge ? 0.9 : pulse * 0.85);
  if (f == 3) {
    vec2 a = abs(c);
    float ring = max(a.x, a.y);
    return vec4(220, 220, 230, a.x < 0.015 || a.y < 0.015 || abs(a.x - a.y) < 0.015 || abs(ring - 0.22) < 0.012 || abs(ring - 0.4) < 0.012 ? 0.75 : 0.06);
  }
  if (f == 4) return vec4(255, 96, 24, 0.36 + 0.08 * sin(now / 480.0 + i.x + i.y));
  if (f == 5) return vec4(170, 110, 60, edge ? 0.7 : 0.35);
  if (f == 6) return vec4(120, 26, 110, 0.42);
  if (f == 7) return vec4(255, 214, 90, edge ? 0.75 : 0.12);
  if (f == 9) return vec4(90, 214, 255, edge ? 0.95 : 0.34);
  float q = dot(c, c);
  if (f == 10) return vec4(130, 255, 150, edge || (q > 0.07 && q < 0.11) ? 0.95 : 0.3);
  if (f == 11) return vec4(150, 170, 190, edge ? 0.55 : 0.08);
  if (f == 12) {
    float an = q > 0.0 ? atan(c.y, c.x) : 0.0;
    float r = sqrt(q) + 0.045 * sin(an * 5.0 + i.x * 3.0 + i.y) + 0.02 * sin(an * 11.0);
    float shine = sin(w.x * 9.0 + sin(w.y * 6.0 + now / 900.0) * 1.5) > 0.86 ? 60.0 : 0.0;
    return vec4(122.0 + shine, 6.0 + shine * 0.4, 16.0 + shine * 0.4, r < 0.4 ? 0.9 : r < 0.44 ? 0.6 : 0.0);
  }
  if (f == 13) return vec4(110, 240, 190, edge ? 0.85 : 0.2);
  if (f == 14) return vec4(255, 176, 60, edge || (q > 0.05 && q < 0.085) ? 0.9 : 0.16);
  return vec4(255, 226, 150, q < 0.012 ? 0.85 : 0.0);
}

vec3 flat_(float x, float dy) {
  bool isFloor = dy > 0.0;
  float ady = max(0.5, abs(dy));
  float d = uSize.w * 0.5 / ady;
  vec2 dir = uEye.zw + uSide.xy * (2.0 * x / uSize.x - 1.0);
  vec2 w = uEye.xy + dir * d;
  vec2 gx = uSide.xy * 2.0 * d / uSize.x;
  vec2 gy = dir * d / ady;
  vec2 i = floor(w), p = w - i;
  ivec2 c = ivec2(i);
  float l = min(1.25, 2.4 / (1.0 + d * d * 0.24));
  float k = (isFloor ? l * 1.3 : l * 0.62) * uSide.z;
  float L = lightAt(w) * (isFloor ? 1.05 : 0.6) * uSide.z;
  float layer = 2.0;
  if (isFloor) {
    uint h = (uint(c.x) * 73856093u) ^ (uint(c.y) * 19349663u);
    layer = h % 20u < 12u ? 0.0 : 1.0;
  }
  vec3 col = tex(layer, w, gx, gy) * vec3(k * 1.12 + L * 1.5, k + L * 0.92, k * 0.88 + L * 0.5);
  if (!inside(c)) return col;
  ivec4 m = cell(c);
  if (m.b != 0) col *= mix(corner(m.b, p), 1.0, smoothstep(6.0, 7.0, d));
  if (!isFloor) return col;
  if (m.g == 2) {
    vec4 n = vec4(pitAt(c + ivec2(-1, 0)), pitAt(c + ivec2(1, 0)), pitAt(c + ivec2(0, -1)), pitAt(c + ivec2(0, 1)));
    vec4 e = mix(vec4(p.x, 1.0 - p.x, p.y, 1.0 - p.y), vec4(1), n);
    float rim = min(min(e.x, e.y), min(e.z, e.w)) + 0.025 * sin(p.x * 31.0 + p.y * 27.0);
    float q = rim < 0.09 ? 0.75 : rim < 0.2 ? 0.28 * (1.0 - (rim - 0.09) / 0.11) : 0.0;
    col = col * q + vec3(3, 2, 4);
  } else if (m.g == 3) {
    float s = sin(w.x * 5.1 + sin(w.y * 3.7) * 1.6);
    col = col * vec3(0.36, 0.32, 0.3) + vec3(10, 7, 6) + s * vec3(7, 5, 3);
  } else if (m.g == 1) {
    vec2 h = fract(p * 3.0) - 0.5;
    bool line = p.x < 0.04 || p.x > 0.96 || p.y < 0.04 || p.y > 0.96;
    col = (col.r + col.g + col.b) * 0.24 * vec3(1, 0.98, 1.06);
    if (dot(h, h) < 0.045 || line) {
      col *= 0.2;
      if (uMisc.y > 0.5 && !line) col.r += 150.0;
    }
  }
  if (m.r != 0) {
    vec4 a = mark(m.r, w, i, p);
    col = mix(col, a.rgb, a.a);
  }
  return col;
}

vec3 wall(vec4 a, vec4 b, float dy, float hh) {
  float q = clamp(dy / hh + 0.5, 0.0, 1.0);
  float pad = 0.5 / uTexN;
  float L = b.x;
  vec3 lit = (a.w * vec3(1.5, 1.4, 1.28) + L * vec3(1.75, 1.1, 0.62)) * b.y;
  float af = q > 0.8 ? (q - 0.8) / 0.2 : q < 0.16 ? (0.16 - q) / 0.2 : 0.0;
  float m = 1.0 - 0.46 * af * af;
  float u = a.y;
  if (a.z > 1.5) {
    float zig = 0.5 + 0.13 * sin(q * 9.4) + 0.06 * sin(q * 27.0 + 1.0);
    float wide = 0.018 + 0.03 * abs(sin(q * 5.0));
    float side = q > 0.35 && q < 0.8 ? abs(u - (zig + (q - 0.35) * 0.55)) : 1.0;
    float left = q > 0.2 && q < 0.6 ? abs(u - (zig - (q - 0.2) * 0.6)) : 1.0;
    float o = abs(u - zig);
    m *= o < wide || side < 0.012 || left < 0.01 ? 0.08 : o < wide + 0.03 ? 0.7 : 1.0;
  }
  return tex(a.z > 0.5 && a.z < 1.5 ? 4.0 : 3.0, vec2(u, clamp(q, pad, 1.0 - pad)), vec2(b.z, 0), vec2(0, 1.0 / hh)) * lit * m;
}

void main() {
  float x = gl_FragCoord.x;
  float y = uSize.y - gl_FragCoord.y;
  float dy = y - uSize.z;
  vec4 a = texelFetch(uCols, ivec2(int(x), 0), 0);
  vec4 b = texelFetch(uCols, ivec2(int(x), 1), 0);
  float hh = uSize.w / a.x;
  // 벽과 바닥이 만나는 줄은 반씩 섞어 계단이 지지 않게 한다
  float cover = clamp(hh * 0.5 - abs(dy) + 0.5, 0.0, 1.0);
  vec3 col = cover < 1.0 ? flat_(x, dy) : vec3(0);
  if (cover > 0.0) col = mix(col, wall(a, b, dy, hh), cover);
  // 어두운 곳에 띠가 지지 않게 아주 조금 흩뿌린다
  frag = vec4((col + hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

interface Kit {
  gl: WebGL2RenderingContext;
  loc: Record<string, WebGLUniformLocation | null>;
  tex: WebGLTexture;
  cols: WebGLTexture;
  map: WebGLTexture;
  light: WebGLTexture;
  theme: GlTheme | null;
  lum: Float32Array;
  texN: number;
  lit: Float32Array | null;
}

let canvas: HTMLCanvasElement | null = null;
let kit: Kit | null = null;
let dead = false;
let data = new Uint8Array(4);

/** 시험용: 주소에 ?gl=0 이면 예전 방식, ?gl=1 이면 느린 흉내라도 쓴다 */
const WANT = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('gl');

function open(): Kit | null {
  if (kit !== null) return kit;
  if (dead || WANT === '0' || typeof document === 'undefined') return null;
  if (canvas === null) {
    canvas = document.createElement('canvas');
    // 휴대폰이 그래픽 메모리를 거둬 가면 잠시 예전 방식으로 그리고, 돌려주면 다시 만든다
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      kit = null;
      dead = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      dead = false;
    });
  }
  kit = build(canvas);
  if (kit === null) dead = true;
  return kit;
}

function build(c: HTMLCanvasElement): Kit | null {
  const gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: WANT !== '1' });
  if (gl === null) return null;
  const prog = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(kind);
    if (s === null) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (gl.getProgramParameter(prog, gl.LINK_STATUS) !== true) {
    console.warn('[1인칭] 그래픽 칩으로 그릴 수 없어 예전 방식으로 그린다', gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  gl.bindVertexArray(gl.createVertexArray());
  const loc: Kit['loc'] = {};
  for (const k of ['uTex', 'uCols', 'uMap', 'uLight', 'uSize', 'uEye', 'uSide', 'uMisc', 'uLum', 'uTexN']) loc[k] = gl.getUniformLocation(prog, k);
  const make = (unit: number, kind: number): WebGLTexture => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(kind, t);
    if (kind === gl.TEXTURE_2D) {
      gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    return t;
  };
  const k: Kit = { gl, loc, tex: make(0, gl.TEXTURE_2D_ARRAY), cols: make(1, gl.TEXTURE_2D), map: make(2, gl.TEXTURE_2D), light: make(3, gl.TEXTURE_2D), theme: null, lum: new Float32Array(5), texN: 512, lit: null };
  gl.uniform1i(loc.uTex, 0);
  gl.uniform1i(loc.uCols, 1);
  gl.uniform1i(loc.uMap, 2);
  gl.uniform1i(loc.uLight, 3);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  return k;
}

const PARTS = ['floor_a', 'floor_b', 'ceil', 'wall', 'door'] as const;

/** 테마 그림 다섯 장을 올린다. 아직 다 안 왔으면 false */
function loadTheme(k: Kit, theme: GlTheme, lum: (part: (typeof PARTS)[number]) => number): boolean {
  if (k.theme === theme) return true;
  const imgs = PARTS.map((q) => propImage(`fps/${theme}_${q}.webp`));
  if (imgs.some((q) => q === null)) return false;
  const gl = k.gl;
  const n = Math.min(1024, Math.max(...imgs.map((q) => q!.naturalWidth)), gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  // 평균 밝기는 작게 줄인 그림에서 잰다 (큰 그림의 점을 다 읽으면 들어갈 때 화면이 잠깐 멈춘다)
  const S = 64;
  const small = document.createElement('canvas');
  small.width = small.height = S;
  const q = small.getContext('2d', { willReadFrequently: true });
  if (g === null || q === null) return false;
  g.imageSmoothingQuality = q.imageSmoothingQuality = 'high';
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, k.tex);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, n, n, PARTS.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  imgs.forEach((img, i) => {
    g.drawImage(img!, 0, 0, n, n);
    q.drawImage(c, 0, 0, S, S);
    const d = q.getImageData(0, 0, S, S).data;
    let sum = 0;
    for (let o = 0; o < d.length; o += 4) sum += d[o] * 0.35 + d[o + 1] * 0.5 + d[o + 2] * 0.15;
    // 밝기는 예전 타일 그림에 맞춘다 (fps.ts face와 같다)
    k.lum[i] = Math.max(0.35, Math.min(2.5, lum(PARTS[i]) / Math.max(1, sum / (S * S))));
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, c);
  });
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  // 비스듬히 보이는 바닥이 멀리서도 뭉개지지 않게
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an !== null) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
  k.theme = theme;
  k.texN = n;
  gl.uniform1fv(k.loc.uLum, k.lum);
  gl.uniform1f(k.loc.uTexN, n);
  return true;
}

/** 이 테마를 그래픽 칩으로 그릴 수 있나 (그림이 다 왔고 기기가 받쳐 준다) */
export function glReady(theme: GlTheme, lum: (part: (typeof PARTS)[number]) => number): boolean {
  const k = open();
  return k !== null && loadTheme(k, theme, lum);
}

/** 그린 그림판 (실패하면 null) */
export function glDraw(v: GlView): HTMLCanvasElement | null {
  const k = kit;
  if (k === null || canvas === null) return null;
  const gl = k.gl;
  if (canvas.width !== v.rw || canvas.height !== v.rh) {
    canvas.width = v.rw;
    canvas.height = v.rh;
  }
  gl.viewport(0, 0, v.rw, v.rh);
  gl.activeTexture(gl.TEXTURE1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, v.rw, 2, 0, gl.RGBA, gl.FLOAT, v.cols);
  const n = v.W * v.H;
  if (data.length !== n * 4) data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    data[i * 4] = v.flags[i];
    data[i * 4 + 1] = v.ground === undefined ? 0 : v.ground[i];
    data[i * 4 + 2] = v.walls[i];
  }
  gl.activeTexture(gl.TEXTURE2);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, v.W, v.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  if (k.lit !== v.light) {
    k.lit = v.light;
    gl.activeTexture(gl.TEXTURE3);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, v.W, v.H, 0, gl.RED, gl.FLOAT, v.light);
  }
  gl.uniform4f(k.loc.uSize, v.rw, v.rh, v.hor, v.ph);
  gl.uniform4f(k.loc.uEye, v.x, v.y, v.ca, v.sa);
  gl.uniform4f(k.loc.uSide, v.px, v.py, v.gain, v.pulse);
  gl.uniform4f(k.loc.uMisc, v.now % 5654867, v.hot ? 1 : 0, v.W, v.H);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return gl.isContextLost() ? null : canvas;
}
