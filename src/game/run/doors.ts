import type Phaser from 'phaser';
import { ensureSprites, hasSprite, type SpriteName } from '../../art/sprites';
import { depthOf, viewDir } from '../../iso';
import type { RunCell as Cell, RunSpots } from '../runMaps';
import { RunFx, type FxHost } from '../runProps';
import { Layer, paint } from './layer';

/**
 * 칸의 할 일을 마치면 맵에 서는 문 하나(2026-12-29). 들어가면 지도가 펼쳐져 다음 칸을 고른다.
 * 자리는 맵의 RunSpots.doors 가운데 하나이고 문의 그림은 지역마다 한 장(land/door-<지역>)이다.
 * 어디에 세우고 언제 여는지는 runTrip.ts가 정하고, 여기서는 세우고 열고 누른 자리를 찾기만 한다. 문은 길을 막지 않는다.
 */
type Image = Phaser.GameObjects.Image;
export type DoorSpot = NonNullable<RunSpots['doors']>[number];

/** 문 그림의 장: 앞 닫힘, 앞 열림, 뒤 닫힘, 뒤 열림이 한 줄. FOOT은 아래 끝에서 발밑까지(px) */
const W = 76;
const H = 112;
const FOOT = 16;
/** 깊이를 칸마다 나누는 띠의 너비(px): 축으로 한 칸이 화면에서 16px이다 */
const STRIP = 16;
/** 그림을 가운데에서 양쪽으로 한 칸 너비씩 나눈 자리. 끝의 둘은 남은 너비를 다 가진다 */
const CUTS = [0, W / 2 - STRIP * 1.5, W / 2 - STRIP / 2, W / 2 + STRIP / 2, W / 2 + STRIP * 1.5, W];
const STRIPS = CUTS.slice(1).map((x, i) => [CUTS[i], x] as const);
const MID = (STRIPS.length - 1) / 2;

const LIGHT = 0xffe2b0;
const POOL_DEPTH = 0.68;
const POOL = 'run-door-pool';
const SLIT = 'run-door-slit';

const RISE_MS = 380;
const OPEN_MS = 180;
const TAP_X = 34;

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** 그림이 있는 지역과, 발밑에서 문 꼭대기까지의 높이(px). 새 지역은 여기와 sprites.ts에 더한다. 없는 지역은 평원의 문을 쓴다 */
const TOPS: Readonly<Record<string, number>> = { plain: 77, bone: 79, cave: 70, marsh: 82, cliff: 85, forest: 84, prism: 86, cloud: 76, star: 81, abyss: 63, dragon: 78, volcano: 72, hell: 90, castle: 82 };
const drawn = (land: string) => (land in TOPS ? land : 'plain');
const sheetOf = (land: string) => `land/door-${drawn(land)}` as SpriteName;
/** 문을 세우기 전에 받아 둘 그림 */
export const readyDoor = (land: string) => ensureSprites([sheetOf(land)]);
export const doorReady = (land: string) => hasSprite(sheetOf(land));

export class RunDoor {
  /** 문이 선 칸, 바라보는 쪽, 그 앞의 서는 칸 */
  readonly at: Cell;
  readonly face: Cell;
  readonly stand: Cell;
  open = false;
  dead = false;
  private readonly fx: Layer;
  private readonly dust: RunFx;
  private readonly parts: readonly Image[];
  private readonly top: number;
  /** 솟은 정도 */
  private up = 0;
  private readonly rise: Phaser.Tweens.Tween | null = null;

  /** quiet면 솟는 모습 없이 서 있다(다시 들어왔을 때, 싸움이 없는 칸) */
  constructor(host: FxHost, land: string, { at, face }: DoorSpot, quiet: boolean) {
    this.at = at;
    this.face = face;
    const [x, y] = at;
    this.stand = [x + face[0], y + face[1]];
    this.fx = new Layer(host);
    this.dust = new RunFx(host);
    this.top = TOPS[drawn(land)];
    const { scene } = host;
    paint(scene, POOL, 96, 48, (g) => {
      g.scale(1, 0.5);
      const light = g.createRadialGradient(48, 48, 2, 48, 48, 48);
      light.addColorStop(0, 'rgba(255,255,255,.8)');
      light.addColorStop(0.45, 'rgba(255,255,255,.3)');
      light.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = light;
      g.fillRect(0, 0, 96, 96);
    });
    paint(scene, SLIT, 24, 64, (g) => {
      const light = g.createRadialGradient(12, 12, 1, 12, 12, 12);
      light.addColorStop(0, 'rgba(255,255,255,.9)');
      light.addColorStop(0.35, 'rgba(255,255,255,.3)');
      light.addColorStop(1, 'rgba(255,255,255,0)');
      g.scale(1, 64 / 24);
      g.fillStyle = light;
      g.fillRect(0, 0, 24, 24);
    });
    this.parts = this.build(host.texture(sheetOf(land)), scene);
    if (quiet || calm.matches) {
      this.up = 1;
      this.lay();
      return;
    }
    this.rise = scene.tweens.add({ targets: this, up: 1, duration: RISE_MS, ease: 'Cubic.out', onStart: () => this.dust.dust(x + 0.5, y + 0.5, 4, 1.1), onUpdate: () => this.lay() });
  }

