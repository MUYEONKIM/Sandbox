import type { OrchardFruit } from '../art/orchardTrees';
import type { Economy } from '../game/economy';
import { parseGold } from '../game/gold';
import { rememberGoods, type GoodsState } from './goods';
import { supabase } from './supabase';

export interface Tree {
  slot: number;
  kind: OrchardFruit;
  picked: number;
  bonus: number;
  waterAt: string;
  soilAt: string;
  planted: string;
  grown: string;
  ripe: string;
}

export type Verb = 'start' | 'buy' | 'resell' | 'shop' | 'plant' | 'water' | 'soil' | 'pick' | 'cut' | 'sell';
export type Args = Record<string, number | string>;

const errors: Record<string, string> = {
  'not ready': '아직 때가 아니에요.', 'not enough': '가진 것이 모자라요.',
  'not enough goods': '가진 것이 모자라요.', full: '빈자리가 없어요.',
  moved: '자리가 바뀌었어요.', story: '다래가 기다리고 있어요.', done: '이미 돌봤어요.',
  taken: '이미 주인이 있어요.', occupied: '나무가 남아 있어요.',
  empty: '빈 밭이에요.', off: '지금은 과수원이 닫혀 있어요.',
};

const pending = new Map<string, string>();

export interface Grove {
  now: string;
  gold: string;
  me: { lots: number[]; nextPrice: number | null; taught: boolean; started: boolean; soil: number };
  lots: { no: number; mine: boolean; name: string; nth: number; refund?: number; trees: Tree[] }[];
  bag: Record<string, number>;
  shop: {
    kinds: {
      id: OrchardFruit; label: string; price: number; days: number; hours: number;
      amount: number; worth: number; special: boolean;
    }[];
    soil: number;
    honey: number;
  };
  stock: GoodsState;
  result?: {
    item?: string; count?: number; done?: number; earned?: number; withered?: number[];
    /** 심거나 벤 자리들 */
    slots?: number[];
    drops?: { slot: number; item: OrchardFruit; count: number }[];
  };
}

export async function orchardGrove(): Promise<Grove | null> {
  const { data } = await supabase.rpc('orchard_grove');
  if (!data) return null;
  rememberGoods(data.stock);
  return data;
}


export async function orchardDo(economy: Economy, verb: Verb, args: Args = {}): Promise<Grove | string> {
  const key = JSON.stringify([verb, args]);
  const request = pending.get(key) ?? crypto.randomUUID();
  pending.set(key, request);
  const { data, error, status } = await supabase.rpc('orchard_do', { request_id: request, verb, args });
  if (status > 0 && status < 500 && pending.get(key) === request) pending.delete(key);
  if (error || !data) return errors[error?.message ?? ''] ?? '잠시 뒤에 다시 해 주세요.';
  const state: Grove = data;
  rememberGoods(state.stock);
  const gold = parseGold(state.gold);
  if (gold !== null) economy.setGold(gold);
  return state;
}
