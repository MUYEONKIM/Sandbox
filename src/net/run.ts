import { quests } from './quests';
import { supabase } from './supabase';
import type { Meal } from './cooking';
import type { GuestId } from '../art/nightGuests';
import type { OrchardFruit } from '../art/orchardTrees';
import type { TripAct, TripEvent, TripGift, TripRules } from '../game/tripRules';
import { TripError, type TripRunRow, type TripWords } from './trip';

/**
 * 갈림길 한 판의 서버 쪽(2026-12-27, SQL 20270123100000_run.sql). 지도, 전투의 결과, 챙길 것, 체력은 서버가 정하고 화면은 고른 것만 보낸다.
 * 전투의 셈은 원정, 평원과 같은 game/tripRules.ts다. 화면은 이 함수들을 바로 부르지 않고 play/trip/journey.ts의 Journey를 쓴다.
 */
export type RunKind = 'fight' | 'elite' | 'rest' | 'chest' | 'odd' | 'boss';

export interface RunNode {
  id: number;
  /** 1부터 8까지(8은 군주) */
  floor: number;
  /** 그 층에서 왼쪽부터 0, 1, 2 */
  col: number;
  kind: RunKind;
  /** 이 칸의 작은 맵 */
  map: string;
  /** 이어진 위층 칸 */
  to: number[];
  /** 본 무리. 첫째가 맵에 보이는 몬스터 */
  foes?: string[];
  /** 전투와 강적 칸의 무리들(첫째가 본 무리). part는 힘(백분율). 전에 만든 판에는 없다 */
  packs?: { foes: string[]; part: number }[];
  /** 이 칸에서 얻는 것. 모르는 이름이 올 수 있고, 전에 만든 판에는 없다 */
  gain?: string;
  /** 이 칸의 장비 상자. 장치가 있는 곳은 lucky로 열어도 된다. */
  gearChest?: string;
  /** 더 좋은 것이 나온다 */
  fine?: true;
  /** 길동무가 낸 길. to에도 들어 있다 */
  led?: number;
  /** 낯선 곳의 이름. 길동무가 비춘 뒤에만 온다 */
  event?: string;
}

/** 함께 떠나는 손님. fruit은 먹은 열매 */
export interface Pal {
  id: GuestId;
  fruit: OrchardFruit;
  name: string;
}
/** 이 판의 길동무(20270330100000_run_pals.sql) */
export interface RunPal extends Pal {
  used: boolean;
  /** 지금 쓸 수 있다 */
  can: boolean;
  /** 고를 것들: 칸의 번호, 사람, 챙길 것. 고를 것이 없는 손님은 빈다 */
  picks: string[];
}

/** 지금 칸에서 할 일 */
export interface RunHere {
  /** 이 맵의 장치. 본 무리와 아직 싸우지 않은 전투와 강적에만 */
  trick?: string;
  /** 아직 이기지 않은 무리의 번호(packs의 몇째). 전에 만든 판에는 없고, 그때는 본 무리 하나다 */
  left?: number[];
  /** 싸우고 있는 무리의 번호 */
  pack?: number;
  chests?: string[];
  /** 연 상자 */
  opened?: string;
  /** 쉼터에서 이미 한 것 */
  used?: ('fire' | 'pack')[];
  /** 동료마다 할 이야기. 오늘 이미 했으면 null */
  tales?: Record<string, { say: string; replies: { t: string; mood: 'smile' | 'fond'; a: string }[] } | null>;
  /** 낯선 곳에서 말하는 동료와 두 갈래 */
  odd?: { id: string; who: string; say: string; a: string; b: string };
}

export interface RunView {
  id: string;
  /** 군주를 이긴 뒤 합류한 사람과 받은 초대장 */
  people?: HeroInvites & { joined: string[]; earned: number };
  lunch?: (Meal & { eaten: false }) | LunchEvent;
  /** 길동무와 함께 떠난 판에만 */
  pal?: RunPal;
  /** 방금 끝난 싸움이나 연 상자에서 얻은 한 점 */
  gear?: RunGear;
  /** 지금까지 바꾼 횟수. 다음 부름에 함께 보낸다 */
  step: number;
  land: string;
  status: 'on' | 'won' | 'lost' | 'quit';
  /** road 갈 곳을 고름, in 작은 맵에서 할 일이 남음, fight 전투 중, gift 챙길 것을 고름 */
  stage: 'road' | 'in' | 'fight' | 'gift';
  road: RunNode[];
  at: number | null;
  path: number[];
  /** 지금 고를 수 있는 칸 */
  next: number[];
  party: string[];
  /** 'me'와 둘 */
  hp: Record<string, { hp: number; max: number; poison?: number }>;
  bag: string[];
  items: Record<string, number>;
  offer: string[];
  talked: string[];
  here: RunHere | null;
  fight: { run: TripRunRow } | null;
  /** 사람마다 공격과 체력의 비율 [장비를 넣기 전, 넣은 뒤](백분율). 체력의 셋째는 비율을 곱하기 전의 값이다. 전투 중에는 오지 않는다 */
  pow?: Record<string, { atk: [number, number]; hp: [number, number, number] }>;
  /** 끝난 판에만. ms는 실제로 한 시간, opened는 이번에 처음 이겨 열린 지역, gear는 이번에 얻은 장비 */
  end: { ms: number; turns: number; wins: number; gains: Record<string, number>; opened: { id: string; name: string } | null; gear?: RunGear[] } | null;
}

