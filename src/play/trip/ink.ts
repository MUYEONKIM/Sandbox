import { assetUrl } from '../../assetUrl';
import { INK_FONT } from './inkFont';

/** 붓 자국 조각(2026-12-27): public/sprites/trip/ink-*.webp의 줄 수. 모양은 ink.css, 움직임은 motion.ts */
const ROWS = { stroke: 6, bar: 2, wide: 2, pool: 1, face: 3, splat: 4, slash: 4, claw: 2, dust: 1, tick: 1, dot: 2, mist: 1, pond: 3 } as const;
export type InkKind = keyof typeof ROWS;
export const INK_ART = Object.keys(ROWS).map((k) => `ink-${k}`);

/** 한 획을 글자(HTML)로. n은 어느 줄인지(넘치면 돌아온다), css에 자리와 색(--c)을 준다 */
export const ink = (kind: InkKind, n = 0, css = '', cls = '') => `<i class="k k-${kind}${cls && ` ${cls}`}" style="--n:${n % ROWS[kind]}${css && `;${css}`}" aria-hidden="true"></i>`;

/** 기력 한 점. 남은 기력, 기술의 비용, 채우는 양이 모두 이 모양이다. 다 쓰면(off) 마른 테만 남는다 */
export const dot = (cls = '', css = '') => `<span class="dot${cls && ` ${cls}`}" style="${css}">${ink('dot', 1)}${ink('dot', 0, '', 'full')}</span>`;

/** 붓 자국 그림의 주소를 CSS 변수(--img-ink-*)로, 글씨체를 --ink-font로 넣는다 */
export function inkVars(el: HTMLElement) {
  el.style.setProperty('--ink-font', INK_FONT);
  for (const n of INK_ART) el.style.setProperty(`--img-${n}`, `url(${new URL(assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${n}.webp`), location.href).href})`);
}
