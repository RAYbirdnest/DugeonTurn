// 1인칭 벽 · 바닥 · 천장을 그래픽 칩(WebGL2)으로 그린다 (v7.6): 화면 해상도 그대로 또렷하게.
// 세로줄마다의 벽 거리는 fps.ts가 셈해 넘겨주고(cols), 여기서는 점마다 색만 정한다. 색과 빛의 규칙은 fps.ts의 castRays와 같게 유지한다.
// WebGL2가 없거나 느린 흉내(소프트웨어)뿐이면 false를 돌려주고, fps.ts가 예전 방식으로 그린다.
import { fogThin, lampDim, MOODS } from './fpsMood';
import { propImage } from './props';
import { FINE_TOP, type FineLight } from './torches';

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
  light: FineLight;
  /** 잔 요철과 얼룩까지 그린다 (느린 기기에서는 끈다) */
  fine: boolean;
  /** 세로줄마다 8칸: 거리 · u · 종류(0 벽 1 문 2 금 간 벽) · 밝기 | 횃불 빛 · 구석 그늘 · u의 가로 변화 · 벽을 따라 잰 자리 */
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
uniform vec4 uMood;   // 던전 종류(0 지하 1 성 2 심연) · 안개 짙기 · 잔 요철 · 빛 지도 배율
uniform float uLamp;  // 등불이 어두워지는 정도 (1 보통)
uniform vec3 uAmb;
uniform vec3 uFire;
uniform vec3 uFog;
uniform float uLum[5];
uniform float uMean[5];
uniform float uTexN;
uniform sampler2D uNoise;
out vec4 frag;

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + 40000);
  uint h = q.x * 374761393u + q.y * 668265263u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return float(h ^ (h >> 16)) / 4294967296.0;
}
// 미리 만들어 둔 잡티 그림(256칸)을 읽는다: 점마다 셈하면 휴대폰에 무겁다
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0, 0.0).r;
}
// 그림의 점보다 화면의 점이 더 촘촘할 만큼 가까우면 잔 돌결을 얹는다 (멀면 0)
float grit(vec2 p, float texel) {
  float near = clamp((0.95 - texel) * 1.6, 0.0, 1.0);
  if (near <= 0.0) return 1.0;
  float n = noise(p * 190.0) * 0.6 + noise(p * 410.0) * 0.4 - 0.5;
  return 1.0 + n * 0.26 * near;
}
// 돌 그림의 한 점 (0~1). 요철과 돌 틈도 이 값에서 잰다
vec3 raw(float layer, vec2 p, vec2 gx, vec2 gy) { return textureGrad(uTex, vec3(p, layer), gx, gy).rgb; }
vec3 stone(vec3 r, float layer, vec2 p, float texel) { return r * 255.0 * uLum[int(layer)] * (uMood.z > 0.5 ? grit(p, texel) : 1.0); }
// 횃불 빛 (torches.ts의 촘촘한 빛 지도)
float lightAt(vec2 p) { return textureLod(uLight, p / uMisc.zw, 0.0).r * uMood.w; }
// 돌의 높낮이: 밝은 곳을 높은 곳으로 본다. 가까울 때만 셈한다
const vec3 GRAY = vec3(0.35, 0.5, 0.15);
vec2 slope(float layer, vec2 p, float o, float e, float texel) {
  float lod = log2(max(1.0, texel));
  return vec2(dot(textureLod(uTex, vec3(p + vec2(e, 0), layer), lod).rgb, GRAY), dot(textureLod(uTex, vec3(p + vec2(0, e), layer), lod).rgb, GRAY)) - o;
}
// 빛이 오는 쪽을 보는 면은 밝고 등진 면은 어둡다
float relief(vec2 s, vec2 toward, float power) { return clamp(1.0 - dot(s, toward) * power, 0.5, 1.6); }
// 거리만큼 섞이는 안개. 횃불 곁의 안개는 불빛을 머금는다
vec3 mist(vec3 c, float d, float L) {
  float k = exp(-pow(d * uMood.y, 1.5));
  return mix(uFog + uFire * L * 15.0, c, k);
}
// 돌 틈 (그림에서 어두운 줄): 심연에서는 이 사이로 불씨가 비친다
float seam(float layer, float o) { return smoothstep(0.62, 0.3, o / uMean[int(layer)]); }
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
float oilAt(ivec2 c) { return inside(c) && cell(c).g == 3 ? 1.0 : 0.0; }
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
  if (f == 15) {
    float an = q > 0.0 ? atan(c.y, c.x) : 0.0;
    float r = sqrt(q) + 0.05 * sin(an * 4.0 + i.x * 2.0 + i.y * 3.0) + 0.02 * sin(an * 9.0);
    float bub = sin(w.x * 11.0 + now / 700.0) * sin(w.y * 13.0 - now / 900.0) > 0.8 ? 70.0 : 0.0;
    return vec4(58.0 + bub, 112.0 + bub, 22.0 + bub * 0.4, r < 0.42 ? 0.8 : r < 0.46 ? 0.5 : 0.0);
  }
  if (f == 16) return vec4(190, 90, 255, edge || (q > 0.1 && q < 0.13) ? 0.9 : 0.2);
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
  float l = min(1.08, 1.3 / (1.0 + d * d * 0.52 * uLamp));
  float k = (isFloor ? l * 1.3 : l * 0.62) * uSide.z;
  float L0 = lightAt(w);
  float L = L0 * (isFloor ? 1.05 : 0.55) * uSide.z;
  float layer = 2.0;
  if (isFloor) {
    uint h = (uint(c.x) * 73856093u) ^ (uint(c.y) * 19349663u);
    layer = h % 20u < 12u ? 0.0 : 1.0;
  }
  float ka = 1.0, kf = 1.0;
  vec3 base = raw(layer, w, gx, gy);
  float o = dot(base, GRAY);
  float foot = max(length(gx), length(gy));
  float texel = foot * uTexN;
  if (uMood.z > 0.5 && isFloor && d < 4.6) {
    vec2 s = slope(layer, w, o, max(1.6 / uTexN, foot), texel);
    float near = 1.0 - smoothstep(3.0, 4.6, d);
    // 내 등불은 눈 쪽에서 비스듬히, 횃불은 밝아지는 쪽에서 온다
    vec2 eye = (uEye.xy - w) / max(0.4, d);
    ka = mix(1.0, relief(s, eye, 2.3), near);
    vec2 g = vec2(lightAt(w + vec2(0.34, 0)) - L0, lightAt(w + vec2(0, 0.34)) - L0);
    kf = mix(1.0, relief(s, g / (length(g) + 0.05), 3.4), near);
  }
  vec3 col = stone(base, layer, w, texel) * (uAmb * k * 0.97 * ka + uFire * L * 1.15 * kf);
  float shut = 1.0;
  ivec4 m = inside(c) ? cell(c) : ivec4(0);
  if (m.b != 0) {
    shut = mix(corner(m.b, p), 1.0, smoothstep(6.0, 7.0, d));
    col *= shut;
  }
  if (uMood.z > 0.5) {
    // 넓은 얼룩: 같은 돌이 되풀이되는 티를 지운다
    float big = noise(w * 0.62 + 3.0);
    col *= 0.84 + 0.32 * big;
    if (isFloor && uMood.x < 0.5) {
      // 지하: 젖은 자리는 어둡고, 너머의 불빛이 어린다. 구석에는 이끼
      float wet = smoothstep(0.56, 0.74, noise(w * 0.55 + 20.0));
      float glint = lightAt(w + normalize(dir) * 1.1);
      col = col * (1.0 - 0.32 * wet) + uFire * wet * glint * 20.0 * smoothstep(0.6, 2.4, d);
      float moss = smoothstep(0.93, 0.68, shut) * smoothstep(0.35, 0.7, noise(w * 2.7));
      col = mix(col, dot(col, vec3(0.36, 0.5, 0.14)) * vec3(0.78, 1.06, 0.52), 0.6 * moss);
    } else if (isFloor && uMood.x < 1.5) {
      // 성: 닳아 윤이 나는 돌
      float glint = lightAt(w + normalize(dir) * 1.3);
      col += uFire * glint * 11.0 * smoothstep(0.8, 3.0, d) * (0.5 + big);
    } else if (isFloor) {
      // 심연: 재가 쌓인 자리. 불씨 금은 벽 가까이에만 (붉은 칸과 헷갈리지 않게)
      float ash = smoothstep(0.5, 0.8, noise(w * 0.8 + 40.0));
      col = mix(col, vec3(dot(col, vec3(0.4, 0.45, 0.15))) * vec3(0.86, 0.8, 0.78), 0.42 * ash);
      float hot = smoothstep(0.97, 0.7, shut) * seam(layer, o) * smoothstep(0.42, 0.7, noise(w * 1.1 + 70.0));
      col += vec3(225, 74, 14) * hot * 0.7;
    }
  }
  if (!inside(c)) return mist(col, d, L0);
  if (!isFloor) return mist(col, d, L0);
  if (m.g == 2) {
    vec4 n = vec4(pitAt(c + ivec2(-1, 0)), pitAt(c + ivec2(1, 0)), pitAt(c + ivec2(0, -1)), pitAt(c + ivec2(0, 1)));
    vec4 e = mix(vec4(p.x, 1.0 - p.x, p.y, 1.0 - p.y), vec4(1), n);
    float rim = min(min(e.x, e.y), min(e.z, e.w)) + 0.025 * sin(p.x * 31.0 + p.y * 27.0);
    float q = rim < 0.09 ? 0.75 : rim < 0.2 ? 0.28 * (1.0 - (rim - 0.09) / 0.11) : 0.0;
    col = col * q + vec3(3, 2, 4);
  } else if (m.g == 3) {
    // 기름: 가장자리가 둥글고 들쭉날쭉한 웅덩이. 번들거리며 너머의 불빛이 어린다
    vec4 n = vec4(oilAt(c + ivec2(-1, 0)), oilAt(c + ivec2(1, 0)), oilAt(c + ivec2(0, -1)), oilAt(c + ivec2(0, 1)));
    vec4 e = mix(vec4(p.x, 1.0 - p.x, p.y, 1.0 - p.y), vec4(1), n);
    vec2 r = max(vec2(0.42) - vec2(min(e.x, e.y), min(e.z, e.w)), 0.0);
    float rim = 0.42 - length(r) + 0.17 * (noise(w * 3.1) - 0.5) + 0.05 * (noise(w * 9.0) - 0.5);
    float on = smoothstep(0.05, 0.12, rim);
    float s = sin(w.x * 5.1 + sin(w.y * 3.7) * 1.6);
    float far = lightAt(w + normalize(dir) * 1.2);
    vec3 oil = col * vec3(0.3, 0.27, 0.26) + vec3(8, 6, 6) + s * vec3(5, 4, 5) + uFire * far * (16.0 + 9.0 * s) * smoothstep(0.5, 3.0, d);
    // 얇은 가장자리는 빛을 받아 테가 진다
    oil += (uFire * L * 26.0 + uAmb * k * 9.0) * smoothstep(0.05, 0.1, rim) * (1.0 - smoothstep(0.1, 0.17, rim));
    col = mix(col * mix(1.0, 0.72, smoothstep(-0.06, 0.05, rim)), oil, on);
  } else if (m.g == 1) {
    vec2 h = fract(p * 3.0) - 0.5;
    bool line = p.x < 0.04 || p.x > 0.96 || p.y < 0.04 || p.y > 0.96;
    col = (col.r + col.g + col.b) * 0.24 * vec3(1, 0.98, 1.06);
    if (dot(h, h) < 0.045 || line) {
      col *= 0.2;
      if (uMisc.y > 0.5 && !line) col.r += 150.0;
    }
  }
  col = mist(col, d, L0);
  if (m.r != 0) {
    // 위험한 칸과 스킬 칸은 안개에 묻히지 않는다
    vec4 a = mark(m.r, w, i, p);
    col = mix(col, a.rgb, a.a);
  }
  return col;
}

