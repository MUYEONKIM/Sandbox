import { copyLook, lookFromData, presetLook, type Look, type LookBody } from './look';
import { LOOK_HEADS } from './lookPresets';
import { NPC_HEADS } from './npcHeads';
import type { CityTour } from './cityRoam';
import type { TownZoneId } from './townPlan';

/**
 * 고정 주민 스물한 명(처음 13명, 2026-12-26에 8명을 더함. 처음 13명은 2026-12-11 NPC 생활 시스템 2단계, 기획 본 checkout docs/balance/ITS_NPC_DESIGN/03_RESIDENT_PROFILES_DIALOGUE_v2.md,
 * 구현 계획 CLAUDE_IMPLEMENTATION_PLAN.md 2-1). 이름·활동 창·좋아하는 장소는 03_v2 그대로다. 대사는 3단계에서 붙인다(2단계는 인사 한 줄).
 * 외형은 꾸미기 틀(Look, F-11)로 만든다: 기본 캐릭터 3번 몸 판의 램프를 바꿔 칠한다. 머리 판·색, 윗옷·하의·신발, 하의 모양, 강조 부위는
 * 외형 기획 r2(CHATGPT_LOOKS_1211_r2.md) 표 그대로다. 표의 무늬 가운데 강조 부위로 그릴 수 없는 것(단추·허리띠·지퍼·가로줄·배낭 끈)은 아직 넣지 않았다.
 */

export type ResidentId =
  | 'resident_01'
  | 'resident_02'
  | 'resident_03'
  | 'resident_04'
  | 'resident_05'
  | 'resident_06'
  | 'resident_07'
  | 'resident_08'
  | 'resident_09'
  | 'resident_10'
  | 'resident_11'
  | 'resident_12'
  | 'resident_13'
  | 'resident_14'
  | 'resident_15'
  | 'resident_16'
  | 'resident_17'
  | 'resident_18'
  | 'resident_19'
  | 'resident_20'
  | 'resident_21';

/**
 * 머무는 장소. 앞 여섯은 시작마을 안(광장, 마을 길, 그루터기·통나무 자리, 마을 모닥불, 화단, 넓힌 땅), 나머지는 다른 맵이다.
 * 넓힌 땅(town)은 주민마다 정한 새 구역(`town`)의 서는 자리다(2026-12-11 마을 넓히기 5C).
 * 마을 모닥불은 크리스마스 동안 치워져 있고 화단은 아직 없어서 둘 다 광장으로 바꿔 쓴다(03_v2 '장소를 사용할 수 없으면 광장').
 * 낚시터는 노동청 창에서 가는 작업장이라 노동청 문으로 드나든다. 농장은 마을 오른쪽 귀퉁이 포탈, 캠프파이어는 마을 가장자리로 나간다.
 * 성형외과·도박장·노동청·증권거래소는 들르는 곳(`errand`)으로만 쓴다(2단계 2b).
 * 도시 나들이(city)는 likes에 적지 않는다: 시마다 정한 몫으로 고르고, 어디로 가는지는 주민마다 `city`에 적는다(residentSchedule.ts cityTrip).
 */
export type ResidentPlace =
  | 'plaza'
  | 'path'
  | 'seat'
  | 'fire'
  | 'flowers'
  | 'town'
  | 'tower1'
  | 'mart'
  | 'smithy'
  | 'farmcoop'
  | 'fishing'
  | 'campfire'
  | 'farm'
  | 'clinic'
  | 'casino'
  | 'labor'
  | 'exchange'
  | 'city';

/** 이름과 대사를 DB에서 받는 주민(2026-12-26, net/npcContent.ts). 받기 전이거나 쉬는 주민은 맵에 나오지 않는다. */
const dbNames = new Map<string, string>();
export function setResidentNames(names: ReadonlyMap<string, string>) {
  for (const [id, name] of names) dbNames.set(id, name);
}
/** 주민 이름. 아직 모르면 null */
export const residentName = (spec: Pick<ResidentSpec, 'id' | 'name'>): string | null => spec.name ?? dbNames.get(spec.id) ?? null;

/** 바꾼 칸 묶음(몸 판 칸 자리로 정함, residentLook) */
type Accent = 'collar' | 'sleeves' | 'cuffs' | 'pockets';

