import type { OrchardFruit, OrchardStage } from '../art/orchardTrees';
import type { Economy } from '../game/economy';
import type { CropId, Grade } from '../game/farm';
import { parseGold } from '../game/gold';
import { rememberGoods, type GoodsState } from './goods';
import { supabase } from './supabase';

export interface Fruit {
  id: OrchardFruit;
  special: OrchardFruit;
  price: number;
  material: CropId | 'honey';
  materialName: string;
  count: number;
  rows: { kind: Grade; count: number; stack: number }[] | null;
}
export interface Tree {
  slot: number;
  kind: OrchardFruit;
  picked: number;
  bonus: number;
  waterAt: string;
  soilAt: string;
  fruit: OrchardFruit;
  planted: string;
  grown: string;
  harvested: string | null;
  ripe: string;
  joined: string | null;
  care: number;
}
export interface Plot {
  plot: number;
  owner: string | null;
  name: string | null;
  level: number;
  watered: string | null;
  hives: string[];
  trees: Tree[];
}
export interface OrchardState {
  now: string;
  day: string;
  plot: number;
  assigned?: boolean;
  wakeMs?: number | null;
  level: number;
  starter: 'new' | 'given' | 'planted';
  picked: OrchardFruit[];
  helped: string | null;
  upgrade: number | null;
  graftCount: number;
  gold: string;
  stash: Record<string, number>;
  stock: GoodsState;
  fruits: Fruit[];
  plots: Plot[];
  result?: {
    fruit?: OrchardFruit;
    graft?: OrchardFruit;
    honey?: number;
    drops?: { slot: number; item: OrchardFruit; count: number }[];
  };
}
export type Verb = 'start' | 'buy' | 'resell' | 'shop' | 'soil' | 'pick' | 'sell' | 'starter' | 'plant' | 'shake' | 'all' | 'water' | 'honey' | 'cut' | 'graft' | 'expand';
export type Args = Record<string, number | string>;
export type Act = (verb: Verb, args: Args) => Promise<string | undefined>;

export function stage(t: Tree, now: number): OrchardStage {
  const grown = Date.parse(t.grown);
  if (now < grown) return now < (Date.parse(t.planted) + grown) / 2 ? 'sapling' : 'young';
  const ripe = Date.parse(t.ripe);
  if (now >= ripe) return 'ripe';
  const start = t.harvested ? Date.parse(t.harvested) : grown;
  const fraction = (now - start) / (ripe - start);
  return fraction < .3 ? 'leaf' : fraction < .6 ? 'bloom' : 'small';
}

export async function orchardState(ids?: ReadonlySet<string>): Promise<OrchardState | null> {
  const { data } = await supabase.rpc('orchard_state', { online_ids: ids ? [...ids] : null });
  return data?.on ? data : null;
}

const errors: Record<string, string> = {
  'not ready': '아직 때가 아니에요.', 'not enough': '가진 것이 모자라요.',
  'not enough goods': '가진 것이 모자라요.', full: '빈자리가 없어요.',
  moved: '자리가 바뀌었어요.', story: '다래가 기다리고 있어요.', done: '이미 돌봤어요.',
  taken: '이미 주인이 있어요.', occupied: '나무가 남아 있어요.',
  empty: '빈 밭이에요.', off: '지금은 과수원이 닫혀 있어요.',
};

const pending = new Map<string, string>();
export async function orchardAction(economy: Economy, verb: Verb, args: Args): Promise<OrchardState | string> {
  const key = JSON.stringify([verb, args]);
  const request = pending.get(key) ?? crypto.randomUUID();
  pending.set(key, request);
  const { data, error, status } = await supabase.rpc('orchard_action', { request_id: request, verb, args });
  if (status > 0 && status < 500) pending.delete(key);
  if (error || !data) return errors[error?.message ?? ''] ?? '잠시 뒤에 다시 해 주세요.';
  const state: OrchardState = data;
  rememberGoods(state.stock);
  const gold = parseGold(state.gold);
  if (gold !== null) economy.setGold(gold);
  if (verb === 'expand') {
    for (const id of ['wet_firewood', 'plain_rock']) economy.setStashCount(id, state.stash[id] ?? 0);
  }
  if (verb === 'graft') {
    for (const f of state.fruits) {
      if (f.material === 'honey') continue;
      for (const row of f.rows ?? []) economy.setCropCount(f.material, row.kind, row.count, row.stack);
    }
  }
  return state;
}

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
