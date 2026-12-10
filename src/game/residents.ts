import { copyLook, lookFromData, presetLook, type Look, type LookBody } from './look';
import { LOOK_HEADS } from './lookPresets';

/**
 * 신규 고정 주민 13명(2026-12-11 NPC 생활 시스템 2단계, 기획 본 checkout docs/balance/ITS_NPC_DESIGN/03_RESIDENT_PROFILES_DIALOGUE_v2.md,
 * 구현 계획 CLAUDE_IMPLEMENTATION_PLAN.md 2-1). 이름·활동 창·좋아하는 장소는 03_v2 그대로다. 대사는 3단계에서 붙인다(2단계는 인사 한 줄).
 * 외형은 꾸미기 틀(Look, F-11)로 만든다: 03_v2 '겨울 Look 외형' 표의 머리 모양·색, 윗옷, 하의, 특징을 기본 캐릭터 3번 몸 판의 램프를 바꿔 칠한다.
 * 긴 치마 틀이 없어서(치마 틀은 무릎 길이) 치마 두 사람은 표의 규칙대로 남색·카키 바지다. 표에 없는 신발 색과 머리 판 고르기는 제가 정한 것이다.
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
  | 'resident_13';

/**
 * 머무는 장소. 앞 다섯은 시작마을 안(광장, 마을 길, 그루터기·통나무 자리, 마을 모닥불, 화단), 나머지는 다른 맵이다.
 * 마을 모닥불은 크리스마스 동안 치워져 있고 화단은 아직 없어서 둘 다 광장으로 바꿔 쓴다(03_v2 '장소를 사용할 수 없으면 광장').
 * 낚시터는 노동청 창에서 가는 작업장이라 노동청 문으로 드나든다. 농장은 마을 오른쪽 귀퉁이 포탈, 캠프파이어는 마을 가장자리로 나간다.
 * 성형외과·도박장·노동청·증권거래소는 들르는 곳(`errand`)으로만 쓴다(2단계 2b).
 */
export type ResidentPlace =
  | 'plaza'
  | 'path'
  | 'seat'
  | 'fire'
  | 'flowers'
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
  | 'exchange';

/** 바꾼 칸 묶음(몸 판 칸 자리로 정함, residentLook) */
type Accent = 'collar' | 'sleeves' | 'cuffs' | 'pockets';

export interface ResidentSpec {
  id: ResidentId;
  name: string;
  /** 활동 창(한국 시각, 시). 끝이 24를 넘으면 다음 날 새벽이다. */
  windows: readonly (readonly [number, number])[];
  /** 좋아하는 장소(03_v2 차례) */
  likes: readonly ResidentPlace[];
  /**
   * 가끔 들르는 건물(2026-12-11 2단계 2b, 제가 정한 것). 04_v2 장면의 장소에서 골랐다: 미숙 성형외과(S17), 정우 도박장 경주(S11),
   * 지훈 노동청(S18), 재혁 도박장(S13), 소희 증권거래소(마을 소식). 좋아하는 장소 3 : 2 : 1에 1을 더한 무게로 고른다.
   */
  errand?: ResidentPlace;
  look: {
    /** LOOK_HEADS 차례 */
    head: number;
    /** 머리 색 램프(없으면 그 머리 판 색 그대로) */
    hair?: number;
    top: number;
    bottom: number;
    shoes: number;
    accent?: { part: Accent; ramp: number };
  };
}

// 램프 번호(lookPalette LOOK_RAMP_NAMES 차례)
const BLACK = 2;
const DARK_GRAY = 3;
const GRAY = 4;
const WHITE = 5;
const BROWN = 6;
const KHAKI = 7;
const MUSTARD = 9;
const RED = 10;
const PINK = 11;
const GREEN = 12;
const DENIM = 13;
const NAVY = 14;
const PURPLE = 15;

// 머리 판(LOOK_HEADS 차례)
const HEAD_LONG = 0;
const HEAD_SIDE = 2;
const HEAD_CURLY = 4;
const HEAD_MEDIUM = 5;
const HEAD_BOB = 6;
const HEAD_PONY = 7;
const HEAD_SHORT = 9;

