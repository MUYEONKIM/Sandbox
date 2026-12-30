import { CatmullRomCurve3, FrontSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 as V } from 'three';
import { CITYDOWN } from '../../game/hills/citydown';
import { tramAt } from '../../game/trams';
import { sound } from '../../sound/engine';
import { Model, iron, gold, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { cutouts, sheet } from './city-art';
import { brassGrip } from './brass';
import { loadTrees, outdoors } from './city-land';
import { flake, lights, weather } from './river-light';
import { seatmate } from './seatmate';

export const view = 'ride';
export const grain = 0.56;
const art = sheet('tram', 'fronts cab');
// Pixel bounds of each front in the sheet, with an eight-pixel gutter for mipmaps.
const tiles: Record<string, readonly [number, number, number, number]> = {
  depart: [8, 8, 627, 490],
  nose: [651, 8, 240, 332],
  'alley-a': [907, 8, 279, 326],
  'alley-b': [1202, 8, 298, 326],
  'alley-c': [1516, 8, 248, 326],
  'dn-arcade': [1780, 8, 218, 326],
  'dn-photo': [8, 514, 170, 326],
  'dn-wear': [194, 514, 224, 326],
  noodle: [434, 514, 246, 326],
  record: [696, 514, 235, 326],
  'row-a': [947, 514, 224, 326],
  'row-b': [1187, 514, 226, 326],
  'row-c': [1429, 514, 235, 326],
  cafe: [1680, 514, 326, 320],
  side: [8, 856, 470, 315],
  exchange: [494, 856, 326, 286],
  casino: [836, 856, 326, 269],
  stall: [1178, 856, 714, 268],
  clinic: [8, 1187, 326, 235],
};
// The driver, the clock tower and the fittings within arm's reach have a sheet of their own.
const near: Record<string, readonly [number, number, number, number]> = {
  driver: [8, 8, 720, 896],
  clock: [744, 8, 435, 811],
  dash: [8, 920, 1600, 408],
  arch: [8, 1344, 1600, 234],
};
export async function load() {
  await Promise.all([art.load(), loadTrees()]);
}
const wood = 0x994c28,
  dark = 0x57261f,
  brass = 0xd58b37;

export function build(kit: Kit) {
  const { scene, camera } = kit;
  const land = outdoors(kit),
    { m, light, tree, rand } = land;
  const paper = cutouts(kit, art.image),
    { dispose } = paper;
  function place(parent: Group | Kit['scene'], name: string, x: number, y: number, z: number, w: number, h: number, angle = 0, lo = 0, hi = 1) {
    const from = near[name] ? 'cab' : 'fronts',
      atlas = art.image(from);
    const mesh = paper.place(parent, from, x, y, z, w, h, angle);
    const [u, v, width, height] = near[name] ?? tiles[name];
    const uv = mesh.geometry.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) {
      const t = uv.getY(k) ? hi : lo;
      uv.setXY(k, (u + uv.getX(k) * width) / atlas.width, 1 - (v + (1 - t) * height) / atlas.height);
    }
    return mesh;
  }
  const preview = import.meta.env.DEV && kit.start === undefined ? new URLSearchParams(location.search) : undefined;
  const ns = !!kit.angle || !!preview?.has('ns');
  const base = kit.start ?? Number(preview?.get('at') ?? (ns ? 10000 : 18100));
  const car = new Group(),
    mate = seatmate(kit);
  scene.add(car);
  car.add(camera);

  // The street and the cab use the same tangents, including both reverse bends.
  m.box(0xcaa98e, 40, -0.18, 40, 190, 0.3, 190, 0, false, 'brick');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const x = i ? 40 : 40 + side * 25,
        z = i ? 40 + side * 25 : 40;
      m.box(0xa79081, x, -0.045, z, i ? 6 : 30, 0.06, i ? 30 : 6, 0, false, 'stone');
      for (const edge of [-1, 1]) {
        m.box(0xeee2bc, x + (i ? 3 * edge : 0), 0.015, z + (i ? 0 : 3 * edge), i ? 0.19 : 30, 0.07, i ? 30 : 0.19);
      }
    }
  }
  for (const [way, start, run] of [
    ['ns', 10000, 14000],
    ['ns', 34000, 14000],
    ['ew', 18000, 11600],
    ['ew', 49400, 11600],
    ['ew', 33400, 3600],
  ] as const) {
    const n = Math.round(run / 54);
    for (let i = 0; i < n; i++) {
      const a = tramAt(way, start + (run * i) / n),
        b = tramAt(way, start + (run * (i + 1)) / n);
      if (Math.hypot(b.x - a.x, b.y - a.y) < 0.01) continue;
      for (const s of [-0.43, 0.43]) {
        const p = new V(a.x - s * a.dy, 0.015, a.y + s * a.dx),
          q = new V(b.x - s * b.dy, 0.015, b.y + s * b.dx);
        m.beam(0x433338, p, q, 0.096);
        m.beam(0xdcc39c, p.setY(0.063), q.setY(0.063), 0.033, true);
      }
    }
  }
  m.post(0xb1987a, 40, 0.1, 40, 13, 0.22);
  m.post(0x81923b, 40, 0.25, 40, 12, 0.18);
  // Fronts sit slightly proud of the masonry so the eaves keep their silhouette.
  function building(name: string, x: number, z: number, w: number, d: number, a: number, h: number) {
    const tower = name === 'clock',
      r = tower ? 0.56 : 0.72;
    m.box(tower ? 0xc3976e : 0xd3ac8e, x, (h * r) / 2, z, w * (tower ? 0.66 : 0.94), h * r, d * (tower ? 0.66 : 0.89), a, false, 'brick');
    if (tower) {
      m.box(0xd2a273, x, h * 0.162, z, 5.72, h * 0.324, 5.72, 0, false, 'brick');
      m.box(0xc58852, x, h * 0.63, z, 3.74, 1.72, 3.74);
      m.post(0x28605f, x, h * 0.79, z, 3.83, 1.91, true);
    } else m.box(0x69434a, x, h * r, z, w * 0.98, 0.22, d * 0.94, a);
    const count = tower ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const angle = a + (tau * i) / count;
      // The clock chamber sits back from the wider entrance below it.
      const faceStrip = (depth: number, lo: number, hi: number) => {
        const wall = place(
          scene,
          name,
          x + Math.sin(angle) * depth,
          (h * (lo + hi)) / 2,
          z + Math.cos(angle) * depth,
          w,
          h * (hi - lo),
          angle,
          lo,
          hi,
        );
        wall.material.side = FrontSide;
      };
      if (tower) {
        faceStrip(2.88, 0, 0.352);
        faceStrip(1.99, 0.352, 1);
      } else faceStrip(d * 0.48, 0, 1);
      if (tower)
        for (const offset of [-0.9, 0.9]) {
          const face = (u: number, v: number) =>
            new V(
              x + Math.sin(angle) * 2.025 + Math.cos(angle) * (offset + u),
              h * 0.63 + v,
              z + Math.cos(angle) * 2.025 - Math.sin(angle) * (offset + u),
            );
          const start = kit.start ?? Date.now();
          const hours = (start / 3600000 + 9) % 12;
          for (const [theta, len] of [
            [(tau * hours) / 12, 0.34],
            [tau * (hours % 1), 0.51],
          ]) {
            m.beam(0x4c3328, face(0, 0), face(len * Math.sin(theta), len * Math.cos(theta)), 0.073);
          }
        }
    }
    if (!tower)
      for (const s of [-1, 1]) {
        const u = Math.cos(a) * w * 0.472 * s,
          v = -Math.sin(a) * w * 0.472 * s;
        m.box(0x65414a, x + u, h * 0.51, z + v, 0.06, h * 0.37, d * 0.72, a);
        for (let j = -1; j <= 1; j++)
          m.box(
            kit.night ? 0xffc158 : 0x8bb3b9,
            x + u * 1.014 + j * d * 0.22 * Math.sin(a),
            h * 0.52,
            z + v * 1.014 + j * d * 0.22 * Math.cos(a),
            0.07,
            h * 0.26,
            d * 0.15,
            a,
            kit.night,
          );
      }
  }
  for (const b of [...CITYDOWN.buildings!, ...CITYDOWN.props!]) {
    const name = b.sprite.replace('city/', '').replace(/^dt-/, '').replace(/-x$/, '');
    if (!tiles[name] && !near[name]) continue;
    const turn = b.sprite.endsWith('-x');
    const h = name === 'clock' ? 10 : name === 'depart' ? 11 : name === 'exchange' ? 9 : name === 'noodle' ? 2.5 : 6;
    building(name, b.x + b.w / 2, b.y + b.d / 2, turn ? b.d : b.w, turn ? b.w : b.d, turn ? tau / 4 : 0, h);
  }
  for (const s of [-1, 1]) {
    for (const u of [7, 17, 27, 53, 63, 73]) {
      if (s > 0 || u === 7) building('stall', u, 40 + s * 8, 9.8, 3, (-(s + 1) * Math.PI) / 2, 4.8);
      if (s > 0 || u === 7) building('stall', 40 + s * 8, u, 9.8, 3, (-s * Math.PI) / 2, 5.2);
    }
  }
  for (const [x, z, a] of [
    [22, 30, 0],
    [30, 20, Math.PI / 2],
  ]) {
    for (let i = -3; i <= 3; i++) {
      const u = x + Math.cos(a) * i * 2.2,
        v = z + Math.sin(a) * i * 2.2;
      m.box(0xa3704a, u, 0.31, v, 1.7, 0.58, 1.7, 0, false, 'stone');
      tree(8 + Math.abs(i), u, 0.51, v, 2.2, 1.23);
    }
  }
  for (let i = 0; i < 180; i++) {
    const a = i * 2.4,
      r = 42 + rand() * 23;
    tree(i % 3, 40 + Math.sin(a) * r, 0, 40 + Math.cos(a) * r, 6, 6 + rand() * 5);
  }
  const lamps: number[][] = [];
  for (const b of CITYDOWN.trees) {
    const dx = b.x + 0.5 - 40,
      dz = b.y + 0.5 - 40;
    // The four corner lamps belong on the island, clear of the eight-unit turning circle.
    const island = Math.hypot(dx, dz) < 8;
    const x = 40 + (island ? Math.sign(dx) * 3.75 : dx),
      z = 40 + (island ? Math.sign(dz) * 3.75 : dz);
    if (b.sprite === 'city/dt-tree') {
      const alongX = Math.abs(z - 40) < Math.abs(x - 40);
      tree(0, x + (alongX ? 0 : Math.sign(x - 40)), 0, z + (alongX ? Math.sign(z - 40) : 0), 3.42, 3.82);
    }
    if (!b.sprite.startsWith('city/dt-lamp')) continue;
    m.post(0x284740, x, 1.68, z, 0.13, 3.36);
    m.post(0x223a3b, x, 0.35, z, 0.38, 0.7);
    for (const y of [0.7, 2.99, 3.5]) m.post(brass, x, y, z, 0.37, 0.08);
    m.box(0xffcc73, x, 3.24, z, 0.32, 0.47, 0.32);
    m.post(iron, x, 3.68, z, 0.65, 0.33, true);
    lamps.push([x, 3.24, z]);
    const a = Math.abs(x - 40) < 6 ? Math.PI / 2 : 0;
    if (b.sprite.endsWith('flag')) {
      m.box(0xa62427, x + 0.36 * Math.cos(a), 2.1, z - 0.36 * Math.sin(a), 0.59, 1.26, 0.05, a, false, 'cloth');
      m.box(gold, x + 0.36 * Math.cos(a), 2.1, z - 0.36 * Math.sin(a), 0.21, 0.36, 0.06, a);
    }
    const px = island ? 40 + Math.sign(dx) * 2.55 : x + (a ? 0 : 1),
      pz = island ? 40 + Math.sign(dz) * 4.54 : z + (a ? 1 : 0);
    m.box(0xab8058, px, 0.28, pz, 0.87, 0.56, 0.87, 0, false, 'stone');
    tree(8 + Math.floor(rand() * 4), px, 0.46, pz, 1.15, 0.88);
    if (rand() > 0.56 && !island) tree(x + z > 80 ? 4 : 5, px + (a ? 0 : 1.28), 0, pz + (a ? 1.28 : 0), 0.91, 1.78);
  }
  const distance = ([x, , z]: number[]) => Math.hypot(x - 40, z - 40);
  lamps.sort((a, b) => distance(a) - distance(b));
  const { points: glow, positions: bulbs } = lights(kit, lamps.flat(), 2.45);
  for (const r of CITYDOWN.rides!) {
    const x = r.x + r.w / 2,
      z = r.y + r.d / 2,
      a = r.w === 1 ? Math.PI / 2 : 0;
    m.box(0x355c55, x, 2.56, z, 4, 0.23, 1.72, a);
    m.box(gold, x, 2.4, z, 3.96, 0.1, 1.7, a);
    for (const s of [-1, 1]) m.post(0x23413a, x + Math.cos(a) * 1.75 * s, 1.2, z - Math.sin(a) * 1.75 * s, 0.12, 2.4);
    m.box(wood, x, 0.54, z, 3, 0.2, 0.6, a, false, 'wood');
  }
  // The other line keeps its 13-second offset even outside the cab.
  const train = new Model(light);
  train.box(0x802627, 0, 1.2, 0, 1.79, 1.72, 4.7, 0, false, 'wood');
  train.box(0x50342d, 0, 2.04, 0, 1.85, 0.08, 4.72);
  train.box(0xe7be88, 0, 2.14, 0, 1.84, 0.15, 4.72);
  const other = train.group();
  for (const s of [-1, 1]) {
    place(other, 'nose', 0, 1.51, s * 2.38, 2, 3.02, s < 0 ? Math.PI : 0).material.side = FrontSide;
    place(other, 'side', s * 0.93, 1.47, 0, 4.82, 2.94, s * Math.PI / 2).material.side = FrontSide;
  }
  scene.add(other);
  land.finish();

  const cab = new Model(light);
  cab.box(wood, 0, 0.1, 0, 2, 0.18, 4.8, 0, false, 'wood');
  cab.box(dark, 0, 2.25, 0, 2, 0.18, 4.8, 0, false, 'wood');
  for (let i = -5; i <= 5; i++) cab.box(wood, i * 0.18, 2.14, 0, 0.172, 0.05, 4.8, 0, false, 'wood');
  for (let i = -2; i <= 2; i++) {
    cab.box(dark, 0, 2.09, i, 2, 0.09, 0.072);
    cab.box(brass, 0, 2.043, i, 2, 0.012, 0.06);
  }
  for (const z of [-2.33, 2.33]) {
    cab.box(dark, 0, 0.57, z, 2, 0.92, 0.1, 0, false, 'wood');
    cab.box(brass, 0, 1.04, z, 2, 0.036, 0.12);
    cab.box(wood, 0, 2.01, z, 2, 0.24, 0.15, 0, false, 'wood');
    for (const s of [-1, 1]) cab.post(wood, 0.93 * s, 1.58, z, 0.115, 1.23);
  }
  for (const z of [-1.92, -0.48, 0.96]) {
    for (const x of [-0.48, 0.48]) {
      cab.post(brass, x, 2.048, z, 0.21, 0.11);
      cab.ball(0xffdd91, x, 1.99, z, 0.177, true);
    }
  }
  const doors: Group[] = [],
    straps: Group[] = [];
  for (const s of [-1, 1]) {
    const x = s * 0.975;
    cab.box(wood, x, 0.54, 0.54, 0.08, 0.89, 3.72, 0, false, 'wood');
    cab.box(brass, x, 0.99, 0.54, 0.1, 0.04, 3.72);
    cab.box(dark, x, 2, 0, 0.11, 0.26, 4.8, 0, false, 'wood');
    for (const z of [-2.27, -1.33, -0.2, 0.99, 2.25]) {
      cab.post(wood, x, 1.44, z, 0.12, 1.24);
      cab.post(brass, x * 0.925, 1.44, z, 0.036, 1.21);
    }
    cab.box(brass, s * 0.66, 2.02, 0, 0.036, 0.036, 4.4);
    for (let i = 0; i < 6; i++) {
      const strap = new Model(light);
      strap.post(brass, 0, -0.055, 0, 0.043, 0.13);
      const points: [number, number, number][] = [
        [0, -0.09, 0],
        [-0.063, -0.27, 0],
        [-0.044, -0.31, 0],
        [0, -0.326, 0],
        [0.044, -0.31, 0],
        [0.063, -0.27, 0],
        [0, -0.09, 0],
      ];
      const loop = new CatmullRomCurve3(points.map((p) => new V(...p))).getPoints(22);
      for (let j = 1; j < loop.length; j++) strap.rope(0x713322, loop[j - 1], loop[j], 0.023);
      const group = strap.group();
      group.position.set(s * 0.66, 2.04, -1.98 + i * 0.76);
      straps.push(group);
      car.add(group);
    }
    const door = new Model(light);
    door.box(wood, x, 0.58, 0, 0.1, 0.92, 0.89, 0, false, 'wood');
    door.box(brass, x, 1.04, 0, 0.12, 0.05, 0.89);
    for (const k of [-1, 1]) door.post(wood, x, 1.5, k * 0.41, 0.069, 1.1);
    const panel = door.group();
    doors.push(panel);
    car.add(panel);
  }
  for (const z of [-0.82, 0.08, 0.98, 1.88]) {
    cab.box(wood, 0, 0.53, z, 1.7, 0.12, 0.55, 0, false, 'wood');
    for (let i = 0; i < 4; i++) cab.box(wood, 0, 0.74 + 0.107 * i, z + 0.23, 1.7, 0.101, 0.075, 0, false, 'wood');
    for (const s of [-1, 1]) cab.post(brass, s * 0.81, 0.72, z + 0.23, 0.056, 0.95);
  }
  cab.box(dark, 0, 0.79, -2.12, 1.76, 0.38, 0.34, 0, false, 'wood');
  cab.box(0xb5673a, 0, 0.985, -2.12, 1.78, 0.03, 0.38, 0, false, 'wood');
  cab.box(brass, 0, 0.985, -1.928, 1.78, 0.034, 0.012);
  place(car, 'arch', 0, 1.954, -2.24, 1.95, 0.32);
  place(car, 'dash', 0, 0.893, -1.926, 1.56, 0.328);
  const driver = place(car, 'driver', -0.433, 1.131, -1.919, 0.608, 0.81);
  car.add(cab.group());

  const cord = new Model(light);
  cord.post(brass, 0, 0, 0, 0.014, 0.4);
  cord.post(wood, 0, -0.16, 0, 0.043, 0.08);
  const bell = cord.group();
  brassGrip(bell, light, 0, -0.2, 0, 0.039).rotation.z = Math.PI;
  car.add(bell);
  const knob = new Model(light);
  knob.post(brass, 0, 0.09, 0, 0.035, 0.18);
  knob.post(dark, 0, 0.024, 0, 0.13, 0.05);
  const handle = knob.group();
  brassGrip(handle, light, 0, 0.18, 0, 0.051);
  car.add(handle);
  const blade = new Model(light);
  blade.box(0x30262e, 0, 0.394, 0, 0.022, 0.72, 0.026);
  blade.box(iron, 0, 0.47, 0.01, 0.03, 0.46, 0.02);
  blade.ball(brass, 0, 0, 0, 0.078);
  const wiper = blade.group();
  wiper.position.set(0, 1.055, -2.277);
  car.add(wiper);

  let pull = 0,
    sweep = 0;
  function ring() {
    if (pull > 0.3) return;
    pull = 0.54;
    sound.play('town_tram');
  }
  // Larger transparent grips keep thin controls usable at low dot resolutions.
  function pad(parent: Group, y: number, w: number, h: number) {
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ visible: false }));
    mesh.position.set(0, y, 0.02);
    parent.add(mesh);
    return mesh;
  }
  kit.grab(pad(bell, -0.13, 0.18, 0.32), { start: ring, move() {}, end() {} });
  kit.press(pad(handle, 0.12, 0.24, 0.28), () => {
    if (!sweep) sweep = 1;
  });
  const wet = weather();
  const beads: number[][] = [];
  if (wet)
    for (let i = 0; i < 180; i++) {
      const x = rand() * 1.8 - 0.9,
        y = rand() * 0.72;
      beads.push([x, y]);
    }
  beads.sort(([x, y], [u, v]) => Math.atan2(u, v) - Math.atan2(x, y));
  const angles = beads.map(([x, y]) => Math.atan2(x, y));
  let pane: InstancedMesh | undefined;
  if (wet) {
    const map = flake();
    const wetPaint = new MeshBasicMaterial({ map, color: 0xe6eff9, transparent: true, depthWrite: false });
    wetPaint.addEventListener('dispose', () => map.dispose());
    pane = new InstancedMesh(new PlaneGeometry(), wetPaint, beads.length);
    beads.forEach(([x, y], i) => {
      const size = 0.011 + rand() * 0.015;
      pane!.setMatrixAt(i, new Matrix4().makeScale(size * (wet === 'rain' ? 0.6 : 1), wet === 'rain' ? 0.034 : size, 1).setPosition(x, y, 0));
    });
    pane.frustumCulled = false;
    pane.position.set(0, 1.05, -2.3);
    car.add(pane);
  }
  let elapsed = 0,
    nextWipe = 4,
    mist = -2,
    lastSpread = -1;
  return {
    update(_: number, dt: number) {
      elapsed += dt;
      const now = base + performance.now() - kit.since;
      const at = tramAt(ns ? 'ns' : 'ew', now),
        b = tramAt(ns ? 'ew' : 'ns', now);
      car.position.set(at.x, 0, at.y);
      car.rotation.y = Math.atan2(-at.dx, -at.dy);
      other.position.set(b.x, 0, b.y);
      other.rotation.y = Math.atan2(-b.dx, -b.dy);
      const hour = Math.floor(now / 3600000 + 9) % 24;
      const lit = preview
        ? kit.night || kit.phase === 'sunset'
          ? 40
          : 0
        : hour === 18
          ? Math.min(40, Math.floor((now % 3600000) / 250))
          : hour >= 19 || hour < 6
            ? 40
            : 0;
      if (lastSpread !== lit) {
        glow.geometry.setDrawRange(0, lamps.filter((p) => distance(p) < (lit * 58) / 40).length);
        lastSpread = lit;
      }
      const portrait = camera.aspect < 0.8;
      const fov = portrait ? 94 : camera.aspect < 1.4 ? 75 : 62;
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      const bump = at.step % 2 ? Math.sin(now * 0.022) * 0.004 * kit.motion : 0;
      driver.scale.y = portrait ? 1.25 : 1;
      driver.position.set(portrait ? -0.365 : -0.433, portrait ? 1.03 : 1.131, -1.919);
      camera.position.set(0, 1.405 + bump, portrait ? -1.22 : -1.175);
      camera.rotation.set(kit.pitch - 0.046, kit.yaw, bump, 'YXZ');
      // Place the glow on the near side of each lamp along the passenger's sightline.
      if (lit) {
        for (let i = 0; i < glow.geometry.drawRange.count; i++) {
          const [x, y, z] = lamps[i];
          const dx = at.x - at.dx * camera.position.z - x;
          const dz = at.y - at.dy * camera.position.z - z;
          const dy = camera.position.y - y;
          const shift = 0.29 / Math.hypot(dx, dy, dz);
          bulbs.setXYZ(i, x + shift * dx, y + shift * dy, z + shift * dz);
        }
        bulbs.needsUpdate = true;
      }
      mate?.();
      for (const panel of doors) panel.position.z = -1.8 + at.doors * 0.9;
      for (const strap of straps) strap.rotation.z = Math.sin(elapsed * 3.7 + strap.position.z) * 0.105 * kit.motion;
      pull = Math.max(0, pull - dt);
      bell.position.set(portrait ? 0.19 : 0.23, 1.81 - 0.096 * Math.sin((pull / 0.54) * Math.PI), -2.119);
      bell.rotation.z = Math.sin(elapsed * 2) * 0.05;
      handle.position.set(portrait ? 0.209 : 0.356, 0.988, -2.027);
      if (wet && elapsed > nextWipe && !sweep) sweep = 1;
      sweep = Math.max(0, sweep - dt * 1.18);
      if (sweep) {
        nextWipe = elapsed + 4;
        if (sweep < 0.45) mist = elapsed + 1.35;
      }
      wiper.rotation.z = 1.49 - 2.96 * Math.sin(sweep * Math.PI);
      if (pane) {
        if (sweep > 0.5) {
          let count = 0;
          while (count < angles.length && angles[count] > -wiper.rotation.z) count++;
          pane.count = count;
        } else pane.count = Math.floor(beads.length * Math.max(0, Math.min(1, elapsed - mist)));
      }
      handle.rotation.z = -0.57 * Math.sin(sweep * Math.PI);
    },
    dispose() {
      dispose();
      land.dispose();
    },
  };
}
