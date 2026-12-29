import type { RanchColor, RanchSpecies } from '../art/ranchAnimals';
import type { Economy } from '../game/economy';
import type { CropId } from '../game/farm';
import { parseGold } from '../game/gold';
import { rememberGoods, type GoodsState } from './goods';
import { supabase } from './supabase';

export interface Animal {
  id: number;
  species: RanchSpecies;
  color: RanchColor;
  barn: number;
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
  hearts?: number;
  petted?: boolean;
  fed?: boolean;
  collected?: boolean;
  ready?: boolean;
}

export interface Barn {
  barn: number;
  level: number;
  day: string;
  snow: boolean;
  animals: Animal[];
}

export interface RanchState extends Barn {
  gold: string;
  fodder: number;
  feed: number;
  feedPrice: number;
  upgrade: number;
  species: { id: RanchSpecies; label: string; price: number; good: string; ration: number }[];
  stock: GoodsState;
  stash: Record<string, number>;
  crops: { id: CropId; name: string; count: number; stack: number; units: number }[];
  result?: { item?: string; count?: number; earned?: number };
}

export type RanchVerb = 'choose' | 'water' | 'feed' | 'part' | 'sell' | 'adopt' | 'rename' | 'expand' | 'buy' | 'fill' | 'pet' | 'gather';
export type RanchArgs = Record<string, number | string>;

export const ranchGood = (id: string) => import.meta.env.BASE_URL + 'sprites/ranch/goods/' + id + '.webp';
function rememberRanch(state: RanchState) {
  rememberGoods(state.stock);
  return state;
}

export async function ranchState(): Promise<RanchState | null>;
export async function ranchState(barn: number): Promise<Barn | null>;
export async function ranchState(barn?: number): Promise<Barn | null> {
  const { data } = await supabase.rpc('ranch_state', { barn_no: barn ?? null });
  if (!data?.on) return null;
  return data.stock ? rememberRanch(data) : data;
}

export async function pasture(): Promise<Animal[]> {
  const { data } = await supabase.rpc('ranch_pasture');
  return data ?? [];
}

const errors: Record<string, string> = {
  'bad name': '이름을 한 글자에서 여덟 글자로 지어 주세요.',
  'first hen': '보리가 기다리고 있어요.',
  taken: '이미 주인이 있어요.', duplicate: '이미 붙여 준 이름이에요.', moved: '자리가 바뀌었어요.',
  full: '빈자리가 없어요.', 'not enough': '가진 것이 모자라요.', done: '이미 돌봤어요.',
  'not ready': '아직 없어요.', off: '지금은 목장이 닫혀 있어요.',
};

// 응답이 끊긴 요청은 같은 번호로 재시도한다. 서버가 실제로 거절했을 때만 번호를 버린다.
const pending = new Map<string, string>();
export async function ranchAction(economy: Economy, verb: RanchVerb, args: RanchArgs): Promise<RanchState | string> {
  const key = JSON.stringify([verb, args]);
  const request = pending.get(key) ?? crypto.randomUUID();
  pending.set(key, request);
  const { data, error, status } = await supabase.rpc('ranch_action', { request_id: request, verb, args });
  if (status > 0 && status < 500) pending.delete(key);
  if (error) return error.code === '23505' ? '이미 붙여 준 이름이에요.' : errors[error.message] ?? '잠시 뒤에 다시 해 주세요.';
  const state = rememberRanch(data);
  const gold = parseGold(state.gold);
  if (gold !== null) economy.setGold(gold);
  if (verb === 'expand' || verb === 'fill') {
    for (const item of ['wet_firewood', 'plain_rock', 'roadside_grass']) economy.setStashCount(item, state.stash[item] ?? 0);
    for (const crop of state.crops) economy.setCropCount(crop.id, 'normal', crop.count, crop.stack);
  }
  return state;
}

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
