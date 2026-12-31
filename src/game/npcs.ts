import type { StallId } from '../net/stalls';
import type Phaser from 'phaser';
import { ensureSprites, hasSprite, sprite, type SpriteName } from '../art/sprites';
import { depthOf, viewCell, viewDir } from '../iso';
import { LOOK_SHEET, LOOK_STAND, lookBody, sheetSpot, type LookStandFrame } from './look';
import { npcBodySheet } from './npcBody';
import { findPath } from './path';
import type { NameTags } from '../ui/nametags';
import type { GameId } from './casino';
import type { MapId } from './maps';
import { affinityStage } from './affinityScale';
import { HILL_NPCS } from './hillNpcs';
import { bondLinesOf, nightAsidesOf, npcLinesOf, SAFE_GREET, shortGreetOf, talkId, type NpcLine, type TalkDay, type TalkPhase, type TalkSeason } from './npcLines';
import { heardWord, noteHeard } from './residentLines';
import type { Tile, World } from './world';

/**
 * 건물 안 NPC(2026-11-28 사용자 "들어가서도 포탈(창구)을 밟는 대신 NPC와 이야기한다. NPC와 이야기할 수 있는 범위는 넓게",
 * 그림과 값은 디자인 세션 13 doors-npc.json npcs·talk). 예전 창구 포탈 대신 창구 뒤나 게임판 앞에 서서 같은 창을 연다.
 * - 그림 npcs.png: NPC마다 한 줄, 22 × 40 다섯 장(0·1 서기, 2·3·4 짧은 동작). 발 줄·크기·숨쉬기가 플레이어 캐릭터와 같고 화면 왼쪽(+y)을 본다.
 * - 이야기 범위: NPC 칸에서 가로·세로 TALK_RANGE칸 안(체비셰프, 소품·창구 너머도 됨). 여럿이면 직선 거리가 가까운 쪽, 같으면 내가 바라보는 쪽.
 * - 말 걸기: NPC가 나를 돌아보고(좌우 뒤집기만) 대화창이 열린다. 업무 창(예전 창구의 창)은 대화창의 [업무 창으로]로 연다
 *   (2026-12-12 사용자 "업무보는 npc들도 일단 대화창이 먼저 뜨고, 작업창 열기 버튼이 있어야 한다", 대사는 dialogLine). 그 전에는 말풍선을 띄우고 0.3초 뒤 업무 창이 바로 열렸다.
 * - 이름표는 직함만이다(2026-12-12 사용자 요청: 업무를 처리해 주는 NPC는 이름을 붙이지 않음. 2026-12-10에 붙였던 "직함 이름"에서 이름을 뺌). id는 그대로다.
 * - NPC 칸은 지나갈 수 없고 블록을 놓을 수 없다(map.ts가 solid로 막음). 예전 창구 칸은 빈 바닥이다.
 * - 안내 문구는 없다. 범위에 들어오면 나를 돌아보는 것만 한다.
 * - 언덕 맵의 NPC(2026-12-24, hillNpcs.ts)는 업무 창이 없고, 그림이 한 명에 한 장이며, 이름과 대사를 DB에서 받은 뒤에 말을 걸 수 있다.
 *   2026-12-25부터 같은 틀로 건물 안 방에도 서고, 앉은 자리에 올려 그리며(rise), 가게를 여는 사람도 있다(opens와 workLabel).
 */

/** NPC가 여는 창(예전 창구 포탈의 to) */
export type NpcWindow = 'shop' | 'forge-shop' | 'forge-anvil' | 'office' | 'coop' | 'trade' | 'counter' | 'look' | 'city-grocery' | 'city-gift' | 'kitchen-gear' | 'ranch-care' | 'orchard-shop' | `stall-${StallId}` | GameId;

export interface NpcSpec {
  id: string;
  name: string;
  /** 야영지의 지역 동료는 편성표의 이름만 달고 마을 인사말은 쓰지 않는다. */
  tagOnly?: boolean;
  x: number;
  y: number;
  /** 처음 보는 쪽. 그림은 +y(화면 왼쪽)를 보고, +x는 좌우를 뒤집는다(플레이어 face와 같은 규칙). */
  face: '+x' | '+y';
  /** 없으면 이야기만 하는 NPC(언덕 맵) */
  opens?: NpcWindow;
  /** 예전 창구 칸: 범위 밖에서 NPC를 누르면 먼저 이 칸으로 걸어간다. 없으면 NPC 칸에 가장 가까운 칸으로 간다. */
  stand?: Tile;
  /** 그림 줄 */
  row: number;
  /** 자기 그림 한 장(언덕 맵, 그 맵에 들어갈 때 읽음). 없으면 npcs.png */
  sheet?: SpriteName;
  /** 모자 챙이 넓어 대화창 얼굴 칸을 넓게 쓴다(sheet가 있는 NPC만) */
  wide?: boolean;
  /** 짧은 동작: 장 차례와 한 장 시간 */
  action: { frames: readonly number[]; frameMs: number };
  /** 앉은 자리의 높이(px): 그 칸의 가구에 앉은 사람은 그림을 이만큼 올려 그린다 */
  rise?: number;
  /** 앉은 가구가 차지한 칸들: 이 칸들 가운데 가장 앞 칸보다 앞에 그린다(등받이 없는 벤치) */
  over?: readonly Tile[];
  /** 대화창에서 opens 창을 여는 단추의 이름. 없으면 '업무 창으로' */
  workLabel?: string;
  /** 가끔 걸어가 머무는 근처 칸(언덕 맵) */
  roam?: readonly (readonly [number, number])[];
  /** 가끔 다녀오기만 하는 근처 칸(언덕 맵) */
  pace?: readonly (readonly [number, number])[];
}

