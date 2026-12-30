import {
  BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  NearestFilter, PlaneGeometry, SphereGeometry, SRGBColorSpace, Vector3 as V, type ShaderMaterial,
} from 'three';
import { SNOW } from '../../game/season';
import { atlas, canvas, surfaces } from '../kit/art';
import { cream, gold, iron, Model, seed, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { sheet } from './city-art';
import { bulbs, lamps } from './lamps';
import { seatmate } from './seatmate';

/**
 * 백화점 옥상과 그 둘레의 시내. 한 칸이 1이고 (0, 0, 0)은 회전목마 한가운데, x와 z는 맵의 x와 y다.
 * 옥상의 자리는 game/rooms/store.ts의 down_roof와 같고, 먼 시내는 옥상 배경(game/roofView.ts)과 같은 그림이다.
 */
const CENTER = [16, 15] as const;
export const STREET = -17;
/** 시계탑이 선 곳 */
export const CLOCK = [30, 59] as const;
const town = sheet('river-boat', 'row shops spire', { far: 'sprites/city/st-far.webp', clock: 'view3d/roof/clock.webp' });
const cards = [
  'city/pk-roses.png', 'city/pk-topiary.png', 'city/pk-hydrangea.png', 'city/dt-lamp.png',
  'city/dt-parasol.png', 'city/st-r-tea.png', 'city/st-r-gazebo.png', 'land/y-weep.png',
  'city/dt-tree.png', 'city/bf-planter-a.png', 'city/dt-stall-a.png', 'npc/walker.png',
  'city/pk-urn.png', 'land/y-seat.png', 'city/dt-bench.png', 'city/hm-potshelf.png',
];
const plants = atlas(cards);
export const load = async () => { await Promise.all([town.load(), plants.load()]); };

/** 방 안쪽 칸을 이 장면의 자리로 */
const cell = (x: number, y: number) => [x - CENTER[0], y - CENTER[1]] as const;

function floor() {
  const c = canvas(1024, 896), rand = seed(77);
  c.scale(32, 32);
  const rect = (color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const stone = ['#d8cbb6', '#cdbfa8', '#e2d6c2', '#d3c5ae'];
  for (let y = 0; y < 28; y++) for (let x = 0; x < 32; x++) {
    rect('#a4937c', x, y, 1, 1);
    rect(stone[Math.floor(rand() * 4)], x + 0.03, y + 0.03, 0.94, 0.94);
  }
  const lawn = (x: number, y: number, w: number, h: number) => {
    rect('#e5d8bf', x - 0.12, y - 0.12, w + 0.24, h + 0.24);
    rect('#6f9a4c', x, y, w, h);
    for (let i = 0; i < w * h * 14; i++) rect(['#83ad58', '#5c8742', '#96bb66'][i % 3], x + rand() * w, y + rand() * h, 0.08, 0.16);
  };
  const deck = (x: number, y: number, w: number, h: number) => {
    for (let i = 0; i < h * 2; i++) {
      rect(['#a87850', '#9c6d47', '#b5845a'][i % 3], x, y + i / 2, w, 0.5);
      rect('#6d4a32', x, y + i / 2, w, 0.05);
      rect('#6d4a32', x + rand() * w, y + i / 2, 0.06, 0.5);
    }
  };
  lawn(0, 0, 12, 10); lawn(0, 12, 9, 16); lawn(23, 10, 9, 12);
  deck(13, 0, 14, 8); deck(9, 22, 10, 6);
  for (let y = 13; y < 28; y++) for (let x = 2; x < 6; x++) rect(['#e6d4ae', '#dcc89f', '#efe0be'][Math.floor(rand() * 3)], x, y, 0.95, 0.95);
  const disc = (color: string, x: number, y: number, r: number) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, tau); c.fill(); };
  c.save(); c.translate(5.5, 5); c.scale(1, 0.86);
  disc('#d9c9a8', 0, 0, 3.9); disc('#3f8d9c', 0, 0, 3.5); disc('#58a9b2', 0, 0, 2.9);
  for (let i = 0; i < 40; i++) rect('#a6dbe0', rand() * 5 - 2.6, rand() * 5 - 2.6, 0.5, 0.05);
  c.restore();
  disc('#7a6a54', 16, 15, 6); disc('#e8dcc4', 16, 15, 5.8); disc('#a08c70', 16, 15, 4.9); disc('#f0e6d2', 16, 15, 4.7);
  if (SNOW) for (let i = 0; i < 900; i++) rect('#f4f7fb', rand() * 32, rand() * 28, rand() * 0.24, 0.07);
  return c;
}