/** fine은 강적과 보물에서 나오는 더 좋은 것 */
export type RunGift = TripGift;
export type RunRules = TripRules;
export interface RunLand {
  id: string;
  name: string;
  open: boolean;
  beaten: boolean;
}
export interface RunBook {
  run: RunView | null;
  /** 갈림길로 하는 지역들 */
  lands: RunLand[];
  rules: RunRules;
  words: TripWords;
  now: number;
}
export type RunAnswer<T = unknown> = { run: RunView } & T;
/** a면 who가 n만큼 다치고(음수) gift를 얻는다. b면 모두 n만큼 찬다 */
export interface RunOdd {
  who: string | null;
  n: number;
  gift: string | null;
  text: string;
}

const REFUSED = ['not signed in', 'off', 'no profile', 'player is down', 'not open', 'bad party', 'already on', 'no run', 'run over', 'out of step', 'not now', 'bad node', 'bad trick', 'bad pack',
  'bad grade', 'bad skills', 'not charged', 'not enough shards', 'bad slot', 'bad piece', 'not enough scrap',
  'no gift', 'no item', 'bad food', 'bad reply', 'bad move', 'too long', 'bad request', 'no invite', 'no companion', 'bad pal', 'bad pick'];

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new TripError(REFUSED.find((text) => error.message === text) ?? 'failed');
  if (name === 'run_go') quests.changed('run');
  if (name === 'run_moves' && data?.run) {
    quests.changed('hunt');
    quests.changed('run');
  }
  return data as T;
}

/** 꺼져 있으면 null */
export const runOpen = () => call<RunBook | null>('run_open');
export type HeroGrade = 'R' | 'SR' | 'SSR' | 'UR' | 'UIR' | 'SPR';
export type GearSlot = 'weapon' | 'coat' | 'accessory';
export interface RunGear {
  serial: string;
  id: string;
  name: string;
  region: string | null;
  slot: GearSlot;
  grade: HeroGrade;
  level: number;
  power: number;
  description: string[];
  wearer: string | null;
  locked: boolean;
  scrap: number | null;
  cost: number | null;
}
export interface GearBag {
  scrap: number;
  worn: RunGear[];
  pieces: RunGear[];
  next: string | null;
}
export const gearBag = (before: string | null = null) => call<GearBag>('gear_bag', { before_serial: before });
export const gearEquip = (who: string, place: GearSlot, piece: string | null) => call<GearBag>('gear_equip', { who, place, piece });
export const gearLock = (piece: string, keep: boolean) => call<GearBag>('gear_lock', { piece, keep });
export const gearMelt = (piece: string, grade: HeroGrade) => call<GearBag>('gear_melt', { piece, current_grade: grade });
export const gearUpgrade = (piece: string, grade: HeroGrade) => call<GearBag>('gear_upgrade', { piece, current_grade: grade });
export type HeroPicks = readonly [string, string, string, string];
export interface HeroRosterEntry {
  /** 지역 동료의 현재 호칭. 만남 장면 전에는 직업만 온다. */
  name?: string;
  level: number;
  grade?: HeroGrade;
  hearts: number;
  pairs?: { id: string; with: string; name: string }[];
  shards: number;
  cost: number;
  learned: string[];
  skills: HeroPicks;
  traits: string[];
  special?: string;
  gauge: number;
}
export type HeroRoster = Record<string, HeroRosterEntry>;
export interface HeroInvites {
  invites: number;
  remaining: number;
  eligible: boolean;
}
export interface HeroDraw extends HeroInvites {
  hero: string;
  grade: HeroGrade;
  gain: number;
  shards: number;
}
export interface HeroBook {
  draw?: HeroInvites;
  lands: Record<string, number>;
  roster: HeroRoster;
  ranks: { grade: number; label: HeroGrade; cost: number; wins: number; gauge: number }[];
  moves: Record<string, {
    id: string;
    hero: string;
    pos: number;
    name: string;
    act: TripAct | 'special' | 'trait';
    grade: number;
    effect: TripGift['patch'];
    normal: TripGift['patch'] | null;
    fine: TripGift['patch'] | null;
  }>;
}
export const heroOpen = () => call<HeroBook>('hero_open');
/** 네 기술 편성. 서버에 없거나 닿지 못하면 null이고, 그때는 예전 고르기와 예전 출발을 쓴다 */
export const heroBook = (): Promise<HeroBook | null> =>
  heroOpen()
    .catch(() => new Promise<void>((r) => setTimeout(r, 500)).then(heroOpen))
    .catch(() => null);
