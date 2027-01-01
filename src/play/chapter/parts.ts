import type { Hunt } from '../../game/landmarkGuests/route';
import { TRIP_ART as Art } from '../trip/art';
import { ink } from '../trip/ink';
import { called, maskAt, src } from '../trip/kit';
import { figure, rising, TO } from '../trek/parts';

/** 챕터 원정의 화면들이 같이 쓰는 조각. 글자(HTML)로 돌려준다. 모양은 chapter.css, 획과 인물은 깊은 원정의 것(trek/parts.ts) */

/** way-marks.webp(3×2)의 칸 */
export const MARK = { fight: 0, elite: 1, boss: 2, rest: 3, chest: 4, odd: 5 } as const;
export const mark = (kind: keyof typeof MARK, cls = '') => `<i class="wm ${cls}" style="${maskAt(MARK[kind], 3, 2)}" aria-hidden="true"></i>`;

export const num = (n: number) => n.toLocaleString('ko-KR');
export const star = (on: boolean) => `<i class="ch-star ${on ? 'on' : ''}" aria-hidden="true"></i>`;
export const starRow = (list: readonly boolean[]) => {
  const n = list.filter(Boolean).length;
  return `<span class="ch-stars" role="img" aria-label="별 ${n}">${[0, 1, 2].map((i) => star(i < n)).join('')}</span>`;
};
/** 별 셋의 조건: 이기기, 아무도 안 쓰러짐, 정한 차례 안. 받은 것은 밝고 못 받은 것은 흐리다. turns는 이번에 걸린 차례 */
export const goals = (list: readonly boolean[], limit: number, turns?: number) =>
  `<span class="ch-goals">${['이기기', '아무도 안 쓰러짐', `${limit}차례 안${turns !== undefined && !list[2] ? `<em>이번 ${turns}</em>` : ''}`].map((t, i) => `<span class="${list[i] ? 'on' : ''}">${star(list[i])}<small>${t}</small></span>`).join('')}</span>`;
export const level = (n: number) => `<span class="ch-lv"><small>Lv.</small><b>${n}</b></span>`;

/** 지금 할 수 있는 일이 있다는 표시 */
export const ASK = '<b class="ch-ask" aria-label="할 수 있는 일이 있음">!</b>';

/** 부탁의 사냥감과 이긴 수 */
export const huntText = ({ label, have, count }: Hunt) => `<span>${label} <b>${have}/${count}</b></span>`;

/** 팀의 어느 줄인지: 앞은 싸우는 셋, 뒤는 기다리는 둘. 팀에 없으면 빈다 */
export const rankTag = (team: readonly string[], id: string) => {
  const i = team.indexOf(id);
  return i < 0 ? '' : `<i class="ch-tag ${i < 3 ? 'near' : ''}">${ink('stroke', 1)}<span>${i < 3 ? '앞' : '뒤'}</span></i>`;
};

/** 붓으로 그은 단추. 붉은 것은 화면에 하나 */
export const push = (cls: string, html: string, n = 1) => `<button type="button" class="ch-go ${cls}">${ink('stroke', n)}<span>${html}</span></button>`;

/** 막대 하나: was까지는 밝은 색, now까지는 새로 찬 불빛 */
export const gauge = (was: number, now = was, n = 0) => {
  const k = (v: number) => Math.max(0, Math.min(1, v)).toFixed(3);
  return `<span class="tk-bar ch-bar" style="--a:${k(was)};--b:${k(now)}">${ink('bar', n, '--c:#46332a')}<span class="cut late">${ink('bar', n + 1)}</span><span class="cut">${ink('bar', n + 1)}</span></span>`;
};
export const ratio = ({ xp, need }: { xp: number; need: number }) => (need > 0 ? xp / need : 1);

/** 서 있는 사람 하나(가슴까지): 뒤에서 솟은 획, 인물, 아래의 먹 */
export const standing = (id: string, i: number, fire = false) => `${fire ? rising('fire', 1) : ''}${rising('', i % 2)}<span class="tk-pic">${figure(id)}</span>${ink('claw', 1, '', 'tray')}`;
export const figureArt = (id: string) => id;
export const short = (name: string) => called(name);

/** 적 하나. 키는 전투에서의 비율을 따른다 */
export const foePic = (id: string, name: string) => {
  const art = (Art.foes as unknown as Record<string, readonly [number, number, number] | undefined>)[id];
  const [w, h, big] = art ?? [640, 640, 0.9];
  return `<img class="ch-foe" src="${src(`foe-${id}`)}" alt="${name}" title="${name}" style="--k:${Math.min(1.24, 0.42 + big * 0.62).toFixed(2)};--r:${(w / h).toFixed(3)}" draggable="false">`;
};
/** 에피소드에 나오는 적: 겹치는 것은 하나로, 마지막 싸움의 것이 뒤에 온다 */
export const foesOf = (fights: readonly (readonly string[])[]) => [...new Set([...fights].reverse().flatMap((f) => [...f].reverse()))].reverse();
/** 방어의 표식(states.webp의 방패) */
export const DEF = `<i class="ch-def" style="${maskAt(Art.states.guard, 5, 6)}" aria-label="방어"></i>`;
/** 옆으로 미는 줄: 더 있는 쪽의 끝이 흐려진다. 화면이 놓이거나 크기가 바뀐 때 부른다 */
export function edges(row: HTMLElement) {
  const look = () => {
    row.classList.toggle('ch-more-l', row.scrollLeft > 4);
    row.classList.toggle('ch-more-r', row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
  };
  row.onscroll = look;
  look();
}
export { TO };
