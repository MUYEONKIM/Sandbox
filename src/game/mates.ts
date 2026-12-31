import type Phaser from 'phaser';
import { STEP_MS, TILE_W } from '../config';
import type { MateNote } from '../net/mates';
import type { NameTags } from '../ui/nametags';
import type { Avatar } from './avatar';
import { tileCenter } from '../iso';
import type { Tile } from './world';

/**
 * 데리고 다니는 사람의 모습(2026-12-26 사용자 "Npc든 잠수중인 유저든 데리고 같이 다닐수 있는기능").
 * 누구를 데리고 다니는지만 이동 알림과 접속 명단에 실려 오고, 걸음은 펫처럼 각 화면이 주인의 걸음을 보고 그린다.
 * - 걸을 때: 주인이 떠난 칸으로 같은 빠르기로 따라간다(펫은 그 한 칸 뒤). 멈추면 0.18초 뒤 옆 칸에 서서 같은 쪽을 본다. 옆이 막혔으면 뒤 칸에 그대로 있다.
 * - 주인이 앉으면 이웃한 빈자리에 앉고, 빈자리가 없으면 옆에 선다. 탈것은 rideView.ts가 둘째 자리에 태운다.
 * - 모습일 뿐이라 체력이 없고 공격이 닿지 않으며 길을 막지 않는다.
 * 매 프레임 하는 일은 주인의 칸, 자세, 보는 쪽이 바뀌었는지 보는 것과 사람 한 명을 그리는 것이다.
 */

const STOP_MS = 180;
/** 이보다 멀어지면 걷지 않고 주인 곁으로 옮긴다(칸) */
const FAR_TILES = 3;
const TAG_MS = 1000;
/** 주인이 솟는 바람을 타면 이만큼 뒤에 따라 탄다(둘째는 첫째를 보고 또 이만큼 뒤에) */
const GLIDE_AFTER_MS = 170;
const GLIDE_MS = 900;
/** 주인이 징검돌로 뛰면 이만큼 뒤에 떠난 돌로 따라 뛴다. 한 번 뛰는 때(ms) */
const LEAP_AFTER_MS = 90;
const LEAP_MS = 460;
/** 발판에 올라서는 걸음(ms) */
const BOARD_MS = 220;
/** 멀리 돌아오는 동안 한 걸음에 걸리는 때의 배수 */
const HURRY = 0.62;

export interface MatesHost {
  tags(): NameTags;
  now(): number;
  /** 사람 그림을 만든다. 아직 그릴 수 없으면 null이고, 그림을 다 읽으면 Mates.retry를 부른다. */
  make(note: MateNote, tile: Tile): Avatar | null;
  /** 주인이 탈것에 타고 있는지 */
  riding(owner: string): boolean;
  /** 주인이 앉은 칸 옆의 빈자리 */
  seatBeside(tile: Tile): Tile | null;
  /** 그 자리에 앉은 모습으로 둔다. */
  sit(avatar: Avatar): void;
  /** 이 칸이 오가는 발판의 자리면 그 자리의 칸들 */
  raft(tile: Tile): readonly Tile[] | undefined;
  /** 이 맵에 보이는, 데리고 다니는 사람이 바뀌었다. */
  changed(): void;
}

const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const mateTag = (owner: string) => `mate:${owner}`;
/** 둘째 사람은 첫째를 주인처럼 따르고, 목록에는 이 이름으로 든다 */
const secondOf = (owner: string) => `${owner}+2`;

export class Mate {
  readonly tag: string;
  private ox: number;
  private oy: number;
  private movedAt: number;
  /** 주인을 따라 바람을 탈 때. 0이면 타지 않는다 */
  private glideAt = 0;
  /** 주인을 따라 뛸 돌들(떠난 차례대로)과 다음에 뛸 때 */
  private stones: Tile[] = [];
  private chain = false;
  /** 돌아오는 길이라 걸음을 서두른다 */
  private hurry = false;
  private leapAt = 0;
  private settled = false;
  private pose: unknown;
  /** 주인 옆자리에 앉아 있음 */
  seated = false;
  /** 이번 탈것에 함께 탔는지. 타는 중에 그림이 늦게 온 사람은 내릴 때까지 숨긴다. */
  aboard = false;
  private wasRiding = false;
  /** 주인 이름표의 높이(화면 px). 배치를 읽으므로 1초에 한 번만 잰다. */
  private tagHeight = 0;
  private tagAt = -Infinity;

