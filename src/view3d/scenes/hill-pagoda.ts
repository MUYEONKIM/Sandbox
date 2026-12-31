import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V } from 'three';
import type { Object3D } from 'three';
import { HandShow } from '../../game/landmarkEvents/coach';
import { element } from '../../ui/dom';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'bell', 'gate', 'bamboo', 'crane'].map(n => 'pagoda-' + n), 'pagoda-floor', 'wind-beam', 'cliff-rope', 'ice-lantern', 'cape-brass']);
export const load = art.load;

const beam = 3.42, back = -1.75, bellX = -.92, rest = .34, knock = -.06;

/** 첫 타종 전까지만 당목을 잡는 곳을 짚는다. 시점과 창 크기가 바뀔 때만 다시 잰다. */
function showPull(kit: Kit, grip: Object3D) {
  const how = element('act-how', kit.layer);
  how.style.top = 'calc(max(env(safe-area-inset-top), 10px) + 64px)';
  element('act-how-text', how).textContent = '통나무를 오른쪽으로 당겼다 놓으세요';
  const hand = new HandShow(kit.layer);
  const mark = new V();
  let frame = 0;
  const point = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const { x, y } = grip.getWorldPosition(mark).project(kit.camera);
      const left = (1 + x) * innerWidth / 2, top = (1 - y) * innerHeight / 2;
      if (left < 0 || left > innerWidth - 48 || top < 0 || top > innerHeight) return hand.hide();
      hand.play({ kind:'drag', at:[left,top], to:[Math.min(innerWidth - 32, left + innerHeight * .23),top] });
    });
  };
  const hide = () => { cancelAnimationFrame(frame); hand.hide(); };
  const observer = new ResizeObserver(point);
  observer.observe(kit.layer);
  kit.layer.addEventListener('pointerdown', hide);
  kit.layer.addEventListener('pointerup', point);
  kit.layer.addEventListener('pointercancel', point);
  return () => {
    observer.disconnect();
    kit.layer.removeEventListener('pointerdown', hide);
    kit.layer.removeEventListener('pointerup', point);
    kit.layer.removeEventListener('pointercancel', point);
    hide();
    how.remove();
  };
}