export interface ResidentSpec {
  id: ResidentId;
  /** 없으면 이름과 대사가 DB에 있다(content_npcs, content_lines) */
  name?: string;
  /** 활동 창(한국 시각, 시). 끝이 24를 넘으면 다음 날 새벽이다. */
  windows: readonly (readonly [number, number])[];
  /** 좋아하는 장소(03_v2 차례) */
  likes: readonly ResidentPlace[];
  /**
   * 가끔 들르는 건물(2026-12-11 2단계 2b, 제가 정한 것). 04_v2 장면의 장소에서 골랐다: 미숙 성형외과(S17), 정우 도박장 경주(S11),
   * 지훈 노동청(S18), 재혁 도박장(S13), 소희 증권거래소(마을 소식). 좋아하는 장소 3 : 2 : 1에 1을 더한 무게로 고른다.
   */
  errand?: ResidentPlace;
  /**
   * 넓힌 땅에서 머무는 새 구역(2026-12-11 5C, 기획 TOWN 4절 '선호 장소에 새 구역을 추가', 제가 정한 것: 좋아하는 장소와 비슷한 곳).
   * 마을 머무름은 좋아하는 마을 장소들과 이 구역 가운데 고른다. 좋아하는 장소 표(likes)는 그대로라 다른 맵 무게는 바뀌지 않는다.
   */
  town: TownZoneId;
  /** 좋아하는 도시 나들이(cityRoam.ts CITY_TOURS) */
  city: readonly CityTour[];
  look: {
    /** 머리 판 차례(LOOK_HEADS 11가지 뒤에 NPC_HEADS 6가지, HEAD) */
    head: number;
    /** 머리 색 램프(없으면 그 머리 판 색 그대로) */
    hair?: number;
    top: number;
    bottom: number;
    shoes: number;
    /** 무릎 치마 틀(없으면 바지). 윗옷과 하의를 같은 색으로 하면 코트·원피스처럼 보인다. */
    skirt?: true;
    accent?: { part: Accent; ramp: number };
  };
}

/** 램프 번호(lookPalette LOOK_RAMP_NAMES 차례). 행인 표(passers.ts)도 쓴다. */
export const RAMP = {
  BLACK: 2,
  DARK_GRAY: 3,
  GRAY: 4,
  WHITE: 5,
  BROWN: 6,
  KHAKI: 7,
  BLOND: 8,
  MUSTARD: 9,
  RED: 10,
  PINK: 11,
  GREEN: 12,
  DENIM: 13,
  NAVY: 14,
  PURPLE: 15,
} as const;
const { BLACK, DARK_GRAY, GRAY, WHITE, BROWN, KHAKI, BLOND, MUSTARD, RED, PINK, GREEN, DENIM, NAVY, PURPLE } = RAMP;

/** 머리 판 차례. 0~10은 LOOK_HEADS(옛 0~6번, 높은 포니테일, 양 갈래, 짧은 머리, 털모자)다. */
export const HEAD = {
  OLD0: 0,
  OLD1: 1,
  OLD2: 2,
  OLD3: 3,
  OLD4: 4,
  OLD5: 5,
  OLD6: 6,
  PONY: 7,
  TWIN: 8,
  SHORT: 9,
  BEANIE: 10,
} as const;

/**
 * r2의 새 머리 판 NEW01~06이 쓰는 판. 지금은 npcHeads.ts의 판(LOOK_HEADS 뒤 차례)을 가리킨다.
 * 판을 다시 받거나 임시 판으로 돌릴 때는 이 표만 고친다.
 */
export const NEW_HEAD = {
  /** 짧은 파마 */
  NEW01: LOOK_HEADS.length + 0,
  /** 낮은 쪽진 머리 */
  NEW02: LOOK_HEADS.length + 1,
  /** 낚시 버킷햇(주황·겨자) */
  NEW03: LOOK_HEADS.length + 2,
  /** 베레모(보라) */
  NEW04: LOOK_HEADS.length + 3,
  /** 운동 머리띠(빨강) */
  NEW05: LOOK_HEADS.length + 4,
  /** 겨울 귀마개(남색) */
  NEW06: LOOK_HEADS.length + 5,
} as const;

const HEADS = [...LOOK_HEADS, ...NPC_HEADS];

