// 효과음 (v3.1): 파일 없이 WebAudio로 만들어 낸다. 첫 입력 뒤에만 소리가 난다 (브라우저 규칙).
export type Sfx = 'drink' | 'wrap' | 'roar' | 'ignite' | 'douse' | 'lever' | 'bell' | 'tap' | 'step' | 'swing' | 'shot' | 'magic' | 'hit' | 'crit' | 'block' | 'hurt' | 'warn' | 'dodge' | 'kill' | 'extra' | 'boom' | 'groggy' | 'item' | 'win' | 'dead' | 'err' | 'swingLight' | 'swingHeavy' | 'hitBone' | 'hitMetal' | 'hitStone' | 'hitSlime' | 'hitSpirit' | 'thump' | 'parry' | 'ready' | 'shatter';

export const VOLUMES: readonly { v: number; label: string }[] = [
  { v: 0, label: '꺼짐' },
  { v: 0.35, label: '작게' },
  { v: 0.7, label: '보통' },
  { v: 1, label: '크게' },
];

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let volume = 0.7;
const last = new Map<Sfx, number>();

export function setSfxVolume(v: number): void {
  volume = v;
  if (master !== null) master.gain.value = v * 0.5;
}

/** 누르거나 키를 칠 때마다 부른다 (소리 장치 깨우기) */
export function wakeSfx(): void {
  if (volume <= 0) return;
  try {
    if (ac === null) {
      ac = new AudioContext();
      master = ac.createGain();
      master.gain.value = volume * 0.5;
      master.connect(ac.destination);
      noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
  } catch {
    ac = null;
  }
}

/** 음 하나: f0에서 f1로 미끄러진다 */
function tone(type: OscillatorType, f0: number, f1: number, dur: number, gain: number, delay = 0): void {
  if (ac === null || master === null) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** 바람 · 타격 소리: 걸러 낸 잡음 */
function hiss(freq: number, end: number, q: number, dur: number, gain: number, delay = 0): void {
  if (ac === null || master === null || noise === null) return;
  const t = ac.currentTime + delay;
  const s = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  s.buffer = noise;
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(end, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + dur + 0.02);
}

const PLAY: Record<Sfx, (d: number) => void> = {
  // 뚜껑을 따고 세 모금
  drink: (d) => {
    tone('sine', 900, 420, 0.05, 0.2, d - 0.18 > 0 ? d - 0.18 : 0);
    for (let k = 0; k < 3; k++) {
      tone('sine', 210 + k * 26, 420 + k * 40, 0.09, 0.3, d + k * 0.17);
      hiss(620, 340, 2.4, 0.07, 0.2, d + k * 0.17 + 0.05);
    }
  },
  // 천 감는 소리
  wrap: (d) => {
    for (let k = 0; k < 5; k++) hiss(1900 + (k % 2) * 700, 3000, 0.9, 0.12, 0.17, d + k * 0.15);
  },
  ignite: (d) => {
    hiss(1400, 380, 0.8, 0.4, 0.3, d);
    tone('triangle', 170, 90, 0.25, 0.12, d + 0.04);
  },
  douse: (d) => hiss(3800, 700, 0.9, 0.35, 0.24, d),
  lever: (d) => {
    tone('square', 180, 70, 0.07, 0.2, d);
    hiss(900, 300, 2, 0.12, 0.3, d);
    tone('square', 110, 52, 0.12, 0.24, d + 0.16);
  },
  bell: (d) => {
    for (let k = 0; k < 3; k++) {
      tone('sine', 660, 654, 1.1, 0.24, d + k * 0.42);
      tone('sine', 1584, 1570, 0.6, 0.1, d + k * 0.42);
    }
  },
  roar: (d) => {
    tone('sawtooth', 150, 78, 0.5, 0.3, d);
    tone('sawtooth', 221, 104, 0.42, 0.16, d + 0.03);
    hiss(520, 210, 0.8, 0.5, 0.45, d);
  },
  tap: (d) => tone('sine', 620, 520, 0.05, 0.12, d),
  step: (d) => hiss(260, 150, 1.2, 0.07, 0.22, d),
  swing: (d) => hiss(900, 2600, 1.4, 0.13, 0.4, d),
  shot: (d) => {
    tone('triangle', 520, 180, 0.09, 0.28, d);
    hiss(2400, 900, 2, 0.12, 0.28, d);
  },
  magic: (d) => {
    tone('sine', 420, 980, 0.2, 0.22, d);
    tone('triangle', 640, 1480, 0.18, 0.1, d + 0.03);
  },
  hit: (d) => {
    tone('square', 190, 70, 0.1, 0.22, d);
    hiss(700, 250, 0.9, 0.09, 0.5, d);
  },
  crit: (d) => {
    tone('square', 260, 60, 0.17, 0.3, d);
    hiss(1500, 300, 0.8, 0.16, 0.7, d);
    tone('triangle', 1250, 820, 0.14, 0.16, d + 0.02);
  },
  block: (d) => {
    tone('triangle', 1500, 1100, 0.14, 0.25, d);
    tone('square', 760, 700, 0.06, 0.1, d);
  },
  hurt: (d) => {
    tone('sawtooth', 170, 60, 0.2, 0.3, d);
    hiss(420, 160, 0.8, 0.14, 0.5, d);
  },
  warn: (d) => {
    tone('triangle', 330, 330, 0.09, 0.2, d);
    tone('triangle', 330, 330, 0.09, 0.2, d + 0.13);
  },
  dodge: (d) => {
    hiss(1200, 4200, 1.6, 0.16, 0.35, d);
    tone('sine', 740, 1180, 0.13, 0.2, d + 0.05);
  },
  kill: (d) => {
    tone('triangle', 300, 90, 0.26, 0.3, d);
    hiss(900, 120, 0.7, 0.24, 0.4, d);
  },
  extra: (d) => {
    tone('sine', 660, 660, 0.08, 0.22, d);
    tone('sine', 990, 990, 0.14, 0.22, d + 0.08);
  },
  boom: (d) => {
    tone('sine', 130, 34, 0.42, 0.7, d);
    hiss(500, 70, 0.5, 0.4, 0.9, d);
  },
  groggy: (d) => {
    tone('square', 140, 52, 0.26, 0.3, d);
    tone('triangle', 880, 440, 0.3, 0.18, d + 0.05);
  },
  item: (d) => {
    tone('sine', 780, 780, 0.07, 0.18, d);
    tone('sine', 1170, 1170, 0.13, 0.18, d + 0.07);
  },
  win: (d) => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.24, 0.24, d + i * 0.12)),
  dead: (d) => [330, 262, 208, 156].forEach((f, i) => tone('triangle', f, f * 0.97, 0.34, 0.26, d + i * 0.17)),
  err: (d) => tone('square', 180, 150, 0.1, 0.12, d),
  // 무기 무게에 따른 휘두르는 소리
  swingLight: (d) => hiss(1900, 4600, 1.8, 0.08, 0.3, d),
  swingHeavy: (d) => {
    hiss(320, 1150, 1.1, 0.2, 0.55, d);
    tone('sine', 120, 70, 0.18, 0.16, d);
  },
  // 맞은 것의 재질: 뼈 · 쇠 · 돌 · 점액 · 영혼
  hitBone: (d) => {
    hiss(2300, 900, 2.4, 0.06, 0.6, d);
    tone('square', 520, 210, 0.05, 0.16, d);
    hiss(3200, 1500, 3, 0.05, 0.28, d + 0.045);
  },
  hitMetal: (d) => {
    tone('triangle', 1750, 1500, 0.2, 0.2, d);
    tone('triangle', 2630, 2400, 0.12, 0.11, d);
    hiss(4200, 1900, 1.2, 0.06, 0.4, d);
  },
  hitStone: (d) => {
    hiss(900, 200, 0.7, 0.13, 0.75, d);
    tone('square', 130, 62, 0.09, 0.26, d);
  },
  hitSlime: (d) => {
    tone('sine', 330, 95, 0.13, 0.36, d);
    hiss(520, 1300, 2.6, 0.1, 0.34, d + 0.02);
  },
  hitSpirit: (d) => {
    tone('sine', 820, 360, 0.24, 0.2, d);
    hiss(2600, 700, 3, 0.2, 0.26, d);
  },
  // 묵직한 한 방에 깔리는 낮은 소리
  thump: (d) => tone('sine', 115, 38, 0.2, 0.62, d),
  parry: (d) => {
    tone('triangle', 2100, 1960, 0.42, 0.26, d);
    tone('triangle', 3170, 2980, 0.3, 0.13, d + 0.01);
    hiss(5200, 2400, 1, 0.08, 0.5, d);
    tone('sine', 150, 52, 0.16, 0.5, d);
  },
  ready: (d) => tone('sine', 1320, 1320, 0.05, 0.13, d),
  shatter: (d) => {
    hiss(1700, 260, 0.7, 0.34, 0.6, d);
    for (let k = 0; k < 4; k++) hiss(2700 - k * 380, 1300, 3.4, 0.05, 0.3, d + 0.07 + k * 0.055);
  },
};

/** 소리 내기. 같은 소리는 60ms 안에 겹치지 않는다 */
export function sfx(name: Sfx, delayMs = 0): void {
  if (volume <= 0 || ac === null || ac.state !== 'running') return;
  const at = performance.now() + delayMs;
  if (Math.abs(at - (last.get(name) ?? -999)) < 60) return;
  last.set(name, at);
  PLAY[name](delayMs / 1000);
}