/** 근처를 오가는 사람인지 */
export const wanders = (spec: NpcSpec) => !!(spec.roam || spec.pace);

export const NPC_TALK_RANGE = 4;

/** 말풍선 시간(ms, 2026-12-10 기획 01_SYSTEM_v2): 1.2초 + 글자당 0.09초, 2.2~5초. 글자 수는 띄어쓰기·문장부호를 넣어 센다(제가 정한 것). */
export function npcBubbleMs(text: string) {
  return Math.min(5000, Math.max(2200, Math.round(1200 + 90 * [...text].length)));
}

const NPC_TEXTURE = 'npcs';
const NPC_W = 22;
const NPC_H = 40;
/** 발 줄(플레이어 TEAM_FOOT_Y와 같음) */
const NPC_FOOT_Y = 39;
const PER_ROW = 5;
/** 서기 두 장을 바꾸는 간격(플레이어와 같음) */
const IDLE_FRAME_MS = 500;
/** DB에서 이름과 대사를 읽지 못했을 때 다시 읽기까지(ms). 또 실패하면 두 배씩, 길어도 MAX */
const NAMES_RETRY_MS = 5000;
const NAMES_RETRY_MAX_MS = 60_000;
/** 짧은 동작 사이(ms, 이 사이에서 무작위) */
const ACTION_GAP_MS = [8000, 14000] as const;
/** 근처를 오가는 사람: 이 시간(ms)마다 한 번 갈 곳을 고르고(서버 시각의 칸이라 누구 화면에서나 같음), 한 칸을 이 시간에 걷는다 */
const ROAM_SLOT_MS = 36_000;
const ROAM_STEP_MS = 420;
/** 걷는 그림 한 장(맵마다 오가는 사람을 모아 그림) */
const WALK_TEXTURE = 'npc-walk';
/** 화면(worldView)에서 이만큼 밖까지는 화면 안으로 친다(px) */
const VIEW_PAD = 32;

const COOP_CLERK_ACTION = { frames: [2, 3, 4, 3, 4], frameMs: 180 };

export const NPCS: Partial<Record<MapId, readonly NpcSpec[]>> = {
  mart: [
    { id: 'shopkeeper', name: '상점 주인', x: 31, y: 20, face: '+y', opens: 'shop', stand: { x: 31, y: 22 }, row: 0, action: { frames: [2, 3, 3, 4], frameMs: 160 } },
  ],
  smithy: [
    { id: 'smith', name: '대장장이', x: 20, y: 17, face: '+y', opens: 'forge-anvil', stand: { x: 20, y: 19 }, row: 1, action: { frames: [2, 2, 3, 4, 2, 2, 3, 4], frameMs: 130 } },
    { id: 'apprentice', name: '견습 대장장이', x: 28, y: 27, face: '+y', opens: 'forge-shop', stand: { x: 28, y: 29 }, row: 2, action: { frames: [2, 3, 4, 4], frameMs: 240 } },
  ],
  labor: [
    { id: 'labor', name: '노동청 직원', x: 22, y: 17, face: '+y', opens: 'office', stand: { x: 22, y: 19 }, row: 3, action: { frames: [2, 3, 4, 4], frameMs: 150 } },
  ],
  farmcoop: [
    { id: 'coop', name: '농부아저씨', x: 32, y: 18, face: '+y', opens: 'coop', stand: { x: 32, y: 20 }, row: 4, action: COOP_CLERK_ACTION },
  ],
  // 성형외과 의사(2026-12-06 사용자 "거기서 의사선생님한테 말걸면 창이 뜨는거로"): 진료 책상 뒤에서 캐릭터 꾸미기 창을 연다. 자리는 노동청 직원과 같은 꼴(제가 정한 것).
  clinic: [
    { id: 'doctor', name: '의사', x: 22, y: 16, face: '+y', opens: 'look', stand: { x: 22, y: 18 }, row: 10, action: { frames: [2, 3, 4, 3], frameMs: 200 } },
  ],
  exchange: [
    { id: 'clerk', name: '거래소 직원', x: 22, y: 14, face: '+y', opens: 'trade', stand: { x: 22, y: 15 }, row: 5, action: { frames: [2, 3, 2, 4], frameMs: 240 } },
  ],
  casino: [
    { id: 'dealer-ladder', name: '사다리 딜러', x: 18, y: 14, face: '+y', opens: 'ladder', stand: { x: 18, y: 15 }, row: 6, action: { frames: [2, 3, 2, 4], frameMs: 220 } },
    { id: 'dealer-oddeven', name: '홀짝 딜러', x: 25, y: 14, face: '+y', opens: 'oddeven', stand: { x: 25, y: 15 }, row: 7, action: { frames: [2, 3, 4, 3, 4, 3], frameMs: 110 } },
    { id: 'host-snail', name: '경주 진행자', x: 15, y: 22, face: '+x', opens: 'snail', stand: { x: 16, y: 22 }, row: 8, action: { frames: [2, 3, 4, 3, 4], frameMs: 160 } },
  ],
  tower1: [
    { id: 'barista', name: '매니저님', x: 19, y: 14, face: '+y', opens: 'counter', stand: { x: 20, y: 16 }, row: 9, action: { frames: [2, 3, 4, 3, 4], frameMs: 170 } },
  ],
  // 농장 포탈 옆 농협 직원(2026-11-28 PM, 기획 docs/balance/life-1127.md 2.2): 농협 안 직원과 같은 그림·창.
  // 자리는 제가 정한 것: 이야기 범위(y 41~)가 밭(y ~39)과 밭 앞 길(y 40)에 닿지 않고, 포탈 (0, 45) ±2·도착 칸 (3, 44) ±1·소품(등 (7, 43))을 비킨 앞 줄.
  farm: [{ id: 'farm-coop', name: '농부아저씨', x: 6, y: 45, face: '+y', opens: 'coop', row: 4, action: COOP_CLERK_ACTION }],
};