export const RESIDENTS: readonly ResidentSpec[] = [
  { id: 'resident_01', name: '김영수', windows: [[5, 19]], likes: ['plaza', 'fire', 'fishing'], town: 'park', city: ['park', 'homes'], look: { head: HEAD.SHORT, hair: GRAY, top: BROWN, bottom: DARK_GRAY, shoes: BLACK, accent: { part: 'collar', ramp: KHAKI } } },
  { id: 'resident_02', name: '안미숙', windows: [[6, 20]], likes: ['mart', 'farmcoop', 'plaza'], errand: 'clinic', town: 'market', city: ['market', 'homes'], look: { head: NEW_HEAD.NEW01, hair: DARK_GRAY, top: PURPLE, bottom: NAVY, shoes: BROWN, skirt: true, accent: { part: 'cuffs', ramp: WHITE } } },
  { id: 'resident_03', name: '최유나', windows: [[7, 21]], likes: ['farm', 'flowers', 'farmcoop'], town: 'garden', city: ['park', 'plaza'], look: { head: HEAD.PONY, top: GREEN, bottom: DENIM, shoes: BROWN, accent: { part: 'pockets', ramp: KHAKI } } },
  { id: 'resident_04', name: '박정우', windows: [[4, 12], [17, 22]], likes: ['fishing', 'plaza', 'mart'], errand: 'casino', town: 'market', city: ['market', 'down'], look: { head: NEW_HEAD.NEW03, hair: BLACK, top: KHAKI, bottom: KHAKI, shoes: BROWN, accent: { part: 'sleeves', ramp: NAVY } } },
  { id: 'resident_05', name: '정소연', windows: [[10, 24]], likes: ['tower1', 'plaza', 'mart'], town: 'square', city: ['shops', 'plaza'], look: { head: HEAD.OLD6, top: BLOND, bottom: DENIM, shoes: WHITE, accent: { part: 'collar', ramp: PINK } } },
  { id: 'resident_06', name: '이수빈', windows: [[11, 24]], likes: ['plaza', 'seat', 'campfire'], town: 'park', city: ['plaza', 'school'], look: { head: HEAD.OLD0, hair: BLACK, top: NAVY, bottom: KHAKI, shoes: BROWN, accent: { part: 'collar', ramp: WHITE } } },
  { id: 'resident_07', name: '오지훈', windows: [[12, 26]], likes: ['smithy', 'mart', 'plaza'], errand: 'labor', town: 'houses', city: ['down', 'shops'], look: { head: HEAD.OLD3, hair: BROWN, top: DENIM, bottom: KHAKI, shoes: DARK_GRAY, accent: { part: 'pockets', ramp: WHITE } } },
  { id: 'resident_08', name: '윤다희', windows: [[17, 29]], likes: ['plaza', 'campfire', 'path'], town: 'square', city: ['shops', 'down'], look: { head: HEAD.TWIN, top: BLACK, bottom: BLACK, shoes: DARK_GRAY, skirt: true, accent: { part: 'collar', ramp: PURPLE } } },
  { id: 'resident_09', name: '강은채', windows: [[9, 22]], likes: ['plaza', 'flowers', 'fire'], town: 'garden', city: ['park', 'shops'], look: { head: NEW_HEAD.NEW04, hair: MUSTARD, top: BLOND, bottom: KHAKI, shoes: BROWN, skirt: true, accent: { part: 'cuffs', ramp: PURPLE } } },
  { id: 'resident_10', name: '임재혁', windows: [[5, 19]], likes: ['plaza', 'path', 'campfire'], errand: 'casino', town: 'houses', city: ['park', 'school'], look: { head: NEW_HEAD.NEW05, hair: BLACK, top: RED, bottom: NAVY, shoes: WHITE, accent: { part: 'sleeves', ramp: WHITE } } },
  { id: 'resident_11', name: '백소희', windows: [[12, 26]], likes: ['tower1', 'plaza', 'mart'], errand: 'exchange', town: 'square', city: ['shops', 'plaza'], look: { head: NEW_HEAD.NEW02, top: KHAKI, bottom: KHAKI, shoes: BROWN, skirt: true, accent: { part: 'collar', ramp: BROWN } } },
  { id: 'resident_12', name: '장병철', windows: [[18, 30]], likes: ['plaza', 'path', 'campfire'], town: 'houses', city: ['homes', 'market'], look: { head: NEW_HEAD.NEW06, hair: DARK_GRAY, top: NAVY, bottom: BLACK, shoes: BLACK, accent: { part: 'cuffs', ramp: BLACK } } },
  { id: 'resident_13', name: '한지우', windows: [[14, 27]], likes: ['plaza', 'tower1', 'seat'], town: 'park', city: ['school', 'park'], look: { head: HEAD.OLD5, hair: BROWN, top: GRAY, bottom: GREEN, shoes: WHITE, accent: { part: 'collar', ramp: GREEN } } },
  // 2026-12-26에 늘린 여덟(사용자 "Npc수가 부족하면 더 늘려도 된다"). 이름과 글은 SQL 20270108110000_new_residents.sql, 시간과 자리는 제가 정한 것.
  { id: 'resident_14', windows: [[5, 18]], likes: ['plaza', 'smithy', 'seat'], town: 'garden', city: ['park', 'market'], look: { head: HEAD.OLD2, hair: WHITE, top: GREEN, bottom: DARK_GRAY, shoes: BLACK, accent: { part: 'sleeves', ramp: WHITE } } },
  { id: 'resident_15', windows: [[5, 17]], likes: ['plaza', 'mart', 'seat'], town: 'park', city: ['homes', 'market'], look: { head: HEAD.OLD6, hair: WHITE, top: PINK, bottom: PURPLE, shoes: BROWN, accent: { part: 'collar', ramp: WHITE } } },
  { id: 'resident_16', windows: [[3, 16]], likes: ['farmcoop', 'plaza', 'path'], town: 'market', city: ['homes', 'down'], look: { head: HEAD.OLD4, hair: KHAKI, top: WHITE, bottom: BROWN, shoes: BROWN } },
  { id: 'resident_17', windows: [[20, 31]], likes: ['campfire', 'plaza', 'path'], town: 'square', city: ['down', 'plaza'], look: { head: HEAD.OLD0, hair: RED, top: WHITE, bottom: BLACK, shoes: BLACK, accent: { part: 'collar', ramp: BLACK } } },
  { id: 'resident_18', windows: [[8, 20]], likes: ['smithy', 'seat', 'plaza'], errand: 'labor', town: 'houses', city: ['homes', 'shops'], look: { head: NEW_HEAD.NEW02, hair: BLACK, top: MUSTARD, bottom: DENIM, shoes: BROWN, accent: { part: 'collar', ramp: DARK_GRAY } } },
  { id: 'resident_19', windows: [[10, 23]], likes: ['plaza', 'tower1', 'seat'], town: 'square', city: ['plaza', 'down'], look: { head: HEAD.PONY, hair: BLACK, top: PURPLE, bottom: BLACK, shoes: WHITE, accent: { part: 'sleeves', ramp: WHITE } } },
  { id: 'resident_20', windows: [[13, 27]], likes: ['tower1', 'path', 'seat'], town: 'garden', city: ['school', 'park'], look: { head: HEAD.OLD1, top: RED, bottom: DARK_GRAY, shoes: BROWN, accent: { part: 'collar', ramp: BLACK } } },
  { id: 'resident_21', windows: [[22, 33]], likes: ['path', 'plaza', 'campfire'], town: 'houses', city: ['homes', 'down'], look: { head: HEAD.BEANIE, top: DENIM, bottom: BLACK, shoes: DARK_GRAY, accent: { part: 'collar', ramp: WHITE } } },
];

