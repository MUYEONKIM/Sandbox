import { kstDay } from './npcAffinity';
import { supabase } from './supabase';

/** 축사의 문틈(2026-12-30). 규칙은 서버가 모두 정한다(barn_today, barn_listen, barn_book). 말은 완성된 글이라 그대로 보인다 */
export type BarnAnimal = 'hen' | 'duck' | 'pig' | 'sheep' | 'goat' | 'cow';
export interface BarnActor {
  kind: BarnAnimal | 'guest' | 'sparrow1' | 'sparrow2';
  /** 목장 동물의 번호, 손님의 열쇠 */
  id?: string;
  name: string;
  color?: 'a' | 'b' | 'c';
}
export interface BarnTalk {
  id: string;
  day: string;
  title: string;
  cast: BarnActor[];
  /** who는 cast의 자리 */
  lines: { who: number; text: string }[];
}

let on: Promise<boolean> | undefined;
/** 스위치 barn.on. 접속하고 한 번만 읽는다. 받지 못하면 이번 접속에서는 닫힌 채로 둔다 */
export function barnOn(): Promise<boolean> {
  on ??= Promise.resolve(supabase.from('content_settings').select('value, enabled').eq('key', 'barn.on').maybeSingle())
    .then(({ data }) => data?.enabled === true && Number(data.value) === 1, () => false);
  return on;
}

/** 오늘 들을 이야기가 남았는지 */
export async function barnToday(): Promise<boolean> {
  if (!(await barnOn())) return false;
  const { data } = await supabase.rpc('barn_today');
  return data?.available === true;
}

/** 응답이 끊긴 요청은 그날 안에는 같은 번호로 다시 한다 */
let asked: { day: string; req: string } | undefined;
export async function barnListen(): Promise<BarnTalk | null> {
  const day = kstDay(Date.now());
  if (asked?.day !== day) asked = { day, req: crypto.randomUUID() };
  const { data, error, status } = await supabase.rpc('barn_listen', { req: asked.req }).abortSignal(AbortSignal.timeout(12000));
  if (status > 0 && status < 500) asked = undefined;
  if (error || !data) return null;
  barnBook.add(data);
  return data;
}

/** 도감의 들은 이야기. 받아 둔 것만 다시 읽는다 */
class BarnBook {
  items: BarnTalk[] = [];
  more = false;
  private page = -1;
  private loading = false;
  private readonly listeners = new Set<() => void>();

  onChange(run: () => void) {
    this.listeners.add(run);
  }

  private tell() {
    for (const run of this.listeners) run();
  }

  /** 방금 들은 것을 맨 앞에 */
  add(talk: BarnTalk) {
    if (this.page < 0 || this.items.some((t) => t.day === talk.day)) return;
    this.items = [talk, ...this.items];
    this.tell();
  }

  /** 처음 열 때는 첫 쪽, 그다음부터는 부를 때마다 한 쪽씩 */
  async load(next = false) {
    if (this.loading || (this.page >= 0 && !(next && this.more)) || !(await barnOn())) return;
    this.loading = true;
    const page = this.page + 1;
    const { data } = await supabase.rpc('barn_book', { page });
    this.loading = false;
    if (!data) return;
    this.page = page;
    this.more = data.more;
    const known = new Set(this.items.map((t) => t.day));
    this.items = [...this.items, ...(data.items as BarnTalk[]).filter((t) => !known.has(t.day))];
    this.tell();
  }
}
export const barnBook = new BarnBook();
