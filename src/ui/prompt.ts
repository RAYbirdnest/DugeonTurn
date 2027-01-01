// 캔버스에는 글자 입력칸이 없어서, 코드·가격처럼 직접 쳐야 하는 값은 작은 HTML 창으로 받는다 (모바일 키보드도 뜬다).
import { fixJosa } from '../sim/josa';

export interface AskOptions {
  title: string;
  placeholder?: string;
  initial?: string;
  /** 숫자만 (휴대폰에서 숫자 키패드) */
  numeric?: boolean;
  maxLength?: number;
}

let open = false;

/**
 * 화면을 누른 손가락을 떼는 순간의 클릭이 방금 뜬 창의 단추에 닿아 저절로 눌리지 않게 한다:
 * 창이 뜬 뒤에 창 안을 새로 누른 것만 받는다 (키보드로 누른 것은 detail이 0이다).
 */
function onTap(wrap: HTMLElement, b: HTMLButtonElement, run: () => void): void {
  let armed = false;
  wrap.addEventListener('pointerdown', () => (armed = true), true);
  b.onclick = (e) => {
    if (armed || e.detail === 0) run();
  };
}

/** 입력 창을 띄우고 확인하면 글자를, 취소하면 null을 돌려준다 */
export function askText(opts: AskOptions): Promise<string | null> {
  if (open) return Promise.resolve(null);
  open = true;
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:fixed;inset:0;z-index:20;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;font-family:"Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif;user-select:auto;-webkit-user-select:auto;touch-action:auto';
    const box = document.createElement('div');
    box.style.cssText = 'background:linear-gradient(#2a2219,#15110d);border:1.5px solid #c9a052;border-radius:6px;box-shadow:0 8px 30px rgba(0,0,0,0.6);padding:18px;min-width:min(340px,88vw);color:#ece0c2;display:flex;flex-direction:column;gap:12px';
    const title = document.createElement('div');
    title.textContent = fixJosa(opts.title);
    title.style.cssText = 'font-weight:700;font-size:17px;color:#f6dc96;font-family:"Gowun Batang","Batang",serif';
    const input = document.createElement('input');
    input.type = 'text';
    if (opts.numeric === true) {
      input.inputMode = 'numeric';
      input.pattern = '[0-9]*';
    }
    input.placeholder = opts.placeholder ?? '';
    input.value = opts.initial ?? '';
    if (opts.maxLength !== undefined) input.maxLength = opts.maxLength;
    input.style.cssText = 'font-size:18px;padding:10px;background:#0d0b09;color:#f6e9c8;border:1px solid #6b5337;border-radius:4px;outline:none';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end';
    const mk = (label: string, primary: boolean): HTMLButtonElement => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `min-width:96px;min-height:44px;font-size:15px;font-weight:700;background:${primary ? 'linear-gradient(#7d5c22,#3e2c0f)' : 'linear-gradient(#3b3125,#221b14)'};color:${primary ? '#fff1c8' : '#ecdfbe'};border:1.2px solid ${primary ? '#c9a052' : '#6b5337'};border-radius:5px`;
      return b;
    };
    const cancel = mk('취소', false);
    const ok = mk('확인', true);
    const done = (v: string | null): void => {
      open = false;
      wrap.remove();
      resolve(v);
    };
    onTap(wrap, ok, () => done(input.value.trim()));
    onTap(wrap, cancel, () => done(null));
    input.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') done(input.value.trim());
      if (e.key === 'Escape') done(null);
    };
    wrap.onpointerdown = (e) => {
      if (e.target === wrap) done(null);
    };
    row.append(cancel, ok);
    box.append(title, input, row);
    wrap.append(box);
    document.body.append(wrap);
    setTimeout(() => input.focus(), 30);
  });
}

/** 입력 창이 떠 있는지 (떠 있으면 게임 키 입력을 막는다) */
export function isAsking(): boolean {
  return open;
}

export interface ConfirmOptions {
  title: string;
  /** 줄마다 한 문단 */
  lines: string[];
  ok: string;
  cancel: string;
  /** 확인 버튼을 위험(붉은) 색으로 */
  danger?: boolean;
  /** 알림만: 버튼 하나(cancel 글자)만 보인다 */
  single?: boolean;
}