  constructor(
    private readonly host: MatesHost,
    readonly ownerId: string,
    readonly owner: Avatar,
    readonly note: MateNote,
    readonly avatar: Avatar,
    /** 둘째 사람이면 맨 앞의 주인: 그 칸에는 서지 않는다 */
    private readonly head: Avatar | null = null,
  ) {
    this.tag = mateTag(ownerId);
    this.ox = owner.tile.x;
    this.oy = owner.tile.y;
    this.movedAt = -Infinity;
    this.pose = null;
    owner.mate = avatar;
    this.beside();
  }

  /** 주인 곁의 칸 고르기: 옆, 비스듬한 옆, 뒤, 앞 차례. from이 있으면 거기서 한 걸음에 닿는 칸만 */
  private spot(from: Tile | null): Tile | null {
    const { tile, gridFacing: d } = this.owner;
    const len = Math.hypot(d.dx, d.dy) || 1;
    const pet = this.owner.pet?.cell;
    const mine = tileCenter(tile.x, tile.y);
    let best: Tile | null = null;
    let bestAt = Infinity;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const to = { x: tile.x + dx, y: tile.y + dy };
      if (from && cheb(from, to) > 1) continue;
      if (pet && pet.x === to.x && pet.y === to.y) continue;
      if (this.head && this.head.tile.x === to.x && this.head.tile.y === to.y) continue;
      if (!this.owner.petCanStand(to.x, to.y)) continue;
      const along = (dx * d.dx + dy * d.dy) / (len * Math.hypot(dx, dy));
      // 옆이 0, 뒤가 1, 앞이 1.5 가까이. 지금 선 칸은 조금 낫게 쳐서 같은 값끼리 오가지 않는다.
      // 화면에서 나와 위아래로 겹치는 칸은 뒤로 미룬다. 그림은 보기에 따라 돌므로 화면의 자리로 잰다.
      const seen = tileCenter(to.x, to.y);
      const aside = Math.abs(seen.x - mine.x) / TILE_W;
      const hides = aside < 0.3 ? 2 : aside < 0.7 && seen.y < mine.y ? 0.35 : 0;
      const at = (along > 0 ? along * 1.5 : -along) + hides - (from && from.x === to.x && from.y === to.y ? 0.01 : 0);
      if (at < bestAt) {
        bestAt = at;
        best = to;
      }
    }
    return best;
  }

  /** 발판에서 설 칸: 주인과 첫째가 서지 않은 칸 가운데 가까운 곳 */
  private boardAt(raft: readonly Tile[]): Tile {
    const { tile } = this.owner;
    const free = raft.filter((t) => cheb(t, tile) && (!this.head || cheb(t, this.head.tile)));
    const far = (t: Tile) => Math.hypot(t.x - this.avatar.tile.x, t.y - this.avatar.tile.y);
    return [...free].sort((a, b) => far(a) - far(b))[0] ?? tile;
  }

  /** 걷지 않고 주인 곁에 둔다(맵을 옮김, 일어남). */
  beside() {
    this.glideAt = 0;
    this.stones = [];
    this.chain = this.hurry = false;
    this.avatar.teleport(this.spot(null) ?? { ...this.owner.tile });
    this.ox = this.owner.tile.x;
    this.oy = this.owner.tile.y;
    this.settled = true;
    this.look();
  }

  /** 문으로 들어올 때: 그 문 칸에서 따라 나온다. */
  from(tile: Tile) {
    this.avatar.teleport(tile);
    this.ox = tile.x;
    this.oy = tile.y;
    this.settled = false;
  }

  /** 평원에서 둘이 함께 걷는 사람인지. 이름표는 달지 않는다(셋의 이름이 겹친다) */
  get paired() {
    return this.head !== null || this.note.with !== undefined;
  }

  private tagShown = true;

  /** 이름표를 보이거나 숨긴다(매 프레임 불러도 바뀔 때만 고친다). */
  showTag(on: boolean) {
    if (on === this.tagShown) return;
    this.tagShown = on;
    this.host.tags().setHidden(this.tag, !on);
  }

  /** 이름표를 주인 이름표 위로 올릴 높이(화면 px) */
  get overOwner() {
    const now = this.host.now();
    if (now - this.tagAt > TAG_MS) {
      this.tagAt = now;
      this.tagHeight = this.host.tags().size(this.ownerId).h;
    }
    return this.tagHeight;
  }

  /** 주인이 이미 가 있는 곳까지 이 칸들로 걸어간다(얼음판을 돌아서) */
  detour(cells: readonly Tile[]) {
    if (this.parked) return;
    this.stones = [...cells];
    this.chain = this.hurry = true;
    this.settled = false;
    this.ox = this.owner.tile.x;
    this.oy = this.owner.tile.y;
    this.movedAt = this.leapAt = this.host.now();
  }

  private look() {
    const { dx, dy } = this.owner.gridFacing;
    const mine = this.avatar.gridFacing;
    if (mine.dx !== dx || mine.dy !== dy) this.avatar.face(dx, dy);
  }

  /** 주인을 따라가지 않고 정해 둔 자리에 있는 중(갈림길의 쉼터). pose는 그 모습을 다시 입힌다 */
  private parked = false;
  park(tile: Tile, pose: (avatar: Avatar) => void) {
    this.parked = true;
    this.avatar.teleport(tile);
    pose(this.avatar);
  }

  /** 앉혀 둔 자리에서 일어나 다시 따라온다 */
  rise() {
    if (!this.parked) return;
    this.parked = false;
    this.avatar.setPosture(null);
    this.beside();
  }

  private stand() {
    if (!this.seated) return;
    this.seated = false;
    this.avatar.setPosture(null);
  }

  /** 주인이 앉거나 누웠다. 화면을 돌려 자세를 다시 입힐 때도 온다. */
  private settle() {
    const seat = this.seated ? this.avatar.tile : this.owner.postureKind === 'sit' ? this.host.seatBeside(this.owner.tile) : null;
    if (!seat || cheb(seat, this.owner.tile) > 1) {
      this.stand();
      this.beside();
      return;
    }
    this.avatar.teleport(seat);
    this.seated = true;
    this.host.sit(this.avatar);
    this.ox = this.owner.tile.x;
    this.oy = this.owner.tile.y;
    this.settled = true;
  }

  update(delta: number) {
    const { owner, avatar } = this;
    if (this.parked) return avatar.update(delta);
    if (this.host.riding(this.ownerId)) {
      this.wasRiding = true;
      if (!this.aboard) avatar.setHidden(true);
      avatar.update(delta);
      return;
    }
    if (this.wasRiding) {
      this.wasRiding = this.aboard = this.seated = false;
      this.pose = owner.posturePose;
      avatar.setPosture(null);
      this.beside();
    }
    avatar.setHidden(owner.isHidden);
    const pose = owner.posturePose;
    if (pose !== this.pose) {
      this.pose = pose;
      if (pose) this.settle();
      else {
        this.stand();
        this.beside();
      }
    }
    const { tile } = owner;
    // 오가는 발판: 주인이 올라서면 바로 따라 올라서고, 발판이 떠나면 선 자리 그대로 함께 간다.
    if (tile.x !== this.ox || tile.y !== this.oy) {
      const raft = this.host.raft(tile);
      if (owner.ferried) {
        const { x, y } = avatar.tile;
        const to = this.host.raft({ x, y }) ? { x: x + tile.x - this.ox, y: y + tile.y - this.oy } : raft ? this.boardAt(raft) : (this.spot(null) ?? { ...tile });
        this.ox = tile.x;
        this.oy = tile.y;
        this.settled = true;
        avatar.glideTo(to, owner.stepMs * (1 - owner.progress), true);
      } else if (raft) {
        this.ox = tile.x;
        this.oy = tile.y;
        this.movedAt = this.host.now();
        this.settled = true;
        if (this.host.raft(avatar.tile) !== raft || !cheb(avatar.tile, tile)) avatar.jumpTo(this.boardAt(raft), BOARD_MS);
      }
    }
    // 징검돌: 주인이 떠난 돌을 차례로 밟고, 주인이 물가에 멈추면 그 곁에 선다.
    if ((owner.leaping || this.chain) && (tile.x !== this.ox || tile.y !== this.oy)) {
      if (!this.chain) this.leapAt = this.host.now() + LEAP_AFTER_MS;
      this.chain = true;
      this.stones.push({ x: this.ox, y: this.oy });
      this.ox = tile.x;
      this.oy = tile.y;
      this.movedAt = this.host.now();
    }
    if (this.chain) {
      if (!avatar.moving && !avatar.gliding && this.host.now() >= this.leapAt) {
        const still = !owner.moving && !owner.gliding && this.host.now() - this.movedAt > STOP_MS;
        const last = !this.stones.length && still ? (this.spot(avatar.tile) ?? this.spot(null)) : null;
        const to = this.stones.shift() ?? last;
        if (last) {
          this.chain = this.hurry = false;
          this.settled = true;
        }
        if (to && cheb(to, avatar.tile) > 1) avatar.glideTo(to, LEAP_MS, false, true);
        else if (to && cheb(to, avatar.tile)) avatar.stepTo(to, STEP_MS * (this.hurry && this.stones.length ? HURRY : 1));
      }
      avatar.update(delta);
      return;
    }
    // 솟는 바람: 떠난 자리에서 조금 뒤에 이어 타고 주인이 내려설 칸 옆에 내린다.
    if (owner.gliding && (tile.x !== this.ox || tile.y !== this.oy)) {
      this.ox = tile.x;
      this.oy = tile.y;
      this.glideAt = this.host.now() + GLIDE_AFTER_MS;
    }
    if (this.glideAt) {
      if (this.host.now() >= this.glideAt) {
        this.glideAt = 0;
        this.settled = true;
        avatar.glideTo(this.spot(null) ?? { ...tile }, owner.drifting ? owner.stepMs : GLIDE_MS, false, false, owner.drifting);
      }
      avatar.update(delta);
      return;
    }
    if (avatar.gliding) {
      avatar.update(delta);
      return;
    }
    if (tile.x !== this.ox || tile.y !== this.oy) {
      const left = { x: this.ox, y: this.oy };
      const far = cheb(tile, left) > 2 || cheb(avatar.tile, left) > FAR_TILES;
      this.ox = tile.x;
      this.oy = tile.y;
      this.movedAt = this.host.now();
      if (pose) this.settle();
      else if (far) this.beside();
      else {
        this.settled = false;
        if (avatar.tile.x !== left.x || avatar.tile.y !== left.y) {
          const ms = owner.stepMs || STEP_MS;
          if (owner.jumping || cheb(avatar.tile, left) > 1) avatar.jumpTo(left, ms);
          else avatar.stepTo(left, ms);
        }
      }
    } else if (!pose && !avatar.moving && !owner.moving) {
      if (this.settled) this.look();
      else if (this.host.now() - this.movedAt > STOP_MS) {
        this.settled = true;
        const to = this.spot(avatar.tile);
        if (to && (to.x !== avatar.tile.x || to.y !== avatar.tile.y)) avatar.stepTo(to, STEP_MS);
      }
    }
    avatar.update(delta);
  }

  destroy() {
    if (this.owner.mate === this.avatar) this.owner.mate = null;
    this.avatar.destroy();
    this.host.tags().remove(this.tag);
  }
}

