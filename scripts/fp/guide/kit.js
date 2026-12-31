// 1인칭 밑그림 공통: 3D 목각 손과 도형 (three.js 필요, 게임에는 들어가지 않는다). view()가 window.shot3(번호, 크기)를 만든다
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
const S3 = (sx, sy, z) => V(sx * z, -sy * z, -z);
/** 자루를 위에서 감아쥔 손. P 쥔 곳 · t 엄지 쪽 · h 손목에서 손마디 쪽 */
function gripBar(P, t, h, f, right, curl, thumb) { const ss = N(t), hh = N(h.clone().addScaledVector(ss, -h.dot(ss))), n = right ? ss.clone().cross(hh) : hh.clone().cross(ss); return hand(P.clone().addScaledVector(hh, -0.078).addScaledVector(n, -0.027), hh, ss, right, curl ?? [[58, 78, 44], [60, 80, 44], [62, 80, 44], [64, 78, 42]], thumb ?? [[0.45, 0.6, 0.6], [0.55, 0.45, 0.75], [0.55, 0.25, 0.85]], f, { splay: 1.5 }); }
/** 시위나 화살 끝을 잡은 오른손. P 잡은 곳 · str 엄지 쪽 · f 팔꿈치에서 손목 쪽 */
function drawHand(P, str, f, curl, o = {}) {
  const s = N(str); const h = N(f.clone().addScaledVector(s, -f.dot(s) * 0.85)); const ss = N(s.clone().addScaledVector(h, -s.dot(h))); const n = ss.clone().cross(h); // 손바닥은 왼쪽을 본다
  const W = P.clone().addScaledVector(h, -(o.reach ?? 0.132)).addScaledVector(n, -0.018).addScaledVector(ss, -0.0205); return hand(W, h, ss, true, curl, o.thumb ?? [[0.7, 0.5, 0.45], [0.85, 0.0, 0.55], [0.8, -0.3, 0.55]], f, o);
}
/** scenes 자세마다 그리는 함수 · mid 칸 가운데가 겨누는 곳에서 떨어진 자리 (화면 높이의 몇 배) */
export function view(scenes, mid) {
  window.shot3 = (k, size) => {
    scene = new THREE.Scene(); scene.add(new THREE.AmbientLight('#fff0e0', 1.25)); const L = new THREE.DirectionalLight('#ffe6c0', 2.4); L.position.set(-0.7, 1.2, 0.9); scene.add(L); const L2 = new THREE.DirectionalLight('#9ab8ff', 0.6); L2.position.set(1.4, 0.1, 0.3); scene.add(L2); scenes[k]();
    // 한 칸은 화면 높이의 1.24배를 담는다. 손과 무기는 0.84배로 놓는다
    const Q = 0.84, H = size / 1.24 * Q; const cam = new THREE.PerspectiveCamera((2 * Math.atan(0.5 * (size / H)) * 180) / Math.PI, 1, 0.02, 20); const C = mid(k); cam.setViewOffset(size, size, (C[0] * size) / 1.24, (C[1] * size) / 1.24, size, size);
    const r = window.R ?? (window.R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })); r.setPixelRatio(1); r.setSize(size, size, false); r.setClearColor(0, 0); r.outputColorSpace = THREE.SRGBColorSpace; r.render(scene, cam); return r.domElement.toDataURL('image/png');
  };
}
export { drawHand, THREE, RoundedBoxGeometry, STEEL, V, M, N, S3, add, rod, ball, caps, mixv, hand, gripBar, SKIN, SKIN2, NAIL, WRAP, WRAP2, SLEEVE, LEATHER, WOOD, WOOD2, HORN, STR, SHAFT, RED, PALE };
