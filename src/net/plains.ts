import { supabase } from './supabase';
import type { TripRules } from '../game/tripRules';
import { TripError, type TripRunRow, type TripWords } from './trip';

/**
 * 평원 여정의 서버 쪽(2026-12-27, SQL 20270111100000_plain_trip.sql). 걷는 자리는 화면이 정하고, 이겼는지, 다시 나오는 때, 체력, 챙긴 것은 서버가 정한다.
 * 전투의 셈은 원정과 같은 game/tripRules.ts이고, rules에는 내 힘(마을 스텟)이 이미 곱해져 있다. 전투 하나는 TripRun.plain(play/trip/run.ts)으로 연다.
 */
export type PlainMapId = 'duskfield' | 'goldpath' | 'bramble' | 'beasthill' | 'marshgate' | 'isleway' | 'blackpool' | 'wraithfen' | 'rootgate' | 'gladeway' | 'thornway' | 'oldgrove' | 'cragfoot' | 'ledgepath' | 'windgap' | 'cragtop';
/** 걷는 맵이 아직 없는 곳까지. 전투, 쉼터, 낯선 곳의 배경을 고를 때 쓴다 */
export type PlainPlace = PlainMapId | 'prismgate' | 'raypath' | 'halomere' | 'sevenaltar';
/** '<맵>:<종류>:<번호>'. 번호는 HillMap.spots[종류]의 차례(0부터) */
export type SpotKey = `${PlainMapId}:${'field' | 'pass' | 'court' | 'nook'}:${number}`;

/** 여정의 지역(SQL 20270115100000_marsh_trip.sql). 켠 지역이 둘 이상일 때만 온다 */
export interface PlainRegion {
  id: string;
  name: string;
  maps: string[];
  /** 떠나면 서는 맵. 쉰 적이 없으면 지고 나서도 여기서 일어난다 */
  entry: PlainMapId;
  rests: PlainMapId[];
}

export interface PlainMe {
  /** 데리고 간 둘. 비어 있으면 아직 떠나지 않았다 */
  party: string[];
  /** 'me'와 둘 */
  hp: Record<string, { hp: number; max: number; /** 싸움 뒤에도 남은 독. 회복하면 반이 되고 쉬면 없어진다 */ poison?: number }>;
  /** 지금 듣는 물건(rules.gifts의 id) */
  bag: string[];
  /** 마지막에 쉰 쉼터(다른 지역의 것일 수 있다). 없으면 지고 나서 지금 지역의 입구에서 일어난다 */
  rest: PlainMapId | null;
  /** 쉼터에서 고를 물건 셋. 골랐거나 쉼터가 아니면 [] */
  offer: string[];
  /** 오늘 이야기한 사람 */
  talked: string[];
  /** 데리고 간 둘이 다음에 할 이야기: words.tales[사람]의 번호. 오늘 이미 했거나 할 것이 없으면 null */
  tale: Record<string, number | null>;
  /** 지금 지역의 길목을 한 번이라도 이겼는지. 아니면 군주에게 닿아도 서버가 'no pass'로 거절한다 */
  passed: boolean;
  /** 지금 지역의 군주를 이겼는지 */
  opened: boolean;
  /** 지금 지역(마을에서는 마지막에 있던 곳), 갈 수 있는 지역들, 길목과 군주를 이긴 지역들. 켠 지역이 둘 이상일 때만 온다 */
  region?: string;
  open?: string[];
  cleared?: string[];
  beaten?: string[];
  /** 비어 있는 자리와 다시 나오는 때(서버 ms). 낯선 곳은 다음에 쉴 때까지라 아주 먼 때가 온다 */
  gone: Partial<Record<SpotKey, number>>;
  /** 끝나지 않은 전투 */
  fight: { spot: SpotKey; run: TripRunRow } | null;
}
/** 자리마다 서 있는 무리. lead가 맵 위에 보이는 몬스터 */
export interface PlainPack {
  spot: SpotKey;
  lead: string;
  foes: string[];
  power: number;
  weak: boolean;
  /** 내 힘에 견준 세기. 예전 서버는 주지 않는다(calm으로 본다) */
  grade?: 'weak' | 'calm' | 'hard' | 'danger';
}
export interface PlainBook {
  rules: TripRules;
  words: TripWords;
  me: PlainMe;
  packs: PlainPack[];
  /** 낯선 곳마다 어느 이야기인지(words.events의 id). 쓴 곳은 me.gone에 있고 쉬면 없어진다 */
  nooks: Partial<Record<SpotKey, string>>;
  /** 켠 지역이 둘 이상일 때만 온다(차례대로) */
  regions?: PlainRegion[];
  now: number;
}
/** 닿은 결과. rules는 이 전투에 쓰는 값이다(힘은 전투를 시작할 때 정해져 끝날 때까지 바뀌지 않는다) */
export type PlainMet = { won: true; me: PlainMe } | { won: false; run: TripRunRow; rules: TripRules };

