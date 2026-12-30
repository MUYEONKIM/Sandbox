import Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, viewDir } from '../iso';
import type { FairHost } from './fairRides';

// 두 기둥 사이의 깃발 줄. 정문에서 성까지 트인 길은 가로지르지 않는다.
const FLAGS = [[38, 71, 45, 71], [56, 58, 62, 58], [74, 51, 74, 57], [72, 81, 80, 81]] as const;
const PROPS: [SpriteName, number, number, number?][] = [];
for (const [x, y, u, v] of FLAGS) PROPS.push(['city/bf-string-post', x, y], ['city/bf-string-post', u, v]);
const FLOATS = ['city/bf-float-castle', 'city/bf-float-carousel', 'city/bf-float-moon'] as const;
export const PARK_ART = [...new Set(PROPS.map(([name]) => name)), ...FLOATS];

// 양 끝에서 잠시 멈추는 산책길. 큰길 양편의 손님은 행렬을 향해 돌아선다.
const PATHS = [
  [45, 57, 45, 69], [54, 57, 54, 69], [45, 73, 45, 82], [54, 75, 54, 82],
  [36, 63, 36, 66], [38, 58, 43, 58], [48, 58, 48, 70], [51, 73, 51, 84],
  [66, 48, 66, 60], [69, 78, 76, 78], [33, 38, 33, 59], [75, 48, 86, 48],
  [21, 73, 31, 73], [50, 13, 60, 13], [69, 34, 80, 34], [18, 40, 18, 56],
] as const;

type Image = Phaser.GameObjects.Image;

export class FairPark {
  private props: Image[];
  private flags: Image[];
  private guests: Image[];
  private tick = -1;
  private sort = -1;
  private sorting = true;
  private floats: Image[];
  private band: Image[];
  private instruments: Phaser.GameObjects.Graphics[];
  private show: Fireworks;
  private watching = false;

  constructor(private host: FairHost) {
    this.props = PROPS.map(([name]) => this.add(host.texture(name)).setOrigin(0.5, 1));
    this.flags = FLAGS.map(() => this.add(host.guestAtlas()).setOrigin(0, 0));
    this.show = new Fireworks(host);
    this.floats = FLOATS.map(name => this.add(host.texture(name)).setOrigin(0.5, 1).setVisible(false));
    this.band = Array.from({ length: 6 }, (_, i) => this.person(12 + i % 4));
    this.instruments = this.band.map(() => host.scene.add.graphics().setVisible(false));
    this.guests = PATHS.map((_, i) => this.person(i));
  }

  private add(texture: string, frame?: string) {
    const img = this.host.scene.add.image(0, 0, texture, frame);
    this.host.keep(img);
    return img;
  }

  private person(i: number) {
    return this.add(this.host.guestAtlas(), 'passer_' + i + ':f-idle0').setOrigin(0.5, 39 / 40).setVisible(false);
  }

  destroy() {
    for (const g of this.instruments) g.destroy();
    this.show.destroy();
    // 그림은 맵이 지우고(host.keep), 깃발 줄의 텍스처는 그다음에 지운다.
    const { textures } = this.host.scene;
    for (const image of this.flags) if (image.active) image.setVisible(false).setTexture(this.host.guestAtlas());
    FLAGS.forEach((_, i) => textures.exists(`fair-flags-${i}`) && textures.remove(`fair-flags-${i}`));
  }