  private build(sheet: string, scene: Phaser.Scene): Image[] {
    const { fx, face } = this;
    const [x, y] = this.at;
    const texture = scene.textures.get(sheet);
    // 띠마다의 조각에 이름을 붙인다(처음 한 번).
    if (!texture.has('d0-0')) for (let col = 0; col < 4; col++) STRIPS.forEach(([x0, x1], k) => texture.add(`d${col}-${k}`, 0, col * W + x0, 0, x1 - x0, H));
    const spot = () => ({ x: x + 0.5, y: y + 0.5 });
    const foot = () => fx.ground(x + 0.5, y + 0.5);

    // 문 앞 땅에 고인 빛
    const pool = fx.put(POOL, () => ({ x: x + 0.5 + face[0] * 0.7, y: y + 0.5 + face[1] * 0.7 }), (image) => {
      const p = foot();
      const v = viewDir(face[0], face[1]);
      image.setPosition(p.x + (v.dx - v.dy) * 13, p.y + (v.dx + v.dy) * 6.5).setDepth(POOL_DEPTH);
      image.setScale(0.9 * (this.open ? 1.35 : 1)).setAlpha(this.up * (this.open ? 1 : 0.85));
    });
    pool.setTint(LIGHT).setBlendMode('ADD');

    const strips = STRIPS.map(([x0, x1], k) =>
      fx.put(sheet, spot, (image) => {
        const p = foot();
        const v = viewDir(face[0], face[1]);
        const back = v.dx < 0 || v.dy < 0;
        const flip = v.dx !== 0;
        const side = (x0 + x1) / 2 - W / 2;
        const sunk = Math.round((1 - this.up) * this.top);
        image.setFrame(`d${(back ? 2 : 0) + (this.open ? 1 : 0)}-${k}`);
        image.setOrigin(0.5, 1).setFlipX(flip).setPosition(p.x + (flip ? -side : side), p.y + FOOT + sunk);
        // 땅 밑에 있는 만큼은 그리지 않는다.
        if (sunk) image.setCrop(0, 0, x1 - x0, H - sunk);
        else image.setCrop();
        image.setDepth(depthOf(x, y) + (k - MID) * 10 - 0.4);
      }),
    );
    // 문틈에서 새는 빛
    const slit = fx.put(SLIT, spot, (image) => {
      const p = foot();
      image.setOrigin(0.5, 1).setPosition(p.x, p.y + 3).setDepth(depthOf(x, y) + (MID + 0.5) * 10 - 0.3);
      image.setScale(this.open ? 1.8 : 0.5, this.open ? 1.15 : 1.05).setAlpha(this.up < 1 ? 0 : this.open ? 0.95 : 0.9);
    });
    slit.setTint(LIGHT).setBlendMode('ADD');
    return [pool, ...strips, slit];
  }

  private lay() {
    for (const image of this.parts) this.fx.redo(image);
  }

  /** 누른 점이 문 위인지 */
  hit(wx: number, wy: number) {
    const p = this.fx.ground(this.at[0] + 0.5, this.at[1] + 0.5);
    return Math.abs(wx - p.x) <= TAP_X && wy <= p.y + 10 && wy >= p.y - this.top - 6;
  }

  /** 문이 차지하는 자리(월드 px) */
  get bounds() {
    const p = this.fx.ground(this.at[0] + 0.5, this.at[1] + 0.5);
    return { left: p.x - W / 2, right: p.x + W / 2, top: p.y - this.top - 6, bottom: p.y + 14 };
  }

  /** 문을 연다. 빛이 넓어진다 */
  swing() {
    if (this.open || this.dead) return Promise.resolve();
    this.rise?.remove();
    this.open = true;
    this.up = 1;
    this.lay();
    return new Promise<void>((done) => setTimeout(done, OPEN_MS));
  }

  destroy() {
    this.dead = true;
    this.rise?.remove();
    this.fx.destroy();
    this.dust.destroy();
  }
}