const REFUSED = ['bad move', 'out of step', 'run over', 'no run', 'too long', 'off', 'bad party', 'not signed in', 'no profile', 'player is down',
  'not here', 'not out', 'in fight', 'gone', 'no pass', 'no spot', 'no gift', 'bad reply', 'not open'];

/** 거절은 TripError의 message로 온다: not here 그 맵이 아님, not out 떠나지 않음, in fight 하던 전투가 있음, gone 비어 있는 자리, no pass 길목을 지나지 않음, not open 아직 열지 못한 지역 */
async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new TripError(REFUSED.find((text) => error.message === text) ?? 'failed');
  return data as T;
}

/** 내용과 이어 할 여정을 받는다. 꺼져 있으면 null */
export const plainOpen = () => call<PlainBook | null>('plain_open');
/** 떠나기(시작마을이나 들판에서). 동료를 바꿔 다시 부를 수 있다 */
export const plainLeave = (companions: readonly string[]) => call<PlainMe>('plain_leave', { companions });
/** 고른 지역으로 떠나기(me.open 가운데 하나). 입구에 서 있을 때는 그 지역만 된다. 맵을 옮기는 것은 화면이 한다(regions의 entry) */
export const plainSetOut = (companions: readonly string[], region: string) => call<PlainMe>('plain_set_out', { companions, land: region });
/** 자리에 닿음. 훨씬 약한 무리면 바로 이긴다. 그 자리에서 하던 전투가 있으면 그것을 돌려준다 */
export const plainMeet = (spot: SpotKey) => call<PlainMet>('plain_meet', { spot });
/** 전투에서 고른 것들. 끝나면 me가 온다(졌으면 체력이 차 있고, 일어날 곳은 me.rest) */
export const plainMoves = (run: string, after: number, picks: readonly string[]) => call<{ row: TripRunRow; me: PlainMe | null }>('plain_moves', { run, after, picks });
/** 쉬기: 체력을 채우고 bag을 비우고 offer를 준다. 쉬고 나서 아무 일도 없었으면 그대로 돌려준다 */
export const plainRest = (map: string) => call<PlainMe>('plain_rest', { map });
export const plainTake = (gift: string) => call<PlainMe>('plain_take', { gift });
/** 쉰 쉼터에서 이야기를 듣고 대답함(0이나 1). 오늘 이미 이야기한 사람이면 gain 0 */
export const plainTalk = (who: string, reply: number) => call<{ me: PlainMe; gain: number }>('plain_talk', { who, reply });
/** 쉰 쉼터에서만 */
export const plainSwap = (companions: readonly string[]) => call<PlainMe>('plain_swap', { companions });
/** a면 who가 n만큼 다치고(음수) 물건을 얻는다. b면 모두 n만큼 찬다 */
export const plainNook = (spot: SpotKey, pick: 'a' | 'b') => call<{ me: PlainMe; who: string | null; n: number; gift: string | null }>('plain_nook', { spot, pick });
/** 입구로 나감 */
export const plainHome = () => call<PlainMe>('plain_home');
