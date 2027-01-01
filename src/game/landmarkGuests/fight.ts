import '../../play/trek/window.css';
import { TRIP_AUTO } from '../../play/trip/fight';
import { botNext, botTurn } from '../tripBot';
import { closeOnBack } from '../../view3d/look';
import { sound } from '../../sound/engine';
import { calledName, guestName } from './route';
import { journeyFight, journeyMoves, type JourneyFight, type JourneyStep } from '../../net/guestJourney';
import { TripError } from '../../net/trip';
import { fightWindow, warmRunFight, type PlainWindowHost } from '../../play/trip/plain';
import { TripRun } from '../../play/trip/run';
import { runBack } from '../../play/trip/runBack';

export async function battle(host: PlainWindowHost, key: JourneyStep, alive: () => boolean, resume: JourneyFight | null) {
  const fight = resume ?? await journeyFight(key);
  if (!fight || !alive()) return null;
  const { land, rules, absent } = fight;
  // 전투의 이름도 이야기에서 밝힌 만큼만 보인다. 띄어쓴 호칭은 마지막 낱말만 남지 않게 붙여 둔다.
  if (guestName(key) === '???' && rules.heroes[key.id]) rules.heroes[key.id].name = calledName(key).replaceAll(' ', '\u00a0');
  let row = fight.row;
  const words = { tones: {}, lines: {}, events: {}, tales: {} };
  const book = () => ({ rules, words, run: row.status === 'on' ? row : null, teams: [] });
  const run = TripRun.along(book(), land, {
    async send(id, count, picks) {
      const next = await journeyMoves(id, count, picks);
      if (!next) throw new TripError('failed');
      return row = next;
    },
    open: async () => book(),
  });
  const back = runBack(land, { kind: 'fight' });
  await warmRunFight(back, row.state.party.filter(p => p.id !== absent).map(p => p.id), row.state.fight?.foes.map(f => f.kind) ?? []);
  if (!alive()) return null;
  sound.needTrip();
  return new Promise<boolean | null>(resolve => {
    fightWindow(host, run, back, !run.moved, async () => {
      await run.flush();
      if (row.status === 'on') return null;
      return () => resolve(row.status === 'won');
    }, 'plains', {
      absent, back: closeOnBack, closed: () => resolve(null),
      auto(shell) {
        let on = false, turn = -1;
        let plan: string[] = [];
        const button = shell.button('저절로', '저절로 싸우기', () => {
          on = !on;
          turn = -1;
          button.setAttribute('aria-pressed', String(on));
          shell.root.dispatchEvent(new Event(TRIP_AUTO));
        });
        button.classList.add('tk-auto');
        return () => {
          const s = run.state;
          if (!on || !s?.fight || s.phase !== 'fight') return null;
          if (turn !== s.fight.turn) {
            turn = s.fight.turn;
            plan = botTurn(run.rules, s, 6);
          }
          return botNext(run.rules, s, plan);
        };
      },
    });
  });
}
