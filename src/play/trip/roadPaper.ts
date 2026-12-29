import { src } from './kit';
import type { Scroll } from './roadSpots';

/**
 * 먹 지도의 바탕(2026-12-29): 종이는 모든 지역이 함께 쓰는 작은 조각(map-paper.webp)을 잇고, 그 위에 지역마다의 먹(ink-map-<지역>.webp, 1024×1536, 종이가 비친다)을 띠로 나누어 놓는다.
 * 화면마다 두루마리의 길이가 달라, 그림을 늘이지 않고 띠 사이의 빈 종이를 벌린다. cuts는 띠를 가르는 높이, court는 맨 아래 둥근 바닥의 가운데(그림 높이의 비율)다.
 */
const LANDS: Readonly<Record<string, { cuts: readonly number[]; court: number }>> = {
  plain: { cuts: [0.193, 0.41, 0.669], court: 0.86 },
  marsh: { cuts: [0.281, 0.452, 0.693], court: 0.9 },
  forest: { cuts: [0.143, 0.383, 0.622], court: 0.88 },
  cliff: { cuts: [0.29], court: 0.812 },
  prism: { cuts: [0.227, 0.395, 0.663], court: 0.885 },
  cloud: { cuts: [0.164, 0.346, 0.624], court: 0.9 },
  star: { cuts: [0.149, 0.383, 0.642], court: 0.9 },
  cave: { cuts: [0.154, 0.408, 0.592], court: 0.912 },
  abyss: { cuts: [0.145, 0.368, 0.65], court: 0.89 },
  hell: { cuts: [0.191, 0.432, 0.693], court: 0.917 },
  castle: { cuts: [0.179, 0.423, 0.665], court: 0.942 },
  dragon: { cuts: [0.195, 0.412, 0.649], court: 0.9 },
  volcano: { cuts: [0.262, 0.479, 0.727], court: 0.902 },
  bone: { cuts: [0.166, 0.401, 0.721], court: 0.91 },
};
const TALL = 1.5;
/** 좁은 화면에서는 그림을 두루마리보다 넓게 놓아(양옆이 잘린다) 빈 종이가 너무 길지 않게 한다: 군주의 자리까지의 높이에 견준 그림의 높이 */
const FILL = 0.62;

/** 바탕을 el에 놓고 두루마리의 높이를 준다 */
export function layPaper(el: HTMLElement, land: string, W: number, { court: foot }: Scroll): number {
  const { cuts, court } = LANDS[land] ?? LANDS.plain;
  const h = Math.max(W * TALL, foot * FILL);
  const w = h / TALL;
  const H = Math.max(foot + 74, foot + (1 - court) * h);
  const edges = [0, ...cuts, 1];
  const bands = edges.length - 1;
  // 첫 띠는 맨 위에, 마지막 띠는 둥근 바닥이 군주의 발밑에. 남는 길이는 사이마다 똑같이 벌린다
  const gap = (foot - court * h) / (bands - 1);
  // 바닥 아래의 그림이 짧은 지역(성)은 마지막 띠를 끝까지 내려 빈 종이가 남지 않게 한다
  const drop = Math.max(0, H - foot - (1 - court) * h);
  const url = src(`ink-map-${land in LANDS ? land : 'plain'}`);
  const px = (n: number) => `${n.toFixed(1)}px`;
  el.innerHTML = Array.from({ length: bands }, (_, i) => `<i style="left:${px((W - w) / 2)};top:${px(edges[i] * h + gap * i + (i === bands - 1 ? drop : 0))};width:${px(w)};height:${px((edges[i + 1] - edges[i]) * h)};background:url(${url}) 0 ${px(-edges[i] * h)} / ${px(w)} ${px(h)} no-repeat"></i>`).join('');
  return Math.round(H);
}
