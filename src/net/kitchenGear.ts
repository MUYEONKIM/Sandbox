import { cookBook } from './cooking';
import { supabase } from './supabase';

/**
 * 주방 설비 사기(2026-12-26, SQL 20270105100000_cook_gear.sql). 이름과 값은 서버 표 content_kitchen_gear에서 온다.
 * 사면 계정에 남고, 서버가 요리 상태까지 함께 돌려주어 요리책도 바로 맞는다.
 */
export interface GearItem {
  gear: string;
  name: string;
  price: number;
  have: boolean;
}

export interface GearView {
  /** 내 골드(글자) */
  gold: string;
  items: GearItem[];
}

export type GearError = 'gold' | 'here' | 'own' | 'closed' | 'failed';

const ERRORS: Record<string, GearError> = { 'not enough gold': 'gold', 'not here': 'here', 'already have': 'own', 'unknown gear': 'closed' };
const toError = (message: string): GearError => ERRORS[message] ?? 'failed';

function parse(data: unknown): GearView | 'failed' {
  if (!data || typeof data !== 'object') return 'failed';
  const d = data as Record<string, unknown>;
  if (typeof d.gold !== 'string' || !Array.isArray(d.items)) return 'failed';
  const items = (d.items as Record<string, unknown>[]).flatMap((g) => {
    const price = Number(g.price);
    return typeof g.gear === 'string' && typeof g.name === 'string' && price > 0 ? [{ gear: g.gear, name: g.name, price, have: g.have === true }] : [];
  });
  return { gold: d.gold, items };
}

export async function gearState(): Promise<GearView | GearError> {
  const { data, error } = await supabase.rpc('kitchen_gear_state');
  return error ? toError(error.message) : parse(data);
}

export async function gearBuy(gear: string): Promise<GearView | GearError> {
  const { data, error } = await supabase.rpc('kitchen_gear_buy', { gear });
  if (error) return toError(error.message);
  cookBook.sync((data as Record<string, unknown> | null)?.cook);
  return parse(data);
}
