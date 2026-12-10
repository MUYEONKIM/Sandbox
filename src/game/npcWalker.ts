import type Phaser from 'phaser';
import { depthOf, gridToWorld, keepDepth, stepDepth, viewDir } from '../iso';
import type { NameTags } from '../ui/nametags';
import { PROP_SEATS, type PropSeat } from './campfire';
import { composeLook, LOOK_POSES, LOOK_SHEET, LOOK_STAND, lookBody, sheetSpot, type LookPose, type LookStandFrame } from './look';
import { NPC_TALK_RANGE, npcBubbleMs } from './npcs';
import { findPath } from './path';
import { PASSER_LANES, PASSER_LOOKS, passerFrameId, passerLeg } from './passers';
import { RESIDENTS, residentLook, type ResidentSpec } from './residents';
import { HOME_GATES, isRoomMap, PLACE_DOORS, ROOM_DOORS, residentLeg, residentRoomLeg, type Endpoint, type ResidentLeg, type RoomMap } from './residentSchedule';
import type { Tile, World } from './world';

/**
 * 시작마을을 걷는 신규 주민(2026-12-11 NPC 생활 2단계 2-2, 구현 계획 CLAUDE_IMPLEMENTATION_PLAN.md, 피드백 F-06 F-14 F-17).
 * 자리와 걸음은 residentSchedule.ts가 시각으로 정한다(누구 화면에서나 같은 때 같은 칸). 여기서는 그 일정을 그림으로 옮긴다.
 * - 걷는 주민은 칸을 막지 않는다(F-06). 블록은 피해서 걷고, 블록을 길에 놓으면 그 걸음을 다시 찾는다. 서는 자리가 막히면 가장 가까운 빈칸에 선다.
 * - 한 칸 0.4초, 칸마다 걷기 두 장. 마을을 떠나는 걸음이 길면 55초 안에 끝나게 빨리 걷는다(일정의 1분 셈).
 * - 렌더링(F-14): 깊이는 걸음마다 한 번, 화면(여유 64px) 밖이면 숨기고 장도 고르지 않는다. 이름표는 자리가 바뀔 때만 쓴다. 길찾기는 한 프레임에 하나.
 *   그림은 13명을 한 장(288 × 80 × 13)에 합쳐 처음 마을에 들어올 때 한 번 올리고 게임 동안 둔다(장마다 따로 올리면 올릴 때마다 멈칫해서).
 *   그림자는 없다(직업 NPC·떠난 친구와 같음). 반투명 처리는 하지 않는다(F-17).
 * - 말 걸기는 인사 한 줄(2단계). 나를 3초 돌아본다.
 * - 다른 맵(2b): 카페·상점·대장간·농협·성형외과·도박장·노동청·증권거래소·낚시터·캠프파이어 안에서도 같은 규칙으로 그린다(residentRoomLeg).
 *   그 맵 문 칸에서 나타나고 문 칸으로 사라진다. 캠프파이어는 통나무 자리에 앉는다.
 * - 행인(2c, passers.ts): 시작마을에서만 여섯 줄을 같은 코드로 그린다. 이름표가 없고(말을 걸 때만 말풍선 자리를 잠깐 만든다), 겉모습은 나올 때마다 일정이 정한다.
 */

const STEP_MS = 400;
const MAX_WALK_MS = 55_000;
const VIEW_MARGIN = 64;
const IDLE_FRAME_MS = 500;
const LOOK_BACK_MS = 3000;
const FOOT_Y = 39;
const BODY_H = 40;
const BODY_W = 22;
/** 이름표 높이(GameScene HEAD_HEIGHT와 같음) */
const HEAD_HEIGHT = 40;
/** 2단계 인사(01_v2 '2단계 신규 주민은 안전 인사 1줄') */
export const RESIDENT_GREETING = '안녕하세요.';
/** 시작마을에서 닿을 수 있는 칸을 셀 때 시작점(리스폰). 다른 맵은 문 앞 칸이다. */
const PLAINS_HUB = { x: 19, y: 24 };

