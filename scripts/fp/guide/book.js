// 마법책 밑그림: 1인칭 책 여섯 자세 (들고 있기 · 책장 넘기기 · 기운 모으기 · 손바닥으로 쏘기 · 들어 올리기 · 막기)
import { THREE, RoundedBoxGeometry, V, M, N, S3, add, rod, mixv, hand, drawHand, view } from './kit.js';
const COVER = M('#6e3a22'), SPINE = M('#542a18'), PAPER = M('#e6d8b4'), PAPER2 = M('#d6c496'), INK = M('#7a6242'), BRASS = new THREE.MeshStandardMaterial({ color: '#c8a04a', roughness: 0.4, metalness: 0.35 }), RIBBON = M('#4f7f9a');
PAPER.side = RIBBON.side = THREE.DoubleSide;
const PW = 0.165, PH = 0.235;
/** 책의 축. O 책등 가운데 · D 책장 위쪽 · u 책장이 보는 쪽 */
function frame(O, D, u) { const d = N(D), U = N(u.clone().addScaledVector(d, -u.dot(d))), R = d.clone().cross(U); return { O, D: d, U, R, at: (r, d1 = 0, c = 0) => O.clone().addScaledVector(R, r).addScaledVector(d, d1).addScaledVector(U, c) }; }
function slab(p, x, y, z, w, h, t, m, r = 0.003) { const o = add(new RoundedBoxGeometry(w, h, t, 3, r), m); o.position.copy(p); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); return o; }
/** 펼친 책. tilt 양쪽이 들린 각도(도) · turn 넘어가는 책장의 각도(도, 0 오른쪽 ~ 180 왼쪽) */
function open(X, { tilt = 13, turn = [] } = {}) {
  const a = (tilt * Math.PI) / 180;
  for (const e of [1, -1]) {
    const w = mixv(X.R, e * Math.cos(a), X.U, Math.sin(a)), n = mixv(X.U, Math.cos(a), X.R, -e * Math.sin(a)); const x = w.clone().multiplyScalar(e);
    const at = (r, d, c) => X.O.clone().addScaledVector(w, r).addScaledVector(X.D, d).addScaledVector(n, c);
    slab(at(0.092, 0, 0), x, X.D, n, 0.184, PH + 0.024, 0.009, COVER); slab(at(0.084, 0, 0.014), x, X.D, n, PW, PH, 0.02, PAPER2, 0.004); slab(at(0.08, 0, 0.0245), x, X.D, n, PW - 0.008, PH - 0.003, 0.003, PAPER, 0.001);
    for (const s of [1, -1]) slab(at(0.172, s * 0.118, 0.001), x, X.D, n, 0.03, 0.03, 0.0125, BRASS, 0.002);
    // 글줄과 마법진
    const line = (d, r0, r1) => slab(at((r0 + r1) / 2, d, 0.0264), x, X.D, n, r1 - r0, 0.0032, 0.0008, INK, 0.0002);
    if (e === 1) { for (let i = 0; i < 9; i++) line(0.09 - i * 0.021, 0.022, i % 3 === 2 ? 0.105 : 0.145); }
    else { const c = at(0.083, 0.03, 0.0266); for (const r of [0.047, 0.034]) { const g = add(new THREE.TorusGeometry(r, 0.0015, 6, 48), INK); g.position.copy(c); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, X.D, n)); } for (let k = 0; k < 3; k++) { const q = (i) => { const t = ((90 + i * 120) * Math.PI) / 180; return c.clone().addScaledVector(x, Math.cos(t) * 0.034).addScaledVector(X.D, Math.sin(t) * 0.034); }; rod(q(k), q(k + 1), 0.0013, 0.0013, INK); } for (let i = 0; i < 3; i++) line(-0.05 - i * 0.02, 0.022, i === 2 ? 0.1 : 0.145); }
  }
  slab(X.at(0, 0, -0.004), X.R, X.D, X.U, 0.03, PH + 0.024, 0.012, SPINE); rod(X.at(0.004, -0.11, 0.026), X.at(0.01, -0.165, 0.004), 0.0035, 0.0035, RIBBON);
  return turn.map(([deg, bend]) => leaf(X, deg, bend));
}
/** 넘어가는 책장 한 장. 바깥 모서리(위 끝 쪽)를 돌려준다 */
function leaf(X, deg, bend) {
  const n = 14; const P = [], I = []; let p = [0, 0.022]; for (let i = 0; i <= n; i++) { for (const s of [1, -1]) P.push(...X.at(p[0], (s * (PH - 0.004)) / 2, p[1]).toArray()); if (i < n) { const t = ((deg + bend * (i / n - 0.5)) * Math.PI) / 180; p = [p[0] + (Math.cos(t) * (PW - 0.006)) / n, p[1] + (Math.sin(t) * (PW - 0.006)) / n]; I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); add(g, PAPER); return { edge: (d) => X.at(p[0], d, p[1]) };
}
/** 덮은 책: 뒤표지가 보인다 */
function closed(X) {
  slab(X.at(0, 0, 0.021), X.R, X.D, X.U, 0.19, 0.262, 0.009, COVER); slab(X.at(0, 0, -0.021), X.R, X.D, X.U, 0.19, 0.262, 0.009, COVER); slab(X.at(-0.004, 0, 0), X.R, X.D, X.U, 0.172, 0.24, 0.036, PAPER2, 0.004); slab(X.at(0.093, 0, 0), X.R, X.D, X.U, 0.012, 0.262, 0.05, SPINE, 0.005);
  for (const c of [0.022, -0.022]) for (const r of [1, -1]) for (const s of [1, -1]) slab(X.at(r * 0.08, s * 0.116, c), X.R, X.D, X.U, 0.034, 0.034, 0.013, BRASS, 0.002);
  slab(X.at(-0.082, 0, 0), X.R, X.D, X.U, 0.036, 0.036, 0.058, SPINE, 0.004); rod(X.at(0.02, -0.12, 0), X.at(0.03, -0.17, 0.004), 0.004, 0.004, RIBBON);
}
// ---- 손
const CUP = [[8, 18, 12], [6, 16, 10], [8, 18, 12], [12, 22, 14]];
/** 한쪽 가장자리를 쥔 손: 손바닥과 손가락은 표지 뒤, 엄지는 책장 위. e 오른쪽 1 · 왼쪽 -1 · d 책장 위아래 자리 */
function edge(X, e, d, f, { tilt = 13, r = 0.2, c = -0.024, inward = 0.62, up = 0.78, thumb = [[0.3, 0.4, 0.85], [0.5, -0.5, 0.7], [0.72, -0.68, -0.12]] } = {}) {
  const a = (tilt * Math.PI) / 180, w = mixv(X.R, e * Math.cos(a), X.U, Math.sin(a)), n = mixv(X.U, Math.cos(a), X.R, -e * Math.sin(a));
  const h = N(mixv(w, -inward, X.D, up)), s = e > 0 ? h.clone().cross(n) : n.clone().cross(h);
  return hand(X.O.clone().addScaledVector(w, r).addScaledVector(X.D, d).addScaledVector(n, c), h, s, e > 0, CUP, thumb, f, { splay: 4 });
}
const LF = V(0.14, 0.6, -0.78), RF = V(-0.34, 0.5, -0.8);
/** 왼손에 받쳐 든 책 */
const held = (x, y, z, o = {}) => frame(S3(x, y, z), o.D ?? V(0.1, 0.66, -0.74), o.U ?? V(0.06, 0.74, 0.67));
const left = (X, o) => edge(X, -1, -0.07, LF, o);
const PINCH = [[34, 62, 28], [40, 72, 34], [48, 80, 40], [54, 82, 44]], PINCHED = [[0.7, 0.55, 0.4], [0.95, 0.1, 0.25], [0.98, -0.1, 0.12]];
const THICK = { tilt: 0, r: 0.09, c: -0.037, inward: 0.3, up: 0.95, thumb: [[0.2, 0.2, 0.96], [0.35, -0.42, 0.84], [0.45, -0.88, 0.05]] };
const SCENES = {
  // 들고 있기: 두 손으로 가장자리를 쥐었다
  1: () => { const X = held(0.02, 0.34, 0.6); open(X); left(X); edge(X, 1, -0.09, RF); },
  // 책장 넘기기: 오른손이 책장 끝을 집어 넘긴다
  2: () => { const X = held(0.02, 0.34, 0.6); const [q] = open(X, { turn: [[62, 44]] }); left(X); drawHand(q.edge(0.045), V(0.22, 0.9, 0.36), V(-0.4, 0.62, -0.68), PINCH, { reach: 0.13, thumb: PINCHED }); },
  // 기운 모으기: 오른손을 위로 펴 들고 손가락을 오므린다
  3: () => { const X = held(-0.03, 0.35, 0.6); open(X, { turn: [[70, 30], [112, 36]] }); left(X); hand(S3(0.35, 0.31, 0.5), V(-0.2, 0.62, -0.76), V(0.95, 0.12, -0.2), true, [[34, 34, 22], [28, 32, 20], [30, 34, 22], [38, 38, 26]], [[0.5, 0.62, 0.6], [0.6, 0.1, 0.8], [0.5, -0.3, 0.8]], V(-0.32, 0.42, -0.85), { splay: 9 }); },
  // 손바닥으로 쏘기: 팔을 뻗어 손바닥을 적에게 편다
  4: () => { const X = held(-0.05, 0.365, 0.6); open(X, { turn: [[140, 40]] }); left(X); hand(S3(0.27, 0.235, 0.64), V(-0.1, 0.94, -0.34), V(-0.98, 0.05, 0.1), true, [[4, 10, 8], [0, 8, 6], [4, 10, 8], [10, 14, 10]], [[0.42, 0.85, 0.1], [0.62, 0.75, 0.05], [0.8, 0.55, 0.0]], V(-0.2, 0.44, -0.87), { splay: 11 }); },
  // 들어 올리기: 두 손으로 책을 앞으로 높이 든다. 책장이 날린다
  5: () => { const X = held(0.02, 0.2, 0.68, { D: V(0.02, 0.86, -0.5), U: V(0, 0.5, 0.87) }); open(X, { tilt: 17, turn: [[58, 34], [92, 44], [128, 34]] }); edge(X, -1, -0.1, V(0.28, 0.72, -0.63), { tilt: 17 }); edge(X, 1, -0.1, V(-0.28, 0.72, -0.63), { tilt: 17 }); },
  // 막기: 덮은 책을 두 손으로 세워 든다
  6: () => { const X = frame(S3(0.02, 0.05, 0.64), V(0.16, 0.98, -0.06), V(0.05, 0.1, 0.99)); closed(X); edge(X, -1, -0.11, V(0.32, 0.78, -0.54), THICK); edge(X, 1, -0.11, V(-0.3, 0.8, -0.52), THICK); },
};
view(SCENES, (k) => [k === 6 ? 0.04 : 0.08, 0.06]);
