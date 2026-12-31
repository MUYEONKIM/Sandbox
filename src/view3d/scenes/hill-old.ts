import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V, Vector2 } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, ease, glsl, hill, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', ['far', 'wall', 'torch', 'drip', 'hands', 'deer', 'rock', 'bowl'].map(n => 'old-' + n));
export const load = art.load;

const R = 3.15, eye = 1.55, most = 14;

/** 옛 동굴의 벽 앞. 손바닥을 벽에 대고 있으면 붉은 흙이 배어 손자국이 남고, 벽의 사슴 그림이 깨어나 달린다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'evening', 60), { scene, camera } = kit, { u } = place, rand = seed(151);
  u.amb.value.set(.2, .15, .17);
  u.sun.value.set(.05, .04, .06);
  u.sunDir.value.set(0, 1, .4).normalize();
  u.fall.value = .2;
  const fire = new V(1.42, 1.95, -2.05);
  u.lampAt.value.copy(fire);

  // 우묵하게 두른 바위벽
  const bump = (a: number, y: number) => .17 * Math.sin(a * 3.7 + y * 1.3) + .1 * Math.sin(a * 7.9 - y * 2.7) + .06 * Math.sin(y * 6.1 + a * 5) - .62 * Math.max(0, y - 2.5) ** 1.35 - .4 * Math.max(0, .55 - y);
  const at = (a: number, y: number, off = 0) => around(a, R + bump(a, y) - off, y);
  const pos: number[] = [], uv: number[] = [], paint: number[] = [], normal: number[] = [], cols = 44, rows = 18;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (const [e, f] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    const a = -((i + e) / cols * 2 - 1) * 2.1, y = -.15 + (j + f) / rows * 4.1, p = at(a, y);
    pos.push(p.x, p.y, p.z);
    uv.push(.5 - a / 3.3, .1 + .68 * (j + f) / rows);
    paint.push(1.16, 1.24, 1.32);
    // 이웃과 이어지는 매끈한 결
    const n = at(a + .04, y).sub(at(a - .04, y)).cross(at(a, y + .04).sub(at(a, y - .04))).normalize();
    normal.push(-n.x, -n.y, -n.z);
  }
  const rock = new BufferGeometry();
  rock.setAttribute('position', new Float32BufferAttribute(pos, 3));
  rock.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  rock.setAttribute('paint', new Float32BufferAttribute(paint, 3));
  rock.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  const wall = new Mesh(rock, place.skin('old-far'));
  wall.frustumCulled = false;
  scene.add(wall);
  const shell = new Solid();
  for (let i = -4; i < 4; i++) for (let j = 0; j < 5; j++) {
    const y = (x: number, z: number) => .06 * Math.sin(x * 2.3 + z * 1.9), p = (x: number, z: number) => new V(x, y(x, z), z), z = 2 - j * 1.1;
    shell.quad('old-wall', [p(i, z), p(i + 1, z), p(i + 1, z - 1.1), p(i, z - 1.1)], [i * .4 + .45, j * .4, i * .4 + .85, j * .4 + .4], 1.35);
    const c = (x: number, q: number) => new V(x, 3.75 + .16 * Math.sin(x * 1.9 + q * 2.4), q);
    shell.quad('old-wall', [c(i, z - 1.1), c(i + 1, z - 1.1), c(i + 1, z), c(i, z)], [i * .3 + .5, j * .3, i * .3 + .8, j * .3 + .3], 1);
  }
  scene.add(shell.group(place));
  for (const [a, r, h, s] of [[.95, 2.5, .8, 1], [-1.05, 2.45, .95, -1], [.2, 2.75, .42, -1]] as const) { const m = place.stand('old-rock', h, around(a, r, -.1), { outside: false, flat: false }); m.geometry = lit(m.geometry); m.rotation.y = a; m.scale.x *= s; }
  for (const [a, r, h, y] of [[.5, 2.3, .8, 3.1], [-.4, 2.1, .95, 3.05], [-1.3, 2.3, .8, 3], [1.35, 2.2, .85, 3.05]] as const) { const m = place.stand('old-drip', h, around(a, r, y), { outside: false, flat: false }); m.geometry = lit(m.geometry); m.rotation.y = a; }
  function lit<T extends BufferGeometry>(g: T) { const c = g.clone() as T, n = c.getAttribute('position').count; c.setAttribute('paint', new Float32BufferAttribute(Array.from({ length: n * 3 }, () => 1.5), 3)); return c; }

  // 횃불과 안료 그릇
  const torch = place.puff('old-torch', 1.15, { depth: .8, ember: 1, glow: .12 });
  torch.position.set(1.46, .98, -2.16);
  torch.rotation.z = -.1;
  scene.add(torch);
  const bracket = new Solid();
  bracket.beam('old-wall', new V(1.46, 1.3, -2.18), new V(1.9, 1.16, -2.84), .09, .09, { tint: .8 });
  scene.add(bracket.group(place));
  const flame = place.glow(0xff9a34, .95, fire.clone().add(new V(.02, .02, .12))), halo = place.glow(0xff7a22, 3, fire.clone().add(new V(0, .1, .1)));
  const bowl = place.puff('old-bowl', .46, { depth: .6 });
  bowl.position.set(-.8, .8, -1.86);
  scene.add(bowl);
  const stone = new Solid();
  stone.box('old-wall', -.84, .36, -2.04, .86, .86, .7, { tint: 1.15, bevel: .12, scale: .5 });
  stone.box('old-wall', -1.4, .2, -1.9, .6, .7, .6, { tint: 1, bevel: .12, scale: .5 });
  scene.add(stone.group(place));

  const red = new V(.8, .17, .08), pale = new V(1.25, 1.02, .74), dun = new V(.4, .1, .06);
  /** 벽에 배어든 그림. 벽의 굴곡을 따라 붙는다 */
  const decal = (name: string, a: number, y: number, h: number, wide: number, cell = [0, 0, 1, 1], lean = 0, flip = 1, hue = red) => {
    const g = new PlaneGeometry(1, 1, 8, 8), q = g.getAttribute('position'), t = g.getAttribute('uv'), w = h * wide / R;
    const home = Float32Array.from(q.array);
    const lay = (a0: number, y0: number, turn = lean, face = flip, hop = 0) => {
      const c = Math.cos(turn), s = Math.sin(turn);
      for (let i = 0; i < q.count; i++) {
        const x = home[i * 3] * w * face, z = home[i * 3 + 1] * h, x1 = x * c - z / R * s, z1 = x * R * s + z * c, p = at(a0 - x1, y0 + z1 + hop, .035);
        q.setXYZ(i, p.x, p.y, p.z);
      }
      q.needsUpdate = true;
    };
    for (let i = 0; i < t.count; i++) t.setXY(i, cell[0] + t.getX(i) * cell[2], cell[1] + t.getY(i) * cell[3]);
    lay(a, y);
    const own = { map: { value: place.texture(name) }, power: { value: 0 }, soak: { value: 1 }, glow: { value: 0 }, hue: { value: hue } };
    const m = new Mesh(g, new ShaderMaterial({
      uniforms: { ...u, ...own }, transparent: true, depthWrite: false, side: DoubleSide,
      vertexShader: 'varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `${glsl}uniform sampler2D map;uniform vec3 lamp,lampAt,hue;uniform float power,soak,glow,fall;varying vec2 v;varying vec3 w;
        void main(){vec4 t=cut(map,v);t.a=edgeOf(t.a,.5);if(t.a<=0.)discard;float n=noise(w.xy*26.+w.z*9.)*.6+noise(w.xy*60.)*.4;if(n>soak*1.25)discard;
          float r=distance(w,lampAt);vec3 light=lamp*.6/(1.+r*r*fall)+.16;
          vec3 c=hue*(.62+.75*dot(t.rgb,vec3(.4,.4,.2)));vec3 k=c*light+vec3(1.1,.52,.16)*glow*(.5+t.g);gl_FragColor=vec4(k,power*(.8+.2*n));}`,
    }));
    m.frustumCulled = false;
    m.renderOrder = 2;
    scene.add(m);
    return { m, lay, own };
  };
  const cells = [[0, .5, .5, .5], [.5, .5, .5, .5], [0, 0, .5, .5], [.5, 0, .5, .5]];
  // 먼저 다녀간 이들의 손자국
  const elders = ([[.62, 2.05, .3, 0, .2], [.86, 1.72, .27, 1, -.3], [.46, 1.38, .25, 3, .1], [-.98, 1.95, .3, 2, -.15], [-1.22, 1.55, .26, 0, .35], [-.78, 1.25, .24, 1, 0], [1.1, 2.3, .26, 3, .3], [-.12, 2.45, .24, 2, -.2]] as const).map(([a, y, h, c, lean], i) => ({ ...decal('old-hands', a, y, h, .875, cells[c], lean, i % 2 ? 1 : -1, i % 3 === 1 ? pale : red), lit: 0, at: at(a, y) }));
  const herd = Array.from({ length: 6 }, (_, i) => ({ ...decal('old-deer', 0, 1.2, .66 + (i % 3) * .12, 1.38, undefined, 0, 1, dun), a: 1.5 - i * .56 + (i % 2) * .1, y: [2.42, 1.72, 2.62, 1.5, 2.35, 1.82][i], pace: .8 + rand() * .3, hop: rand() * 6 }));
  const mine: (ReturnType<typeof decal> & { age: number })[] = [];
  const dust = place.motes(70, new V(5, 3, 3.4), { at: new V(0, 1.7, -1.6), color: 0xffc27a, alpha: .5, size: .014, sway: .4, speed: new V(0, .07, 0), add: true });
  const sparks = place.motes(16, new V(.36, 1.3, .3), { at: fire.clone().add(new V(0, .6, .1)), color: 0xffa040, alpha: .9, size: .022, sway: .12, speed: new V(0, .8, 0), add: true });

  // 손을 댄 자리에 번지는 흙빛
  const palm = place.glow(0xff8a3c, .62), spot = new V();
  palm.power.value = 0;
  let held = false, soak = 0, wake = 0, rest = 0, done = 0, now: (typeof mine)[number] | undefined;
  const aim = (p: Vector2) => {
    spot.set(p.x, p.y, .5).unproject(camera).sub(camera.position).normalize();
    const a = Math.atan2(-spot.x, -spot.z), flat = Math.hypot(spot.x, spot.z), y = clamp(camera.position.y + spot.y / flat * (R - .1 + camera.position.z * Math.cos(a)), .75, 2.75);
    return { a: clamp(Math.atan2(-(camera.position.x + spot.x / flat * (R + camera.position.z)), -(camera.position.z + spot.z / flat * (R + camera.position.z))), -1.6, 1.6), y };
  };
  let start: { a: number; y: number } | undefined, wander = 0;
  const press = (p: Vector2) => {
    start = aim(p); held = true; soak = 0; wander = 0;
    if (mine.length >= most) { const old = mine.shift()!; scene.remove(old.m); old.m.geometry.dispose(); old.m.material.dispose(); }
    const n = Math.floor(rand() * 4);
    now = { ...decal('old-hands', start.a, start.y, .4, .875, cells[n], (rand() - .5) * .5, rand() > .5 ? 1 : -1), age: 0 };
    now.own.soak.value = 0;
    mine.push(now);
    place.note(150, { to: 95, long: .16, gain: .09, wave: 'triangle' });
  };
  place.grab(null, {
    down(_at, p) { press(p); },
    // 많이 끌면 손을 떼고 둘러보는 것으로 친다
    move(dx, dy) { wander += Math.hypot(dx, dy); if (wander > .05) { if (held && now && soak < .6) { mine.pop(); scene.remove(now.m); now.m.geometry.dispose(); now.m.material.dispose(); } held = false; now = undefined; kit.yaw += dx * 1.9; kit.pitch += dy * 1.7; } },
    up() { if (now) now.own.soak.value = Math.max(now.own.soak.value, .55); held = false; now = undefined; },
  });
  const bare = at(0, 1.45, .1);
  const crackle = place.noise('bandpass', 1300, 2.5), roar = place.noise('lowpass', 320, .6), breath = place.noise('bandpass', 1900, .7);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { wake(v: number) { done = v; }, } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      if (held && now) {
        soak = Math.min(1, soak + dt / 1.1);
        now.own.soak.value = soak;
        if (soak >= 1) { done = Math.min(1, done + (kit.acted ? .22 : 1)); held = false; [196, 247, 294, 330, 392].forEach((f, i) => { if (i <= mine.length) place.note(f, { long: 2.4, gain: .035, wave: 'triangle', delay: i * .1, rise: .08 }); }); }
      }
      wake = ease(wake, done, 1.1, dt);
      const flick = 1 + .1 * Math.sin(t * 9.1) * Math.sin(t * 3.7) + .05 * Math.sin(t * 23);
      u.lamp.value.set(1.85, 1.5, 1.1).multiplyScalar(flick * (1 + wake * .22));
      fire.set(1.42 + .03 * Math.sin(t * 7), 1.97 + .03 * Math.sin(t * 11), -2.02);
      u.lampAt.value.copy(fire);
      flame.power.value = .85 * flick;
      halo.power.value = .2 * flick + wake * .06;
      torch.scale.y = 1 + .012 * Math.sin(t * 13);
      const hint = rest > 1 ? .12 + .12 * Math.sin(t * 2.2) : 0;
      elders.forEach((o, i) => { o.lit = ease(o.lit, wake * .3, 1, dt); o.own.power.value = .92; o.own.glow.value = o.lit * (.7 + .3 * Math.sin(t * 1.4 + i)) + (i === 0 || i === 3 ? hint : 0); });
      for (const o of mine) { o.age += dt; o.own.power.value = .95; o.own.glow.value = .5 * Math.exp(-o.age * .7) + wake * .16; }
      if (now && start) { spot.copy(at(start.a, start.y, .2)); palm.position.copy(spot); }
      palm.power.value = ease(palm.power.value, held ? .5 * soak + .1 : 0, 6, dt);
      // 사슴 그림은 벽을 따라 뛰어 돈다. 깨어나기 전에는 제자리에 바래 있다
      herd.forEach((o, i) => {
        const run = clamp(wake * 1.5 - i * .1);
        o.a -= run * o.pace * .42 * dt;
        if (o.a < -1.95) o.a += 3.9;
        o.hop += run * dt * 7.4 * o.pace;
        const jump = Math.abs(Math.sin(o.hop)) * .13 * run, edge = clamp((1.95 - Math.abs(o.a)) * 4);
        o.lay(o.a, o.y, Math.cos(o.hop) * Math.sign(Math.sin(o.hop) || 1) * .11 * run, 1, jump);
        o.own.power.value = (.8 + .16 * run) * edge;
        o.own.glow.value = run * (.05 + .04 * Math.sin(t * 5 + i));
      });
      dust.uniforms.alpha.value = .4 + wake * .3;
      sparks.uniforms.alpha.value = .9;
      camera.position.set(0, eye, narrow ? .75 : .1);
      place.look([-1.05, 1.05], [-.36, .4], 62, 50, 0, .04);
      crackle(.018 + .03 * Math.max(0, Math.sin(t * 17) * Math.sin(t * 6.1)) ** 3, 1100 + 500 * Math.sin(t * 3));
      roar(.05, 300);
      breath(held ? .02 * (1 - soak) : 0);
    },
    task: {
      how: '벽에 손을 대고 계세요', verb: '손 대기', kind: 'hold',
      spot: () => held || done ? null : bare,
      act() { place.touch(); place.face(); spot.copy(bare).project(camera); press(new Vector2(spot.x, spot.y)); },
      far: () => wake > .7 ? 1 : done ? .5 + wake * .6 : held ? soak * .5 : 0,
    } satisfies Task,
    dispose: place.dispose,
  };
}
