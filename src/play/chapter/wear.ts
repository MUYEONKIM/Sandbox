import type { ChapterHero } from '../../net/chapter';
import type { RunGear } from '../../net/run';

/** 서버의 round(float8): 꼭 가운데면 짝수로 */
const rint = (x: number) => {
  const n = Math.round(x);
  return Math.abs(x % 1) === 0.5 && n % 2 ? n - 1 : n;
};
/** 이 장비를 이 사람이 끼웠을 때 빈 칸에 견주어 실제로 느는 수. 서버의 chapter_boost와 chapter_stats와 같은 셈이다(바꾸면 함께 바꾼다) */
export function wearing({ bare: { base, plus, most } }: ChapterHero, g: RunGear): number {
  const key = g.slot === 'weapon' ? 'atk' : 'hp';
  const stat = (power: number) => {
    const sum = plus[key] + power;
    const boost = 1000 + Math.trunc((10 * most * sum + Math.trunc((most + sum) / 2)) / (most + sum));
    return rint((base[key] * boost) / 1000);
  };
  return stat(g.power) - stat(0);
}
