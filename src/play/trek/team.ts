import type { TrekMate } from '../../net/trek';
import { ink } from '../trip/ink';
import { GLYPH } from '../trip/kit';
import type { Trek } from './client';
import type { Deed } from './tally';
import { figure, life, stars } from './parts';
import type { Stage } from './stage';

/** 바꿀 수 있는 사람의 위에 뜨는 표식 */
const SWAP = `<span class="tk-swap" aria-hidden="true">${ink('splat', 0, '--c:var(--fire)')}<i class="tk-to"></i><i class="tk-to back"></i></span>`;
const LINES = [['hit', 'hit'], ['held', 'guard'], ['healed', 'heal']] as const;

/** 팀이 서는 차례: 나, 싸울 사람, 쉬는 사람 */
export function lined({ r, front }: Trek): TrekMate[] {
  const place = (m: TrekMate) => (m.id === 'me' ? 0 : front.includes(m.id) ? 1 + front.indexOf(m.id) : 9);
  return [...r.team].sort((a, b) => place(a) - place(b));
}

/** 아래 칸의 팀(2026-12-31). 어느 화면이든 싸울 사람이 앞에 서고 쉬는 사람은 뒤에서 어둡다. swap이면 눌러서 바꾼다. deeds가 있으면 방금 싸움에서 한 것이 막대로 선다 */
export function teamHtml({ kit, trek }: Stage, { swap = false, deeds }: { swap?: boolean; deeds?: Record<string, Deed> | null }) {
  const team = lined(trek);
  const most = Math.max(1, ...Object.values(deeds ?? {}).flatMap((d) => [d.hit, d.held, d.healed]));
  const bars = (m: TrekMate) => {
    const d = deeds?.[m.id];
    if (!d) return '<span class="tk-deeds"><small>쉼</small></span>';
    return `<span class="tk-deeds">${LINES.map(([key, mark], n) => (d[key] ? `<span class="w-${mark}">${GLYPH[mark]}<i class="tk-deed" style="--v:${Math.max(0.06, d[key] / most).toFixed(3)}">${ink('bar', n % 2, '--c:var(--g)')}</i><b>${d[key]}</b></span>` : '')).join('')}</span>`;
  };
  return `<div class="tk-team n${team.length} ${deeds ? 'told' : ''}">${team
    .map((m) => {
      const on = m.id === 'me' || trek.front.includes(m.id);
      const tag = swap ? 'button type="button"' : 'div';
      return `<${tag} class="tk-mate ${on ? 'on' : 'off'}" data-id="${m.id}" ${swap ? `aria-pressed="${on}" aria-label="${kit.name(m.id)}, ${on ? '싸움' : '쉼'}"` : ''}><i class="tk-flame" aria-hidden="true"></i><span class="tk-pic">${figure(m.id, m.tier)}</span>${ink('claw', 1, '', 'tray')}${stars(m.tier)}${deeds ? bars(m) : `<span class="tk-who">${kit.short(m.id)}</span>${life(kit, m)}`}${swap && m.id !== 'me' ? SWAP : ''}</${tag.split(' ')[0]}>`;
    })
    .join('')}</div>`;
}