/** 경고·확인 창: 확인이면 true. Esc·바깥 누르기·취소는 false (Enter는 실수 방지로 취소) */
export function askConfirm(opts: ConfirmOptions): Promise<boolean> {
  if (open) return Promise.resolve(false);
  open = true;
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:fixed;inset:0;z-index:20;background:rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;font-family:"Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif;touch-action:auto';
    const box = document.createElement('div');
    box.style.cssText = `background:linear-gradient(#2a2219,#15110d);border:1.5px solid ${opts.danger === true ? '#c0503a' : '#c9a052'};border-radius:6px;box-shadow:0 8px 30px rgba(0,0,0,0.6);padding:18px 20px;width:min(420px,90vw);color:#ece0c2;display:flex;flex-direction:column;gap:10px`;
    const title = document.createElement('div');
    title.textContent = fixJosa(opts.title);
    title.style.cssText = `font-weight:700;font-size:18px;color:${opts.danger === true ? '#ff9a7a' : '#f6dc96'};font-family:"Gowun Batang","Batang",serif`;
    box.appendChild(title);
    for (const line of opts.lines) {
      const p = document.createElement('div');
      p.textContent = fixJosa(line);
      p.style.cssText = 'font-size:14px;line-height:1.5;color:#d8ccb0';
      box.appendChild(p);
    }
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;margin-top:6px;flex-wrap:wrap';
    const mk = (label: string, kind: 'ok' | 'danger' | 'plain'): HTMLButtonElement => {
      const b = document.createElement('button');
      b.textContent = label;
      const bg = kind === 'danger' ? 'linear-gradient(#8a2e1e,#4a160c)' : kind === 'ok' ? 'linear-gradient(#7d5c22,#3e2c0f)' : 'linear-gradient(#3b3125,#221b14)';
      const bd = kind === 'danger' ? '#e0705a' : kind === 'ok' ? '#c9a052' : '#6b5337';
      b.style.cssText = `min-width:120px;min-height:44px;padding:0 14px;font-size:15px;font-weight:700;background:${bg};color:#fff1d8;border:1.2px solid ${bd};border-radius:5px`;
      return b;
    };
    const cancel = mk(opts.cancel, 'ok');
    const ok = mk(opts.ok, opts.danger === true ? 'danger' : 'plain');
    const done = (v: boolean): void => {
      open = false;
      window.removeEventListener('keydown', onKey, true);
      wrap.remove();
      resolve(v);
    };
    const onKey = (e: KeyboardEvent): void => {
      e.stopPropagation();
      e.preventDefault();
      if (e.key === 'Escape' || e.key === 'Enter') done(false);
    };
    window.addEventListener('keydown', onKey, true);
    onTap(wrap, ok, () => done(true));
    onTap(wrap, cancel, () => done(false));
    wrap.onpointerdown = (e) => {
      e.stopPropagation();
      if (e.target === wrap) done(false);
    };
    if (opts.single !== true) row.appendChild(ok);
    row.appendChild(cancel);
    box.appendChild(row);
    wrap.appendChild(box);
    document.body.appendChild(wrap);
    cancel.focus();
  });
}

/** 알림 창 (버튼 하나). 다른 창이 떠 있으면 띄우지 않는다 */
export function showNotice(title: string, lines: string[], button = '확인'): Promise<boolean> {
  return askConfirm({ title, lines, ok: '', cancel: button, single: true });
}

export interface ChoiceOptions {
  title: string;
  lines?: string[];
  /** img: 왼쪽에 보일 그림 주소 */
  /** tone: 카드로 보일 때 그림 뒤의 빛깔 · tag: 이름 위의 작은 글 · foot: 카드 맨 아래 글 */
  choices: readonly { label: string; sub?: string; img?: string; tone?: string; tag?: string; foot?: string }[];
  cancel: string;
  /** 목록 대신 그림 카드를 나란히 놓는다 (서너 개일 때). 숫자 키로도 고른다 */
  cards?: boolean;
}