/** 불 켜진 창과 등만 남기고 어둡게 한다. */
function dim(c: CanvasRenderingContext2D, y: number, h: number, shade: readonly number[], lit: boolean) {
  const all = c.getImageData(0, y, c.canvas.width, h), p = all.data;
  for (let i = 0; i < p.length; i += 4) {
    if (lit && p[i] > 178 && p[i + 1] > 112 && p[i] - p[i + 2] > 78 && p[i] - p[i + 1] < 92) continue;
    p[i] *= shade[0]; p[i + 1] *= shade[1]; p[i + 2] *= shade[2];
  }
  c.putImageData(all, 0, y);
}
const NIGHT = [0.3, 0.34, 0.6] as const;
function lamplit(image: HTMLImageElement) {
  const c = canvas(image.width, image.height);
  c.drawImage(image, 0, 0);
  dim(c, 0, image.height, NIGHT, true);
  return c.canvas;
}

/** 네 방향을 이은 먼 시내와 구름. 밤에는 창의 노란빛만 남기고 어둡게 한다. */
function panorama(kit: Kit) {
  const w = 768, h = 128, up = 150;
  const c = canvas(w * 4, h + up), rand = seed(90);
  const image = town.image('far');
  for (let i = 0; i < 34; i++) {
    const x = rand() * w * 4, y = 14 + rand() * (up - 40), long = 40 + rand() * 70;
    c.fillStyle = kit.night ? '#5a68a055' : kit.phase === 'sunset' ? '#ffd2b0b0' : '#ffffffb8';
    for (let k = 0; k < 7; k++) {
      const t = k / 6, high = (5 + rand() * 11) * Math.sin(Math.PI * (0.12 + t * 0.76));
      c.fillRect(Math.round(x + t * long), Math.round(y - high), Math.round(long / 4), Math.round(high) + 4);
    }
  }
  // 시계탑은 앞에 따로 세우므로 먼 그림에서는 옆의 집들로 덮는다
  const flat = canvas(w, h * 4);
  flat.drawImage(image, 0, 0);
  const patch = canvas(136, h);
  const veil = patch.createLinearGradient(0, 0, 136, 0);
  veil.addColorStop(0, '#0000'); veil.addColorStop(0.2, '#000'); veil.addColorStop(0.8, '#000'); veil.addColorStop(1, '#0000');
  patch.fillStyle = veil; patch.fillRect(0, 0, 136, h);
  flat.globalCompositeOperation = 'destination-out'; flat.drawImage(patch.canvas, 466, 0);
  patch.globalCompositeOperation = 'source-in'; patch.drawImage(image, 326, 0, 136, h, 0, 0, 136, h);
  flat.globalCompositeOperation = 'lighter'; flat.drawImage(patch.canvas, 466, 0);
  const soft = 40;
  for (let i = 0; i < 4; i++) {
    const strip = canvas(w + soft, h);
    strip.drawImage(flat.canvas, 0, i * h, w, h, 0, 0, w, h);
    strip.save(); strip.translate(w * 2, 0); strip.scale(-1, 1);
    strip.drawImage(flat.canvas, w - soft, i * h, soft, h, w - soft, 0, soft, h);
    strip.restore();
    strip.globalCompositeOperation = 'destination-in';
    const edge = strip.createLinearGradient(0, 0, soft, 0);
    edge.addColorStop(0, '#0000'); edge.addColorStop(1, '#000');
    strip.fillStyle = edge; strip.fillRect(0, 0, w + soft, h);
    // 앞 장이 다음 장의 첫머리 밑에 깔리도록 한 바퀴를 이어 그린다
    for (const shift of [0, -w * 4, w * 4]) { c.globalCompositeOperation = 'destination-over'; c.drawImage(strip.canvas, i * w + shift, up); }
  }
  c.globalCompositeOperation = 'source-over';
  const shade = kit.night ? [0.24, 0.29, 0.56] : kit.phase === 'dawn' ? [0.6, 0.62, 0.8] : kit.phase === 'sunset' ? [1, 0.82, 0.74] : null;
  if (shade) dim(c, up, h, shade, kit.night);
  return c.canvas;
}