  relayout() {
    FLOATS.forEach((name, i) => {
      const art = this.host.art(name, 3, 2);
      this.floats[i].setTexture(this.host.texture(art.name)).setFlipX(art.flip);
    });
    PROPS.forEach(([name, x, y, w = 1], i) => {
      const p = gridToWorld(x + w / 2, y + 0.5);
      const art = this.host.art(name, w, 1);
      this.props[i].setTexture(this.host.texture(art.name)).setFlipX(art.flip)
        .setPosition(p.x, p.y + (w + 1) * 4).setDepth(depthOf(x + (w - 1) / 2, y) + 1);
    });
    // 깃발 줄은 방향이 바뀔 때 한 번 그려 그림으로 둔다. 도형(Graphics)으로 두면 화면 밖에 있어도 프레임마다 다시 짜 맞춘다.
    FLAGS.forEach(([x, y, u, v], i) => {
      const a = gridToWorld(x + 0.5, y + 0.5);
      const b = gridToWorld(u + 0.5, v + 0.5);
      const left = Math.min(a.x, b.x) - 6, top = Math.min(a.y, b.y) - 56;
      const width = Math.ceil(Math.abs(a.x - b.x)) + 12, height = Math.ceil(Math.abs(a.y - b.y)) + 30;
      const { textures } = this.host.scene, key = `fair-flags-${i}`;
      if (textures.exists(key)) textures.remove(key);
      const texture = textures.createCanvas(key, width, height)!, c = texture.context;
      const at = (t: number) => [Math.round(a.x + t * (b.x - a.x) - left), Math.round(a.y + t * (b.y - a.y) - 52 + 40 * t * (1 - t) - top)] as const;
      const steps = Math.max(width, height) * 2;
      c.fillStyle = '#855237';
      for (let j = 0; j <= steps; j++) c.fillRect(...at(j / steps), 1, 1);
      for (let j = 1; j <= 31; j += 2) {
        const [px, py] = at(j / 32);
        c.fillStyle = ['#d54343', '#ffd256', '#299d97', '#fff7cc'][(j >> 1) % 4];
        for (let row = 0; row < 9; row++) {
          const half = Math.round(4 * (1 - row / 9));
          c.fillRect(px - half, py + row, half * 2 + 1, 1);
        }
      }
      texture.refresh();
      this.flags[i].setTexture(key).setPosition(left, top).setDepth(depthOf((x + u) / 2, (y + v) / 2) + 2);
    });
  }

  private walk(img: Image, id: number, x: number, y: number, dx: number, dy: number, time: number, moving: boolean) {
    const p = gridToWorld(x + 0.5, y + 0.5);
    const v = this.host.scene.cameras.main.worldView;
    if (p.x < v.left - 24 || p.x > v.right + 24 || p.y < v.top - 16 || p.y > v.bottom + 56) {
      if (img.visible) img.setVisible(false);
      return;
    }
    const dir = viewDir(dx, dy);
    const pose = (dir.dx + dir.dy < 0 ? 'b-' : 'f-') + (moving ? 'walk' + (Math.floor(time / 160) % 4) : 'idle0');
    const frame = 'passer_' + id + ':' + pose;
    if (img.frame.name !== frame) img.setFrame(frame, false, false);
    img.setFlipX(dir.dx > dir.dy).setPosition(p.x, p.y - this.host.lift(Math.round(x), Math.round(y)));
    if (this.sorting || !img.visible) {
      const depth = depthOf(x, y) + 3;
      if (img.depth !== depth) img.setDepth(depth);
    }
    if (!img.visible) img.setVisible(true);
  }

  /** pace: 탈것을 옮기는 간격(ms). 손님은 그보다 조금 느리게 옮긴다. */
  update(time: number, force: boolean, pace = 40) {
    const tick = Math.floor(time / (pace * 1.5));
    if (this.tick === tick && !force) return;
    this.tick = tick;
    // 앞뒤 차례는 1초에 다섯 번만 바꾼다: 바꿀 때마다 맵의 그림 전부를 다시 줄 세운다(fairRides.ts SORT_MS와 같은 때).
    const sort = Math.floor(time / 200);
    this.sorting = force || sort !== this.sort;
    this.sort = sort;
    this.show.update(time);
    const hour = time % 3600000;
    const parade = hour < 120000;
    if (parade || this.watching) this.march(hour);
    this.watching = parade;
    PATHS.forEach(([x, y, u, v], i) => {
      const length = u - x + v - y;
      const duration = length * (610 + 21 * i) + 1600;
      // 행렬 동안 멈췄다가 그 자리에서 다시 걷는다. 접속 시각과 무관하게 같은 지점이다.
      const watcher = x === 45 || x === 54;
      const clock = watcher ? time - Math.floor(time / 3600000) * 120000 - Math.min(hour, 120000) : time;
      const phase = (clock + i * 3149) % (duration * 2) / duration;
      const sign = phase < 1 ? 1 : -1;
      const t = Math.min(1, (phase < 1 ? phase : 2 - phase) * duration / (duration - 1600));
      if (watcher && parade) {
        this.walk(this.guests[i], i, x, y + t * (v - y), x === 45 ? 1 : -1, 0, time, false);
        return;
      }
      this.walk(this.guests[i], i, x + t * (u - x), y + t * (v - y), sign * (u - x), sign * (v - y), time + i * 97, t < 1);
    });
  }

