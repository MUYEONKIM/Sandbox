import type Phaser from 'phaser';
import { sound } from '../sound/engine';
import type { Tile } from './world';

/**
 * 빛버섯(2026-12-27, HillSpots.glow): 꺼진 채로 서 있다가 내가 가까이 가면 하나씩 켜지고, 떠난 뒤 한동안 남았다가 천천히 꺼진다. 나에게만 보이고 서버에 적지 않는다.
 * 켜진 버섯 둘레에는 터의 몬스터가 들어오지 않는다(plainMobs.ts).
 * 가벼움: 켜고 끌 때 텍스처와 빛의 진하기만 바꾼다. 거리는 내가 칸을 옮겼을 때와 0.5초마다만 잰다.
 */
export interface CapArt {
  image: Phaser.GameObjects.Image;
  /** 켜진 텍스처와 꺼진 텍스처. 크기와 땅 점이 같다 */
  on: string;
  off: string;
}
export interface CapsHost {
  scene: Phaser.Scene;
  cap(x: number, y: number): CapArt | undefined;
  /** 밤 빛의 진하기(0~1) */
  light(x: number, y: number, power: number): void;
}

/** 이만큼(칸) 가까우면 켜지고, 켜진 것 둘레 이만큼에는 몬스터가 들어오지 않는다 */
const NEAR = 3;
const REACH = 2.5;
/** 떠난 뒤 켜져 있는 때와 꺼지는 데 걸리는 때(ms) */
const STAY_MS = 60_000;
const OUT_MS = 2600;
/** 여러 개가 함께 켜질 때 하나씩 띄우는 사이 */
const GAP_MS = 150;
const LOOK_MS = 500;
const ON_MS = 320;
/** 꺼져 가는 그림에 곱하는 빛깔(꺼진 그림의 밝기와 비슷하게) */
const DIM = [0x62, 0x74, 0x86] as const;

interface Cap {
  readonly x: number;
  readonly y: number;
  readonly art: CapArt;
  state: 'off' | 'wait' | 'on' | 'fading';
  /** 켤 때(wait)나 꺼질 때(on) */
  at: number;
  power: { k: number };
}

export class PlainCaps {
  private readonly caps: Cap[] = [];
  private readonly shone = new Set<number>();
  private lookAt = 0;
  private cell = -1;
  private nextAt = 0;

  constructor(
    private readonly host: CapsHost,
    cells: readonly (readonly [number, number])[],
  ) {
    for (const [x, y] of cells) {
      const art = host.cap(x, y);
      if (art) this.caps.push({ x, y, art, state: 'off', at: 0, power: { k: 0 } });
    }
  }

  /** 켜진 버섯의 둘레인지 */
  covers(x: number, y: number) {
    return this.shone.has(x * 1000 + y);
  }

  get lit() {
    return this.caps.filter(({ state }) => state === 'on').length;
  }

  update(me: Tile) {
    const now = this.host.scene.time.now;
    const cell = me.x * 1000 + me.y;
    if (cell === this.cell && now < this.lookAt) return;
    this.cell = cell;
    this.lookAt = now + LOOK_MS;
    const near = this.caps.map((cap) => ({ cap, far: Math.hypot(cap.x - me.x, cap.y - me.y) })).filter(({ far }) => far <= NEAR);
    near.sort((a, b) => a.far - b.far);
    for (const { cap } of near) {
      if (cap.state === 'on') cap.at = now + STAY_MS;
      else if (cap.state !== 'wait') {
        cap.state = 'wait';
        cap.at = Math.max(now, this.nextAt);
        this.nextAt = cap.at + GAP_MS;
        this.host.scene.time.delayedCall(cap.at - now, () => this.light(cap));
      }
    }
    for (const cap of this.caps) if (cap.state === 'on' && now >= cap.at) this.fade(cap);
  }

  private light(cap: Cap) {
    const { scene } = this.host;
    if (cap.state !== 'wait' || !cap.art.image.scene) return;
    const { image, on } = cap.art;
    cap.state = 'on';
    cap.at = scene.time.now + STAY_MS;
    scene.tweens.killTweensOf([cap.power, image]);
    image.setTexture(on, '__BASE').clearTint().setScale(1);
    this.shine();
    sound.play('trip_glow');
    scene.tweens.add({ targets: image, scale: 1.16, duration: 130, yoyo: true, ease: 'Sine.easeOut' });
    scene.tweens.add({ targets: cap.power, k: 1, duration: ON_MS, onUpdate: () => this.host.light(cap.x, cap.y, cap.power.k) });
  }

  private fade(cap: Cap) {
    const { image, off } = cap.art;
    cap.state = 'fading';
    this.shine();
    this.host.scene.tweens.add({
      targets: cap.power,
      k: 0,
      duration: OUT_MS,
      onUpdate: () => {
        const { k } = cap.power;
        const [r, g, b] = DIM.map((v) => Math.round(v + (255 - v) * k));
        image.setTint((r << 16) | (g << 8) | b);
        this.host.light(cap.x, cap.y, k);
      },
      onComplete: () => {
        if (cap.state === 'fading') cap.state = 'off';
        image.setTexture(off, '__BASE').clearTint();
      },
    });
  }

  /** 몬스터가 들어오지 않는 칸을 다시 모은다 */
  private shine() {
    this.shone.clear();
    const r = Math.floor(REACH);
    for (const { x, y, state } of this.caps) {
      if (state !== 'on') continue;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.hypot(dx, dy) <= REACH) this.shone.add((x + dx) * 1000 + y + dy);
    }
  }

  destroy() {
    for (const cap of this.caps) {
      cap.state = 'off';
      this.host.scene.tweens.killTweensOf([cap.power, cap.art.image]);
    }
    this.caps.length = 0;
    this.shone.clear();
  }
}
