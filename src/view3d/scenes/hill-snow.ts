import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { cutout } from '../kit/clear';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'sled', 'pine', 'bent', 'rock', 'lamp', 'ridge', 'trunk', 'bush', 'planks', 'ice', 'track', 'carved', 'rope', 'clean'].map(n => 'snow-' + n), 'cape-brass']);
export const load = art.load;

const finish = 486, lip = 499, lakeFrom = 292, lakeTo = 392;

/** 나무 썰매. 기울이면 비탈을 비껴 내려가고, 소나무는 저절로 비켜 간다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'sunset', 165), { scene, camera } = kit, { u } = place, rand = seed(61);
  u.sunDir.value.set(-.62, .5, .35).normalize();
  u.amb.value.set(.5, .53, .74);
  u.sun.value.set(.62, .47, .44);
  if (place.phase === 'morning') { u.amb.value.set(.62, .67, .8); u.sun.value.set(.5, .45, .38); }
  if (place.night) { u.amb.value.set(.86, .84, .86); u.sun.value.set(.4, .42, .55); u.tone.value.set(.36, .41, .6); }
  if (place.phase === 'sunset') u.haze.value.set(.60, .52, .72);
  u.thick.value = .8;
  const sky = place.dome('snow-far', { arc: 1.9 });
  sky.stars.value = place.phase === 'evening' ? 1 : place.phase === 'sunset' ? .5 : place.phase === 'dawn' ? .5 : 0;

  // 길: 1칸마다 가운데 점과 나아가는 방향을 재 둔다
  const line: V[] = [], turn: number[] = [];
  const at = new V(0, 0, 0);
  for (let s = 0; s <= lip + 40; s++) {
    const bend = (.34 * Math.sin(s * .021) + .16 * Math.sin(s * .053 + 1)) * smooth(0, 40, s) * (1 - smooth(410, 470, s));
    turn.push(bend);
    line.push(at.clone());
    const drop = s < lakeFrom - 12 ? .1 + .2 * smooth(6, 60, s) + .06 * Math.sin(s * .09) : s < lakeTo ? .3 * (1 - smooth(lakeFrom - 12, lakeFrom + 4, s)) : .13 * smooth(lakeTo, lakeTo + 20, s) * (1 - smooth(450, 480, s));
    at.add(new V(-Math.sin(bend), -drop, -Math.cos(bend)));
  }
  const lakeY = line[lakeFrom + 30].y;
  const spot = (s: number, x: number, out = new V()) => {
    const i = clamp(Math.floor(s), 0, line.length - 2), f = s - i, a = turn[i] + (turn[i + 1] - turn[i]) * f;
    out.lerpVectors(line[i], line[i + 1], clamp(f));
    return out.add(new V(Math.cos(a) * x, 0, -Math.sin(a) * x));
  };
  const rise = (s: number, x: number) => {
    const k = Math.max(0, Math.abs(x) - 7), flat = smooth(lakeFrom - 6, lakeFrom + 14, s) * (1 - smooth(lakeTo - 14, lakeTo + 4, s));
    const land = k * .16 + k * k * .006 + Math.sin(s * .13 + x * .4) * .35 * smooth(0, 8, k) + Math.sin(s * .05 + x) * .7 * smooth(4, 20, k);
    return land * (1 - flat) + flat * (Math.max(0, Math.abs(x) - 24) * .28 - .12);
  };
  const point = (s: number, x: number) => { const p = spot(s, x); p.y += rise(s, x); return p; };

  const snow = new Solid(), rows = [-52, -36, -25, -17, -11, -7, -4, -1.7, 1.7, 4, 7, 11, 17, 25, 36, 52], step = 5;
  for (let s = -10; s < lip; s += step) for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1], e = Math.min(lip, s + step), mid = i === 7;
    const p = [point(s, a), point(s, b), point(e, b), point(e, a)];
    if (s < 0) for (const q of [p[0], p[1]]) { q.z += -s; q.y += 1; }
    const dark = 1.12 - .1 * smooth(0, 30, Math.abs(a)) + .05 * Math.sin(s * .7 + i * 2);
    snow.quad(mid ? 'snow-track' : 'snow-clean', p, mid ? [0, s / 7, 1, e / 7] : [a / 9, s / 9, b / 9, e / 9], dark);
  }
  // 벼랑 끝의 눈 턱
  for (let i = 0; i < rows.length - 1; i++) {
    const a = point(lip, rows[i]), b = point(lip, rows[i + 1]), c = b.clone().add(new V(0, -1.2, -1.4)), d = a.clone().add(new V(0, -1.2, -1.4));
    snow.quad('snow-clean', [a, b, c, d], [rows[i] / 9, 0, rows[i + 1] / 9, .2], 1, .7);
    snow.quad('snow-clean', [d, c, c.clone().add(new V(0, -14, .5)), d.clone().add(new V(0, -14, .5))], [0, 0, 1, 1], .6);
  }
  scene.add(snow.group(place, { 'snow-clean': { outside: true }, 'snow-track': { outside: true } }));

  // 하늘을 비추는 언 호수
  const far = art.image('snow-far'), mid = spot((lakeFrom + lakeTo) / 2, 0);
  const lake = place.ground('snow-ice', 15, 130, 175, `
    vec2 o=w.xz-mid.xy;float c=cos(mid.z),s=sin(mid.z);o=vec2(o.x*c-o.y*s,o.x*s+o.y*c);
    if(length(o/vec2(25.,52.))>1.+.07*noise(w.xz*.2))discard;
    vec3 e=normalize(w-cameraPosition);float a=atan(e.x,-e.z),h=-e.y/length(e.xz);
    vec3 m=texture2D(mirror,vec2(.5+a*span.x,.5+h*span.y*1.5+.01)).rgb;
    k=mix(k*1.1,m*1.12+vec3(.05),.62*smoothstep(.95,.5,dot(k,vec3(.33))));`,
    { mid: { value: new V(mid.x, mid.z, turn[Math.floor((lakeFrom + lakeTo) / 2)]) }, mirror: { value: place.texture('snow-far') }, span: { value: new Vector2(1 / 1.9, far.width / far.height / 1.9) } });
  lake.mesh.position.y = lakeY + .04;
  lake.mesh.renderOrder = 1;

  // 숲
  const pines: { at: V; h: number; flip?: boolean }[] = [], bent: typeof pines = [], rocks: typeof pines = [], bushes: typeof pines = [], trunks: typeof pines = [];
  for (let s = 3; s < lip - 3; s += 1.5) {
    const over = s > lakeFrom && s < lakeTo;
    for (const side of [-1, 1]) {
      if (rand() > .78) continue;
      const x = side * ((over ? 27 : 9) + rand() ** 1.6 * (s > 455 ? 34 : 38)), p = point(s, x).add(new V(0, -.25, 0));
      if (s > 462 && Math.abs(x) < 17) continue;
      const pick = rand(), item = { at: p, h: 7 + rand() * 7, flip: rand() > .5 };
      if (pick < .7) pines.push(item);
      else if (pick < .84) bent.push({ ...item, h: 3.4 + rand() * 3 });
      else if (pick < .92) rocks.push({ ...item, h: 1.6 + rand() * 2 });
      else bushes.push({ ...item, h: 1.2 + rand() });
    }
    if (!over && s > 20 && s < 450 && Math.floor(s / 1.5) % 22 === 0) trunks.push({ at: point(s, (Math.floor(s / 33) % 2 ? 1 : -1) * 8.6).add(new V(0, -.3, 0)), h: 9 });
  }
  // 길 가운데의 바위와 어린 소나무. 썰매가 비켜 간다
  const block: { s: number; x: number }[] = [];
  for (const [s, x, n] of [[58, 2.6, 0], [92, -3, 1], [121, 1.4, 0], [150, -1.2, 1], [182, 3.4, 1], [205, -2.8, 0], [236, .6, 1], [262, -3.6, 1], [421, 2.4, 1], [440, -2.4, 0]]) {
    block.push({ s, x });
    (n ? bent : rocks).push({ at: point(s, x).add(new V(0, -.2, 0)), h: n ? 3.6 : 1.8, flip: x > 0 });
  }
  const lamps = [[34, 5.4], [108, -5.6], [222, 5.6], [284, -6], [404, 6], [478, -7.5]].map(([s, x]) => ({ at: point(s, x).add(new V(0, -.1, 0)), h: 3.4, flip: x > 0 }));
  // 굵은 줄기 뒤에 큰 소나무를 땅에 세워 잘린 위쪽을 잇는다
  // 같은 자리에 세우면 두 그림이 한 면에 겹쳐 줄무늬가 생긴다: 썰매에서 먼 쪽(-z)으로 조금 뒤에 둔다
  for (const t of trunks) pines.push({ at: t.at.clone().add(new V(0, 0, -.5)), h: 23 });
  place.crowd('snow-pine', pines, { sway: .05 });
  place.crowd('snow-bent', bent, { sway: .03 });
  place.crowd('snow-rock', rocks);
  place.crowd('snow-bush', [...bushes, { at: point(484, 9.5), h: 2 }, { at: point(491, -10.5), h: 1.7 }]);
  // 줄기 그림의 위쪽은 반듯하게 잘려 있다: 가지처럼 들쭉날쭉하게 오려 뒤의 소나무와 잇는다
  const stem = place.crowd('snow-trunk', trunks), bark = art.image('snow-trunk'), sheet = document.createElement('canvas');
  sheet.width = bark.width; sheet.height = bark.height;
  const pen = sheet.getContext('2d')!;
  pen.drawImage(bark as CanvasImageSource, 0, 0);
  pen.globalCompositeOperation = 'destination-out';
  pen.beginPath();
  pen.moveTo(0, 0);
  for (let i = 0; i <= 60; i++) {
    const x = i / 60, bough = .07 + .055 * Math.sin(x * 21) + .035 * Math.sin(x * 47 + 1);
    pen.lineTo(x * sheet.width, Math.max(.012, bough + (i % 2 ? .035 : 0)) * sheet.height);
  }
  pen.lineTo(sheet.width, 0);
  pen.fill();
  const torn = cutout(new CanvasTexture(sheet));
  stem.material.uniforms.map.value = torn;
  place.crowd('snow-lamp', lamps, { ember: 1 });
  const lights = lamps.map(l => place.glow(0xffb355, 3.4, l.at.clone().add(new V(0, 2.1, 0))));

  // 건너편의 긴 능선. 구불구불한 띠 두 겹이고, 물결이 한쪽 끝에서 다른 끝으로 지나간다
  const end = spot(finish, 0), last = turn[finish], bones: number[] = [], uv: number[] = [], own: number[] = [];
  const parts = 72;
  const bone = (q: number, coat: number) => {
    const y = -19 + 8 * Math.sin(q * 7.4 + .8) + q * 15 - coat * 7;
    return new V(-165 + q * 300, y, -(212 + 30 * Math.sin(q * 7.4) + q * 34 - coat * 16)).applyAxisAngle(new V(0, 1, 0), last).add(end);
  };
  for (const coat of [0, 1]) for (let i = 0; i < parts; i++) for (const [e, up] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    const q = (i + e) / parts, c = bone(q, coat), high = 33 * Math.sin(Math.PI * (.004 + q * .992)) ** .6 * (1 - coat * .22);
    bones.push(0, up * high, 0);
    uv.push(q * 2.7 + coat * .55 + .2, up);
    own.push(c.x, c.y, c.z, q);
  }
  const spine = new BufferGeometry();
  spine.setAttribute('position', new Float32BufferAttribute(bones, 3));
  spine.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  spine.setAttribute('own', new Float32BufferAttribute(own, 4));
  const spineU = { time: u.time, tone: u.tone, sat: u.sat, haze: u.haze, map: { value: place.texture('snow-ridge') }, stir: { value: -1 } };
  const back = new Mesh(spine, new ShaderMaterial({
    uniforms: spineU, side: DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec4 own;uniform float stir;varying vec2 v;
      void main(){v=uv;vec3 c=own.xyz;float k=stir*1.5-own.w,a=k>0.&&k<.62?pow(sin(k/.62*3.1416),2.):0.;
        c.y+=a*10.;c.x+=a*4.*sin(own.w*9.);
        gl_Position=projectionMatrix*viewMatrix*vec4(c+vec3(0.,position.y*(1.+a*.3),0.),1.);}`,
    fragmentShader: `${glsl}uniform sampler2D map;uniform vec3 haze;varying vec2 v;
      void main(){float x=abs(mod(v.x,2.)-1.);vec4 t=cut(map,vec2(.01+x*.98,.03+v.y*.95));
        t.a=edgeOf(t.a,.5);if(t.a<=0.||v.y<.3*dither())discard;gl_FragColor=vec4(mix(grade(t.rgb),haze,.2+.5*(1.-v.y)*(1.-v.y)),t.a);}`,
  }));
  back.frustumCulled = false;
  scene.add(back);

  // 뒷산에서는 꿈틀한 능선 너머로 긴 꼬리가 솟았다가 산 뒤로 사라진다. 능선과 같은 그림을 띠로 이었다
  const tailU = { time: u.time, tone: u.tone, sat: u.sat, haze: u.haze, map: { value: place.texture('snow-ridge') }, go: { value: 0 } };
  const strip = new PlaneGeometry(1, 1, 80, 1);
  const tail = new Mesh(strip, new ShaderMaterial({
    uniforms: tailU, side: DoubleSide, alphaToCoverage: true,
    vertexShader: `uniform float go,time;varying vec2 v;varying float high;
      vec2 path(float s){return vec2(-46.*s+30.*s*sin(s*5.2-time*1.5),124.*s-26.*s*s);}
      void main(){float q=uv.x;vec2 p=path(q),d=normalize(path(q+.01)-path(q-.01));
        v=vec2(q*3.2,uv.y);float w=(2.+33.*pow(1.-q,.75))*(uv.y-.5);
        p+=vec2(-d.y,d.x)*w+vec2(-25.+70.*go,-32.-93.*(1.-pow(sin(go*3.1416),.7)));high=p.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);}`,
    fragmentShader: `${glsl}uniform sampler2D map;uniform vec3 haze;varying vec2 v;varying float high;
      void main(){if(high<0.)discard;float x=abs(mod(v.x,2.)-1.);vec4 t=cut(map,vec2(.01+x*.98,.04+v.y*.94));
        vec3 k=mix(vec3(.3,.34,.52),t.rgb,smoothstep(.12,.5,v.y)*t.a);
        t.a=max(edgeOf(t.a,.5),step(v.y,.42));if(t.a<=0.)discard;
        gl_FragColor=vec4(mix(grade(k*1.8),haze,.04),t.a);}`,
  }));
  tail.frustumCulled = false;
  tail.visible = false;
  tail.position.copy(new V(0, 0, -292).applyAxisAngle(new V(0, 1, 0), last).add(end));
  tail.rotation.y = last;
  tail.scale.set(2.2, 2.1, 1);
  scene.add(tail);

  // 썰매
  const sled = new Group(), wood = new Solid();
  scene.add(sled);
  for (let i = 0; i < 5; i++) wood.box('snow-planks', (i - 2) * .26, -.98, -.35, .25, .07, 1.9, { scale: .9, tint: 1.12, bevel: .018 });
  wood.box('snow-carved', 0, -.93, -.95, 1.36, .08, .12, { scale: .9 });
  for (const s of [-1, 1]) {
    wood.tube('snow-carved', [new V(s * .7, -1.16, .9), new V(s * .7, -1.16, -1.1), new V(s * .7, -1.08, -1.5), new V(s * .7, -.86, -1.78)], .055, { sides: 6, tint: 1.35, scale: 1.4 });
    wood.box('snow-carved', s * .7, -.95, -.2, .1, .2, 1.9, { scale: .8, tint: .95 });
    wood.tube('snow-rope', Array.from({ length: 12 }, (_, i) => { const t = i / 11; return new V(s * (.52 - .3 * t), -.52 - .32 * Math.sin(t * 2.3), -1.42 + t * 1.15); }), .03, { sides: 5, scale: 2, tint: 1.2 });
  }
  sled.add(wood.group(place));
  const front = place.card('snow-sled', 1.62, 1.43, { outside: false });
  front.position.set(0, -1.76, -1.56);
  front.rotation.x = -.14;
  sled.add(front);
  if (place.night) front.material.uniforms.lit.value = .78;
  const bell = new Group(), brass = new Solid();
  brass.lathe('cape-brass', [[.001, 0], [.03, -.005], [.045, -.03], [.055, -.09], [.085, -.125], [.08, -.135], [.001, -.12]], { seg: 14, around: 2, up: 4, tint: 1.75 });
  brass.lathe('cape-brass', [[.001, -.12], [.022, -.135], [.022, -.155], [.001, -.17]], { seg: 8, tint: .8 });
  brass.tube('snow-rope', [new V(-.25, .05, .02), new V(-.12, .01, .02), new V(0, -.005, .02), new V(.12, .01, .02), new V(.25, .05, .02)], .02, { sides: 5, tint: 1.3 });
  bell.add(brass.group(place, { 'cape-brass': { glow: .24 } }));
  bell.position.set(0, -.66, -1.42);
  bell.scale.setScalar(1.6);
  sled.add(bell);
  const shine = place.glow(0xffd27a, .5, new V(0, -.1, .06), bell);
  const ring = place.handle(.5, .5, .3);
  ring.position.y = -.08;
  bell.add(ring);

  // 뒷산에서는 방울을 쳐야 썰매가 떠난다
  const knob = new V();
  let away = !!kit.acted, down = away ? 0 : 1;
  const flakes = place.motes(240, new V(24, 13, 24), { color: 0xffffff, alpha: .85, size: .045, sway: .6, speed: new V(.5, -1.1, 0), follow: true });
  const spray = [-1, 1].map(() => place.motes(70, new V(1.5, 1.1, 2.2), { color: 0xf5f3ff, alpha: 0, size: .032, sway: .25, speed: new V(0, 1.4, 5) }));

  let s = kit.acted ? finish - 19 : 1, speed = 0, lean = 0, want = 0, x = 0, slide = 0, swing = 0, swingV = 0, waited = 0, done = 0, wriggle = -1, jingle = 0, quake = 0;
  const strike = (hard: number) => { swingV += hard; place.bell(1180, .05 * Math.min(1, hard / 3)); place.bell(1570, .025 * Math.min(1, hard / 3), .06); };
  place.grab(ring, { down() { if (!started) return act(); strike(5); shine.power.value = 1.6; } });
  place.grab(null, {
    move(dx, dy) { want = clamp(want + dx * 3.1, -1, 1); if (done > 0) kit.yaw += dx * 1.8; kit.pitch += dy * 1.6; },
    up(tapped) { if (tapped && !started) return act(); if (tapped) place.note(240, { to: 180, long: .1, gain: .05 }); },
  });
  const glide = place.noise('bandpass', 1500, .5), wind = place.noise('bandpass', 420, .5), deep = place.noise('lowpass', 70, 1.2);
  const here = new V(), ahead = new V();
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { set(v: number, w = -1) { s = v; waited = 9; speed = v < finish - 2 ? 9 : 0; if (w >= 0) { done = 9; wriggle = w; } }, get where() { return [s, speed, x, done]; } } });
  const bellAt = new V();
  let started = !kit.acted;
  function act() {
    if (started) return;
    started = true;
    place.touch();
    waited = 1.3;
    strike(5);
    shine.power.value = 1.6;
  }
  return {
    guide: { how: '단추를 눌러 썰매를 출발시키세요', verb: '썰매 출발', press: true, spot: () => started ? null : sled.localToWorld(bellAt.set(.56, -.47, -1.56)), act },
    update(_: number, dt: number) {
      if (!away) { waited = 0; if (swingV > 3) away = true; }
      else down = ease(down, 0, 1.2, dt);
      place.update(dt);
      const t = u.time.value;
      if (started) waited += dt;
      const goal = waited < 1.3 ? 0 : s < lakeFrom ? 6 + 11 * smooth(5, 60, s) : s < lakeTo ? 13.5 : 13;
      speed = Math.min(ease(speed, goal * (kit.acted ? 1 : 1.35), s < 60 ? .9 : .5, dt), .45 * Math.max(0, finish - s) + .15);
      if (finish - s < .5) speed = 0;
      if (kit.acted && started) {
        const progress = smooth(1.3, 3.8, waited);
        const next = finish - 19 * (1 - progress);
        speed = (next - s) / Math.max(.001, dt);
        s = next;
      } else s = Math.min(finish, s + speed * dt);
      if (!place.holding) want = ease(want, 0, .8, dt);
      lean = ease(lean, want, 4.5, dt);
      // 앞에 바위나 나무가 있으면 저절로 비켜 간다
      let push = 0;
      for (const b of block) { const d = b.s - s; if (d > -3 && d < 24) { const gap = x - b.x, side = gap >= 0 ? 1 : -1; push += side * Math.max(0, 3.1 - Math.abs(gap)) * smooth(24, 6, d); } }
      slide = ease(slide, (lean * 6.2 + push * 3.4 - x * .22) * Math.min(1, speed / 7), 2.6, dt);
      x = clamp(x + slide * dt, -5.8, 5.8);
      const bump = (Math.sin(s * .9) * .035 + Math.sin(s * 2.3) * .015) * Math.min(1, speed / 9) * kit.motion * (s > lakeFrom && s < lakeTo ? .15 : 1);
      const i = Math.floor(s), heading = turn[i] + (turn[i + 1] - turn[i]) * (s - i);
      spot(s, x, here);
      here.y += rise(s, x) + 1.42 + bump;
      if (s > lakeFrom && s < lakeTo) here.y = Math.max(here.y, lakeY + 1.42);
      spot(Math.min(lip, s + 9), x, ahead);
      const nod = Math.atan2(ahead.y + 1.42 - here.y, 9), steer = -slide * .035, roll = -lean * .15 - slide * .012;
      camera.position.copy(here);
      quake = wriggle > 0 && wriggle < 1.1 ? Math.sin(wriggle * 2.85) : 0;
      place.look([-1.05, 1.05], [-.44, .44], 66, 50, heading + steer, nod * .62 - .02 - down * .2 + Math.sin(t * 31) * .0018 * quake * kit.motion, roll * .75);
      sled.position.copy(here);
      sled.rotation.set(nod * .72 + bump * .5, heading + steer * 1.6, roll * 1.25, 'YXZ');

      const push2 = Math.abs(slide) * 1.1 + speed * .25;
      swingV += (-swing * 60 - swingV * 1.6 + Math.sin(s * 2.1) * push2 * .5) * dt;
      swing = clamp(swing + swingV * dt, -.8, .8);
      bell.rotation.z = swing;
      jingle -= dt;
      if (jingle < 0 && speed > 5) { jingle = .5 + rand() * .7; if (place.touched) place.bell(1180 + rand() * 60, .008); }
      shine.power.value = ease(shine.power.value, .32 + .24 * Math.sin(t * 2.4), 3, dt);

      const dust = Math.min(1, speed / 11);
      spray.forEach((p, k) => {
        const side = k ? 1 : -1;
        (p.uniforms.at.value as V).set(side * 1.25, -.75, -1.1).applyEuler(sled.rotation).add(here);
        p.uniforms.alpha.value = dust * clamp(.35 + side * lean * .9 + Math.abs(slide) * .05);
        p.speed.set(side * 1.5, 1.5, 4.5);
      });
      flakes.speed.z = speed * .35;
      lights.forEach(l => { l.power.value = place.phase === 'morning' ? .35 : .8; });
      lake.mesh.visible = s > lakeFrom - 190;
      lake.mesh.position.x = here.x;
      lake.mesh.position.z = here.z;

      // 멈추고 숨을 고르면 능선이 한 번 꿈틀한다
      if (speed === 0 && waited > (kit.acted ? 3.8 : 5)) done += dt;
      if (done > (kit.acted ? .2 : 2.6) && wriggle < 0) { wriggle = 0; place.note(41, { to: 33, long: 6, gain: .2, rise: 1.6 }); place.note(62, { to: 48, long: 5, gain: .08, rise: 1.2, delay: .8 }); }
      if (wriggle >= 0 && wriggle < 2) {
        const step = dt / (kit.acted ? 3 : 6.5);
        if (wriggle < .23 && wriggle + step >= .23) kit.acted?.();
        wriggle += step;
      }
      spineU.stir.value = wriggle;
      if (!kit.acted) {
        if (speed === 0 && waited > 5) done += dt * 1.6;
        if (wriggle > .42) tailU.go.value = Math.min(1, tailU.go.value + dt / 10.8);
        tail.visible = tailU.go.value > 0 && tailU.go.value < 1;
      }
      glide(dust * (.035 + Math.abs(lean) * .04), (s > lakeFrom && s < lakeTo ? 2600 : 1300) + Math.abs(lean) * 700);
      wind(.018 + dust * .035, 380 + speed * 26);
      deep(quake * .16);
    },
    task: {
      how: '방울을 눌러 썰매를 출발시키세요', verb: '출발하기', kind: 'tap',
      spot: () => away ? null : ring.getWorldPosition(knob),
      act() { place.touch(); place.face(); strike(5); shine.power.value = 1.6; away = true; },
      far: () => !away ? 0 : tailU.go.value > .21 ? 1 : .02 + .75 * s / finish + .1 * clamp(done / 3) + .05 * clamp(wriggle) + .05 * tailU.go.value,
    } satisfies Task,
    dispose() { torn.dispose(); place.dispose(); },
  };
}
