// 활 밑그림: 3D 목각 손으로 만든 1인칭 활쏘기 여섯 자세 (three.js 필요, 게임에는 들어가지 않는다). window.shot3(번호, 크기)가 PNG를 돌려준다
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.03 });
const SKIN = M('#d09a74'), SKIN2 = M('#bd845e'), NAIL = M('#e8c4a8'), WRAP = M('#d8cbb0'), WRAP2 = M('#b8a888'), SLEEVE = M('#6a4630'), LEATHER = M('#4a2a1a'), WOOD = M('#b0752f'), WOOD2 = M('#7a4a20'), HORN = M('#3a3230'), STR = M('#f0e6c8'), SHAFT = M('#a87a48'), RED = M('#b02a20'), PALE = M('#e0d4b8'), STEEL = new THREE.MeshStandardMaterial({ color: '#c8ccd0', roughness: 0.35, metalness: 0.4 });
for (const m of [RED, PALE]) m.side = THREE.DoubleSide;
let scene;
const add = (g, m) => { const o = new THREE.Mesh(g, m); scene.add(o); return o; };
function rod(a, b, r0, r1, m) { const d = b.clone().sub(a); const L = d.length(); if (L < 1e-5) return; const o = add(new THREE.CylinderGeometry(r1, r0, L, 20), m); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; }
const ball = (p, r, m) => { const o = add(new THREE.SphereGeometry(r, 20, 16), m); o.position.copy(p); return o; };
const caps = (a, b, r0, r1, m) => { rod(a, b, r0, r1, m); ball(a, r0, m); ball(b, r1, m); };
const N = (v) => v.clone().normalize();
const mixv = (...a) => { const o = V(0, 0, 0); for (let i = 0; i < a.length; i += 2) o.addScaledVector(a[i], a[i + 1]); return o; };
/** 손. W 손목 · h 손목에서 손마디 쪽 · s 엄지 쪽 · right · curl 손가락마다 [밑, 가운데, 끝] 굽힘(도) · thumb [[h,s,n] 세 마디] · f 팔꿈치에서 손목 쪽 */
function hand(W, h, s, right, curl, thumb, f, o = {}) {
  h = N(h); s = N(s.clone().addScaledVector(h, -s.dot(h))); const n = right ? s.clone().cross(h) : h.clone().cross(s);
  const at = (H, S, Q) => W.clone().addScaledVector(h, H).addScaledVector(s, S).addScaledVector(n, Q);
  // 손바닥: 손목 쪽이 좁다
  for (let i = 0; i < 4; i++) { const S = 0.03 - i * 0.0195; caps(at(0.004, S * 0.62, 0), at(0.086 - i * 0.004 - (i === 3 ? 0.006 : 0), S, 0), 0.0165, 0.0128, SKIN); }
  caps(at(0.012, 0.02, 0.012), at(0.05, 0.026, 0.012), 0.019, 0.013, SKIN); caps(at(0.012, -0.018, 0.01), at(0.055, -0.024, 0.008), 0.017, 0.012, SKIN);
  const len = [[0.043, 0.026, 0.02], [0.047, 0.03, 0.021], [0.044, 0.028, 0.021], [0.034, 0.021, 0.018]]; const tips = [];
  for (let i = 0; i < 4; i++) {
    let p = at(0.088 - i * 0.004 - (i === 3 ? 0.006 : 0), 0.03 - i * 0.0195, 0); let t = 0; const sp = ((o.splay ?? 3) * (1.2 - i)) * Math.PI / 180; const hh = N(mixv(h, Math.cos(sp), s, Math.sin(sp)));
    for (let j = 0; j < 3; j++) { t += (curl[i][j] * Math.PI) / 180; const d = mixv(hh, Math.cos(t), n, Math.sin(t)); const q = p.clone().addScaledVector(d, len[i][j]); const r = (i === 3 ? 0.0085 : 0.0098) - j * 0.0008; caps(p, q, r + 0.0006, r, j % 2 ? SKIN2 : SKIN); if (j === 2) { const back = mixv(hh, -Math.sin(t), n, Math.cos(t)); const c = q.clone().addScaledVector(d, -0.004).addScaledVector(back, -r * 0.62); const e = add(new THREE.SphereGeometry(0.0068, 14, 10), NAIL); e.scale.set(1, 0.45, 1.25); e.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(back.clone().cross(d), back, d)); e.position.copy(c); tips.push(q); } p = q; }
  }
  let p = at(0.022, 0.03, 0.012); const tl = [0.036, 0.032, 0.025]; for (let j = 0; j < 3; j++) { const d = N(at(...thumb[j]).sub(W)); const q = p.clone().addScaledVector(d, tl[j]); caps(p, q, 0.0148 - j * 0.0016, 0.0132 - j * 0.0014, j % 2 ? SKIN2 : SKIN); p = q; }
  // 팔뚝: 붕대와 소매
  f = N(f); const b = f.clone().multiplyScalar(-1); caps(W.clone().addScaledVector(h, 0.006), W.clone().addScaledVector(b, 0.03), 0.0235, 0.026, SKIN); const w = W.clone().addScaledVector(b, 0.016); const m = 7; for (let i = 0; i < m; i++) rod(w.clone().addScaledVector(b, 0.02 * i), w.clone().addScaledVector(b, 0.02 * (i + 1) + 0.002), 0.029 + i * 0.0017, 0.0307 + i * 0.0017, i % 2 ? WRAP2 : WRAP);
  const z = w.clone().addScaledVector(b, 0.02 * m); rod(z, z.clone().addScaledVector(b, 0.026), 0.046, 0.048, LEATHER); rod(z, z.clone().addScaledVector(b, 0.5), 0.0435, 0.064, SLEEVE);
  return { at, tips, n, h, s };
}
/** 활. G 쥔 곳 · d 위쪽 · e 시위 쪽 · bend 휘는 정도 · N 시위를 당긴 곳 */
function bow(G, d, e, bend, Nk) {
  d = N(d); e = N(e.clone().addScaledVector(d, -e.dot(d))); const side = d.clone().cross(e); const tips = [];
  for (const u of [1, -1]) {
    const pts = []; const n = 60; for (let i = 0; i <= n; i++) { const t = i / n; const y = 0.05 + t * (0.46 - bend * 0.05); const x = (0.02 + bend * 0.11) * 1.4 * t ** 1.9 + 0.04 * t - 0.034 * (Math.max(0, t - 0.84) / 0.16) ** 1.6; pts.push(G.clone().addScaledVector(d, u * y).addScaledVector(e, x)); }
    const K = 14, part = (i0, i1, mat) => { const P = [], I = []; for (let i = i0; i <= i1; i++) { const t = i / n; const w = 0.0165 * (1 - t * 0.6), th = 0.0098 * (1 - t * 0.45); const D = N(pts[Math.min(n, i + 1)].clone().sub(pts[Math.max(0, i - 1)])); const Z = N(side.clone().cross(D)); for (let k = 0; k < K; k++) { const q = (k / K) * Math.PI * 2; P.push(...pts[i].clone().addScaledVector(side, Math.cos(q) * w).addScaledVector(Z, Math.sin(q) * th).toArray()); } } for (let i = 0; i < i1 - i0; i++) for (let k = 0; k < K; k++) { const A = i * K + k, B = i * K + ((k + 1) % K); I.push(A, A + K, B, B, A + K, B + K); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); mat.side = THREE.DoubleSide; add(g, mat); };
    part(0, 8, WOOD2); part(8, 52, WOOD); part(52, n, HORN); rod(pts[52].clone().addScaledVector(d, -u * 0.006), pts[52].clone().addScaledVector(d, u * 0.006), 0.0125, 0.0125, WRAP2);
    tips.push(pts[n - 5]);
  }
  rod(G.clone().addScaledVector(d, -0.055), G.clone().addScaledVector(d, 0.055), 0.0165, 0.0165, LEATHER); for (const u of [1, -1]) rod(G.clone().addScaledVector(d, u * 0.055), G.clone().addScaledVector(d, u * 0.066), 0.0185, 0.0185, WRAP2);
  const mid = Nk ?? tips[0].clone().lerp(tips[1], 0.5); for (const t of tips) rod(t, mid, 0.0019, 0.0019, STR); return { tips, d, e, side };
}
function arrow(a, dir, L = 0.74) {
  const u = N(dir); const b = a.clone().addScaledVector(u, L); rod(a, b, 0.0042, 0.0042, SHAFT); const c = add(new THREE.ConeGeometry(0.011, 0.045, 4), STEEL); c.position.copy(b).addScaledVector(u, 0.02); c.quaternion.setFromUnitVectors(V(0, 1, 0), u); rod(a.clone().addScaledVector(u, -0.004), a.clone().addScaledVector(u, 0.014), 0.0055, 0.0055, HORN);
  const up = N(V(0, 1, 0).addScaledVector(u, -u.y)), rt = u.clone().cross(up); for (let k = 0; k < 3; k++) { const t = (90 + k * 120) * Math.PI / 180; const o = mixv(up, Math.sin(t), rt, Math.cos(t)); const g = new THREE.BufferGeometry(); const q = [[0.02, 0.004], [0.03, 0.02], [0.1, 0.014], [0.125, 0.004]].map(([x, y]) => a.clone().addScaledVector(u, x).addScaledVector(o, y)); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => q[i].toArray()), 3)); g.computeVertexNormals(); add(g, k === 0 ? PALE : RED); }
}
const S3 = (sx, sy, z) => V(sx * z, -sy * z, -z);
// 활을 미는 왼손: 엄지와 검지 사이로 활이 지나고, 손마디가 비스듬하다
const GRIP = [[52, 78, 40], [58, 80, 42], [62, 82, 42], [64, 80, 40]];
function bowHand(G, d, f, o = {}) {
  const u = N(d); const fw = N(V(0, 0, -1).addScaledVector(u, u.z)); const rt = fw.clone().cross(u).normalize(); // 앞 · 오른쪽
  const h = mixv(fw, o.hf ?? 0.8, rt, o.hr ?? -0.42, u, o.hu ?? 0.4); const s = mixv(rt, 0.72, u, 0.62, fw, 0.1); const hh = N(h), ss = N(s.clone().addScaledVector(hh, -s.dot(hh))), n = hh.clone().cross(ss);
  const W = G.clone().addScaledVector(hh, -0.062).addScaledVector(n, -0.03).addScaledVector(ss, -0.012); return hand(W, h, s, false, o.curl ?? GRIP, o.thumb ?? [[0.5, 0.75, 0.35], [0.75, 0.25, 0.6], [0.7, -0.15, 0.7]], f);
}
// 시위를 건 오른손: 검지는 화살 위, 중지와 약지는 화살 아래
const HOOK = [[18, 92, 52], [14, 96, 54], [18, 94, 52], [50, 88, 50]], LOOSE = [[4, 26, 16], [0, 22, 14], [4, 28, 18], [16, 38, 24]];
function drawHand(P, str, f, curl, o = {}) {
  const s = N(str); const h = N(f.clone().addScaledVector(s, -f.dot(s) * 0.85)); const ss = N(s.clone().addScaledVector(h, -s.dot(h))); const n = ss.clone().cross(h); // 손바닥은 왼쪽을 본다
  const W = P.clone().addScaledVector(h, -(o.reach ?? 0.132)).addScaledVector(n, -0.018).addScaledVector(ss, -0.0205); return hand(W, h, ss, true, curl, o.thumb ?? [[0.7, 0.5, 0.45], [0.85, 0.0, 0.55], [0.8, -0.3, 0.55]], f, o);
}
/** 자루를 위에서 감아쥔 손. P 쥔 곳 · t 엄지 쪽 · h 손목에서 손마디 쪽 */
function gripBar(P, t, h, f, right, curl) { const ss = N(t), hh = N(h.clone().addScaledVector(ss, -h.dot(ss))), n = right ? ss.clone().cross(hh) : hh.clone().cross(ss); return hand(P.clone().addScaledVector(hh, -0.078).addScaledVector(n, -0.027), hh, ss, right, curl ?? [[58, 78, 44], [60, 80, 44], [62, 80, 44], [64, 78, 42]], [[0.45, 0.6, 0.6], [0.55, 0.45, 0.75], [0.55, 0.25, 0.85]], f, { splay: 1.5 }); }
const AIM = S3(0, -0.03, 2.6);
/** 화살이 겨누는 곳을 가리키도록 활을 쥔 곳을 셈한다 */
function gripFor(nk, z, aim, d) { const u = (z + nk.z) / (nk.z - aim.z); const R = nk.clone().lerp(aim, u); return [R.clone().addScaledVector(N(d), -0.058).add(V(0.016, 0, 0)), R]; }
const LEFT = V(0.26, 0.5, -0.83);
const SCENES = {
  // 들고 있기: 활을 비스듬히 낮추고, 건 화살에 손가락만 얹었다
  1: () => { const d = V(0.5, 0.86, -0.08), e = V(0.34, -0.12, 0.93); const nk = S3(0.46, 0.31, 0.5); const [G, R] = gripFor(nk, 0.68, S3(-0.16, 0.12, 2.6), d); bow(G, d, e, 0.05, nk); bowHand(G, d, V(0.2, 0.62, -0.76)); arrow(nk, R.clone().sub(nk)); drawHand(nk, d, V(-0.5, 0.5, -0.71), HOOK); },
  // 막기: 활을 비스듬히 가로로 들어 두 손으로 버틴다
  2: () => { const d = V(0.84, -0.54, 0.02), e = V(-0.2, -0.45, 0.87); const G = S3(0.1, 0.05, 0.7); bow(G, d, e, 0.04); const nd = N(d); gripBar(G, nd, V(0.1, 0.8, -0.6), V(0.2, 0.8, -0.56), false); gripBar(G.clone().addScaledVector(nd, 0.25).addScaledVector(N(e.clone().addScaledVector(nd, -e.dot(nd))), 0.022), nd.clone().multiplyScalar(-1), V(0.05, 0.8, -0.6), V(-0.12, 0.84, -0.53), true); },
  // 화살 걸기: 오른손이 새 화살을 집어 활 위에 얹는다
  3: () => { const d = V(0.36, 0.93, -0.06), e = V(0.5, -0.1, 0.86); const nk = S3(0.5, 0.36, 0.43); const [G, R] = gripFor(nk, 0.7, S3(-0.1, -0.35, 2.6), d); bow(G, d, e, 0.05); bowHand(G, d, V(0.22, 0.57, -0.79)); arrow(nk, R.clone().sub(nk)); drawHand(nk.clone(), V(0.1, 0.95, 0.3), V(-0.56, 0.42, -0.72), [[34, 62, 28], [40, 72, 34], [48, 80, 40], [54, 82, 44]], { reach: 0.128, thumb: [[0.7, 0.55, 0.4], [0.95, 0.1, 0.25], [0.98, -0.1, 0.12]] }); },
  // 반쯤 당기기 · 끝까지 당기기 · 쏜 직후
  4: () => draw(0.45), 5: () => draw(1), 6: () => draw(0, true),
};
function draw(p, shot = false) {
  const d = V(0.17, 0.98, -0.04); const nk = S3(0.27, 0.19, 0.53).lerp(S3(0.44, 0.29, 0.34), p); const z = 0.68 + 0.08 * p; const [G, R] = gripFor(shot ? S3(0.44, 0.29, 0.34) : nk, shot ? 0.76 : z, AIM, d);
  if (!shot) { const q = nk.clone().sub(G); q.y = 0; bow(G, d, N(q).lerp(V(0.7, 0, 0.7), 0.4), 0.1 + p * 0.8, nk); bowHand(G, d, LEFT); arrow(nk, R.clone().sub(nk)); drawHand(nk, V(0.06, 1, 0.05), V(-0.5, 0.26, -0.82), HOOK); }
  else { const g = G.clone().add(V(-0.006, 0.004, -0.02)), d2 = V(0.12, 0.98, -0.18); bow(g, d2, V(0.55, 0, 0.83), 0.02); bowHand(g, d2, LEFT, { curl: [[34, 56, 30], [40, 64, 32], [46, 68, 34], [50, 70, 34]] }); drawHand(S3(0.5, 0.27, 0.36), V(0.1, 1, 0.08), V(-0.46, 0.24, -0.85), LOOSE, { reach: 0.15, splay: 7, thumb: [[0.75, 0.6, 0.2], [0.9, 0.35, 0.25], [0.95, 0.2, 0.2]] }); }
}
window.shot3 = (k, size) => { scene = new THREE.Scene(); scene.add(new THREE.AmbientLight('#fff0e0', 1.25)); const L = new THREE.DirectionalLight('#ffe6c0', 2.4); L.position.set(-0.7, 1.2, 0.9); scene.add(L); const L2 = new THREE.DirectionalLight('#9ab8ff', 0.6); L2.position.set(1.4, 0.1, 0.3); scene.add(L2); SCENES[k]();
  // 한 칸은 화면 높이의 1.24배를 담는다. 손과 활은 0.84배로 놓는다
  const Q = 0.84, H = size / 1.24 * Q; const cam = new THREE.PerspectiveCamera((2 * Math.atan(0.5 * (size / H)) * 180) / Math.PI, 1, 0.02, 20); const C = [k === 2 ? 0.14 : 0.3, 0.06]; cam.setViewOffset(size, size, (C[0] * size) / 1.24, (C[1] * size) / 1.24, size, size); const r = window.R ?? (window.R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })); r.setPixelRatio(1); r.setSize(size, size, false); r.setClearColor(0, 0); r.outputColorSpace = THREE.SRGBColorSpace; r.render(scene, cam); return r.domElement.toDataURL('image/png'); };
