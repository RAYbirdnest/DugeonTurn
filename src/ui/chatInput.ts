// 채팅 입력칸: 캔버스에는 글자칸이 없어서, 소셜 탭 채팅 아래 자리에 진짜 <input>을 겹쳐 둔다.
// 매 프레임 자리만 맞추고(바뀔 때만 스타일을 고친다), 채팅 화면이 아니면 숨긴다. Enter로 보낸다.
import type { Rect } from '../render/layout';

let input: HTMLInputElement | null = null;
let lastKey = '';
let onSend: ((text: string) => void) | null = null;

function ensure(): HTMLInputElement | null {
  if (input !== null) return input;
  if (typeof document === 'undefined') return null;
  const stage = document.getElementById('stage');
  if (stage === null) return null;
  const el = document.createElement('input');
  el.type = 'text';
  el.maxLength = 120;
  el.autocomplete = 'off';
  el.enterKeyHint = 'send';
  el.style.cssText = [
    'position:absolute',
    'display:none',
    'box-sizing:border-box',
    'z-index:5',
    'padding:0 12px',
    'border:none',
    'outline:none',
    'background:transparent',
    'color:#ece0c2',
    'caret-color:#f6dc96',
    'font:15px "Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif',
    'user-select:text',
    '-webkit-user-select:text',
    'touch-action:auto',
  ].join(';');
  el.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      const text = el.value.trim();
      if (text !== '' && onSend !== null) onSend(text);
    }
    if (e.key === 'Escape') el.blur();
  });
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  stage.appendChild(el);
  input = el;
  return el;
}

/** 이 자리에 입력칸을 보인다 (null이면 숨김). placeholder는 채널마다 다르게 */
export function placeChatInput(r: Rect | null, placeholder: string, send: (text: string) => void): void {
  onSend = send;
  const el = ensure();
  if (el === null) return;
  const key = r === null ? 'hidden' : `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)}|${placeholder}`;
  if (key === lastKey) return;
  lastKey = key;
  if (r === null) {
    el.style.display = 'none';
    el.blur();
    return;
  }
  el.style.display = 'block';
  el.style.left = `${r.x}px`;
  el.style.top = `${r.y}px`;
  el.style.width = `${r.w}px`;
  el.style.height = `${r.h}px`;
  el.placeholder = placeholder;
}

export function clearChatInput(): void {
  if (input !== null) input.value = '';
}

export function chatInputText(): string {
  return input?.value.trim() ?? '';
}

export function focusChatInput(): void {
  input?.focus();
}

/** 입력칸에 글을 쓰는 중이면 게임 키를 쓰지 않는다 */
export function isTyping(): boolean {
  return input !== null && typeof document !== 'undefined' && document.activeElement === input;
}
