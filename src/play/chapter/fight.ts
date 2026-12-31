import '../trek/window.css';
import './window.css';
import { botTurn, tripDecided } from '../../game/tripBot';
import { sound } from '../../sound/engine';
import { footRing, spinRing } from '../trek/ring';
import { autoNext, sparing } from '../trek/auto';
import { TRIP_AUTO } from '../trip/fight';
import { guided } from '../trip/guide';
import { warmRunFight } from '../trip/plain';
import { runBack } from '../trip/runBack';
import { tripScreen, type TripScreen } from '../trip/ui';
import { calm, type Page, type Stage } from './stage';

/** 저절로를 켜 두었는지(기기마다). 강적과 군주는 늘 꺼진 채 시작한다 */
const KEY = 'chapter-auto';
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
/** 한 차례를 짜 보는 횟수. 균형을 잰 보통 봇과 같다 */
const TRIES = 8;

/** 에피소드의 싸움 하나(2026-12-31). 화면은 동료 원정의 것(trip/ui.ts) 그대로이고, 저절로와 몇 번째 싸움인지만 더한다. 끝나면 서버의 판을 받아 다음 화면으로 간다 */
export function fightPage(stage: Stage): Page {
  const { saga, shell, signal } = stage;
  const run = saga.r;
  const { absent } = run.fight!;
  const plain = run.kind === 'fight';
  const back = runBack(run.region, { kind: run.at === run.fights.length - 1 ? run.kind : 'fight' });
  const trip = saga.fight();
  // tripScreen이 제 화면을 만든다. 이것은 창이 치울 자리표다
  const el = document.createElement('i');
  el.hidden = true;

  let on = plain && kept();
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
      if (plain) keep(on);
    }
    plan = null;
    lit();
    wake();
  });
  button.classList.add('tk-auto');
  void spinRing().then((url) => button.style.setProperty('--tk-spin', url));
  const count = document.createElement('b');
  count.className = 'ch-nth';
  count.textContent = `${run.at + 1} / ${run.fights.length}`;
  count.setAttribute('aria-label', `싸움 ${run.fights.length}번 가운데 ${run.at + 1}번째`);
  button.after(count);
  let word = '';
  const lit = () => {
    const now = sure ? '마무리 중' : on ? '저절로 중' : '저절로';
    if (now === word) return;
    word = now;
    button.setAttribute('aria-pressed', `${on || sure}`);
    button.innerHTML = `<span>${now}</span>${on || sure ? '<i class="tk-spin" aria-hidden="true"></i>' : ''}`;
  };
  const wake = () => shell.root.dispatchEvent(new Event(TRIP_AUTO));
  lit();
  /** 내 차례에 할 것 하나. 전투가 한 번 움직일 때마다 묻는다 */
  function auto(): string | null {
    const { rules } = trip;
    const s = trip.state;
    if (saga.leaving || !s?.fight || s.phase !== 'fight') return null;
    if (s.fight.turn !== turn) {
      turn = s.fight.turn;
      plan = null;
      if (!on && !sure && !refused && turn > 1 && guided('fight') && tripDecided(sparing(rules), s)) {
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
    screen = tripScreen(shell.root, trip, { onPlace: () => undefined, onGains: () => undefined, over: () => void settle(), back, fresh, more: { absent, auto, headroom: true } });
    // 들어오는 움직임이 지나간 뒤에 스스로 시작한다
    window.setTimeout(() => {
      if (signal.aborted) return;
      wake();
      // 켜 두고 온 사람에게 강적과 군주 앞에서는 꺼져 있음을 보인다
      if (!plain && kept() && !on && !calm()) button.animate([{ scale: 1 }, { scale: 1.4, offset: 0.35 }, { scale: 0.94, offset: 0.7 }, { scale: 1 }], { duration: 620, easing: 'ease-out' });
    }, fresh ? 1500 : 700);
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
      button.remove();
      count.remove();
      screen?.destroy();
      trip.close();
      shell.say('');
    },
  };
}
