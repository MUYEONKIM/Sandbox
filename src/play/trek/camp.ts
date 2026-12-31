import type { RunGear } from '../../net/run';
import { sound } from '../../sound/engine';
import { gearPic } from '../trip/bag';
import { ink } from '../trip/ink';
import { load, src } from '../trip/kit';
import { paint, press, rise, stamp } from '../trip/motion';
import { arrows } from '../trip/road';
import { runBack } from '../trip/runBack';
import { meet } from './meet';
import { act, shard } from './parts';
import { click, pageOf, type Page, type Stage } from './stage';

/** 다음 땅의 군주: 찢긴 구멍 너머의 그림자 */
const LORDS: Record<string, string> = { forest: 'treant', marsh: 'hydra' };

/** 모은 것: 조각의 수와 장비의 그림 */
export const haul = (shards: Record<string, number>, gear: readonly RunGear[]) => {
  const n = Object.values(shards).reduce((a, b) => a + b, 0);
  return `<span class="tk-got">${shard}<b>${n}</b><small>조각</small></span>${gear.length ? `<span class="tk-got"><span class="tk-gears n${Math.min(3, gear.length)}">${gear.slice(0, 3).map((g) => gearPic(g, 96)).join('')}</span><b>${gear.length}</b><small>장비</small></span>` : ''}`;
};

/** 군주를 이긴 뒤의 야영지(2026-12-31): 왼쪽은 모은 것과 [돌아가기], 오른쪽은 찢긴 틈으로 보이는 다음 땅과 [더 깊이] */
export function campPage(stage: Stage): Page {
  const { trek, shell, signal } = stage;
  const run = trek.r;
  const next = run.lands[run.lands.indexOf(run.land) + 1] ?? run.land;
  const lord = `foe-${LORDS[next] ?? 'treant'}`;
  const back = runBack(run.land, { kind: 'rest' });
  const beyond = runBack(next, { kind: 'fight' });
  const crew = [...run.team.slice(1).map((m) => m.id)];
  const el = pageOf(
    'tk-camp',
    `<div class="tk-scene" aria-hidden="true"><img class="tk-ground" src="${src(back)}" alt=""><i class="tk-blaze"></i>${crew.map((id, i) => `<img class="tk-sit s${i}" src="${src(`sit-${id}`)}" alt="">`).join('')}<img class="tk-sit me" src="${src('sit-me')}" alt=""></div>
    <div class="tk-side home">${ink('splat', 1, '', 'blot')}${ink('claw', 1, '', 'blot2')}<div class="tk-haul">${haul(run.loot.shards, run.loot.gear)}</div>${act('home', '돌아가기', 1)}</div>
    <div class="tk-side on">${ink('splat', 0, '', 'blot')}<div class="tk-hole"><img class="land" src="${src(beyond)}" alt=""><i class="haze"></i><img class="lord" src="${src(lord)}" alt=""></div>${act('deep red', `더 깊이<small>${trek.landName(next)}</small>`, 4)}</div>`,
  );
  const buttons = [...el.querySelectorAll<HTMLButtonElement>('.tk-go')];
  let busy = false;
  click(el, '.tk-go', async (b) => {
    if (busy) return;
    busy = true;
    sound.play('ui_click');
    press(b);
    b.classList.add('on');
    if (await stage.ask(() => trek.lord(b.classList.contains('deep') ? 'on' : 'home'))) return stage.next();
    b.classList.remove('on');
    busy = false;
  });
  arrows(shell.root, () => (el.isConnected ? buttons : []));
  return {
    el,
    ready: Promise.all([back, beyond, lord, 'sit-me', 'gear-96', ...crew.map((id) => `sit-${id}`)].map(load)),
    async shown() {
      sound.play('camp_in');
      el.querySelectorAll('.tk-sit').forEach((s, i) => rise(s, 260, i * 40));
      if (await meet(stage, el)) sound.play('camp_in');
      if (signal.aborted) return;
      el.classList.add('told');
      el.querySelectorAll('.tk-got').forEach((s, i) => stamp(s, 200, 80 + i * 90));
      buttons.forEach((b, i) => paint(b, 240, 200 + i * 80));
    },
  };
}
