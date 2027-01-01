/// <reference types="vite/client" />
// 그림 주소 만들기: 파일 내용이 바뀔 때만 바뀌는 번호(?v=)를 붙인다.
// 예전에는 배포할 때마다 번호(__BUILD_ID__)가 바뀌어, 그림이 그대로여도 배포 뒤 처음 켤 때 그림 전체(약 4MB)를 다시 받았다.
// 번호표(__ASSET_HASH__)는 빌드할 때 vite.config.ts가 public/assets의 파일 내용으로 만든다. 표에 없는 파일은 빌드 번호를 쓴다.

// define 값은 쓰는 자리마다 통째로 들어가므로 한 번만 꺼내 둔다 (부를 때마다 큰 객체를 새로 만들지 않게)
const HASH: Record<string, string> = __ASSET_HASH__;

/** 빌드 때 public/assets에 있던 파일인가 (그림이 아직 없으면 받으러 가지 않게) */
export function hasAsset(path: string): boolean {
  return Object.prototype.hasOwnProperty.call(HASH, path);
}

/** 그 폴더에 들어 있는 그림 전부 (예: 'hands/') */
export const assetPaths = (dir: string): string[] => Object.keys(HASH).filter((p) => p.startsWith(dir));

/** public/assets의 모든 그림 */
export const allAssetPaths = (): string[] => Object.keys(HASH);

/** 미리 받아 둔 그림: 경로 → 기기 안의 주소 (preload.ts가 채운다) */
const local = new Map<string, string>();
export const keepLocal = (path: string, url: string): void => void local.set(path, url);
export const isLocal = (path: string): boolean => local.has(path);

/** 인터넷의 그림 주소 */
export function remoteUrl(path: string): string {
  const v = Object.prototype.hasOwnProperty.call(HASH, path) ? HASH[path] : __BUILD_ID__;
  return `${import.meta.env.BASE_URL}assets/${path}?v=${v}`;
}

/** path: assets/ 아래 경로 (예: 'monsters/goblin.webp'). 미리 받아 두었으면 기기 안의 것을 쓴다 */
export const assetUrl = (path: string): string => local.get(path) ?? remoteUrl(path);
