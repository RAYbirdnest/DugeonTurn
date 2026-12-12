// 캔버스에는 글자 입력칸이 없어서, 코드·가격처럼 직접 쳐야 하는 값은 작은 HTML 창으로 받는다 (모바일 키보드도 뜬다).

export interface AskOptions {
  title: string;
  placeholder?: string;
  initial?: string;
  /** 숫자만 (휴대폰에서 숫자 키패드) */
  numeric?: boolean;
  maxLength?: number;
}

let open = false;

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
    title.textContent = opts.title;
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
    ok.onclick = () => done(input.value.trim());
    cancel.onclick = () => done(null);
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