/** inClock: 시계탑 안에서 보는 중이면 탑을 그리지 않는다 */
export function roofTown(kit: Kit, material: ShaderMaterial, inClock = false) {
  const { scene } = kit;
  // 시계탑에서 보면 하늘 상자의 모서리가 기본 거리(320)보다 멀다
  kit.camera.far = 640;
  if (kit.night) {
    material.uniforms.shade.value.setRGB(0.2, 0.26, 0.49);
    material.uniforms.sun.value.setRGB(0.58, 0.42, 0.36);
  } else if (!kit.phase || kit.phase === 'morning') material.uniforms.shade.value.setRGB(0.82, 0.76, 0.72);
  const glow = kit.night || kit.phase === 'sunset' || kit.phase === 'dawn';
  const m = new Model(material), rand = seed(411);
  m.add('sky', 0xffffff, new V(0, 0, 0), 420, 420, 420);
  const stuff: { dispose(): void }[] = [];
  const texture = (image: HTMLCanvasElement | HTMLImageElement) => {
    const map = new CanvasTexture(image as HTMLCanvasElement);
    map.colorSpace = SRGBColorSpace;
    map.magFilter = NearestFilter;
    map.anisotropy = 8; // 비스듬히 보이는 벽이 세로로 뭉개지지 않게
    stuff.push(map);
    return map;
  };

  const tone = kit.night ? 0x7d84c0 : kit.phase === 'sunset' ? 0xffc496 : kit.phase === 'dawn' ? 0xb6bee0 : 0xffffff;

  // 먼 시내: 시계탑 쪽(동)은 +x+z, 강 쪽은 -x+z, 큰길은 -x-z, 산은 +x-z를 본다
  const around = new Mesh(new CylinderGeometry(165, 165, 94, 64, 1, true).scale(-1, 1, 1), new MeshBasicMaterial({ map: texture(panorama(kit)), transparent: true, depthWrite: false }));
  // 원통의 u = 0은 +z이고 안에서 보면 오른쪽으로 갈수록 u가 커진다
  around.rotation.y = Math.PI / 2;
  around.position.y = 24;
  scene.add(around);

  // 길과 큰길
  m.box(SNOW ? 0x8b98a8 : 0x8f8c88, 0, STREET - 0.5, 0, 420, 1, 420, 0, false, SNOW ? 'snow' : 'stone');
  const quads: Record<'row' | 'shops' | 'spire' | 'clock', { at: number[]; uv: number[] }> = { clock: { at: [], uv: [] }, row: { at: [], uv: [] }, shops: { at: [], uv: [] }, spire: { at: [], uv: [] } };
  /** 세운 그림 한 장: (x, z)는 아래 변의 가운데, a는 보는 쪽 */
  function wall(kind: keyof typeof quads, x: number, z: number, w: number, h: number, a: number, y = STREET) {
    const dx = Math.cos(a) * w / 2, dz = -Math.sin(a) * w / 2;
    const p = [[x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx, y + h, z + dz], [x - dx, y + h, z - dz]], t = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { quads[kind].at.push(...p[i]); quads[kind].uv.push(...t[i]); }
  }
  const slate = [0x33466e, 0x2f5b60, 0x8c3f38, 0x3a3f4e];
  const lights: number[] = [], sizes: number[] = [];
  const greens: [number, number][] = [];
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
    if ((!i && !j) || (i === 1 && j === 1)) continue;
    const x = i * 46 + (rand() - 0.5) * 3, z = j * 43 + (rand() - 0.5) * 3, far = Math.hypot(x, z);
    if (far > 152) continue;
    if (i === 2 && j === -1) { wall('spire', x, z, 34, 34, Math.PI / 2 - Math.atan2(-z, -x)); continue; }
    const kind = rand() > 0.5 ? 'row' : 'shops';
    const w = kind === 'row' ? 32 : 28, d = 24, h = w * (kind === 'row' ? 234 : 301) / 400;
    wall(kind, x, z + d / 2, w, h, 0); wall(kind, x, z - d / 2, w, h, Math.PI);
    wall(kind, x + w / 2, z, d, h, Math.PI / 2); wall(kind, x - w / 2, z, d, h, -Math.PI / 2);
    const roof = slate[Math.floor(rand() * 4)], base = STREET + h * 0.6;
    for (let k = 0; k < 4; k++) m.box(roof, x, base + k * 1.15, z, w - 0.7 - k * 2.1, 1.2, d - 0.7 - k * 2.1, 0, false, k ? 'brick' : undefined);
    m.box(SNOW ? 0xb4c2d4 : 0x7c818a, x, base + 4.2, z, w - 7.2, 0.3, d - 7.2, 0, false, SNOW ? 'snow' : 'stone');
    m.box(0xa84c3c, x + 6 - rand() * 12, base + 5.2, z + 3, 1.8, 3.4, 1.8, 0, false, 'brick');
    if (far < 90) {
      for (let u = -13; u <= 13; u += 6.5) greens.push([x - 19.5, z + u], [x + 19.5, z + u], [x + u, z - 16.5]);
      for (const dx of [-11, 0, 11]) {
        m.post(iron, x + dx, STREET + 1.8, z + 17, 0.18, 3.6);
        m.ball(glow ? 0xffe39a : cream, x + dx, STREET + 3.8, z + 17, 0.7, glow);
        lights.push(x + dx, STREET + 3.8, z + 17); sizes.push(1.7);
      }
    }
  }
  if (!inClock) wall('clock', CLOCK[0], CLOCK[1], 20, 35.4, Math.atan2(-CLOCK[0], -CLOCK[1]));
  for (const [kind, { at, uv }] of Object.entries(quads)) {
    if (!at.length) continue;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(at, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    scene.add(new Mesh(geo, new MeshBasicMaterial({ map: texture(kit.night ? lamplit(town.image(kind)) : town.image(kind)), color: new Color(kit.night ? 0xffffff : tone), alphaTest: 0.45, side: DoubleSide })));
  }

  // 옥상 바닥과 바깥벽
  const [x0, z0] = cell(0, 0), [x1, z1] = cell(32, 28);
  const surface = surfaces(kit, material);
  stuff.push(surface);
  const ground = new Mesh(new PlaneGeometry(32, 28), surface.surface(floor()));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2);
  scene.add(ground);
  m.box(0xe8dac0, (x0 + x1) / 2, -9.1, (z0 + z1) / 2, 32.6, 18, 28.6, 0, false, 'stone');
  m.box(gold, (x0 + x1) / 2, -0.25, (z0 + z1) / 2, 33, 0.3, 29);
  // 바깥벽의 창과 아래층 차양
  for (let k = 0; k < 4; k++) {
    const side = k % 2 === 0, long = side ? 32 : 28, sign = k < 2 ? 1 : -1;
    for (let u = 1.5; u < long; u += 2.4) for (const y of [-3.2, -7.2, -11.2]) {
      const x = side ? x0 + u : sign * 16.34 + (x0 + x1) / 2, z = side ? sign * 14.34 + (z0 + z1) / 2 : z0 + u;
      m.box(0xb98a48, x, y, z, side ? 1.3 : 0.1, 2.3, side ? 0.1 : 1.3);
      m.box(glow ? 0xffd27a : 0xf2cf84, x, y, z, side ? 1 : 0.16, 2, side ? 0.16 : 1, 0, glow);
    }
    m.box(0xb83a34, side ? (x0 + x1) / 2 : sign * 16.9, -13.4, side ? sign * 14.9 + (z0 + z1) / 2 : (z0 + z1) / 2, side ? 32 : 1.4, 0.4, side ? 1.4 : 28, 0, false, 'cloth');
  }
  // 돌난간
  for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) {
    const long = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, along = bx !== ax;
    for (const [y, h, d, color] of [[0.12, 0.24, 0.5, 0xd6c3a0], [1.12, 0.2, 0.52, 0xf6ead2]] as const) m.box(color, mx, y, mz, along ? long + 0.5 : d, h, along ? d : long + 0.5);
    for (let t = 0; t <= long; t += 0.5) {
      const x = ax + (bx - ax) * t / long, z = az + (bz - az) * t / long;
      if (t % 4 === 0) {
        m.box(0xf0e2c6, x, 0.72, z, 0.6, 1.44, 0.6);
        m.ball(gold, x, 1.62, z, 0.42);
        if (SNOW) m.box(0xf6faff, x, 1.47, z, 0.62, 0.08, 0.62);
      } else m.post(0xefe0c4, x, 0.62, z, 0.2, 0.84);
    }
  }
  // 엘리베이터 집
  const [lx, lz] = cell(30, 0.7);
  m.box(0xf0e4ca, lx, 1.5, lz, 2, 3, 1.2); m.box(gold, lx, 1.2, lz + 0.62, 1.2, 2.3, 0.08); m.box(0xb98a48, lx, 1.2, lz + 0.66, 1.04, 2.14, 0.06); m.box(0xf6ead2, lx, 3.1, lz, 2.3, 0.3, 1.5);
  // 돌다리와 망원경
  const [bx, bz] = cell(5.5, 5);
  for (let k = -4; k <= 4; k++) m.box(0x9c6238, bx + k * 0.4, 0.6 - k * k * 0.03, bz, 0.38, 0.16, 1.5, 0, false, 'wood');
  for (const s of [-0.75, 0.75]) for (let k = -4; k < 4; k++) m.beam(0x7c4526, new V(bx + k * 0.4, 1.2 - k * k * 0.03, bz + s), new V(bx + (k + 1) * 0.4, 1.2 - (k + 1) * (k + 1) * 0.03, bz + s), 0.09);
  for (const [tx, tz] of [cell(30, 16), cell(2, 10)]) {
    m.post(0xd8dce8, tx, 0.25, tz, 1.5, 0.5); m.post(gold, tx, 0.9, tz, 0.24, 1); m.beam(0xc98a38, new V(tx + 0.7, 1.2, tz + 0.1), new V(tx - 0.9, 2, tz - 0.1), 0.3); m.beam(gold, new V(tx - 0.7, 1.9, tz - 0.08), new V(tx - 1, 2.05, tz - 0.12), 0.4);
  }
  // 음악대 무대: 조개 모양 지붕
  const [sx, sz] = cell(13.5, 25.5);
  m.box(0xb46a3c, sx, 0.25, sz, 5, 0.5, 3, 0, false, 'wood'); m.box(cream, sx, 0.52, sz, 5.1, 0.08, 3.1);
  const ribs = canvas(128, 64);
  for (let k = 0; k < 8; k++) {
    ribs.fillStyle = k % 2 ? '#efd6b2' : '#f9ead0'; ribs.fillRect(k * 16, 0, 16, 64);
    ribs.fillStyle = '#c79a68'; ribs.fillRect(k * 16, 0, 1, 64);
  }
  ribs.fillStyle = '#d98f42'; ribs.fillRect(0, 58, 128, 6);
  const shell = new Mesh(new SphereGeometry(2.7, 16, 7, 0, Math.PI, 0, Math.PI / 2).scale(1, 1.08, 0.9), new MeshBasicMaterial({ map: texture(ribs.canvas), side: DoubleSide, color: tone }));
  shell.position.set(sx, 0.5, sz - 0.9);
  scene.add(shell);
  for (let k = 0; k <= 16; k++) {
    const b = Math.PI * k / 16;
    m.box(k % 2 ? gold : 0xf6e4c8, sx + Math.cos(b) * 2.72, 0.5 + Math.sin(b) * 2.92, sz - 0.92, 0.42, 0.42, 0.22);
    m.ball(0xffe9a8, sx + Math.cos(b) * 2.45, 0.5 + Math.sin(b) * 2.64, sz - 0.9, 0.17, true);
  }
  for (const s of [-1.3, 0, 1.3]) { m.post(iron, sx + s, 0.95, sz, 0.07, 0.8); m.box(0x6b3b26, sx + s, 1.4, sz, 0.62, 0.42, 0.06); m.box(0xfdf6e4, sx + s, 1.42, sz - 0.04, 0.5, 0.3, 0.04); }
  // 나무와 꽃, 등
  const growth = plants.build(kit, material, 760);
  stuff.push(growth);
  const put = (id: number, x: number, y: number, w: number, h: number) => { const [u, v] = cell(x, y); growth.place(id, u, 0.02, v, w, h); };
  for (const y of [12, 15, 18, 21]) for (const x of [0, 1, 6, 7]) put(0, x + 0.5, y + 0.5, 1.6, 1.4);
  for (const y of [13, 19, 25]) for (const x of [0, 7]) put(1, x + 0.5, y + 0.5, 1.2, 1.9);
  for (const [x, y] of [[9, 0], [10, 0], [0, 5], [0, 8], [9, 13], [9, 16]]) put(2, x + 0.5, y + 0.5, 1.4, 1.3);
  for (const [x, y] of [[9, 11], [22, 11], [9, 18], [22, 18]]) {
    put(3, x + 0.5, y + 0.5, 1.5, 4);
    const [u, v] = cell(x + 0.5, y + 0.5);
    lights.push(u, 3.2, v); sizes.push(1.3);
  }
  for (const [x, y] of [[14, 3], [15, 6], [22, 4], [25, 6], [24, 2], [23, 27], [27, 26]]) put(4, x + 0.5, y + 0.5, 1.9, 1.9);
  put(5, 19, 2, 4.4, 5); put(6, 4, 25, 4.4, 4.8); put(7, 1.5, 1.5, 5.4, 6);
  for (const [x, y] of [[12, 0], [31, 8], [31, 22], [31, 27], [8, 27]]) put(8, x + 0.5, y + 0.5, 1.2, 2.2);
  for (const [x, y] of [[10, 9], [21, 9], [10, 20], [21, 20], [23, 21], [28, 21], [24, 27], [28, 27]]) put(9, x + 0.5, y + 0.5, 1.3, 1.2);
  for (const [x, y] of [[17, 27], [31, 20], [19, 27]]) put(12, x + 0.5, y + 0.5, 1, 1.5);
  for (const [x, y] of [[26, 12.5], [29, 12.5]]) put(13, x, y, 2, 1.4);
  for (const [x, y] of [[13, 9], [18, 9], [10, 3], [10, 6]]) put(14, x + 0.5, y + 0.5, 1.6, 1);
  for (const [x, y] of [[13, 0], [25, 0]]) put(15, x + 0.5, y + 0.5, 1.2, 1.5);
  const guests = [[11.5, 14, 0], [21, 19.5, 2], [25, 11.4, 4], [17, 7.6, 1], [4, 19, 3]].map(([x, y, k]) => {
    const [u, v] = cell(x, y);
    return { index: growth.place(11, u, 0.02, v, 1, 1.75), u, k };
  });
  // 길가와 시계탑 광장의 나무, 수레, 사람
  for (const [x, z] of greens) if (Math.abs(x) > 19 || Math.abs(z) > 17) growth.place(8, x, STREET, z, 3, 5.4);
  for (let k = 0; k < 14; k++) {
    const a = k * tau / 14, x = CLOCK[0] + Math.sin(a) * 15, z = CLOCK[1] - 6 + Math.cos(a) * 11;
    growth.place(k % 7 === 3 ? 10 : 8, x, STREET, z, k % 7 === 3 ? 4.4 : 3, k % 7 === 3 ? 4.6 : 5.4);
  }
  for (let k = 0; k < 46; k++) growth.place(11, (rand() - 0.5) * 130, STREET, 22 + (rand() > 0.5 ? 0 : -44) + rand() * 5, 1.15, 2);
  for (let k = 0; k < 14; k++) growth.place(11, CLOCK[0] - 14 + rand() * 28, STREET, CLOCK[1] - 14 + rand() * 9, 1.15, 2);
  // 줄전구: 회전목마 둘레의 기둥과 나무 사이
  const posts = [[9.5, 11.5], [13.5, 8.6], [18.5, 8.6], [22.5, 11.5], [22.5, 18.5], [18.5, 21.4], [13.5, 21.4], [9.5, 18.5]];
  posts.forEach(([x, y], i) => {
    const [u, v] = posts[(i + 1) % posts.length], a = cell(x, y), b = cell(u, v), n = 13;
    for (let k = 0; k < n; k++) {
      const t = k / n, at = (s: number) => new V(a[0] + (b[0] - a[0]) * s, 3.7 - 2.6 * s * (1 - s), a[1] + (b[1] - a[1]) * s);
      m.beam(iron, at(t), at((k + 1) / n), 0.035);
      const p = at(t + 0.5 / n);
      m.ball(glow ? 0xffe9a8 : 0xfff3cf, p.x, p.y - 0.1, p.z, 0.14, true);
    }
    m.post(0x7a4a30, a[0], 1.85, a[1], 0.1, 3.7);
  });
  if (kit.night) for (let i = 0; i < 240; i++) {
    const a = rand() * tau, y = 30 + rand() * 120;
    m.ball(0xe8eeff, Math.sin(a) * 160, y, Math.cos(a) * 160, 0.25 + rand() * 0.4, true);
  }
  // 눈이 고인 자리
  const body = m.group();
  scene.add(body);
  const twinkle = glow ? lamps(body) : undefined;
  if (glow) scene.add(bulbs(lights, sizes));
  const mate = seatmate(kit);
  return {
    update(t: number) {
      twinkle?.(t);
      for (const { index, u, k } of guests) growth.cards.instanceMatrix.array[index * 16 + 12] = u + Math.sin(t * 0.22 + k) * 1.6;
      growth.cards.instanceMatrix.needsUpdate = true;
      mate?.();
    },
    dispose() { for (const s of stuff) s.dispose(); },
  };
}
