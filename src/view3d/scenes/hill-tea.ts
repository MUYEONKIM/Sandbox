import { CircleGeometry, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'glaze', 'kettle', 'branch', 'hut', 'steam'].map(n => 'tea-' + n), 'train-table', 'cliff-wicker', 'wind-loft', 'wind-beam', 'train-ceiling', 'ice-lantern', 'mist-rock']);
export const load = art.load;

const top = .62, cup = new V(-.3, top + .045, -1.08), rim = .235, deep = .19;

/** 온천 골짜기의 찻집. 주전자를 기울이면 차가 차오르고, 잔잔해진 찻물에 골짜기와 노을이 비친다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'sunset', 110), { scene, camera } = kit, { u } = place, rand = seed(191);
  const dark = place.night;
  u.sunDir.value.set(.25, .75, .45).normalize();
  u.lampAt.value.set(1.5, 2.15, -1.4);
  u.lamp.value.set(1.15, .74, .36).multiplyScalar(dark ? 1.5 : .45);
  u.fall.value = .34;
  place.dome('tea-far', { arc: 1.8, lift: .02 });

  // 툇마루와 기둥, 처마
  const room = new Solid();
  for (let i = 0; i < 12; i++) room.box('wind-loft', -3.3 + i * .6, -.06, -.6, .58, .12, 5, { scale: .55, tint: 1.15 + .12 * Math.sin(i * 2.7), bevel: .02 });
  for (const s of [-1, 1]) room.box('wind-beam', s * 2.55, 1.6, -2.75, .22, 3.6, .22, { scale: .7, tint: 1.25, bevel: .03 });
  room.box('wind-beam', 0, 2.98, -2.75, 7.4, .24, .24, { scale: .6, turn: true, tint: 1.15 });
  for (let i = 0; i < 9; i++) room.beam('wind-beam', new V(-3.2 + i * .8, 2.94, -3.7), new V(-3.2 + i * .8, 3.6, 1.6), .09, .11, { scale: .7, tint: 1.05 });
  room.quad('train-ceiling', [new V(-3.8, 3.02, -3.75), new V(3.8, 3.02, -3.75), new V(3.8, 3.7, 1.6), new V(-3.8, 3.7, 1.6)], [0, 0, 5, 3.4], .8);
  for (const s of [-1, 1]) { room.box('wind-beam', s * 2.0, .46, -2.75, 1.1, .07, .07, { scale: .8, turn: true, tint: 1.3 }); room.box('wind-beam', s * 2.0, .2, -2.75, 1.1, .06, .06, { scale: .8, turn: true, tint: 1.2 }); for (let i = 0; i < 4; i++) room.box('wind-beam', s * (1.5 + i * .3), .22, -2.75, .05, .5, .05, { tint: 1.2 }); }
  // 낮은 찻상과 대나무 쟁반
  room.box('train-table', 0, top - .05, -1.15, 2.1, .09, 1.05, { scale: .55, turn: true, tint: 1.75, bevel: .025 });
  for (const s of [-1, 1]) for (const z of [-1.55, -.75]) room.box('train-table', s * .92, .28, z, .1, .58, .1, { scale: .8, tint: 1.3 });
  room.at.makeTranslation(.06, top, -1.1);
  room.lathe('cliff-wicker', [[.001, .012], [.72, .012]], { seg: 32, around: 7, up: 2.4, tint: 1.15 });
  room.lathe('cliff-wicker', [[.72, 0], [.755, .06], [.77, .075], [.785, .06], [.79, 0]], { seg: 32, around: 12, up: 2, tint: 1.4 });
  // 찻잔: 굽과 몸, 안쪽
  room.at.makeTranslation(cup.x, cup.y - .03, cup.z);
  room.lathe('tea-glaze', [[.09, 0], [.095, .035]], { seg: 28, around: 1, up: 1.2, tint: 1.25 });
  room.lathe('tea-glaze', [[.095, .035], [.168, .062], [.212, .12], [rim - .005, .19], [rim, deep + .06]], { seg: 28, around: 2, up: 3.4, tint: 1.5 });
  room.lathe('tea-glaze', [[rim, deep + .06], [rim - .006, deep + .068], [rim - .016, deep + .06]], { seg: 28, around: 2, up: .3, tint: 1.7 });
  // 안쪽은 꽃이 없는 데의 유약만 쓴다
  const inner = new Solid();
  inner.at.copy(room.at);
  inner.lathe('tea-glaze', [[rim - .016, deep + .06], [.195, .12], [.13, .055], [.001, .05]], { seg: 28, around: .2, up: .8, tint: 1.25 });
  const inside = inner.group(place);
  const clear = (inside.children[0] as Mesh).geometry.getAttribute('uv');
  for (let i = 0; i < clear.count; i++) clear.setXY(i, clear.getX(i) + .55, clear.getY(i) + .6);
  scene.add(inside);
  room.at.identity();
  const house = room.group(place), names = { 'wind-loft': [.62, .78, .92], 'wind-beam': [.74, .82, .9], 'train-table': [.6, .82, .95], 'cliff-wicker': [.72, .84, .86] } as const;
  for (const m of house.children as Mesh<PlaneGeometry, ShaderMaterial>[]) for (const [n, c] of Object.entries(names)) if (m.material.uniforms.map.value === place.texture(n)) m.material.uniforms.tint.value.set(...c);
  scene.add(house);
  const twig = place.card('tea-branch', 1.9, 1.13, { sway: .02 });
  twig.position.set(1.75, 2.02, -2.3);
  twig.rotation.z = .12;
  twig.scale.x *= -1;
  scene.add(twig);
  const lamp = place.puff('ice-lantern', .46, { depth: .9, ember: 1, glow: .15 });
  lamp.position.set(-2.05, 2.02, -2.2);
  scene.add(lamp);
  const cord = new Solid();
  cord.beam('wind-beam', new V(-2.05, 2.46, -2.2), new V(-2.05, 3, -2.2), .02);
  scene.add(cord.group(place));
  const shine = place.glow(0xffb04a, 1.05, new V(-2.05, 2.2, -2));
  shine.power.value = dark ? .85 : .35;
  place.stand('tea-hut', 3.4, new V(4.6, -1.4, -9.6), { ember: 1 });
  place.stand('mist-rock', 1.3, new V(-3.6, -1.1, -6.4));
  place.stand('tea-branch', 1.5, new V(-4.6, -.3, -7), { sway: .04 });

  // 골짜기에 피어오르는 김
  const puffs = Array.from({ length: 7 }, (_, i) => { const m = place.stand('tea-steam', 3 + rand() * 2.4, around((i / 6 - .5) * 1.9, 13 + rand() * 9, -4 - rand()), { blend: true, sway: .35 }); m.material.uniforms.alpha.value = .2; return { m, i, y: m.position.y }; });
  // 찻잔 위의 김
  const wisps = Array.from({ length: 3 }, (_, i) => { const m = place.card('tea-steam', .19, .42, { blend: true, sway: .05 }); m.material.uniforms.alpha.value = 0; m.renderOrder = 9; scene.add(m); return { m, i }; });

  // 찻물: 뒤의 풍경을 거꾸로 비춘다
  const drops = Array.from({ length: 4 }, () => new V(0, 0, 9)), teaU = { ...u, map: { value: place.texture('tea-far') }, fill: { value: 0 }, still: { value: 0 }, drops: { value: drops }, pour: { value: 0 } };
  const tea = new Mesh(new CircleGeometry(1, 40).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: teaU,
    vertexShader: 'varying vec2 q;varying vec3 w;void main(){q=position.xz;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${glsl}uniform sampler2D map;uniform vec3 drops[4];uniform float fill,still,pour;varying vec2 q;varying vec3 w;
      void main(){float r=length(q);vec2 push=(vec2(noise(q*4.+time*.8),noise(q*4.-time*.7+4.))-.5)*.05;float crest=0.;
        for(int i=0;i<4;i++){vec3 o=drops[i];if(o.z>2.5)continue;vec2 d=q-o.xy;float l=length(d)+.001,e=l-o.z*1.1,s=sin(e*26.)*exp(-e*e*26.)*exp(-o.z*1.6);push+=d/l*s*.16;crest+=max(0.,s);}
        push+=q/(r+.01)*sin(r*30.-time*16.)*.05*pour;
        // 눈에서 물을 거쳐 되비친 하늘 쪽을 본다
        vec2 p=vec2(.5+q.x*.36+push.x,.67+q.y*.23+push.y);
        vec3 sky=grade(texture2D(map,vec2(p.x,clamp(p.y,.02,.98))).rgb),leaf=mix(vec3(.34,.3,.08),vec3(.62,.6,.2),noise(q*3.+time*.1)*.5+.3)*(.45+.55*tone);
        vec3 k=mix(leaf,sky*vec3(1.02,1.,.86)+vec3(.04,.04,0.),(.3+.62*still)*(1.-smoothstep(.86,1.,r)*.6));
        k+=vec3(1.,.95,.8)*crest*.5;k*=mix(.7,1.,smoothstep(1.,.86,r));
        gl_FragColor=vec4((k),1.);}`,
  }));
  scene.add(tea);
  const shimmer = place.glow(0xffdca0, .62, new V(cup.x, cup.y + .3, cup.z + .02), scene, .5);
  shimmer.power.value = 0;

  // 주전자: 배를 축으로 기울고, 주둥이 끝에서 찻물이 흐른다
  const kettle = new Group(), body = place.puff('tea-kettle', .86, { depth: .82, rows: 44, seg: 18, glow: .04 });
  body.position.y = -.27;
  kettle.add(body);
  const home = new V(.42, top + .28, -1.14), lift = new V(.235, top + .73, -1.06);
  kettle.position.copy(home);
  scene.add(kettle);
  const grip = place.handle(1.05, 1.05, .7);
  grip.position.y = .12;
  kettle.add(grip);
  const spoutTip = new V(-.408, .115, .02), tip = new V();
  const stream = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms: { ...u, power: { value: 0 } }, transparent: true,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${glsl}uniform float power;varying vec2 v;void main(){float n=noise(vec2(v.x*5.,v.y*7.+time*9.)),e=abs(v.x-.5)*2.;if(e>power*(.72+.28*n))discard;vec3 k=mix(vec3(.6,.54,.16),vec3(1.,.95,.62),smoothstep(.35,.8,n)*(1.-e))*(.4+.6*tone);gl_FragColor=vec4(k,.92);}`,
  }));
  scene.add(stream);
  const petals = place.motes(46, new V(8, 4, 7), { at: new V(0, 1.7, -4.4), color: 0xf4a2bc, alpha: .95, size: .05, sway: .7, speed: new V(-.3, -.28, .1) });

  let tilt = 0, want = 0, held = false, fill = 0, still = 0, slot = 0, tick = 0, rest = 0, sung = false, gone = 0;
  const drip = (x: number, z: number) => { drops[slot].set(x, z, 0); slot = (slot + 1) % drops.length; };
  place.grab(kettle, {
    down() { held = true; place.note(620, { to: 540, long: .12, gain: .03, wave: 'triangle' }); },
    move(dx, dy) { want = clamp(want - dx * 2.1 - dy * 1.1); },
    up(tapped) { held = false; if (tapped) { gone = 1.6; want = 1; } else want = 0; },
  });
  place.grab(null, { move(dx, dy) { kit.yaw += dx * 1.9; kit.pitch += dy * 1.7; } });
  // 조금만 기울여도 잔이 찰 때까지 마저 따른다
  const belly = new V();
  let pouring = false;
  const water = place.noise('bandpass', 1400, 1.4), falls = place.noise('lowpass', 620, .5);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { pour(v: number) { want = v; held = v > 0; }, fill(v: number) { fill = v; still = v; } } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      if (gone > 0) { gone -= dt; if (gone <= 0) want = 0; }
      if ((want > .35 || fill > .06) && fill < 1) pouring = true;
      if (pouring) { want = fill < 1 ? 1 : 0; pouring = fill < 1; }
      tilt = ease(tilt, want, held ? 8 : 4, dt);
      const up = smooth(0, .45, tilt), flow = smooth(.62, .86, tilt);
      kettle.position.lerpVectors(home, lift, up);
      kettle.rotation.z = smooth(.25, 1, tilt) * .72 + (rest > 1 ? .035 * Math.max(0, Math.sin(t * 2.2)) : 0);
      body.material.uniforms.lit.value = 1.2 + (rest > 1 ? .14 * Math.max(0, Math.sin(t * 2.2)) : 0);
      kettle.updateMatrixWorld();
      tip.copy(spoutTip).applyMatrix4(kettle.matrixWorld);

      if (flow > .05) { fill = Math.min(1, fill + flow * dt / 3.6); tick -= dt; if (tick < 0) { tick = .3; drip((tip.x - .02 - cup.x) / rim, .05); } }
      still = ease(still, flow < .05 && fill > .3 ? fill : 0, flow > .05 ? 5 : .8, dt);
      const level = cup.y + .035 + fill * (deep - .025), r = .135 + (rim - .016 - .135) * Math.sqrt(clamp(fill * 1.02));
      tea.visible = fill > .01;
      tea.position.set(cup.x, level, cup.z);
      tea.scale.set(r, 1, r);
      teaU.fill.value = fill; teaU.still.value = still; teaU.pour.value = flow;
      stream.visible = flow > .02;
      const long = Math.max(.01, tip.y - level);
      stream.position.set(tip.x - .012, level + long / 2, tip.z);
      stream.scale.set(.042, long, 1);
      (stream.material.uniforms.power as { value: number }).value = flow * .8;
      for (const o of drops) o.z += dt;
      if (still > .85 && fill >= .999 && !sung) { sung = true; [523, 587, 784, 880, 1175].forEach((f, i) => place.note(f, { long: 3.2, gain: .034, wave: 'triangle', delay: i * .2, rise: .15 })); }
      // 가끔 꽃잎이 내려앉아 물결이 인다
      if (still > .7 && rand() < dt * .14) { const a = rand() * 6.28; drip(Math.cos(a) * .5, Math.sin(a) * .5); place.note(1480, { to: 1180, long: .2, gain: .012 }); }
      shimmer.power.value = still * (.16 + .03 * Math.sin(t * 1.4)) * (dark ? .5 : 1);
      wisps.forEach(o => { const k = (t * .22 + o.i / 3) % 1; o.m.position.set(cup.x + (o.i - 1) * .06 + Math.sin(t * .8 + o.i) * .015, cup.y + .2 + k * .26, cup.z); o.m.scale.set(.17 + k * .13, .34 + k * .24, 1); o.m.material.uniforms.alpha.value = Math.sin(k * Math.PI) * .34 * smooth(.05, .5, fill); });
      puffs.forEach(o => { const k = (t * .05 + o.i * .37) % 1; o.m.position.y = o.y + k * 2.6; o.m.material.uniforms.alpha.value = Math.sin(k * Math.PI) * (dark ? .1 : .24); });
      lamp.rotation.z = Math.sin(t * .9) * .03;
      shine.power.value = (dark ? .85 : .35) * (1 + .06 * Math.sin(t * 7));
      petals.uniforms.alpha.value = .9;
      // 다 따르면 찻잔 쪽으로 몸을 조금 숙인다
      const lean = still * smooth(.6, 1, fill);
      camera.position.set((narrow ? .1 : -.02) - lean * (narrow ? .3 : .12), 1.5 + lean * .05, (narrow ? .62 : .22) - lean * .34);
      place.look([-1.05, 1.05], [-.45, .4], 60, 44, lean * .06, -.17 - lean * (narrow ? .2 : .36));
      water(flow * .06, 1100 + fill * 900);
      falls(.035, 560);
    },
    task: {
      how: '다관을 왼쪽으로 기울여 차를 따르세요', verb: '차 따르기', kind: 'drag', to: [-.24, -.04],
      spot: () => held || pouring || gone > 0 || fill >= 1 ? null : belly.copy(kettle.position).setY(kettle.position.y + .12),
      act() { place.touch(); place.face(); pouring = true; },
      far: () => fill >= 1 && still > .6 ? 1 : fill * .95,
    } satisfies Task,
    dispose: place.dispose,
  };
}
