/**
 * 낚시 당기기의 셈(2026-12-24). 그림과 입력을 모르는 순수한 셈이라 따로 두었다(game/fishing.ts가 프레임마다 step을 부른다).
 * 누르고 있으면 감기고 줄이 팽팽해진다. 떼면 느슨해진다. 팽팽할수록 빨리 감기지만 끝까지 팽팽해지면 줄이 풀려 물고기가 조금 멀어진다(끊어지지 않는다).
 * 물고기가 힘을 쓰는 동안 감으면 줄이 훨씬 빨리 팽팽해진다. 흔한 물고기(tier 0)는 줄이 끝까지 팽팽해지지 않아 감고만 있어도 잡힌다.
 * 당기는 시간(pull)과 힘쓰는 때(fights)는 서버가 준다. 아래 값은 손맛을 맞추는 값이고 골드와 상관없다(올리는 가장 이른 때는 서버가 따로 본다).
 */
export interface ReelPlan {
  /** 잘 당겼을 때 걸리는 시간(ms) */
  pull: number;
  /** 드문 정도 0~3 */
  tier: number;
  move: 'burst' | 'hold' | 'run';
  fights: readonly { at: number; ms: number }[];
  /** 낚싯대: 팽팽해지는 속도에 곱하는 값 */
  tension: number;
}

export interface ReelState {
  /** 물고기까지의 거리 1(던진 곳) ~ 0(발밑) */
  dist: number;
  /** 줄의 팽팽함 0~1 */
  tension: number;
  /** 힘쓰기: 곧 시작함(warn > 0), 하는 중(fight > 0). 남은 시간(ms) */
  warn: number;
  fight: number;
  /** 다음에 볼 fights 차례 */
  next: number;
  /** 줄이 풀리는 중(남은 ms). 그동안은 감기지 않는다. */
  slip: number;
  /** 가장 가까이 끌어온 거리와 그 뒤로 지난 시간(ms) */
  best: number;
  stalled: number;
  /** 지난 시간(ms) */
  elapsed: number;
  /** 이번 step에 일어난 일(그림과 소리가 읽음) */
  event: 'warn' | 'fight' | 'calm' | 'slip' | null;
}

/** 감고 있을 때 1초에 팽팽해지는 양(드문 정도마다) */
const RISE = [0.22, 0.3, 0.4, 0.5];
/** 감고만 있어도 이 팽팽함을 넘지 않는다(1보다 작으면 줄이 풀리지 않음) */
const HOLD_CAP = [0.7, 1, 1, 1];
/** 힘쓰는 동안 감으면 1초에 더 팽팽해지는 양. tier 0은 가볍게 당기기만 한다. */
const FIGHT_RISE = [0.35, 1.5, 1.8, 2.1];
const FIGHT_CAP = [0.9, 1, 1, 1];
/** 뗐을 때 1초에 느슨해지는 양 */
const FALL = 0.95;
/** 줄이 풀릴 때 멀어지는 거리와 걸리는 시간 */
const SLIP_DIST = [0, 0.07, 0.09, 0.11];
const SLIP_MS = 420;
const SLIP_TO = 0.5;
/** 힘쓰기를 미리 알리는 시간(ms) */
export const WARN_MS = 480;
/** 힘쓰는 동안 뗐을 때 1초에 멀어지는 거리(움직임마다) */
const DRIFT = { burst: 0.015, hold: 0, run: 0.075 };
/** 팽팽함에 따른 감는 빠르기: 느슨하면 0.7배, 끝까지 팽팽하면 1.3배 */
const speedAt = (tension: number) => 0.7 + 0.6 * tension;
/** 잘 당기는 사람이 pull 안에 올리도록 맞춘 값(드문 정도마다, scripts 없이 아래 simulate로 잰 값) */
const PACE = [1.2, 0.84, 0.78, 0.78];
const START_TENSION = 0.35;

export function startReel(): ReelState {
  return { dist: 1, tension: START_TENSION, warn: 0, fight: 0, next: 0, slip: 0, best: 1, stalled: 0, elapsed: 0, event: null };
}