/** 그림 카드를 나란히: 차례로 떠오르고, 가리키면 살짝 들린다 */
function cardRow(box: HTMLElement, list: HTMLElement, choices: ChoiceOptions['choices'], low: boolean, done: (v: number | null) => void): void {
  box.style.width = `min(${low ? 720 : 860}px,94vw)`;
  box.style.alignItems = 'stretch';
  (box.firstElementChild as HTMLElement).style.cssText += `;text-align:center;font-size:${low ? 18 : 24}px;padding:${low ? 0 : 4}px 0`;
  list.style.gridTemplateColumns = `repeat(${window.innerWidth < 560 ? 2 : choices.length},1fr)`;
  list.style.gap = low ? '8px' : '14px';
  const px = low ? 64 : 104;
  const keys = window.matchMedia('(hover: hover)').matches;
  choices.forEach((c, i) => {
    const tone = c.tone ?? '#e0b75a';
    const b = document.createElement('button');
    const plain = `radial-gradient(circle at 50% ${low ? 30 : 34}%, ${tone}38, ${tone}00 62%), linear-gradient(#332a1f,#14100b)`;
    b.style.cssText = `position:relative;display:flex;flex-direction:column;align-items:center;gap:${low ? 3 : 8}px;padding:${low ? '8px 8px 10px' : '20px 14px 18px'};text-align:center;background:${plain};color:#fff1d8;border:1.5px solid ${tone}88;border-radius:8px;cursor:pointer;transition:transform .14s ease-out,border-color .14s;touch-action:manipulation`;
    if (c.img !== undefined) {
      const pic = document.createElement('img');
      pic.src = c.img;
      pic.alt = '';
      pic.draggable = false;
      pic.style.cssText = `width:${px}px;height:${px}px;object-fit:contain;pointer-events:none`;
      b.appendChild(pic);
    }
    if (c.tag !== undefined) {
      const tag = document.createElement('span');
      tag.textContent = c.tag;
      tag.style.cssText = `font-size:${low ? 11 : 13}px;font-weight:700;color:${tone}`;
      b.appendChild(tag);
    }
    const l = document.createElement('span');
    l.textContent = c.label;
    l.style.cssText = `font-size:${low ? 15.5 : 19}px;font-weight:700;color:#f6dc96;font-family:"Gowun Batang","Batang",serif`;
    b.appendChild(l);
    if (c.sub !== undefined) {
      const sub = document.createElement('span');
      sub.textContent = fixJosa(c.sub);
      sub.style.cssText = `font-size:${low ? 11.5 : 13.5}px;line-height:1.45;color:#d6c8a8;word-break:keep-all`;
      b.appendChild(sub);
    }
    if (c.foot !== undefined) {
      const foot = document.createElement('span');
      foot.textContent = c.foot;
      foot.style.cssText = `margin-top:auto;padding-top:${low ? 4 : 8}px;font-size:${low ? 10.5 : 12}px;line-height:1.4;color:${tone};word-break:keep-all;border-top:1px solid ${tone}44;width:100%`;
      b.appendChild(foot);
    }
    if (keys) {
      const k = document.createElement('span');
      k.textContent = String(i + 1);
      k.style.cssText = 'position:absolute;left:8px;top:7px;min-width:20px;height:20px;line-height:20px;font-size:12px;font-weight:700;color:#cbb98e;background:#00000066;border:1px solid #6b5337;border-radius:4px';
      b.appendChild(k);
    }
    const lift = (on: boolean): void => {
      b.style.transform = on ? 'translateY(-5px)' : '';
      b.style.borderColor = on ? tone : `${tone}88`;
    };
    b.onpointerenter = (e) => e.pointerType === 'mouse' && lift(true);
    b.onpointerleave = () => lift(false);
    b.onfocus = () => lift(true);
    b.onblur = () => lift(false);
    b.onclick = () => done(i);
    list.appendChild(b);
    b.animate([{ opacity: 0, translate: '0 22px' }, { opacity: 1, translate: '0 0' }], { duration: 260, delay: 60 + i * 70, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
  });
}

/** 여러 개 중 하나 고르기 (v1.0 모험가 처음 무기). 고른 번호, 취소·Esc·바깥 누르기면 null */
export function askChoice(opts: ChoiceOptions): Promise<number | null> {
  if (open) return Promise.resolve(null);
  open = true;
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:fixed;inset:0;z-index:20;background:rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;font-family:"Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif;touch-action:auto';
    const box = document.createElement('div');
    box.style.cssText = 'background:linear-gradient(#2a2219,#15110d);border:1.5px solid #c9a052;border-radius:6px;box-shadow:0 8px 30px rgba(0,0,0,0.6);padding:16px 18px;width:min(460px,92vw);max-height:92vh;overflow:auto;color:#ece0c2;display:flex;flex-direction:column;gap:8px';
    const title = document.createElement('div');
    title.textContent = fixJosa(opts.title);
    title.style.cssText = 'font-weight:700;font-size:18px;color:#f6dc96;font-family:"Gowun Batang","Batang",serif';
    box.appendChild(title);
    for (const line of opts.lines ?? []) {
      const p = document.createElement('div');
      p.textContent = fixJosa(line);
      p.style.cssText = `font-size:13.5px;line-height:1.45;color:#d8ccb0${opts.cards === true ? ';text-align:center' : ''}`;
      box.appendChild(p);
    }
    const done = (v: number | null): void => {
      open = false;
      window.removeEventListener('keydown', onKey, true);
      wrap.remove();
      resolve(v);
    };
    const onKey = (e: KeyboardEvent): void => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        done(null);
      }
      const n = Number(e.key);
      if (opts.cards === true && !e.repeat && n >= 1 && n <= opts.choices.length) {
        e.preventDefault();
        done(n - 1);
      }
    };
    window.addEventListener('keydown', onKey, true);
    // 가로로 눕힌 휴대폰: 두 줄로 나란히 놓아 한 화면에 담는다
    const low = window.innerHeight < 430 && opts.choices.length > 2;
    if (low) {
      box.style.width = 'min(620px,94vw)';
      box.style.padding = '10px 14px';
      box.style.gap = '6px';
    }
    const list = document.createElement('div');
    list.style.cssText = `display:grid;flex-shrink:0;gap:8px;grid-template-columns:${low ? '1fr 1fr' : '1fr'}`;
    box.appendChild(list);
    if (opts.cards === true) cardRow(box, list, opts.choices, low, done);
    else opts.choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:48px;padding:8px 12px;text-align:left;background:linear-gradient(#3b3125,#221b14);color:#fff1d8;border:1.2px solid #6b5337;border-radius:5px';
      if (c.img !== undefined) {
        b.style.position = 'relative';
        b.style.paddingLeft = '76px';
        b.style.minHeight = '72px';
        b.style.justifyContent = 'center';
        const pic = document.createElement('img');
        pic.src = c.img;
        pic.alt = '';
        pic.style.cssText = 'position:absolute;left:8px;top:50%;margin-top:-28px;width:56px;height:56px;border-radius:4px;border:1px solid #a8834c;object-fit:cover';
        b.appendChild(pic);
      }
      const l = document.createElement('span');
      l.textContent = c.label;
      l.style.cssText = 'font-size:16px;font-weight:700;color:#f6dc96';
      b.appendChild(l);
      if (c.sub !== undefined) {
        const sub = document.createElement('span');
        sub.textContent = c.sub;
        sub.style.cssText = 'font-size:12.5px;color:#cdbf9e';
        b.appendChild(sub);
      }
      b.onclick = () => done(i);
      list.appendChild(b);
    });
    const cancel = document.createElement('button');
    cancel.textContent = opts.cancel;
    cancel.style.cssText = 'align-self:flex-end;flex-shrink:0;min-width:110px;min-height:44px;margin-top:4px;font-size:15px;font-weight:700;background:linear-gradient(#3b3125,#221b14);color:#ecdfbe;border:1.2px solid #6b5337;border-radius:5px';
    if (opts.cards === true) cancel.style.alignSelf = 'center';
    cancel.onclick = () => done(null);
    box.appendChild(cancel);
    wrap.appendChild(box);
    wrap.onpointerdown = (e) => {
      e.stopPropagation();
      if (e.target === wrap) done(null);
    };
    document.body.appendChild(wrap);
  });
}