/** 한 번 뽑을 때 UUID 하나를 만들고 응답을 못 받아 다시 보낼 때에도 그대로 쓴다. */
export const heroDraw = (request: string) => call<HeroDraw>('hero_draw', { request });
export const heroEquip = (who: string, picks: HeroPicks) => call<HeroRoster>('hero_equip', { who, picks });
export const heroPromote = (who: string, grade: HeroGrade) => call<HeroRoster>('hero_promote', { who, current_grade: grade });
export interface LunchEvent extends Meal {
  eaten: true;
  who: string;
  liked: boolean;
  gain: number;
  line: string;
}
export const runLunches = () => call<(Meal & { count: number })[]>('run_lunches');
/** 네 기술을 표시할 수 있는 화면에서만 heroes를 켜고 도시락을 고른다. packs는 한 칸에 무리가 여럿인 길이다. */
export const runStart = (companions: readonly string[], land: string, heroes = false, food?: string | null, pal?: string | null) =>
  call<RunAnswer<{ rules: RunRules }>>('run_start', {
    companions, land, heroes, food: food ?? null, packs: true, ...(pal && { pal }),
  });
/** 데려갈 수 있는 손님들. 없거나 꺼져 있으면 null */
export const runPals = () => call<Pal[] | null>('run_pals');
/** 길동무가 한 판에 한 번 하는 일. pick은 pal.picks에서 고른 것 */
export const runPal = (run: string, step: number, pick: string | null) => call<RunAnswer<{ rules: RunRules; lunch?: LunchEvent }>>('run_pal', { run, step, pick });
/** 첫 쉼터에 도착한 응답에만 식사 사건이 온다. 바뀐 체력은 run.hp를 쓴다. */
export const runGo = (run: string, step: number, node: number) =>
  call<RunAnswer<{ rules: RunRules; lunch?: LunchEvent }>>('run_go', { run, step, node });
/** pack은 닿은 무리의 번호. 무리가 하나뿐인 예전 판이면 적지 않는다 */
export const runMeet = (run: string, step: number, trick: string | null, pack?: number) =>
  call<RunAnswer<{ rules?: RunRules; gearEvents?: Extract<TripEvent, { e: 'gear' }>[] }>>('run_meet', { run, step, trick, ...(pack !== undefined && { pack }) });
/** 전투에서 고른 것들(plain_moves와 같은 꼴). run은 전투가 끝난 묶음에만 온다 */
export const runMoves = (fight: string, after: number, picks: readonly string[]) => call<{ row: TripRunRow; run: RunView | null }>('run_moves', { fight, after, picks });
export const runTake = (run: string, step: number, gift: string) => call<RunAnswer>('run_take', { run, step, gift });
export const runRest = (run: string, step: number) => call<RunAnswer<{ healed: Record<string, number> }>>('run_rest', { run, step });
export const runPack = (run: string, step: number, item: string) => call<RunAnswer>('run_pack', { run, step, item });
export const runTalk = (run: string, step: number, who: string, reply: number) => call<RunAnswer<{ gain: number }>>('run_talk', { run, step, who, reply });
export const runSwap = (run: string, step: number, companions: readonly string[]) => call<RunAnswer>('run_swap', { run, step, companions });
export const runChest = (run: string, step: number, chest: string) => call<RunAnswer<{ gear?: RunGear }>>('run_chest', { run, step, chest });
export const runOdd = (run: string, step: number, pick: 'a' | 'b') => call<RunAnswer<{ odd: RunOdd }>>('run_odd', { run, step, pick });
export const runQuit = (run: string) => call<RunAnswer>('run_quit', { run });
export const runDone = (run: string) => call<null>('run_done', { run });

/** 갈림길의 작은 맵인지(이름이 모두 '<지역>run_…') */
export const isRunMap = (map: string) => /^[a-z]+run_/.test(map);
