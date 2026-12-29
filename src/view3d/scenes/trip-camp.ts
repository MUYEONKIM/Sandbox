import type { Mesh } from 'three';
import { crackle, lute, puff } from './trip-sound';
import { around, blur, ease, figure, flicker, FULL, frame, Group, Heap, light, lit, mean, Motes, part, pic, pull, shadow, show, Spread, texture, tiled, tripOf, V, visitOf, want, WHITE, type Rect } from './trip-kit';
import { seed } from '../kit/model';
import type { Kit } from '../viewer';

/**
 * 원정 쉼터의 모닥불(2026-12-30): 통나무에 앉은 눈높이. 가운데 불, 맞은편 양쪽에 함께 간 둘, 뒤는 그 지역 쉼터의 그림이다.
 * 곁의 장작을 끌어 불에 넣고, 류트와 컵과 동료를 눌러 본다. 대화와 회복 숫자는 부르는 쪽(play/trip/runCamp.ts)이 이 위에 띄운다.
 */
export const view = 'seat';
export const leave = '';
export const grain = 0.6;

const backOf = (land: string) => `trip/bg-camp-${land === 'plain' ? 'ruin' : land}`;
const GROUND: Readonly<Record<string, 'earth' | 'flags' | 'sand' | 'plank'>> = { plain: 'flags', cliff: 'flags', cloud: 'flags', star: 'plank', bone: 'sand', cave: 'sand', abyss: 'sand', dragon: 'flags', hell: 'flags', castle: 'flags', volcano: 'earth' };
const groundOf = (land: string) => GROUND[land] ?? 'earth';
const people = (party: readonly string[]) => party.slice(0, 2).flatMap((id) => [`trip/sit-${id}`, `smile-${id}`]);

export const load = (extra?: unknown) => {
  const { land, party } = visitOf(extra);
  return want(['camp', 'fire', 'bark', groundOf(land), backOf(land), ...people(party)]);
};

const EYE = 1.14;
const FIRE = new V(0, 0, -2.6);
/** 뒤 그림: 가로로 펴는 각, 그림에서 쓰는 위쪽의 몫, 눈높이에 오는 자리 */
const SPAN = (138 * Math.PI) / 180;
const CROP = 0.67;
const LEVEL = 0.5;
/** 앉은 사람의 키(m) */
const TALL = 1.36;
const SMILE_S = 2.8;
/** 넣은 장작이 다 타는 때(초) */
const BURN_S = 15;

/** 쉼터 그림의 위쪽만 쓰고, 그림 속의 모닥불은 양옆의 땅으로 덮는다. 땅의 빛깔도 여기서 얻는다 */
function backdrop(land: string) {
  const image = pic(backOf(land));
  const canvas = document.createElement('canvas');
  const [w, h] = [canvas.width, canvas.height] = [1024, Math.round(((1024 * image.naturalHeight) / image.naturalWidth) * CROP)];
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const k = image.naturalWidth / w;
  c.drawImage(image, 0, 0, w * k, h * k, 0, 0, w, h);
  const [x0, x1, y0] = [0.385 * w, 0.625 * w, Math.round((0.53 / CROP) * h)];
  const half = x1 - x0;
  const patch = document.createElement('canvas');
  [patch.width, patch.height] = [Math.ceil(half), h - y0];
  const p = patch.getContext('2d')!;
  for (const side of [0, 1]) {
    // 왼쪽 땅과 오른쪽 땅을 뒤집어 겹친다
    const one = document.createElement('canvas');
    [one.width, one.height] = [patch.width, patch.height];
    const o = one.getContext('2d')!;
    o.save();
    o.translate(half, 0);
    o.scale(-1, 1);
    o.drawImage(canvas, side ? x1 : x0 - half, y0, half, h - y0, 0, 0, half, h - y0);
    o.restore();
    if (side) {
      const g = o.createLinearGradient(half * 0.25, 0, half * 0.75, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, '#000');
      o.globalCompositeOperation = 'destination-in';
      o.fillStyle = g;
      o.fillRect(0, 0, half, h);
    }
    p.drawImage(one, 0, 0);
  }
  const g = p.createLinearGradient(0, 0, 0, 14);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, '#000');
  p.globalCompositeOperation = 'destination-in';
  p.fillStyle = g;
  p.fillRect(0, 0, half, h);
  c.drawImage(patch, x0, y0);
  return { canvas, floor: mean(canvas, w * 0.7, h * 0.9, w * 0.28, h * 0.1) };
}