/** 읽기만 하는 창: 내용은 부른 쪽이 채운다. 닫으면 끝난다 */
export function askPanel(titleText: string, fill: (body: HTMLElement, low: boolean) => void): Promise<void> {
  if (open) return Promise.resolve();
  open = true;
  return new Promise((resolve) => {
    const low = window.innerHeight < 430;
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:fixed;inset:0;z-index:20;background:rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;font-family:"Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif;touch-action:auto';
    const box = document.createElement('div');
    box.style.cssText = `background:linear-gradient(#2a2219,#15110d);border:1.5px solid #c9a052;border-radius:6px;box-shadow:0 8px 30px rgba(0,0,0,0.6);padding:${low ? '10px 14px' : '16px 18px'};width:min(${low ? 640 : 480}px,94vw);max-height:92vh;color:#ece0c2;display:flex;flex-direction:column;gap:8px`;
    const title = document.createElement('div');
    title.textContent = titleText;
    title.style.cssText = 'font-weight:700;font-size:18px;color:#f6dc96;font-family:"Gowun Batang","Batang",serif';
    const body = document.createElement('div');
    body.style.cssText = 'overflow:auto;min-height:0';
    fill(body, low);
    const done = (): void => {
      open = false;
      window.removeEventListener('keydown', onKey, true);
      wrap.remove();
      resolve();
    };
    const onKey = (e: KeyboardEvent): void => {
      e.stopPropagation();
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        done();
      }
    };
    window.addEventListener('keydown', onKey, true);
    const close = document.createElement('button');
    close.textContent = '닫기';
    close.style.cssText = 'align-self:center;flex-shrink:0;min-width:120px;min-height:42px;font-size:15px;font-weight:700;background:linear-gradient(#3b3125,#221b14);color:#ecdfbe;border:1.2px solid #6b5337;border-radius:5px';
    close.onclick = done;
    box.append(title, body, close);
    wrap.appendChild(box);
    wrap.onpointerdown = (e) => {
      e.stopPropagation();
      if (e.target === wrap) done();
    };
    document.body.appendChild(wrap);
  });
}
