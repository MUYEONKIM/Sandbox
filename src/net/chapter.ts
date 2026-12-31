import { supabase } from './supabase';
import { TripError, type TripRunRow, type TripWords } from './trip';
import type { HeroGrade, RunGear } from './run';
import type { HeartScene } from './heartScene';
import { botNext, botTurn } from '../game/tripBot';
import { tripPlay, type TripGift, type TripRules, type TripState } from '../game/tripRules';

/**
 * 챕터 원정의 서버 쪽(SQL 20270409100000_chapters.sql). 레벨, 능력치, 별, 조각, 열린 곳은 서버가 셈하고 화면은 받은 것을 보여 주기만 한다.
 * 전투의 셈은 동료 원정과 같은 game/tripRules.ts다. 'me'는 늘 팀의 첫째이고 늘 싸운다.
 */
export type ChapterStage = 'fight' | 'break' | 'again' | 'end';
export type ChapterStatus = 'on' | 'won' | 'lost' | 'quit';
/** 보통, 강적(다섯째), 군주(열째) */
export type EpisodeKind = 'fight' | 'elite' | 'boss';
/** 이김, 아무도 쓰러지지 않음, 정한 차례 안 */
export type Stars = [boolean, boolean, boolean];

export interface ChapterStats {
  atk: number;
  def: number;
  hp: number;
}
export interface ChapterLevel {
  level: number;
  /** 이 레벨에서 모은 경험치와 다음 레벨까지 드는 것. 상한이면 xp는 0 */
  xp: number;
  need: number;
  /** 등급, 장비, 하트(나는 마을의 힘도)까지 든 값. hp는 전투의 최대 체력과 같다 */
  stats: ChapterStats;
}
export interface ChapterHero extends ChapterLevel {
  id: string;
  name: string;
  /** 싸움이 기술의 바탕 값에 곱하는 두 백분율(공격 쪽, 체력 쪽). 장비의 효과는 들지 않는다 */
  mul: { atk: number; hp: number };
  /** 나에게는 없다 */
  grade: HeroGrade | null;
  /** 지금 오를 수 있는 가장 높은 레벨 */
  cap: number;
  /** 등급이 하나 오르면 어디까지. 나와 가장 높은 등급은 null */
  up: { grade: HeroGrade; cap: number } | null;
  /** 다음 레벨의 능력치. 가장 높은 레벨이면 null. 상한이어도 온다 */
  next: ChapterStats | null;
  /** 가진 조각과 다음 등급에 드는 조각 */
  shards: number;
  cost: number;
  hearts: number;
  /** 오늘 먹은 끼니와 하루의 끼니 */
  meals: number;
  mealMax: number;
  /** 고른 갈래(기술의 번호 → 갈래 id)와 지금 고를 수 있는 수(레벨 10, 20, 30마다 하나) */
  forks: Record<string, string>;
  forkMax: number;
}

export interface ChapterBox {
  /** 10, 20, 30 */
  stars: number;
  /** 별이 모여 열 수 있다, 이미 받았다 */
  ready: boolean;
  got: boolean;
}
export interface Chapter {
  no: number;
  name: string;
  /** 1부 ~ 4부 */
  part: number;
  /** 지역의 id(지도의 그림, 배경) */
  region: string;
  /** 에피소드가 있다. false이면 이름과 '준비하고 있습니다' */
  ready: boolean;
  open: boolean;
  stars: number;
  boxes: ChapterBox[];
  /** 끝내면 합류하는 사람. 이미 있으면 joined */
  mate: { id: string; name: string; joined: boolean } | null;
}
export interface Episode {
  chapter: number;
  no: number;
  title: string;
  /** 두 줄 */
  line: string[];
  kind: EpisodeKind;
  /** 권장 레벨 */
  level: number;
  /** 싸움마다의 적(id) */
  fights: string[][];
  /** 셋째 별의 차례 */
  turns: number;
  /** 배경의 이름(heartScene.ts) */
  bg: string;
  open: boolean;
  stars: Stars;
  /** 이긴 횟수. 1부터 되풀이할 수 있다 */
  wins: number;
  /** 가장 적은 차례. 이긴 적이 없으면 null */
  best: number | null;
  /** 앞과 뒤의 이야기(id). [이야기]에서 다시 볼 때에도 쓴다. 이긴 것만 뒤가 온다 */
  before: string[];
  after: string[];
}
export interface ChapterFood {
  id: string;
  name: string;
  count: number;
  /** 하나의 경험치 */
  xp: number;
}

