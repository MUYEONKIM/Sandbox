import { NPC_TUNING } from './npcTuning';

/**
 * 다인 대화(2026-12-11 기획 CHATGPT_REPLY_1211_LIVELY.md 2-3·3-3·4-1·4-2, 2.5단계 '북적이는 마을').
 * 장면은 일정(residentSchedule.ts·passers.ts)이 한국 시각 해시로 정해서 모두 같은 대본·같은 시작 시각·같은 턴 차례로 본다.
 * 중간에 화면에 들어온 사람은 지금 턴부터 본다(npcWalker.ts가 턴 시각으로 띄움). 혼잣말과 달리 기기마다 다르지 않다.
 * 턴 말풍선은 글자 수로 2.2~3.4초, 턴 사이 0.3초(sceneTurnMs·sceneGapMs). 같은 무리는 한 번에 한 명만 말한다.
 * 이번 단계에 쓰지 않는 장면: S08(좌석 짝을 정하지 않음), G03(빈 좌석 예약), G12(헤어지는 길 예약). 제가 정한 것.
 */

/** 턴 하나: 말하는 역(장면 안 이름)과 대사 */
type Line = readonly [role: string, text: string];

/**
 * 고정 인물 장면(4-1). 역 이름은 주민 id(resident_NN) 또는 직업 NPC id다.
 * 주민 차례: 01 영수, 03 유나, 05 소연, 06 수빈, 07 지훈, 08 다희, 10 재혁, 12 병철, 13 지우.
 */
export const PERSON_SCENES: Readonly<Record<string, readonly Line[]>> = {
  S01: [['apprentice', '스승님, 오늘은 무얼 연습할까요?'], ['smith', '손잡이부터 봅시다.'], ['apprentice', '네, 알겠습니다.']],
  S02: [['barista', '요즘은 잔치국수가 좋아요.'], ['resident_05', '저도 국수가 먹고 싶네요.'], ['barista', '쫄깃한 면이면 더 좋죠.']],
  S04: [['resident_03', '어떤 꽃을 심을지 고민이에요.'], ['coop', '키우기 편한 것부터 골라 보게.'], ['resident_03', '차근차근 생각해 볼게요.']],
  S09: [['resident_07', '칼마다 손잡이 모양이 다르군요.'], ['apprentice', '저도 그 차이를 배우고 있어요.'], ['resident_07', '흥미롭네요.']],
  S10: [['resident_08', '조금 더 걸으실 건가요?'], ['resident_12', '예, 같은 방향입니다.'], ['resident_08', '그럼 같이 걸어요.']],
  S12: [['resident_10', '광장을 한 바퀴 돌까요?'], ['resident_13', '천천히 걸으면 좋겠어요.'], ['resident_10', '그렇게 하지요.']],
  S15: [['resident_12', '잘 지내십니까?'], ['smith', '그럭저럭 지냅니다.'], ['resident_12', '얼굴 보니 반갑습니다.']],
  S16: [['resident_13', '여기 볕이 좋네요.'], ['resident_01', '잠시 쉬기 좋은 곳이지.'], ['resident_13', '조금 더 있고 싶어요.']],
  S18: [['resident_07', '공구에 관심이 많습니다.'], ['labor', '종류가 제법 많지요.'], ['resident_07', '하나씩 알아보고 싶군요.']],
  S19: [['resident_01', '아침 산책 중인가?'], ['resident_10', '네, 조금 더 걸으려고요.'], ['resident_01', '나도 천천히 걸어야겠군.']],
  // S22 첫 줄 '시작'은 업무 구간 초반(06~07시)에만, 그 밖에는 아래 S22b(4-1 끝 규칙, 06~07시는 제가 정한 것)
  S22: [['dealer-ladder', '오늘도 조용히 시작하는군.'], ['dealer-oddeven', '차분한 것도 나쁘지 않지.'], ['dealer-ladder', '그렇지.']],
  S22b: [['dealer-ladder', '잠시 이야기할 틈이 있군.'], ['dealer-oddeven', '차분한 것도 나쁘지 않지.'], ['dealer-ladder', '그렇지.']],
};

