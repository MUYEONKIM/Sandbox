import { supabase } from './supabase';
import type { JourneyStep } from './guestJourney';

/** 랜드마크의 손님. at은 그 사람이 서는(또는 비치는) 자리의 사건 번호다. */
export type Point = [number, number];
export interface Hand {
  do: 'pull' | 'rub' | 'order' | 'turn' | 'place' | 'hold' | 'pour' | 'page' | 'device';
  spot: string;
  button: string;
  /** 화면 위에 보이는 할 일 한 줄. 없으면 button */
  how?: string;
  art?: string;
  at?: Point[];
  text?: string[];
  journey?: boolean;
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
  view?: { scene: keyof typeof import('../view3d/scenes').scenes; lines: string[]; journey?: boolean };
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

export type SignKind = 'beam' | 'bell' | 'window' | 'ghost' | 'spring' | 'breath' | 'v07' | 'v08' | 'v09' | 'v10' | 'v11' | 'v12' | 'v13';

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
  /** 이름이나 갈래, 글, 도감 이름, 장치의 할 일 한 줄 */
  events: [string, string, (string | null)?, string?][];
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

/** 하던 이야기의 줄. 퀘스트 목록에서 누르면 'aim'(detail은 그 줄)을 알리고 GameScene이 그 자리로 걸어간다 */
export const guestTasks = Object.assign(new EventTarget(), {
  lines: [] as string[],
  journeys: [] as JourneyStep[],
  /** 그 랜드마크 안에 있는 동안: 위쪽 한 줄과 같은 말로 보일 이야기 줄 */
  now: undefined as { line: string; text: string } | undefined,
  tell(now: { line: string; text: string } | undefined) {
    guestTasks.now = now;
    guestTasks.dispatchEvent(new Event('change'));
  },
  /** 막 끝낸 줄은 서버의 새 목록을 기다리지 않고 지운다. 끝난 일이 잠깐 다시 나오지 않게 */
  drop(line?: string) {
    if (!line || !guestTasks.lines.includes(line)) return;
    guestTasks.lines = guestTasks.lines.filter(each => each !== line);
    guestTasks.journeys = guestTasks.journeys.filter(step => step.line !== line);
    guestTasks.dispatchEvent(new Event('change'));
  },
  aim(line: string) {
    guestTasks.dispatchEvent(new CustomEvent('aim', { detail: line }));
  },
});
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
  guestTasks.journeys = data.filter(item => typeof item !== 'string');
  guestTasks.lines = data.map(item => typeof item === 'string' ? item : item.line);
  guestTasks.dispatchEvent(new Event('change'));
}
