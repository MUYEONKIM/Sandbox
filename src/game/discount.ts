import type { Gold } from './gold';

/**
 * 직업 NPC 친밀도 할인(2026-12-12, 코드 세션 34, 기획 CONTENT_DB_DESIGN_1212.md 3-10, ChatGPT 1차 A절).
 * 서버 discount_quote()의 견적으로 결제할 값을 미리 셈한다. 실제 값은 결제 함수(buy_tool 등)가 같은 식으로 다시 셈한다
 * (supabase/migrations/20261212000000_affinity_discount.sql).
 * - 깎을 값 = 단위마다 내림(정상가 × bp / 10000)의 합. 같은 값 여러 개는 개수 × 한 개의 내림, 땅은 칸마다, 능력치는 포인트마다.
 * - 그 값을 오늘 남은 한도(전체 global과 그 값의 묶음 한도 가운데 작은 쪽)로 줄이고, 1G 이상인 결제는 최소 1G다.
 * 화면에는 결제할 숫자만 쓴다. 할인율, 원래 값, 남은 한도는 쓰지 않는다(사용자 규칙).
 * 견적은 가게 창을 열 때 한 번(그리고 접속할 때 한 번) 받는다. 결제한 뒤에는 서버가 돌려준 깎은 값만큼 한도를 줄여 둔다.
 */

/** 할인이 붙는 값 아홉(서버 content_price_rules.service) */
export type DiscountService = 'tool' | 'potion' | 'pet_treat' | 'rename_ticket' | 'gear_buy' | 'forge_fee' | 'seed' | 'land' | 'stat';

interface Rule {
  /** 1% = 100 */
  bp: bigint;
  /** 묶음 한도(없으면 전체 한도만) */
  cap: string | null;
}

const SERVICES: readonly DiscountService[] = ['tool', 'potion', 'pet_treat', 'rename_ticket', 'gear_buy', 'forge_fee', 'seed', 'land', 'stat'];
const BP_ONE = 10_000n;

const big = (value: Gold | number) => (typeof value === 'bigint' ? value : BigInt(Math.max(0, Math.round(value))));

/** 0 이상의 정수 글자·숫자만 읽는다. */
function readCount(value: unknown): bigint | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return BigInt(value);
  if (typeof value === 'string' && /^\d{1,30}$/.test(value)) return BigInt(value);
  return null;
}

/**
 * Σ_{i=0}^{n-1} floor((a·i + b) / m). 모두 0 이상, m ≥ 1(서버 floor_sum과 같은 셈).
 * 능력치를 10억 포인트 사도 몇 번만 돈다.
 */
export function floorSum(n: bigint, m: bigint, a: bigint, b: bigint): bigint {
  let ans = 0n;
  while (n > 0n) {
    if (a >= m) {
      ans += ((n * (n - 1n)) / 2n) * (a / m);
      a %= m;
    }
    if (b >= m) {
      ans += n * (b / m);
      b %= m;
    }
    const y = a * n + b;
    if (y < m) break;
    n = y / m;
    b = y % m;
    [m, a] = [a, m];
  }
  return ans;
}

export class Discounts {
  private readonly rules = new Map<DiscountService, Rule>();
  /** 한도마다 오늘 남은 골드 */
  private readonly left = new Map<string, bigint>();

  /** 서버 견적 {rules: {값: {bp, cap}}, left: {한도: 골드}}을 받는다. 읽지 못하면 아무것도 바꾸지 않고 false. */
  apply(data: unknown): boolean {
    if (!data || typeof data !== 'object') return false;
    const { rules, left } = data as { rules?: unknown; left?: unknown };
    if (!rules || typeof rules !== 'object' || !left || typeof left !== 'object') return false;
    this.rules.clear();
    this.left.clear();
    for (const service of SERVICES) {
      const rule = (rules as Record<string, unknown>)[service] as { bp?: unknown; cap?: unknown } | undefined;
      const bp = readCount(rule?.bp);
      if (!rule || bp === null || bp <= 0n) continue;
      this.rules.set(service, { bp, cap: typeof rule.cap === 'string' ? rule.cap : null });
    }
    for (const [cap, value] of Object.entries(left as Record<string, unknown>)) {
      const gold = readCount(value);
      if (gold !== null) this.left.set(cap, gold);
    }
    return true;
  }

  /** 오늘 더 깎아 줄 수 있는 골드 */
  private room(rule: Rule) {
    const global = this.left.get('global') ?? 0n;
    if (!rule.cap) return global;
    const cap = this.left.get(rule.cap) ?? 0n;
    return cap < global ? cap : global;
  }

  /** 정상가 normal에서 wanted를 깎으려 할 때 낼 값 */
  private pay(service: DiscountService, normal: bigint, wanted: (bp: bigint) => bigint): Gold {
    const rule = this.rules.get(service);
    if (!rule || normal <= 1n) return normal;
    let saved = wanted(rule.bp);
    const room = this.room(rule);
    if (saved > room) saved = room;
    if (saved > normal - 1n) saved = normal - 1n;
    return saved > 0n ? normal - saved : normal;
  }

  /** 같은 값(unit) count개를 살 때 낼 값 */
  same(service: DiscountService, unit: Gold | number, count = 1): Gold {
    const one = big(unit);
    const n = BigInt(Math.max(0, Math.floor(count)));
    return this.pay(service, one * n, (bp) => n * ((one * bp) / BP_ONE));
  }

  /** 단위마다 값이 다른 것(땅 칸)을 한 번에 살 때 낼 값 */
  each(service: DiscountService, units: readonly (Gold | number)[]): Gold {
    const list = units.map(big);
    const normal = list.reduce((sum, unit) => sum + unit, 0n);
    return this.pay(service, normal, (bp) => list.reduce((sum, unit) => sum + (unit * bp) / BP_ONE, 0n));
  }

  /** 능력치: 포인트 k의 값이 base + step × k일 때 owned부터 count포인트를 사는 정상가(normal)에서 낼 값 */
  stat(normal: Gold, base: number, step: number, owned: number, count: number): Gold {
    const n = BigInt(Math.max(0, Math.floor(count)));
    const a = BigInt(step);
    const b = BigInt(base) + a * BigInt(Math.max(0, Math.floor(owned)));
    return this.pay('stat', normal, (bp) => floorSum(n, BP_ONE, a * bp, b * bp));
  }

  /** 결제가 끝난 뒤 서버가 깎은 골드만큼 오늘 남은 한도를 줄인다. */
  spend(service: DiscountService, saved: Gold) {
    if (saved <= 0n) return;
    const rule = this.rules.get(service);
    const take = (cap: string) => {
      const left = this.left.get(cap);
      if (left !== undefined) this.left.set(cap, left > saved ? left - saved : 0n);
    };
    take('global');
    if (rule?.cap) take(rule.cap);
  }
}