/** 지금 맵에 보이는, 데리고 다니는 사람들(주인마다 하나) */
export class Mates {
  readonly all = new Map<string, Mate>();
  /** 주인마다 마지막으로 바로 온 알림의 때. 늦은 접속 명단이 헤어진 사람을 되살리지 않게 한다. */
  private readonly liveAt = new Map<string, number>();
  /** 그림을 기다리는 사람들 */
  private readonly waiting = new Map<string, { owner: Avatar; note: MateNote }>();

  constructor(private readonly host: MatesHost) {}

  of(owner: string) {
    return this.all.get(owner);
  }

  /** 첫째가 서면 둘째도 맞춘다(note.with) */
  private syncSecond(ownerId: string, note: MateNote | null) {
    if (ownerId.endsWith('+2')) return;
    const first = this.all.get(ownerId);
    if (first && note?.with) this.sync(secondOf(ownerId), first.avatar, note.with);
    else if (this.all.has(secondOf(ownerId)) || this.waiting.has(secondOf(ownerId))) this.drop(secondOf(ownerId));
  }

  /** 주인에게 실려 온 것에 맞춘다. live는 바로 온 알림, 아니면 접속 명단 */
  sync(ownerId: string, owner: Avatar, note: MateNote | null, live = true) {
    const now = performance.now();
    if (live) this.liveAt.set(ownerId, now);
    else if (now - (this.liveAt.get(ownerId) ?? -Infinity) < 20_000) return;
    const old = this.all.get(ownerId);
    if (old && note && old.note.id === note.id && !old.note.with === !note.with && old.note.look === note.look && old.note.skin === note.skin) {
      if (old.note.name !== note.name) this.host.tags().setName(old.tag, note.name);
      this.syncSecond(ownerId, note);
      return;
    }
    this.drop(ownerId);
    if (!note) return;
    const avatar = this.host.make(note, { ...owner.tile });
    if (!avatar) {
      this.waiting.set(ownerId, { owner, note });
      return;
    }
    const mate = new Mate(this.host, ownerId, owner, note, avatar, ownerId.endsWith('+2') ? (this.all.get(ownerId.slice(0, -2))?.owner ?? null) : null);
    this.all.set(ownerId, mate);
    // 사람은 접속한 사람과 같은 이름표에서 체력 막대만 뺀다(부재 중 친구와 같음).
    this.host.tags().add(mate.tag, note.name, note.kind === 'npc' ? 'npc' : 'player');
    if (note.kind === 'player') this.host.tags().hideHp(mate.tag);
    this.syncSecond(ownerId, note);
    this.host.changed();
  }