export interface ChapterMate {
  id: string;
  hp: number;
  max: number;
  poison?: number;
}
export interface ChapterFight {
  run: TripRunRow;
  /** 둘이 싸울 때 비어 있는 자리의 사람(체력 0). 화면에서 숨긴다 */
  absent: string | null;
}
export interface ChapterGain {
  id: string;
  name: string;
  was: ChapterLevel;
  now: ChapterLevel;
  /** 받은 경험치(상한에 닿아 버린 것은 빼고) */
  xp: number;
  /** 상한에 닿아 있다 */
  capped: boolean;
}
export interface ChapterEnd {
  won: boolean;
  /** 이번에 받은 별과 전부터 있던 별. 되풀이는 마지막 판의 것 */
  stars: Stars;
  had: Stars;
  /** 이번 차례와 정한 차례 */
  turns: number;
  limit: number;
  /** 팀의 차례대로(나까지) */
  heroes: ChapterGain[];
  /** 사람마다 전에 가진 조각과 이번에 받은 조각 */
  shards: Record<string, { was: number; got: number }>;
  gear: RunGear[];
  /** 처음 이겨서 받은 요리와 이번에 받은 수. 1-3에만 있고 나머지는 빈 배열 */
  foods: { id: string; name: string; count: number }[];
  /** 새로 열린 것. 없으면 null */
  opened: { episode: { chapter: number; no: number } | null; chapter: number | null };
  /** 이번에 합류한 사람 */
  joined: string[];
  /** 지금 볼 이야기(처음 이겼을 때만) */
  after: string[];
  /** 권장 레벨, 팀의 평균 레벨(내림), 싸운 셋(나 포함) 가운데 레벨이 가장 낮은 사람 */
  level: number;
  mean: number;
  lowest: string;
  /** 강적과 군주에게 졌을 때의 한 줄(질 때마다 번갈아). 그 밖에는 null */
  hint: string | null;
  /** 이긴 판과 해 본 판. 직접 한 판은 1과 1(지면 0과 1) */
  wins: number;
  tried: number;
}
export interface ChapterRun {
  id: string;
  /** 다음 부름에 함께 보낸다 */
  step: number;
  status: ChapterStatus;
  stage: ChapterStage;
  chapter: number;
  no: number;
  title: string;
  kind: EpisodeKind;
  level: number;
  region: string;
  bg: string;
  /** 되풀이의 판 수. 직접 하는 싸움은 0 */
  again: number;
  fights: string[][];
  /** 지금 싸움(0부터). break에서는 다음에 할 싸움 */
  at: number;
  team: ChapterMate[];
  /** 나와 함께 싸우는 하나나 둘 */
  front: string[];
  /** 지금까지의 차례 */
  turns: number;
  limit: number;
  /** 쓰러진 사람이 다음 싸움에 일어나는 체력(백분율) */
  rise: number;
  /** 첫 싸움 앞에 볼 이야기(처음 도전할 때만). 싸움이 시작된 뒤에는 빈다 */
  before: string[];
  fight: ChapterFight | null;
  /** 막 끝난 싸움(break와 end에). 되풀이는 null */
  fought: { first: TripState; moves: string[] } | null;
  /** 서버가 더는 보내지 않는다(되풀이는 바로 end로 온다). 화면이 chapterReplay를 떼면 함께 지운다 */
  firsts?: TripState[][] | null;
  end: ChapterEnd | null;
}
export interface ChapterAnswer {
  run: ChapterRun;
  /** 새로 오면 바꾼다. 앞에 선 사람이 바뀌면 달라진다. 싸우지 않는 되풀이는 null */
  rules: TripRules | null;
}
export interface ChapterMoved {
  /** 되풀이는 null */
  row: TripRunRow | null;
  /** 싸움이 끝났을 때만 */
  run: ChapterRun | null;
}
export interface ChapterBook {
  chapters: Chapter[];
  episodes: Episode[];
  /** 지금 도전할 에피소드(다 끝냈으면 마지막) */
  now: { chapter: number; no: number };
  /** 가진 사람 모두. 나는 'me' */
  heroes: Record<string, ChapterHero>;
  /** 마지막에 간 팀. 처음이면 서버가 고른 다섯 */
  team: string[];
  /** 오늘 되풀이한 수와 하루의 수 */
  again: { n: number; max: number };
  foods: ChapterFood[];
  /** 적의 id → 이름 */
  foes: Record<string, string>;
  /** 아직 닫지 않은 판 */
  run: ChapterRun | null;
  rules: TripRules | null;
  /** 전투의 말과 말투 */
  words: TripWords;
}
export interface ChapterFed {
  hero: ChapterHero;
  gain: ChapterGain;
  food: ChapterFood;
}
export interface ChapterBoxed {
  box: ChapterBox;
  /** 받은 것. 없는 것은 비어 있다 */
  shards: Record<string, { was: number; got: number }>;
  gear: RunGear | null;
  invites: number;
}

