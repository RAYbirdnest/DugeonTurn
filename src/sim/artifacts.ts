// 고유 이름·발동형 패시브 전용 유물 12종 (나이트메어 전용 극저확률 드랍).
// 순수 데이터·조회 모듈: DOM·Math.random·Date 미사용.
import type { EquipSlot, Item } from './types';

export type ArtifactId =
  | 'guardianTear'
  | 'chronosHourglass'
  | 'heartOfGreed'
  | 'phoenixAshCloak'
  | 'shadowStriderBoots'
  | 'abyssalPlate'
  | 'sageCrown'
  | 'executionerGuillotine'
  | 'stormHunterBow'
  | 'starlightTome'
  | 'solarScepter'
  | 'eternalStaff';

export const ARTIFACT_IDS: readonly ArtifactId[] = [
  'guardianTear',
  'chronosHourglass',
  'heartOfGreed',
  'phoenixAshCloak',
  'shadowStriderBoots',
  'abyssalPlate',
  'sageCrown',
  'executionerGuillotine',
  'stormHunterBow',
  'starlightTome',
  'solarScepter',
  'eternalStaff',
];

export interface ArtifactDef {
  id: ArtifactId;
  /** 고유 유물 이름 */
  name: string;
  /** 가방 칸 표시용 짧은 이름 */
  short: string;
  /** 바탕 장비 베이스 id (무기·방어구·장신구 규칙·크기·고유 스탯 상속) */
  baseId: string;
  /** 무기 유물 여부 (true면 현재 손에 든 활성 무기일 때만 패시브 발동) */
  weapon?: boolean;
  /** 고유 패시브 이름 */
  passiveName: string;
  /** 고유 패시브 설명 */
  passiveDesc: string;
}

export const ARTIFACTS: Record<ArtifactId, ArtifactDef> = {
  guardianTear: {
    id: 'guardianTear',
    name: '수호자의 눈물',
    short: '수호눈물',
    baseId: 'holyPendant',
    passiveName: '수호의 가호',
    passiveDesc: '매 싸움 첫 3회 피격 시 받는 피해 -35%',
  },
  chronosHourglass: {
    id: 'chronosHourglass',
    name: '시간의 모래시계',
    short: '모래시계',
    baseId: 'goldRing',
    passiveName: '시간 왜곡',
    passiveDesc: '매 싸움 첫 2회 스킬 사용 시 해당 스킬 쿨타임 -30%',
  },
  heartOfGreed: {
    id: 'heartOfGreed',
    name: '탐욕의 심장',
    short: '탐욕심장',
    baseId: 'rubySignet',
    passiveName: '황금의 갈증',
    passiveDesc: '적 처치 시 골드 주머니 +15G 추가 · 최대 체력 4% 회복',
  },
  phoenixAshCloak: {
    id: 'phoenixAshCloak',
    name: '불사조의 잿빛 망토',
    short: '불사망토',
    baseId: 'astralMantle',
    passiveName: '잿빛 부활',
    passiveDesc: '전투 중 체력 25% 이하 시 1회 최대 체력 20% 보호막 + 적 화상(4턴)',
  },
  shadowStriderBoots: {
    id: 'shadowStriderBoots',
    name: '그림자 추적자의 장화',
    short: '추적장화',
    baseId: 'stalkerBoots',
    passiveName: '그림자 보법',
    passiveDesc: '매 싸움 첫 2회 회피율 +25%p · 회피 시 추가 행동 +30%',
  },
  abyssalPlate: {
    id: 'abyssalPlate',
    name: '심연의 철갑',
    short: '심연철갑',
    baseId: 'gothicPlate',
    passiveName: '심연의 가시',
    passiveDesc: '피격 3회마다 공격자에게 받은 피해 40% 반사 + 무력화 피해 15',
  },
  sageCrown: {
    id: 'sageCrown',
    name: '현자의 성좌관',
    short: '성좌관',
    baseId: 'mysticCirclet',
    passiveName: '성좌 공명',
    passiveDesc: '매 3번째 공격·스킬마다 주는 피해/주문력 +35% · 최대 체력 10% 보호막',
  },
  executionerGuillotine: {
    id: 'executionerGuillotine',
    name: '처형자의 단두대',
    short: '단두대',
    baseId: 'zweihander',
    weapon: true,
    passiveName: '단두대 집행',
    passiveDesc: '적 체력 40% 이하 시 주는 피해 +35% · 그로기 공격 시 추가 참격(50%)',
  },
  stormHunterBow: {
    id: 'stormHunterBow',
    name: '폭풍의 사냥꾼',
    short: '폭풍장궁',
    baseId: 'longbow',
    weapon: true,
    passiveName: '폭풍 낙뢰',
    passiveDesc: '매 3번째 공격·스킬마다 방어 무시 번개 화살 (추가 피해 +45%)',
  },
  starlightTome: {
    id: 'starlightTome',
    name: '별빛의 서',
    short: '별빛의서',
    baseId: 'ancientTome',
    weapon: true,
    passiveName: '성운 각인',
    passiveDesc: '마법 적중 시 25% 확률로 둔화+화상 부여 · 2회 시전마다 모든 스킬 쿨 -1턴',
  },
  solarScepter: {
    id: 'solarScepter',
    name: '태양의 홀',
    short: '태양의홀',
    baseId: 'emberWand',
    weapon: true,
    passiveName: '태양 작열',
    passiveDesc: '화상 대상 적중 시 추가 화염 폭발(+30%) · 2회 마법 시전마다 추가 행동 +25%',
  },
  eternalStaff: {
    id: 'eternalStaff',
    name: '영겁의 대지팡이',
    short: '영겁지팡이',
    baseId: 'archmageStaff',
    weapon: true,
    passiveName: '영겁의 성좌',
    passiveDesc: '대기로 힘을 모은 뒤 쓰는 마법 피해 +30% · 마법 시전 시 최대 체력 8% 보호막 생성',
  },
};

export function isArtifactId(v: unknown): v is ArtifactId {
  // in 대신 자기 키만 본다 ('constructor' 같은 이름이 통과하지 않게)
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(ARTIFACTS, v);
}

export function artifactOf(item: Pick<Item, 'rarity' | 'artifactId'> | null | undefined): ArtifactDef | null {
  if (item === null || item === undefined || item.rarity !== 'artifact') return null;
  return isArtifactId(item.artifactId) ? ARTIFACTS[item.artifactId] : null;
}

export function isWeaponArtifact(id: ArtifactId): boolean {
  return ARTIFACTS[id].weapon === true;
}

/** 현재 장착 중인 전용 유물 id 목록 (중복 제거) */
export function equippedArtifacts(equipment: Partial<Record<EquipSlot, Item | null>>): ArtifactId[] {
  const out: ArtifactId[] = [];
  for (const it of Object.values(equipment)) {
    const def = artifactOf(it);
    if (def !== null && !out.includes(def.id)) out.push(def.id);
  }
  return out;
}
