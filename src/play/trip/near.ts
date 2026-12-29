import type { TripVisit } from '../../view3d/scenes/trip-kit';
import { tripShell } from './shell';
import { dropVeil, type Veil } from './veil';
import { stage3D } from './view3d';

/** 가까이에서 보는 두 순간의 창(2026-12-30): 고른 상자와 군주의 문. 글도 단추도 없고 스스로 끝난다. Esc와 뒤로 가기는 바로 끝낸다. */
interface NearHost {
  parent: HTMLElement;
  cover(on: boolean): void;
}

export interface NearChest {
  /** 다 보았거나 닫혔다 */
  readonly over: Promise<void>;
  close(): void;
}
/** may: 서버의 답이 와서 열어도 되는지. gear: 떠오를 장비의 그림 자리 */
export function openNearChest(host: NearHost, visit: Pick<TripVisit, 'land' | 'party' | 'may' | 'gear'>): NearChest {
  const shell = tripShell(host.parent, '보물상자', { cover: host.cover });
  const { modal } = shell;
  modal.box.classList.add('near');
  const close = () => modal.close();
  const stage = stage3D('trip-chest', shell.root, { ...visit, done: close }, { failed: close });
  return {
    over: new Promise((done) =>
      shell.whenClosed(() => {
        stage.close();
        done();
      }),
    ),
    close,
  };
}

/** 처음 본 판의 번호. 그다음 판부터는 짧게 지나간다 */
const SEEN_KEY = 'trip.gate';
const FIRST_MS = 6000;
const AGAIN_MS = 3000;
function lengthOf(run: string) {
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    if (!seen) localStorage.setItem(SEEN_KEY, run);
    return seen && seen !== run ? AGAIN_MS : FIRST_MS;
  } catch {
    return FIRST_MS;
  }
}

const frames = async (n: number) => {
  while (n--) await new Promise(requestAnimationFrame);
};

/** 먹 장막 대신 군주의 문으로 맵과의 사이를 덮는다. lift를 부르면(맵을 다 불러왔으면) 문이 마저 열리고, 다 보았을 때 끝난다 */
export function openGate(host: NearHost, land: string, party: readonly string[], run: string): Veil {
  const shell = tripShell(host.parent, '군주의 문', { cover: host.cover });
  const { modal } = shell;
  modal.box.classList.add('near', 'gate');
  let there = false;
  let covered!: () => void;
  let ended!: () => void;
  const down = new Promise<void>((done) => (covered = done));
  const over = new Promise<void>((done) => (ended = done));
  /** 그릴 수 없거나, 맵이 오기 전에 닫았을 때 이어받는 먹 장막 */
  let spare: Veil | null = null;
  async function instead() {
    if (spare) return;
    spare = dropVeil(host.parent);
    await spare.down;
    covered();
    modal.close();
    if (there) await spare.lift();
    ended();
  }
  async function done() {
    // 맵의 첫 장면은 빛에 잠긴 뒤에서 그린다
    host.cover(false);
    await frames(3);
    modal.box.classList.add('gone');
    setTimeout(() => modal.close(), 360);
  }
  const stage = stage3D('trip-gate', shell.root, { land, party, ms: lengthOf(run), there: () => there, done: () => void done() }, { shown: () => setTimeout(covered, 240), failed: () => void instead() });
  shell.whenClosed(() => {
    stage.close();
    if (spare) return;
    if (!there) return void instead();
    covered();
    ended();
  });
  return {
    down,
    lift: (most) => {
      there = true;
      return spare ? spare.lift(most) : over;
    },
  };
}