/** 힘쓰지 않을 때 감는 데 드는 시간(ms): 당기는 시간에서 힘쓰는 시간을 뺀 것 */
function reelMs({ pull, fights }: ReelPlan) {
  const fighting = fights.reduce((sum, f) => sum + f.ms + WARN_MS, 0);
  return Math.max(pull * 0.45, pull - fighting);
}

/** dt(ms)만큼 나아간다. held는 누르고 있는지. state를 고쳐서 돌려준다. */
export function stepReel(plan: ReelPlan, s: ReelState, dt: number, held: boolean): ReelState {
  const tier = Math.max(0, Math.min(3, plan.tier));
  const sec = dt / 1000;
  s.event = null;
  s.elapsed += dt;

  // 힘쓰기 차례
  if (s.fight > 0) {
    s.fight -= dt;
    if (s.fight <= 0) {
      s.fight = 0;
      s.event = 'calm';
    }
  } else if (s.warn > 0) {
    s.warn -= dt;
    if (s.warn <= 0) {
      s.warn = 0;
      s.fight = plan.fights[s.next - 1].ms;
      s.event = 'fight';
    }
  } else if (s.next < plan.fights.length && 1 - s.dist >= plan.fights[s.next].at) {
    s.next++;
    s.warn = WARN_MS;
    s.event = 'warn';
  }

  if (s.slip > 0) {
    // 줄이 풀리는 동안: 손을 쓸 수 없다.
    s.slip -= dt;
    s.dist = Math.min(1, s.dist + (SLIP_DIST[tier] / SLIP_MS) * dt);
    s.tension = Math.max(SLIP_TO, s.tension - ((1 - SLIP_TO) / SLIP_MS) * dt);
  } else if (held) {
    const fighting = s.fight > 0;
    const cap = fighting ? FIGHT_CAP[tier] : HOLD_CAP[tier];
    const rise = (RISE[tier] + (fighting ? FIGHT_RISE[tier] : 0)) * plan.tension;
    if (s.tension < cap) s.tension = Math.min(cap, s.tension + rise * sec);
    else s.tension = Math.max(cap, s.tension - FALL * 0.5 * sec);
    // 힘쓰는 동안에는 감아도 끌려오지 않는다(tier 0은 절반만).
    const pulling = fighting ? (tier === 0 ? 0.5 : 0) : 1;
    s.dist -= ((speedAt(s.tension) * pulling) / (reelMs(plan) * PACE[tier])) * dt;
    if (s.tension >= 1) {
      s.slip = SLIP_MS;
      s.event = 'slip';
    }
  } else {
    s.tension = Math.max(0, s.tension - FALL * sec);
    if (s.fight > 0 && tier > 0) s.dist = Math.min(1, s.dist + DRIFT[plan.move] * sec);
  }

  if (s.dist < s.best - 0.002) {
    s.best = s.dist;
    s.stalled = 0;
  } else {
    s.stalled += dt;
  }
  if (s.dist < 0) s.dist = 0;
  return s;
}

/**
 * 맞춰 보는 셈: 정해 둔 솜씨로 당겼을 때 올리는 데 걸리는 시간(ms). 올리지 못하면 Infinity.
 * skill 'good'은 팽팽함이 high에 닿으면 low까지 쉬고 힘쓰기를 알리면 바로 뗀다. 'hold'는 감고만 있는다. react는 알림을 보고 떼기까지(ms).
 */
export function simulate(plan: ReelPlan, skill: 'good' | 'hold', escapeMs = 30_000, react = 250, high = 0.9, low = 0.62): number {
  const s = startReel();
  let resting = false;
  let seen = 0;
  for (let t = 0; t < 180_000; t += 16) {
    let held = true;
    if (skill === 'good') {
      if (s.warn > 0 || s.fight > 0) seen += 16;
      else seen = 0;
      if (s.tension >= high) resting = true;
      else if (s.tension <= low) resting = false;
      held = !resting && !(seen >= react && plan.tier > 0);
    }
    stepReel(plan, s, 16, held);
    if (s.dist <= 0) return s.elapsed;
    if (s.stalled > escapeMs) return Infinity;
  }
  return Infinity;
}
