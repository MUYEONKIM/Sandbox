import Phaser from 'phaser';
import { behindCity } from '../art/hellCity';
import { depthOf, gridToWorld, projectView, turnPoint, viewTurn } from '../iso';
import { hillSize, type HillMap } from './hillMaps';
import type { CityWall } from './outland';

/**
 * 담으로 둘린 잿빛 마당(Outland.still.city)의 움직임(2026-12-28): 재가 드문드문 내리고, 하늘에서 드리운 굵은 사슬이 아주 조금 흔들린다.
 * 사슬은 미리 그려 둔 다섯 장을 바꿔 끼우고, 재는 자리만 옮긴다. 움직임을 줄인 기기에서는 사슬이 멈춰 있고 재가 내리지 않는다.
 */
const CHAIN = 'hell-chain';
const CHAIN_W = 24;
const CHAIN_H = 236;
const CHAIN_FRAMES = 5;
/** 한 장이 머무는 동안(ms). 가운데에서 끝으로 갔다 돌아온다. */
const SWAY_MS = 460;
const SWAY = [2, 3, 4, 4, 3, 2, 1, 0, 0, 1];
/** 맵 밖 사슬의 끝이 바닥보다 내려간 만큼(px) */
const BELOW = 46;
const ASH = 'hell-ash';
const ASH_COUNT = 16;
const ASH_MS = 50;
/** 사람과 물건 위, 이름표와 말풍선 아래 */
const DEPTH_ASH = 49_000;
/** 바깥 그림(-1) 위, 바닥(0) 아래 */
const DEPTH_FAR = -0.9;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** 굵은 쇠사슬: 앞을 보는 고리와 옆을 보는 고리가 번갈아 이어진다. 위로 갈수록 어둠에 묻힌다. */
function chainArt() {
  const c = document.createElement('canvas');
  c.width = CHAIN_W * CHAIN_FRAMES;
  c.height = CHAIN_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const image = g.createImageData(c.width, c.height);
  const LINK = 13;
  for (let f = 0; f < CHAIN_FRAMES; f++) {
    for (let y = 0; y < CHAIN_H; y++) {
      // 끝은 고정되고 가운데가 휜다.
      const bend = Math.round(Math.sin((y / CHAIN_H) * Math.PI) * (f - 2) * 1.1);
      const at = y % LINK;
      const flat = Math.floor(y / LINK) % 2 === 0;
      const gone = Math.max(0, 1 - y / (CHAIN_H * 0.62));
      for (let x = -5; x <= 5; x++) {
        let tone = 0;
        if (flat) {
          const d = Math.hypot(x / 5, (at - 6) / 8.6);
          if (d <= 1 && d > 0.52) tone = d > 0.9 ? 0x141317 : x < 0 ? 0x77747c : 0x47454c;
        } else if (Math.abs(x) <= 2) tone = Math.abs(x) === 2 ? 0x141317 : x < 0 ? 0x68656d : x ? 0x35333a : 0x515058;
        // 옆 고리의 끝이 앞 고리의 구멍으로 들어간다.
        if (!tone && Math.abs(x) <= 1 && (at < 3 || at > 9)) tone = 0x3a383f;
        if (!tone) continue;
        const X = CHAIN_W / 2 + x + bend;
        const k = 1 - gone * 0.6;
        const i = (f * CHAIN_W + X + y * c.width) * 4;
        image.data[i] = ((tone >> 16) & 255) * k + 26 * (1 - k);
        image.data[i + 1] = ((tone >> 8) & 255) * k + 13 * (1 - k);
        image.data[i + 2] = (tone & 255) * k + 16 * (1 - k);
        image.data[i + 3] = Math.round((1 - Math.min(1, gone * 1.2)) * 10) * 25.5;
      }
    }
  }
  g.putImageData(image, 0, 0);
  return c;
}

/** 재 한 점: 가로로 조금 긴 옅은 잿빛 */
function ashArt() {
  const c = document.createElement('canvas');
  c.width = 6;
  c.height = 2;
  const g = c.getContext('2d')!;
  g.fillStyle = '#b9b2b2';
  g.fillRect(0, 0, 2, 1);
  g.fillRect(4, 0, 1, 1);
  g.fillStyle = '#8d8687';
  g.fillRect(1, 1, 1, 1);
  return c;
}

