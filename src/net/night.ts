import type { GuestId } from '../art/nightGuests';
import type { OrchardFruit } from '../art/orchardTrees';
import type { Economy } from '../game/economy';
import { groveCall } from './orchard';
import { supabase } from './supabase';

/** 1 자취, 2 눈빛, 3 돌 앞, 4 곁, 5 따라옴, 6 놀러 옴 */
export type NightStep = 1 | 2 | 3 | 4 | 5 | 6;

export interface Stone {
  lot: number;
  fruit: OrchardFruit;
  last: boolean;
  due: string;
  /** 때가 된 뒤에만 온다 */
  guest: GuestId | null;
  step: NightStep | null;
  seen: string | null;
}

export interface NightYardState {
  stones: Stone[];
  /** 다래의 밤 이야기가 남았는지 */
  tale: boolean;
}

export interface Seen {
  lot: number;
  guest: GuestId;
  step: NightStep;
  fruit: OrchardFruit;
  label?: string;
  lines?: string[];
}

export interface Friend {
  guest: GuestId;
  label: string;
  name: string | null;
  fruit: OrchardFruit;
}

export interface NightHome {
  mine: (Friend & { looks: OrchardFruit[] })[];
  met: { guest: GuestId; step: NightStep; hint: string }[];
  unmet: { hint: string }[];
  others: (Friend & { owner: string })[];
  total: number;
}

export const nightLay = (economy: Economy, lot: number, item: string) => groveCall(economy, 'night_lay', { lot, item });

export const nightSee = (economy: Economy, lot: number) => groveCall(economy, 'night_see', { lot });

/** 축사와 도감이 함께 보는 내 손님들. 스위치가 꺼져 있으면 home이 null이다. */
class NightBook {
  home: NightHome | null = null;
  private readonly listeners = new Set<() => void>();

  onChange(run: () => void) {
    this.listeners.add(run);
    return () => { this.listeners.delete(run); };
  }

  private take(home: NightHome | null) {
    this.home = home;
    for (const run of this.listeners) run();
  }

  async load() {
    const { data, error } = await supabase.rpc('night_home');
    if (!error) this.take(data);
  }

  private feeding?: { key: string; request: string };

  /** 되면 undefined, 안 되면 보일 문구 */
  async feed(guest: GuestId, item: string): Promise<string | undefined> {
    // 응답이 끊긴 요청은 같은 번호로 다시 한다.
    const key = `${guest} ${item}`;
    const request = this.feeding?.key === key ? this.feeding.request : crypto.randomUUID();
    this.feeding = { key, request };
    const { data, error, status } = await supabase.rpc('night_feed', { request_id: request, guest, item });
    if (status > 0 && status < 500) this.feeding = undefined;
    if (error || !data) return error?.message === 'not enough' ? '가진 것이 모자라요.' : '잠시 뒤에 다시 해 주세요.';
    this.take(data);
    return undefined;
  }

  /** 되면 null, 이름을 받지 않았으면 false, 그 밖에는 보일 문구 */
  async rename(guest: GuestId, name: string): Promise<string | false | null> {
    const { data, error } = await supabase.rpc('night_name', { guest, name });
    if (error || !data) return error?.message === 'bad name' ? false : '잠시 뒤에 다시 해 주세요.';
    this.take(data);
    return null;
  }
}

export const nightBook = new NightBook();