/** 탑 꼭대기의 종루. 당목을 끌어당겼다 놓으면 종이 울리고, 울림이 안개를 밀어 학이 날아오른다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'morning', 90), { scene, camera } = kit, { u } = place, rand = seed(83);
  const dark = place.night;
  u.sunDir.value.set(.55, .55, .5).normalize();
  if (!dark) { u.sun.value.multiplyScalar(.85); u.amb.value.multiplyScalar(1.02); }
  u.lamp.value.set(1.2, .72, .34).multiplyScalar(dark ? 1.5 : .25);
  u.lampAt.value.set(2.12, 2.6, -1.3);
  u.fall.value = .3;
  const sky = place.dome('pagoda-far', { arc: 1.75, lift: -.02 });

  // 발아래에서 올라온 대숲
  const stalks: { at: V; h: number; flip?: boolean }[] = [];
  for (let i = 0; i < 74; i++) {
    const a = (rand() - .5) * 2.9, r = 8 + rand() ** 1.4 * 46;
    stalks.push({ at: around(a, r, -9.5 - r * .09 + rand() * 1.6), h: 8 + rand() * 3.4, flip: rand() > .5 });
  }
  for (const [a, r, y] of [[.62, 6.2, -6.4], [-.7, 6, -6], [.95, 5.4, -5.4], [-1.05, 5.6, -5.2], [-.42, 9, -8]]) stalks.push({ at: around(a, r, y), h: 8.6 });
  stalks.sort((a, b) => b.at.lengthSq() - a.at.lengthSq());
  place.crowd('pagoda-bamboo', stalks, { sway: .12 });

  // 안개 겹. 울림이 지나가면 밀려난다
  const wave = { value: -1 };
  const mists = [[-9, -4.6, 30, 5], [-17, -5.4, 54, 8], [-28, -6.6, 84, 11], [-44, -8, 130, 16]].map(([z, y, w, h], i) => {
    const m = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
      uniforms: { ...u, wave, id: { value: i * 7.3 }, far: { value: -z }, span: { value: w } }, transparent: true, depthWrite: false, side: DoubleSide,
      vertexShader: 'varying vec2 v;varying vec3 w;void main(){v=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `${glsl}uniform vec3 haze;uniform float wave,id,far,span;varying vec2 v;varying vec3 w;
        void main(){float x=v.x*span*.11+id+time*.05,y=v.y*2.6;
          float n=noise(vec2(x,y-time*.03))*.55+noise(vec2(x*2.6,y*2.2+time*.05))*.3+noise(vec2(x*6.,y*5.))*.15;
          float d=length(w.xz)-wave*62.,push=wave<0.?0.:exp(-d*d*.012)*(1.-wave);
          float open=wave<0.?0.:smoothstep(6.,-8.,d)*smoothstep(1.,.55,wave)*.75;
          float a=smoothstep(.34,.74,n+push*.4)*smoothstep(0.,.32,v.y)*smoothstep(1.,.5,v.y)*smoothstep(0.,.08,v.x)*smoothstep(1.,.92,v.x);
          a=((a*(1.-open)*.8+push*.12));
          gl_FragColor=vec4(mix(haze,vec3(1.),.3+push*.3)*mix(vec3(1.),tone,.6),a*.78);}`,
    }));
    m.position.set(0, y, z);
    m.renderOrder = -i;
    scene.add(m);
    return m;
  });

  // 종루: 이끼 낀 마루, 기둥, 들보와 서까래
  const hall = new Solid();
  hall.quad('pagoda-floor', [new V(-3.3, 0, 1.9), new V(3.3, 0, 1.9), new V(3.3, 0, -3.54), new V(-3.3, 0, -3.54)], [0, 0, 6.6 / 2.4, 5.44 / 2.4], 1.12);
  hall.box('wind-beam', 0, -.07, -3.52, 6.7, .14, .1, { scale: .7, turn: true });
  for (const s of [-1, 1]) {
    for (const z of [-3, .6]) hall.box('wind-beam', s * 2.75, 1.75, z, .3, 3.9, .3, { scale: .7, tint: .92, bevel: .05 });
    hall.box('wind-beam', s * 2.75, .82, -1.2, .1, .1, 3.4, { scale: .8, turn: true, tint: 1.1 });
    hall.box('wind-beam', s * 2.75, .42, -1.2, .08, .08, 3.4, { scale: .8, turn: true });
    for (let i = 0; i < 7; i++) hall.box('wind-beam', s * 2.75, .42, -2.7 + i * .5, .06, .8, .06, { scale: 1 });
    hall.box('wind-beam', s * 2.75, 3.72, -1.1, .3, .28, 5.4, { scale: .7, turn: true, tint: .85 });
  }
  for (const z of [-3, back, .6]) hall.box('wind-beam', 0, z === back ? beam + .1 : 3.72, z, 6.4, z === back ? .3 : .26, z === back ? .34 : .26, { scale: .7, turn: true, tint: z === back ? 1.1 : .85, bevel: .05 });
  for (let i = 0; i < 9; i++) hall.beam('wind-beam', new V(-3.6 + i * .9, 3.8, -4.1), new V(-3.6 + i * .9, 4.7, 1.8), .12, .16, { tint: .8, scale: .8 });
  hall.quad('pagoda-floor', [new V(-4, 3.92, -4.1), new V(4, 3.92, -4.1), new V(4, 4.86, 1.8), new V(-4, 4.86, 1.8)], [0, 0, 3.6, 2.6], .62);
  hall.box('wind-beam', 0, 3.86, -4.16, 8, .16, .12, { scale: .7, turn: true, tint: 1.15 });
  hall.tube('cliff-rope', [new V(2.12, beam, back), new V(2.12, 2.9, back)], .018, { sides: 5, scale: 1.4 });
  hall.lathe('cape-brass', [[.02, beam - .02], [.1, beam - .05], [.13, beam - .1], [.13, beam - .14], [.09, beam - .19], [.02, beam - .21]], { seg: 24, around: .12, up: .25 });
  scene.add(hall.group(place));
  const gate = place.card('pagoda-gate', 4.5, 4.67, { sway: 0 });
  gate.position.set(0, -.18, -3.2);
  scene.add(gate);
  const lamp = place.puff('ice-lantern', .5, { depth: .9, ember: 1, glow: .1 });
  lamp.position.set(2.12, 2.42, back);
  scene.add(lamp);
  const lampGlow = place.glow(0xffb04a, 1.1, new V(2.12, 2.6, back + .16));
  lampGlow.power.value = dark ? .9 : .25;

  // 종: 그림의 옆모습대로 부풀린 모형
  const bell = new Group(), body = place.puff('pagoda-bell', 1.98, { depth: .92, rows: 44, seg: 16, glow: .05 });
  body.position.y = -1.98;
  bell.add(body);
  bell.position.set(bellX, beam - .12, back);
  scene.add(bell);

  // 당목
  const log = new Group(), l = new Solid(), low = -1.72;
  l.at.makeRotationZ(-Math.PI / 2).setPosition(0, low, 0);
  l.lathe('wind-beam', [[.001, 0], [.1, .005], [.135, .04], [.14, .3], [.135, .9], [.14, 1.5], [.13, 1.58], [.001, 1.6]], { seg: 12, around: 2, up: 1.1, tint: 1.3 });
  l.at.identity();
  const cords = [.34, 1.24].map(x => {
    const s = new Solid(), g = new Group();
    s.tube('cliff-rope', [new V(0, .1, 0), new V(0, low * .5, 0), new V(0, low + .1, 0)], .03, { sides: 6, scale: 1.4, tint: 1.1 });
    g.add(s.group(place));
    g.position.set(rest + x, beam - .05, back + .02);
    scene.add(g);
    return g;
  });
  for (const x of [.34, 1.24]) {
    for (const d of [-.045, .045]) l.tube('cliff-rope', Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return new V(x + d, low + Math.cos(a) * .155, Math.sin(a) * .155); }), .026, { sides: 5, closed: true, scale: 2, tint: 1.15 });
  }
  l.tube('cliff-rope', [new V(1.5, low - .1, .08), new V(1.53, low - .3, .1), new V(1.5, low - .55, .1)], (t: number) => .024 + .02 * smooth(.8, 1, t), { sides: 6, scale: 1.4, tint: 1.2 });
  log.add(l.group(place));
  log.position.set(rest, beam - .05, back + .02);
  scene.add(log);
  const grip = place.handle(2.3, .95, .7);
  grip.position.set(.85, low - .08, 0);
  log.add(grip);
  const wood = (log.children[0] as Group).children as Mesh<BufferGeometry, ShaderMaterial>[];

  // 울림의 고리
  const rings = [0, 1, 2].map(i => {
    const power = { value: 0 }, size = { value: 0 };
    const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: { power, size }, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
      vertexShader: 'uniform float size;varying vec2 v;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*size;gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform float power,size;varying vec2 v;void main(){float r=length(v),a=smoothstep(1.-.24/size,1.-.06/size,r)*smoothstep(1.,1.-.04/size,r);gl_FragColor=vec4(vec3(1.,.86,.52)*a*power,1.);}',
    }));
    m.position.set(bellX, beam - 1.35, back + .1);
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return { m, power, size, late: i * .32 };
  });

  // 학. 날개는 가운데를 축으로 꺾인다
  const wings: number[] = [], wuv: number[] = [];
  for (let i = 0; i < 6; i++) for (const [e, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const x = (i + e) / 6; wings.push(x * 2 - 1, y - .5, 0); wuv.push(x, y); }
  const bird = new BufferGeometry();
  bird.setAttribute('position', new Float32BufferAttribute(wings, 3));
  bird.setAttribute('uv', new Float32BufferAttribute(wuv, 2));
  const feathers = { value: u.tone.value.clone().lerp(new V(1, 1, 1), .56) };
  const cranes = Array.from({ length: 5 }, (_, i) => {
    const beat = { value: 0 }, size = { value: 1 }, bank = { value: 0 };
    const m = new Mesh(bird, new ShaderMaterial({
      uniforms: { ...u, tone: feathers, map: { value: place.texture('pagoda-crane') }, beat, size, bank }, side: DoubleSide, alphaToCoverage: true,
      vertexShader: `uniform float beat,size,bank;varying vec2 v;varying float d,up;
        void main(){v=uv;float x=position.x,a=abs(x),f=sin(beat);vec2 p=vec2(x*(1.-.12*abs(f)*a),position.y*1.15+a*a*f*.3);up=f*a;
          p=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*p*size;vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.);q.xy+=p;d=-q.z;gl_Position=projectionMatrix*q;}`,
      fragmentShader: `${glsl}uniform sampler2D map;uniform vec3 haze;uniform float reach,thick;varying vec2 v;varying float d,up;
        void main(){vec4 t=cut(map,v);t.a=edgeOf(t.a,.5);if(t.a<=0.)discard;gl_FragColor=vec4(mix(grade(t.rgb*(1.02-.16*up)),haze,thick*(1.-exp(-d/reach))),t.a);}`,
    }));
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    const side = i % 2 ? 1 : -1;
    return { m, beat, size, bank, side, wait: .1 + i * .54, from: new V(side * (.35 + rand() * .8), -2.8 - rand(), -7 - rand() * 3), go: 0, pace: .16 + rand() * .03, big: 1.65 + rand() * .4, flap: rand() * 6 };
  });
  const leaves = place.motes(70, new V(18, 12, 16), { at: new V(0, 0, -8), color: dark ? 0x7ea0a8 : 0xa9cf6a, alpha: .85, size: .09, sway: 1.1, speed: new V(.7, -.5, .1) });

  let stopGuide = kit.acted ? undefined : showPull(kit, grip);
  let off = 0, vel = 0, held = false, toll = 0, sway = 0, swayV = 0, ring = 9, flight = 0, shake = 0, asleep = 0;
  const strike = (force: number) => {
    toll = force;
    ring = 0;
    wave.value = 0;
    swayV -= force * .55;
    shake = force;
    stopGuide?.();
    stopGuide = undefined;
    kit.acted?.();
    asleep = 0;
    // 낮은 종: 어긋난 두 음이 서로 밀며 길게 운다
    for (const [k, g, long] of [[1, .2, 7], [1.012, .15, 7], [2.02, .1, 5], [2.74, .06, 3.4], [4.1, .035, 2.2], [5.6, .02, 1.2]]) place.note(98 * k, { long: long * (.5 + force * .5), gain: g * (.35 + force * .65), rise: .006 });
    place.note(190, { to: 80, long: .12, gain: .12 * force, wave: 'triangle' });
    if (flight <= 0) { flight = 16; for (const c of cranes) c.go = -c.wait; }
  };
  place.grab(grip, {
    down() { held = true; vel = 0; place.note(170, { to: 140, long: .09, gain: .04, wave: 'triangle' }); },
    move(dx) { off = clamp(off + dx * (camera.aspect < .85 ? 5.4 : 3.2), knock, 1.02); },
    up(tapped) { held = false; if (tapped && off < .2) vel = 1.5; },
  });
  place.grab(null, { move(dx, dy) { kit.yaw += dx * 1.9; kit.pitch += dy * 1.7; } });
  const wind = place.noise('bandpass', 420, .5), creak = place.noise('bandpass', 260, 7), rustle = place.noise('highpass', 3200, .6);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { strike(v = 1) { strike(v); }, pull(v: number) { off = v; held = true; }, let() { held = false; } } });
  // 스스로 당목을 끌어당겼다 놓는다
  let self = -1;
  const mark = new V();
  return {
    guide: {
      verb: '종 치기',
      spot: () => held || Math.abs(off) > .05 || Math.abs(vel) > .3 ? null : grip.getWorldPosition(mark),
      act() { place.touch(); held = true; vel = 0; self = 0; place.note(170, { to: 140, long: .09, gain: .04, wave: 'triangle' }); },
    },
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85, before = off;
      if (self >= 0) {
        self += dt;
        off = smooth(0, .9, self) * .85;
        if (self > 1.05) { self = -1; held = false; }
      }
      // 매달린 것이라 놓으면 제 무게로 돌아가 종을 친다
      if (!held) {
        for (let i = 0; i < 4; i++) {
          vel += (-off * 13 - vel * .25) * dt / 4;
          off += vel * dt / 4;
          if (off < knock) {
            off = knock;
            if (vel < -.35) strike(clamp(-vel / 3.2, .12, 1));
            vel = -vel * .32;
            if (Math.abs(vel) < .2) vel = 0;
          }
        }
        if (Math.abs(off) < .02 && Math.abs(vel) < .08) { vel *= .9; asleep += dt; }
      } else asleep = 0;
      // 두 줄이 나란히 기울어 통나무는 눕지 않고 그네처럼 움직인다
      const lean = Math.asin(clamp(off / -low, -.7, .7)) + (!held && asleep > 1.2 ? Math.sin(t * 2.2) * .012 : 0);
      for (const c of cords) c.rotation.z = lean;
      log.position.set(rest - Math.sin(lean) * low, beam - .05 - (1 - Math.cos(lean)) * low, back + .02);
      const hint = asleep > 1.2 ? .5 + .5 * Math.sin(t * 2.6) : 0;
      for (const m of wood) m.material.uniforms.lit.value = 1 + hint * .24;

      swayV += (-sway * 7 - swayV * .5) * dt;
      sway += swayV * dt;
      bell.rotation.z = sway * .16;
      toll *= Math.exp(-dt * .42);
      bell.position.x = bellX + Math.sin(t * 60) * .004 * toll * kit.motion;
      body.material.uniforms.glow.value = .05 + toll * .16;
      ring += dt;
      for (const o of rings) {
        const k = (ring - o.late) / 2.1;
        o.m.visible = k > 0 && k < 1 && toll > .02;
        o.size.value = .7 + k * 7;
        o.power.value = (1 - k) ** 1.6 * .5 * Math.min(1, toll * 1.6);
      }
      if (wave.value >= 0) { wave.value += dt / 9; if (wave.value > 1) wave.value = -1; }
      flight = Math.max(0, flight - dt);
      for (const c of cranes) {
        if (flight <= 0) { c.m.visible = false; continue; }
        c.go += dt;
        const k = c.go * c.pace;
        c.m.visible = k > 0 && k < 1.1;
        if (!c.m.visible) continue;
        const turn = k * 2.2;
        c.m.position.set(c.from.x - c.side * Math.sin(turn) * 2.8, c.from.y + 9 * smooth(0, .83, k) + k * 4, c.from.z - k * 6);
        c.size.value = c.big;
        c.flap += dt * (k < .5 ? 8.5 : 4.6 + 2 * Math.sin(k * 9));
        c.beat.value = c.flap;
        c.bank.value = -c.side * Math.cos(turn) * .32;
      }
      shake = Math.max(0, shake - dt * 1.4);
      camera.position.set(narrow ? .16 : .06, 1.62 + Math.sin(t * 70) * .003 * shake * kit.motion, narrow ? 1.72 : 1.05);
      place.look([-1, 1], [-.4, .4], 64, narrow ? 57 : 50, 0, .035);
      sky.turn.value = Math.sin(t * .03) * .01;
      mists.forEach((m, i) => { m.position.x = Math.sin(t * .05 + i) * 1.2; });
      lampGlow.power.value = (dark ? .9 : .25) * (1 + .08 * Math.sin(t * 7));
      leaves.speed.x = .7 + 5 * (wave.value >= 0 ? Math.exp(-wave.value * 9) : 0);
      wind(.03 + .012 * Math.sin(t * .37), 390 + 120 * Math.sin(t * .21));
      creak(clamp(Math.abs(off - before) / Math.max(dt, .004) * .025, 0, .05), 230 + off * 120);
      rustle(.006 + .02 * (wave.value >= 0 ? Math.exp(-wave.value * 7) : 0) + .012 * smooth(16, 12, flight) * smooth(0, 6, flight));
    },
    dispose() { stopGuide?.(); bird.dispose(); place.dispose(); },
  };
}
