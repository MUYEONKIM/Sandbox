import type Phaser from 'phaser';
import { depthOf, gridToWorld } from '../iso';
import { sound } from '../sound/engine';

/** 총알이 땅에서 떠 있는 높이 (아트 픽셀) */
export const BULLET_HEIGHT = 14;

/** 초당 날아가는 칸 수 */
const SPEED = 16;
/** 한 번에 검사하는 거리. 프레임이 끊겨도 벽이나 사람을 뚫지 않게 잘게 나눈다. */
const CHECK_STEP = 0.2;
const HIT_RADIUS = 0.55;

export interface BulletTarget {
  id: string;
  x: number;
  y: number;
}

/** 총알 그림을 바꿀 때(+30 금빛 총알, 2026-11-28 weapon-glow.md 13-2): 텍스처 키와 깊이(null이면 지금처럼 총알 칸 깊이) */
export interface BulletLook {
  texture: string;
  depth: number | null;
}

export interface BulletWorld {
  /** 맵 안의 칸인지. 맵 밖으로 나간 총알은 사라진다. */
  inBounds(x: number, y: number): boolean;
  /** level: 쏜 사람의 단(언덕 맵에서 그보다 높은 칸도 막음) */
  isSolid(x: number, y: number, level: number): boolean;
  targets(): BulletTarget[];
  /** 이 자리에서 쏜 총알이 나는 단과 땅 높이(px). 평평한 맵은 둘 다 0이다(언덕, terrain.ts). */
  shotFrom(x: number, y: number): { level: number; lift: number };
  /** 이 자리(칸 좌표, 소수)의 땅 높이(px). 평평한 맵은 0이다. */
  groundAt(gx: number, gy: number): number;
  /** 총알이 사람에게 닿았을 때 불린다. (dx, dy)는 총알이 날아온 방향이다. */
  onImpact(targetId: string, dx: number, dy: number): void;
}

interface Bullet {
  x: number;
  y: number;
  dx: number;
  dy: number;
  left: number;
  ownerId: string;
  onHit?: (targetId: string) => void;
  /** 맞았든 아니든 총알이 사라질 때 불린다(산탄 알 수를 모아 보낼 때). */
  onDone?: () => void;
  image: Phaser.GameObjects.Image;
  /** 쏜 사람의 단: 무엇에 막히는지는 끝까지 이 단으로 본다. */
  level: number;
  /** 쏜 사람의 땅 높이(px). 조준한 곳이 더 낮으면 그림만 reach칸 가는 동안 fall만큼 내려간다. */
  lift: number;
  fall: number;
  reach: number;
  flown: number;
  /** 늘 이 깊이에 그린다(밤 덮개 위의 금빛 총알). null이면 칸 깊이 */
  depth: number | null;
}

/** 날아가는 총알 전체. 격자 좌표로 움직이고, 벽이나 사람에 닿으면 사라진다. */
export class Bullets {
  private bullets: Bullet[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly world: BulletWorld,
  ) {}

  /** (fromX, fromY)에서 (toX, toY) 쪽으로 쏜다. onHit, onDone은 내가 쏜 총알에만 준다. look이 있으면 그 그림(금빛 총알)이다. */
  fire(
    ownerId: string,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    range: number,
    onHit?: (targetId: string) => void,
    onDone?: () => void,
    look: BulletLook | null = null,
  ) {
    const length = Math.hypot(toX - fromX, toY - fromY);
    if (length === 0) {
      onDone?.();
      return;
    }
    const dx = (toX - fromX) / length;
    const dy = (toY - fromY) / length;

    const start = gridToWorld(fromX, fromY);
    const ahead = gridToWorld(fromX + dx, fromY + dy);
    const image = this.scene.add.image(0, 0, look?.texture ?? 'bullet');
    const { level, lift } = this.world.shotFrom(Math.floor(fromX), Math.floor(fromY));
    const fall = Math.max(0, lift - this.world.groundAt(toX, toY));
    image.setRotation(Math.atan2(ahead.y - start.y + fall / length, ahead.x - start.x));

    const bullet = { x: fromX, y: fromY, dx, dy, left: range, ownerId, onHit, onDone, image, level, lift, fall, reach: length, flown: 0, depth: look?.depth ?? null };
    this.bullets.push(bullet);
    this.place(bullet);
  }

  private place(bullet: Bullet) {
    const pos = gridToWorld(bullet.x, bullet.y);
    // 내려가다 아직 높은 땅 위면 그 땅보다 아래로는 그리지 않는다.
    const lift = bullet.fall
      ? Math.max(bullet.lift - bullet.fall * Math.min(1, bullet.flown / bullet.reach), Math.min(bullet.lift, this.world.groundAt(bullet.x, bullet.y)))
      : bullet.lift;
    bullet.image
      .setPosition(pos.x, pos.y - BULLET_HEIGHT - lift)
      .setDepth(bullet.depth ?? depthOf(bullet.x - 0.5, bullet.y - 0.5) + 2);
  }

  update(delta: number) {
    const travel = (SPEED * delta) / 1000;
    this.bullets = this.bullets.filter((bullet) => {
      const alive = this.advance(bullet, travel);
      if (alive) this.place(bullet);
      else {
        bullet.image.destroy();
        bullet.onDone?.();
      }
      return alive;
    });
  }

  /** 총알을 움직이고, 계속 날아가면 true를 돌려준다. */
  private advance(bullet: Bullet, distance: number) {
    for (let moved = 0; moved < distance; moved += CHECK_STEP) {
      bullet.x += bullet.dx * CHECK_STEP;
      bullet.y += bullet.dy * CHECK_STEP;
      bullet.left -= CHECK_STEP;
      bullet.flown += CHECK_STEP;

      const inside = this.world.inBounds(Math.floor(bullet.x), Math.floor(bullet.y));
      if (!inside || bullet.left <= 0) return false;
      if (this.world.isSolid(Math.floor(bullet.x), Math.floor(bullet.y), bullet.level)) {
        sound.play('bullet_wall', { at: { x: bullet.x, y: bullet.y } });
        return false;
      }

      for (const target of this.world.targets()) {
        if (target.id === bullet.ownerId) continue;
        if (Math.hypot(bullet.x - target.x, bullet.y - target.y) > HIT_RADIUS) continue;
        this.world.onImpact(target.id, bullet.dx, bullet.dy);
        bullet.onHit?.(target.id);
        return false;
      }
    }
    return true;
  }

  clear() {
    for (const bullet of this.bullets) {
      bullet.image.destroy();
      bullet.onDone?.();
    }
    this.bullets = [];
  }
}