export function residentSpec(id: string): ResidentSpec | undefined {
  return RESIDENTS.find((r) => r.id === id);
}

/** 몸 판을 빌려 올 기본 캐릭터(3번: 윗옷 흰색 5, 바지 청바지 13, 신발 갈색 6, 피부 0으로 부위마다 램프가 다르다) */
const BASE_PRESET = 3;
const BASE_TOP = 5;
const BASE_BOTTOM = 13;
const BASE_SHOES = 6;

const rampOf = (n: number) => ((n - 1) / 3) | 0;
const shadeOf = (n: number) => (n - 1) % 3;
const paint = (ramp: number, shade: number) => ramp * 3 + shade + 1;

/** 몸 칸 자리(x, y: 22 × 40 앞·뒤 서기 장 안)가 바꿀 묶음인지 */
function inAccent(part: Accent, x: number, y: number, back: boolean) {
  switch (part) {
    case 'collar':
      return back ? y <= 17 || y === 20 : y <= 20;
    case 'sleeves':
      return x <= 8 || x >= 16;
    case 'cuffs':
      return (x <= 8 || x >= 16) && y >= 25;
    case 'pockets':
      return !back && (y === 25 || y === 26) && (x === 10 || x === 11 || x === 13 || x === 14);
  }
}

/**
 * 머리 판마다 머리카락에 쓰인 램프와 명암 옮김(머리 색을 바꿀 때 이 램프만 바꾼다). 판마다 그늘·하이라이트 램프가 달라서 손으로 적었다.
 * 검정 머리 판(옛 2·3·5번, 양 갈래)은 눈과 얼굴 둘레 선도 검정 램프 그림자 단이라, 그 단은 피부에 닿으면 그대로 둔다(residentLook).
 * 새 머리 판(NEW01~06)은 머리카락이 갈색 한 계열이다.
 */
