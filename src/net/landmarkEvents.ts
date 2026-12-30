import { supabase } from './supabase';

/** 랜드마크의 손님. at은 그 사람이 서는(또는 비치는) 자리의 사건 번호다. */
export type Point = [number, number];
export interface Hand {
  do: 'pull' | 'rub' | 'order' | 'turn' | 'place' | 'hold' | 'pour' | 'page' | 'device';
  spot: string;
  button: string;
  art?: string;
  at?: Point[];
  text?: string[];
}

export interface Act {
  id: string;
  state: 'act';
  seq: number;
  stand: string;
  clear: number;
  hand: Hand;
  hint: string;
  before: import('./heartScene').HeartLine[];
  after: import('./heartScene').HeartLine[];
  view?: { scene: keyof typeof import('../view3d/scenes').scenes; lines: string[] };
  join?: import('./heartScene').HeartScene['join'];
}

export type Guest =
  | Act
  /** 아직 못 만났고 지금 나타난다. 말을 걸면 heartSceneReady(id) */
  | { id: string; state: 'here'; at: number }
  /** 이미 만나서 늘 있다 */
  | { id: string; state: 'home'; at: number; name: string }
  /** 하루에 한 걸음씩 가까워진다. today면 오늘 몫은 끝났다 */
  | { id: string; state: 'step'; at: number; step: number; of: number; today: boolean };

export type SignKind = 'beam' | 'bell' | 'window' | 'ghost' | 'spring' | 'breath';

export interface Signs {
  signs: { x: number; y: number; kind: SignKind }[];
  /** 건물 앞에서 살펴보면 나오는 귀띔. 신호가 없는 때에도 있다 */
  looks?: { x: number; y: number; text: string }[];
  rumor?: { who: string; name: string; text: string; day: string };
}

export interface Visit {
  /** 지금 이 계정에게 보일 때만 있다 */
  guest?: Guest;
  door?: { room: string };
  /** 이 방에서 살펴볼 자리(사건 번호)와 귀띔 */
  look?: { at: number; text: string };
  seen: number[];
  allowed: number[];
  events: [string, string, string?][];
  day: string;
  visitor: string;
  name: string;
  lines: string[];
}

interface Page {
  id: string;
  title: string;
  seen: number[];
  names: string[];
}

export const landmarkBook = {
  pages: [] as Page[],
  loaded: false,
  changed: new Set<() => void>(),
  async load() {
    const { data, error } = await supabase.rpc('landmark_book');
    if (error || !Array.isArray(data)) return;
    this.pages = data;
    this.loaded = true;
    for (const paint of this.changed) paint();
  },
  owns(id: string) {
    return this.pages.some(page => 'he_lm_' + page.id === id && page.seen.length === 15);
  },
};

export async function landmarkVisit(site: string, mark?: number): Promise<Visit | null> {
  const { data, error } = await supabase.rpc('landmark_visit', { site, mark: mark ?? null });
  return error ? null : data;
}

/** 맵에 들어올 때 한 번: 이 맵의 신호와(시작마을이면) 오늘의 소문. 없으면 null */
export async function landmarkSigns(): Promise<Signs | null> {
  const { data, error } = await supabase.rpc('landmark_signs');
  return error ? null : data;
}

export const guestTasks = Object.assign(new EventTarget(), { lines: [] as string[] });
let revision = 0;

export async function guestAct(act: Act, finish: boolean, choices: Record<string, string>) {
  const { data } = await supabase.rpc('guest_act', { person: act.id, part: act.seq, finish, choices });
  if (data === true) void guestTodos();
  return data === true;
}

export async function guestTodos() {
  const token = ++revision;
  const { data } = await supabase.rpc('guest_todos');
  if (token !== revision || !Array.isArray(data)) return;
  guestTasks.lines = data;
  guestTasks.dispatchEvent(new Event('change'));
}