/** 일반형 장면(4-2). 역 A·B는 조건에 맞는 아무 주민·행인·방문자 */
export const GENERAL_SCENES: Readonly<Record<string, readonly Line[]>> = {
  G01: [['A', '같은 방향이네요.'], ['B', '함께 걸어도 좋겠군요.'], ['A', '네, 가요.']],
  G02: [['A', '이곳은 둘러보기 좋네요.'], ['B', '길도 넓어서 좋아요.']],
  G04: [['A', '커피 향이 좋네요.'], ['B', '저도 이 향이 좋아요.']],
  G05: [['A', '물건이 다양하네요.'], ['B', '천천히 둘러보고 싶군요.']],
  G06: [['A', '씨앗 종류가 많군요.'], ['B', '어떤 걸 심을지 고민되겠어요.']],
  G07: [['A', '눈이 내리네요.'], ['B', '길이 하얗게 보이는군요.']],
  G08: [['A', '밤공기가 좋군요.'], ['B', '조금 더 걷고 싶네요.']],
  G09: [['A', '따뜻한 차가 생각나요.'], ['B', '이런 계절에는 좋지요.']],
  G10: [['A', '물가를 보고 있으면 좋네요.'], ['B', '잠시 더 있고 싶어요.']],
  G11: [['A', '여기 분위기가 좋군요.'], ['B', '조금 더 둘러보고 싶네요.']],
};

/** 다른 맵의 일반형 장면(4-2 조건) */
export const ROOM_GENERAL_SCENE: Readonly<Record<string, string>> = { tower1: 'G04', mart: 'G05', farmcoop: 'G06', fishing: 'G10', campfire: 'G11' };

/** 턴 하나(시각은 ms). who는 말하는 사람: 주민·행인 그림의 tag(`res:<id>`, `pas:<줄>`) 또는 직업 NPC `npc:<id>` */
export interface SceneTurn {
  at: number;
  ms: number;
  who: string;
  text: string;
}

/** 일정에 잡힌 장면 하나 */
export interface SceneRun {
  /** 모두 같은 값(장면 id + 시작 시각) */
  key: string;
  turns: readonly SceneTurn[];
  /** 장면이 끝나는 때(마지막 턴 끝) */
  end: number;
}

/** 한 턴 말풍선 길이(ms): 1.2초 + 글자당 0.09초를 2.2~3.4초 안으로(npcBubbleMs와 같은 셈, 범위만 2-3 표) */
export function sceneTurnMs(text: string) {
  const [lo, hi] = NPC_TUNING.sceneTurnMs;
  return Math.max(lo, Math.min(hi, 1200 + 90 * text.length));
}

/** 대본의 전체 길이(ms) */
export function sceneLength(lines: readonly Line[]) {
  return lines.reduce((sum, [, text]) => sum + sceneTurnMs(text), 0) + NPC_TUNING.sceneGapMs * (lines.length - 1);
}

export function sceneLines(id: string): readonly Line[] {
  return PERSON_SCENES[id] ?? GENERAL_SCENES[id];
}

/** 장면 id를 start(ms)에 시작한다. cast는 역 이름 → who */
export function sceneRun(id: string, start: number, cast: Readonly<Record<string, string>>): SceneRun {
  const turns: SceneTurn[] = [];
  let at = start;
  for (const [role, text] of sceneLines(id)) {
    const ms = sceneTurnMs(text);
    turns.push({ at, ms, who: cast[role], text });
    at += ms + NPC_TUNING.sceneGapMs;
  }
  return { key: `${id}@${start}`, turns, end: at - NPC_TUNING.sceneGapMs };
}

/** 고정 인물 장면의 역 → who(주민은 `res:`, 직업 NPC는 `npc:`) */
export function personCast(id: string): Record<string, string> {
  const cast: Record<string, string> = {};
  for (const [role] of sceneLines(id)) cast[role] = role.startsWith('resident_') ? `res:${role}` : `npc:${role}`;
  return cast;
}

/** 시작마을 야외 일반형 장면 후보(밤 19~04시, 겨울 12~2월, 크리스마스 동안 눈, 광장) */
export function outdoorGeneralScenes(hour: number, month: number, snow: boolean, plaza: boolean): string[] {
  const out: string[] = [];
  if (plaza) out.push('G02');
  if (hour >= 19 || hour < 4) out.push('G08');
  if (month === 12 || month <= 2) out.push('G09');
  if (snow) out.push('G07');
  return out;
}

