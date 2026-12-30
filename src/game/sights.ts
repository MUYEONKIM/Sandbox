import { gridToWorld } from '../iso';
import { openPictures } from '../ui/pictures';
import { ROOM_AT, isCityRoom } from './cityRooms';
import { experience } from './experience';
import { VIEW3D_ON } from '../view3d/on';
import { loadSoon } from '../view3d/look';
import { markPressed, type Press } from './pressMarks';
import { ARTS_SIGHTS } from './sights/arts';
import { DOWN_SCOPES, DOWN_SIGHTS } from './sights/down';
import { RIVER_SIGHTS } from './sights/river';
import { HOMES_SIGHTS } from './sights/homes';
import { TOWER_SIGHTS } from './sights/tower';

/**
 * 볼거리(2026-12-25): 맵이나 방의 한 칸 물건(망원경, 전시 그림) 옆에서 F(휴대폰은 누르기)를 하면 그림 넘기는 화면(ui/pictures.ts)이 뜬다.
 * 자료는 sights/<곳>.ts에 맵 이름별로 적고 아래 SIGHTS에 한 줄 넣는다. 방(cityRooms)의 칸은 방 안쪽 (0, 0)부터 센다.
 * 물건 그림은 맵 소품이나 방 소품으로 따로 놓는다. 여기는 누르는 자리와 보여 줄 그림만 안다.
 */
export interface Sight {
  /** 바뀌지 않는 짧은 영문 이름. 열어 보았을 때 experience(id)에 넘긴다(game/experience.ts). 모든 맵을 통틀어 하나뿐이어야 한다. */
  id: string;
  /** 칸 위에 뜨는 이름표 */
  name: string;
  x: number;
  y: number;
  /** 그림들: 낮 그림과 밤 그림(없으면 낮 그림)의 주소(public/ 아래) */
  pictures: readonly { day: string; night?: string }[];
  /** 처음 보이는 그림 */
  start?: number;
  /** 그림마다의 제목(미술관). 없으면 창 제목은 name 그대로다 */
  titles?: readonly string[];
}

const SIGHTS: Readonly<Record<string, readonly Sight[]>> = { ...TOWER_SIGHTS, ...HOMES_SIGHTS, ...ARTS_SIGHTS, ...DOWN_SIGHTS, ...RIVER_SIGHTS };

interface Tile {
  x: number;
  y: number;
}

export interface SightHost {
  here(): Tile;
  lift(x: number, y: number): number;
  isWalkable(x: number, y: number): boolean;
  walkTo(tile: Tile): void;
  sign(name: string, x: number, y: number, up: number): void;
  night(): boolean;
  cover(on: boolean): void;
  now(): number;
  root(): HTMLElement;
}

/** 물건 그림에서 누르기를 받는 폭의 절반과 높이(px) */
const HALF = 12;
const TALL = 44;

const NEXT = [[0, 1], [1, 0], [-1, 0], [0, -1]] as const;

export class Sights {
  private list: Sight[] = [];
  private goal: Sight | null = null;
  /** 열어 둔 그림 화면: 맵을 떠나면 닫는다 */
  private shown: { close(): void; readonly isOpen: boolean } | null = null;

  constructor(private readonly host: SightHost) {}

  enter(map: string) {
    this.goal = null;
    const shift = isCityRoom(map) ? ROOM_AT : 0;
    this.list = (SIGHTS[map] ?? []).map((s) => ({ ...s, x: s.x + shift, y: s.y + shift }));
    for (const s of this.list) this.host.sign(s.name, s.x + 0.5, s.y + 0.5, 46);
  }

  leave() {
    if (this.shown?.isOpen) this.shown.close();
    this.shown = null;
    this.list = [];
    this.goal = null;
  }

  private beside(tile: Tile) {
    return this.list.find((s) => Math.abs(tile.x - s.x) <= 1 && Math.abs(tile.y - s.y) <= 1);
  }

  /** 이 칸에서 F로 열 볼거리의 칸(없으면 undefined). GameScene이 사람과의 거리와 견준다. */
  near(tile: Tile): Tile | undefined {
    return this.beside(tile);
  }