const REFUSED = ['not signed in', 'off', 'no profile', 'player is down', 'already on', 'no run', 'run over', 'out of step', 'not now',
  'bad episode', 'locked', 'not won', 'no more today', 'bad times', 'bad party', 'bad move', 'too long',
  'bad hero', 'bad food', 'not enough', 'full today', 'at the cap', 'bad box', 'not enough stars', 'bad fork', 'no story'];

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new TripError(REFUSED.find((text) => error.message === text) ?? 'failed');
  return data as T;
}

/** 돌문을 열 때 한 번. 꺼져 있으면 null */
export const chapterOpen = () => call<ChapterBook | null>('chapter_open');
/** 떠난다. team은 'me'가 첫째인 둘에서 다섯이고 앞의 셋이 싸운다. 끝 화면을 닫지 않은 판이 있으면 닫는다 */
export const chapterStart = (chapter: number, no: number, team: readonly string[]) =>
  call<ChapterAnswer>('chapter_start', { chapter, no, team, again: false, times: 1 });
/** 되풀이. 싸우지 않고 그 수만큼 이긴 결과가 바로 온다(stage는 end). 오늘 남은 수보다 많으면 남은 만큼 한다 */
export const chapterAgain = (chapter: number, no: number, team: readonly string[], times: 1 | 5) =>
  call<ChapterAnswer>('chapter_start', { chapter, no, team, again: true, times });