  private march(ms: number) {
    // 선두가 성문을 나선 뒤 2분에 마지막 악사가 정문 앞에 닿는다.
    const head = 45 + ms * 59 / 120000;
    const lane = (y: number) => 49.5 + Math.max(0, 1 - (y - 45) / 3) * 1.5;
    const alpha = (y: number) => Math.min(1, y - 45, 88 - y);
    this.floats.forEach((image, i) => {
      const y = head - 4 - i * 4;
      const x = lane(y);
      const p = gridToWorld(x + 0.5, y + 0.5);
      const v = this.host.scene.cameras.main.worldView;
      const visible = alpha(y) > 0 && p.x > v.left - 48 && p.x < v.right + 48 && p.y > v.top - 28 && p.y < v.bottom + 128;
      image.setVisible(visible);
      if (visible) image.setAlpha(alpha(y)).setPosition(p.x, p.y + 20 - this.host.lift(Math.round(x), Math.round(y)))
        .setDepth(depthOf(x, y) + 2);
    });
    this.band.forEach((image, i) => {
      const y = head - (i < 3 ? 0 : 16);
      const x = lane(y) + (i % 3 - 1) * 1.15;
      const g = this.instruments[i];
      if (alpha(y) <= 0) image.setVisible(false);
      else this.walk(image, 12 + i % 4, x, y, 0, 1, ms, true);
      g.setVisible(image.visible);
      if (!image.visible) return;
      image.setAlpha(alpha(y));
      const side = image.flipX ? 1 : -1;
      const drum = i % 3 !== 1;
      const beat = Math.floor(ms / 160) % 2;
      g.clear().setPosition(image.x, image.y).setDepth(image.depth + 0.1).setAlpha(image.alpha);
      g.fillStyle(0x492134).fillRect(-7, -40, 14, 9);
      g.fillStyle(0xc43537).fillRect(-6, -39, 12, 6);
      g.fillStyle(0xffda70).fillRect(-6, -35, 12, 2).fillRect(0, -44, 2, 6);
      g.fillStyle(0xfff4d0).fillRect(-1, -46, 4, 4);
      if (drum) {
        const d = 8 * side - 6;
        g.fillStyle(0x733535).fillRect(d, -17, 13, 9);
        g.fillStyle(0xd03f40).fillRect(d + 1, -16, 11, 7);
        g.fillStyle(0xffde7c).fillRect(d, -17, 13, 2).fillRect(d, -10, 13, 2);
        g.fillStyle(0xfff6d8).fillRect(d + 1, -18, 11, 2).fillRect(d + 3, -23 + 4 * beat, 2, 5);
      } else {
        g.fillStyle(0x9d5c26).fillRect(side * 10 - 7, -23, 15, 4);
        g.fillStyle(0xffcd56).fillRect(side * 10 - 7, -23, 15, 2).fillRect(side * 16 - 2, -26, 4, 9);
        g.fillStyle(0xfff4ca).fillRect(side * 17 - 1, -26, 2, 8);
      }
    });
  }
}

const COLORS = [0xffbd4c, 0xf96f86, 0x6de9ec, 0xffefa6, 0xd6a3ff, 0x88ffad];
const GLOW = 'fair-firework-glow';

/** 놀이공원의 불꽃. at을 주면 그 자리(월드 px, 솟는 곳)의 하늘에 띄운다(강변의 북쪽 하늘). null이면 보이지 않는다 */
export class Fireworks {
  private sparks: Phaser.GameObjects.Graphics;
  private lights: Image[] = [];

