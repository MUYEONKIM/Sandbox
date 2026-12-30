import { TRACK } from '../art/schoolLook';
import type { SpriteName } from '../art/sprites';
import { viewDir } from '../iso';
import { SCHOOLYARD } from './hills/schoolyard';
import { roofPictures, type RoofDistrict } from './roofView';
import { SNOW } from './season';

const HOUSES = ['city/hm-a-warm', 'city/hm-b-warm', 'city/hm-d-brick'] as const;
const TREES = ['city/pk-bigtree', 'city/dt-tree', 'city/hm-tree-b'] as const;
const halls = (SCHOOLYARD.buildings ?? []).filter((b) => b.sprite !== 'city/sg-main');
const DETAILS: SpriteName[] = [
  'city/pk-daisies', 'city/pk-roses', 'city/pk-hydrangea', 'city/pk-reeds', 'city/pk-lotus', 'city/pk-rocks',
  'city/dt-parasol', 'city/pk-topiary', 'city/hm-tree-a', 'city/hm-tree-b', 'city/hm-veg-pumpkin',
  'city/sg-bus', 'city/sg-bus-back', 'city/sg-climb', 'city/sc-bars', 'city/sc-goal', 'city/sc-goal-x',
  'city/sg-net', 'city/sg-net-x', 'city/dt-bench', 'city/hm-picnic', 'city/pk-clock',
  'city/sc-flag', 'city/sc-hutch', 'city/sc-sunflower', 'city/sc-scarecrow',
];
const names: SpriteName[] = [
  ...DETAILS,
  ...TREES, 'city/sg-tree', 'city/tw-pavilion', 'city/dt-lamp', 'city/sc-greenhouse', 'city/sc-stand',
  ...[...HOUSES, ...halls.map((b) => b.sprite)].flatMap((name) => [name, (name + '-back') as SpriteName]),
];