const IDLE: Record<'f' | 'b', readonly LookStandFrame[]> = { f: ['f-idle0', 'f-idle1'], b: ['b-idle0', 'b-idle1'] };
const WALK: Record<'f' | 'b', readonly LookStandFrame[]> = { f: ['f-walk0', 'f-walk1', 'f-walk2', 'f-walk3'], b: ['b-walk0', 'b-walk1', 'b-walk2', 'b-walk3'] };
/** 주민 13명과 행인 겉모습 8가지 그림 한 장(장 이름 `<주민 id 또는 passer_n>:<장 이름>`) */
const ATLAS = 'residents-look';

function ensureAtlas(scene: Phaser.Scene) {
  if (scene.textures.exists(ATLAS)) return;
  const body = lookBody();
  const rows: { id: string; look: ResidentSpec['look'] }[] = [
    ...RESIDENTS.map((spec) => ({ id: spec.id, look: spec.look })),
    ...PASSER_LOOKS.map((look, i) => ({ id: passerFrameId(i), look })),
  ];
  const canvas = document.createElement('canvas');
  canvas.width = LOOK_SHEET.w;
  canvas.height = LOOK_SHEET.h * rows.length;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((row, i) => ctx.drawImage(composeLook(residentLook(row, body), body), 0, i * LOOK_SHEET.h));
  const texture = scene.textures.addCanvas(ATLAS, canvas)!;
  rows.forEach((row, i) => {
    for (const frame of [...LOOK_STAND, ...LOOK_POSES]) {
      const spot = sheetSpot(frame);
      const f = body.frames[frame];
      texture.add(`${row.id}:${frame}`, 0, spot.x, i * LOOK_SHEET.h + spot.y, f.w, f.h);
    }
  });
}

const AROUND = [
  [0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1],
] as const;

class Walker {
  readonly tag: string;
  image: Phaser.GameObjects.Image | null = null;
  /** 그림 한 장 안 이 주민 장 이름 앞머리(행인은 나올 때마다 겉모습에 따라 바뀐다) */
  fp: string;
  leg: ResidentLeg | null = null;
  /** 지금 걸음의 길(첫 칸 = 떠나는 칸)과 그 길을 찾은 때의 key(일정·맵 버전) */
  path: Tile[] | null = null;
  pathKey = '';
  stepMs = STEP_MS;
  /** 머무는 칸(막힘을 피한 칸)과 그 key */
  stay: Tile | null = null;
  stayKey = '';
  // 그린 상태(바뀔 때만 고침)
  shown = false;
  frame = '';
  flip = false;
  back = false;
  alpha = 1;
  x = NaN;
  y = NaN;
  depthKey = '';
  posture: 'stand' | 'sit' = 'stand';
  /** 보는 월드 방향 */
  dir = { dx: 0, dy: 1 };
  /** 지금 칸(말 걸기 범위) */
  tile: Tile = { x: 0, y: 0 };
  /** 이 때까지 이 칸을 본다(말 걸면) */
  lookAt: Tile | null = null;
  lookUntil = 0;
  tagX = NaN;
  tagY = NaN;
  tagShown = true;
  /** 문으로 드나드는 중인 문 칸 key(문 여닫기) */
  door = '';
  /** 행인 말풍선이 떠 있는 끝 시각(장면 시각). 행인은 이름표가 없어 말할 때만 자리를 만든다. 0이면 없음 */
  talkUntil = 0;

  /** 주민이면 spec, 행인이면 lane(0~5) */
  constructor(
    readonly spec: ResidentSpec | null,
    readonly lane = -1,
  ) {
    this.tag = spec ? `res:${spec.id}` : `pas:${lane}`;
    this.fp = spec ? `${spec.id}:` : `${passerFrameId(0)}:`;
  }

  /** 이름표 이름(행인은 없음) */
  get name() {
    return this.spec?.name ?? null;
  }
}