  /** 두 칸 안에 있는 망원경이 여는 장면(미리 받아 두려고 묻는다) */
  nearScope(tile: Tile) {
    const near = this.list.find(s => isScope(s) && Math.max(Math.abs(tile.x - s.x), Math.abs(tile.y - s.y)) <= 2);
    return near && (isRoof(near) ? 'roof-scope' as const : 'city-scope' as const);
  }

  /** 느낌표를 붙일 곳(pressMarks.ts): 이름표 위 */
  presses(): Press[] {
    return this.list.map((s) => ({ id: s.id, x: s.x, y: s.y, lift: this.host.lift(s.x, s.y) + 60, press: () => void this.tap(s, NaN, NaN) }));
  }

  /** 지금 F를 누르면 하는 일의 이름(GameScene.nextUse) */
  hint(): string | undefined {
    const sight = this.beside(this.host.here());
    return sight && `보기 · ${sight.name}`;
  }

  /** F: 볼거리 옆이면 연다. 열었으면 true */
  key() {
    const sight = this.beside(this.host.here());
    if (sight) this.open(sight);
    return sight !== undefined;
  }

  /** 휴대폰에서 칸이나 물건 그림을 눌렀다: 옆에 있으면 바로, 아니면 옆 칸까지 걸어가서 연다. 받았으면 true */
  tap(cell: Tile, wx: number, wy: number) {
    this.goal = null;
    const onArt = (s: Sight) => {
      const at = gridToWorld(s.x + 0.5, s.y + 0.5);
      const foot = at.y - this.host.lift(s.x, s.y);
      return Math.abs(wx - at.x) <= HALF && wy <= foot + 8 && wy >= foot - TALL;
    };
    const sight = this.list.find((s) => (s.x === cell.x && s.y === cell.y) || onArt(s));
    if (!sight) return false;
    if (this.beside(this.host.here()) === sight) {
      this.open(sight);
      return true;
    }
    const step = NEXT.find(([dx, dy]) => this.host.isWalkable(sight.x + dx, sight.y + dy));
    if (!step) return false;
    this.goal = sight;
    this.host.walkTo({ x: sight.x + step[0], y: sight.y + step[1] });
    return true;
  }

  /** 걷다가 멈춘 칸: 눌러서 걸어온 볼거리 옆이면 연다. */
  arrived(tile: Tile) {
    const goal = this.goal;
    this.goal = null;
    if (goal && this.beside(tile) === goal) this.open(goal);
  }

  private open(sight: Sight) {
    markPressed(sight.id);
    const night = this.host.night();
    const flat = () =>
      openPictures(
        this.host.root(),
        sight.name,
        sight.pictures.map((p) => `${import.meta.env.BASE_URL}${(night && p.night) || p.day}`),
        sight.start ?? 0,
        sight.titles,
      );
    if (VIEW3D_ON && (isScope(sight) || sight.id.startsWith('arts-gallery-'))) {
      const here = this.list;
      const { x, y } = this.host.here();
      // 받는 사이에 다른 칸으로 걸어갔으면 열지 않는다.
      const still = () => this.list === here && !this.shown?.isOpen && this.host.here().x === x && this.host.here().y === y;
      const id = isRoof(sight) ? 'roof-scope' : isScope(sight) ? 'city-scope' : 'gallery';
      void Promise.all([import('../view3d/artsVisit'), loadSoon(id)])
        .then(([{ visit }]) => {
          if (!still()) return;
          this.shown = visit(this.host.root(), id,
            { work: isRoof(sight) ? DOWN_SCOPES.indexOf(sight.id) : sight.start, low: sight.id === 'homes-lookout', now: this.host.now }, this.host.cover, flat);
        })
        .catch(() => {
          if (still()) this.shown = flat();
        });
    } else this.shown = flat();
    experience(sight.id);
  }
}

function isScope(sight: Sight) {
  return isRoof(sight) || sight.id === 'homes-lookout' || /^tower-(scope|deck)-/.test(sight.id);
}

/** 번화가의 셋(백화점 옥상 망원경, 시계탑 꼭대기 창)은 옥상 장면을 쓴다. */
function isRoof(sight: Sight) {
  return DOWN_SCOPES.includes(sight.id);
}
