import Phaser from 'phaser';
import { depthOf, gridToWorld, tileCenter } from '../iso';
import type { AwayFriend } from '../net/mail';
import { lookBody, type LookPose } from './look';
import { lookCache } from './lookCache';
import { lookTextures } from './lookTextures';
import type { NameTags } from '../ui/nametags';
import { sprite } from '../art/sprites';
import { VILLAGE_MAILBOX, XMAS_PLAINS_SEATS, type PropSeat } from './campfire';
import { XMAS, XMAS_STAND } from './xmas';
import { DEFAULT_MAP, type MapId } from './maps';
import type { Tile } from './world';

/**
 * 부재 중 친구와 마을 우편함(2026-12-04, PM 기획 plan-xmas-friends-1204.md 1·2).
 * - 접속하지 않은 친구(서버 away_friends, 최근 30일·순위 제외 계정 뺌·최근 12명) 가운데 지금 접속자 명단에 없는 사람을 시작마을에 앉혀 둔다.
 *   마지막 맵이 시작마을이면 그 칸(막혔으면 가까운 빈칸), 아니면 캠프파이어 광장 원 둘레 빈자리부터 채운다(불을 보고 앉음).
 *   어느 맵에서 나갔는지는 서버가 주지 않고 화면도 쓰지 않는다.
 * - 앉은 자세 그림(2026-12-06부터 사람 그림 look-<키>의 sitFloor·sitFloorBack, 통나무는 sit·sitBack)과 머리 위 작은 Z(임시 그림, 디자인 세션 그림이 오면 바꿈). 길을 막지 않는다.
 * - 이름표(칭호 포함)는 접속한 사람과 같다. 누르면 GameScene이 카드 창을 연다.
 * - 우편함(디자인 그림 xmas/mailbox, campfire.ts VILLAGE_MAILBOX)은 아이티공간 앞 큰길 옆 (15, 22)에 건물처럼 서 있고(칸 막음, 크리스마스와 상관없이 늘, 2026-12-12 B2 배치),
 *   누르거나 앞 칸 (15, 23)에 서면 우편함 창.
 * 명단이나 접속자가 바뀌어 앉을 사람이 달라질 때만 다시 놓는다. 매 프레임 하는 일은 이름표 자리뿐이다(Z는 트윈 하나씩).
 * 크리스마스(2026-12-04, xmas.ts)에는 광장 자리가 트리 둘레이고(2026-12-12 B2 배치부터 통나무 없이 바닥), Z는 디자인 그림 zz.png 두 장을 0.8초마다 바꾼다.
 */

/** 광장 모닥불·트리 가운데(B2 화덕 (27~28, 22~23)·트리 (26~29, 21~24)의 가운데 꼭짓점) */
const FIRE = { x: 28, y: 23 };
/** 둘레 자리 거리(칸 가운데에서): 평소 불에서 2~3.6칸, 크리스마스는 트리 바닥이 4×4라 3~4.6칸(제가 정한 것) */
const RING = XMAS ? { near: 3, far: 4.6 } : { near: 2, far: 3.6 };

const Z_KEY = 'away-z';
/** 크리스마스 Z(디자인 그림 zz.png, 16 × 16 두 장) */
const Z_KEY_XMAS = 'xmas-zz';
const DIM_ALPHA = 0.92;

interface Seat {
  friend: AwayFriend;
  tile: Tile;
  image: Phaser.GameObjects.Image;
  z: Phaser.GameObjects.Image;
  tween: Phaser.Tweens.Tween;
  tag: string;
  top: number;
  /** 쓰는 사람 그림 텍스처(LookTextures에서 받음, 자리를 치울 때 돌려줌) */
  texture: string;
}