export class ResidentCrew {
  private readonly walkers = [...RESIDENTS.map((spec) => new Walker(spec)), ...Array.from({ length: PASSER_LANES }, (_, lane) => new Walker(null, lane))];
  /** 이 맵에 그리는 사람(시작마을은 주민과 행인, 다른 맵은 주민만) */
  private list: Walker[] = [];
  private active = false;
  /** 주민을 그리는 맵(plains 또는 다른 맵 RoomMap) */
  private mapId: 'plains' | RoomMap = 'plains';
  private hub: Tile = PLAINS_HUB;
  private version = -1;
  private reach: Uint8Array | null = null;
  /** 주민이 드나드는 문 칸 key(x,y). 비어 있으면 문 여닫기 검사를 건너뛴다. */
  readonly doors = new Set<string>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tags: NameTags,
    private readonly world: () => World,
    /** 서버 시각(ms) */
    private readonly clock: () => number,
    /** 그 칸 통나무 자리에 누가(나, 다른 사람, 떠난 친구) 앉아 있는지 */
    private readonly seatBusy: (x: number, y: number) => boolean,
  ) {}

  /** 맵을 올린 뒤: 시작마을이나 주민이 가는 다른 맵이면 주민을 둔다(그림은 화면에 들 때 만든다). */
  show(mapId: string) {
    this.clear();
    if (mapId !== 'plains' && !isRoomMap(mapId)) return;
    this.mapId = mapId;
    this.hub = mapId === 'plains' ? PLAINS_HUB : ROOM_DOORS[mapId].front;
    this.list = mapId === 'plains' ? this.walkers : this.walkers.filter((w) => w.spec);
    this.active = true;
    this.version = -1;
    ensureAtlas(this.scene);
  }

  clear() {
    this.active = false;
    this.doors.clear();
    for (const w of this.walkers) {
      if (w.image) w.image.destroy();
      this.tags.remove(w.tag);
      w.image = null;
      w.leg = null;
      w.path = null;
      w.pathKey = '';
      w.stay = null;
      w.stayKey = '';
      w.shown = false;
      w.frame = '';
      w.depthKey = '';
      w.x = w.y = NaN;
      w.tagX = w.tagY = NaN;
      w.tagShown = true;
      w.door = '';
      w.talkUntil = 0;
      w.lookAt = null;
    }
    this.list = [];
  }

  /** 화면 회전(Q/E) 뒤: 자리·깊이·좌우를 다시 고른다. */
  relayout() {
    for (const w of this.walkers) {
      w.x = w.y = NaN;
      w.depthKey = '';
      w.frame = '';
    }
  }

  get all() {
    return this.active ? this.list.filter((w) => w.shown) : [];
  }

  /** 매 프레임: 일정을 칸으로 옮기고 보이는 주민만 그린다. */
  update(time: number, view: Phaser.Geom.Rectangle) {
    if (!this.active) return;
    const world = this.world();
    if (world.version !== this.version) {
      this.version = world.version;
      this.reach = null;
    }
    const now = this.clock();
    let pathBudget = 1;
    this.doors.clear();
    for (const w of this.list) {
      if (!w.leg || now >= w.leg.end || now < w.leg.start) {
        w.leg = this.legOf(w, now);
        w.path = null;
        w.pathKey = '';
      }
      const leg = w.leg;
      if (!leg) {
        this.hide(w);
        continue;
      }
      const to = leg.to;
      const from = leg.from;
      const toIn = to.kind === 'spot' || to.kind === 'seat';
      const fromIn = from !== null && (from.kind === 'spot' || from.kind === 'seat');
      const elapsed = now - leg.start;
      // 걸음이 없거나 끝났으면 머무는 자리(마을 밖이면 숨김)
      if (!from || from.key === to.key || elapsed >= MAX_WALK_MS + STEP_MS || (!toIn && !fromIn)) {
        if (toIn) this.drawStay(w, to, time, view);
        else this.hide(w);
        continue;
      }
      // 걸음: 길이 없으면 찾는다(한 프레임에 하나). 못 찾은 프레임에는 그대로 둔다.
      const key = `${leg.start}:${from.key}>${to.key}@${this.version}`;
      if (w.pathKey !== key) {
        if (pathBudget <= 0) {
          if (!w.shown) continue;
          if (w.image && w.frame.includes('walk')) this.setFrame(w, IDLE[w.back ? 'b' : 'f'][0]);
          continue;
        }
        pathBudget--;
        const a = this.cellOf(from, world);
        const b = this.cellOf(to, world);
        w.path = [a, ...findPath(world, a, b)];
        // 문은 벽 칸이라 길이 문 앞 칸에서 끝난다: 마지막 한 걸음은 문 칸으로 걸어 들어가며 흐려진다(나올 때는 문 칸에서 시작).
        const last = w.path[w.path.length - 1];
        if (to.kind === 'door' && (last.x !== b.x || last.y !== b.y)) w.path.push(b);
        w.pathKey = key;
        const steps = w.path.length - 1;
        w.stepMs = steps > 0 ? Math.min(STEP_MS, MAX_WALK_MS / steps) : STEP_MS;
      }
      const path = w.path!;
      const steps = path.length - 1;
      const i = Math.floor(elapsed / w.stepMs);
      if (i >= steps) {
        if (!toIn) this.hide(w);
        else this.drawStay(w, to, time, view);
        continue;
      }
      const t = (elapsed - i * w.stepMs) / w.stepMs;
      const p = path[i];
      const q = path[i + 1];
      let alpha = 1;
      if (!fromIn && i === 0) alpha = t;
      if (!toIn && i === steps - 1) alpha = 1 - t;
      if ((!fromIn && i <= 1 && from.kind === 'door') || (!toIn && i >= steps - 2 && to.kind === 'door')) {
        const d = from.kind === 'door' && i <= 1 ? this.doorCell(from) : to.kind === 'door' ? this.doorCell(to) : undefined;
        if (d) this.doors.add(`${d.x},${d.y}`);
      }
      w.tile = t < 0.5 ? p : q;
      w.dir = { dx: Math.sign(q.x - p.x), dy: Math.sign(q.y - p.y) };
      const gx = p.x + (q.x - p.x) * t;
      const gy = p.y + (q.y - p.y) * t;
      const at = gridToWorld(gx + 0.5, gy + 0.5);
      if (!this.inView(at.x, at.y, view)) {
        this.cull(w);
        continue;
      }
      if (!this.ensureImage(w)) continue;
      this.showImage(w);
      this.stand(w);
      this.face(w);
      const side = w.back ? 'b' : 'f';
      this.setFrame(w, WALK[side][(i % 2) * 2 + (t >= 0.5 ? 1 : 0)]);
      this.setAlpha(w, alpha);
      this.move(w, Math.round(at.x), Math.round(at.y));
      const depthKey = `${i}:${p.x},${p.y}`;
      if (w.depthKey !== depthKey) {
        w.depthKey = depthKey;
        keepDepth(w.image!, stepDepth(p.x, p.y, q.x, q.y) + 1);
      }
    }
  }

  /** 지금 일: 주민은 그 맵 일정, 행인은 줄 일정(겉모습이 바뀌면 장을 다시 고르게 한다) */
  private legOf(w: Walker, now: number): ResidentLeg | null {
    if (!w.spec) {
      const leg = passerLeg(w.lane, now);
      const fp = leg.look >= 0 ? `${passerFrameId(leg.look)}:` : w.fp;
      if (fp !== w.fp) {
        w.fp = fp;
        w.frame = '';
        w.lookAt = null;
      }
      return leg;
    }
    return this.mapId === 'plains' ? residentLeg(w.spec.id, now) : residentRoomLeg(w.spec.id, this.mapId, now);
  }

  /** 머무는 자리에 그린다(서기, 그루터기·통나무면 앉기). */
  private drawStay(w: Walker, to: Endpoint, time: number, view: Phaser.Geom.Rectangle) {
    const world = this.world();
    const stayKey = `${to.key}@${this.version}`;
    if (w.stayKey !== stayKey) {
      w.stayKey = stayKey;
      w.stay = this.cellOf(to, world);
      w.depthKey = '';
    }
    const cell = w.stay!;
    w.tile = cell;
    const seat = to.kind === 'seat' ? this.seatOf(to.seat) : undefined;
    const sitting = !!seat && !this.seatBusy(seat.x, seat.y);
    let x: number;
    let y: number;
    if (sitting && seat) {
      const c = gridToWorld(seat.cx, seat.cy);
      x = Math.round(c.x + seat.dx);
      y = Math.round(c.y + seat.dy - seat.z);
      w.tile = { x: seat.x, y: seat.y };
    } else {
      const at = gridToWorld(cell.x + 0.5, cell.y + 0.5);
      x = Math.round(at.x);
      y = Math.round(at.y);
    }
    if (!this.inView(x, y, view)) {
      this.cull(w);
      return;
    }
    if (!this.ensureImage(w)) return;
    this.showImage(w);
    this.setAlpha(w, 1);
    if (sitting && seat) {
      const back = seat.face === 'NW' || seat.face === 'NE';
      const flip = seat.face === 'SE' || seat.face === 'NE';
      const pose: LookPose = back ? 'sitBack' : 'sit';
      if (w.posture !== 'sit' || w.frame !== pose || w.flip !== flip) {
        const { w: fw, h, ax, ay } = lookBody().frames[pose];
        w.posture = 'sit';
        w.frame = pose;
        w.flip = flip;
        w.image!.setFrame(w.fp + pose).setOrigin((flip ? fw - ax : ax) / fw, ay / h).setFlipX(flip);
      }
      this.move(w, x, y);
      const depthKey = `sit:${seat.x},${seat.y}`;
      if (w.depthKey !== depthKey) {
        w.depthKey = depthKey;
        keepDepth(w.image!, depthOf(seat.x, seat.y) + (back ? -0.5 : 0.5));
      }
      return;
    }
    this.stand(w);
    if (w.lookAt && time < w.lookUntil) {
      w.dir = { dx: Math.sign(w.lookAt.x - cell.x), dy: Math.sign(w.lookAt.y - cell.y) };
    } else if (w.lookAt) {
      w.lookAt = null;
    }
    this.face(w);
    this.setFrame(w, IDLE[w.back ? 'b' : 'f'][Math.floor(time / IDLE_FRAME_MS) % 2]);
    this.move(w, x, y);
    const depthKey = `stand:${cell.x},${cell.y}`;
    if (w.depthKey !== depthKey) {
      w.depthKey = depthKey;
      keepDepth(w.image!, depthOf(cell.x, cell.y) + 1);
    }
  }

  /** 이름표: 보이는 주민만, 자리가 바뀔 때만 쓴다. 행인은 말풍선이 떠 있는 동안만 자리를 쓰고 끝나면 지운다. */
  placeTags(view: { x: number; y: number }, zoom: number) {
    if (!this.active) return;
    const time = this.scene.time.now;
    for (const w of this.list) {
      if (!w.spec) {
        if (!w.talkUntil) continue;
        if (time >= w.talkUntil) {
          w.talkUntil = 0;
          this.tags.remove(w.tag);
          continue;
        }
      }
      const visible = w.shown && w.image !== null && w.alpha > 0.5;
      if (visible !== w.tagShown) {
        w.tagShown = visible;
        this.tags.setHidden(w.tag, !visible);
      }
      if (!visible) continue;
      const image = w.image!;
      // 앉은 자세는 머리가 낮다(회전 직후 장을 다시 고르기 전에는 선 높이).
      const sat = w.posture === 'sit' ? lookBody().frames[w.frame as LookPose] : undefined;
      const lift = sat ? HEAD_HEIGHT - FOOT_Y + sat.ay : HEAD_HEIGHT;
      const x = Math.round((image.x - view.x) * zoom);
      const y = Math.round((image.y - lift - view.y) * zoom);
      if (x === w.tagX && y === w.tagY) continue;
      w.tagX = x;
      w.tagY = y;
      this.tags.place(w.tag, x, y);
    }
  }

  /** 화면 점이 주민 그림 위면 그 주민(앞에 그린 쪽) */
  hit(wx: number, wy: number): Walker | undefined {
    if (!this.active) return undefined;
    let best: Walker | undefined;
    for (const w of this.list) {
      const image = w.image;
      if (!w.shown || !image || w.alpha < 0.5) continue;
      const top = image.y - image.displayOriginY;
      if (wx < image.x - BODY_W / 2 || wx >= image.x + BODY_W / 2 || wy < top || wy > top + image.height) continue;
      if (!best || image.depth > best.image!.depth) best = w;
    }
    return best;
  }

  /** 범위 안에서 말 걸 주민: 가까운 쪽, 같으면 보는 쪽 */
  pick(me: Tile, facing: { dx: number; dy: number }): Walker | undefined {
    let best: Walker | undefined;
    let bestDist = Infinity;
    let bestAim = -Infinity;
    for (const w of this.all) {
      if (w.alpha < 0.5 || !this.inRange(w, me)) continue;
      const dx = w.tile.x - me.x;
      const dy = w.tile.y - me.y;
      const dist = Math.hypot(dx, dy);
      const aim = dist ? (dx * facing.dx + dy * facing.dy) / dist : 0;
      if (dist < bestDist - 1e-9 || (Math.abs(dist - bestDist) <= 1e-9 && aim > bestAim)) {
        best = w;
        bestDist = dist;
        bestAim = aim;
      }
    }
    return best;
  }

  inRange(w: Walker, me: Tile) {
    return Math.max(Math.abs(w.tile.x - me.x), Math.abs(w.tile.y - me.y)) <= NPC_TALK_RANGE;
  }

  /** 지금 칸(눌렀을 때 걸어갈 곳) */
  tileOf(w: Walker): Tile {
    return w.tile;
  }

  /** 인사: 서 있으면 나를 돌아보고, 머리 위에 한 줄(행인은 이때만 이름 없는 말풍선 자리를 만든다) */
  greet(w: Walker, me: Tile, time: number) {
    w.lookAt = { x: me.x, y: me.y };
    w.lookUntil = time + LOOK_BACK_MS;
    const ms = npcBubbleMs(RESIDENT_GREETING);
    if (!w.spec) {
      if (!w.talkUntil) {
        this.tags.add(w.tag, '', 'npc');
        this.tags.setLabel(w.tag);
        w.tagShown = true;
        w.tagX = w.tagY = NaN;
      }
      w.talkUntil = time + ms;
    }
    this.tags.say(w.tag, RESIDENT_GREETING, ms);
  }

  /** 주민이 지금 드나드는 문 칸인지(문 여닫기) */
  usesDoor(x: number, y: number) {
    return this.doors.size > 0 && this.doors.has(`${x},${y}`);
  }

  /** 확인용: 보이는 주민·행인 수와 걷는 수 */
  stats() {
    let shown = 0;
    let walking = 0;
    let passers = 0;
    let passersWalking = 0;
    for (const w of this.list) {
      if (!w.shown) continue;
      const walk = w.frame.includes('walk');
      if (w.spec) {
        shown++;
        if (walk) walking++;
      } else {
        passers++;
        if (walk) passersWalking++;
      }
    }
    return { shown, walking, passers, passersWalking };
  }

  /** 그루터기·통나무 자리(시작마을, 캠프파이어 맵) */
  private seatOf(i: number): PropSeat | undefined {
    return PROP_SEATS[this.mapId]?.[i];
  }

  /** 문 칸: 시작마을은 그 건물 문, 다른 맵은 시작마을로 나가는 문(포탈) */
  private doorCell(end: Extract<Endpoint, { kind: 'door' }>): Tile | undefined {
    return this.mapId === 'plains' ? PLACE_DOORS[end.place]?.door : ROOM_DOORS[this.mapId].door;
  }

  /** 가는 곳의 칸. 자리가 막혔거나 닿을 수 없으면 가장 가까운 닿는 칸, 통나무 자리는 그 옆 칸, 문은 문 칸, 집은 가장자리 칸 */
  private cellOf(end: Endpoint, world: World): Tile {
    if (end.kind === 'door') return this.doorCell(end) ?? this.hub;
    if (end.kind === 'home') return HOME_GATES[end.gate] ?? this.hub;
    if (end.kind === 'seat') {
      const seat = this.seatOf(end.seat);
      if (!seat) return this.nearestReachable(this.hub, world);
      for (const [dx, dy] of AROUND) {
        if (this.reachable(seat.x + dx, seat.y + dy, world)) return { x: seat.x + dx, y: seat.y + dy };
      }
      return this.nearestReachable({ x: seat.x, y: seat.y }, world);
    }
    return this.nearestReachable({ x: end.x, y: end.y }, world);
  }

  private nearestReachable(at: Tile, world: World): Tile {
    if (this.reachable(at.x, at.y, world)) return at;
    for (let r = 1; r < 46; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (this.reachable(at.x + dx, at.y + dy, world)) return { x: at.x + dx, y: at.y + dy };
        }
      }
    }
    return at;
  }

  /** 시작점(마을은 리스폰, 다른 맵은 문 앞)에서 걸어 닿는 칸(블록이 바뀌면 다시 셈) */
  private reachable(x: number, y: number, world: World) {
    const size = world.map.size;
    if (x < 0 || y < 0 || x >= size || y >= size) return false;
    if (!this.reach) {
      const reach = new Uint8Array(size * size);
      const queue = [this.hub.y * size + this.hub.x];
      reach[queue[0]] = 1;
      for (let qi = 0; qi < queue.length; qi++) {
        const k = queue[qi];
        const cx = k % size;
        const cy = (k - cx) / size;
        for (const [dx, dy] of AROUND) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          const nk = ny * size + nx;
          if (reach[nk] || world.portalAt(nx, ny) || !world.canStep({ x: cx, y: cy }, dx, dy)) continue;
          reach[nk] = 1;
          queue.push(nk);
        }
      }
      this.reach = reach;
    }
    return this.reach[y * size + x] === 1;
  }

  private inView(x: number, y: number, view: Phaser.Geom.Rectangle) {
    return x > view.x - VIEW_MARGIN && x < view.right + VIEW_MARGIN && y > view.y - VIEW_MARGIN && y < view.bottom + VIEW_MARGIN;
  }

  /** 그림이 없으면 만든다(처음 화면에 들 때). */
  private ensureImage(w: Walker) {
    if (w.image) return true;
    w.image = this.scene.add.image(0, 0, ATLAS, `${w.fp}f-idle0`).setOrigin(0.5, FOOT_Y / BODY_H);
    w.frame = 'f-idle0';
    w.posture = 'stand';
    if (w.name !== null) this.tags.add(w.tag, w.name, 'npc');
    w.tagShown = true;
    w.tagX = w.tagY = NaN;
    return true;
  }

  private showImage(w: Walker) {
    if (w.shown) return;
    w.shown = true;
    w.image!.setVisible(true);
  }

  /** 화면 밖: 숨긴다(그림은 둔다). */
  private cull(w: Walker) {
    if (!w.shown) return;
    w.shown = false;
    w.image?.setVisible(false);
  }

  /** 마을에 없음 */
  private hide(w: Walker) {
    this.cull(w);
  }

  private stand(w: Walker) {
    if (w.posture === 'stand') return;
    w.posture = 'stand';
    w.frame = '';
    w.image!.setOrigin(0.5, FOOT_Y / BODY_H);
  }

  /** 보는 월드 방향을 지금 화면 회전으로: 화면 오른쪽이면 뒤집고, 화면 위쪽이면 뒷모습 */
  private face(w: Walker) {
    const v = viewDir(w.dir.dx, w.dir.dy);
    const screenX = v.dx - v.dy;
    const screenY = v.dx + v.dy;
    const flip = screenX !== 0 ? screenX > 0 : w.flip;
    const back = screenY !== 0 ? screenY < 0 : w.back;
    w.back = back;
    if (flip !== w.flip) {
      w.flip = flip;
      w.image!.setFlipX(flip);
    }
  }

  private setFrame(w: Walker, frame: string) {
    if (w.frame === frame) return;
    w.frame = frame;
    w.image!.setFrame(w.fp + frame);
  }

  private setAlpha(w: Walker, alpha: number) {
    const a = Math.round(alpha * 10) / 10;
    if (a === w.alpha) return;
    w.alpha = a;
    w.image!.setAlpha(a);
  }

  private move(w: Walker, x: number, y: number) {
    if (x === w.x && y === w.y) return;
    w.x = x;
    w.y = y;
    w.image!.setPosition(x, y);
  }
}

export type ResidentWalker = Walker;
