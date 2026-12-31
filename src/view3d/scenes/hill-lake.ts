import { AdditiveBlending, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V, type Vector2 } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', ['far', 'fish', 'reed', 'carp', 'log', 'lily', 'bed'].map(n => 'lake-' + n));
export const load = art.load;

const N = 340, depth = -3.6;
const floor = (x: number, z: number) => .2 * Math.sin(x * .7 + 1) * Math.sin(z * .5) + .1 * Math.sin(x * 1.9 + z * 1.3) + .012 * z * z * .4;

/** 호수 바닥. 손을 가만히 대면 은빛 물고기 떼가 모여 손끝을 감고 돌고, 톡 치면 흩어진다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'morning', 26), { scene, camera } = kit, { u } = place, rand = seed(67);
  const dark = place.night;
  u.haze.value.set(...(dark ? [.05, .16, .24] : place.phase === 'sunset' ? [.18, .38, .36] : place.phase === 'dawn' ? [.12, .36, .42] : [.08, .44, .38]) as [number, number, number]);
  u.thick.value = .92;
  u.sunDir.value.set(.1, 1, .15).normalize();
  if (!dark) { u.amb.value.set(.42, .6, .56); u.sun.value.set(.62, .66, .46); }
  const water = place.dome('lake-far', { arc: 1.9 });
  water.stars.value = 0;

  // 바닥과 풀숲. 물결에 꺾인 빛이 바닥에 어린다
  const bed = new Solid(), q = (x: number, z: number) => new V(x, floor(x, z), z);
  for (let i = -11; i < 11; i++) for (let j = 0; j < 17; j++) { const z = 2.6 - j; bed.quad('lake-bed', [q(i, z), q(i + 1, z), q(i + 1, z - 1), q(i, z - 1)], [i * .36, -z * .36, (i + 1) * .36, (1 - z) * .36], 1.15); }
  scene.add(bed.group(place, { 'lake-bed': { outside: true } }));
  const caustic = new Mesh(new PlaneGeometry(24, 18, 24, 18).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { ...u, power: { value: dark ? .12 : .32 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${glsl}uniform float power;varying vec3 w;void main(){vec2 p=w.xz*1.15;p+=.35*vec2(noise(p+time*.35),noise(p.yx-time*.3));
      float a=noise(p*1.4+vec2(time*.22,0.)),b=noise(p*1.4-vec2(0.,time*.26)+5.),k=smoothstep(.12,0.,abs(a-b));k+=.5*smoothstep(.1,0.,abs(noise(p*2.6+time*.3)-b));
      k*=exp(-dot(w.xz,w.xz)*.012);gl_FragColor=vec4(vec3(.75,1.,.72)*k*power,1.);}`,
  }));
  const at = caustic.geometry.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i) - 5; at.setXYZ(i, x, floor(x, z) + .03, z); }
  caustic.renderOrder = 1;
  scene.add(caustic);
  const reeds: { at: V; h: number; flip?: boolean }[] = [], lilies: typeof reeds = [];
  for (let i = 0; i < 40; i++) { const z = -3 - rand() * 9.5, x = (rand() > .5 ? 1 : -1) * (1.4 - z * .42 + rand() * 4.4); (i % 3 ? reeds : lilies).push({ at: new V(x, floor(x, z) - .1, z), h: 2 + rand() * 2.2, flip: rand() > .5 }); }
  reeds.push({ at: new V(-2.3, floor(-2.3, -2.3) - .1, -2.3), h: 2.8 }, { at: new V(2.9, floor(2.9, -2.7) - .1, -2.7), h: 2.4, flip: true });
  lilies.push({ at: new V(2, floor(2, -3.6) - .1, -3.6), h: 2.9 }, { at: new V(-3.4, floor(-3.4, -4.6) - .1, -4.6), h: 3.2, flip: true });
  for (const list of [reeds, lilies]) list.sort((a, b) => a.at.z - b.at.z);
  place.crowd('lake-reed', reeds, { sway: .16 });
  place.crowd('lake-lily', lilies, { sway: .1 });
  place.stand('lake-log', 1.05, new V(-1.2, floor(-1.2, -2.6) - .1, -2.6), { sway: .01 });
  place.stand('lake-log', 1.3, new V(3.6, floor(3.6, -6.2) - .1, -6.2)).scale.x *= -1;

  // 수면에서 내리꽂히는 빛
  const shafts = Array.from({ length: 6 }, (_, i) => {
    const m = new Mesh(new PlaneGeometry(1.1 + rand() * 1.4, 11), new ShaderMaterial({
      uniforms: { time: u.time, power: { value: 0 }, id: { value: i * 3.1 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${glsl}uniform float power,id;varying vec2 v;void main(){float a=smoothstep(0.,.5,v.x)*smoothstep(1.,.5,v.x)*smoothstep(0.,.75,v.y)*(.5+.5*noise(vec2(v.x*7.+id,time*.35+id)));gl_FragColor=vec4(vec3(.8,1.,.66)*a*power,1.);}`,
    }));
    m.position.set(-6 + i * 2.5, 4.2, -4.5 - (i % 3) * 2.2);
    m.rotation.z = -.28;
    m.renderOrder = 6;
    scene.add(m);
    return (m.material as ShaderMaterial).uniforms.power;
  });

  // 은빛 물고기 떼
  const fish = place.flock('lake-fish', N, 4, 3, { wag: .16 }), { spot, pose, lit } = fish;
  const vel = new Float32Array(N * 3), orbit = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rand() * 6.28, r = Math.sqrt(rand()) * 1.5;
    spot[i * 4] = -3 + Math.cos(a) * r * 1.4; spot[i * 4 + 1] = 1.7 + Math.sin(a) * r * .5; spot[i * 4 + 2] = depth - 1 + (rand() - .5) * 2;
    spot[i * 4 + 3] = .085 + rand() * .05;
    pose[i * 4 + 1] = 1; pose[i * 4 + 2] = Math.floor(rand() * 12);
    orbit[i * 3] = rand() * 6.28; orbit[i * 3 + 1] = .35 + rand() * .75; orbit[i * 3 + 2] = rand() - .5;
  }
  const carp = place.stand('lake-carp', .62, new V(-5, 1, -5), { middle: true }), cw = carp.scale.x, carpAt = new V(-5, .9, -4.8), carpV = new V(.4, 0, 0);
  const bubbles = place.motes(60, new V(9, 5.5, 8), { at: new V(0, 2.6, -4), color: 0xd8fff0, alpha: .55, size: .05, sway: .3, speed: new V(0, .55, 0) });
  const silt = place.motes(160, new V(9, 4, 9), { at: new V(0, 1.8, -3), color: 0xcfe8b0, alpha: .4, size: .02, sway: .5, speed: new V(.05, .03, 0) });
  const gather = place.glow(0xdffff0, 2.2);
  gather.power.value = 0;

  const hand = new V(0, 1.5, depth), goal = new V(-1, 1.6, depth), dir = new V();
  let held = false, tight = 0, scare = 0, rest = 0, sang = 0, blip = 1;
  const reach = (p: Vector2) => { place.reachTo(p, depth, hand); hand.x = clamp(hand.x, -4.2, 4.2); hand.y = clamp(hand.y, .5, 3.6); };
  place.grab(null, {
    down(_at, p) { reach(p); held = true; tight = 0; },
    move(dx, _dy, p) { reach(p); if (Math.abs(p.x) > .72) kit.yaw += -Math.sign(p.x) * Math.abs(dx) * .8; },
    up(tapped) {
      held = false;
      if (!tapped) return;
      scare = 1;
      place.note(210, { to: 620, long: .16, gain: .06 });
      for (let i = 0; i < N; i++) {
        const x = spot[i * 4] - hand.x, y = spot[i * 4 + 1] - hand.y, z = spot[i * 4 + 2] - hand.z, d = Math.hypot(x, y, z) + .15, k = Math.min(9, 5.5 / d) * (.7 + rand() * .6);
        vel[i * 3] += x / d * k; vel[i * 3 + 1] += y / d * k * .7; vel[i * 3 + 2] += z / d * k * .5;
      }
    },
  });
  const hum = place.noise('lowpass', 190, .7), swish = place.noise('bandpass', 700, .8);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { hold(x: number, y: number) { hand.set(x, y, depth); held = true; }, let() { held = false; } } });
  // 한 번 모인 떼는 손을 떼도 그 자리를 돈다
  const front = new V(0, 1.6, depth);
  let speed = 0, gathered = false;
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      scare = Math.max(0, scare - dt * .8);
      if (held && tight > .85) gathered = true;
      if (gathered) held = true;
      tight = ease(tight, held ? 1 : 0, held ? .9 : 1.4, dt);
      if (held) goal.lerp(hand, 1 - Math.exp(-6 * dt));
      else { dir.set(Math.sin(t * .23) * (narrow ? 1.1 : 2.3), 1.65 + Math.sin(t * .37) * .5, depth - .4 + Math.sin(t * .19) * 1.1); goal.lerp(dir, 1 - Math.exp(-.8 * dt)); }
      // 저마다 떼의 가운데를 돌며 이웃과 같은 쪽으로 헤엄친다
      const spin = 1.1 + tight * 1.5, h = Math.min(dt, .05);
      speed = 0;
      for (let i = 0; i < N; i++) {
        const a = i * 4, b = i * 3, o = orbit[b + 1], ph = orbit[b] + t * spin * (1.25 - o * .45);
        const wide = (1.75 - tight * .75) * o, flat = .42 + tight * .34;
        const tx = goal.x + Math.cos(ph) * wide + Math.sin(t * .8 + i) * .1, ty = goal.y + Math.sin(ph) * wide * flat * (tight > .3 ? 1.1 : .8) + orbit[b + 2] * (.75 - tight * .4), tz = goal.z + Math.sin(ph + 1.2) * wide * .75;
        const pull = 3.4 * (1 - scare * .85);
        vel[b] += ((tx - spot[a]) * pull - vel[b] * 1.9) * h; vel[b + 1] += ((ty - spot[a + 1]) * pull - vel[b + 1] * 2) * h; vel[b + 2] += ((tz - spot[a + 2]) * pull - vel[b + 2] * 2) * h;
        spot[a] += vel[b] * h; spot[a + 1] = Math.max(.3, spot[a + 1] + vel[b + 1] * h); spot[a + 2] = Math.min(-1.1, spot[a + 2] + vel[b + 2] * h);
        const vx = vel[b], v = Math.hypot(vx, vel[b + 1]);
        speed += v;
        // 몸을 돌릴 때 옆구리가 번쩍인다
        const face = clamp(vx * 2.4, -1, 1);
        pose[a + 1] += (face - pose[a + 1]) * Math.min(1, 9 * h);
        if (Math.abs(pose[a + 1]) < .12) pose[a + 1] = .12 * (pose[a + 1] < 0 ? -1 : 1);
        pose[a] = clamp(Math.atan2(vel[b + 1], Math.abs(vx) + .25), -.9, .9) * Math.sign(pose[a + 1]);
        lit[i] = .86 + Math.max(0, .55 - Math.abs(Math.abs(pose[a + 1]) - .55)) * .9 + Math.max(0, Math.sin(ph * 1 + t)) ** 12 * .6;
      }
      speed /= N;
      fish.push();
      if (tight > .9 && held && t - sang > 14) { sang = t; [659, 784, 988, 1175, 1568].forEach((f, i) => place.note(f, { long: 2.6, gain: .026, delay: i * .16, rise: .08 })); }
      gather.position.copy(goal);
      gather.power.value = smooth(.4, 1, tight) * .3;
      // 잉어 한 마리가 느긋하게 돈다
      const near = held && tight > .5 ? .5 : 0;
      dir.set(Math.sin(t * .14 + 2) * 4 * (1 - near) + goal.x * near, .85 + .3 * Math.sin(t * .2), -4.9 + Math.cos(t * .14 + 2) * 1.6);
      carpV.addScaledVector(dir.sub(carpAt), .35 * dt).multiplyScalar(Math.exp(-.5 * dt));
      carpAt.addScaledVector(carpV, dt);
      carp.position.copy(carpAt);
      carp.scale.x = ease(carp.scale.x, cw * (carpV.x >= 0 ? 1 : -1), 3, dt);
      carp.rotation.z = clamp(carpV.y * .4, -.2, .2) * Math.sign(carpV.x) + Math.sin(t * 3) * .02;
      shafts.forEach((p, i) => { p.value = (dark ? .07 : .24) * (.7 + .3 * Math.sin(t * .5 + i * 1.8)); });
      water.lift.value = Math.sin(t * .3) * .004;
      blip -= dt;
      if (blip < 0) { blip = 1.4 + rand() * 4; const f = 300 + rand() * 420; place.note(f, { to: f * 1.9, long: .09, gain: .02 }); if (rand() > .5) place.note(f * 1.2, { to: f * 2.2, long: .08, gain: .014, delay: .11 }); }
      bubbles.uniforms.alpha.value = .55; silt.uniforms.alpha.value = .35;
      camera.position.set(Math.sin(t * .4) * .03, 1.5 + Math.sin(t * .55) * .035, narrow ? 1.6 : .9);
      place.look([-1, 1], [-.35, .5], 62, 48, Math.sin(t * .33) * .01, .02, Math.sin(t * .41) * .008);
      hum(.12, 170 + 40 * Math.sin(t * .4));
      swish(clamp((speed - .5) * .02, 0, .045), 520 + speed * 160);
    },
    task: {
      how: '물에 손을 대고 계세요', verb: '손 대기', kind: 'hold',
      spot: () => held ? null : front,
      act() { place.touch(); place.face(); hand.copy(front); held = true; tight = 0; },
      far: () => gathered ? 1 : held ? tight : 0,
    } satisfies Task,
    dispose: place.dispose,
  };
}
