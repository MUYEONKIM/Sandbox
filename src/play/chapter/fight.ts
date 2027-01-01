import '../trek/window.css';
import './window.css';
import { botLast, botNext, chapterTurn } from '../../game/tripBot';
import { tripPlay } from '../../game/tripRules';
import { sound } from '../../sound/engine';
import { footRing } from '../trek/ring';
import { autoNext, sparing } from '../trek/auto';
import { Orders, type FlowHost } from '../trip/flow';
import { warmRunFight } from '../trip/plain';
import { runBack } from '../trip/runBack';
import { tripScreen, type TripScreen } from '../trip/ui';
import { deedOf } from './deeds';
import type { Page, Stage } from './stage';

/** 맨 뒤에 쓸 기술을 눌렀을 때 그 앞을 짜 보는 횟수 */
const LAST_TRIES = 8;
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
  function planned(last?: string) {
    const rules = sparing(trip.rules);
    const s = trip.s;
    if (s.fight!.turn !== turn) {
      turn = s.fight!.turn;
      plan = null;
    }
    // 맨 뒤에 쓸 것을 지금은 쓸 수 없으면 없는 것처럼 짠다
    if (!plan && last && trip.canUse(last.split(':')[1])) plan = botLast(rules, s, last, LAST_TRIES).plan;
    return (plan ??= chapterTurn(rules, s));
  }
  const flow: FlowHost = {
    orders: new Orders(),
    plan: () => planned(),
    next: (last) => autoNext(trip.rules, trip.s, planned(last)),
    resting(soon) {
      const rest = [...planned()];
      // next가 줄에서 꺼내 놓고 아직 쓰지 않은 수도 함께 센다.
      if (soon && soon !== 't') rest.unshift(soon);
      const t = structuredClone(trip.s);
      for (let m = ''; t.phase === 'fight' && (m = botNext(trip.rules, t, rest)) !== 't'; ) tripPlay(trip.rules, t, m);
      return t.phase === 'fight' ? t.party.filter((p) => p.hp > 0 && !p.acted).map((p) => p.id) : [];
    },
    again: (after) => void (plan = after ?? null),
    halted: () => stage.halts.size > 0,
    halt: stage.halt,
    deed: (id) => deedOf(trip.skill(id)),
    last: run.at >= run.fights.length - 1,
  };

  // 새로 앞에 선 사람과 새 판의 기력, 필살기 눈금으로 다시 가린다.
  const { carry } = saga;
  saga.carry = undefined;
  if (carry?.run === run.id && carry.at === run.at) {
    for (const id of carry.ids) if (trip.canUse(id)) flow.orders.press(trip.skill(id).who, id);
  }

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
    if (signal.aborted || saga.leaving) return;
    if (saga.run?.stage === 'break' && flow.orders.size) {
      saga.carry = { run: run.id, at: run.at + 1, ids: flow.orders.ids };
    }
    stage.next();
  }
  function draw() {
    if (signal.aborted) return;
    screen?.destroy();
    screen = null;
    if (!trip.state) return void settle();
    done = false;
    turn = -1;
    const entering = fresh;
    const onPlace = (at: string) => {
      // 그림을 다 받고 기술 칸을 여는 때부터 센다. 앞 이야기나 자리 바꾸기에서 누르던 손이 닿지 않게 한다.
      if (!entering || at !== 'fight') return;
      const app = shell.root.getElementById('app')!;
      app.inert = true;
      window.setTimeout(() => { app.inert = false; }, 600);
    };
    screen = tripScreen(shell.root, trip, { onPlace, onGains: () => undefined, over: () => void settle(), back, fresh, more: { absent, flow, headroom: true } });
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
