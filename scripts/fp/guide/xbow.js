// 석궁 밑그림: 1인칭 석궁 여섯 자세 (들고 있기 · 겨누기 · 쏜 직후 · 크랭크 감기 · 볼트 얹기 · 막기)
import { drawHand, THREE, RoundedBoxGeometry, STEEL, V, M, N, S3, add, rod, ball, caps, mixv, hand, gripBar, STR, SHAFT, PALE, view } from './kit.js';
const OAK = M('#8a5230'), OAK2 = M('#6b3d22'), GROOVE = M('#3c2114'), IRON = new THREE.MeshStandardMaterial({ color: '#7d8288', roughness: 0.45, metalness: 0.35 }), IRON2 = new THREE.MeshStandardMaterial({ color: '#5c6066', roughness: 0.5, metalness: 0.35 });
/** 석궁의 축. O 시위가 걸리는 곳(너트) · F 앞 · u 위쪽에 가까운 방향 · roll 기울기(도, 오른쪽으로) */
function frame(O, F, u = V(0, 1, 0), roll = 0) {
  const f = N(F); let U = N(u.clone().addScaledVector(f, -u.dot(f))); let R = f.clone().cross(U); const t = (roll * Math.PI) / 180; const U2 = mixv(U, Math.cos(t), R, Math.sin(t)); R = f.clone().cross(U2); U = U2;
  return { O, f, U, R, at: (a, b = 0, c = 0) => O.clone().addScaledVector(f, a).addScaledVector(R, b).addScaledVector(U, c) };
}
function box(X, a0, a1, w, h, c, m, r = 0.008, b = 0) { const o = add(new RoundedBoxGeometry(w, h, a1 - a0, 3, r), m); o.position.copy(X.at((a0 + a1) / 2, b, c)); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X.R, X.U, X.f.clone().multiplyScalar(-1))); return o; }
/** 석궁. drawn 시위를 너트에 걸었나 · crank 손잡이 각도(도) · bolt 볼트가 얹혔나 */
function crossbow(X, { drawn = true, crank = -60, bolt = true, half = 0 } = {}) {
  // 나무 몸통: 앞이 넓고 허리가 잘록하며 뒤가 납작하다
  box(X, -0.06, 0.3, 0.056, 0.05, -0.027, OAK, 0.012); box(X, -0.2, -0.02, 0.064, 0.056, -0.029, OAK, 0.016); box(X, -0.44, -0.16, 0.05, 0.06, -0.034, OAK2, 0.014);
  box(X, -0.0, 0.302, 0.012, 0.004, -0.001, GROOVE, 0.001); box(X, -0.12, 0.035, 0.032, 0.006, 0.0, IRON, 0.002); box(X, -0.012, 0.012, 0.018, 0.016, 0.007, IRON2, 0.004);
  // 앞쪽 발걸이
  const s = [[0.285, 0.036], [0.33, 0.045], [0.375, 0.05]]; for (const e of [1, -1]) { rod(X.at(s[0][0], e * s[0][1], -0.02), X.at(s[1][0], e * s[1][1], -0.02), 0.006, 0.006, IRON); rod(X.at(s[1][0], e * s[1][1], -0.02), X.at(s[2][0], e * s[2][1], -0.02), 0.006, 0.006, IRON); ball(X.at(s[2][0], e * s[2][1], -0.02), 0.0075, IRON); } rod(X.at(0.375, 0.05, -0.02), X.at(0.375, -0.05, -0.02), 0.0065, 0.0065, IRON);
  // 쇠활: 시위를 걸면 더 휜다
  const pull = drawn ? 1 : half; const back = 0.085 + 0.045 * pull, span = 0.262 - 0.014 * pull; const tips = [];
  for (const e of [1, -1]) { let p = null; for (let i = 0; i <= 26; i++) { const t = i / 26; const q = X.at(0.262 - back * t ** 1.8, e * (0.02 + (span - 0.02) * t), -0.016); if (p) { const r = 0.0125 * (1 - t * 0.5); const o = rod(p, q, r + 0.0003, r, IRON); if (o) ball(q, r, IRON); } p = q; } tips.push(X.at(0.262 - back * 0.93, e * span * 0.955, -0.012)); box(X, 0.238, 0.29, 0.012, 0.062, -0.026, IRON2, 0.003, e * 0.033); }
  const nut = drawn ? X.at(0.004, 0, 0.007) : X.at(tipsAt(back) - half * 0.12, 0, 0.004); for (const t of tips) rod(t, nut, 0.0028, 0.0028, STR);
  // 오른쪽 크랭크
  const c = (crank * Math.PI) / 180, A = X.at(-0.07, 0.058, -0.02), B = X.at(-0.07 + Math.cos(c) * 0.088, 0.058, -0.02 + Math.sin(c) * 0.088); rod(X.at(-0.07, 0.02, -0.02), A, 0.009, 0.009, IRON2); caps(A, B, 0.0065, 0.0065, IRON); const H0 = B.clone().addScaledVector(X.R, 0.008), H1 = B.clone().addScaledVector(X.R, 0.088); rod(H0, H1, 0.0095, 0.0125, OAK2); ball(H1, 0.0125, OAK2);
  // 아래쪽 방아쇠 막대
  caps(X.at(-0.05, 0, -0.055), X.at(-0.09, 0, -0.078), 0.005, 0.005, IRON); caps(X.at(-0.09, 0, -0.078), X.at(-0.24, 0, -0.082), 0.005, 0.0045, IRON);
  if (bolt) boltAt(X.at(0.012, 0, 0.008), X.f);
  return { crank: H0.clone().lerp(H1, 0.5) };
}
const tipsAt = (back) => 0.262 - back * 0.93;
/** 볼트(짧고 굵은 화살). a 뒤 끝 */
function boltAt(a, dir, L = 0.3) {
  const u = N(dir), b = a.clone().addScaledVector(u, L); rod(a, b, 0.0055, 0.0055, SHAFT); const c = add(new THREE.ConeGeometry(0.0125, 0.05, 4), STEEL); c.position.copy(b).addScaledVector(u, 0.022); c.quaternion.setFromUnitVectors(V(0, 1, 0), u);
  const up = N(V(0, 1, 0).addScaledVector(u, -u.y)), rt = u.clone().cross(up); for (const t of [30, 150]) { const q0 = (t * Math.PI) / 180; const o = mixv(up, Math.sin(q0), rt, Math.cos(q0)); const g = new THREE.BufferGeometry(); const q = [[0.012, 0.004], [0.02, 0.017], [0.075, 0.013], [0.095, 0.004]].map(([x, y]) => a.clone().addScaledVector(u, x).addScaledVector(o, y)); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => q[i].toArray()), 3)); g.computeVertexNormals(); add(g, PALE); }
}
/** 몸통 아래를 손바닥으로 받친 왼손: 엄지는 왼쪽 옆, 손끝은 오른쪽으로 넘어온다 */
function under(X, a, f, o = {}) { const h = mixv(X.R, 0.86, X.f, o.hf ?? 0.42, X.U, 0.12), s = mixv(X.f, 0.9, X.R, -0.4); const hh = N(h), ss = N(s.clone().addScaledVector(hh, -s.dot(hh))), n = hh.clone().cross(ss); const W = X.at(a, 0, -0.054).addScaledVector(hh, -0.068).addScaledVector(n, -0.02); return hand(W, hh, ss, false, o.curl ?? [[30, 74, 40], [34, 76, 42], [38, 78, 42], [42, 78, 42]], [[0.45, 0.7, 0.6], [0.35, 0.45, 0.85], [0.3, 0.2, 0.95]], f, { splay: 2 }); }
/** 허리를 오른쪽에서 감싸 쥐고 방아쇠에 손가락을 건 오른손 */
function trigger(X, a, f, o = {}) { const h = mixv(X.f, 0.72, X.R, -0.34, X.U, -0.5), s = mixv(X.U, 0.8, X.f, 0.5, X.R, -0.1); const hh = N(h), ss = N(s.clone().addScaledVector(hh, -s.dot(hh))), n = ss.clone().cross(hh); const W = X.at(a, 0.038, -0.028).addScaledVector(hh, -0.062).addScaledVector(n, -0.012); return hand(W, hh, ss, true, o.curl ?? [[42, 66, 36], [62, 80, 44], [66, 82, 44], [68, 80, 42]], [[0.55, 0.6, 0.55], [0.62, 0.1, 0.8], [0.6, -0.2, 0.8]], f, { splay: 2 }); }
const AIM = S3(0, -0.03, 2.6);
/** 엄지까지 감아쥔 손 */
const FIST = [[66, 88, 48], [68, 90, 48], [70, 90, 48], [72, 88, 46]], WRAPPED = [[0.5, 0.62, 0.6], [0.62, 0.05, 0.78], [0.5, -0.45, 0.74]];
const LF = V(0.3, 0.5, -0.81), RF = V(-0.3, 0.52, -0.8);
/** 볼트가 겨누는 곳을 가리키게 놓는다 */
const point = (O, aim = AIM, roll = -8) => frame(O, aim.clone().sub(O), V(0, 1, 0), roll);
const SCENES = {
  // 들고 있기: 오른쪽 아래로 낮춰 두 손으로 들었다
  1: () => { const X = point(S3(0.36, 0.42, 0.62), S3(-0.55, -0.3, 2.6), -14); crossbow(X, {}); under(X, 0.13, LF); trigger(X, -0.16, RF); },
  // 겨누기: 볼트가 표적을 똑바로 가리킨다
  2: () => { const X = point(S3(0.17, 0.36, 0.6)); crossbow(X, {}); under(X, 0.13, LF); trigger(X, -0.16, RF); },
  // 쏜 직후: 앞이 들리고 뒤로 밀린다. 시위가 풀리고 볼트가 없다
  3: () => { const X = point(S3(0.18, 0.37, 0.54), S3(0.02, -0.34, 2.6), -10); crossbow(X, { drawn: false, bolt: false }); under(X, 0.13, LF); trigger(X, -0.16, RF); },
  // 크랭크 감기: 앞을 왼쪽 위로 세우고 오른손으로 손잡이를 돌린다
  4: () => { const X = frame(S3(0.2, 0.26, 0.6), V(-0.42, 0.42, -0.8), V(0.1, 0.8, 0.6), 0); const c = crossbow(X, { drawn: false, half: 0.55, bolt: false, crank: 60 }); under(X, 0.12, LF); gripBar(c.crank, X.R.clone().multiplyScalar(-1), mixv(X.f, 0.7, X.U, 0.5), V(-0.45, 0.5, -0.74), true, FIST, WRAPPED); },
  // 볼트 얹기: 오른손이 새 볼트를 홈에 놓는다
  5: () => { const X = frame(S3(0.2, 0.28, 0.62), V(-0.36, 0.34, -0.87), V(0.1, 0.85, 0.5), 0); crossbow(X, { bolt: false }); under(X, 0.13, LF); const a = X.at(-0.03, 0.012, 0.075), d = X.at(0.3, 0, 0.012).sub(a); boltAt(a, d); drawHand(a.clone().addScaledVector(N(d), 0.012), mixv(X.U, 0.95, X.f, 0.1), V(-0.62, 0.24, -0.75), [[34, 62, 28], [40, 72, 34], [48, 80, 40], [54, 82, 44]], { reach: 0.128, thumb: [[0.7, 0.55, 0.4], [0.95, 0.1, 0.25], [0.98, -0.1, 0.12]] }); },
  // 막기: 몸통을 비스듬히 가로로 들어 두 손으로 버틴다
  6: () => { const X = frame(S3(0.09, 0.06, 0.72), V(-0.86, 0.46, -0.12), V(0.2, 0.42, 0.88), 0); crossbow(X, { crank: 20 }); gripBar(X.at(0.13, 0, -0.027), X.f, V(0.25, 0.8, -0.55), V(0.2, 0.78, -0.59), false); gripBar(X.at(-0.27, 0, -0.03), X.f.clone().multiplyScalar(-1), V(-0.1, 0.85, -0.5), V(0.1, 0.82, -0.56), true, undefined, WRAPPED); },
};
view(SCENES, (k) => [k === 6 ? 0.13 : 0.2, 0.06]);