export function build(kit: Kit) {
  const { scene, camera, motion } = kit;
  let trip = tripOf(kit);
  const rand = seed(trip.land.length * 97 + 11);
  const all = light();
  const { canvas, floor } = backdrop(trip.land);
  all.haze.value.setRGB(...floor, '');
  all.fog.value.set(3.2, 7.5);
  all.fire.value.set(0, 0.62, -2.6);
  // 그늘은 뒤 그림의 땅 빛깔을 닮는다
  const cool = Math.max(...floor);
  all.amb.value.setRGB(0.36 + (floor[0] / cool) * 0.16, 0.36 + (floor[1] / cool) * 0.16, 0.42 + (floor[2] / cool) * 0.2, '');

  // ── 뒤 그림과 땅 ──
  scene.add(around(kit, all, canvas, { eye: EYE, span: SPAN, level: LEVEL / CROP }));
  const name = groundOf(trip.land);
  const base = mean(pic(name), 0, 0, 256, 256);
  const bright = 0.62;
  const tint = [0, 1, 2].map((j) => Math.min(1.5, (0.45 + (0.55 * floor[j]) / cool) * (0.55 + bright * (floor[j] / Math.max(0.06, base[j]))))) as [number, number, number];
  const ground = new Heap();
  const size = 6;
  ground.quad([new V(-size, 0, size), new V(size, 0, size), new V(size, 0, -size), new V(-size, 0, -size)], [0, 0, size * 0.92, size * 0.92], [...tint, 0]);
  const land = ground.mesh(lit(kit, all, tiled(name), { edge: [3.4, 5.2] }));
  land.renderOrder = -1;
  scene.add(land);

  // ── 불가 ──
  const sheet = texture(pic('camp'));
  const paper = lit(kit, all, sheet);
  const wide = new Spread();
  const things = new Heap();
  const c = (n: Parameters<typeof part<'camp'>>[1]) => part('camp', n);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + 0.16;
    const s = 0.29 + rand() * 0.1;
    things.stone(Math.cos(a) * 0.68, s * 0.26, FIRE.z + Math.sin(a) * 0.5, s * 1.25, s * 0.95, s, c('rock').uv, rand, [1.05, 1, 0.98]);
  }
  things.card(c('embers').uv, 0, 0.02, FIRE.z + 0.24, 0.94, 0.47, 0, [1.1, 1, 0.95, 0.35]);
  scene.add(things.mesh(paper));
  const bark = lit(kit, all, tiled('bark'));
  const wood = new Heap();
  const apex = new V(0, 1.86, FIRE.z);
  for (const [x, z] of [[-0.74, 0.34], [0.78, 0.3], [0.05, -0.72]]) {
    const foot = new V(x, 0, FIRE.z + z);
    wood.tube(foot, apex.clone().addScaledVector(apex.clone().sub(foot), 0.09), 0.036, 0.026, { sides: 7, wrap: [0.35, 2.2], tint: [1.25, 1.1, 1] });
  }
  for (let i = 0; i < 4; i++) wood.tube(new V(-0.075, 1.8 + i * 0.026, FIRE.z + 0.02), new V(0.075, 1.8 + i * 0.026, FIRE.z + 0.02), 0.045, 0.045, { sides: 6, wrap: [0.1, 0.1], tint: [2.1, 1.75, 1.3] });
  scene.add(wood.mesh(bark));

  /** 껍질을 두른 통나무. 가운데가 원점이고 옆으로 눕는다 */
  const rings = c('rings').uv;
  function log(length: number, r: number, turn = 0, bright = 1, skin = bark) {
    const g = new Group();
    const [a, b] = [new V(-length / 2, 0, 0), new V(length / 2, 0, 0)];
    const t = [bright, bright, bright] as const;
    const body = new Heap();
    body.tube(a, b, r, r * 0.95, { sides: 11, wrap: [1.4, length * 1.1], tint: t, from: turn });
    const ends = new Heap();
    ends.disc(a, new V(-1, 0, 0), r * 1.03, rings, t).disc(b, new V(1, 0, 0), r * 0.98, rings, t);
    g.add(body.mesh(skin), ends.mesh(paper));
    return g;
  }

  // ── 천막과 짐 ──
  const camp = wide.put(new Group(), 2.75, 0, -4.25);
  camp.rotation.y = -0.42;
  const cloth = new Heap();
  const tent = c('tent');
  const [tw, th] = [2.25 * tent.ratio, 2.25];
  cloth.card(tent.uv, 0, 0, 0, tw, th, 0, [0.96, 0.92, 0.95, 0.16]);
  const [tu0, tv0, tu1, tv1] = tent.uv;
  const patch: Rect = [tu0 + (tu1 - tu0) * 0.14, tv0 + (tv1 - tv0) * 0.3, tu0 + (tu1 - tu0) * 0.3, tv0 + (tv1 - tv0) * 0.62];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    // 뒤로 이어지는 지붕: 그림의 천 한 조각을 나눠 입힌다
    const at = (a: number, b: number) => new V(s * tw * 0.47 * (1 - b), th * (0.12 + 0.78 * b), -a * 0.72);
    cloth.quad([at(i, j / 2), at(i + 1, j / 2), at(i + 1, (j + 1) / 2), at(i, (j + 1) / 2)], (i + j) % 2 ? patch : [patch[2], patch[1], patch[0], patch[3]], [0.82, 0.78, 0.82]);
  }
  camp.add(cloth.mesh(paper));
  const lamp = blur(1.1, 1.1, 0xffa648, 0.42);
  lamp.position.set(0, th * 0.63, 0.1);
  camp.add(lamp);
  const gear = new Heap();
  const stand = (n: Parameters<typeof part<'camp'>>[1], x: number, z: number, h: number, yaw = 0, lean = 0, y = 0) => {
    const { uv, ratio } = c(n);
    gear.card(uv, x, y, z, h * ratio, h, yaw, WHITE, lean);
  };
  stand('pack', 1.98, -3.5, 0.66, -0.2);
  stand('fern', 3.7, -3.4, 0.72, -0.5);
  stand('flower', 3.3, -2.9, 0.42, -0.6);
  scene.add(shadow(2.9, -4.4, 3.4, 2.6, 0.62), shadow(1.98, -3.5, 0.9, 0.5));
  // 왼쪽: 통나무에 기댄 방패와 칼, 침낭
  const left = wide.put(log(1.7, 0.27, 0.3), -2.5, 0.26, -3.0);
  left.rotation.y = 0.62;
  stand('roll', -2.45, -3.0, 0.36, 0.3, 0, 0.5);
  stand('shield', -3.0, -3.55, 0.82, 0.4, -0.2);
  stand('sword', -2.42, -3.7, 1.15, 0.4, -0.12);
  stand('fern', -3.35, -2.5, 0.7, 0.7);
  stand('flower', -1.9, -4.3, 0.4);
  scene.add(left, shadow(-2.5, -3.0, 2.1, 0.95, 0.6), shadow(-2.95, -3.55, 1.1, 0.4), camp);
  for (const [x, z, s] of [[-1.55, -4.6, 0.5], [1.05, -4.75, 0.42], [-3.7, -1.6, 0.7], [3.4, -1.7, 0.62], [-1.75, -1.25, 0.36], [1.95, -1.35, 0.4]]) {
    gear.stone(x, s * 0.2, z, s * 1.3, s * 0.8, s, c('rock').uv, rand);
    scene.add(shadow(x, z, s * 1.8, s * 1.3, 0.45));
  }
  scene.add(gear.mesh(paper));

  // ── 불꽃 ──
  const flames = lit(kit, all, texture(pic('fire')), { plain: true });
  const blaze = [0, 1, 2, 3].map((i) => part('fire', `blaze${i}` as 'blaze0'));
  const big = figure(flames, blaze[0].uv, 1, 1, [1, 1, 1, 1]);
  const small = figure(flames, blaze[2].uv, 1, 1, [1, 0.94, 0.86, 1]);
  big.position.set(0, 0.1, FIRE.z);
  small.position.set(0.02, 0.2, FIRE.z + 0.2);
  const halo = blur(1, 1, 0xff8a34, 0.4);
  halo.position.set(0, 0.62, FIRE.z + 0.25);
  const pool = blur(1, 1, 0xff7a28, 0.3);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.02, FIRE.z);
  pool.renderOrder = 2;
  halo.renderOrder = 5;
  scene.add(big, small, halo, pool, shadow(0, FIRE.z, 2.1, 1.7, 0.4));
  const kettle = c('kettle');
  const pot = new Group();
  pot.position.set(0, 1.84, FIRE.z + 0.06);
  const potPic = figure(paper, kettle.uv, 1.02 * kettle.ratio, 1.02);
  potPic.position.y = -1.02;
  pot.add(potPic);
  scene.add(pot);
  const sparks = new Motes(kit, 90, 0xffb347, { drag: 0.5, sway: 1.6 });
  const steam = new Motes(kit, 36, 0xd9d4d6, { add: false, drag: 0.4, sway: 0.25, grow: 2.4 });
  scene.add(sparks.points, steam.points);

  // ── 만지는 것: 누를 수 있는 것은 천천히 밝아졌다 어두워진다 ──
  const glows: { material: ReturnType<typeof lit>; at: number }[] = [];
  const touch = (map: ReturnType<typeof texture>) => {
    const material = lit(kit, all, map);
    glows.push({ material, at: glows.length * 1.7 });
    return material;
  };
  // 그루터기 위의 컵
  const stump = wide.put(new Group(), 0.5, 0, -1.22);
  const trunk = new Heap();
  trunk.tube(new V(0, -0.1, 0), new V(0, 0.4, 0), 0.25, 0.215, { sides: 12, wrap: [2, 0.7] });
  const cut = new Heap().disc(new V(0, 0.4, 0), new V(0, 1, 0), 0.222, rings, [0.95, 0.9, 0.86], 16);
  const cupPart = c('cup');
  const cup = figure(touch(texture(pic('camp'))), cupPart.uv, 0.165 * cupPart.ratio, 0.165);
  cup.position.set(0.0, 0.395, 0.06);
  const under = shadow(0.01, 0.05, 0.3, 0.16, 0.55);
  under.position.y = 0.405;
  stump.add(trunk.mesh(bark), cut.mesh(paper), under, cup, shadow(0, 0, 0.8, 0.62, 0.55));
  scene.add(stump);
  let warm = 0;
  const cupAt = new V();
  kit.press(cup, () => {
    puff();
    warm = 1.5;
  });
  // 류트
  const luteTouch = touch(texture(pic('camp')));
  const lutePart = c('lute');
  const instrument = wide.put(new Group(), 1.62, 0, -2.32);
  const lutePic = figure(luteTouch, lutePart.uv, 0.9 * lutePart.ratio, 0.9);
  lutePic.rotation.set(-0.22, -0.18, -0.16);
  instrument.add(lutePic, shadow(0.02, 0, 0.6, 0.3, 0.5));
  scene.add(instrument);
  let song = 0;
  kit.press(lutePic, () => {
    if (song > 0.4) return;
    song = lute();
  });

  // ── 장작 ──
  let power = 1;
  let height = 1;
  const goal = new V(0, 0.32, FIRE.z);
  const eyeTo = new V();
  /** 화면의 점에서 그 거리만큼 앞 */
  const reach = (e: { clientX: number; clientY: number }, far: number) => eyeTo.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(far).add(camera.position);
  const onScreen = (p: V) => {
    const q = p.clone().project(camera);
    return { x: ((q.x + 1) / 2) * innerWidth, y: ((1 - q.y) / 2) * innerHeight };
  };
  interface Log { g: Group; home: V; turn: number; state: 'home' | 'hand' | 'back' | 'fly' | 'burn'; t: number; from: V; want: V }
  const pile = wide.put(new Group(), -1.0, 0, -1.86);
  pile.add(shadow(0, 0, 0.9, 0.5, 0.6));
  scene.add(pile);
  const logSkin = touch(tiled('bark'));
  const logs = [[0, 0.085, 0.05, 0.1], [0.03, 0.085, -0.13, -0.08], [-0.02, 0.235, -0.04, 0.22]].map(([x, y, z, turn], i): Log => {
    const g = log(0.52, 0.083, i * 0.4, 1.3, logSkin);
    g.rotation.y = turn;
    scene.add(g);
    return { g, home: new V(x, y, z), turn, state: 'home', t: 0, from: new V(), want: new V() };
  });
  const homeOf = (one: Log) => one.home.clone().add(pile.position);
  function toss(one: Log) {
    one.state = 'fly';
    one.t = 0;
    one.from.copy(one.g.position);
  }
  for (const one of logs) {
    let near = 0;
    let gap = 1;
    kit.grab(one.g, {
      start() {
        if (one.state !== 'home' && one.state !== 'back') return;
        one.state = 'hand';
        one.want.copy(one.g.position).add(new V(0, 0.09, 0.05));
        near = 0;
        const [a, b] = [onScreen(one.g.position), onScreen(goal)];
        gap = Math.max(60, Math.hypot(a.x - b.x, a.y - b.y));
      },
      move(_dx, _dy, e) {
        if (one.state !== 'hand') return;
        const b = onScreen(goal);
        near = Math.max(0, Math.min(1, 1 - Math.hypot(e.clientX - b.x, e.clientY - b.y) / gap));
        one.want.copy(reach(e, 1.75 + near * 0.8));
      },
      end(moved) {
        if (one.state !== 'hand') return;
        // 불 가까이에서 놓았거나, 끌지 않고 누르기만 했으면 던져 넣는다
        if (!moved || near > 0.42) toss(one);
        else one.state = 'back';
      },
    });
  }
  function feed() {
    power = Math.min(2.3, power + 0.75);
    crackle(0.7 + power * 0.2);
    for (let i = 0; i < 46; i++) sparks.add((rand() - 0.5) * 0.5, 0.3 + rand() * 0.25, FIRE.z + (rand() - 0.5) * 0.3, (rand() - 0.5) * 1.1, 0.8 + rand() * 1.9, (rand() - 0.5) * 0.4, 1 + rand() * 1.9, 0.009 + rand() * 0.012);
  }

  // ── 동료 ──
  interface Mate { id: string; g: Group; body: Mesh; glad: Mesh; smile: number; off: () => void }
  let mates: Mate[] = [];
  let sat = '';
  function seatMates() {
    if (sat === trip.party.join()) return;
    sat = trip.party.join();
    for (const { g, body, glad, off } of mates) {
      off();
      scene.remove(g);
      for (const mesh of [body, glad]) {
        mesh.geometry.dispose();
        (mesh.material as ReturnType<typeof lit>).dispose();
      }
    }
    glows.length = 3;
    mates = trip.party.slice(0, 2).map((id, i) => {
      const side = i ? 1 : -1;
      const g = wide.put(new Group(), side * 1.36, 0, -3.02);
      const make = (n: string) => {
        const image = pic(n);
        const w = (TALL * image.naturalWidth) / image.naturalHeight;
        return figure(lit(kit, all, texture(image)), i ? [1, 0, 0, 1] : FULL, w, TALL);
      };
      const body = make(`trip/sit-${id}`);
      const glad = make(`smile-${id}`);
      glad.visible = false;
      glows.push({ material: body.material as ReturnType<typeof lit>, at: 4 + i * 2.1 });
      g.rotation.y = side * -0.1;
      g.add(body, glad, shadow(0, 0.02, 1.15, 0.55, 0.6));
      scene.add(g);
      const mate: Mate = { id, g, body, glad, smile: 0, off: kit.press(body, () => {
        mate.smile = SMILE_S;
        trip.mate?.(id);
      }) };
      return mate;
    });
    aspect = 0;
  }

  let aspect = 0;
  let time = 0;
  let embers = 0;
  let mist = 0;
  function look() {
    kit.yaw = 0;
    kit.pitch = camera.aspect < 0.8 ? -0.12 : -0.13;
  }
  camera.position.set(0, EYE, 0);
  seatMates();
  look();
  return {
    enter() {
      trip = tripOf(kit);
      seatMates();
      for (const mate of mates) mate.smile = 0;
      power = 1.25;
      look();
    },
    update(_: number, dt: number) {
      if (aspect !== camera.aspect) {
        aspect = camera.aspect;
        // 세로로 긴 화면에서는 조금 물러나 앉아 둘을 다 담는다
        const tall = aspect < 0.8;
        camera.position.z = tall ? 0.55 : 0;
        wide.fit(Math.min(1, frame(kit, 0.76, 54, 82) * (tall ? 1.34 : 1)));
        if (tall) pile.position.x = -0.62;
        // 좁은 화면에서는 류트가 동료를 가리지 않게 앞의 빈 땅에 놓는다
        instrument.position.set(tall ? -0.32 : instrument.position.x, 0, tall ? -1.12 : -2.32);
        instrument.scale.setScalar(tall ? 0.52 : 1);
        camera.far = 40;
        camera.updateProjectionMatrix();
      }
      time += dt;
      const t = time;
      camera.position.y = EYE + 0.006 * Math.sin(t * 1.1) * motion;
      // 불
      power = pull(power, 1, dt, 9000);
      height = pull(height, power, dt, 260);
      const shake = flicker(t, motion);
      all.glow.value.setRGB(1.62, 0.9, 0.42, '').multiplyScalar(height ** 0.62 * shake);
      const step = Math.floor(t * 8.5);
      show(big, blaze[step % 4].uv);
      show(small, blaze[(step + 2) % 4].uv);
      big.scale.set(1.02 * height ** 0.35, 0.86 * height ** 0.75 * (0.96 + shake * 0.04), 1);
      small.scale.set(0.62 * height ** 0.4, 0.36 * height ** 0.6, 1);
      halo.scale.setScalar(2.9 * height ** 0.5);
      halo.material.opacity = 0.36 * shake;
      pool.scale.set(4.2 * height ** 0.4, 3.2 * height ** 0.4, 1);
      pool.material.opacity = 0.24 * shake;
      pot.rotation.z = 0.018 * Math.sin(t * 0.9) * motion;
      lamp.material.opacity = 0.4 + 0.05 * Math.sin(t * 5.1);
      embers += dt * 5 * height * motion;
      while (embers > 1) {
        embers--;
        sparks.add((rand() - 0.5) * 0.5, 0.45 + rand() * 0.3, FIRE.z, (rand() - 0.5) * 0.35, 0.5 + rand() * 0.8, 0, 1.2 + rand() * 1.6, 0.006 + rand() * 0.006);
      }
      sparks.update(dt);
      warm = Math.max(0, warm - dt);
      mist += dt * (warm > 0 ? 16 : 0);
      while (mist > 1) {
        mist--;
        cup.getWorldPosition(cupAt);
        steam.add(cupAt.x + 0.03 + (rand() - 0.5) * 0.09, cupAt.y + 0.15, cupAt.z, (rand() - 0.5) * 0.05, 0.13 + rand() * 0.1, 0, 1.1 + rand() * 0.9, 0.035);
      }
      steam.update(dt);
      // 만질 수 있는 것
      glows.forEach(({ material, at }) => (material.uniforms.lift.value = 0.26 * Math.max(0, Math.sin(t * 1.5 + at)) ** 3));
      song = Math.max(0, song - dt);
      lutePic.rotation.z = -0.16 + (song > 0 ? 0.018 * Math.sin(t * 27) : 0);
      if (song > 0) luteTouch.uniforms.lift.value = 0.35;
      cup.rotation.z = warm > 0 ? 0.04 * Math.sin(t * 9) * warm : 0;
      for (const mate of mates) {
        const was = mate.smile;
        mate.smile = Math.max(0, was - dt);
        mate.body.visible = !(mate.glad.visible = mate.smile > 0);
        const up = was > SMILE_S - 0.35 ? Math.sin(((SMILE_S - was) / 0.35) * Math.PI) : 0;
        const breath = 1 + 0.006 * Math.sin(t * 1.7 + (mate === mates[0] ? 0 : 1.4)) * motion;
        for (const mesh of [mate.body, mate.glad]) mesh.scale.set(1 - up * 0.02, breath + up * 0.045, 1);
      }
      // 장작
      for (const one of logs) {
        const { g } = one;
        one.t += dt;
        if (one.state === 'home') {
          g.position.copy(homeOf(one));
          g.position.y += one === logs[2] ? 0.012 * Math.max(0, Math.sin(t * 1.5 + 0.9)) ** 3 : 0;
          g.rotation.set(0, one.turn, 0);
          g.scale.setScalar(Math.min(1, one.t * 2.5));
        } else if (one.state === 'hand') {
          g.position.lerp(one.want, 1 - Math.exp(-dt * 18));
          g.rotation.z = pull(g.rotation.z, -0.3, dt, 160);
        } else if (one.state === 'back') {
          g.position.lerp(homeOf(one), 1 - Math.exp(-dt * 9));
          g.rotation.z = pull(g.rotation.z, 0, dt, 120);
          if (one.t > 0.05 && g.position.distanceTo(homeOf(one)) < 0.02) {
            one.state = 'home';
            one.t = 1;
          }
        } else if (one.state === 'fly') {
          const k = Math.min(1, one.t / 0.46);
          g.position.lerpVectors(one.from, goal, k);
          g.position.y += Math.sin(k * Math.PI) * 0.42;
          g.rotation.z = -k * 5.4;
          if (k === 1) {
            one.state = 'burn';
            one.t = 0;
            g.rotation.set(0.1, 0.5 + rand() * 0.6, (rand() - 0.5) * 0.7);
            feed();
          }
        } else {
          g.position.set(goal.x, goal.y - 0.05 - 0.12 * (one.t / BURN_S), goal.z + 0.08);
          g.scale.setScalar(1 - 0.75 * ease(one.t / BURN_S));
          if (one.t > BURN_S) {
            one.state = 'home';
            one.t = 0;
          }
        }
      }
    },
    dispose() {},
  };
}
