import type Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld } from '../iso';

/** 시계탑 둘레의 비둘기(2026-12-30). 평소에는 땅을 쪼고, 정각에는 종소리에 날아올라 탑을 돌다가 제자리에 내린다. 서버 시각으로 셈해 누구에게나 같다. */
export interface PigeonHost {
  scene: Phaser.Scene;
  texture(name: SpriteName): string;
  keep(image: Phaser.GameObjects.Image): void;
  seen(x: number, y: number): boolean;
}

const STAND: SpriteName = 'city/dt-pigeon-stand';
const PECK: SpriteName = 'city/dt-pigeon-peck';
const FLY: SpriteName = 'city/dt-pigeon-fly';
const HUB = 40;
/** 앉은 자리: 가운데에서 [각(도), 거리(칸)] */
const HOMES = [[18, 5.6], [27, 6.3], [36, 5.4], [70, 5.7], [79, 6.2], [112, 5.5], [124, 6.3], [163, 5.8], [171, 6.4], [205, 5.6], [248, 5.9], [257, 5.3], [295, 6.2], [338, 5.7]] as const;
/** 정각에 나는 때(ms): 차례로 뜨는 사이, 내리는 때 */
const GAP_MS = 110;
const LAND_MS = 20_000;
/** 땅에서 고개를 들고 숙이는 것을 다시 보는 사이(ms) */
const PECK_MS = 700;

export class Pigeons {
  private birds: Phaser.GameObjects.Image[] = [];
  private beat = -1;
  private flying = false;

  constructor(private readonly host: PigeonHost) {}

  leave() {
    this.birds = [];
  }

  /** 들어왔을 때와 방향이 바뀌었을 때 */
  lay() {
    if (!this.birds.length) {
      for (const name of [STAND, PECK, FLY]) this.host.texture(name);
      this.birds = HOMES.map(() => {
        const image = this.host.scene.add.image(0, 0, STAND).setOrigin(0.5, 1);
        this.host.keep(image);
        return image;
      });
    }
    this.settle();
  }

  private settle() {
    this.beat = -1;
    this.birds.forEach((image, i) => {
      const [turn, far] = HOMES[i];
      const [x, y] = [HUB + Math.cos((turn * Math.PI) / 180) * far, HUB + Math.sin((turn * Math.PI) / 180) * far];
      const p = gridToWorld(x, y);
      image.setTexture(STAND).setScale(1).setFlipX(i % 3 === 1).setPosition(Math.round(p.x), Math.round(p.y) + 1).setDepth(depthOf(x - 0.5, y - 0.5) + 0.3);
    });
  }

  /** past는 정각에서 지난 ms */
  update(now: number, past: number) {
    if (past < LAND_MS) {
      this.flying = true;
      this.fly(past);
      return;
    }
    if (this.flying) {
      this.flying = false;
      this.settle();
    }
    const beat = Math.floor(now / PECK_MS);
    if (beat === this.beat) return;
    this.beat = beat;
    const p = gridToWorld(HUB, HUB);
    if (!this.host.seen(p.x, p.y)) return;
    this.birds.forEach((image, i) => {
      const peck = ((beat + i * 5) * 7919) % 11 < 4;
      const name = peck ? PECK : STAND;
      if (image.texture.key !== name) image.setTexture(name);
    });
  }

  private fly(past: number) {
    this.birds.forEach((image, i) => {
      const [turn, far] = HOMES[i];
      const from = i * GAP_MS;
      const s = Math.max(0, Math.min(1, (past - from) / (LAND_MS - 2400 - from + (i % 5) * 500)));
      const up = Math.sin(Math.PI * s);
      const way = i % 4 === 3 ? -1 : 1;
      const at = (q: number) => {
        const a = (turn * Math.PI) / 180 + way * 2 * Math.PI * 3 * q * q * (3 - 2 * q);
        const r = far + Math.sin(Math.PI * q) * (2 + (i % 5) * 1.3);
        return [HUB + Math.cos(a) * r, HUB + Math.sin(a) * r] as const;
      };
      const [x, y] = at(s);
      const p = gridToWorld(x, y);
      if (s === 0 || s === 1) {
        if (image.texture.key !== STAND) image.setTexture(STAND).setScale(1);
      } else {
        const next = at(Math.min(1, s + 0.002));
        const beat = Math.floor((past + i * 37) / 90) % 3;
        image.setTexture(FLY).setScale(1, beat === 0 ? 1 : beat === 1 ? 0.75 : -0.6).setFlipX(gridToWorld(next[0], next[1]).x > p.x);
      }
      image.setPosition(Math.round(p.x), Math.round(p.y - up ** 0.7 * (96 + (i % 6) * 13)) + 1).setDepth(depthOf(x - 0.5, y - 0.5) + 0.3);
    });
  }
}