  drop(ownerId: string) {
    this.waiting.delete(ownerId);
    if (!ownerId.endsWith('+2')) this.drop(secondOf(ownerId));
    const mate = this.all.get(ownerId);
    if (!mate) return;
    mate.destroy();
    this.all.delete(ownerId);
    this.host.changed();
  }

  /** NPC 그림을 다 읽었다: 기다리던 사람들을 세운다. */
  retry(npc: string) {
    for (const [id, { owner, note }] of [...this.waiting]) if (note.id === npc) this.sync(id, owner, note);
  }

  clear() {
    for (const id of [...this.all.keys()]) this.drop(id);
    this.waiting.clear();
    this.liveAt.clear();
  }

  update(delta: number) {
    for (const mate of this.all.values()) mate.update(delta);
  }

  /** 화면 점이 남이 데리고 다니는 사람 위면 그 사람 */
  hitOther(me: string, x: number, y: number) {
    for (const owner of this.all.keys()) {
      const mate = owner === me || owner === secondOf(me) ? null : this.hit(owner, x, y);
      if (mate) return mate;
    }
    return null;
  }

  /** 그 사람을 따라다니는 이들(평원에서는 둘) */
  mine(owner: string) {
    return [this.all.get(owner), this.all.get(secondOf(owner))].filter((mate) => mate !== undefined);
  }

  /** 화면 점이 나를 따라오는 사람(평원에서는 둘) 위인지 */
  hitMine(me: string, x: number, y: number) {
    return this.hit(me, x, y) ?? this.hit(secondOf(me), x, y);
  }

  /** 화면 점이 그 사람 그림 위면 그 사람(앞에 그린 쪽) */
  hit(owner: string, x: number, y: number) {
    const mate = this.all.get(owner);
    const image = mate?.avatar.sprite as Phaser.GameObjects.Image | undefined;
    return mate && image?.visible && image.getBounds().contains(x, y) ? mate : null;
  }
}