export const RESIDENTS: readonly ResidentSpec[] = [
  { id: 'resident_01', name: '김영수', windows: [[5, 19]], likes: ['plaza', 'fire', 'fishing'], look: { head: HEAD_SHORT, hair: GRAY, top: BROWN, bottom: DARK_GRAY, shoes: BLACK, accent: { part: 'collar', ramp: KHAKI } } },
  { id: 'resident_02', name: '안미숙', windows: [[6, 20]], likes: ['mart', 'farmcoop', 'plaza'], errand: 'clinic', look: { head: HEAD_CURLY, hair: DARK_GRAY, top: PURPLE, bottom: NAVY, shoes: BROWN, accent: { part: 'collar', ramp: WHITE } } },
  { id: 'resident_03', name: '최유나', windows: [[7, 21]], likes: ['farm', 'flowers', 'farmcoop'], look: { head: HEAD_PONY, top: GREEN, bottom: DENIM, shoes: BROWN, accent: { part: 'cuffs', ramp: KHAKI } } },
  { id: 'resident_04', name: '박정우', windows: [[4, 12], [17, 22]], likes: ['fishing', 'plaza', 'mart'], errand: 'casino', look: { head: HEAD_SIDE, top: MUSTARD, bottom: KHAKI, shoes: BROWN, accent: { part: 'sleeves', ramp: NAVY } } },
  { id: 'resident_05', name: '정소연', windows: [[10, 24]], likes: ['tower1', 'plaza', 'mart'], look: { head: HEAD_BOB, top: PINK, bottom: NAVY, shoes: BLACK, accent: { part: 'collar', ramp: WHITE } } },
  { id: 'resident_06', name: '이수빈', windows: [[11, 24]], likes: ['plaza', 'seat', 'campfire'], look: { head: HEAD_LONG, hair: BLACK, top: NAVY, bottom: KHAKI, shoes: BROWN, accent: { part: 'collar', ramp: WHITE } } },
  { id: 'resident_07', name: '오지훈', windows: [[12, 26]], likes: ['smithy', 'mart', 'plaza'], errand: 'labor', look: { head: HEAD_SHORT, top: DENIM, bottom: DARK_GRAY, shoes: BLACK, accent: { part: 'pockets', ramp: KHAKI } } },
  { id: 'resident_08', name: '윤다희', windows: [[17, 29]], likes: ['plaza', 'campfire', 'path'], look: { head: HEAD_MEDIUM, top: DARK_GRAY, bottom: BLACK, shoes: BLACK, accent: { part: 'collar', ramp: PURPLE } } },
  { id: 'resident_09', name: '강은채', windows: [[9, 22]], likes: ['plaza', 'flowers', 'fire'], look: { head: HEAD_BOB, hair: MUSTARD, top: RED, bottom: KHAKI, shoes: BROWN } },
  { id: 'resident_10', name: '임재혁', windows: [[5, 19]], likes: ['plaza', 'path', 'campfire'], errand: 'casino', look: { head: HEAD_SHORT, hair: BLACK, top: RED, bottom: NAVY, shoes: WHITE, accent: { part: 'cuffs', ramp: WHITE } } },
  { id: 'resident_11', name: '백소희', windows: [[12, 26]], likes: ['tower1', 'plaza', 'mart'], errand: 'exchange', look: { head: HEAD_LONG, hair: BROWN, top: KHAKI, bottom: BROWN, shoes: BLACK, accent: { part: 'collar', ramp: PINK } } },
  { id: 'resident_12', name: '장병철', windows: [[18, 30]], likes: ['plaza', 'path', 'campfire'], look: { head: HEAD_SIDE, hair: DARK_GRAY, top: DARK_GRAY, bottom: BLACK, shoes: BLACK, accent: { part: 'collar', ramp: NAVY } } },
  { id: 'resident_13', name: '한지우', windows: [[14, 27]], likes: ['plaza', 'tower1', 'seat'], look: { head: HEAD_CURLY, hair: BROWN, top: GREEN, bottom: GRAY, shoes: KHAKI } },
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
 * 옛 2번의 검정 램프에는 얼굴 둘레 선도 섞여 있어 함께 바뀐다(짙은 회색으로만 바꿔 티가 거의 나지 않는다).
 */
const HEAD_HAIR: Record<number, readonly (readonly [number, number])[]> = {
  [HEAD_LONG]: [[DARK_GRAY, 0]],
  [HEAD_SIDE]: [[BLACK, 0], [PURPLE, -1]],
  [HEAD_CURLY]: [[8, 0], [MUSTARD, 1], [1, 1], [BROWN, 2]],
  [HEAD_BOB]: [[BROWN, 0], [KHAKI, -1]],
  [HEAD_SHORT]: [[BROWN, 0]],
};

function decodeBoard(text: string) {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** 주민(과 행인, passers.ts)의 꾸밈 자료(마을에 처음 들어갈 때 한 번 만들어 그림 한 장에 올린다, npcWalker.ts) */
export function residentLook(spec: Pick<ResidentSpec, 'look'>, body: LookBody): Look {
  const base = copyLook(presetLook(BASE_PRESET, body));
  const head = LOOK_HEADS[spec.look.head] ?? LOOK_HEADS[0];
  const hf = decodeBoard(head.hf);
  const hb = decodeBoard(head.hb);
  const { hair } = spec.look;
  const moves = HEAD_HAIR[spec.look.head];
  if (hair !== undefined && moves) {
    for (const board of [hf, hb]) {
      for (let i = 0; i < board.length; i++) {
        const v = board[i];
        if (!v) continue;
        const move = moves.find(([ramp]) => ramp === rampOf(v));
        if (move) board[i] = paint(hair, Math.min(2, Math.max(0, shadeOf(v) + move[1])));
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
    { v: 1, bottom: 0, hf: encode(hf), hb: encode(hb), bf: encode(base.bf), bb: encode(base.bb) },
    body,
  );
  return checked ?? base;
}

function encode(board: Uint8Array) {
  let bin = '';
  for (let i = 0; i < board.length; i++) bin += String.fromCharCode(board[i]);
  return btoa(bin);
}
