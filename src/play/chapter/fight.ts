import '../trek/window.css';
import './window.css';
import { botTurn } from '../../game/tripBot';
import { sound } from '../../sound/engine';
import { footRing } from '../trek/ring';
import { autoNext, sparing } from '../trek/auto';
import { Orders, type FlowHost } from '../trip/flow';
import { warmRunFight } from '../trip/plain';
import { runBack } from '../trip/runBack';
import { tripScreen, type TripScreen } from '../trip/ui';
import { deedOf } from './deeds';
import type { Page, Stage } from './stage';

/** 한 차례를 짜 보는 횟수. 균형을 잰 보통 봇과 같다 */
const TRIES = 8;
const GATHER_MS = 7000;

/** 에피소드의 싸움 하나(2026-12-31). 화면은 동료 원정의 것(trip/ui.ts) 그대로이고, 누르지 않아도 스스로 이어진다(trip/flow.ts). 끝나면 서버의 판을 받아 다음 화면으로 간다 */
export function fightPage(stage: Stage): Page {
  const { saga, shell, signal } = stage;
  const run = saga.r;
  const { absent } = run.fight!;
  const back = runBack(run.region, { kind: run.at === run.fights.length - 1 ? run.kind : 'fight' });
  const trip = saga.fight();
  // tripScreen이 제 화면을 만든다. 이것은 창이 치울 자리표다
  const el = document.createElement('i');
  el.hidden = true;

  // 차례를 마칠 때 한 번에 보낸다: 한 사람의 틈이 길어져 하나씩 보내면 부름이 네 배가 된다
  trip.gather = GATHER_MS;
  let turn = -1;
  let plan: string[] | null = null;
  /** 싸움은 늘 스스로 이어진다. 사람이 누르지 않으면 균형을 잰 보통 봇과 같은 것을 한다 */
  const flow: FlowHost = {
    orders: new Orders(),
    next() {
      const { rules } = trip;
      const s = trip.s;
      if (s.fight!.turn !== turn) {
        turn = s.fight!.turn;
        plan = null;
      }
      plan ??= botTurn(sparing(rules), s, TRIES);
      return autoNext(rules, s, plan);
    },
    again: () => void (plan = null),
    halted: () => stage.halts.size > 0,
    halt: stage.halt,
    deed: (id) => deedOf(trip.skill(id)),
    last: run.at >= run.fights.length - 1,
  };

  let screen: TripScreen | null = null;
  let done = false;
  let fresh = !trip.moved;
  /** 결과는 서버가 정한다. 끊겨 있으면 닿을 때까지 기다린다(전투는 서버에 남아 있다) */
  async function settle() {
    if (done) return;
    done = true;
    while (!(await saga.settle(trip))) {
      if (signal.aborted) return;
      await new Promise((r) => setTimeout(r, 1200));
      if (signal.aborted) return;
      // 다시 여는 사이에 전투가 이어져 있으면 그 전투로 돌아간다
      if (trip.state && !trip.over) {
        done = false;
        return;
      }
    }
    if (!signal.aborted && !saga.leaving) stage.next();
  }
  function draw() {
    if (signal.aborted) return;
    screen?.destroy();
    screen = null;
    if (!trip.state) return void settle();
    done = false;
    turn = -1;
    screen = tripScreen(shell.root, trip, { onPlace: () => undefined, onGains: () => undefined, over: () => void settle(), back, fresh, more: { absent, flow, headroom: true } });
    fresh = false;
    screen.open();
  }
  trip.onReset = draw;
  trip.onLink = (down) => shell.say(down ? '다시 잇는 중' : '');
  const onHide = () => void (document.hidden && trip.flush());
  document.addEventListener('visibilitychange', onHide, { signal });

  return {
    el,
    ready: Promise.all([footRing().then((url) => (shell.root.host as HTMLElement).style.setProperty('--tk-ring', url)), warmRunFight(back, [...run.front], trip.state?.fight?.foes.map((f) => f.kind) ?? [])]),
    shown() {
      const lord = run.at === run.fights.length - 1;
      sound.overlay(lord && run.kind === 'boss' ? 'trip_lord' : lord && run.kind === 'elite' ? 'trip_elite' : 'trip_battle', 0.33);
      draw();
    },
    close() {
      screen?.destroy();
      trip.close();
      shell.say('');
    },
  };
}
