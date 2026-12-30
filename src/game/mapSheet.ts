import Phaser from 'phaser';
import { sheetDraw } from './mapSheetDraw';
import { forgetMasks } from './alphaMask';

/** 한 장의 폭과 가장 큰 높이(px). 놀이공원의 한 방향은 높이 1000쯤이다. 넘치면 남은 것만 제 그림으로 그린다. */
const WIDTH = 2048;
const HEIGHT = 2048;
/** 이보다 큰 그림(성, 땅)은 넣지 않는다: 몇 장 되지 않아 모아도 줄지 않고 자리만 차지한다. */
const BIG = 400;
const KEY = '__map-sheet-';

/** 화면을 돌린 뒤 한 프레임에 쓰는 시간(ms) */
const STEP_MS = 2;

/**
 * 맵에 선 움직이지 않는 그림의 조각을 텍스처 한 장에 모은다(2026-12-30). 한 번에 묶어 그릴 수 있는 텍스처는 PC 열여섯 장, 휴대폰 여덟 장이라,
 * 서로 다른 소품이 140가지 섞인 놀이공원은 한 프레임에 45번을 나누어 그렸다. 모으면 4번이고, 그만큼 CPU 시간이 준다.
 * 화면을 돌리면 제 텍스처로 돌려놓고 지금 방향의 것으로 새로 만든다: 땅의 옆면은 같은 이름으로 방향마다 다시 그려서 남겨 두면 옛 모습이 나온다.
 */
export class MapSheet {
  private key = '';
  private ungroup?: () => void;
  private count = 0;
  /** 조각의 이름 → 원래 텍스처와 프레임 */
  private origins = new Map<string, readonly [string, string]>();
  private work: Generator<void, void, void> | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  /** 맵에 들어올 때는 한 번에(now), 화면을 돌린 뒤에는 step으로 나누어 만든다. */
  pack(images: Iterable<Phaser.GameObjects.Image>, skip: ReadonlySet<Phaser.GameObjects.Image>, now: boolean) {
    const { textures } = this.scene;
    const list = [...images];
    this.ungroup?.();
    this.ungroup = undefined;
    if (this.key) {
      for (const image of list) {
        const from = image.active && image.texture.key === this.key ? this.origins.get(image.frame.name) : undefined;
        if (from) swap(image, ...from);
      }
      textures.remove(this.key);
      forgetMasks(this.key);
      this.key = '';
    }
    this.work = this.build(list, skip);
    if (now) while (this.work) this.advance();
  }

  /** 매 프레임. 만들 것이 없으면 아무것도 하지 않는다. */
  step() {
    if (!this.work) return;
    for (const end = performance.now() + STEP_MS; this.work && performance.now() < end; ) this.advance();
  }

  private advance() {
    if (this.work?.next().done) this.work = null;
  }

  private *build(images: readonly Phaser.GameObjects.Image[], skip: ReadonlySet<Phaser.GameObjects.Image>) {
    const { textures } = this.scene;
    const wanted: (readonly [Phaser.GameObjects.Image, string])[] = [];
    const frames = new Map<string, Phaser.Textures.Frame>();
    for (const image of images) {
      const { texture, frame } = image;
      // cv/: 시간대마다 바꿔 끼우는 풍경, doors/: 여닫는 문(프레임만 바꾼다)
      if (!image.active || skip.has(image) || image.isCropped || frame.customPivot || /^(__|cv\/|doors\/)/.test(texture.key)) continue;
      const { cutWidth: w, cutHeight: h } = frame;
      // 여백을 잘라 둔 프레임은 자리 셈이 달라 그대로 둔다.
      if (!w || !h || w > BIG || h > BIG || frame.realWidth !== w || frame.realHeight !== h || frame.source.scaleMode !== Phaser.ScaleModes.NEAREST) continue;
      const name = `${texture.key}|${frame.name}`;
      wanted.push([image, name]);
      frames.set(name, frame);
    }
    if (!frames.size) return;
    yield;
    const spots = new Map<string, readonly [number, number, number, number]>();
    let x = 0;
    let y = 0;
    let row = 0;
    for (const [name, { cutWidth: w, cutHeight: h }] of [...frames].sort(([, a], [, b]) => b.cutHeight - a.cutHeight)) {
      if (x + w > WIDTH) {
        x = 0;
        y += row;
        row = 0;
      }
      if (y + h > HEIGHT) continue;
      spots.set(name, [x, y, w, h]);
      x += w + 1;
      row = Math.max(row, h + 1);
    }
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = y + row;
    // CPU 캔버스가 텍스처로 올리기 빠르다.
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    const origins = new Map<string, readonly [string, string]>();
    for (const [name, [left, top, w, h]] of spots) {
      const frame = frames.get(name)!;
      g.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, w, h, left, top, w, h);
      origins.set(name, [frame.texture.key, frame.name]);
      yield;
    }
    const key = KEY + ++this.count;
    const made = textures.addCanvas(key, canvas)!;
    for (const [name, spot] of spots) made.add(name, 0, ...spot);
    this.key = key;
    this.origins = origins;
    yield;
    this.ungroup = sheetDraw(this.scene, made);
    let done = 0;
    for (const [image, name] of wanted) {
      // 만드는 동안 지우거나 다시 입힌 그림은 그대로 둔다.
      if (!image.active || !origins.has(name) || `${image.texture.key}|${image.frame.name}` !== name) continue;
      swap(image, key, name);
      if (++done % 50 === 0) yield;
    }
  }

  /** 맵을 떠날 때. 그림을 모두 지운 뒤에 부른다. */
  clear() {
    this.work = null;
    this.ungroup?.();
    this.ungroup = undefined;
    if (!this.key) return;
    this.scene.textures.remove(this.key);
    forgetMasks(this.key);
    this.key = '';
  }
}

function swap(image: Phaser.GameObjects.Image, key: string, frame: string) {
  const { displayOriginX, displayOriginY } = image;
  image.setTexture(key, frame).setDisplayOrigin(displayOriginX, displayOriginY);
}
