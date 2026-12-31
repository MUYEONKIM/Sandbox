import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Mesh, Points, ShaderMaterial, Vector3 as V } from 'three';
import { tall } from '../kit/clear';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { ease, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'rose', 'cap', 'blue', 'under', 'fern', 'fall'].map(n => 'mush-' + n), 'moss', 'mist-rock']);
export const load = art.load;

const floor = (x: number, z: number) => .13 * Math.sin(x * 1.1 + z * .7) + .1 * Math.sin(z * 1.7 - x * .6) - .05 * smooth(3, 9, -z) * (-z - 3);

/** 큰 버섯 그늘 아래. 갓을 두드리면 북처럼 튀며 포자가 퍼지고, 포자가 내려앉은 자리에서 푸른 버섯이 자란다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'sunset', 95), { scene, camera } = kit, { u } = place, rand = seed(71);
  const dark = place.night;
  if (place.phase === 'sunset') { u.amb.value.set(.58, .48, .64); u.sun.value.set(.66, .46, .44); }
  u.sunDir.value.set(-.35, .6, -.4).normalize();
  u.lampAt.value.set(0, 3, -.8);
  u.lamp.value.set(1.15, .7, .5).multiplyScalar(dark ? 1.15 : .75);
  u.fall.value = .13;
  u.haze.value.lerp(new V(.72, .5, .74), dark ? .25 : .6);
  place.dome('mush-far', { arc: 1.8, lift: .03 });

  // 이끼 언덕
  const land = new Solid();
  for (let i = 0; i < 22; i++) for (let j = 0; j < 15; j++) {
    const x = -11 + i, z = 2.6 - j * .95, p = (a: number, b: number) => new V(a, floor(a, b), b);
    land.quad('moss', [p(x, z), p(x + 1, z), p(x + 1, z - .95), p(x, z - .95)], [x * .42, -z * .42, (x + 1) * .42, -(z - .95) * .42], 1.5 - .02 * j);
  }
  scene.add(land.group(place));
  for (const [name, h, x, z, s] of [['mush-fall', 3.6, -5.4, -7.2, 1], ['mush-fern', 1.5, 3.7, -2.6, 1], ['mush-fern', 1.7, -3.8, -2.5, -1], ['mush-fern', 1.5, .3, -8.2, 1], ['mist-rock', 1.3, 5.2, -5.6, 1], ['mush-fern', 2, 6.6, -7.6, -1], ['mush-cap', 5.4, 8.8, -11, 1], ['mush-rose', 5, -9.6, -10.8, -1]] as const)
    place.stand(name, h, new V(x, floor(x, z) - .12, z), { sway: name === 'mush-fern' ? .03 : 0, ember: name === 'mush-cap' || name === 'mush-rose' ? .6 : 0 }).scale.x *= s;
  const mist = place.motes(24, new V(20, 2, 6), { at: new V(0, -.2, -12), color: 0xd9a8d8, alpha: .16, size: 2.6, sway: .5, speed: new V(.25, 0, 0) });

  // 머리 위의 큰 갓: 주름이 가운데로 모이는 얕은 우산
  const pos: number[] = [], uv: number[] = [], paint: number[] = [], turns = 32, tiers = 5;
  for (let j = 0; j < tiers; j++) for (let i = 0; i < turns; i++) for (const [e, f] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    const a = (i + e) / turns * Math.PI * 2, r = (j + f) / tiers;
    pos.push(Math.cos(a) * r * 4.4, .95 - r * r * 1.15, Math.sin(a) * r * 4.1);
    uv.push(.5 + Math.cos(a) * r * .5, .5 + Math.sin(a) * r * .5);
    paint.push(1, 1, 1);
  }
  const under = new BufferGeometry();
  under.setAttribute('position', new Float32BufferAttribute(pos, 3));
  under.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  under.setAttribute('paint', new Float32BufferAttribute(paint, 3));
  under.computeVertexNormals();
  const roof = new Mesh(under, place.skin('mush-under', { flat: true, outside: true, ember: .7 }));
  roof.position.set(0, 3.35, .1);
  scene.add(roof);
  const warm = place.glow(0xffb468, 3.4, new V(0, 4, .1));

  // 두드리는 갓들. 큰 것이 낮은 소리
  const caps = ([[-1.35, -2.1, 1.12, 'cap', 262], [.12, -2.75, 1.35, 'rose', 196], [1.5, -2.2, .98, 'cap', 330], [-2.75, -3.7, 1.95, 'rose', 131], [2.95, -3.9, 1.85, 'cap', 147], [-1.05, -4.7, 1.5, 'cap', 220], [1.35, -5, 1.75, 'rose', 175]] as const).map(([x, z, h, kind, freq], i) => {
    const m = place.puff('mush-' + kind, h, { depth: .55, rows: 40, ember: .75, outside: true, glow: .04 }), y = floor(x, z) - .05;
    m.position.set(x, y, z);
    m.rotation.y = Math.atan2(-x, -z + .8);
    if (i % 2) m.scale.x = -1;
    scene.add(m);
    const w = h * (kind === 'cap' ? 1.32 : .92), grip = place.handle(w, h * .62, w * .6), top = y + h * (kind === 'cap' ? .74 : .72);
    grip.position.set(x, top, z);
    scene.add(grip);
    const halo = place.glow(kind === 'cap' ? 0xffa95a : 0xff9a8a, h * 1.1, new V(x, y + h * .52, z + .25));
    halo.power.value = .1;
    return { m, halo, grip, x, y, z, h, freq, top: y + h * .92, flip: i % 2 ? -1 : 1, wide: w, push: 0, vel: 0, lit: 0 };
  });

  // 포자가 내려앉으면 자라는 푸른 버섯
  const buds = ([[-.62, -1.75, .55], [.82, -1.85, .5], [-2.15, -2.35, .8], [2.3, -2.5, .85], [-.35, -3.7, .75], [.85, -3.9, .7], [-1.9, -4.6, 1], [2.25, -5.3, 1.05], [-3.9, -5.2, 1.2], [4, -4.6, 1.1], [.1, -6.3, 1.1]] as const).map(([x, z, h], i) => {
    const m = place.stand('mush-blue', h, new V(x, floor(x, z) - .05, z)), size = m.scale.clone();
    const halo = place.glow(0x62c8ff, h * 1.25, new V(x, floor(x, z) + h * .6, z + .1));
    return { m, halo, size, x, z, grow: .3, vel: 0, goal: .3, wait: -1, i };
  });

  // 포자 뭉치 열 개를 돌려 쓴다
  const N = 90, dirs: number[] = [];
  for (let i = 0; i < N; i++) { const a = rand() * Math.PI * 2, r = Math.sqrt(rand()); dirs.push(Math.cos(a) * r, .35 + rand() * 1.1, Math.sin(a) * r); }
  const cloud = new BufferGeometry();
  cloud.setAttribute('position', new Float32BufferAttribute(dirs, 3));
  const puffs = Array.from({ length: 10 }, () => {
    const uniforms = { time: u.time, age: { value: 99 }, at: { value: new V() }, size: { value: 1 }, tall, color: { value: new V(1, .8, .5) } };
    const m = new Points(cloud, new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `uniform float age,size,tall,time;uniform vec3 at;varying float k,s;
        void main(){s=fract(position.x*37.+position.z*19.);float o=1.-exp(-age*2.6);
          vec3 p=at+vec3(position.x*(size*1.05*o+age*.2),(position.y*size*.95)*o-max(0.,age-.7)*.2*(.6+s*.8),position.z*(size*.8*o+age*.12));
          p+=vec3(sin(time*1.1+s*40.),sin(time*.8+s*70.)*.6,cos(time*.9+s*50.))*.14*o;
          k=smoothstep(7.5,3.5,age)*smoothstep(0.,.12,age);vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;
          gl_PointSize=k<=0.?0.:clamp((.022+.034*s)*projectionMatrix[1][1]*tall*.5/max(.2,-q.z),1.5,tall*.064);}`,
      fragmentShader: `uniform vec3 color;uniform float time;varying float k,s;void main(){vec2 p=gl_PointCoord-.5;if(length(p)>.5)discard;float c=length(p)<.26?1.:.42;gl_FragColor=vec4(mix(color,vec3(1.,.95,.8),s*.5)*c*k*(.65+.35*sin(time*4.+s*60.)),1.);}`,
    }));
    m.frustumCulled = false;
    m.visible = false;
    m.renderOrder = 7;
    scene.add(m);
    return { m, uniforms };
  });
  const flies = place.motes(80, new V(14, 4, 12), { at: new V(0, 1.6, -5), color: 0xffd48a, alpha: .6, size: .035, sway: .7, speed: new V(.05, .06, 0), add: true });

  let slot = 0, rest = 0, joy = 0, bloom = false;
  const tap = (i: number) => {
    const o = caps[i];
    o.vel += 7.5;
    o.lit = 1;
    const p = puffs[slot];
    slot = (slot + 1) % puffs.length;
    p.uniforms.age.value = 0;
    p.uniforms.at.value.set(o.x, o.top - o.h * .12, o.z + .12);
    p.uniforms.size.value = o.h * .85;
    p.uniforms.color.value.set(...(i % 2 ? [1, .56, .62] : [1, .74, .4]) as [number, number, number]);
    // 속 빈 나무북 같은 둥근 소리
    place.note(o.freq * 1.5, { to: o.freq, long: .5, gain: .17, rise: .004 });
    place.note(o.freq * 4, { to: o.freq * 3.6, long: .12, gain: .035, wave: 'triangle' });
    const near = buds.filter(b => b.goal < 1 && b.wait < 0).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z)).slice(0, 2);
    near.forEach((b, k) => { b.wait = 1.3 + k * .4; });
  };
  const press = (i: number) => {
    tap(i);
    if (++pressed === 3) buds.filter(b => b.goal < 1 && b.wait < 0).forEach((b, k) => { b.wait = 1.4 + k * .14; });
  };
  caps.forEach((o, i) => place.grab(o.grip, { down() { press(i); } }));
  place.grab(null, { move(dx, dy) { kit.yaw += dx * 1.9; kit.pitch += dy * 1.7; } });
  // 셋을 누르면 남은 싹도 마저 자란다
  let pressed = 0, self = -1;
  const night = place.noise('bandpass', 3600, 5), breeze = place.noise('lowpass', 380, .5);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { tap(i: number) { tap(i); } } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      caps.forEach((o, i) => {
        for (let k = 0; k < 3; k++) { o.vel += (-o.push * 190 - o.vel * 7) * dt / 3; o.push += o.vel * dt / 3; }
        o.lit = ease(o.lit, 0, 1.5, dt);
        const idle = .012 * Math.sin(t * 1.2 + i * 1.7) + (rest > 1 && i < 3 ? .03 * Math.max(0, Math.sin(t * 2.2 - i * 1.2)) : 0);
        const s = o.push * .62 + idle;
        o.m.scale.set(o.flip * (1 + s * .55), 1 - s, 1 + s * .55);
        o.m.material.uniforms.glow.value = .05 + o.lit * .4;
        o.halo.power.value = (dark ? .26 : .14) + o.lit * .6 + (rest > 1 && i < 3 ? .12 * Math.max(0, Math.sin(t * 2.2 - i * 1.2)) : 0);
      });
      if (self >= 0) {
        const n = Math.floor(self / .5);
        self += dt;
        if (Math.floor(self / .5) > n && pressed < 3) press(pressed);
        if (pressed > 2) self = -1;
      }
      let grown = 0;
      for (const b of buds) {
        if (b.wait >= 0) { b.wait -= dt; if (b.wait < 0) { b.goal = 1; place.note(900 + b.i * 70, { to: 1300 + b.i * 90, long: .35, gain: .03, wave: 'triangle' }); } }
        b.vel += ((b.goal - b.grow) * 46 - b.vel * 6.5) * dt;
        b.grow += b.vel * dt;
        if (b.goal === 1) grown++;
        b.m.scale.set(b.size.x * b.grow, b.size.y * b.grow, 1);
        const k = smooth(.3, 1, b.grow);
        b.m.material.uniforms.lit.value = .55 + k * .5;
        b.m.material.uniforms.glow.value = k * (.24 + .08 * Math.sin(t * 1.6 + b.i * 2));
        b.halo.power.value = k * (.42 + .1 * Math.sin(t * 1.6 + b.i * 2));
      }
      if (grown === buds.length && !bloom) { bloom = true; [262, 330, 392, 523, 659].forEach((f, i) => place.note(f, { long: 3.2, gain: .045, wave: 'triangle', delay: .4 + i * .2, rise: .12 })); }
      joy = ease(joy, bloom ? 1 : 0, .7, dt);
      for (const p of puffs) { p.uniforms.age.value += dt * kit.motion; p.m.visible = p.uniforms.age.value < 7.5; }
      roof.material.uniforms.glow.value = joy * .22 + .04 * Math.sin(t * .8);
      roof.rotation.z = Math.sin(t * .4) * .006;
      warm.power.value = .32 + joy * .3 + .04 * Math.sin(t * .9);
      flies.uniforms.alpha.value = (dark ? .7 : .35) + joy * .3;
      mist.uniforms.alpha.value = dark ? .07 : .15;
      camera.position.set(0, 1.55, narrow ? 1.7 : 1);
      place.look([-1.1, 1.1], [-.36, .5], 62, 48, 0, .0);
      breeze(.03 + .012 * Math.sin(t * .4), 340);
      night(dark ? .006 + .006 * smooth(.2, .9, Math.sin(t * 5) * Math.sin(t * .7)) : 0, 3500);
    },
    task: {
      how: '버섯 세 송이를 누르세요', verb: '버섯 누르기', kind: 'tap', steps: 3,
      spot: () => pressed > 2 || self >= 0 ? null : caps[pressed].grip.position,
      act() { place.touch(); place.face(); self = .4; },
      far: () => bloom ? 1 : Math.min(.95, pressed / 3),
    } satisfies Task,
    dispose() { cloud.dispose(); place.dispose(); },
  };
}
