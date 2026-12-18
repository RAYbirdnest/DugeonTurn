declare const __BUILD_ID__: string;
/** public/assets 아래 파일별 내용 번호 (vite.config.ts가 빌드할 때 만든다) */
declare const __ASSET_HASH__: Record<string, string>;
/** 패치노트 맨 위 항목 (vite.config.ts가 빌드할 때 src/patchNotes.ts에서 꺼낸다). 전체 목록은 소식 창을 열 때 따로 불러온다 */
declare const __PATCH_LATEST__: { version: string; date: string; title: string; items: string[] };