export function npcsOf(id: MapId): readonly NpcSpec[] {
  return NPCS[id] ?? HILL_NPCS[id] ?? [];
}

/** tile이 이 NPC의 이야기 범위 안인지 */
export function inTalkRange(npc: Tile, tile: Tile) {
  return Math.max(Math.abs(npc.x - tile.x), Math.abs(npc.y - tile.y)) <= NPC_TALK_RANGE;
}

/**
 * 처음 보던 쪽의 좌우: 그림은 화면 왼쪽 아래(월드 +y, 회전 0)를 본다. 보는 월드 방향을 지금 보기로 돌려 화면 오른쪽이면 뒤집는다.
 * 뒤를 보게 되는 회전에서도 앞모습 그림을 쓴다(뒷모습 그림이 오기 전까지, 1단계 가구와 같은 규칙). 회전 0이면 예전과 같다(+x면 뒤집음).
 */
function restFlip(spec: NpcSpec) {
  const face = spec.face === '+x' ? viewDir(1, 0) : viewDir(0, 1);
  return face.dx - face.dy > 0;
}

export interface Npc {
  spec: NpcSpec;
  image: Phaser.GameObjects.Image;
  tag: string;
  /** 이름과 대사를 아직 받지 못했거나 꺼진 NPC(언덕 맵): 서 있기만 한다 */
  silent: boolean;
  flip: boolean;
  /** 지금 장(줄 안 0~4) */
  frame: number;
  /** 짧은 동작 차례. 서 있으면 −1 */
  step: number;
  /** 서 있으면 다음 동작을 시작할 때, 동작 중이면 다음 장으로 넘길 때(scene.time.now) */
  nextAt: number;
  /** 근처를 오가는 사람(roam·pace)만. slot은 마지막으로 갈 곳을 고른 칸(−1 막 들어옴, −2 대화가 막 끝남), row는 걷는 그림의 줄 */
  walk?: { home: Tile; salt: number; slot: number; path: Tile[] | null; at: number; held: boolean; row: number; frame?: string; leg?: number };
}

const gap = () => ACTION_GAP_MS[0] + Math.random() * (ACTION_GAP_MS[1] - ACTION_GAP_MS[0]);

/** 그림 깊이: 선 칸 바로 앞. 가구에 앉았으면 그 가구의 가장 앞 칸 바로 앞(지금 보기 방향으로 잰다) */
const npcDepth = ({ x, y, over }: NpcSpec) => (over ? Math.max(...over.map((cell) => depthOf(cell.x, cell.y))) : depthOf(x, y)) + 1;

/** 다시 고르지 않는 바로 앞 줄 수 */
const RECENT_LINES = 3;
/**
 * 그 기기에 NPC마다 적은 이야기 수(n, 2026-11-28~12-10)와 날 줄을 쓴 날(day): { [talkId]: { n, day } }.
 * 이야기 수는 2026-12-10부터 세지도 쓰지도 않는다(기획 01_SYSTEM_v2: 친밀도는 서버, 예전 기록은 지우지 않음). day만 고친다.
 */
const TALK_KEY = 'npc-talk';

type TalkBook = Record<string, { n?: number; day?: string }>;
let talkBook: TalkBook | null | undefined;

function readTalkBook(): TalkBook | null {
  if (talkBook !== undefined) return talkBook;
  try {
    const raw = JSON.parse(localStorage.getItem(TALK_KEY) ?? '{}') as unknown;
    talkBook = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as TalkBook) : {};
  } catch {
    talkBook = null;
  }
  return talkBook;
}

function saveTalkBook() {
  if (!talkBook) return;
  try {
    localStorage.setItem(TALK_KEY, JSON.stringify(talkBook));
  } catch {
    // 못 쓰면 이번 화면 동안만 센다.
  }
}

/** 날 줄을 쓴 날(한국 시간 'M-D'). 기기에 적지 못하면 이번 화면 동안만 기억한다. */
const dayUsedHere = new Map<string, string>();
function dayUsed(id: string): string | undefined {
  return readTalkBook()?.[id]?.day ?? dayUsedHere.get(id);
}
function markDay(id: string, date: string) {
  dayUsedHere.set(id, date);
  const book = readTalkBook();
  if (!book) return;
  (book[id] ??= {}).day = date;
  saveTalkBook();
}

/** 한국 시간의 시·달·날짜 */
function kstNow(now = Date.now()) {
  const d = new Date(now + 9 * 3_600_000);
  const month = d.getUTCMonth() + 1;
  const date = d.getUTCDate();
  return { hour: d.getUTCHours(), month, day: date, date: `${d.getUTCFullYear()}-${month}-${date}` };
}