const HEAD_HAIR: Record<number, readonly (readonly [number, number])[]> = {
  [HEAD.OLD0]: [[DARK_GRAY, 0]],
  [HEAD.OLD2]: [[BLACK, 0], [PURPLE, -1]],
  [HEAD.OLD3]: [[BLACK, 0], [DARK_GRAY, -1], [GRAY, -2]],
  [HEAD.OLD4]: [[8, 0], [MUSTARD, 1], [1, 1], [BROWN, 2]],
  [HEAD.OLD5]: [[BLACK, 0], [GRAY, -2]],
  [HEAD.OLD6]: [[BROWN, 0], [KHAKI, -1]],
  [HEAD.PONY]: [[BROWN, -1], [1, -2], [DARK_GRAY, 0]],
  [HEAD.TWIN]: [[BLACK, 0], [GRAY, -1]],
  [HEAD.SHORT]: [[BROWN, 0]],
  ...Object.fromEntries(Object.values(NEW_HEAD).map((h) => [h, [[BROWN, 0]] as const])),
};

const isSkin = (v: number) => v > 0 && rampOf(v) < 2;

function decodeBoard(text: string) {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** 주민(과 행인, passers.ts)의 꾸밈 자료(마을에 처음 들어갈 때 한 번 만들어 그림 한 장에 올린다, npcWalker.ts) */
export function residentLook(spec: Pick<ResidentSpec, 'look'>, body: LookBody): Look {
  const base = copyLook(presetLook(BASE_PRESET, body));
  const head = HEADS[spec.look.head] ?? HEADS[0];
  const hf = decodeBoard(head.hf);
  const hb = decodeBoard(head.hb);
  const { hair } = spec.look;
  const moves = HEAD_HAIR[spec.look.head];
  if (hair !== undefined && moves) {
    for (const board of [hf, hb]) {
      const src = board.slice();
      // 18 × 20 판에서 네 이웃 가운데 피부가 있는지(검정 그림자 단이 눈·얼굴 선인지 볼 때)
      const byFace = (i: number) => {
        const x = i % 18;
        return (x > 0 && isSkin(src[i - 1])) || (x < 17 && isSkin(src[i + 1])) || isSkin(src[i - 18] ?? 0) || isSkin(src[i + 18] ?? 0);
      };
      for (let i = 0; i < board.length; i++) {
        const v = src[i];
        if (!v) continue;
        const move = moves.find(([ramp]) => ramp === rampOf(v));
        if (!move) continue;
        if (move[0] === BLACK && shadeOf(v) === 2 && byFace(i)) continue;
        board[i] = paint(hair, Math.min(2, Math.max(0, shadeOf(v) + move[1])));
      }
    }
  }
  const recolor = (board: Uint8Array, spots: readonly (readonly [number, number])[], back: boolean) => {
    for (let i = 0; i < board.length; i++) {
      const v = board[i];
      const ramp = rampOf(v);
      const [x, y] = spots[i];
      let to = ramp;
      if (ramp === BASE_TOP) {
        const accent = spec.look.accent;
        to = accent && inAccent(accent.part, x, y, back) ? accent.ramp : spec.look.top;
      } else if (ramp === BASE_BOTTOM) to = spec.look.bottom;
      else if (ramp === BASE_SHOES) to = spec.look.shoes;
      if (to !== ramp) board[i] = paint(to, shadeOf(v));
    }
  };
  recolor(base.bf, body.spotsFront, false);
  recolor(base.bb, body.spotsBack, true);
  // 검사기(lookFromData)를 한 번 거쳐 판 길이·번호가 틀과 맞는지 본다. 어긋나면 기본 캐릭터 그대로.
  const checked = lookFromData(
    { v: 1, bottom: spec.look.skirt ? 2 : 0, hf: encode(hf), hb: encode(hb), bf: encode(base.bf), bb: encode(base.bb) },
    body,
  );
  return checked ?? base;
}

function encode(board: Uint8Array) {
  let bin = '';
  for (let i = 0; i < board.length; i++) bin += String.fromCharCode(board[i]);
  return btoa(bin);
}
