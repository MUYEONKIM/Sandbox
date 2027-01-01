import { BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, AdditiveBlending, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'bark', 'branch', 'lamp', 'swing', 'leaf', 'nest'].map(n => 'tree-' + n), 'cliff-rope', 'wind-beam', 'wind-loft', 'grass']);
export const load = art.load;

const wall = 2.15, crown = 13.2, summit = 15.4, rope = .36, ropeZ = -.92, knot = .5;

/** 큰 나무의 속. 밧줄을 번갈아 끌어당기면 나무 그네가 줄기 속을 올라가 가지 위로 나온다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'dawn', 120), { scene, camera } = kit, { u } = place, rand = seed(101);
  const dark = place.night;
  u.sunDir.value.set(.3, .9, .3).normalize();
  u.fall.value = .3;
  const sky = place.dome('tree-far', { arc: 1.85, lift: -.03 });

  // 속이 빈 줄기. 군데군데 옹이구멍으로 바깥빛이 든다
  const trunk = new Solid(), seg = 26, tiers = 20, tall = crown / tiers;
  const r = (k: number, y: number) => wall * (1 + .07 * Math.sin(k * 1.7 + y * .5) + .05 * Math.sin(k * 3.1 - y * .9) + .14 * smooth(9, crown, y) - .1 * smooth(3, 0, y) + .16 * smooth(1.2, 0, y));
  const at = (k: number, j: number) => { const n = k % seg, y = j * tall; return around(n / seg * Math.PI * 2, r(n, y), y); };
  const holes = ([[1.05, 3.4], [-1.2, 5.7], [.72, 8], [-.62, 10.2]] as const).map(([a, y]) => ({ a, y, k: Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * seg), j: Math.round(y / tall) }));
  for (let j = 0; j < tiers; j++) for (let k = 0; k < seg; k++) {
    if (holes.some(h => h.j === j && (h.k === k || (h.k + seg - 1) % seg === k))) continue;
    trunk.quad('tree-bark', [at(k + 1, j), at(k, j), at(k, j + 1), at(k + 1, j + 1)], [(k + 1) * 6 / seg, j * .28, k * 6 / seg, j * .28 + .28], .94 + .12 * Math.sin(k * 2.3 + j * 1.9));
  }
  for (let k = 0; k < seg; k++) trunk.quad('grass', [around(k / seg * Math.PI * 2, 2.6, 0), around((k + 1) / seg * Math.PI * 2, 2.6, 0), new V(0, .02, 0), new V(0, .02, 0)], [k * .5, 0, k * .5 + .5, 1.2], 1.1);
  for (const h of holes) trunk.tube('tree-bark', Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return around(h.k / seg * Math.PI * 2 + Math.cos(a) * .3, wall * (1 + .02 * Math.sin(a * 3)) - .02, (h.j + .5) * tall + Math.sin(a) * .47); }), .17, { sides: 7, closed: true, scale: .5, tint: 1.35 });
  // 꼭대기의 바깥 테와 굵은 가지
  for (let k = 0; k < seg; k++) { const a = at(k, tiers), b = at(k + 1, tiers), o = (p: V, m: number, y: number) => new V(p.x * m, y, p.z * m); trunk.quad('tree-bark', [o(a, 1.3, crown - .2), o(b, 1.3, crown - .2), b, a], [k * .3, 0, k * .3 + .3, .3], 1.25); }
  for (const [a, y, len] of [[.95, crown - .1, 7], [-1, crown - .4, 8], [2.4, crown, 6], [-2.5, crown - .2, 6]] as const) trunk.tube('tree-bark', Array.from({ length: 9 }, (_, i) => around(a + Math.sin(i * .7) * .07, 1.8 + i / 8 * len, y + Math.sin(i / 8 * 2.4) * 1.05)), t => .52 - .4 * t, { sides: 9, scale: .4, tint: 1.25 });
  trunk.box('wind-beam', 0, summit + 2.9, ropeZ, 5.6, .26, .3, { scale: .6, turn: true });
  for (const s of [-1, 1]) trunk.beam('wind-beam', new V(s * 2.6, crown - .2, ropeZ), new V(s * 2.6, summit + 3, ropeZ), .24, .24, { scale: .6 });
  scene.add(trunk.group(place));
  const leaves: { at: V; h: number; flip?: boolean }[] = [];
  for (let i = 0; i < 26; i++) { const a = (i / 25 - .5) * 4.6, d = 3.4 + rand() * 4.2; leaves.push({ at: around(a, d, crown - 1.9 + rand() * .9 + (Math.abs(a) > .75 ? rand() * 2.4 : -.6)), h: 1.7 + rand() * 1.5, flip: rand() > .5 }); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; leaves.push({ at: around(a, 2.7 + rand() * .4, crown - .9), h: 1.2 + rand() * .5 }); }
  leaves.sort((a, b) => b.at.x ** 2 + b.at.z ** 2 - a.at.x ** 2 - a.at.z ** 2);
  place.crowd('tree-leaf', leaves, { sway: .06 });
  for (const [a, d, y, h, s] of [[1, 6, crown + 1.5, 3.6, -1], [-.95, 6.2, crown + 1.2, 3.8, 1], [.5, 10, crown - 2.4, 4, 1], [-.42, 11, crown - 2.6, 4, -1]] as const) place.stand('tree-branch', h, around(a, d, y), { sway: .05 }).scale.x *= s;

  // 벽의 꽃등과 새 둥지
  const lamps = Array.from({ length: 11 }, (_, i) => {
    const a = [.62, -.72, 1.25, -1.35, .25, -.35][i % 6], y = 1.2 + i * 1.1, p = around(a, wall * .93, y);
    const m = place.stand('tree-lamp', .78, p, { ember: 1, outside: false });
    m.rotation.y = a;
    return { m, y, glow: place.glow(0xffb84a, 1, around(a, wall * .88, y + .24)) };
  });
  const nestTurn = holes[3].k / seg * Math.PI * 2, nestAt = around(nestTurn, wall * .92, 10.2);
  const nest = place.stand('tree-nest', .95, nestAt.clone().setY(9.75), { outside: false });
  nest.rotation.y = nestTurn;
  const beams = holes.slice(0, 3).map((h, i) => {
    const power = { value: 0 }, m = new Mesh(new PlaneGeometry(.95, 3.4), new ShaderMaterial({
      uniforms: { power, time: u.time }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${glsl}uniform float power;varying vec2 v;void main(){float a=smoothstep(0.,.3,v.x)*smoothstep(1.,.7,v.x)*v.y*(.6+.4*noise(vec2(v.x*6.,v.y*2.-time*.2)));gl_FragColor=vec4(vec3(1.,.86,.55)*a*power,1.);}`,
    }));
    m.geometry.translate(0, -1.7, 0);
    m.position.copy(around(h.a, wall * .95, h.y + .5));
    m.rotation.set(.75, h.a, 0, 'YXZ');
    m.renderOrder = 6;
    scene.add(m);
    return { power, y: h.y, i };
  });

  // 그네: 앉은 자리의 난간과 두 줄, 오른쪽에 당기는 밧줄
  const seat = new Group(), rail = place.card('tree-swing', 2.35, 2.73, { flat: false });
  rail.geometry = rail.geometry.clone();
  rail.geometry.setAttribute('paint', rail.geometry.getAttribute('normal').clone());
  const paint = rail.geometry.getAttribute('paint');
  for (let i = 0; i < paint.count; i++) paint.setXYZ(i, 1.3, 1.3, 1.3);
  rail.position.set(0, -.16, -1.24);
  const deck = new Solid();
  for (let i = 0; i < 6; i++) deck.box('wind-loft', 0, -.05, -1.05 + i * .4, 1.9, .09, .38, { scale: .8, turn: true, tint: 1.1, bevel: .02 });
  // 그림 속의 굵은 줄과 같은 굵기로 잇고, 이은 자리는 감아 묶는다
  for (const s of [-1, 1]) {
    deck.tube('cliff-rope', [new V(s * .805, 2.36, -1.24), new V(s * .805, 20, -1.24)], .076, { sides: 8, scale: 1.4 });
    for (let i = 0; i < 5; i++) deck.tube('cliff-rope', Array.from({ length: 12 }, (_, k) => { const a = k / 12 * Math.PI * 2; return new V(s * .805 + Math.cos(a) * .086, 2.34 + i * .05 + Math.sin(a) * .012, -1.24 + Math.sin(a) * .086); }), .027, { sides: 6, closed: true, scale: 3, tint: .95 });
  }
  seat.add(rail, deck.group(place));
  scene.add(seat);
  const line = new Solid();
  line.tube('cliff-rope', Array.from({ length: 24 }, (_, i) => new V(0, i * knot * 2 - 6, 0)), .042, { sides: 7, scale: 2, tint: 1.25 });
  for (let i = 0; i < 46; i++) line.lathe('cliff-rope', [[.001, i * knot - 6.05], [.07, i * knot - 6.02], [.078, i * knot - 5.98], [.001, i * knot - 5.94]], { seg: 8, around: 1, tint: 1.35 });
  // 그림 속의 줄과 빛깔을 맞춘다
  seat.traverse(o => { if (o instanceof Mesh && o.material.uniforms.map.value === place.texture('cliff-rope')) o.material.uniforms.tint.value.set(.62, .74, .74); });
  const pull = line.group(place), strands = (pull.children as Mesh<PlaneGeometry, ShaderMaterial>[]).map(m => m.material.uniforms);
  scene.add(pull);
  const grip = place.handle(.75, 5, .6);
  scene.add(grip);
  // 한 번 제대로 당기면 꼭대기까지 올라간다
  const palm = new V();
  let haul = false, topped = false, self = -1;
  const flies = place.motes(90, new V(4, 6, 4), { at: new V(), color: 0xffd766, alpha: .8, size: .03, sway: .5, speed: new V(0, .12, 0), add: true, follow: true });
  const drift = place.motes(40, new V(12, 6, 12), { at: new V(), color: 0xd8e88a, alpha: 0, size: .08, sway: .8, speed: new V(.6, -.25, .1), follow: true });

  let y = 0, vy = 0, slip = 0, tug = 0, held = false, rest = 0, out = false, step = 0, cheep = 0;
  place.grab(grip, {
    down() { held = true; place.note(190, { to: 150, long: .09, gain: .04, wave: 'triangle' }); },
    // 아래로 끌면 올라가고 위로 밀면 내려간다. 놓아도 멈춘 자리에 남는다
    move(_dx, dy) { const d = clamp(dy, -.2, .2); slip -= d * 1.9; vy = clamp(vy + (dy > 0 ? dy * 13 : dy * 7), -1.6, 3.2); tug = Math.min(1, tug + Math.abs(dy) * 6); },
    up() { if (kit.acted) act(); held = false; },
  });
  place.grab(null, { move(dx, dy) { kit.yaw += dx * 1.9; kit.pitch += dy * 1.7; }, up(tapped) { if (kit.acted && tapped) act(); } });
  const creak = place.noise('bandpass', 310, 9), wind = place.noise('bandpass', 500, .5), hush = place.noise('lowpass', 240, .5);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { go(v: number) { y = v; } } });
  const point = new V(), bud = new Group();
  let growth = -1;
  const leavesOut = kit.acted ? [-1, 1].map(side => {
    const blade = new BufferGeometry();
    blade.setAttribute('position', new Float32BufferAttribute([
      0, 0, 0, -.085, .105, 0, -.08, .216, -.02, 0, .38, -.048,
      .08, .22, -.025, .092, .108, 0, 0, .144, .055,
    ], 3));
    blade.setAttribute('color', new Float32BufferAttribute([
      .12, .29, .025, .24, .52, .04, .42, .73, .07, .96, 1, .34,
      .64, .92, .14, .38, .63, .06, .81, .94, .23,
    ], 3));
    blade.setIndex([0,1,6, 1,2,6, 2,3,6, 3,4,6, 4,5,6, 5,0,6]);
    const leaf = new Mesh(blade, new MeshBasicMaterial({ side: DoubleSide, vertexColors: true }));
    leaf.scale.set(0, 0, 0);
    leaf.position.x = side * .035;
    bud.add(leaf);
    return leaf;
  }) : [];
  if (kit.acted) {
    y = summit;
    out = true;
    bud.position.set(.02, 1.06, -1.1);
    seat.add(bud);
    const pot = new Solid();
    pot.lathe('wind-beam', [[.13, -.23], [.18, -.04], [.2, -.03], [.2, 0], [.001, 0]], { tint: 1.45 });
    pot.lathe('wind-loft', [[.001, 0], [.045, .02], [.03, .07], [.001, .09]], { tint: 2 });
    bud.add(pot.group(place));
    place.glow(0xffc868, .34, new V(0,.07,0), bud);
  }
  function act() {
    if (growth >= 0) return;
    place.touch();
    growth = 0;
    place.bell(659, .05, .2);
    place.bell(988, .04, .7);
  }
  return {
    guide: { how: '싹을 눌러 틔우세요', verb: '싹 틔우기', spot: () => growth < 0 ? bud.getWorldPosition(point) : null, act },
    update(_: number, dt: number) {
      place.update(dt);
      if (growth >= 0) {
        if (growth < 1.35 && growth + dt >= 1.35) kit.acted?.();
        growth += dt;
        leavesOut.forEach((leaf, i) => {
          const side = i ? 1 : -1, a = smooth(i * .25, 1 + i * .28, growth);
          leaf.position.set(side * .012, .044, 0);
          leaf.rotation.z = -side * a * (.86 - i * .32);
          leaf.scale.set(side * a, a * (.94 + i * .14), 1);
        });
      }
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      if (self >= 0) {
        self += dt;
        slip -= dt * .5; vy = Math.min(3.2, vy + dt * 5); tug = 1;
        if (self > .8) { self = -1; held = false; }
      }
      if (!kit.acted && y > .8) haul = true;
      if (y >= summit - .1) topped = true;
      vy *= Math.exp(-(held ? 1.5 : 1.05) * dt);
      if (haul && !topped) vy = Math.max(vy, 2.3);
      y = clamp(y + vy * dt, 0, summit);
      if (y === 0 || y === summit) vy = 0;
      if (!held) slip = slip * Math.exp(-1 * dt) - vy * dt * .5;
      tug = Math.max(0, tug - dt * 2);
      const open = smooth(crown - 2.6, crown + .4, y + 1.6);
      if (Math.floor(y / 1.15) !== step) { step = Math.floor(y / 1.15); if (vy > .05) place.note(260 + step * 18, { to: 200, long: .07, gain: .03, wave: 'triangle' }); }
      if (!kit.acted && y > crown + .5 && !out) { out = true; [392, 523, 659, 784, 1047].forEach((f, i) => place.note(f, { long: 3.2, gain: .04, wave: 'triangle', delay: i * .19, rise: .2 })); }
      if (y < crown - 3) out = false;

      const swing = Math.sin(t * .9) * (.02 + .02 * open) + Math.sin(t * 5) * .006 * tug;
      seat.position.set(swing, y, 0);
      seat.rotation.z = swing * .12;
      // 매듭 간격만큼 되감아 끝없는 줄처럼 보인다
      const offset = (((slip * 1.2 - y * .5) % knot) + knot) % knot;
      pull.position.set(rope + swing * .6 + Math.sin(t * 13) * .006 * tug, y + offset, ropeZ);
      grip.position.set(rope, y + 1.5, ropeZ);
      const hint = rest > 1 ? .5 + .5 * Math.sin(t * 2.4) : 0;
      for (const s of strands) { s.tint.value.set(.95, 1.1, 1.15); s.lit.value = 1 + hint * .4; }

      const light = new V(1.7, 1.12, .5).multiplyScalar((1 - open * .8) * (1 + .05 * Math.sin(t * 8) * Math.sin(t * 3)));
      u.lamp.value.copy(light);
      u.lampAt.value.set(.3, y + 2.1, -.5);
      const day = dark ? .5 : 1;
      u.amb.value.set(.4, .36, .38).multiplyScalar(.7 + open * .75 * day);
      u.sun.value.set(.85, .72, .48).multiplyScalar(open * day);
      if (dark) u.sun.value.set(.2, .25, .4).multiplyScalar(open);
      lamps.forEach((l, i) => { l.m.visible = l.glow.visible = Math.abs(l.y - y - 1.4) < 5.5; l.glow.power.value = .72 + .1 * Math.sin(t * 2.4 + i * 1.7); });
      nest.position.y = 9.75;
      const near = smooth(2.2, .4, Math.abs(y + 1.5 - 10.2));
      cheep -= dt;
      if (near > .3 && cheep < 0) { cheep = .7 + rand() * 1.6; for (let i = 0; i < 3; i++) place.note(2300 + rand() * 500, { to: 3100, long: .07, gain: .018 * near, delay: i * .11 }); }
      nest.rotation.z = near * Math.sin(t * 8) * .012;
      beams.forEach(b => { b.power.value = (dark ? .16 : .5) * (.85 + .15 * Math.sin(t * .8 + b.i)); });
      flies.uniforms.alpha.value = .85 * (1 - open * (dark ? .2 : .85));
      drift.uniforms.alpha.value = open * .85;
      sky.lift.value = -.03 + open * .015;
      camera.position.set(swing, y + 1.55 + Math.sin(t * 5) * .006 * tug, narrow ? 1.05 : .62);
      place.look([-1.3, 1.3], [-.5, .6], 64, 48, 0, .09 * (1 - open) - .05 * open, swing * .2);
      creak(clamp(tug * .04 + Math.abs(vy) * .008, 0, .05), 260 + Math.abs(vy) * 60);
      wind(open * (.05 + .02 * Math.sin(t * .5)), 430 + 130 * Math.sin(t * .31));
      hush(.03 * (1 - open));
    },
    task: {
      how: '밧줄을 아래로 당겨 올라가세요', verb: '올라가기', kind: 'drag', to: [0, .26],
      spot: () => haul || self >= 0 ? null : palm.set(rope, y + 1.75, ropeZ),
      act() { place.touch(); place.face(); held = true; self = 0; place.note(190, { to: 150, long: .09, gain: .04, wave: 'triangle' }); },
      far: () => topped ? 1 : .95 * y / summit,
    } satisfies Task,
    dispose: place.dispose,
  };
}
