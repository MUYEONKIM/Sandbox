import type { TrekMate } from '../../net/trek';
import { ink } from '../trip/ink';
import { GLYPH } from '../trip/kit';
import type { Deed } from './tally';
import { figure, life, stars } from './parts';
import type { Stage } from './stage';

const LINES = [['hit', 'hit'], ['held', 'guard'], ['healed', 'heal']] as const;

/** 아래 칸의 팀(2026-12-31). front가 있으면 이번에 싸울 사람이 앞으로 나오고 나머지는 어둡게 물러난다. deeds가 있으면 방금 싸움에서 한 것이 막대로 선다 */
export function teamHtml({ kit, trek }: Stage, { front, deeds }: { front?: readonly string[]; deeds?: Record<string, Deed> | null }) {
  const { team } = trek.r;
  const most = Math.max(1, ...Object.values(deeds ?? {}).flatMap((d) => [d.hit, d.held, d.healed]));
  const bars = (m: TrekMate) => {
    const d = deeds?.[m.id];
    if (!d) return '<span class="tk-deeds"><small>쉼</small></span>';
    return `<span class="tk-deeds">${LINES.map(([key, mark], n) => (d[key] ? `<span class="w-${mark}">${GLYPH[mark]}<i class="tk-deed" style="--v:${Math.max(0.06, d[key] / most).toFixed(3)}">${ink('bar', n % 2, '--c:var(--g)')}</i><b>${d[key]}</b></span>` : '')).join('')}</span>`;
  };
  return `<div class="tk-team n${team.length} ${deeds ? 'told' : ''}">${team
    .map((m) => {
      const on = !front || m.id === 'me' || front.includes(m.id);
      const tag = front ? 'button type="button"' : 'div';
      return `<${tag} class="tk-mate ${on ? 'on' : 'off'}" data-id="${m.id}" ${front ? `aria-pressed="${on}" aria-label="${kit.name(m.id)}, ${on ? '싸움' : '쉼'}"` : ''}><i class="tk-flame" aria-hidden="true"></i><span class="tk-pic">${figure(m.id, m.tier)}</span>${ink('claw', 1, '', 'tray')}${stars(m.tier)}${deeds ? bars(m) : `<span class="tk-who">${kit.short(m.id)}</span>${life(kit, m)}`}</${tag.split(' ')[0]}>`;
    })
    .join('')}</div>`;
}