interface Flake {
  image: Phaser.GameObjects.Image;
  /** 떠내려온 거리(px), 떨어지는 빠르기(px/초), 흔들리는 때의 어긋남 */
  x: number;
  y: number;
  fall: number;
  late: number;
}

export class HellAir {
  private chains: { image: Phaser.GameObjects.Image; x: number; y: number; land: boolean; late: number; frame: number }[] = [];
  private flakes: Flake[] = [];
  private walls: readonly CityWall[] = [];
  private size = 0;
  private at = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  /** keep에 넘긴 그림은 맵을 떠날 때 부르는 쪽이 지운다. */
  enter(data: HillMap, keep: (image: Phaser.GameObjects.Image) => void) {
    this.leave();
    const city = data.outland?.still?.city;
    if (!city) return;
    const { textures, add } = this.scene;
    if (!textures.exists(CHAIN)) {
      const made = textures.addCanvas(CHAIN, chainArt())!;
      for (let f = 0; f < CHAIN_FRAMES; f++) made.add(f, 0, f * CHAIN_W, 0, CHAIN_W, CHAIN_H);
    }
    if (!textures.exists(ASH)) {
      const made = textures.addCanvas(ASH, ashArt())!;
      made.add(0, 0, 0, 0, 2, 2);
      made.add(1, 0, 4, 0, 1, 1);
    }
    this.size = hillSize(data);
    this.walls = city.walls;
    city.chains.forEach(([x, y], i) => {
      const image = add.image(0, 0, CHAIN, 2).setOrigin(0.5, 1);
      this.chains.push({ image, x, y, land: (data.rows[y]?.[x] ?? ' ') !== ' ', late: i * 3, frame: 2 });
      keep(image);
    });
    this.relayout();
    if (calm?.matches) return;
    for (let i = 0; i < ASH_COUNT; i++) {
      const image = add.image(0, 0, ASH, i % 3 ? 0 : 1).setDepth(DEPTH_ASH).setAlpha(0.34 + (i % 4) * 0.1);
      this.flakes.push({ image, x: Math.random(), y: Math.random(), fall: 9 + (i % 5) * 3, late: i * 1.9 });
      keep(image);
    }
  }

  leave() {
    this.chains = [];
    this.flakes = [];
  }

  /** 화면을 돌린 뒤: 사슬을 새 방향에 맞춘다. 마당 앞에 오는 사슬은 사람을 가리고 담 뒤의 것은 담 위에 그려지므로 감춘다. */
  relayout() {
    const middle = projectView(this.size / 2, this.size / 2).y;
    for (const { image, x, y, land } of this.chains) {
      const at = gridToWorld(x + 0.5, y + 0.5);
      image.setPosition(Math.round(at.x), Math.round(at.y) + (land ? 2 : BELOW)).setDepth(land ? depthOf(x, y) + 5 : DEPTH_FAR);
      const v = turnPoint(x + 0.5, y + 0.5, viewTurn(), this.size);
      const y0 = projectView(v.x, v.y).y;
      image.setVisible(land ? y0 < middle - 24 : y0 < middle - 60 && !behindCity(this.walls, viewTurn(), x + 0.5, y + 0.5));
    }
  }

  update(time: number) {
    if (time < this.at || (!this.flakes.length && !this.chains.length) || calm?.matches) return;
    const passed = Math.min(200, time - this.at + ASH_MS);
    this.at = time + ASH_MS;
    for (const chain of this.chains) {
      const frame = SWAY[(Math.floor(time / SWAY_MS) + chain.late) % SWAY.length];
      if (frame === chain.frame) continue;
      chain.frame = frame;
      chain.image.setFrame(frame, false, false);
    }
    const view = this.scene.cameras.main.worldView;
    if (!view.width) return;
    // 재는 땅에 붙어 있는 것처럼 보이게 월드 자리로 두고, 화면을 벗어나면 반대쪽에서 다시 든다.
    for (const flake of this.flakes) {
      flake.y += (flake.fall * passed) / 1000;
      flake.x += (Math.sin(time / 1700 + flake.late) * 5 * passed) / 1000;
      const x = flake.x + flake.late * 97;
      const y = flake.y + flake.late * 61;
      flake.image.setPosition(Math.round(view.x + ((((x - view.x) % view.width) + view.width) % view.width)), Math.round(view.y + ((((y - view.y) % view.height) + view.height) % view.height)));
    }
  }
}
