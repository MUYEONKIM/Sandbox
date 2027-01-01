import { CanvasTexture, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector2, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'wall', 'crystal', 'icicle', 'lantern', 'fern', 'column'].map(n => 'ice-' + n), 'snow-ice', 'wind-flowers', 'coral-fish', 'coral-red', 'snow-bush']);
export const load = art.load;

const wall = 3, gap = .4, eye = 1.6;

/** 얼음 동굴 안. 등불이 손가락을 따라오고, 비춘 자리만 얼음 속이 들여다보인다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'evening', 60), { scene, camera } = kit, { u } = place, rand = seed(29);
  const day = place.phase === 'morning' ? 1 : place.phase === 'evening' ? 0 : .5;
  u.tone.value.set(.78 + day * .2, .82 + day * .2, .95 + day * .1);
  u.amb.value.set(.2 + day * .06, .25 + day * .08, .42 + day * .08);
  u.sun.value.set(.16, .24, .4);
  u.sunDir.value.set(0, .5, -1).normalize();
  u.lamp.value.set(2.1, 1.32, .62);
  u.fall.value = .42;
  u.haze.value.set(.12, .26, .52);
  const sky = place.dome('ice-far', { arc: 1.7 });
  sky.stars.value = 0;

  // 얼음벽: 울퉁불퉁한 면이 양옆을 두른다. 빛이 닿은 자리는 맑아져 안의 것이 비친다
  const wallU = { ...u, hasWing: { value: false }, wing: { value: null as CanvasTexture | null }, map: { value: place.texture('ice-wall') }, spot: { value: new V(0, 1.6, -3) }, size: { value: 1 }, all: { value: 0 } };
  const pos: number[] = [], uv: number[] = [];
  for (const s of [-1, 1]) {
    const cols = 26, lines = 12, lump = Array.from({ length: (cols + 1) * (lines + 1) }, () => rand());
    const p = (i: number, j: number) => {
      const a = s * (gap + i / cols * 2.1), y = -.1 + j / lines * 4.9, k = lump[j * (cols + 1) + i];
      return around(a, wall + (k - .5) * .34 - .55 * smooth(3.1, 4.8, y) - .3 * smooth(.6, -.1, y), y);
    };
    for (let j = 0; j < lines; j++) for (let i = 0; i < cols; i++)
      for (const [e, f] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const q = p(i + e, j + f); pos.push(q.x, q.y, q.z); uv.push((i + e) / cols * 3.1, (j + f) / lines * 2.4); }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const sheet = new Mesh(geo, new ShaderMaterial({
    uniforms: wallU, transparent: true, side: DoubleSide,
    vertexShader: 'varying vec2 v;varying vec3 w,n;void main(){v=uv;w=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `${glsl}uniform sampler2D map,wing;uniform bool hasWing;uniform vec3 spot;uniform float size,all;varying vec2 v;varying vec3 w,n;
      void main(){
        vec2 r=mat2(.8,.6,-.6,.8)*v*.83+.31;vec3 t=mix(texture2D(map,v).rgb,texture2D(map,r).rgb,smoothstep(.38,.62,noise(v*1.9+3.)));float g=dot(t,vec3(.2,.5,.3));
        float d=distance(w,spot)/size;d+=(noise(w.xy*5.+w.z*4.)-.5)*.22;
        float near=smoothstep(1.02,.3,d),halo=exp(-d*d*.62);
        vec3 m=normalize(n);if(dot(m,w-cameraPosition)>0.)m=-m;
        float facet=.72+.5*max(0.,dot(m,normalize(spot*.55+vec3(0.,.4,0.)-w)));
        vec3 k=t*vec3(.2,.26,.44)*(.75+.5*m.y+.35*all);
        k+=t*vec3(1.25,.86,.5)*halo*facet*.95;
        k+=vec3(1.,.84,.55)*pow(g,4.)*halo*.8;
        float ring=smoothstep(.16,.0,abs(d-.98))*.24;k+=vec3(1.,.74,.42)*ring*g;
        k+=sparkle(v*70.,.97)*1.3*vec3(1.,.92,.75)*(halo*1.4+.14+all*.4);
        float alpha=mix(.92,.03+.42*pow(g,2.),near);
        if(hasWing){
          vec2 p=vec2(.5+(1.05-atan(-w.x,-w.z))*.98,(w.y-.53)/2.36);
          p.y= .12+(p.y-.12)*(1.+.045*sin(time*1.25));
          float shade=texture2D(wing,p+m.xy*.009).a;
          k=mix(k,k*.22+vec3(.005,.012,.035),shade);
          alpha=max(alpha,shade*.84);
        }
        gl_FragColor=vec4(k,alpha);
      }`,
  }));
  sheet.frustumCulled = false;
  sheet.renderOrder = 4;
  scene.add(sheet);

  // 얼음 속에 잠든 것들
  const things = ([
    [.72, 1.55, 'ice-fern', 1.05, .2], [1.02, .95, 'wind-flowers', .95, -.1], [.98, 2.35, 'coral-fish', .5, .25], [1.38, 1.7, 'snow-bush', .85, 0], [1.72, 1.2, 'coral-red', 1, .15],
    [-.7, 1.35, 'coral-fish', .62, -.2], [-.96, 2.2, 'ice-fern', .85, -.5], [-1.18, 1.05, 'coral-red', .95, .1], [-1.5, 1.8, 'wind-flowers', .9, .3], [-.74, 2.65, 'coral-fish', .4, .5],
  ] as [number, number, string, number, number][]).map(([a, y, name, h, lean]) => {
    const card = place.stand(name, h, around(a, wall + .5, y), { middle: true, outside: false });
    card.rotation.set(0, a, lean, 'YXZ');
    card.material.uniforms.tint.value.set(.86, .96, 1.12);
    const mark = place.glow(0x9fe4ff, h * .8, around(a, wall - .35, y));
    return { card, mark, at: around(a, wall, y), a, y, lit: 0, seen: 0, found: false, lean };
  });
  // 랜드마크의 손님
  const shadow = (visible: boolean) => {
    wallU.wing.value?.dispose();
    wallU.wing.value = null;
    wallU.hasWing.value = visible;
    if (!visible) return;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const pen = canvas.getContext('2d')!;
    pen.filter = 'blur(5px)';
    pen.fillStyle = '#fff';
    pen.fill(new Path2D('M26 344 Q59 145 204 94 L219 58 L232 84 Q276 67 309 68 L346 19 L340 73 Q445 110 495 248 Q400 166 362 284 Q297 200 251 308 Q176 253 144 341 Q96 310 26 344Z'));
    pen.globalCompositeOperation = 'destination-out';
    pen.lineWidth = 8;
    pen.globalAlpha = .35;
    pen.stroke(new Path2D('M144 335 Q179 178 335 79 Q262 166 251 305 M337 79 Q373 193 363 279'));
    wallU.wing.value = new CanvasTexture(canvas);
    kit.yaw = 1.05;
  };
  // 얼음 뒤의 어둠
  const back = new Solid();
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) {
    const a = s * (gap - .06 + i * .22), b = s * (gap - .06 + (i + 1) * .22);
    back.quad('ice-wall', [around(a, wall + 1.3, -.2), around(b, wall + 1.3, -.2), around(b, wall + 1.3, 5), around(a, wall + 1.3, 5)], [i * .3, 0, i * .3 + .3, 1.5], .5);
  }
  // 바닥과 천장
  for (let k = 0; k < 2; k++) for (let i = 0; i < 18; i++) {
    const a = (i / 9 - 1) * 2.4, b = ((i + 1) / 9 - 1) * 2.4, r0 = [.2, 2.4][k], r1 = [2.4, 4.6][k], y1 = [0, -.12][k];
    const c = [around(a, r1, y1), around(b, r1, y1), around(b, r0, 0), around(a, r0, 0)];
    back.quad('snow-ice', c, [i * .35, r1 * .5, i * .35 + .35, r0 * .5], .95);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 7 - 1) * 2.3, b = ((i + 1) / 7 - 1) * 2.3;
    back.quad('ice-wall', [around(a, 3.2, 4.25), around(b, 3.2, 4.25), around(b, .1, 4.7), around(a, .1, 4.7)], [i * .5, 0, i * .5 + .5, 1.2], .55);
  }
  scene.add(back.group(place));

  // 창처럼 열린 곳의 기둥, 고드름, 수정
  const solid: { mesh: Mesh<BufferGeometry, ShaderMaterial>; base: number }[] = [];
  const set = (name: string, h: number, a: number, r: number, y: number, wide = 1, deep = .8) => {
    const mesh = place.puff(name, h, { depth: deep, glow: .1 });
    mesh.position.copy(around(a, r, y));
    mesh.rotation.y = a;
    mesh.scale.x = wide;
    scene.add(mesh);
    solid.push({ mesh, base: .1 });
    return mesh;
  };
  set('ice-column', 4.5, gap + .02, 3.05, -.1, .42); set('ice-column', 4.5, -gap - .02, 3.05, -.1, -.42);
  for (const [a, r, h] of [[.62, 2.5, .8], [.36, 2.75, .55], [-.5, 2.6, .7], [-.95, 2.45, .95], [1.25, 2.4, .85], [-1.6, 2.3, .8], [1.9, 2.3, 1]]) set('ice-crystal', h, a, r, -.06, 1, .7);
  for (const [a, r, h, y] of [[0, 3.3, 1.5, 3.15], [.55, 2.7, 1.2, 3.2], [-.6, 2.7, 1.3, 3.1], [1.2, 2.6, 1.3, 3.1], [-1.25, 2.6, 1.2, 3.2]]) {
    const c = place.card('ice-icicle', h * 1.44, h, { glow: .06 });
    c.position.copy(around(a, r, y));
    c.rotation.y = a;
    scene.add(c);
  }
  for (const [x, z, h] of [[-3.4, -9, 1.5], [2.2, -8, 1.1], [4.2, -12, 2.2], [-1.2, -13, 1.6]]) place.stand('ice-crystal', h, new V(x, -.35, z), { glow: .06 });

  // 하나를 비추고 나면 얼음 너머에서 커다란 날개의 그림자가 펴진다
  const wingAt = 1, wingWide = .62, folds = 24, wingU = { time: u.time, open: { value: 0 }, map: { value: null as CanvasTexture | null } };
  const fan = new BufferGeometry(), fanAt: number[] = [], fanUv: number[] = [];
  for (let i = 0; i < folds; i++) for (const [e, f] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    const k = (i + e) / folds, q = around(wingAt + wingWide * (1 - 2 * k), wall - .42, .55 + f * 2.35);
    fanAt.push(q.x, q.y, q.z); fanUv.push(k, f);
  }
  fan.setAttribute('position', new Float32BufferAttribute(fanAt, 3));
  fan.setAttribute('uv', new Float32BufferAttribute(fanUv, 2));
  const wing = new Mesh(fan, new ShaderMaterial({
    uniforms: wingU, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float time,open;uniform sampler2D map;varying vec2 v;
      void main(){float k=.3+.7*open;vec2 p=vec2(.06+(v.x-.06)/k,.1+(v.y-.1)/(.55+.45*open)*(1.+.03*sin(time*1.2)));
        if(p.x>1.||p.x<0.||p.y>1.)discard;gl_FragColor=vec4(.01,.035,.12,texture2D(map,p).a*.66*smoothstep(0.,.25,open));}`,
  }));
  wing.renderOrder = 5;
  wing.visible = false;
  scene.add(wing);
  if (!kit.acted) {
    const draw = document.createElement('canvas');
    draw.width = 512; draw.height = 384;
    const pen = draw.getContext('2d')!;
    pen.filter = 'blur(4px)';
    pen.fillStyle = '#fff';
    pen.fill(new Path2D('M26 344 Q59 145 204 94 L219 58 L232 84 Q276 67 309 68 L346 19 L340 73 Q445 110 495 248 Q400 166 362 284 Q297 200 251 308 Q176 253 144 341 Q96 310 26 344Z'));
    pen.globalCompositeOperation = 'destination-out';
    pen.lineWidth = 8;
    pen.globalAlpha = .4;
    pen.stroke(new Path2D('M144 335 Q179 178 335 79 Q262 166 251 305 M337 79 Q373 193 363 279'));
    wingU.map.value = new CanvasTexture(draw);
  }

  // 손에 든 등불
  const lantern = place.puff('ice-lantern', .34, { depth: .9, ember: 1, glow: .16 });
  scene.add(lantern);
  const flame = place.glow(0xffa53e, .3), aura = place.glow(0xff9238, .8);
  lantern.renderOrder = 7;
  const dust = place.motes(120, new V(7, 4, 7), { at: new V(0, 2, -1), color: 0xd8f0ff, alpha: .5, size: .018, sway: .5, speed: new V(0, -.08, 0) });
  const drip = place.motes(16, new V(5, 5, 5), { at: new V(0, 2, -3), color: 0xbfe6ff, alpha: .7, size: .03, sway: 0, speed: new V(0, -3.4, 0) });

  const finger = new Vector2(-.42, .02), to = new V(), spot = around(.7, wall - .25, 1.5), hold = new V(), was = new V(), side = new V();
  let done = 0, swing = 0, swingV = 0, plink = 2;
  kit.yaw = innerWidth < innerHeight * .85 ? .66 : .34;
  const lift = (p: Vector2) => { finger.copy(p); };
  place.grab(null, {
    down(_at, p) { lift(p); place.note(620, { to: 540, long: .12, gain: .03, wave: 'triangle' }); },
    move(_x, _y, p) { lift(p); },
  });
  const air = place.noise('lowpass', 240, .5), flameSound = place.noise('bandpass', 800, 2);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { set(x: number, y: number, yaw = kit.yaw) { finger.set(x, y); kit.yaw = yaw; }, get found() { return things.filter(o => o.found).length; } } });
  // 지금 보는 쪽에서 가장 가까운 것. 스스로 비출 때는 그리로 등불과 고개를 옮긴다
  const nearest = () => things.reduce((best, o) => Math.abs(o.a - kit.yaw) + Math.abs(o.y - eye) * .3 < Math.abs(best.a - kit.yaw) + Math.abs(best.y - eye) * .3 ? o : best);
  let self = -1, aim = things[0], yawFrom = 0;
  const from = new Vector2(), ahead = new V();
  return {
    shadow,
    guide: {
      how: '얼음벽을 눌러 등불을 비추세요',
      verb: '등불 비추기',
      spot: () => place.holding ? null : nearest().at,
      act() { place.touch(); aim = nearest(); from.copy(finger); yawFrom = kit.yaw; self = 0; },
    },
    task: {
      how: '얼음벽을 눌러 등불을 비추세요', verb: '등불 비추기', kind: 'tap',
      spot: () => done || self >= 0 ? null : nearest().at,
      act() { place.touch(); aim = nearest(); from.copy(finger); yawFrom = kit.yaw; self = 0; },
      far: () => done > .8 ? 1 : done * .9,
    } satisfies Task,
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value;
      camera.position.set(0, eye, 0);
      // 화면 가장자리로 가져가면 그쪽으로 돌아본다
      if (place.holding) {
        const edge = Math.max(0, Math.abs(finger.x) - .5) * 2;
        kit.yaw -= Math.sign(finger.x) * edge * 1.15 * dt;
      } else if (self >= 0) {
        self += dt;
        kit.yaw = yawFrom + (aim.a - yawFrom) * smooth(0, 1.2, self);
      } else if (!place.touched) { finger.set((camera.aspect < .85 ? -.1 : -.42) + Math.sin(t * .5) * .16, .02 + Math.sin(t * .37) * .14); }
      place.look([-1.5, 1.5], [-.3, .3], 66, 50);
      camera.updateMatrixWorld();
      if (self >= 0) {
        ahead.copy(aim.at).project(camera);
        const k = smooth(0, 1.2, self);
        finger.set(from.x + (ahead.x - from.x) * k, from.y + (ahead.y - from.y) * k);
        if (self > 3 || place.holding) self = -1;
      }
      to.set(finger.x, finger.y, .5).unproject(camera).sub(camera.position).normalize();
      const flat = Math.max(.35, Math.hypot(to.x, to.z));
      hold.copy(to).multiplyScalar(1.3).add(camera.position);
      hold.addScaledVector(side.set(Math.cos(kit.yaw), 0, -Math.sin(kit.yaw)), .2);
      hold.y = Math.max(.35, hold.y - .43);
      was.copy(lantern.position);
      const k = 1 - Math.exp(-9 * dt);
      lantern.position.lerp(hold, was.lengthSq() ? k : 1);
      swingV += (-swing * 46 - swingV * 3.2 + clamp((lantern.position.x - was.x) / Math.max(dt, .008), -4, 4) * 3.4) * dt;
      swing = clamp(swing + swingV * dt, -.6, .6);
      lantern.rotation.set(0, kit.yaw, swing);
      flame.position.copy(lantern.position).add(to.multiplyScalar(1)).sub(to).add(hold.set(0, .115, 0));
      aura.position.copy(flame.position);
      to.multiplyScalar((wall - .1) / flat);
      to.add(camera.position);
      to.y = clamp(to.y, .3, 4);
      spot.lerp(to, k);
      const flick = 1 + .07 * Math.sin(t * 11) * Math.sin(t * 4.3);
      wallU.spot.value.copy(spot);
      wallU.size.value = 1.12 * flick;
      flame.power.value = 1.05 * flick;
      aura.power.value = .34 * flick;
      u.lampAt.value.copy(flame.position);
      u.lamp.value.set(1.45, .92, .45).multiplyScalar(flick);

      let found = 0;
      for (const o of things) {
        const d = o.at.distanceTo(spot);
        o.lit = ease(o.lit, smooth(1.15, .4, d), 7, dt);
        o.seen = o.lit > .7 && place.touched ? o.seen + dt : 0;
        if (!o.found && o.seen > .3) { o.found = true; kit.acted?.(); const n = things.filter(q => q.found).length; place.bell([523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760][n - 1], .045); }
        if (o.found) found++;
        o.card.material.uniforms.lit.value = .1 + o.lit * 1.25 + (o.found ? .16 + .05 * Math.sin(t * 1.6 + o.at.x) : 0) + done * .25;
        o.mark.power.value = ease(o.mark.power.value === 1 ? 0 : o.mark.power.value, o.found ? .3 + .08 * Math.sin(t * 1.6 + o.at.x) + done * .2 : 0, 2, dt);
        o.card.position.y = o.y + Math.sin(t * .5 + o.at.x * 3) * .02;
      }
      // 뒷산에서는 하나만 비춰도 빙벽이 함께 밝아진다
      if (found >= (kit.acted ? things.length : 1) && !done) { done = .001; [523, 659, 784, 988, 1175].forEach((f, i) => place.bell(f, .04, .4 + i * .24)); }
      if (done) done = Math.min(1, done + dt / 3);
      if (done && !kit.acted) {
        if (!wing.visible) { wing.visible = true; if (kit.yaw > 0) place.face(.78); }
        wingU.open.value = smooth(.1, 1, done);
      }
      wallU.all.value = done;
      sky.lift.value = 0;
      solid.forEach((o, i) => { o.mesh.material.uniforms.glow.value = o.base + done * (.34 + .12 * Math.sin(t * 1.4 + i)); });
      plink -= dt;
      if (plink < 0) { plink = 1.6 + rand() * 4; place.note(1500 + rand() * 900, { to: 900, long: .16, gain: .018 }); }
      dust.uniforms.alpha.value = .5;
      drip.uniforms.alpha.value = .6;
      air(.05, 210 + 50 * Math.sin(t * .3));
      flameSound(.006 + .006 * Math.abs(swing));
    },
    dispose() { wallU.wing.value?.dispose(); place.dispose(); },
  };
}