vec3 wall(vec4 a, vec4 b, float dy, float hh) {
  float q = clamp(dy / hh + 0.5, 0.0, 1.0);
  float pad = 0.5 / uTexN;
  // 불꽃은 벽 한가운데보다 조금 위에 걸린다: 위아래로도 둥글게 번진다
  float up = q - 0.42;
  float L = b.x <= 0.001 ? 0.0 : 1.0 / (1.0 / b.x + 2.9 * up * up);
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
  float layer = a.z > 0.5 && a.z < 1.5 ? 4.0 : 3.0;
  vec2 at = vec2(u, clamp(q, pad, 1.0 - pad));
  vec2 gx = vec2(b.z, 0), gy = vec2(0, 1.0 / hh);
  float ka = 1.0, kf = 1.0;
  vec3 base = raw(layer, at, gx, gy);
  float o = dot(base, GRAY);
  float foot = max(abs(b.z), 1.0 / hh);
  float texel = foot * uTexN;
  if (uMood.z > 0.5 && a.x < 4.6) {
    vec2 s = slope(layer, at, o, max(1.6 / uTexN, foot), texel);
    float near = 1.0 - smoothstep(3.0, 4.6, a.x);
    // 내 등불은 위에서, 횃불은 옆 줄이 밝아지는 쪽과 불꽃 높이에서 온다
    ka = mix(1.0, relief(s, vec2(0, -0.8), 1.9), near);
    int x = int(gl_FragCoord.x);
    int step_ = max(2, int(uSize.x) / 90);
    float r = texelFetch(uCols, ivec2(min(int(uSize.x) - 1, x + step_), 1), 0).x - texelFetch(uCols, ivec2(max(0, x - step_), 1), 0).x;
    vec2 g = vec2(r * sign(b.z) * 5.0, -up * b.x * 2.4);
    kf = mix(1.0, relief(s, g / (length(g) + 0.12), 3.0), near);
  }
  vec3 col = stone(base, layer, at, texel) * (uAmb * a.w * 1.22 * ka + uFire * L * 1.45 * kf) * b.y * m;
  if (uMood.z > 0.5 && layer < 3.5) {
    float s = b.w;
    float big = noise(vec2(s * 0.8, q * 0.9 + 5.0));
    col *= 0.84 + 0.32 * big;
    if (uMood.x < 0.5) {
      // 지하: 물이 흘러내린 자국과 아래쪽 이끼
      float damp = smoothstep(0.45, 0.8, noise(vec2(s * 1.4 + 9.0, q * 0.7))) * (0.45 + 0.55 * noise(vec2(s * 11.0, q * 1.3)));
      col *= 1.0 - 0.42 * damp * (1.0 - 0.5 * q);
      float moss = smoothstep(0.52, 0.86, noise(vec2(s * 2.1, q * 2.4 + 30.0)) * 0.62 + (q - 0.5) * 0.72);
      col = mix(col, dot(col, vec3(0.36, 0.5, 0.14)) * vec3(0.72, 1.06, 0.48), 0.62 * moss);
    } else if (uMood.x < 1.5) {
      // 성: 천장에서 내려온 검은 때와 바랜 돌
      float drip = noise(vec2(s * 2.3, 14.0)) * 0.62 + noise(vec2(s * 9.0, q * 0.6 + 3.0)) * 0.38;
      float soot = smoothstep(0.3, 0.95, drip + 0.42 - q * 0.8);
      col *= 1.0 - 0.44 * soot;
      col = mix(col, vec3(dot(col, vec3(0.34, 0.5, 0.16))) * vec3(0.92, 0.98, 1.1), 0.34 * smoothstep(0.5, 0.8, big));
    } else {
      // 심연: 돌 틈으로 비치는 불씨. 아래로 갈수록 많다
      float place = smoothstep(0.46, 0.82, noise(vec2(s * 1.1 + 60.0, q * 1.3)) * 0.74 + q * 0.36);
      float hot = seam(layer, o) * place;
      col *= 1.0 - 0.34 * smoothstep(0.45, 0.85, noise(vec2(s * 2.6, q * 1.7 + 80.0)));
      col += vec3(255, 108, 24) * hot * 1.15 + vec3(96, 24, 5) * place * 0.34;
    }
  }
  return mist(col, a.x, L);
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
  mean: Float32Array;
  texN: number;
  lit: FineLight | null;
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
  for (const k of ['uTex', 'uCols', 'uMap', 'uLight', 'uSize', 'uEye', 'uSide', 'uMisc', 'uMood', 'uLamp', 'uAmb', 'uFire', 'uFog', 'uLum', 'uMean', 'uNoise', 'uTexN']) loc[k] = gl.getUniformLocation(prog, k);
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
  const k: Kit = { gl, loc, tex: make(0, gl.TEXTURE_2D_ARRAY), cols: make(1, gl.TEXTURE_2D), map: make(2, gl.TEXTURE_2D), light: make(3, gl.TEXTURE_2D), theme: null, lum: new Float32Array(5), mean: new Float32Array(5), texN: 512, lit: null };
  // 빛 지도는 점 사이를 부드럽게 잇는다
  gl.activeTexture(gl.TEXTURE3);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  // 잡티 그림: 늘 같은 무늬가 나오게 정해진 수열로 채운다
  const spots = new Uint8Array(256 * 256);
  let seed = 20270101;
  for (let i = 0; i < spots.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    spots[i] = seed >>> 24;
  }
  make(4, gl.TEXTURE_2D);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, spots);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.uniform1i(loc.uNoise, 4);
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
    // 셰이더에서 돌 틈(평균보다 어두운 곳)을 가릴 때 쓴다
    for (let o = 0; o < d.length; o += 4) sum += d[o] * 0.35 + d[o + 1] * 0.5 + d[o + 2] * 0.15;
    // 밝기는 예전 타일 그림에 맞춘다 (fps.ts face와 같다)
    k.lum[i] = Math.max(0.35, Math.min(2.5, lum(PARTS[i]) / Math.max(1, sum / (S * S))));
    k.mean[i] = Math.max(0.02, sum / (S * S) / 255);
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
  gl.uniform1fv(k.loc.uMean, k.mean);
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, v.light.w, v.light.h, 0, gl.RED, gl.UNSIGNED_BYTE, v.light.data);
  }
  gl.uniform4f(k.loc.uSize, v.rw, v.rh, v.hor, v.ph);
  gl.uniform4f(k.loc.uEye, v.x, v.y, v.ca, v.sa);
  gl.uniform4f(k.loc.uSide, v.px, v.py, v.gain, v.pulse);
  gl.uniform4f(k.loc.uMisc, v.now % 5654867, v.hot ? 1 : 0, v.W, v.H);
  const mood = MOODS[k.theme ?? 'dungeon'];
  gl.uniform1f(k.loc.uLamp, lampDim());
  gl.uniform4f(k.loc.uMood, k.theme === 'castle' ? 1 : k.theme === 'inferno' ? 2 : 0, mood.thick * fogThin(), v.fine ? 1 : 0, FINE_TOP);
  gl.uniform3f(k.loc.uAmb, ...mood.amb);
  gl.uniform3f(k.loc.uFire, ...mood.fire);
  gl.uniform3f(k.loc.uFog, ...mood.fog);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return gl.isContextLost() ? null : canvas;
}
