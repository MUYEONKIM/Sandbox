import { supabase } from './supabase';
import { TripError, type TripRunRow, type TripWords } from './trip';
import type { HeroGrade, RunGear, RunKind, RunNode, RunOdd } from './run';
import type { TripGift, TripRules, TripState } from '../game/tripRules';

/**
 * 깊은 원정(시험판)의 서버 쪽(SQL 20270407100000_trek.sql). 길, 카드, 전투의 결과, 체력은 서버가 정하고 화면은 고른 것만 보낸다.
 * 전투의 셈은 동료 원정과 같은 game/tripRules.ts다.
 */
export type TrekStage = 'start' | 'road' | 'fight' | 'gift' | 'rest' | 'odd' | 'lord' | 'end';
export type TrekStatus = 'on' | 'won' | 'lost' | 'quit';

/** floor는 1부터 6까지, 군주는 8. map은 늘 비어 있다. id는 두 지역을 통틀어 하나뿐이다 */
export interface TrekNode extends RunNode {
  land: string;
}

export interface TrekMate {
  /** 'me'가 처음이고 그 뒤는 들어온 차례 */
  id: string;
  /** 별 */
  tier: 1 | 2 | 3;
  /** 별 둘에서 정해진 갈래('hammer_a'). 별 하나면 null */
  fork: string | null;
  hp: number;
  max: number;
  poison?: number;
  /** 이 판에서 팀에 있는 동안 이긴 싸움 */
  wins: number;
  /** [장비와 별을 넣기 전, 넣은 뒤](백분율). 체력의 셋째는 비율을 곱하기 전의 값. RunView.pow와 같은 꼴 */
  pow: { atk: [number, number]; hp: [number, number, number] };
}

/** 별 카드를 고른 뒤 그 사람의 체력과 규칙. 지금 규칙에 덮어쓰면 고른 뒤의 전투와 같다 */
export interface TrekAfter {
  hp: number;
  max: number;
  hero: TripRules['heroes'][string];
  skills: TripRules['skills'];
  gifts: TripGift[];
  gear?: TripRules['gear'];
}

/** 카드 한 장. id를 그대로 trekTake에 보낸다 */
export type TrekCard =
  | { id: string; kind: 'hero'; who: string }
  /** gift는 rules.gifts의 갈래(별 둘은 u_, 별 셋은 r_). atk와 hp는 [지금, 고른 뒤](백분율). after는 고른 뒤의 실제 값이다 */
  | { id: string; kind: 'tier'; who: string; tier: 2 | 3; gift: string; atk: [number, number]; hp: [number, number]; after?: TrekAfter }
  | { id: string; kind: 'item'; gift: string }
  /** 쉼터에만. n은 최대 체력의 백분율 */
  | { id: 'heal'; kind: 'heal'; n: number };

export interface TrekGoal {
  id: string;
  text: string;
  n: number;
  need: number;
  /** 이루면 받는 조각 */
  shards: number;
}
export interface TrekOwned {
  name: string;
  grade: HeroGrade;
  shards: number;
  /** 다음 등급에 드는 조각 */
  cost: number;
  goal: TrekGoal | null;
}
/** 아직 못 만난 지역 동료의 막대 */
export interface TrekBar {
  land: string;
  who: string;
  /** 이 판 전의 수. n은 끝 화면에서 이 판의 몫을 더한 수(그 전에는 was와 같다) */
  was: number;
  n: number;
  need: number;
}
/** 가장 많이 이긴 싸움 수와 가장 멀리 간 곳 */
export interface TrekBest {
  wins: number;
  land: string;
  floor: number;
}

export interface TrekFight {
  run: TripRunRow;
  /** 둘이 싸울 때 비어 있는 자리의 사람(체력 0). 화면에서 숨긴다 */
  absent: string | null;
}
/** 막 끝난 싸움. 첫 모습과 고른 것 모두: 화면이 되풀이해서 사람마다 때린 것, 막은 것, 고친 것을 센다 */
export interface TrekFought {
  first: TripState;
  moves: string[];
}
export interface TrekEnd {
  /** 끝난 지역 */
  land: string;
  ms: number;
  turns: number;
  /** 기록을 새로 썼다 */
  fresh: boolean;
  /** was는 이 판 전의 수, got은 받은 수, whole은 쓰러지지 않았으면 받았을 수 */
  shards: Record<string, { was: number; got: number; whole: number }>;
  /** 이 판에서 이룬 목표 */
  goals: { who: string; id: string; text: string; shards: number }[];
  gear: RunGear[];
}