/** 32비트 해시(정수 셋) */
function hash3(a: number, b: number, c: number) {
  let h = 0x7f4a7c15;
  for (const v of [a, b, c]) {
    h = Math.imul(h ^ (v | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

const KST_MS = 9 * 3600_000;
const TEN_MIN_MS = 10 * 60_000;
/** 직업 NPC 둘이 하는 장면: 맵마다 10분 칸마다 한 번, 칸 안 0.5~6분 사이(제가 정한 것) */
const NPC_PAIR_SCENES: Readonly<Record<string, { salt: number; pick(hour: number): string }>> = {
  smithy: { salt: 1, pick: () => 'S01' },
  casino: { salt: 2, pick: (hour) => (hour >= 6 && hour < 7 ? 'S22' : 'S22b') },
};

/** 맵 map에서 지금(ms) 앞뒤 칸의 직업 NPC 장면 */
export function npcScenes(map: string, ms: number): SceneRun[] {
  const def = NPC_PAIR_SCENES[map];
  if (!def) return [];
  const out: SceneRun[] = [];
  const b = Math.floor(ms / TEN_MIN_MS);
  for (const k of [b - 1, b]) {
    const at = k * TEN_MIN_MS + 30_000 + (hash3(k, def.salt, 31) % 330_000);
    const hour = Math.floor((((at + KST_MS) % 86_400_000) + 86_400_000) % 86_400_000 / 3_600_000);
    const id = def.pick(hour);
    out.push(sceneRun(id, at, personCast(id)));
  }
  return out;
}

/** 장면에서 말하는 사람(화면에 보일 때만 있음) */
export interface SceneActor {
  /** CrowdChatter key(혼잣말 쉬기·말풍선 겹침) */
  key: string;
  x: number;
  y: number;
  tile: { x: number; y: number };
  /** 머리 위 한 줄(ms 동안). look이 있으면 그 칸을 본다 */
  say(text: string, ms: number, look?: { x: number; y: number }): void;
}

/** 혼잣말 쪽에 알리는 곳(chatter.ts CrowdChatter) */
export interface SceneCrowd {
  bump(key: string, now: number, ms: number, x?: number, y?: number): void;
  hold(key: string, until: number): void;
}

/** 이보다 짧게 남은 턴은 새로 띄우지 않는다(ms, 제가 정한 것) */
const MIN_LEFT_MS = 700;

/**
 * 일정에 잡힌 장면을 화면에 띄운다(npcWalker·GameScene이 짧은 간격으로 부름). 장면은 시작 시각 차례로 보고, 같은 사람이 앞 장면과
 * 겹치는 장면은 띄우지 않는다(모든 기기에서 같은 일정이라 같은 장면이 빠진다). 지금 턴만 남은 시간만큼 띄우고, 장면 동안 혼잣말을 쉬게 한다.
 */
export class SceneStage {
  private readonly shown = new Set<string>();
  private readonly held = new Set<string>();

  clear() {
    this.shown.clear();
    this.held.clear();
  }

  /** now: 일정 시각(ms), time: 장면 시각(말풍선·혼잣말 셈) */
  tick(now: number, time: number, runs: readonly SceneRun[], actor: (who: string) => SceneActor | null, crowd: SceneCrowd) {
    const sorted = [...new Map(runs.map((r) => [r.key, r])).values()].sort((a, b) => a.turns[0].at - b.turns[0].at || (a.key < b.key ? -1 : 1));
    const busy = new Map<string, number>();
    const live = new Set<string>();
    for (const run of sorted) {
      const start = run.turns[0].at;
      const cast = [...new Set(run.turns.map((t) => t.who))];
      if (cast.some((who) => (busy.get(who) ?? -Infinity) > start)) continue;
      for (const who of cast) busy.set(who, run.end + 500);
      if (now < start - 1500 || now >= run.end) continue;
      live.add(run.key);
      if (!this.held.has(run.key)) {
        this.held.add(run.key);
        for (const who of cast) crowd.hold(who, time + (run.end - now));
      }
      const i = run.turns.findIndex((t) => t.at <= now && now < t.at + t.ms);
      if (i < 0) continue;
      const id = `${run.key}#${i}`;
      if (this.shown.has(id)) continue;
      const turn = run.turns[i];
      const left = turn.at + turn.ms - now;
      if (left < MIN_LEFT_MS) continue;
      const a = actor(turn.who);
      if (!a) continue;
      const other = cast.find((w) => w !== turn.who);
      const b = other ? actor(other) : null;
      a.say(turn.text, left, b?.tile);
      crowd.bump(a.key, time, left, a.x, a.y);
      this.shown.add(id);
    }
    if (this.shown.size > 400) for (const id of [...this.shown]) if (!live.has(id.slice(0, id.lastIndexOf('#')))) this.shown.delete(id);
    if (this.held.size > 200) for (const key of [...this.held]) if (!live.has(key)) this.held.delete(key);
  }
}