/** fight는 run.fight.run.id. trekMoves와 같다 */
export const chapterMoves = (fight: string, after: number, picks: readonly string[]) => call<ChapterMoved>('chapter_moves', { fight, after, picks });
/** 다음 싸움. front는 나를 뺀 하나나 둘(팀에 둘 넘게 있으면 둘) */
export const chapterNext = (run: string, step: number, front: readonly string[]) => call<ChapterAnswer>('chapter_next', { run, step, front });
export const chapterQuit = (run: string) => call<ChapterAnswer>('chapter_quit', { run });
export const chapterDone = (run: string) => call<null>('chapter_done', { run });
export const chapterFeed = (hero: string, food: string, count: number) => call<ChapterFed>('chapter_feed', { hero, food, count });
export const chapterBox = (chapter: number, stars: number) => call<ChapterBoxed>('chapter_box', { chapter, stars });
export interface ChapterForks {
  hero: string;
  /** 지금 고를 수 있는 자리의 수(레벨 10, 20, 30마다 하나). 0이면 아직 없다 */
  max: number;
  /** 고른 것: 기술의 번호 → 갈래의 id(forks[].fork) */
  picked: Record<string, string>;
  /** 배운 기술 가운데 갈래가 있는 것(끼지 않은 것도) */
  skills: {
    pos: number;
    /** 기술의 id(HeroBook.moves의 id) */
    id: string;
    name: string;
    act: 'attack' | 'skill' | 'guard';
    forks: ChapterFork[];
  }[];
}
export interface ChapterFork {
  /** chapterFork에 보내는 것 */
  id: string;
  name: string;
  /** 하는 일 한 줄 */
  text: string;
  sign: NonNullable<TripGift['sign']>;
  /** 기술의 바탕 값에 덮어쓰는 바탕 값. 화면에 적을 때 그 사람의 mul로 셈한다 */
  patch: TripGift['patch'];
}
/** 한 사람의 갈래 화면을 열 때 */
export const chapterForks = (hero: string) => call<ChapterForks>('chapter_forks', { hero });
/** pos는 기술의 번호(HeroBook.moves의 pos), fork는 갈래의 id. null이면 비운다 */
export const chapterFork = (hero: string, pos: number, fork: string | null) => call<ChapterHero>('chapter_fork', { hero, pos, fork });
/** 이야기 한 편. 나온 것과 이긴 것만 */
export const chapterStory = (scene: string) => call<HeartScene>('chapter_story', { scene });
/** 끝까지 봤다. 두 번 불러도 같다 */
export const chapterTold = (scene: string, picks: Record<string, string>) => call<null>('chapter_told', { scene, picks });

/** 앞 싸움에서 이긴 뒤의 체력과 독을 다음 싸움의 첫 모습에 잇는다. 쓰러진 사람은 일어난다(서버와 같은 셈) */
export function chapterCarry(first: TripState, was: TripState, revive: number): TripState {
  const s = structuredClone(first);
  for (const p of s.party) {
    const q = was.party.find((x) => x.id === p.id);
    if (!q || !q.max || p.hp <= 0) continue;
    p.hp = q.hp > 0 ? q.hp : Math.floor((q.max * revive + 50) / 100);
    if (q.poison && q.hp > 0) p.poison = q.poison;
  }
  return s;
}

/** (이제 쓰지 않는다. 화면이 떼면 지운다) 되풀이의 판을 봇이 모두 싸우고, 고른 것을 한 줄로 만든다('/'가 싸움의 끝). 지면 거기서 멈춘다. 판 하나마다 쉬어 화면이 멈추지 않는다 */
export async function chapterReplay(r: TripRules, run: ChapterRun, tries = 12): Promise<string[]> {
  const out: string[] = [];
  for (const fights of run.firsts ?? []) {
    let was: TripState | null = null;
    for (const first of fights) {
      const s: TripState = was ? chapterCarry(first, was, run.rise) : structuredClone(first);
      while (s.phase === 'fight') {
        const plan = botTurn(r, s, tries);
        for (let m = ''; s.phase === 'fight' && m !== 't'; ) {
          m = botNext(r, s, plan);
          out.push(m);
          tripPlay(r, s, m);
        }
      }
      out.push('/');
      if (!s.won) return out;
      was = s;
    }
    await new Promise<void>((done) => setTimeout(done));
  }
  return out;
}

let on: Promise<boolean> | null = null;
/** 문을 챕터로 열지(설정 chapter.on). 접속하고 한 번만 묻는다 */
export function chapterOn(): Promise<boolean> {
  on ??= (async () => {
    const { data, error } = await supabase.from('content_settings').select('value, enabled').eq('key', 'chapter.on').maybeSingle();
    if (error) {
      on = null;
      return false;
    }
    return data?.enabled === true && Number(data.value) >= 1;
  })();
  return on;
}