/** 아침 06~11시, 낮 11~17시, 노을 17~19시, 밤 19~04시, 새벽 04~06시 */
function talkPhase(hour: number): TalkPhase {
  if (hour >= 6 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'noon';
  if (hour >= 17 && hour < 19) return 'sunset';
  if (hour >= 4 && hour < 6) return 'dawn';
  return 'night';
}

/** 봄 3~5월, 여름 6~8월, 가을 9~11월, 겨울 12~2월 */
function talkSeason(month: number): TalkSeason {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

/** 크리스마스 12월 24~25일, 새해 첫날 1월 1일 */
function talkDay({ month, day }: { month: number; day: number }): TalkDay | null {
  if (month === 12 && (day === 24 || day === 25)) return 'xmas';
  if (month === 1 && day === 1) return 'newyear';
  return null;
}

function pickOne<T>(list: readonly T[]): T | undefined {
  return list.length ? list[Math.floor(Math.random() * list.length)] : undefined;
}

/** talk: 내가 말을 걸 때(F·누르기), chatter: NPC가 먼저 말할 때 */
type TalkMode = 'talk' | 'chatter';

const asks = (text: string) => /[?？]/.test(text);

/**
 * 말풍선에 띄울 글자. 못 띄우면 null(2026-12-10 1단계, 기획 02_v2 채널 규칙·06_v2 시험 기준):
 * [대화창 전용]은 대화창이 생길 때까지(3단계), 보류 줄은 바꿀 말이 올 때까지 어디에도 띄우지 않는다. 먼저 말할 때는 물음표 줄도 빼고, [혼잣말 허용]만 쓴다.
 * 빈 자리는 따로 채우지 않는다: 그때 줄(때·계절·날)이 비면 남은 그때 줄에서, 모두 비면 늘 하는 말에서 고른다(pickLine, 제가 정한 것).
 */
function bubbleText(line: NpcLine, mode: TalkMode): string | null {
  const { text, dialog, aside, hold } = typeof line === 'string' ? { text: line, dialog: false, aside: false, hold: false } : line;
  if (dialog || hold) return null;
  if (mode === 'chatter' && !aside && asks(text)) return null;
  return text;
}

/** 대화창에 띄울 글자: [대화창 전용]·물음표 줄도 쓴다. 보류 줄만 뺀다. */
function dialogText(line: NpcLine): string | null {
  if (typeof line === 'string') return line;
  return line.hold ? null : line.text;
}

/** 대화창에서 다시 고르지 않는 바로 앞 줄 수(기획 01_SYSTEM_v2 '최근 5줄 제외') */
const DIALOG_RECENT = 5;

/**
 * 지금 맵의 NPC들. 그림 한 장씩이고 장이 바뀔 때만 setFrame한다. update는 맵에 NPC가 없으면 바로 끝나고,
 * 있으면 NPC마다 시각 비교 한두 번이다(한 맵 최대 3명). 돌아보기는 내 칸이 바뀔 때만 다시 센다(watch).
 */
export class NpcCrew {
  private list: Npc[] = [];
  private idle = 0;
  /** show·clear마다 오른다. 늦게 온 그림과 글이 다른 맵에 붙지 않게 한다 */
  private visit = 0;
  /** 이름과 대사를 다시 읽기까지 기다리는 타이머. 화면이 느리면 게임 시계도 늦어져 실제 시간으로 잰다 */
  private retry = 0;
  private seen = { x: Number.NaN, y: Number.NaN };
  /** 이번 맵 방문에 이미 인사한 NPC id */
  private readonly greeted = new Set<string>();
  /** NPC(talkId)마다 바로 앞에 한 줄들. 화면을 켜 둔 동안만, 맵을 옮겨도 남는다. */
  private readonly recent = new Map<string, string[]>();
  /** 대화창에서 NPC(talkId)마다 바로 앞에 한 줄들(DIALOG_RECENT줄) */
  private readonly dialogRecent = new Map<string, string[]>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tags: NameTags,
    /** 칸에 선 사람의 발 자리(높낮이가 있는 맵 포함, GameScene standPoint) */
    private readonly ground: (x: number, y: number) => { x: number; y: number },
    /** DB에 글이 있는 NPC(언덕 맵)의 이름을 받는다. 꺼진 NPC는 빠지고, 읽지 못했으면 null(net/npcContent.ts) */
    private readonly namesOf: (ids: readonly string[]) => Promise<ReadonlyMap<string, string> | null>,
    private readonly world: () => World,
    /** 서버 시각(ms) */
    private readonly clock: () => number,
  ) {}

  get all(): readonly Npc[] {
    return this.list;
  }

  /** 누군가와 다니는 NPC(talkId): 원래 자리에서는 그림과 이름표를 숨긴다. 가게를 지키는 사람이면 그 자리를 F나 누르기로 쓰는 것은 그대로다. */
  private outs: ReadonlySet<string> = new Set();

  setOut(ids: ReadonlySet<string>) {
    this.outs = ids;
    for (const npc of this.list) this.dressOut(npc);
  }

  isOut(npc: Npc) {
    return this.outs.size > 0 && this.outs.has(talkId(npc.spec.id));
  }

  private dressOut(npc: Npc) {
    const out = this.isOut(npc);
    npc.image.setVisible(!out);
    if (!npc.silent) this.tags.setHidden(npc.tag, out);
  }

  /** 말을 걸거나 누를 수 없는 사람: 이름을 아직 모르거나, 누군가와 다니는 중이고 맡은 창이 없음 */
  private skips(npc: Npc) {
    return npc.silent || !!npc.spec.tagOnly || (this.isOut(npc) && !npc.spec.opens);
  }

  /** 맵에 들어올 때 NPC를 세우고 이름표를 단다. */
  show(id: MapId) {
    const specs = npcsOf(id);
    if (!specs.length) return;
    this.visit++;
    this.join(id, specs);
  }

  /** 맵에 들어온 뒤에 오는 사람도 세운다(시작마을 야영지의 동료, tripCamp.ts) */
  join(id: MapId, specs: readonly NpcSpec[]) {
    const { visit } = this;
    const late = specs.flatMap(({ sheet }) => (sheet && !hasSprite(sheet) ? [sheet] : []));
    if (late.length) {
      void ensureSprites(late).then(() => {
        if (this.visit === visit) this.join(id, specs);
      });
      return;
    }
    if (specs.some(({ sheet }) => !sheet) && !this.scene.textures.exists(NPC_TEXTURE)) this.scene.textures.addSpriteSheet(NPC_TEXTURE, sprite('npcs'), { frameWidth: NPC_W, frameHeight: NPC_H });
    const now = this.scene.time.now;
    this.idle = Math.floor(now / IDLE_FRAME_MS) % 2;
    for (const spec of specs) {
      const c = this.ground(spec.x, spec.y);
      const flip = restFlip(spec);
      if (spec.sheet && !this.scene.textures.exists(spec.sheet)) this.scene.textures.addSpriteSheet(spec.sheet, sprite(spec.sheet), { frameWidth: NPC_W, frameHeight: NPC_H });
      const image = this.scene.add
        .image(c.x, c.y - (spec.rise ?? 0), spec.sheet ?? NPC_TEXTURE, spec.row * PER_ROW + this.idle)
        .setOrigin(0.5, NPC_FOOT_Y / NPC_H)
        .setDepth(npcDepth(spec))
        .setFlipX(flip);
      const tag = `npc-${id}-${spec.id}`;
      const silent = !!spec.sheet && !spec.tagOnly;
      if (!silent) this.tags.add(tag, spec.name, 'npc');
      const npc: Npc = { spec, image, tag, silent, flip, frame: this.idle, step: -1, nextAt: now + gap() };
      if (wanders(spec)) npc.walk = { home: { x: spec.x, y: spec.y }, salt: [...spec.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 7), slot: -1, path: null, at: 0, held: false, row: -1 };
      this.list.push(npc);
      if (this.outs.size) this.dressOut(npc);
    }
    this.nameSilent(visit, NAMES_RETRY_MS);
  }

  /** 이름과 대사를 DB에서 받는 NPC를 깨운다. 읽지 못했으면 이 맵에 있는 동안 wait 뒤에 다시 읽고, 사이를 두 배씩 늘린다. */
  private nameSilent(visit: number, wait: number) {
    const silent = this.list.filter((npc) => npc.silent);
    if (!silent.length) return;
    void this.namesOf(silent.map(({ spec }) => spec.id)).then((names) => {
      if (this.visit !== visit) return;
      if (!names) {
        this.retry = window.setTimeout(() => {
          if (this.visit === visit) this.nameSilent(visit, Math.min(wait * 2, NAMES_RETRY_MAX_MS));
        }, wait);
        return;
      }
      for (const npc of silent) {
        const name = names.get(npc.spec.id);
        if (name !== undefined) npc.spec = { ...npc.spec, name };
        else if (npc.spec.id === 'rancher') npc.spec = { ...npc.spec, name: '목장지기 보리', opens: undefined };
        else continue;
        npc.silent = false;
        this.tags.add(npc.tag, npc.spec.name, 'npc');
        // 목장과 과수원의 가게 주인은 멀어도 이름이 보인다(그 맵에서 첫눈에 찾게, 2026-12-29).
        if (npc.spec.id === 'rancher' || npc.spec.id === 'orchardist') this.tags.ignoreRange(npc.tag);
        if (this.outs.size) this.dressOut(npc);
      }
    });
  }

  /** 대화창이 열린 동안 걷지 않는다. 걷던 중이면 딛던 칸까지만 간다. */
  hold(npc: Npc, on: boolean) {
    const walk = npc.walk;
    if (!walk) return;
    walk.held = on;
    if (on && walk.path) walk.path = walk.path.slice(0, Math.floor((this.scene.time.now - walk.at) / ROAM_STEP_MS) + 2);
    if (!on) walk.slot = -2;
  }

  /** 그 시각 칸에 가는 곳: 셋에 한 번은 제자리 */
  private roamGoal(npc: Npc, slot: number): { goal: Tile; back: boolean } {
    const { roam, pace } = npc.spec;
    const { home, salt } = npc.walk!;
    let h = Math.imul(slot ^ salt, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca77);
    h = (h ^ (h >>> 13)) >>> 0;
    const cells = roam ?? pace!;
    if (h % 3 === 0) return { goal: home, back: false };
    const [x, y] = cells[(h >>> 4) % cells.length];
    return { goal: { x, y }, back: !roam };
  }

  /** 오가는 사람 한 명: 때가 되면 길을 잡고, 걷는 중이면 그 자리로 옮긴다. 걷는 중이면 true */
  private wander(npc: Npc, time: number, view: Phaser.Geom.Rectangle): boolean {
    const walk = npc.walk!;
    if (!walk.path) {
      if (walk.held || this.isOut(npc)) return false;
      const slot = Math.floor((this.clock() + (walk.salt >>> 8) % ROAM_SLOT_MS) / ROAM_SLOT_MS);
      if (slot === walk.slot) return false;
      const first = walk.slot === -1;
      walk.slot = slot;
      const from = { x: npc.spec.x, y: npc.spec.y };
      const { goal, back } = this.roamGoal(npc, slot);
      if (!back && goal.x === from.x && goal.y === from.y) return false;
      const world = this.world();
      const there = [from, ...findPath(world, from, goal)];
      const path = back ? [...there, ...there.slice(0, -1).reverse()] : there;
      if (path.length < 2) return false;
      const end = path[path.length - 1];
      // 맵에 막 들어왔거나 화면 밖이면 걷는 모습 없이 그 자리에 둔다.
      if (first || !this.onScreen(npc, view)) {
        this.settle(npc, end);
        return false;
      }
      walk.path = path;
      walk.at = time;
      npc.step = -1;
      npc.nextAt = time + gap();
    }
    const path = walk.path;
    // loop.wake()의 첫 tick(performance.now)보다 같은 프레임의 rAF 시각이 이를 수 있다.
    const progress = Math.max(0, time - walk.at) / ROAM_STEP_MS;
    const i = Math.floor(progress);
    if (i >= path.length - 1) {
      walk.path = null;
      this.settle(npc, path[path.length - 1]);
      return false;
    }
    const p = path[i];
    const q = path[i + 1];
    const t = progress - i;
    const at = t < 0.5 ? p : q;
    if (npc.spec.x !== at.x || npc.spec.y !== at.y) npc.spec = { ...npc.spec, x: at.x, y: at.y };
    const a = this.ground(p.x, p.y);
    const b = this.ground(q.x, q.y);
    npc.image.setPosition(Math.round(a.x + (b.x - a.x) * t), Math.round(a.y + (b.y - a.y) * t));
    if (!this.onScreen(npc, view)) return true;
    const v = viewDir(q.x - p.x, q.y - p.y);
    const side = v.dx + v.dy < 0 ? 'b' : 'f';
    const frame = `${side}-walk${(i % 2) * 2 + (t >= 0.5 ? 1 : 0)}` as LookStandFrame;
    if (walk.frame !== frame || walk.leg !== i) {
      if (!this.walkRow(npc)) return true;
      if (walk.leg !== i) {
        if (v.dx !== v.dy) npc.flip = v.dx > v.dy;
        npc.image.setFlipX(npc.flip).setDepth(Math.max(depthOf(p.x, p.y), depthOf(q.x, q.y)) + 1);
      }
      walk.frame = frame;
      walk.leg = i;
      npc.frame = -1;
      npc.image.setTexture(WALK_TEXTURE, `${walk.row}:${frame}`);
    }
    return true;
  }

  /** 칸 at에 선다(서 있는 그림으로) */
  private settle(npc: Npc, at: Tile) {
    npc.spec = { ...npc.spec, x: at.x, y: at.y };
    const c = this.ground(at.x, at.y);
    npc.flip = restFlip(npc.spec);
    npc.frame = this.idle;
    npc.image
      .setTexture(npc.spec.sheet ?? NPC_TEXTURE, npc.spec.row * PER_ROW + this.idle)
      .setPosition(c.x, c.y - (npc.spec.rise ?? 0))
      .setDepth(npcDepth(npc.spec))
      .setFlipX(npc.flip);
    if (npc.walk) npc.walk.leg = undefined;
    // 내가 곁에 있으면 다음 watch에서 돌아본다
    this.seen = { x: Number.NaN, y: Number.NaN };
  }

  /** 걷는 그림을 이 맵의 한 장에 한 줄 더한다(처음 걸을 때 한 번) */
  private walkRow(npc: Npc): boolean {
    const walk = npc.walk!;
    if (walk.row >= 0) return true;
    const sheet = npcBodySheet(talkId(npc.spec.id));
    if (!sheet) return false;
    const crew = this.list.filter((each) => each.walk);
    let texture = this.scene.textures.exists(WALK_TEXTURE) ? (this.scene.textures.get(WALK_TEXTURE) as Phaser.Textures.CanvasTexture) : null;
    texture ??= this.scene.textures.createCanvas(WALK_TEXTURE, LOOK_SHEET.w, LOOK_SHEET.h * crew.length);
    if (!texture) return false;
    walk.row = crew.indexOf(npc);
    texture.context.drawImage(sheet, 0, walk.row * LOOK_SHEET.h);
    texture.refresh();
    const body = lookBody();
    for (const frame of LOOK_STAND) {
      const at = sheetSpot(frame);
      const f = body.frames[frame];
      texture.add(`${walk.row}:${frame}`, 0, at.x, walk.row * LOOK_SHEET.h + at.y, f.w, f.h);
    }
    return true;
  }

  /** 맵을 떠날 때 */
  clear() {
    this.visit++;
    window.clearTimeout(this.retry);
    for (const npc of this.list) {
      npc.image.destroy();
      if (!npc.silent) this.tags.remove(npc.tag);
    }
    this.list = [];
    if (this.scene.textures.exists(WALK_TEXTURE)) this.scene.textures.remove(WALK_TEXTURE);
    this.greeted.clear();
    this.seen = { x: Number.NaN, y: Number.NaN };
  }

  /** 화면을 돌린 뒤(Q/E, 2026-12-06 1.5단계): 자리·깊이·좌우를 지금 보기로 다시 맞춘다. 나를 돌아보던 NPC는 다음 watch에서 다시 돌아본다. */
  relayout() {
    for (const npc of this.list) {
      if (npc.walk?.path) {
        // 걷던 사람은 가던 곳에 바로 선다
        const { path } = npc.walk;
        npc.walk.path = null;
        this.settle(npc, path[path.length - 1]);
        continue;
      }
      const c = this.ground(npc.spec.x, npc.spec.y);
      npc.flip = restFlip(npc.spec);
      npc.image.setPosition(c.x, c.y - (npc.spec.rise ?? 0)).setDepth(npcDepth(npc.spec)).setFlipX(npc.flip);
    }
    this.seen = { x: Number.NaN, y: Number.NaN };
  }

  /** 이름표 자리: 발 − lift(px) */
  placeTags(place: (tag: string, x: number, y: number) => void, lift: number) {
    for (const { image, tag, silent } of this.list) if (!silent) place(tag, image.x, image.y - lift);
  }

  /** 서기 두 장 바꾸기와 짧은 동작. 동작은 화면(+32px) 안에서만 시작하고, 동작 중 화면 밖으로 나가면 서기로 돌아간다. */
  update(time: number, view: Phaser.Geom.Rectangle) {
    if (!this.list.length) return;
    const idle = Math.floor(time / IDLE_FRAME_MS) % 2;
    const breathe = idle !== this.idle;
    this.idle = idle;
    for (const npc of this.list) {
      if (npc.walk && this.wander(npc, time, view)) continue;
      const { frames, frameMs } = npc.spec.action;
      if (npc.step >= 0) {
        if (time < npc.nextAt) continue;
        npc.step++;
        if (npc.step >= frames.length || !this.onScreen(npc, view)) {
          npc.step = -1;
          npc.nextAt = time + gap();
          this.setFrame(npc, idle);
          continue;
        }
        this.setFrame(npc, frames[npc.step]);
        npc.nextAt = time + frameMs;
        continue;
      }
      if (time >= npc.nextAt) {
        if (this.onScreen(npc, view)) {
          npc.step = 0;
          npc.nextAt = time + frameMs;
          this.setFrame(npc, frames[0]);
          continue;
        }
        npc.nextAt = time + gap();
      }
      if (breathe) this.setFrame(npc, idle);
    }
  }

  /** 내 칸이 바뀌었을 때만: 범위 안 NPC는 나를 돌아보고, 범위 밖 NPC는 처음 보던 쪽으로 돌아간다. */
  watch(me: Tile) {
    if (!this.list.length || (me.x === this.seen.x && me.y === this.seen.y)) return;
    this.seen = { x: me.x, y: me.y };
    for (const npc of this.list) if (!npc.walk?.path) this.turn(npc, inTalkRange(npc.spec, me) ? me : null);
  }

  /** 범위 안에서 말 걸 NPC: 직선 거리가 가까운 쪽, 같으면 facing 쪽에 더 가까운 쪽 */
  pick(me: Tile, facing: { dx: number; dy: number }): Npc | undefined {
    let best: Npc | undefined;
    let bestDist = Infinity;
    let bestAim = -Infinity;
    for (const npc of this.list) {
      if (this.skips(npc) || !inTalkRange(npc.spec, me)) continue;
      const dx = npc.spec.x - me.x;
      const dy = npc.spec.y - me.y;
      const dist = Math.hypot(dx, dy);
      const aim = dist ? (dx * facing.dx + dy * facing.dy) / dist : 0;
      if (dist < bestDist - 1e-9 || (Math.abs(dist - bestDist) <= 1e-9 && aim > bestAim)) {
        best = npc;
        bestDist = dist;
        bestAim = aim;
      }
    }
    return best;
  }

  /** 화면 점 (wx, wy)가 NPC 그림(22 × 40) 위면 그 NPC(겹치면 앞에 그린 쪽) */
  hit(wx: number, wy: number): Npc | undefined {
    let best: Npc | undefined;
    for (const npc of this.list) {
      if (this.skips(npc)) continue;
      const { x, y, depth } = npc.image;
      if (wx < x - NPC_W / 2 || wx >= x + NPC_W / 2 || wy < y - NPC_FOOT_Y || wy > y + NPC_H - NPC_FOOT_Y) continue;
      if (!best || depth > best.image.depth) best = npc;
    }
    return best;
  }

  /** 나를 돌아보고 머리 위 말풍선(처음이면 첫 인사). 말풍선 시간(ms)을 돌려준다. 2026-12-12부터 말을 걸면 대화창이 열려 쓰지 않는다(lookAt). */
  greet(npc: Npc, me: Tile): number {
    this.turn(npc, me);
    const first = !this.greeted.has(npc.spec.id);
    this.greeted.add(npc.spec.id);
    const text = this.pickLine(npc.spec.id, first, 'talk');
    const ms = npcBubbleMs(text);
    this.tags.say(npc.tag, text, ms);
    return ms;
  }

  /** 화면(+32px) 안에 있는 NPC(먼저 말 걸기, chatter.ts) */
  visible(view: Phaser.Geom.Rectangle): Npc[] {
    return this.list.filter((npc) => !npc.silent && !npc.spec.tagOnly && !this.isOut(npc) && this.onScreen(npc, view));
  }

  /** 다인 대화 한 턴(scenes.ts SceneStage): 정해진 줄을 ms 동안 */
  sceneSay(npc: Npc, text: string, ms: number) {
    this.tags.say(npc.tag, text, ms);
  }

  /**
   * 먼저 말 걸기(2026-11-29 ④): 말을 걸 때와 같은 규칙으로 한 줄을 골라 머리 위 말풍선에 띄운다. 돌아보지 않고, 첫 인사는 쓰지 않으며
   * (내가 말을 걸 때 첫 인사가 그대로 나옴), 물음표 줄은 [혼잣말 허용]만 쓴다(2026-12-10). 말풍선 시간(ms)을 돌려준다(chatter.ts 조용한 시간).
   */
  chatter(npc: Npc): number {
    const text = this.pickLine(npc.spec.id, false, 'chatter');
    const ms = npcBubbleMs(text);
    this.tags.say(npc.tag, text, ms);
    return ms;
  }

  /**
   * 대화창 한 줄(2026-12-11 3단계, 기획 01_SYSTEM_v2 '명시적 대화' 차례와 슬롯 단계표, F-21). points는 이번 이야기 뒤 친밀도(모르면 null),
   * firstToday는 그날(한국 날짜) 이 NPC와 처음 이야기함, now는 서버 시각(ms).
   * 차례: 특별한 날(그날 처음일 때 한 번) > 지금 단계 슬롯 > 아래 단계 슬롯·단골 > 때·계절 > 늘 하는 말. 앞 차례에 쓸 줄이 없으면 다음 차례.
   * 진행 중 사건(4단계)과 계정 첫 만남 슬롯은 직업 NPC에 없다. [대화창 전용]·물음표 줄도 쓴다. 바로 앞 DIALOG_RECENT줄과 말풍선 바로 앞 줄들은 빼고 고른다.
   * 단계별 슬롯: 낯선 처음 온 사람, 안면 안면, 친숙 친숙(+ 단골), 친구 친구(+ 안면·친숙·단골), 가까운 친구 가까운 친구(+ 친구·친숙·안면·단골).
   */
  dialogLine(npcId: string, points: number | null, firstToday: boolean, nowMs: number, met = false): string {
    const lines = npcLinesOf(npcId);
    if (!lines) return SAFE_GREET;
    const id = talkId(npcId);
    const now = kstNow(nowMs);
    const said = this.dialogRecent.get(id) ?? [];
    const recent = [...said, ...(this.recent.get(id) ?? [])];
    const fresh = (text: string | null): text is string => text !== null && !recent.includes(text) && !heardWord(text);
    const tiers: (string | null)[][] = [];
    const day = talkDay(now);
    if (day && firstToday) tiers.push([dialogText(lines.day[day])]);
    if (points !== null) {
      const stage = affinityStage(points);
      const bond = bondLinesOf(id);
      if (stage === 0) {
        // met: 부탁을 함께한 사이라 처음 보는 사람에게 하는 말은 하지 않는다
        if (!met) tiers.push([dialogText(lines.newcomer)]);
      }
      if (stage > 0 && bond) {
        tiers.push([[bond.acquaint, bond.familiar, bond.friend, bond.close][stage - 1]]);
        const lower: (string | null)[] = [];
        if (stage >= 2) lower.push(dialogText(lines.regular));
        if (stage >= 3) lower.push(bond.familiar, bond.acquaint);
        if (stage >= 4) lower.push(bond.friend);
        tiers.push(lower);
      }
    }
    tiers.push([dialogText(lines.phase[talkPhase(now.hour)]), dialogText(lines.season[talkSeason(now.month)])]);
    const always = lines.always.map(dialogText);
    tiers.push(always);
    let line: string | undefined;
    for (const tier of tiers) {
      line = pickOne(tier.filter(fresh));
      if (line) break;
    }
    line ??= pickOne(always.filter((text): text is string => text !== null && text !== said[said.length - 1])) ?? SAFE_GREET;
    this.dialogRecent.set(id, [...said, line].slice(-DIALOG_RECENT));
    this.recent.set(id, [...(this.recent.get(id) ?? []), line].slice(-RECENT_LINES));
    noteHeard(line);
    return line;
  }

  /**
   * 대사 고르기(npc-lines-1128.md 2절, 2026-12-10 1단계): 맵에 들어와 처음이면 첫 인사(대화창 전용이면 SAFE_GREET).
   * 크리스마스·새해 첫날이면 그날 첫 번 뒤 이야기에 날 줄을 한 번. 그 밖에는 3번에 1번 그때 줄(때·계절·날), 나머지는 늘 하는 말.
   * 바로 앞 3줄은 다시 고르지 않는다. 처음 온 사람·단골 줄은 친밀도가 생길 때(3단계)까지 쓰지 않는다. 띄울 수 없는 줄은 bubbleText가 거른다.
   */
  private pickLine(npcId: string, first: boolean, mode: TalkMode): string {
    const lines = npcLinesOf(npcId);
    if (!lines) return SAFE_GREET;
    const id = talkId(npcId);
    if (first) return bubbleText(lines.greet, mode) ?? shortGreetOf(id) ?? SAFE_GREET;
    const now = kstNow();
    const day = talkDay(now);
    const dayLine = day ? bubbleText(lines.day[day], mode) : null;
    const recent = this.recent.get(id) ?? [];
    const fresh = (text: string | null): text is string => text !== null && !recent.includes(text) && !heardWord(text);
    let line: string | undefined;
    // 밤 혼잣말(ChatGPT 답 4절): 밤에 먼저 거는 말은 2번에 1번 밤 줄(제가 정한 비율)
    const nights = nightAsidesOf(id);
    if (mode === 'chatter' && nights && talkPhase(now.hour) === 'night' && Math.random() < 0.5) line = pickOne(nights.filter(fresh));
    if (!line && dayLine && dayUsed(id) !== now.date) {
      line = dayLine;
      markDay(id, now.date);
    }
    if (!line && Math.random() < 1 / 3) {
      line = pickOne([bubbleText(lines.phase[talkPhase(now.hour)], mode), bubbleText(lines.season[talkSeason(now.month)], mode), dayLine].filter(fresh));
    }
    const always = lines.always.map((each) => bubbleText(each, mode)).filter((text): text is string => text !== null);
    line ??= pickOne(always.filter(fresh)) ?? pickOne(always) ?? SAFE_GREET;
    this.recent.set(id, [...recent, line].slice(-RECENT_LINES));
    noteHeard(line);
    return line;
  }

  /** 대화창을 열 때 나를 돌아본다(말풍선 없음, 2026-12-12). */
  lookAt(npc: Npc, me: Tile) {
    this.turn(npc, me);
  }

  /** 좌우만 돈다. toward가 없으면 처음 보던 쪽이고, 화면에서 바로 위·아래면 지금 쪽을 둔다. */
  private turn(npc: Npc, toward: Tile | null) {
    let flip = restFlip(npc.spec);
    if (toward) {
      // 화면 좌우는 보기 칸으로 잰다(돌린 화면에서도 화면 오른쪽이면 뒤집음). 회전 0이면 예전 셈과 같다.
      const a = viewCell(npc.spec.x, npc.spec.y);
      const b = viewCell(toward.x, toward.y);
      const screenX = b.x - a.x - (b.y - a.y);
      flip = screenX === 0 ? npc.flip : screenX > 0;
    }
    if (flip === npc.flip) return;
    npc.flip = flip;
    npc.image.setFlipX(flip);
  }

  private setFrame(npc: Npc, frame: number) {
    if (npc.frame === frame) return;
    npc.frame = frame;
    npc.image.setFrame(npc.spec.row * PER_ROW + frame);
  }

  private onScreen({ image }: Npc, view: Phaser.Geom.Rectangle) {
    return (
      image.x + NPC_W / 2 >= view.x - VIEW_PAD &&
      image.x - NPC_W / 2 <= view.right + VIEW_PAD &&
      image.y >= view.y - VIEW_PAD &&
      image.y - NPC_FOOT_Y <= view.bottom + VIEW_PAD
    );
  }
}