export interface TrekView {
  id: string;
  /** 다음 부름에 함께 보낸다 */
  step: number;
  status: TrekStatus;
  stage: TrekStage;
  lands: string[];
  /** 지금 지역. road, at, path, next는 이 지역의 것만 */
  land: string;
  road: TrekNode[];
  at: number | null;
  path: number[];
  next: number[];
  /** 두 지역을 통틀어 지나온 곳 */
  trail: { land: string; floor: number; kind: RunKind }[];
  team: TrekMate[];
  /** 마지막으로 싸운 사람(me는 빼고 하나나 둘) */
  front: string[];
  /** 챙긴 물건(rules.gifts의 id) */
  bag: string[];
  items: Record<string, number>;
  offer: TrekCard[];
  /** 지금 다시 고를 수 있다 */
  reroll: boolean;
  odd: { id: string; who: string; say: string; a: string; b: string } | null;
  fight: TrekFight | null;
  /** 카드를 고르기 전까지, 그리고 끝 화면에 */
  fought: TrekFought | null;
  /** 막 얻은 장비 */
  gear: RunGear | null;
  /** 이긴 싸움 수 */
  wins: number;
  /** 이 판 전까지의 기록 */
  best: TrekBest | null;
  /** 지금 돌아가면 받을 것 */
  loot: { shards: Record<string, number>; gear: RunGear[] };
  /** 팀, 카드에 나온 동료, 이 판에서 만난 사람(joined) */
  owned: Record<string, TrekOwned>;
  bars: TrekBar[];
  /** 이 판에서 만난 사람 */
  joined: string[];
  end: TrekEnd | null;
}

export interface TrekAnswer {
  run: TrekView;
  rules: TripRules;
  /** 낯선 곳의 답에만 */
  got?: RunOdd;
}
export interface TrekMoved {
  row: TripRunRow;
  /** 싸움이 끝났을 때만 */
  run: TrekView | null;
  rules?: TripRules;
}
export interface TrekBook {
  run: TrekView | null;
  rules: TripRules;
  words: TripWords;
  lands: { id: string; name: string }[];
  best: TrekBest | null;
  runs: number;
  owned: Record<string, TrekOwned>;
  bars: TrekBar[];
}

const REFUSED = ['not signed in', 'off', 'no profile', 'player is down', 'no companion', 'already on', 'no run', 'run over', 'out of step', 'not now',
  'bad node', 'bad party', 'no gift', 'no reroll', 'bad move', 'too long'];

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new TripError(REFUSED.find((text) => error.message === text) ?? 'failed');
  return data as T;
}

/** 꺼져 있으면 null */
export const trekOpen = () => call<TrekBook | null>('trek_open');
/** 새 판. 끝 화면을 닫지 않은 판이 있으면 닫는다 */
export const trekStart = () => call<TrekAnswer>('trek_start');
export const trekTake = (run: string, step: number, pick: string) => call<TrekAnswer>('trek_take', { run, step, pick });
export const trekReroll = (run: string, step: number) => call<TrekAnswer>('trek_reroll', { run, step });
export const trekGo = (run: string, step: number, node: number, front: readonly string[]) => call<TrekAnswer>('trek_go', { run, step, node, front });
export const trekMoves = (fight: string, after: number, picks: readonly string[]) => call<TrekMoved>('trek_moves', { fight, after, picks });
export const trekOdd = (run: string, step: number, pick: 'a' | 'b') => call<TrekAnswer>('trek_odd', { run, step, pick });
export const trekLord = (run: string, step: number, pick: 'home' | 'on') => call<TrekAnswer>('trek_lord', { run, step, pick });
/** 떠나기 전이면 null */
export const trekQuit = (run: string) => call<TrekAnswer | null>('trek_quit', { run });
export const trekDone = (run: string) => call<null>('trek_done', { run });

let on: Promise<boolean> | null = null;
/** 문을 보일지(설정 trek.on). 접속하고 한 번만 묻는다 */
export function trekOn(): Promise<boolean> {
  on ??= (async () => {
    const { data, error } = await supabase.from('content_settings').select('value, enabled').eq('key', 'trek.on').maybeSingle();
    if (error) {
      on = null;
      return false;
    }
    return data?.enabled === true && Number(data.value) >= 1;
  })();
  return on;
}
