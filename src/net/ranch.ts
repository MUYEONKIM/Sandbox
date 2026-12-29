import type { RanchColor, RanchSpecies } from '../art/ranchAnimals';
import type { Economy } from '../game/economy';
import { parseGold } from '../game/gold';
import { rememberGoods, type GoodsState } from './goods';
import { supabase } from './supabase';

export interface Animal {
  id: number;
  species: RanchSpecies;
  color: RanchColor;
  name: string;
  mine: boolean;
  young: boolean;
  grownAt: string;
  bonus: number;
  price: number;
  feedAt: string;
  waterAt: string;
  petAt: string;
  readyAt: string | null;
  fresh?: boolean;
}

export type RanchVerb = 'choose' | 'water' | 'feed' | 'part' | 'sell' | 'adopt' | 'rename' | 'expand' | 'buy' | 'pet' | 'gather';
export type RanchArgs = Record<string, number | string>;

export const ranchGood = (id: string) => import.meta.env.BASE_URL + 'sprites/ranch/goods/' + id + '.webp';
const errors: Record<string, string> = {
  'bad name': '이름을 한 글자에서 여덟 글자로 지어 주세요.',
  'first hen': '보리가 기다리고 있어요.',
  taken: '이미 주인이 있어요.', duplicate: '이미 붙여 준 이름이에요.', moved: '자리가 바뀌었어요.',
  full: '빈자리가 없어요.', 'not enough': '가진 것이 모자라요.', done: '이미 돌봤어요.',
  'not ready': '아직 없어요.', off: '지금은 목장이 닫혀 있어요.',
};

// 응답이 끊긴 요청은 같은 번호로 재시도한다. 서버가 실제로 거절했을 때만 번호를 버린다.
const pending = new Map<string, string>();

export interface Hall {
  now: string;
  gold: string;
  me: { sector: number; owned: boolean; level: 1 | 2 | 3; feed: number; taught: boolean };
  sectors: { no: number; mine: boolean; name: string; level: 1 | 2 | 3; animals: Animal[] }[];
  shop: {
    feed: number;
    upgrade: number | null;
    species: {
      id: RanchSpecies; label: string; price: number; baby: number; adult: number; days: number;
      good: string; hours: number; amount: number; birthDays: number | null; ration: number;
    }[];
  };
  stock: GoodsState;
  result?: {
    item?: string; count?: number; done?: number; earned?: number; born?: number;
    drops?: { animal: number; item: string; count: number }[];
  };
}

export async function ranchHall(): Promise<Hall | null> {
  const { data } = await supabase.rpc('ranch_hall');
  if (!data) return null;
  rememberGoods(data.stock);
  return data;
}


export async function ranchDo(economy: Economy, verb: RanchVerb, args: RanchArgs = {}): Promise<Hall | string> {
  const key = JSON.stringify([verb, args]);
  const request = pending.get(key) ?? crypto.randomUUID();
  pending.set(key, request);
  const { data, error, status } = await supabase.rpc('ranch_do', { request_id: request, verb, args });
  if (status > 0 && status < 500 && pending.get(key) === request) pending.delete(key);
  if (error || !data) return errors[error?.message ?? ''] ?? '잠시 뒤에 다시 해 주세요.';
  const state: Hall = data;
  rememberGoods(state.stock);
  const gold = parseGold(state.gold);
  if (gold !== null) economy.setGold(gold);
  return state;
}
