// 맺은 맹약 목록 창 (v9.1): 갈래마다 모은 수와 완성 효과, 맹약마다 그림과 설명.
import { PACT_KINDS, fullPact, PACTS, type PactKind } from '../sim/pacts';
import type { Hero } from '../sim/types';
import { pactArtUrl, pactOrder, pactStep } from '../render/pactUi';
import { askPanel } from './prompt';

export function showPacts(h: Hero, over = false): Promise<void> {
  return askPanel(over ? '이 판에서 맺은 맹약' : '맺은 맹약', (body, low) => {
    body.style.cssText += `;display:grid;gap:${low ? 6 : 9}px;grid-template-columns:${low ? '1fr 1fr' : '1fr'}`;
    let last: PactKind | null = null;
    for (const id of pactOrder(h)) {
      const p = PACTS[id];
      const k = PACT_KINDS[p.kind];
      if (p.kind !== last) {
        last = p.kind;
        const head = document.createElement('div');
        const done = fullPact(h, p.kind);
        head.textContent = p.kind === 'peril' ? pactStep(h, p.kind) : `${pactStep(h, p.kind)} · ${done ? '완성' : '셋 모으면'}: ${k.full}${done && p.kind === 'shade' ? ` · 지금 +${h.pactFx?.shade ?? 0}%` : ''}`;
        head.style.cssText = `grid-column:1/-1;font-size:13px;font-weight:700;color:${done ? '#fff0c8' : k.color};border-bottom:1px solid ${k.color}66;padding:4px 2px 3px${done ? `;background:linear-gradient(90deg,${k.color}55,transparent)` : ''}`;
        body.appendChild(head);
      }
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:10px;align-items:center;min-width:0';
      const pic = document.createElement('img');
      pic.src = pactArtUrl(id);
      pic.alt = '';
      pic.style.cssText = `width:42px;height:42px;border-radius:50%;border:1.5px solid ${k.color};flex-shrink:0;object-fit:cover`;
      const t = document.createElement('div');
      t.style.cssText = 'min-width:0';
      const name = document.createElement('div');
      name.textContent = p.name;
      name.style.cssText = 'font-size:15px;font-weight:700;color:#f6dc96';
      const desc = document.createElement('div');
      desc.textContent = id === 'heart' && h.pactFx?.revived === true ? '이번 판에는 이미 썼다' : p.desc;
      desc.style.cssText = 'font-size:12.5px;line-height:1.4;color:#d6c8a8;word-break:keep-all';
      t.append(name, desc);
      row.append(pic, t);
      body.appendChild(row);
    }
    const foot = document.createElement('div');
    foot.textContent = over ? '맹약은 판이 끝나면 사라집니다. 맺어 본 맹약은 도감의 「던전」에 남습니다' : '맹약은 이 판이 끝나면 사라집니다';
    foot.style.cssText = 'grid-column:1/-1;font-size:12px;color:#a89878;text-align:center;padding-top:4px';
    body.appendChild(foot);
  });
}