  constructor(
    private host: Pick<FairHost, 'scene' | 'keep' | 'above'>,
    private at?: () => { x: number; y: number } | null,
  ) {
    this.sparks = host.scene.add.graphics().setDepth(host.above + 0.1).setVisible(false);
  }

  private glow() {
    const { scene } = this.host;
    if (!scene.textures.exists(GLOW)) {
      const tex = scene.textures.createCanvas(GLOW, 128, 128)!;
      const c = tex.context;
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'white');
      grad.addColorStop(1, 'transparent');
      c.fillStyle = grad;
      c.fillRect(0, 0, 128, 128);
      tex.refresh();
    }
    for (let i = 0; i < 2; i++) {
      const image = scene.add.image(0, 0, GLOW).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.host.above);
      this.host.keep(image);
      this.lights.push(image);
    }
  }

  destroy() {
    this.sparks.destroy();
  }

  update(time: number) {
    const ms = (time + 9 * 3600000) % 86400000 - 21 * 3600000;
    const g = this.sparks;
    const p = this.at ? this.at() : gridToWorld(50, 38);
    const v = this.host.scene.cameras.main.worldView;
    if (!p || ms < 0 || ms >= 180000 || p.x < v.left - 275 || p.x > v.right + 275 || p.y < v.top - 180 || p.y > v.bottom + 550) {
      if (g.visible) {
        g.clear().setVisible(false);
        for (const light of this.lights) light.setVisible(false);
      }
      return;
    }
    if (!this.lights.length) this.glow();
    g.clear().setVisible(true);
    let flash = 0;
    let tint = COLORS[0];
    // 500ms마다 한 발, 3초 수명. 한 발에 48점씩, 동시에 최대 288점.
    for (let n = Math.floor(ms / 500); n >= 0 && ms - n * 500 < 3000; n--) {
      if (n * 500 > 177000 || n % 13 === 9 || n % 13 === 10) continue;
      const age = ms - n * 500;
      const x = p.x + (n * 137 % 325) - 162;
      // 걸어서 성 앞에 섰을 때도 창 위의 폭발 지점이 화면에 든다.
      const height = Math.min(335, Math.max(122, p.y - v.top - 85));
      const y = p.y - height + (n * 67 % 89) - 30;
      const color = COLORS[n % COLORS.length];
      if (age < 650) {
        for (let j = 0; j < 9; j++) {
          const t = Math.max(0, (age - 14 * j) / 650);
          g.fillStyle(0xffe89c, 1 - j * 0.1).fillRect(p.x + (x - p.x) * t, p.y - (this.at ? 40 : 116) + (y - p.y + (this.at ? 40 : 116)) * t, 2, 3);
        }
        continue;
      }
      const t = (age - 650) / 2350;
      const radius = (56 + n % 4 * 11) * (1 - (1 - t) ** 4);
      if (t < 0.18) {
        flash = Math.max(flash, 1 - t / 0.18);
        tint = color;
      }
      for (let j = 0; j < 48; j++) {
        const a = j * Math.PI / 16 + n + t * 0.2;
        const r = j < 32 ? radius : radius * 0.55;
        const size = t < 0.23 ? 4 : 2;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const px = Math.round(x + dx * r);
        const py = Math.round(y + dy * r + 70 * t * t);
        const shine = (1 - t * t) * (0.8 + 0.2 * Math.sin(j + age / 50));
        const tail = Math.min(r, 17 * (1 - t));
        g.lineStyle(1.5, color, shine * 0.7).lineBetween(px - dx * tail, py - dy * tail - 8 * t, px, py);
        g.fillStyle(j % 5 === 0 || j >= 32 ? 0xfff9cf : color, shine).fillRect(px - 1, py - 1, size, size);
      }
    }
    const floor = gridToWorld(50, 51);
    this.lights[0].setPosition(p.x, p.y - 166).setDisplaySize(440, 270);
    this.lights[1].setPosition(floor.x, floor.y).setDisplaySize(300, 140);
    for (const light of this.lights) light.setVisible(flash > 0 && !(this.at && light === this.lights[1])).setTint(tint).setAlpha(flash * 0.38);
  }
}
