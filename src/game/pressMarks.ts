import type Phaser from 'phaser';
import { tileCenter, viewTurn } from '../iso';
import { TodoMarks, type TodoMark } from './todoMarks';
import type { Tile } from './world';

/**
 * 누를 수 있는 것 위의 느낌표(2026-12-30 사용자 "이벤트 있는곳은 느낌표 표시든 해서 사람들이 가서 상호작용을 할 수 있게해라").
 * 무엇에 붙는지는 그것을 맡은 쪽(landmarkEvents/room.ts, sights.ts, plays.ts, cityTransit.ts, GameScene)이 presses로 알리고, 그리기는 todoMarks.ts가 한다.
 * 아직 안 해 본 것은 금색으로 통통 뛰고, 해 본 것은 작고 옅게 멈춰 있다. 느낌표를 누르면 그것을 누른 것과 같다.
 */
export interface Press extends Tile {
  /** 해 본 것을 기억하는 이름. 맵을 통틀어 하나뿐이다 */
  id: string;
  /** 칸 바닥에서 느낌표 아래 끝까지(px). 땅의 높이까지 더해서 준다 */
  lift: number;
  /** 서버가 해 본 것을 아는 일(명소의 사건)과 한 번 쓰면 없어지는 것. 없으면 이 브라우저의 기억을 본다 */
  seen?: boolean;
  /** 다른 안내가 있어도 또렷이 표시할 사람 */
  attention?: boolean;
  /** 하던 이야기의 다음 자리(storyGuide.ts): 이것이 있는 동안 다른 느낌표는 모두 옅다. 바닥의 빛이 깔리는 칸이다 */
  next?: Tile & { lift: number };
  /** 가서 설 칸. 없으면 그 자리 */
  foot?: Tile;
  press(): void;
}

const KEY = 'iso-pressed';
const pressed = new Set<string>(read());

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** 해 보았다: 그 느낌표는 이 브라우저에서 옅어진다 */
export function markPressed(id: string) {
  if (pressed.has(id)) return;
  pressed.add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...pressed]));
  } catch {
    /* 저장 공간이 없어도 접속한 동안은 이어진다 */
  }
}

/** 붙일 것을 다시 묻는 간격(ms) */
const LOOK_MS = 400;
/** 손가락으로 누르는 넓이의 절반(화면 px). 마우스는 그 절반이다 */
const REACH = 26;
/** 이보다 가까우면 뒤에 놓인 것을 한 칸 올린다(월드 px) */
const WIDE = 13;
const TALL = 20;

export class PressMarks {
  private readonly marks: TodoMarks;
  private list: Press[] = [];
  private nextAt = 0;
  private known = '';
  /** 아직 안 해 본 것들의 칸(미니맵의 금색 점)과, 그것이 바뀐 횟수 */
  fresh: Tile[] = [];
  epoch = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly sources: () => Press[],
    /** 서 있는 내 몸과 이름표의 자리(월드 px). 걷는 동안은 null */
    private readonly name: () => { x: number; top: number; bottom: number; half: number } | null = () => null,
  ) {
    this.marks = new TodoMarks(scene, 'bang');
  }

  update(time: number) {
    if (time < this.nextAt) return;
    this.nextAt = time + LOOK_MS;
    this.list = this.sources();
    const placed: { x: number; y: number }[] = [];
    const name = this.name();
    const guided = this.list.some((p) => p.next);
    const marks = this.list.map(({ id, x, y, lift, seen, attention, next }): TodoMark => {
      const at = tileCenter(x, y);
      let up = Math.round(lift);
      while (placed.some((p) => Math.abs(p.x - at.x) < WIDE && Math.abs(p.y - (at.y - up)) < TALL)) up += 6;
      // 앞에 서면 내 이름이 느낌표를 덮거나 느낌표가 얼굴을 덮는다: 이름 바로 위로 올린다.
      if (name && Math.abs(at.x - name.x) < name.half + WIDE / 2 && at.y - up > name.top && at.y - up - TALL < name.bottom) up = Math.ceil(at.y - name.top) + 2;
      placed.push({ x: at.x, y: at.y - up });
      if (next) return { id, x, y, lift: up, bang: 'next', glow: next };
      return { id, x, y, lift: up, bang: (guided && !attention) || (seen ?? pressed.has(id)) ? 'seen' : 'new' };
    });
    this.marks.set(marks);
    const fresh = marks.filter((m) => m.bang === 'new' || m.bang === 'next');
    const known = fresh.map((m) => m.id).join() + viewTurn();
    if (known === this.known) return;
    this.known = known;
    this.fresh = fresh.map(({ x, y }) => ({ x: Math.floor(x), y: Math.floor(y) }));
    this.epoch++;
  }

  /** 다음 프레임에 바로 다시 묻는다 */
  soon() {
    this.nextAt = 0;
  }

  /** 월드 좌표에 있는 느낌표의 것. 손가락이면 넓게 본다 */
  at(wx: number, wy: number, touch: boolean): Press | undefined {
    const id = this.marks.at(wx, wy, (touch ? REACH : REACH / 2) / this.scene.cameras.main.zoom);
    return id === null ? undefined : this.list.find((p) => p.id === id);
  }

  /** 위쪽 한 줄의 아래 끝과 아래 큰 단추의 네모(화면 px)를 알린다: 다음 자리의 화살표가 비켜 선다 */
  avoid(line: number, block: TodoMarks['block']) {
    this.marks.under(line);
    this.marks.block = block;
  }

  /** 다음 자리의 화살표 끝이 서는 높이(화면 px) */
  stand(x: number, head: number, foot: number) {
    return this.marks.stand(x, head, foot);
  }

  /** 인터페이스를 숨기면 함께 숨는다 */
  show(on: boolean) {
    this.marks.show(on);
  }

  /** 맵을 떠난다 */
  clear() {
    this.list = [];
    this.fresh = [];
    this.known = '';
    this.nextAt = 0;
    this.marks.set([]);
  }
}
