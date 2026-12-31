import { AdditiveBlending, CanvasTexture, LinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V, type Vector2 } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'window', 'frost', 'candles', 'lantern', 'pine', 'house', 'stone'].map(n => 'castle-' + n), 'train-velvet', 'train-damask', 'snow-clean', 'wind-beam']);
export const load = art.load;

const sill = .62, pane = -1.68, wide = 2.86, tall = 3.05;

/** 성채의 창턱. 서리를 문지르면 그 자리로 눈 덮인 마을이 보이고 집마다 불이 켜진다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'evening', 120), { scene, camera } = kit, { u } = place, rand = seed(17);
  const day = place.phase === 'morning' ? 1 : place.phase === 'evening' ? 0 : .5;
  u.amb.value.set(.4 + day * .12, .36 + day * .13, .56 + day * .1);
  u.sun.value.set(.2, .24, .4);
  u.sunDir.value.set(.1, .35, -.9).normalize();
  u.tone.value.multiplyScalar(1 + day * .32);
  u.lamp.value.set(1.7, 1.02, .46);
  u.lampAt.value.set(1.25, 1.75, -1.1);
  u.fall.value = .34;
  u.haze.value.set(.33 + day * .2, .36 + day * .2, .62 + day * .14);
  const sky = place.dome('castle-far', { arc: 1.75, lift: .03 });
  sky.stars.value = 1 - day;

  // 바깥: 눈벌판과 집, 소나무
  const field = place.ground('snow-clean', 9, 45, 88);
  field.mesh.position.y = -6;
  const spots = [[-15, -30, 6.4], [-7.6, -21, 5.2], [.8, -27, 5.6], [8.4, -20, 5], [16, -31, 6.6], [-1.8, -44, 7], [-24, -46, 7.4], [11, -47, 7.4], [25, -44, 7]];
  const homes = spots.map(([x, z, h]) => {
    const card = place.stand('castle-house', h, new V(x, -6.1, z)), warm = [-.27, .27].map(k => place.glow(0xffa94a, h * .42, new V(x + k * h, -6 + h * .28, z + .5)));
    const top = place.glow(0xffb45c, h * .3, new V(x, -6 + h * .62, z + .5));
    card.rotation.y = Math.atan2(-x, -z);
    return { card, lights: [...warm, top], x, z, h, on: false, lit: 0 };
  });
  const pines: { at: V; h: number; flip?: boolean }[] = [];
  for (let i = 0; i < 46; i++) {
    const z = -17 - rand() * 42, x = (rand() - .5) * (30 - z * .9);
    if (spots.some(([a, b]) => Math.abs(a - x) < 4.2 && z > b - 2 && z < b + 9)) continue;
    pines.push({ at: new V(x, -6.2, z), h: 4 + rand() * 4.5, flip: rand() > .5 });
  }
  pines.push({ at: new V(-7.5, -6.4, -10), h: 7.6 }, { at: new V(8.2, -6.4, -11), h: 7, flip: true });
  place.crowd('castle-pine', pines, { sway: .03 });
  const smoke = homes.slice(0, 5).map(o => place.motes(12, new V(1.1, 5, 1.1), { at: new V(o.x + o.h * .3, -6 + o.h + 2.4, o.z), color: 0xc9c6e6, alpha: 0, size: .75, sway: .5, speed: new V(.12, .5, 0) }));
  place.motes(210, new V(26, 14, 20), { at: new V(0, 0, -13), color: 0xf4f3ff, alpha: .85, size: .1, sway: .7, speed: new V(.35, -.8, 0) });

  // 모든 집에 불이 켜지면 하늘에 엷은 빛의 장막이 드리운다
  const veil = { power: { value: 0 }, time: u.time };
  const curtain = new Mesh(new PlaneGeometry(190, 52), new ShaderMaterial({
    uniforms: veil, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float power,time;varying vec2 v;
      float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
      void main(){float k=0.;vec3 c=vec3(0.);for(int i=0;i<2;i++){float o=float(i);
        float y=.2+o*.2+.12*sin(v.x*7.+time*.11+o*2.)+.09*noise(vec2(v.x*9.+time*.07,o)),d=v.y-y;
        float a=smoothstep(0.,.03,d)*exp(-d*5.5)*(.45+.55*noise(vec2(v.x*70.+time*.5,o*9.)))*smoothstep(0.,.2,v.x)*smoothstep(1.,.8,v.x);
        c+=mix(vec3(.25,1.,.72),vec3(.62,.42,1.),clamp(d*2.6+o*.2,0.,1.))*a;}
        gl_FragColor=vec4((c)*power*.8,1.);}`,
  }));
  curtain.position.set(0, 47, -140);
  curtain.renderOrder = -8;
  curtain.frustumCulled = false;
  scene.add(curtain);

  // 방: 돌벽, 벨벳을 깐 창턱, 붉은 벽걸이
  const room = new Solid(), hw = wide / 2 - .02, top = sill + tall;
  const wall = (x0: number, y0: number, x1: number, y1: number, tint = 1) => room.quad('castle-stone', [new V(x0, y0, pane + .04), new V(x1, y0, pane + .04), new V(x1, y1, pane + .04), new V(x0, y1, pane + .04)], [x0 * .5, y0 * .5, x1 * .5, y1 * .5], tint);
  wall(-3.4, -.4, -hw, 5); wall(hw, -.4, 3.4, 5); wall(-hw, -.4, hw, sill + .1); wall(-hw, top - .25, hw, 5);
  for (const s of [-1, 1]) {
    room.quad('castle-stone', [new V(s * 3.4, -.4, pane), new V(s * 3.4, -.4, 3.4), new V(s * 3.4, 5, 3.4), new V(s * 3.4, 5, pane)], [0, -.2, 2.5, 2.5], .85);
    // 창 옆의 기둥 묶음
    for (const [dx, r] of [[.2, .16], [.46, .1]]) { room.at.makeTranslation(s * (hw + dx), 0, pane + .2); room.lathe('castle-stone', [[r + .07, -.1], [r + .07, .62], [r, .7], [r, 3.3], [r + .06, 3.36], [r + .1, 3.52], [r + .03, 3.6], [r + .03, 5]], { seg: 10, around: 1, up: .5, tint: 1.12 }); }
    room.at.identity();
    room.quad('train-damask', [new V(s * 2.36 - .36, 1, pane + .1), new V(s * 2.36 + .36, 1, pane + .1), new V(s * 2.36 + .36, 3.7, pane + .1), new V(s * 2.36 - .36, 3.7, pane + .1)], [0, 0, .9, 3.3], 1.25);
    room.box('wind-beam', s * 2.36, 3.74, pane + .12, .9, .08, .08, { turn: true });
  }
  room.box('castle-stone', 0, sill - .1, pane + .42, 3.1, .2, .84, { scale: .6, tint: 1.25, bevel: .03 });
  room.box('castle-stone', 0, sill - .5, pane + .34, 2.9, .62, .62, { scale: .55, tint: .95 });
  for (const x of [-.62, .3]) room.box('train-velvet', x, sill + .065, pane + .44, .88, .15, .56, { scale: 1.5, tint: 1.1, bevel: .05 });
  room.quad('castle-stone', [new V(-3.4, -.4, 3.4), new V(3.4, -.4, 3.4), new V(3.4, -.4, pane), new V(-3.4, -.4, pane)], [0, 0, 3, 2.2], .7);
  for (let i = 0; i < 4; i++) room.box('wind-beam', 0, 4.72, pane + .5 + i * 1.2, 7, .3, .26, { turn: true, tint: .8 });
  room.quad('castle-stone', [new V(-3.4, 4.9, pane), new V(3.4, 4.9, pane), new V(3.4, 4.9, 3.4), new V(-3.4, 4.9, 3.4)], [0, 0, 3, 2.2], .5);
  scene.add(room.group(place));
  const frame = place.card('castle-window', 3.3, 3.58, { flat: false, outside: false });
  frame.geometry = frame.geometry.clone();
  frame.geometry.setAttribute('paint', frame.geometry.getAttribute('normal').clone());
  const paint = frame.geometry.getAttribute('paint');
  for (let i = 0; i < paint.count; i++) paint.setXYZ(i, 1.12, 1.12, 1.12);
  frame.position.set(0, sill - .18, pane + .06);
  scene.add(frame);
  const candles = place.puff('castle-candles', 1.02, { depth: .5, ember: 1, glow: .12 });
  candles.position.set(1.12, sill, pane + .42);
  const lantern = place.puff('castle-lantern', .56, { depth: .5, ember: 1, glow: .1 });
  lantern.position.set(-1.2, sill, pane + .5);
  scene.add(candles, lantern);
  const flames = [[-.31, .73], [-.17, .86], [0, 1.0], [.17, .86], [.31, .73]].map(([x, y]) => place.glow(0xffb552, .22, new V(1.12 + x, sill + y - .04, pane + .56)));
  const warmth = place.glow(0xff9a3e, .9, new V(-1.36, sill + .22, pane + .7));

  // 서리. 손이 닿은 자리를 지우고, 놓아두면 가장자리부터 천천히 다시 언다
  const N = 160, sheet = document.createElement('canvas');
  sheet.width = N; sheet.height = N;
  const pen = sheet.getContext('2d', { willReadFrequently: true })!, mask = new CanvasTexture(sheet);
  mask.minFilter = LinearFilter;
  mask.generateMipmaps = false;
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, N, N);
  const wipe = (x: number, y: number, r: number, hard = 1) => {
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${hard})`); g.addColorStop(.62, `rgba(255,255,255,${hard * .9})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
    mask.needsUpdate = true;
  };
  // 촛불의 온기에 녹은 자리
  wipe(N * .86, N * .78, N * .13);
  wipe(N * .5, N * .6, N * .1);
  const iceU = { ...u, mask: { value: mask }, fern: { value: place.texture('castle-frost') }, breath: { value: 0 } };
  const ice = new Mesh(new PlaneGeometry(wide, tall), new ShaderMaterial({
    uniforms: iceU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 v;varying vec3 w;void main(){v=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `${glsl}uniform sampler2D mask,fern;uniform vec3 lamp,lampAt;varying vec2 v;varying vec3 w;
      void main(){
        float gone=texture2D(mask,v).r;
        // 세 폭의 창마다 서리꽃이 네 귀에서 핀다
        vec2 q=vec2(fract(v.x*3.),v.y);vec2 e=min(q,1.-q);
        vec4 f=cut(fern,vec2(q.x,fract(v.y*1.7)));
        float grain=noise(v*vec2(34.,40.))*.5+noise(v*vec2(90.,96.))*.3+noise(v*vec2(170.,180.))*.2;
        float vein=smoothstep(.46,.5,noise(v*17.+grain))*smoothstep(.56,.5,noise(v*17.+grain));
        float keep=1.-gone+(grain-.5)*.42*smoothstep(0.,.3,gone)*smoothstep(1.,.6,gone);
        float a=smoothstep(.3,.62,keep);
        vec3 k=mix(vec3(.38,.46,.74),vec3(.66,.76,.98),grain*.75+.18*smoothstep(.3,0.,min(e.x,e.y)));
        k=mix(k,vec3(.95,.98,1.),mix(vein*.35,.72,edgeOf(f.a,.5)));
        float rim=smoothstep(.3,.42,keep)*smoothstep(.62,.45,keep);k=mix(k,vec3(.93,.97,1.),rim*.8);
        k*=mix(vec3(.62,.66,.84),vec3(1.),dot(tone,vec3(.33))*.5);
        float d=distance(w,lampAt);k+=lamp*.24*exp(-d*d*.9)*(.6+.6*grain);
        k+=sparkle(v*vec2(110.,100.),.965)*.75;
        a*=.9+.08*grain;
        if(a<.02)discard;gl_FragColor=vec4(k,a);
      }`,
  }));
  ice.position.set(0, sill + tall / 2, pane);
  ice.renderOrder = 8;
  scene.add(ice);
  const dust = place.motes(46, new V(3.4, 2.6, 1.6), { at: new V(0, 2, -.6), color: 0xffd9a0, alpha: .5, size: .014, sway: .3, speed: new V(0, .04, 0), add: true });

  const hit = new V();
  let last: { x: number; y: number } | undefined, rub = 0, chill = 0, done = 0, still = 0, rubbed = 0;
  const toMask = (p: Vector2) => {
    place.reachTo(p, pane, hit);
    return { x: (hit.x / wide + .5) * N, y: (1 - (hit.y - sill) / tall) * N };
  };
  const stroke = (p: Vector2) => {
    const now = toMask(p), from = last ?? now, far = Math.hypot(now.x - from.x, now.y - from.y), n = Math.max(1, Math.ceil(far / 4));
    for (let i = 1; i <= n; i++) wipe(from.x + (now.x - from.x) * i / n, from.y + (now.y - from.y) * i / n, N * .085);
    rub = Math.min(1, rub + far * .02);
    rubbed += far / N;
    last = now;
    still = 0;
  };
  place.grab(null, {
    down(_at, p) { if (kit.acted) return act(); last = undefined; stroke(p); place.note(1900, { to: 1300, long: .09, gain: .02, wave: 'triangle' }); },
    move(_x, _y, p) { if (!kit.acted) stroke(p); },
    up() { last = undefined; },
  });
  // 집이 비치는 창의 자리에서 서리가 얼마나 걷혔는지 본다
  const clear = (o: typeof homes[number]) => {
    const f = (pane - camera.position.z) / (o.z - camera.position.z), x = camera.position.x + (o.x - camera.position.x) * f, y = camera.position.y + (-6 + o.h * .4 - camera.position.y) * f;
    const px = (x / wide + .5) * N, py = (1 - (y - sill) / tall) * N;
    if (px < 2 || py < 2 || px > N - 3 || py > N - 3) return done ? 1 : 0;
    return pen.getImageData(Math.round(px), Math.round(py), 1, 1).data[0] / 255;
  };
  let look = 0;
  const light = () => {
    if (done) return;
    done = 1;
    for (const q of homes) q.on = true;
    [523, 659, 784, 1047].forEach((f, i) => place.note(f, { long: 3.4, gain: .035, wave: 'triangle', delay: .6 + i * .3, rise: .4 }));
  };
  // 뒷산에서는 창 너비의 두 번쯤만 문지르면 남은 서리도 마저 걷힌다
  const enough = 2.2, mid = new V(0, sill + tall * .42, pane);
  let thaw = 0, self = -1;
  const wind = place.noise('bandpass', 380, .6), squeak = place.noise('highpass', 2600, 1.2), fire = place.noise('bandpass', 900, 3);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { wipe(x: number, y: number, r = .1) { wipe(x * N, y * N, r * N); } } });
  const seat = new V(.28, 1.37, pane + .44);
  let placing = -1;
  const cup = new Solid();
  if (kit.acted) {
    cup.lathe('castle-stone', [[.001, 0], [.13, 0], [.13, .03], [.045, .05], [.04,.15], [.135,.21], [.17,.36], [.15,.36], [.13,.29], [.001,.28]], { tint: 2 });
    cup.lathe('train-damask', [[.001,.31], [.15,.31], [.15,.326], [.001,.326]], { tint: 1.6 });
    cup.lathe('wind-beam', [[.17,.34], [.175,.36], [.15,.365]], { tint: 2 });
  }
  const vessel = cup.group(place);
  vessel.visible = false;
  if (kit.acted) scene.add(vessel);
  function act() {
    if (placing >= 0) return;
    place.touch();
    placing = 0;
    vessel.visible = true;
    place.bell(1047, .055, .65);
  }
  return {
    guide: { how: '단추를 눌러 잔을 놓으세요', verb: '잔 놓기', press: true, spot: () => placing < 0 ? seat : null, act },
    update(_: number, dt: number) {
      place.update(dt);
      if (placing >= 0) {
        if (placing < 1.6 && placing + dt >= 1.6) kit.acted?.();
        placing += dt;
        const lift = 1 - smooth(0, .65, placing);
        vessel.position.set(seat.x + lift * .22, sill + .14 + lift * .68, seat.z);
        vessel.rotation.z = -.21 * lift;
        if (placing < 2.5) wipe(N * (.5 + .34 * Math.sin(placing * 5)), N * (.61 + .09 * Math.cos(placing * 8)), N * .19);
      }
      const t = u.time.value, narrow = camera.aspect < .85;
      camera.position.set(narrow ? -.1 : -.05, 1.92, narrow ? 1.5 : .92);
      place.look([-.5, .5], [-.3, .3], 62, 46, 0, -.03);
      const flick = 1 + .1 * Math.sin(t * 9) * Math.sin(t * 3.7);
      u.lamp.value.set(1.7, 1.02, .46).multiplyScalar(flick);
      flames.forEach((f, i) => { f.power.value = .8 + .25 * Math.sin(t * 8 + i * 2.1); });
      warmth.power.value = .5 * flick;

      if (self >= 0) {
        self += dt;
        const k = clamp(self / 2.6);
        wipe(N * (.5 + .4 * Math.sin(k * 17)), N * (.3 + .62 * k), N * .13);
        rub = .7; still = 0;
        if (k === 1) { self = -1; rubbed = enough; }
      }
      if (!kit.acted && rubbed >= enough) light();
      if (done && !kit.acted && thaw < 1) {
        thaw = Math.min(1, thaw + dt / 1.8);
        if (thaw < 1) wipe(N / 2, N / 2, N * (.3 + .8 * thaw), .12);
        else { pen.fillStyle = '#fff'; pen.fillRect(0, 0, N, N); mask.needsUpdate = true; }
      }
      still += dt;
      chill += dt;
      if (chill > .5) {
        chill = 0;
        if (still > 5 && !done) { pen.fillStyle = 'rgba(0,0,0,.012)'; pen.fillRect(0, 0, N, N); mask.needsUpdate = true; }
      }
      look -= dt;
      if (look < 0) {
        look = .15;
        for (const o of homes) if (!o.on && place.touched && clear(o) > .5) {
          o.on = true;
          const n = homes.filter(q => q.on).length;
          place.note([392, 440, 523, 587, 659, 784, 880, 1047, 1175][n - 1], { long: 1.5, gain: .045, wave: 'triangle', rise: .03 });
          if (n >= homes.length - 2) light();
        }
      }
      homes.forEach((o, i) => {
        o.lit = ease(o.lit, o.on ? 1 : 0, 1.6, dt);
        const m = o.card.material.uniforms;
        m.lit.value = .4 + day * .25 + o.lit * .3;
        m.ember.value = o.lit;
        o.lights.forEach((l, k) => { l.power.value = o.lit * (.55 + .07 * Math.sin(t * 3 + i * 2 + k)); });
        if (smoke[i]) smoke[i].uniforms.alpha.value = o.lit * .22;
      });
      veil.power.value = ease(veil.power.value, done * (1 - day * .45), .5, dt);
      dust.uniforms.alpha.value = .5;
      rub = Math.max(0, rub - dt * 3);
      wind(.03 + .015 * Math.sin(t * .4), 340 + 120 * Math.sin(t * .23));
      squeak(clamp(rub * .05, 0, .045), 2300 + rub * 1500);
      fire(.012 + .01 * smooth(.6, 1, Math.sin(t * 13) * Math.sin(t * 5.3)), 1100);
    },
    task: {
      how: '창의 서리를 문질러 닦으세요', verb: '서리 닦기', kind: 'rub', r: .13,
      spot: () => done || self >= 0 ? null : mid,
      act() { place.touch(); place.face(); self = 0; },
      far: () => done ? 1 : Math.min(.95, rubbed / enough),
    } satisfies Task,
    dispose() { mask.dispose(); place.dispose(); },
  };
}

