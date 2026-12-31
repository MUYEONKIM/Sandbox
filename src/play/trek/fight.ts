import './window.css';
import { botTurn, tripDecided } from '../../game/tripBot';
import { sound } from '../../sound/engine';
import { TRIP_AUTO } from '../trip/fight';
import { guided } from '../trip/guide';
import { load } from '../trip/kit';
import { warmRunFight } from '../trip/plain';
import { runBack } from '../trip/runBack';
import { tripScreen, type TripScreen } from '../trip/ui';
import { autoNext, sparing } from './auto';
import { greatBust } from './parts';
import type { Page, Stage } from './stage';

/** 저절로를 켜 두었는지(기기마다). 강적과 군주는 늘 꺼진 채 시작한다 */
const KEY = 'trek-auto';
const kept = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
const keep = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // 저장소가 막힌 기기에서는 싸움마다 꺼진 채 시작한다
  }
};
/** 한 차례를 짜 보는 횟수. 많을수록 잘한다(24면 몇 ms) */
const TRIES = 24;

/** 전투(2026-12-31). 화면은 동료 원정의 것(trip/ui.ts) 그대로이고, 여기서는 저절로와 별 셋의 얼굴만 더한다. 끝나면 서버의 판을 받아 다음 화면으로 간다 */
export function fightPage(stage: Stage): Page {
  const { trek, shell, signal } = stage;
  const run = trek.r;
  const { absent } = run.fight!;
  const kind = run.road.find((n) => n.id === run.at)?.kind ?? 'fight';
  const back = runBack(run.land, { kind });
  const great = run.team.filter((m) => m.tier >= 3).map((m) => m.id);
  const trip = trek.fight();
  // tripScreen이 제 화면을 만든다. 이것은 창이 치울 자리표다
  const el = document.createElement('i');
  el.hidden = true;

  let on = kind === 'fight' && kept();
  /** 다 이긴 싸움이라 스스로 마친다. 사람이 끄면 이 싸움에서는 다시 켜지 않는다 */
  let sure = false;
  let refused = false;
  let turn = -1;
  let plan: string[] | null = null;
  const button = shell.button('저절로', '저절로 싸우기', () => {
    sound.play('ui_click');
    if (sure) {
      sure = on = false;
      refused = true;
    } else {
      on = !on;
      if (kind === 'fight') keep(on);
    }
    plan = null;
    lit();
    wake();
  });
  button.classList.add('tk-auto');
  const lit = () => button.setAttribute('aria-pressed', `${on || sure}`);
  const wake = () => shell.root.dispatchEvent(new Event(TRIP_AUTO));
  lit();
  /** 내 차례에 할 것 하나. 전투가 한 번 움직일 때마다 묻는다 */
  function auto(): string | null {
    const { rules } = trip;
    const s = trip.state;
    if (!s?.fight || s.phase !== 'fight') return null;
    if (s.fight.turn !== turn) {
      turn = s.fight.turn;
      plan = null;
      if (!on && !sure && !refused && guided('fight') && tripDecided(sparing(rules), s)) {
        sure = true;
        lit();
      }
    }
    if (!on && !sure) return null;
    plan ??= botTurn(sparing(rules), s, TRIES);
    return autoNext(rules, s, plan);
  }

  let screen: TripScreen | null = null;
  let done = false;
  let fresh = !trip.moved;
  /** 결과는 서버가 정한다. 끊겨 있으면 닿을 때까지 기다린다(전투는 서버에 남아 있다) */
  async function settle() {
    if (done) return;
    done = true;
    while (!(await trek.settle(trip))) {
      if (signal.aborted) return;
      await new Promise((r) => setTimeout(r, 1200));
      if (signal.aborted) return;
      // 다시 여는 사이에 전투가 이어져 있으면 그 전투로 돌아간다
      if (trip.state && !trip.over) {
        done = false;
        return;
      }
    }
    if (!signal.aborted) stage.next();
  }
  function draw() {
    if (signal.aborted) return;
    screen?.destroy();
    screen = null;
    if (!trip.state) return void settle();
    done = false;
    turn = -1;
    screen = tripScreen(shell.root, trip, {
      onPlace: () => undefined,
      onGains: () => undefined,
      over: () => void settle(),
      back,
      fresh,
      more: { absent, auto, headroom: true, bustOf: (id) => (great.includes(id) ? greatBust(id) : undefined) },
    });
    // 들어오는 움직임이 지나간 뒤에 스스로 시작한다
    window.setTimeout(() => !signal.aborted && wake(), fresh ? 1500 : 700);
    fresh = false;
    screen.open();
  }
  trip.onReset = draw;
  trip.onLink = (down) => shell.say(down ? '다시 잇는 중' : '');
  const onHide = () => void (document.hidden && trip.flush());
  document.addEventListener('visibilitychange', onHide, { signal });

  return {
    el,
    ready: Promise.all([warmRunFight(back, [...run.front], trip.state?.fight?.foes.map((f) => f.kind) ?? []), ...great.map((id) => load(`${id}-great`))]),
    shown() {
      sound.overlay(kind === 'boss' ? 'trip_lord' : kind === 'elite' ? 'trip_elite' : 'trip_battle', 0.33);
      draw();
    },
    close() {
      button.remove();
      screen?.destroy();
      trip.close();
      shell.say('');
    },
  };
}
