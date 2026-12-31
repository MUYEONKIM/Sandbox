import { BackSide, Group, Mesh, PlaneGeometry, SphereGeometry, ShaderMaterial, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'bird', 'post', 'scroll', 'branch', 'rock', 'lantern', 'cloud', 'pine', 'stone'].map(n => 'mist-' + n), 'grass']);
export const load = art.load;

const vx = .5, vz = -1.75, top = 1.62;

/** 안개 봉우리의 꼭대기. 풍향계를 튕겨 돌리면 바람이 일어 안개가 소용돌이치며 걷히고 구름바다가 드러난다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'dawn', 110), { scene, camera } = kit, { u } = place, rand = seed(47);
  const dark = place.night;
  u.sunDir.value.set(-.45, .5, .6).normalize();
  u.lampAt.value.set(-1.75, 1.1, -2.2);
  u.lamp.value.set(1.1, .7, .34).multiplyScalar(dark ? 1.4 : .5);
  u.fall.value = .5;
  const sky = place.dome('mist-far', { arc: 1.85 }), tone = u.tone.value.clone();

  // 봉우리: 돌 깔린 자리와 풀, 바위, 소나무
  const peak = new Solid(), ring = (i: number, r: number, y: number) => { const a = i / 24 * Math.PI * 2, n = i % 24, k = r * (1 + .07 * Math.sin(n * 2.1) + .05 * Math.sin(n * 3.7)); return new V(Math.sin(a) * k * 1.25, y, -.6 - Math.cos(a) * k); };
  for (let i = 0; i < 24; i++) {
    const shell = [[1.9, .0], [3.7, -.08], [5.1, -.45], [6, -2.2], [6.5, -6]];
    peak.quad('grass', [ring(i, 1.95, 0), ring(i + 1, 1.95, 0), ring(i + 1, .7, 0), ring(i, .7, 0)], [i * .5, 0, i * .5 + .5, .6], 1.6);
    peak.quad('grass', [ring(i, .7, 0), ring(i + 1, .7, 0), new V(0, 0, -.6), new V(0, 0, -.6)], [i * .25, 0, i * .25 + .25, .3], 1.6);
    for (let k = 0; k < 4; k++) peak.quad(k < 2 ? 'grass' : 'mist-stone', [ring(i, shell[k + 1][0], shell[k + 1][1]), ring(i + 1, shell[k + 1][0], shell[k + 1][1]), ring(i + 1, shell[k][0], shell[k][1]), ring(i, shell[k][0], shell[k][1])], [i * .5, k * .9, i * .5 + .5, k * .9 + .9], [1.6, 1.45, .9, .6][k], [1.45, 1.2, .62, .4][k]);
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) peak.box('mist-stone', (i - 1) * 1.055 + .04 * Math.sin(j * 5 + i), -.02, .9 - j * .96, 1.03, .1 + .02 * Math.sin(i * 3 + j * 2), .93, { scale: .62, shift: (i * .37 + j * .61) % 1, tint: 1.45 + .12 * Math.sin(i * 2.3 + j * 4.1), bevel: .035 });
  scene.add(peak.group(place));
  for (const [name, h, x, z, s] of [['pine', 3.9, -3.3, -3.6, 1], ['rock', 1.2, 3, -3.4, 1], ['rock', .8, -1.1, -3.9, -1], ['rock', 1, -3.4, -1.3, 1], ['pine', 2.6, 4.9, -4.4, -1]] as const) {
    const m = place.stand('mist-' + name, h, new V(x, -.28, z), { sway: name === 'pine' ? .03 : 0 });
    m.scale.x *= s;
  }
  const lantern = place.puff('mist-lantern', 1.75, { depth: .8, ember: 1, glow: .05 });
  lantern.position.set(-1.75, -.02, -2.5);
  scene.add(lantern);
  const shine = place.glow(0xffb04e, 1.15, new V(-1.75, 1.06, -2.2));
  const branch = place.card('mist-branch', 3.3, 1.06, { sway: .02 });
  branch.position.set(-1.35, 2.5, -1.15);
  branch.rotation.z = -.12;
  scene.add(branch);

  // 풍향계: 기둥은 부풀린 모형, 새와 화살은 얇은 쇠판을 겹쳐 두께를 준다
  const post = place.puff('mist-post', 1.13, { depth: .85 });
  post.position.set(vx, -.02, vz);
  scene.add(post);
  // 원화 왼쪽 위에 남은 화살깃을 빼고, 가로 64.7%에 그려진 축을 가운데에 둔다.
  const scroll = new PlaneGeometry(1, 1).translate(0, .5, 0);
  const uv = scroll.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, .294 + .706 * uv.getX(i), .89 * uv.getY(i));
  for (let i = -1; i <= 1; i++) {
    const m = place.card('mist-scroll', .83 * .706, .59, { outside: false });
    m.geometry = scroll;
    m.position.set(vx, 1.08, vz + i * .012);
    m.material.uniforms.lit.value = i ? .95 : .6;
    scene.add(m);
  }
  const vane = new Group();
  for (let i = -2; i <= 2; i++) {
    const m = place.card('mist-bird', 1.53, .69, { flat: true, outside: false });
    m.position.set(-.026, 0, i * .011);
    m.material.uniforms.lit.value = Math.abs(i) === 2 ? 1.08 : .62;
    vane.add(m);
  }
  vane.position.set(vx, top, vz);
  scene.add(vane);
  const skins = vane.children.map(m => (m as Mesh<SphereGeometry, ShaderMaterial>).material.uniforms);
  const grip = place.handle(2.1, 1.25, 2.1);
  grip.position.set(vx, top + .28, vz);
  scene.add(grip);

  // 안개: 눈을 둘러싼 껍질 두 겹이 바람을 따라 돈다
  const clear = { value: 0 }, gust = { value: 0 };
  const shells = [[16, 1.1, 0], [5.2, 2.1, 1]].map(([r, scale, near]) => {
    const drift = { value: 0 }, m = new Mesh(new SphereGeometry(r, 24, 14), new ShaderMaterial({
      uniforms: { ...u, clear, gust, drift, scale: { value: scale }, near: { value: near }, bright: { value: new V() } }, side: BackSide, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
      fragmentShader: `${glsl}uniform vec3 bright;uniform float clear,gust,drift,scale,near;varying vec3 ray;
        void main(){vec3 d=normalize(ray);float a=atan(d.x,-d.z)*2.4+drift,h=d.y*4.;
          vec2 q=vec2(a,h*1.7)*scale;q+=vec2(noise(q*.9+time*.05),noise(q*.9+7.))*.9;
          float n=noise(q)*.5+noise(q*2.2+vec2(time*.09,0.))*.28+noise(q*4.7-vec2(time*.13,0.))*.15+noise(q*10.)*.07;
          float low=smoothstep(.75,-.55,d.y);
          float cover=mix(1.45,-.55,clear)+low*.32-near*.42;
          float k=smoothstep(.25,.95,n*.9+cover*.62);
          k*=mix(1.,.86,near);
          vec3 c=mix(bright*.86,bright*1.1,n+d.y*.35);
          gl_FragColor=vec4(c,k*(near>.5?.5:.97));}`,
    }));
    m.frustumCulled = false;
    m.renderOrder = near ? 9 : 1;
    scene.add(m);
    return { drift, near, bright: (m.material as ShaderMaterial).uniforms.bright.value as V, m };
  });
  // 봉우리를 스쳐 흐르는 구름
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const m = place.stand('mist-cloud', 2.2 + rand() * 2.4, around((i / 8 - .5) * 2.6, 9 + rand() * 9, -4.4 - rand() * 2), { blend: true });
    m.material.uniforms.alpha.value = .55;
    m.renderOrder = 0;
    return { m, a: (i / 8 - .5) * 2.6, r: 9 + rand() * 9, y: m.position.y };
  });
  // 바람을 타는 꽃잎: 풍향계를 감아 돈다
  const petals = place.motes(110, new V(7, 4.4, 6), { at: new V(.2, 1.7, -2.6), color: dark ? 0xc4a4c8 : 0xffc4d8, alpha: .95, size: .05, sway: .35, speed: new V(-.1, -.14, 0) });
  const sun = place.glow(0xffd58c, 34, around(-.018, 100, 3));
  sun.renderOrder = 0;

  let spin = 0, turn = .5, held = false, last = 0, rest = 0, sung = 0, stay = 0, click = 0, pushed = 0;
  // 한 번 돌리면 안개가 마저 걷히고 다시 덮이지 않는다
  let blown = false;
  place.grab(grip, {
    down() { held = true; last = pushed = 0; place.note(880, { to: 820, long: .1, gain: .025, wave: 'triangle' }); },
    move(dx) { turn += dx * 5.2; pushed += dx * 5.2; last = last * .55 + dx * 5.2 * .45 * 60; },
    // 천천히 밀어도 처음 한 번은 힘차게 돈다
    up(tapped) { held = false; spin = clamp(tapped ? spin + 5 : !blown && Math.abs(pushed) > .5 ? Math.sign(pushed) * Math.max(12, Math.abs(last)) : last, -17, 17); },
  });
  place.grab(null, { move(dx, dy) { kit.yaw += dx * 1.9; kit.pitch += dy * 1.7; } });
  const wind = place.noise('bandpass', 420, .5), airy = place.noise('highpass', 2400, .5), whirr = place.noise('bandpass', 900, 9);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { spin(v: number) { spin = v; stay = 0; }, clear(v: number) { clear.value = v; stay = 20; } } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      if (!held) {
        spin *= Math.exp(-dt * .42);
        // 느려지면 약한 바람에 흔들린다
        const idle = .5 + Math.sin(t * .4) * .3 + Math.sin(t * .93) * .12;
        const off = Math.atan2(Math.sin(idle - turn), Math.cos(idle - turn));
        const weak = smooth(1.4, .1, Math.abs(spin));
        spin += off * weak * 1.6 * dt - spin * weak * 1.1 * dt;
        turn += spin * dt;
      } else { last *= Math.exp(-dt * 7); spin = clamp(last, -17, 17); }
      vane.rotation.y = turn;
      const force = Math.min(1, Math.abs(spin) / 11);
      gust.value = ease(gust.value, force, 3, dt);
      const before = clear.value;
      if (gust.value > .06) { clear.value = Math.min(1, before + gust.value * dt * .3); stay = 14; }
      else { stay -= dt; if (stay < 0) clear.value = Math.max(0, before - dt * .012); }
      if (place.touched && !held && Math.abs(spin) > 2.2) blown = true;
      if (blown) { clear.value = Math.min(1, clear.value + dt * .22); stay = 14; }
      if (before < .97 && clear.value >= .97 && t - sung > 8) { sung = t; [523, 659, 784, 1047, 1319].forEach((f, i) => place.note(f, { long: 3.4, gain: .034, wave: 'triangle', delay: i * .2, rise: .25 })); }
      const c = smooth(0, 1, clear.value);
      const pass = Math.floor(turn / (Math.PI / 2));
      if (pass !== click) { click = pass; if (Math.abs(spin) > .8) place.note(1240 + force * 500, { to: 1100, long: .05, gain: .012 + force * .012, wave: 'triangle' }); }

      const mist = shells[0].bright.set(...(dark ? [.24, .29, .46] : place.phase === 'sunset' ? [.94, .76, .74] : place.phase === 'dawn' ? [.8, .76, .88] : [.86, .89, .95]) as [number, number, number]);
      mist.multiplyScalar(1 + c * .06);
      shells[1].bright.copy(mist);
      shells.forEach(s => { s.drift.value += (.05 + (s.near ? 1.5 : .85) * gust.value * Math.sign(spin || 1)) * dt; s.m.visible = clear.value < .995; });
      clouds.forEach((o, i) => { o.a -= gust.value * Math.sign(spin || 1) * dt * .22 + dt * .008; if (o.a < -1.5) o.a = 1.5; if (o.a > 1.5) o.a = -1.5; o.m.position.copy(around(o.a, o.r, o.y + c * 1.1 + Math.sin(t * .3 + i) * .15)); o.m.rotation.y = o.a; o.m.material.uniforms.alpha.value = .5 * smooth(1.5, 1.1, Math.abs(o.a)); });
      sun.power.value = dark ? 0 : c * (.42 + .03 * Math.sin(t * .9));
      // 걷힌 뒤에는 밤에도 봉우리가 또렷하다
      if (dark) { sky.stars.value = c; u.tone.value.copy(tone).multiplyScalar(1 + c * .55); }
      const flash = Math.max(0, Math.cos(turn * 2)) * .22 + (rest > 1 ? .16 + .16 * Math.sin(t * 2.4) : 0);
      skins.forEach((s, i) => { s.lit.value = (i === 0 || i === 4 ? 1 : .6) * ((dark ? .62 : .88) + c * .22) + flash; });
      u.amb.value.set(.5, .5, .6).multiplyScalar(dark ? .62 : .92 + c * .14);
      u.sun.value.set(.8, .62, .42).multiplyScalar(dark ? .18 : .3 + c * .7);
      shine.power.value = (dark ? .95 : .55) * (1 + .07 * Math.sin(t * 7));
      const s = Math.sign(spin || 1) * gust.value;
      petals.speed.set(-.1 - s * 3.4 * Math.cos(t * 1.3), -.14 + gust.value * .7 * Math.sin(t * 1.9), s * 2.6 * Math.sin(t * 1.3));
      branch.material.uniforms.sway.value = .02 + gust.value * .07;
      camera.position.set(narrow ? .28 : 0, 1.6, narrow ? 1.75 : 1.2);
      place.look([-1.1, 1.1], [-.36, .36], 62, 46, 0, .02);
      wind(.03 + gust.value * .09, 340 + gust.value * 460 + 60 * Math.sin(t * .5));
      airy(.006 + gust.value * .03);
      whirr(gust.value * .012, 700 + force * 700);
    },
    task: {
      how: '풍향계를 옆으로 밀어 돌리세요', verb: '풍향계 돌리기', kind: 'drag', to: [.26, 0],
      spot: () => blown || held ? null : grip.position,
      act() { place.touch(); place.face(); spin = 14; place.note(880, { to: 820, long: .1, gain: .025, wave: 'triangle' }); },
      far: () => blown ? clamp(.1 + clear.value * .93) : 0,
    } satisfies Task,
    dispose: place.dispose,
  };
}
