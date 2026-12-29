import { ink } from './ink';

/**
 * 둘이 함께 쓰는 필살기의 그림과 표식(2026-12-29). 전투(fight.ts), 고르는 창(heroes.ts), 둘의 장면(ui/heartScene.ts)이 같이 쓴다. 이펙트는 pairScenes.ts
 * two: 그림(pair-<id>.webp)에서 왼쪽에 선 사람과 오른쪽에 선 사람. 규칙의 who와 차례가 다를 수 있다. eyes: 두 사람의 두 눈 사이(그림 너비와 높이의 비율)
 */
export const PAIRS: Record<string, { two: [string, string]; eyes: [[number, number], [number, number]] }> = {
  plate: { two: ['smith', 'chef'], eyes: [[0.31, 0.245], [0.578, 0.245]] },
  crack: { two: ['explorer', 'smith'], eyes: [[0.356, 0.319], [0.75, 0.283]] },
  ridge: { two: ['stargazer', 'explorer'], eyes: [[0.377, 0.225], [0.625, 0.272]] },
  shift: { two: ['barista', 'doctor'], eyes: [[0.375, 0.188], [0.612, 0.182]] },
  morning: { two: ['chef', 'barista'], eyes: [[0.396, 0.216], [0.612, 0.203]] },
  splint: { two: ['doctor', 'smith'], eyes: [[0.306, 0.235], [0.662, 0.163]] },
  lull: { two: ['doctor', 'stargazer'], eyes: [[0.3, 0.188], [0.612, 0.184]] },
  kettle: { two: ['stargazer', 'barista'], eyes: [[0.419, 0.178], [0.681, 0.22]] },
};
/** 띠의 높이에서 두 눈이 놓이는 자리(위에서부터의 비율). 모자가 끝만 걸리지 않게 사람마다 옮긴다: 요리사는 모자를 띠 밖으로 빼고, 바리스타와 탐험가는 모자가 보이게 내린다 */
const EYE_AT: Record<string, number> = { chef: 0.2, barista: 0.6, explorer: 0.5 };
/** 그 짝의 그림. 표에 없는 짝이면 없다 */
export const pairArt = (id: string) => (Object.hasOwn(PAIRS, id) ? `pair-${id}` : null);
/** 매듭: 두 가닥이 엇갈려 묶인 모양. 색은 글씨 색을 따른다 */
export const KNOT = '<svg class="knot-mark" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 20C13 7 3 9 5 18s11 8 15 2c6-9 9-15 15-11s2 15-15 11M20 20c-3 5-7 11-13 15M20 20c4 5 8 9 13 14"/><path class="tight" d="M15.5 15.5l9 9M25 15l-9.5 10"/></svg>';
/** 두 얼굴 사이의 네 땀(아래에서 위로)과 실, 매듭 단추. 모양과 움직임은 pair.css */
export const seamHtml = (need: number, name: string) =>
  `<div class="sewn" style="--need:${need}"><i class="thread"></i>${Array.from({ length: need }, (_, i) => `<span class="stitch" style="--i:${i}">${ink('tick', 0, '', 'raw')}${ink('tick', 0, '', 'dyed')}</span>`).join('')}<button class="knot" aria-label="${name}">${ink('splat', 1)}${KNOT}</button></div>`;
/**
 * 부딪치는 장면: 두 띠가 양쪽에서 들어와(눈높이의 얼굴) 부딪치고, 그 자리에 둘이 함께 그려진 그림과 이름이 선다.
 * says는 그림에서 왼쪽 사람과 오른쪽 사람의 한마디. 비면 자리도 없다
 */
export function clashHtml(id: string, name: string, art: string, says: readonly string[]) {
  const { two, eyes } = PAIRS[id];
  const side = (k: 0 | 1, in1: string) => `<div class="side s${k}"><div class="strip">${in1}</div></div>`;
  const band = (k: 0 | 1) => side(k, ink('wide', k, `--c:var(--${k ? 'clot' : 'ink'})`));
  const look = (k: 0 | 1) => side(k, `<i class="eyes" style="background-image:url(${art});--ex:${eyes[k][0]};--ey:${eyes[k][1]};--at:${EYE_AT[two[k]] ?? 0.43}"></i>`);
  // 얼룩은 띠의 위, 얼굴의 아래에 놓는다
  return `<div class="clash">${ink('wide', 0, '', 'bed b0')}${ink('wide', 1, '--c:var(--clot)', 'bed b1')}${band(0)}${band(1)}${ink('splat', 0, '--c:var(--ink)', 'burst')}${ink('splat', 2, '--c:var(--blood)', 'burst u1')}${look(0)}${look(1)}<div class="both"><img src="${art}" alt="" draggable="false"></div>${ink('wide', 0, '', 'under')}<b class="title">${name}</b>${says.map((t, k) => (t ? `<p class="says by${k}">${ink('stroke', k * 2 + 1)}<span>${t}</span></p>` : '')).join('')}</div>`;
}
/** 부딪칠 때까지와, 그림이 서 있는 동안(ms). pair.css의 때와 같다 */
export const MEET_MS = 240;
export const STAND_MS = 600;
/** 두 번째부터의 길이(처음의 몇 배) */
export const AGAIN = 0.62;
