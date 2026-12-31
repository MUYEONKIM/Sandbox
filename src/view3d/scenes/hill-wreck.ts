import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V, type Vector2 } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'sea', 'bow', 'ladder', 'whale', 'wave', 'gulls', 'barrel'].map(n => 'wreck-' + n), 'coral-bench', 'wind-loft', 'cliff-rope']);
export const load = art.load;

const sea = -2.3, N = 11;

/** 난파선의 뱃머리. 바다에 손을 대고 있으면 낮은 노래가 번지고 고래 그림자가 다가온다. 손을 떼면 그 자리에서 솟는다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'sunset', 130), { scene, camera } = kit, { u } = place, rand = seed(171);
  const dark = place.night;
  u.sunDir.value.set(-.35, .7, .45).normalize();
  u.thick.value = .55;
  place.dome('wreck-far', { arc: 1.85, lift: -.004 });

  // 바다: 넘실거리는 면. 노래의 고리와 고래 그림자를 함께 그린다
  const whale = new V(-14, 0, -34), song = Array.from({ length: 5 }, () => new V(0, 0, 99)), foam = Array.from({ length: 4 }, () => new V(0, 0, 99));
  const seaU = { ...u, map: { value: place.texture('wreck-sea') }, whale: { value: whale }, look: { value: 0 }, face: { value: 0 }, song: { value: song }, foam: { value: foam } };
  const swell = (x: number, z: number, t: number) => .16 * Math.sin(x * .32 + t * .9) + .13 * Math.sin(z * .45 - t * 1.1 + x * .12) + .05 * Math.sin(x * 1.1 - z * .9 + t * 1.7);
  const water = new Mesh(new PlaneGeometry(150, 110, 60, 56).rotateX(-Math.PI / 2).translate(0, 0, -52), new ShaderMaterial({
    uniforms: seaU, transparent: true,
    vertexShader: `uniform float time;varying vec3 w;varying float up;void main(){vec3 p=position;float n=smoothstep(60.,12.,-p.z);
      up=.16*sin(p.x*.32+time*.9)+.13*sin(p.z*.45-time*1.1+p.x*.12)+.05*sin(p.x*1.1-p.z*.9+time*1.7);p.y+=up*n;vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: `${glsl}uniform sampler2D map;uniform vec3 haze,whale,song[5],foam[4];uniform float reach,thick,look,face;varying vec3 w;varying float up;
      void main(){
        float d=length(w-cameraPosition);vec2 q=w.xz*.115;q+=(vec2(noise(w.xz*.5+time*.25),noise(w.zx*.5-time*.2))-.5)*.16;
        vec3 k=texture2D(map,q+vec2(time*.012,time*.02)).rgb*.62+texture2D(map,q*.43-vec2(time*.01,0.)).rgb*.48;
        k*=.86+up*1.1;
        // 물 밑의 그림자
        vec2 o=w.xz-whale.xy;float c=cos(face),s=sin(face);o=vec2(o.x*c-o.y*s,o.x*s+o.y*c);o+=(vec2(noise(w.xz*1.1+time*.6),noise(w.zx*1.1-time*.5))-.5)*.7;
        float along=o.x/4.6,wide=.95*sqrt(max(0.,1.-along*along))*(1.-.35*smoothstep(0.,-1.,along));
        float fin=smoothstep(.5,.2,abs(o.x-1.1-abs(o.y)*-.35))*smoothstep(3.,2.,abs(o.y));
        float tail=smoothstep(.55,.2,abs(o.x+4.7+abs(o.y)*.3))*smoothstep(1.9,1.2,abs(o.y));
        float shade=max(max(smoothstep(wide+.35,wide-.25,abs(o.y))*step(abs(along),1.),fin),tail);
        k=mix(k,k*vec3(.08,.2,.34)+vec3(0.,.02,.05),shade*min(1.,look*1.15));
        for(int i=0;i<5;i++){vec3 a=song[i];if(a.z>4.)continue;float l=length(w.xz-a.xy),e=l-a.z*3.6;k+=vec3(.55,1.,.92)*exp(-e*e*3.)*smoothstep(4.,.3,a.z)*.6;}
        for(int i=0;i<4;i++){vec3 a=foam[i];if(a.z>7.)continue;float l=length((w.xz-a.xy)*vec2(1.,1.5)),r=1.2+a.z*1.6,n=noise(w.xz*2.4+a.z*.5)*.6+noise(w.xz*6.)*.4;k=mix(k,vec3(.9,1.,1.),smoothstep(r,r*.6,l)*smoothstep(.4+a.z*.07,.62+a.z*.07,n)*smoothstep(7.,3.,a.z)*.9);}
        float crest=smoothstep(.17,.3,up+noise(w.xz*1.3+time*.3)*.12)*smoothstep(.45,.7,noise(w.xz*3.2+time*.4));k=mix(k,vec3(.86,.98,1.),crest*.5);
        k=mix(grade(k),haze,thick*(1.-exp(-d/reach)));
        gl_FragColor=vec4((k),smoothstep(98.,50.,length(w.xz)));}`,
  }));
  water.position.y = sea;
  water.frustumCulled = false;
  water.renderOrder = -1;
  scene.add(water);
  const waves = ([[-9, -17, 2.3, 0], [8.5, -14, 2, 1], [16, -30, 3, 0], [-19, -33, 3.2, 1]] as const).map(([x, z, h, f], i) => { const m = place.stand('wreck-wave', h, new V(x, sea - 1, z)); if (f) m.scale.x *= -1; return { m, x, z, h, i }; });

  // 뱃머리의 갑판과 물건
  const deck = new Solid();
  for (let i = 0; i < 9; i++) deck.box('wind-loft', (i - 4) * .44 + .006 * Math.sin(i * 5), -.05 - .02 * Math.sin(i * 3), .55, .44, .1, 4.4 - .9 * Math.abs(i - 4) * .5, { scale: .7, tint: new V(.6, .78, .86).multiplyScalar(1.15 + .14 * Math.sin(i * 2.7)), bevel: .014 });
  for (const s of [-1, 1]) {
    deck.beam('coral-bench', new V(s * 2.05, .92, 1.9), new V(s * 1.2, 1.02, -1.75), .13, .16, { scale: .9, tint: 1.5 });
    for (let i = 0; i < 5; i++) { const k = i / 4, x = s * (2.05 - .85 * k), z = 1.9 - 3.65 * k; deck.beam('coral-bench', new V(x, -.3, z), new V(x + s * .03, 1.08 + .1 * Math.sin(i * 4 + s), z), .12, .12, { scale: .9, tint: 1.4 }); }
    deck.tube('cliff-rope', Array.from({ length: 13 }, (_, i) => { const k = i / 12; return new V(s * (2.05 - .85 * k), .66 - .1 * Math.abs(Math.sin(k * Math.PI * 4)), 1.9 - 3.65 * k); }), .028, { sides: 6, scale: 1.6, tint: 1.2 });
  }
  // 바닷바람에 바랜 나무와 밧줄. 뱃머리 그림의 빛깔에 맞춘다
  const planks = deck.group(place);
  for (const m of planks.children as Mesh<PlaneGeometry, ShaderMaterial>[]) m.material.uniforms.tint.value.set(...(m.material.uniforms.map.value === place.texture('cliff-rope') ? [1, 1.25, 1.35] : m.material.uniforms.map.value === place.texture('coral-bench') ? [.8, 1, 1.05] : [1, 1, 1]) as [number, number, number]);
  scene.add(planks);
  const bow = place.card('wreck-bow', 3.5, 3.15, { flat: true });
  bow.position.set(0, -1.68, -2.3);
  scene.add(bow);
  const barrel = place.puff('wreck-barrel', 1.02, { depth: .8 });
  barrel.material.uniforms.tint.value.set(.76, .98, 1.08);
  barrel.position.set(1.12, -.02, -1.5);
  scene.add(barrel);
  const net = place.card('wreck-ladder', 1.6, 1.58, { sway: -.03 });
  net.position.set(-1.72, .02, -.62);
  net.rotation.y = .55;
  scene.add(net);

  // 솟는 고래와 물보라
  const leap = place.stand('wreck-whale', 7.2, new V(0, -40, -20)), lw = leap.scale.x;
  leap.visible = false;
  const spray = Array.from({ length: 2 }, () => place.motes(130, new V(9, 6, 3), { at: new V(0, -60, 0), color: 0xe4fbff, alpha: 0, size: .17, sway: .4, speed: new V(0, 3.4, 0) }));
  const spout = place.motes(60, new V(.9, 3, .7), { at: new V(0, -60, 0), color: 0xe9fdff, alpha: 0, size: .12, sway: .3, speed: new V(0, 4.2, 0) });
  const hue = { power: { value: 0 } }, arc = new Mesh(new PlaneGeometry(22, 11), new ShaderMaterial({
    uniforms: hue, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float power;varying vec2 v;void main(){vec2 p=vec2(v.x*2.-1.,v.y);float k=(length(p)-.8)/.15;if(k<0.||k>1.)discard;vec3 c=clamp(abs(mod((.8-k*.8)*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);gl_FragColor=vec4(c*power*smoothstep(0.,.35,v.y)*.3,1.);}`,
  }));
  scene.add(arc);
  const gulls = place.flock('wreck-gulls', N, 3, 1), birds = Array.from({ length: N }, () => ({ a: rand() * 6.28, r: 7 + rand() * 12, y: 3 + rand() * 6, s: .16 + rand() * .12, f: rand() * 9 }));

  const goal = new V(-6, 0, -22), hand = new V(), last = new V(), swim = new V();
  let held = false, hold = 0, sing = 0, seen = 0, jump = -1, ring = 0, wash = 0, rest = 0, kick = 0, mew = 3, blow = 0;
  const reach = (p: Vector2) => {
    hand.set(p.x, p.y, .5).unproject(camera).sub(camera.position).normalize();
    const y = Math.min(hand.y, -.075), k = (sea - camera.position.y) / y, l = Math.min(1, 34 / (k * Math.hypot(hand.x, hand.z)));
    hand.set(camera.position.x + hand.x * k * l, 0, Math.min(-9.5, camera.position.z + hand.z * k * l));
  };
  // 고래 노래처럼 길게 미끄러지는 낮은 소리
  const call = (gain = .07) => { place.note(118, { to: 176, long: 1.5, gain, rise: .35 }); place.note(236, { to: 330, long: 1.3, gain: gain * .35, delay: .12, rise: .3 }); };
  const answer = () => { place.note(196, { to: 88, long: 1.9, gain: .07, rise: .3 }); place.note(392, { to: 220, long: 1.6, gain: .022, delay: .1, rise: .3 }); };
  const plunge = (x: number, z: number, gain: number) => {
    foam[wash].set(x, z, 0); wash = (wash + 1) % foam.length;
    const s = spray[wash % 2];
    (s.uniforms.at.value as V).set(x, sea + 2, z);
    s.uniforms.alpha.value = 1;
    place.note(110, { to: 38, long: .8, gain, wave: 'triangle' });
    kick = 1;
  };
  const rise = () => {
    if (jump >= 0) return;
    jump = 0; last.set(whale.x, 0, whale.y); plunge(whale.x, whale.y, .16); answer(); kit.acted?.();
  };
  // 스스로 손을 댄다: 고래를 손 댄 자리까지 데려와 솟게 한다
  let self = -1;
  const from = new V(), mark = new V(-6, sea, -19);
  place.grab(null, {
    down(_at, p) { reach(p); held = true; hold = 0; sing = 0; },
    move(dx, _dy, p) { reach(p); if (Math.abs(p.x) > .75) kit.yaw -= Math.sign(p.x) * Math.abs(dx) * .8; },
    up() {
      held = false;
      if (jump >= 0) return;
      const d = Math.hypot(whale.x - hand.x, whale.y - hand.z);
      if (hold > .7 && d < 5.5) rise();
      else if (seen > .3) { blow = 1; place.note(900, { to: 400, long: .5, gain: .02 }); }
    },
  });
  // 뒷산에서는 손을 잠깐만 대도 고래가 그리로 와서 솟는다
  let leapt = false, again = .2;
  const surf = place.noise('lowpass', 520, .5), splash = place.noise('bandpass', 1500, .5), wind = place.noise('bandpass', 700, .6);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { near(x: number, z: number) { whale.set(x, z, 0); goal.set(x, 0, z); seen = 1; hand.set(x, 0, z); held = true; hold = 1; }, leap(k = 0) { held = false; last.set(whale.x, 0, whale.y); plunge(whale.x, whale.y, .1); jump = k; } } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      for (const o of song) o.z += dt;
      for (const o of foam) o.z += dt * kit.motion;
      if (!kit.acted && !leapt && self < 0 && jump < 0 && held && hold > .6) { from.copy(whale); self = 0; }
      if (jump > .18) leapt = true;
      // 그 뒤로도 가까이에서 이따금 솟는다
      if (!kit.acted && leapt && jump < 0 && !held && (again -= dt) < 0) { again = 7; rise(); }
      if (held) {
        hold += dt; sing -= dt;
        if (sing < 0) { sing = 1.15; song[ring].set(hand.x, hand.z, 0); ring = (ring + 1) % song.length; call(); }
        goal.set(hand.x, 0, hand.z);
      } else if (jump < 0) {
        // 한 번 솟은 뒤에는 뱃머리 가까이를 떠나지 않는다
        if (leapt) { goal.set(Math.sin(t * .2) * 6, 0, -14.5 - Math.cos(t * .23) * 2.5); if (t % 7 < dt) blow = 1; }
        else goal.set(Math.sin(t * .13) * 12, 0, -23 - Math.cos(t * .17) * 7);
      }
      seen = ease(seen, jump >= 0 ? 0 : held ? 1 : leapt ? .95 : .55 + (rest > 1 ? .25 * Math.sin(t * 1.6) : 0), jump >= 0 ? 6 : 1.2, dt);
      if (self >= 0) {
        self += dt;
        const k = smooth(0, 2.2, self), a = Math.atan2(from.y - hand.z, hand.x - from.x);
        whale.x = from.x + (hand.x - from.x) * k; whale.y = from.y + (hand.z - from.y) * k;
        seaU.face.value += Math.atan2(Math.sin(a - seaU.face.value), Math.cos(a - seaU.face.value)) * (1 - Math.exp(-4 * dt));
        if (self >= 2.2) { self = -1; held = false; rise(); }
      } else if (jump < 0) {
        const dx = goal.x - whale.x, dz = goal.z - whale.y, d = Math.hypot(dx, dz), v = Math.min(d * .9, held ? 9 : 2.2), slow = 1 - Math.exp(-2.4 * dt);
        swim.x += (dx / (d + .01) * v - swim.x) * slow; swim.z += (dz / (d + .01) * v - swim.z) * slow;
        whale.x += swim.x * dt; whale.y += swim.z * dt;
        if (Math.hypot(swim.x, swim.z) > .4) { const a = Math.atan2(-swim.z, swim.x), turn = Math.atan2(Math.sin(a - seaU.face.value), Math.cos(a - seaU.face.value)); seaU.face.value += turn * (1 - Math.exp(-2.2 * dt)); }
      }
      seaU.look.value = seen * .95;
      // 솟구쳐 옆으로 누우며 떨어진다
      leap.visible = jump >= 0;
      if (jump >= 0) {
        const before = jump;
        // 전경에서는 글을 읽는 동안에도 수면 위의 고래가 보이도록 느리게 건넌다.
        jump += dt / (kit.acted ? 2.9 : 10.5);
        const k = Math.min(1, jump), side = last.x > 2 ? -1 : 1, up = Math.sin(k * Math.PI) ** .8;
        leap.position.set(last.x + side * (k - .3) * 4.4, sea - 8 + up * 8.4, last.z);
        leap.rotation.z = side * (.34 - k * .95);
        leap.scale.x = lw * side;
        if (before < .8 && jump >= .8) { plunge(last.x + side * 3, last.z + .5, .3); hue.power.value = Math.max(hue.power.value, .01); }
        if (jump >= 1) { jump = -1; whale.set(last.x + side * 4, last.z - 3, 0); hold = 0; [330, 415, 494, 659].forEach((f, i) => place.note(f, { long: 3, gain: .04, wave: 'triangle', delay: .3 + i * .22, rise: .25 })); }
      }
      hue.power.value = hue.power.value > 0 ? Math.max(0, hue.power.value + (jump >= .8 ? dt * 3 : -dt * .16)) : 0;
      if (hue.power.value > 1) hue.power.value = 1;
      arc.position.set(last.x, sea + 5, last.z - 5);
      arc.visible = hue.power.value > .01 && !dark;
      for (const s of spray) { s.uniforms.alpha.value = Math.max(0, s.uniforms.alpha.value - dt * .55); (s.uniforms.at.value as V).y -= dt * .9; }
      blow = Math.max(0, blow - dt * .7);
      (spout.uniforms.at.value as V).set(whale.x, sea + 1.3, whale.y);
      spout.uniforms.alpha.value = blow * .9;
      waves.forEach(o => { o.m.position.set(o.x + Math.sin(t * .4 + o.i) * 1.4, sea - 1.1 + Math.sin(t * .9 + o.i * 2) * .5, o.z); });
      birds.forEach((b, i) => {
        const a = b.a + t * (.13 + b.s * .4), j = i * 4;
        gulls.spot[j] = Math.sin(a) * b.r; gulls.spot[j + 1] = b.y + Math.sin(t * .6 + i) * .5; gulls.spot[j + 2] = -13 - Math.cos(a) * b.r * .6; gulls.spot[j + 3] = .75;
        gulls.pose[j] = Math.sin(t + i) * .15; gulls.pose[j + 1] = Math.cos(a) > 0 ? 1 : -1;
        const beat = Math.sin(t * .7 + b.f) > -.1 ? Math.floor(t * 7 + b.f) % 4 : 1; gulls.pose[j + 2] = [0, 1, 2, 1][beat]; gulls.lit[i] = 1.05;
      });
      gulls.push();
      kick = Math.max(0, kick - dt * .6);
      const roll = Math.sin(t * .62) * .014 + Math.sin(t * 3) * .02 * kick * kit.motion;
      camera.position.set(0, 1.62 + swell(0, -4, t) * .22, narrow ? 1.5 : .95);
      place.look([-.95, .95], [-.36, .34], 62, 46, 0, -.03 + Math.sin(t * .8) * .008, roll);
      mew -= dt;
      if (mew < 0) { mew = 4 + rand() * 7; for (let i = 0; i < 2 + rand() * 2; i++) place.note(1250 + rand() * 200, { to: 820, long: .22, gain: .009, wave: 'triangle', delay: i * .3 }); }
      surf(.075 + .035 * Math.sin(t * .7), 460 + 150 * Math.sin(t * .7));
      splash(kick * .14, 900 + kick * 900);
      wind(.018, 620);
    },
    guide: {
      how: '바다에 손을 대고 계세요',
      verb: '바다에 손 대기',
      // 낮은 화면(휴대폰 가로)은 아래 가운데가 단추 자리라 더 옆의 바다를 가리킨다
      spot: () => held || jump >= 0 ? null : mark.setX(innerHeight < 500 ? -9 : -6),
      act() { place.touch(); hand.set(mark.x, 0, mark.z); from.copy(whale); held = true; hold = 0; sing = 0; self = 0; },
    },
    task: {
      how: '바다에 손을 대고 계세요', verb: '손 대기', kind: 'hold',
      spot: () => held || self >= 0 || jump >= 0 || leapt ? null : mark.setX(innerHeight < 500 ? -9 : -6),
      act() { place.touch(); place.face(); hand.set(mark.x, 0, mark.z); from.copy(whale); held = true; hold = 0; sing = 0; self = 0; },
      far: () => leapt ? 1 : jump >= 0 ? .6 + jump : self >= 0 ? .1 + self * .2 : 0,
    } satisfies Task,
    dispose: place.dispose,
  };
}