/** 모닥불·트리 둘레 자리: 트리 앞에 서는 칸을 빼고 앞(화면 아래)부터 불을 돌아가며. 막힌 칸(그루터기·벤치)은 앉힐 때 거른다 */
const PLAZA_SEATS: Tile[] = Array.from({ length: 121 }, (_, i) => ({ x: Math.floor(FIRE.x) - 5 + (i % 11), y: Math.floor(FIRE.y) - 5 + Math.floor(i / 11) }))
  .filter((t) => {
    const d = Math.hypot(t.x + 0.5 - FIRE.x, t.y + 0.5 - FIRE.y);
    return d >= RING.near && d <= RING.far && !(XMAS && XMAS_STAND.some((s) => s.x === t.x && s.y === t.y));
  })
  .sort((a, b) => {
    // 화면 아래(x + y 큼)가 먼저 보이게: 불에서 본 각도를 앞(남)부터 시계 방향으로
    const angle = (t: Tile) => {
      const sx = t.x + 0.5 - FIRE.x - (t.y + 0.5 - FIRE.y);
      const sy = t.x + 0.5 - FIRE.x + (t.y + 0.5 - FIRE.y);
      return (Math.atan2(sx, sy) + Math.PI * 2) % (Math.PI * 2);
    };
    return angle(a) - angle(b);
  });

/** 임시 Z 그림(머리 위, 9 × 10, 테두리 포함) */
function paintZ() {
  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 10;
  const g = c.getContext('2d')!;
  const px = (x: number, y: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x + 1, y + 1, 1, 1);
  };
  const line: [number, number][] = [
    [1, 1], [2, 1], [3, 1], [4, 1], [5, 1],
    [4, 2], [3, 3], [2, 4], [1, 5],
    [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  ];
  for (const [x, y] of line) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px(x + dx, y + dy, '#26304a');
  }
  for (const [x, y] of line) px(x, y, '#e8f0ff');
  return c;
}