export const campus: RoofDistrict = {
  load: roofPictures('school/mountains.webp', [...new Set(names)]),
  paint({ ctx, w, h, foot, back, phase, stamps, hash, air }) {
    // 본관 중심을 기준으로 교정 칸과 같은 방향으로 투영한다. 지붕 가까이 보이는 나무와 별관은 원래 자리에서 그린다.
    const ax = viewDir(1, 0);
    const ay = viewDir(0, 1);
    const unit = 10;
    const cx = w / 2;
    const cy = back + 360;
    const point = (x: number, y: number) => {
      const u = (x - 43.5) * ax.dx + (y - 32.5) * ay.dx;
      const v = (x - 43.5) * ax.dy + (y - 32.5) * ay.dy;
      return [cx + (u - v) * unit, cy + (u + v) * unit / 2] as const;
    };
    const dark = phase === 'evening' || phase === 'dawn';
    const green = dark ? '#344969' : SNOW ? '#d1dce0' : '#93b86d';
    const sand = dark ? '#575677' : '#deca9e';
    const chalk = dark ? '#a5a1ba' : '#fff2da';
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, foot - 10, w, h);
    ctx.clip();
    const [ox, oy] = point(0, 0);
    ctx.setTransform((ax.dx - ax.dy) * unit, (ax.dx + ax.dy) * unit / 2, (ay.dx - ay.dy) * unit, (ay.dx + ay.dy) * unit / 2, ox, oy);
    const rect = (color: string, x: number, y: number, a: number, b: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, a, b);
    };
    const span = Math.ceil((w + h * 2) / (unit * 22)) + 6;
    for (let k = -span; k <= span; k++) {
      rect(air.avenue, k * 11, -span * 11, 1, span * 22);
      rect(air.avenue, -span * 11, k * 11, span * 22, 1);
    }
    rect(air.avenue, -2, -2, 92, 92);
    rect(green, 0, 0, 88, 88);
    const stone = dark ? '#505776' : '#c3b6a4';
    const grass = dark ? '#2e4953' : SNOW ? '#adc4b6' : '#94ae68';
    // 전경의 광장·흙길·화단은 교정 자료의 같은 네모를 쓴다.
    for (const [x, y, u, v, tile] of SCHOOLYARD.built ?? []) {
      const kind = tile >> 4;
      if (kind === 8 || kind === 15) continue;
      rect(kind === 12 ? grass : kind === 7 ? sand : stone, x, y, u - x + 1, v - y + 1);
    }
    for (let n = 0; n < 1100; n++) {
      const x = hash(n, 14) * 87;
      const y = hash(n, 15) * 87;
      rect(hash(n, 16) < 0.6 ? grass : chalk, x, y, 0.22 + hash(n, 17) * 0.45, 0.19);
    }
    rect(grass, 1, 75, 18, 10);
    rect(dark ? '#576575' : '#719f89', 2, 76, 16, 8);
    ctx.strokeStyle = chalk;
    ctx.lineWidth = 0.14;
    ctx.strokeRect(3, 77, 14, 6);
    ctx.strokeRect(5, 78, 10, 4);
    rect(chalk, 5, 80, 10, 0.15);
    rect(dark ? '#724953' : '#ce9169', 20, 76, 12, 10);
    rect(stone, 56, 79, 27, 6);
    rect(air.avenue, 40, 31, 8, 57);
    rect(air.avenue, 2, 37, 84, 6);
    rect(air.avenue, 61, 8, 4, 71);
    rect(air.avenue, 5, 22, 78, 3);
    rect(sand, 2, 49, 35, 25);
    const [a, y] = TRACK.a;
    const b = TRACK.b[0];
    const oval = (r: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(a - r, y - r, b - a + 2 * r, 2 * r, r);
      ctx.fill();
    };
    oval(TRACK.outer, dark ? '#783f54' : '#c86349');
    for (let r = TRACK.outer; r >= TRACK.inner; r -= 1) {
      oval(r, chalk);
      oval(r - 0.15, dark ? '#753f52' : '#c86349');
    }
    oval(TRACK.inner - 0.2, dark ? '#304964' : '#84ad59');
    ctx.strokeStyle = chalk;
    ctx.lineWidth = 0.18;
    ctx.strokeRect(10, 57.6, 19, 8.8);
    rect(chalk, 19.4, 57.6, 0.18, 8.8);
    ctx.beginPath();
    ctx.arc(19.5, 62, 2.3, 0, Math.PI * 2);
    ctx.stroke();
    rect(dark ? '#37546a' : '#528580', 54, 54, 15, 9);
    ctx.strokeRect(54, 54, 15, 9);
    rect(chalk, 61.4, 54, 0.2, 9);
    ctx.beginPath();
    ctx.ellipse(44, 13, 13, 6.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = dark ? '#254370' : '#599ca8';
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 90; i++) {
      const t = hash(i, 0) * Math.PI * 2;
      const r = Math.sqrt(hash(i, 1));
      rect(dark ? '#466287' : '#8bcbd1', 44 + 12 * r * Math.cos(t), 13 + 6 * r * Math.sin(t), 0.75, 0.17);
    }
    rect(air.avenue, 43, 12, 2, 11);
    ctx.restore();

    const list: { x: number; y: number; image: HTMLCanvasElement; flip: boolean; scale?: number }[] = [];
    const place = (name: string, x: number, y: number, face = 0, base = 5) => {
      const [px, py] = point(x, y);
      if (px < -100 || px > w + 100 || py < foot || py > h + 130) return;
      const dir = face === 0 ? ay : face === 1 ? ax : face === 2 ? viewDir(0, -1) : viewDir(-1, 0);
      const stamp = (dir.dx + dir.dy < 0 && stamps.get(name + '-back')) || stamps.get(name);
      if (stamp) {
        const scale = name.endsWith('warm') || name.endsWith('brick') ? 1.28 : 1;
        list.push({ x: px, y: py + base, image: stamp.canvas, flip: dir.dx !== 0, scale });
      }
    };
    const tree = (x: number, y: number) => place(TREES[Math.floor(hash(x, y, 5) * 3)], x, y);
    // 주택 지붕 사이의 가로수와 작은 길. 시야에 걸리는 구역만 모은다.
    for (let j = -span; j <= span; j++) for (let i = -span; i <= span; i++) {
      if (i >= 0 && i < 8 && j >= 0 && j < 8) continue;
      const x = i * 11;
      const y = j * 11;
      const [u, v] = point(x, y);
      if (u < -180 || u > w + 180 || v < foot - 115 || v > h + 210) continue;
      for (const dx of [3, 8]) for (const dy of [3, 8]) {
        const k = hash(x + dx, y + dy, 4);
        if (k < 0.2) tree(x + dx, y + dy);
        else place(HOUSES[Math.floor(k * 3)], x + dx, y + dy, dy === 3 ? 2 : 0, 15);
      }
      tree(x + 1, y + 4);
      tree(x + 6, y + 1);
    }
    for (const { sprite, x, y } of SCHOOLYARD.trees) {
      if (stamps.has(sprite)) place(sprite, x + 0.5, y + 0.5);
      else if (sprite.includes('tree') || sprite.includes('cherry') || sprite.includes('birch')) tree(x + 0.5, y + 0.5);
      else if (sprite.includes('bush')) place('city/pk-topiary', x + 0.5, y + 0.5);
    }
    for (const { sprite, x, y, w, d } of SCHOOLYARD.props ?? []) {
      if (!DETAILS.includes(sprite)) continue;
      const art = sprite.endsWith('-x') && ax.dx === 0 ? sprite.slice(0, -2) : sprite;
      place(art, x + w / 2, y + d / 2, sprite === 'city/sc-goal-x' && x < 15 ? 2 : 0, (w + d) * 2);
    }
    for (const b of halls) place(b.sprite, b.x + b.w / 2, b.y + b.d / 2, 0, (b.w + b.d) * 2);
    place('city/sg-tree', 14, 9);
    place('city/sc-stand', 15, 47);
    place('city/sc-greenhouse', 67, 6);
    place('city/tw-pavilion', 44, 12);
    for (let n = 1; n < 88; n += 2) {
      tree(n, 1); tree(n, 87); tree(1, n); tree(87, n);
      if (n > 48) { tree(38, n); tree(50, n); }
    }
    for (let n = 0; n < 200; n++) {
      const x = hash(n, 2) * 84 + 2;
      const y = hash(n, 3) * 81 + 2;
      if (y < 21 && (x < 29 || x > 59) || y > 72 && x > 51 || y > 24 && y < 29) tree(x, y);
    }

    const hedge = stamps.get('city/pk-bigtree');
    if (hedge) for (let x = -15; x < w + 20; x += 18) {
      list.push({ x, y: foot + hash(x, 3) * 14, image: hedge.canvas, flip: false });
    }
    list.sort((a, b) => a.y - b.y);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const { image, x, y, flip, scale = 1 } of list) {
      ctx.setTransform(flip ? -scale : scale, 0, 0, scale, Math.round(x), Math.round(y));
      ctx.drawImage(image, -Math.floor(image.width / 2), -image.height);
    }
    ctx.restore();
  },
};
