import { supabase } from './supabase';
import type { TripRules, TripState } from '../game/tripRules';

/**
 * 동료 원정의 서버 쪽(2026-12-26, SQL 20270109100000_trip.sql). 시작값과 결과, 기록은 서버가 정하고 화면은 고른 순서만 보낸다.
 * 이름, 값, 글도 모두 서버의 표에서 온다(rules, words).
 */
export interface TripWords {
  /** 사람마다 말투(낯선 곳의 말을 고름) */
  tones: Record<string, 'yo' | 'sida'>;
  events: Record<string, { yo: string; sida: string; a: string; b: string; got: string; passed: string }>;
  tales: Record<string, { say: string; replies: { t: string; mood: 'smile' | 'fond'; a: string }[] }[]>;
  /** 첫 지역 밖의 군주 앞 한마디는 'boss_<지역>' */
  lines: Record<string, Partial<Record<'cry' | 'boss' | 'won' | 'lost' | 'again' | `boss_${string}` | `pair_${string}`, string[]>>>;
}

export interface TripRunRow {
  id: string;
  /** 서버가 받아 둔 고른 것의 수 */
  count: number;
  status: 'on' | 'won' | 'lost' | 'quit';
  state: TripState;
  /** 끝까지 갔을 때 사람마다 실제로 오른 친밀도 */
  gains: Record<string, number>;
}

export interface TripTeam {
  a: string;
  b: string;
  clears: number;
  best: number;
}

export interface TripBook {
  rules: TripRules;
  words: TripWords;
  run: TripRunRow | null;
  teams: TripTeam[];
}

/** 서버가 거절한 까닭(오류 글). 끊김처럼 다시 보내도 되는 것은 'failed' */
export class TripError extends Error {}

const REFUSED = ['bad move', 'out of step', 'run over', 'no run', 'too long', 'already on', 'limit', 'off', 'bad party', 'not signed in'];

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new TripError(REFUSED.find((text) => error.message === text) ?? 'failed');
  return data as T;
}

/** 내용과 이어 할 판을 받는다. 꺼져 있으면 null */
export async function openTrip(): Promise<TripBook | null> {
  const book = await call<({ on: true } & TripBook) | { on: false }>('trip_open');
  return book.on ? book : null;
}
export const startTrip = (companions: readonly string[]) => call<TripRunRow>('trip_start', { companions });
export const sendTrip = (run: string, after: number, picks: readonly string[]) => call<TripRunRow>('trip_moves', { run, after, picks });
export const quitTrip = (run: string) => call<null>('trip_quit', { run });

let on: Promise<boolean> | null = null;
/** 입구를 세울지(설정 trip.on). 접속하고 한 번만 묻는다. 서버에 줄이 없거나 받지 못하면 세우지 않는다 */
export function tripOn(): Promise<boolean> {
  on ??= (async () => {
    const { data, error } = await supabase.from('content_settings').select('value, enabled').eq('key', 'trip.on').maybeSingle();
    if (error) {
      on = null;
      return false;
    }
    return data?.enabled === true && Number(data.value) >= 1;
  })().catch(() => {
    on = null;
    return false;
  });
  return on;
}