export class AwayCrew {
  private seats: Seat[] = [];
  private friends: AwayFriend[] = [];
  private online: ReadonlySet<string> = new Set();
  private shownKey = '';
  private mapId: MapId | null = null;
  private loadedAt = -Infinity;
  private loading = false;
  private reloadTimer = 0;
  /** 크리스마스 Z 두 장 바꾸기 */
  private zTimer = 0;
  private zFrame = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tags: NameTags,
    private readonly load: () => Promise<AwayFriend[] | null>,
    private readonly walkable: (x: number, y: number) => boolean,
    private readonly myId: () => string,
  ) {}

  /** 맵을 올린 뒤: 시작마을이면 친구 명단을 (1분 넘게 지났으면) 다시 받는다. 우편함 그림은 마을 건물로 선다(village.ts). */
  show(id: MapId) {
    this.mapId = id;
    if (id !== DEFAULT_MAP) return;
    this.textures();
    if (XMAS && !this.zTimer) {
      this.zTimer = window.setInterval(() => {
        this.zFrame = 1 - this.zFrame;
        // 바닥에 앉은 사람의 Z는 그린 그림(away-z) 한 장이라 바꿀 프레임이 없다: 통나무 자리의 zz 그림만 바꾼다
        for (const seat of this.seats) if (seat.z.texture.key === Z_KEY_XMAS) seat.z.setFrame(String(this.zFrame));
      }, 800);
    }
    this.shownKey = '';
    this.place();
    if (performance.now() - this.loadedAt > 60_000) void this.reload();
  }

  /** 화면 회전(2026-12-06 시작마을 3단계): 앉은 사람 그림을 지금 방향 자리로 다시 놓는다. */
  relayout() {
    if (this.mapId !== DEFAULT_MAP) return;
    this.shownKey = '';
    this.place();
  }

  clear() {
    this.mapId = null;
    window.clearInterval(this.zTimer);
    this.zTimer = 0;
    this.removeSeats();
    this.shownKey = '';
    window.clearTimeout(this.reloadTimer);
    this.reloadTimer = 0;
  }

  /** 누군가와 다니는 친구: 앉은 자리에는 없다. */
  private out: ReadonlySet<string> = new Set();

  setOut(ids: ReadonlySet<string>) {
    const { out } = this;
    this.out = ids;
    if (!this.friends.some((f) => out.has(f.id) !== ids.has(f.id))) return;
    if (this.mapId === DEFAULT_MAP) this.place();
  }

  /** 접속자 명단이 바뀜: 바로 다시 앉히고(들어온 사람은 일어남), 나간 사람이 마지막 자리를 저장할 틈을 두고 3초 뒤 명단을 다시 받는다. */
  setOnline(ids: ReadonlySet<string>) {
    const left = [...this.online].some((id) => !ids.has(id));
    this.online = ids;
    if (this.mapId !== DEFAULT_MAP) return;
    this.place();
    if (!left || this.reloadTimer) return;
    this.reloadTimer = window.setTimeout(() => {
      this.reloadTimer = 0;
      if (this.mapId === DEFAULT_MAP) void this.reload();
    }, 3000);
  }

  private async reload() {
    if (this.loading) return;
    this.loading = true;
    const list = await this.load();
    this.loading = false;
    if (!list) return;
    this.loadedAt = performance.now();
    this.friends = list;
    if (this.mapId === DEFAULT_MAP) this.place();
  }

  /** 앉을 사람과 자리를 정하고, 바뀌었을 때만 다시 놓는다. */
  private place() {
    const me = this.myId();
    const list = this.friends.filter((f) => f.id !== me && !this.out.has(f.id) && !this.online.has(f.id));
    // 우편함 앞 칸은 비운다(그 칸에 서면 우편함 창).
    const taken = new Set<string>([`${VILLAGE_MAILBOX.front.x},${VILLAGE_MAILBOX.front.y}`]);
    const key = (t: Tile) => `${t.x},${t.y}`;
    const free = (t: Tile) => this.walkable(t.x, t.y) && !taken.has(key(t));
    const plan: { friend: AwayFriend; tile: Tile; plaza: boolean; spot?: PropSeat }[] = [];
    // 마을에서 나간 사람 먼저(제 자리), 그다음 광장 자리
    for (const friend of list) {
      if (friend.x === null || friend.y === null) continue;
      const tile = this.nearest({ x: friend.x, y: friend.y }, free);
      if (!tile) continue;
      taken.add(key(tile));
      plan.push({ friend, tile, plaza: false });
    }
    // 광장은 한 칸씩 띄워 앉힌다(바로 옆 칸에 앉은 사람이 있으면 건너뜀). 자리가 모자라면 붙여 앉힌다.
    // 크리스마스에는 트리 둘레 통나무 자리(앞 통나무부터, 통나무는 막힌 칸이라 빈칸 검사 대신 자리마다 한 사람).
    const spaced = (t: Tile) => !plan.some((p) => Math.abs(p.tile.x - t.x) <= 1 && Math.abs(p.tile.y - t.y) <= 1);
    const logs = XMAS ? [...XMAS_PLAINS_SEATS] : [];
    for (const friend of list) {
      if (friend.x !== null && friend.y !== null) continue;
      if (logs.length) {
        const seatAt = logs.findIndex((s) => !taken.has(key(s)));
        if (seatAt < 0) break;
        const spot = logs[seatAt];
        taken.add(key(spot));
        plan.push({ friend, tile: { x: spot.x, y: spot.y }, plaza: true, spot });
        continue;
      }
      const tile = PLAZA_SEATS.find((t) => free(t) && spaced(t)) ?? PLAZA_SEATS.find(free);
      if (!tile) break;
      taken.add(key(tile));
      plan.push({ friend, tile, plaza: true });
    }
    const shown = plan.map((p) => `${p.friend.id}@${key(p.tile)}:${p.friend.skin}:${p.friend.lookVer ?? ''}:${p.friend.title ?? ''}`).join('|');
    if (shown === this.shownKey) return;
    this.shownKey = shown;
    this.removeSeats();
    this.textures();
    for (const p of plan) this.seats.push(this.addSeat(p.friend, p.tile, p.plaza, p.spot));
  }

  /** 그 칸이 비었으면 그 칸, 아니면 둘레 4칸 안에서 가장 가까운 빈칸 */
  private nearest(at: Tile, free: (t: Tile) => boolean): Tile | null {
    if (free(at)) return at;
    let best: Tile | null = null;
    let bestD = Infinity;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const t = { x: at.x + dx, y: at.y + dy };
        const d = dx * dx + dy * dy;
        if (d < bestD && free(t)) {
          best = t;
          bestD = d;
        }
      }
    }
    return best;
  }

  /** 부재 중 친구의 그림: 꾸몄으면(3단계) LookCache로 받은 꾸밈, 받는 동안·꾸미지 않았으면 기본 캐릭터 */
  private pickTexture(friend: AwayFriend) {
    const { key, look } = lookCache.pick(friend.id, friend.skin, friend.lookVer);
    return lookTextures(this.scene).acquire(key, look);
  }

  /** 꾸밈을 받았다: 앉아 있는 그 친구의 그림만 바꾼다(자리·자세 그대로). */
  refreshLook(id: string) {
    const seat = this.seats.find((s) => s.friend.id === id);
    if (!seat) return;
    const texture = this.pickTexture(seat.friend);
    if (texture === seat.texture) {
      lookTextures(this.scene).release(texture);
      return;
    }
    seat.image.setTexture(texture, seat.image.frame.name);
    lookTextures(this.scene).release(seat.texture);
    seat.texture = texture;
  }

  private addSeat(friend: AwayFriend, tile: Tile, plaza: boolean, spot?: PropSeat): Seat {
    const texture = this.pickTexture(friend);
    if (spot) return this.addLogSeat(friend, tile, texture, spot);
    // 광장이면 불을 본다. 앞 그림(sitFloor)은 남서(+y), 뒤 그림(sitFloorBack)은 북서(−x)를 보고, 뒤집으면 남동(+x)·북동(−y)이다.
    let back = false;
    let flip = false;
    if (plaza) {
      const dx = tile.x + 0.5 - FIRE.x;
      const dy = tile.y + 0.5 - FIRE.y;
      if (Math.abs(dx) >= Math.abs(dy)) {
        back = dx > 0;
        flip = dx < 0;
      } else {
        back = dy > 0;
        flip = dy > 0;
      }
    }
    const pose: LookPose = back ? 'sitFloorBack' : 'sitFloor';
    const { w, h, ax, ay } = lookBody().frames[pose];
    const c = tileCenter(tile.x, tile.y);
    const depth = depthOf(tile.x, tile.y) + 0.3;
    const image = this.scene.add
      .image(c.x, c.y + 1, texture, pose)
      .setOrigin((flip ? w - ax : ax) / w, ay / h)
      .setFlipX(flip)
      .setAlpha(DIM_ALPHA)
      .setDepth(depth);
    const top = c.y + 1 - ay;
    // 이름표가 머리 바로 위를 덮으므로 Z는 머리 오른쪽에서 피어오른다.
    const zx = c.x + (flip ? -10 : 10);
    const z = this.scene.add.image(zx, top + 9, Z_KEY).setOrigin(0.5, 1).setDepth(depth + 0.01).setAlpha(0);
    const tween = this.scene.tweens.add({
      targets: z,
      y: top + 2,
      alpha: { from: 0.95, to: 0 },
      duration: 1800,
      delay: (friend.id.charCodeAt(0) % 9) * 180,
      repeat: -1,
      repeatDelay: 600,
      onRepeat: () => z.setY(top + 9),
    });
    const tag = `away:${friend.id}`;
    this.tags.add(tag, friend.nickname);
    this.tags.setTitle(tag, friend.title, false);
    this.tags.hideHp(tag);
    return { friend, tile, image, z, tween, tag, top, texture };
  }

  /** 크리스마스 트리 둘레 통나무에 앉힘: 앉은 사람과 같은 자리 점(소품 바닥 가운데 + dx·dy, 앉는 높이 z)과 자세(sit·sitBack) */
  private addLogSeat(friend: AwayFriend, tile: Tile, texture: string, spot: PropSeat): Seat {
    const back = spot.face === 'NW' || spot.face === 'NE';
    const flip = spot.face === 'SE' || spot.face === 'NE';
    const pose: LookPose = back ? 'sitBack' : 'sit';
    const { w, h, ax, ay } = lookBody().frames[pose];
    const c = gridToWorld(spot.cx, spot.cy);
    const x = Math.round(c.x + spot.dx);
    const y = Math.round(c.y + spot.dy - spot.z);
    const depth = depthOf(tile.x, tile.y) + (back ? -0.4 : 0.6);
    const image = this.scene.add
      .image(x, y, texture, pose)
      .setOrigin((flip ? w - ax : ax) / w, ay / h)
      .setFlipX(flip)
      .setAlpha(DIM_ALPHA)
      .setDepth(depth);
    const top = y - ay;
    const z = this.scene.add.image(x + 6, y - 46, Z_KEY_XMAS, String(this.zFrame)).setOrigin(0.5, 0.5).setDepth(depth + 0.01);
    const tween = this.scene.tweens.add({ targets: z, y: y - 48, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const tag = `away:${friend.id}`;
    this.tags.add(tag, friend.nickname);
    this.tags.setTitle(tag, friend.title, false);
    this.tags.hideHp(tag);
    return { friend, tile, image, z, tween, tag, top, texture };
  }

  private removeSeats() {
    for (const seat of this.seats) {
      seat.tween.remove();
      seat.image.destroy();
      lookTextures(this.scene).release(seat.texture);
      seat.z.destroy();
      this.tags.remove(seat.tag);
    }
    this.seats = [];
  }

  private textures() {
    const textures = this.scene.textures;
    if (XMAS && !textures.exists(Z_KEY_XMAS)) {
      const zz = textures.addImage(Z_KEY_XMAS, sprite('xmas/zz'))!;
      zz.add('0', 0, 0, 0, 16, 16);
      zz.add('1', 0, 16, 0, 16, 16);
    }
    if (!textures.exists(Z_KEY)) textures.addCanvas(Z_KEY, paintZ());
  }

  placeTags(place: (tag: string, x: number, y: number) => void) {
    for (const seat of this.seats) place(seat.tag, seat.image.x, seat.top - 2);
  }

  /** 누른 곳의 부재 중 친구(앞에 있는 사람) */
  friendAt(wx: number, wy: number): AwayFriend | null {
    let best: Seat | null = null;
    for (const seat of this.seats) {
      const b = seat.image.getBounds();
      if (!b.contains(wx, wy)) continue;
      if (!best || seat.image.depth > best.image.depth) best = seat;
    }
    return best?.friend ?? null;
  }

  mailboxAt(wx: number, wy: number) {
    if (this.mapId !== DEFAULT_MAP) return false;
    // 건물처럼 선 우편함 그림(32 × 46, 땅 줄 = 높이 − 1): 왼쪽 = 바닥 왼쪽 꼭짓점, 아래 = 바닥 아래 꼭짓점(돌린 화면에서도 칸 가운데에서 잼)
    const { x, y, w, h } = VILLAGE_MAILBOX;
    const c = tileCenter(x, y);
    const left = c.x - 16;
    const bottom = c.y + 8;
    return wx >= left && wx < left + w && wy >= bottom - h && wy <= bottom;
  }

  /** 그 칸에 앉거나 선 떠난 친구(F, GameScene.personNear) */
  friendOn({ x, y }: Tile): AwayFriend | undefined {
    return this.seats.find((seat) => seat.tile.x === x && seat.tile.y === y)?.friend;
  }

  /** 떠난 친구가 앉거나 선 칸인지(신규 주민이 그 통나무 자리에 앉지 않고 옆에 선다, npcWalker.ts) */
  occupies(x: number, y: number) {
    return this.seats.some((seat) => seat.tile.x === x && seat.tile.y === y);
  }

  isMailbox(tile: Tile) {
    if (this.mapId !== DEFAULT_MAP) return false;
    return tile.x === VILLAGE_MAILBOX.front.x && tile.y === VILLAGE_MAILBOX.front.y;
  }

  /** 지금 앉아 있는 사람 수(확인용) */
  get count() {
    return this.seats.length;
  }
}
