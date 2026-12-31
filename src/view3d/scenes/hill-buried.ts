import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V, type Vector2 } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, ease, glsl, hill, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', ['far', 'wall', 'water', 'vine', 'palm', 'city', 'stone'].map(n => 'buried-' + n));
export const load = art.load;

const R = 4.1, cz = -4.5, level = -4.3;

/** 묻힌 신전의 우물가. 물에 돌을 떨어뜨리면 고리가 번진 자리로 물속 도시가 비치고 창마다 불이 켜진다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'sunset', 120), { scene, camera } = kit, { u } = place, rand = seed(113);
  const dark = place.night;
  u.sunDir.value.set(-.4, .75, .3).normalize();
  u.lampAt.value.set(0, level + .6, cz);
  u.fall.value = .035;
  place.dome('buried-far', { arc: 1.9, lift: .05 });

  // 둥근 우물 벽과 난간, 돌바닥
  const well = new Solid();
  well.at.makeTranslation(0, 0, cz);
  well.lathe('buried-wall', [[R, level - .4], [R, level + 1.55], [R + .02, level + 3.5], [R + .04, .02]], { seg: 40, around: 9, up: .36, tint: 1.25, smoothTint: i => [.62, .82, 1.05][i] });
  const top = (r: number, y: number) => [r, y] as [number, number];
  well.lathe('buried-stone', [top(R + .02, 0), top(R, .5), top(R - .04, .74), top(R + .02, .86), top(R + .46, .86), top(R + .52, .74), top(R + .46, .5), top(R + .46, 0)], { seg: 40, around: 16, up: 1.5, tint: .92, smoothTint: i => [.8, .86, .92, .98, .92, .8, .75][i] });
  well.lathe('buried-stone', [[9.5, -.1], [R + .46, 0]], { seg: 40, around: 22, up: 1, tint: .9 });
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * Math.PI * 2, p = around(a, R + .24, .98); if (Math.abs(Math.PI - a) > .6) well.box('buried-stone', p.x, p.y, p.z, .42, .3, .42, { scale: 1, tint: 1.05, bevel: .06 }); }
  well.at.identity();
  scene.add(well.group(place));
  for (const [a, d, h, s] of [[.62, 7.4, 4.6, 1], [-.55, 7.8, 5, -1], [1.15, 7, 4.2, 1], [-1.2, 6.8, 4.4, -1], [.2, 9.4, 4, 1]] as const) { const p = around(a, d, -.1); p.z += cz; place.stand('buried-palm', h, p, { sway: .06 }).scale.x *= s; }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11 - .5) * 4.4, h = 1.7 + rand() * 1.3, m = place.card('buried-vine', h * .474, h, { sway: -.05, outside: false }), p = around(a, R - .07, .78 - h);
    m.position.set(p.x, p.y, p.z + cz);
    m.rotation.y = a;
    m.material.uniforms.lit.value = dark ? .6 : .95;
    scene.add(m);
  }

  // 물: 겉에는 하늘이 어리고, 고리가 지나간 안쪽은 잠시 맑아져 도시가 보인다
  const rings = Array.from({ length: 8 }, () => new V(0, 0, 99)), pondU = {
    ...u, map: { value: place.texture('buried-water') }, city: { value: place.texture('buried-city') }, rings: { value: rings }, seen: { value: 0 }, lights: { value: 0 }, sky: { value: new V() },
  };
  const pond = new Mesh(new PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: pondU,
    vertexShader: 'varying vec3 w;varying vec2 q;void main(){q=position.xz;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${glsl}uniform sampler2D map,city;uniform vec3 rings[8],sky;uniform float seen,lights;varying vec3 w;varying vec2 q;
      void main(){
        float r=length(q);if(r>${R.toFixed(2)})discard;
        vec2 push=vec2(0.);float clear=0.,crest=0.;
        for(int i=0;i<8;i++){vec3 o=rings[i];if(o.z>9.)continue;vec2 d=q-o.xy;float l=length(d)+.001,e=l-o.z*2.1,a=exp(-o.z*.42);
          float s=sin(e*7.)*exp(-e*e*1.5)*a;push+=d/l*s;crest+=max(0.,cos(e*7.))*exp(-e*e*2.2)*a;clear=max(clear,smoothstep(.5,-.7,e)*smoothstep(8.5,3.5,o.z));}
        push+=(vec2(noise(q*1.8+time*.35),noise(q*1.8-time*.3+9.))-.5)*.22;
        float open=clamp(clear*.85+seen*.75,0.,1.);
        vec2 f1=(q+push*.35)*.16+vec2(time*.006+.31,.17);vec3 top=mix(texture2D(map,f1).rgb,texture2D(map,vec2(.37-f1.x,f1.y+.45)).rgb,smoothstep(.42,.58,noise(q*.55+3.)))*sky;
        // 바닥은 물 아래 깊이만큼 눈길을 따라 어긋난다
        vec3 eye=normalize(w-cameraPosition);vec2 deep=q+eye.xz/max(.25,-eye.y)*2.2+push*.42;
        vec2 p=vec2(deep.x*.125+.5,.5-(deep.y+1.9)*.25);
        vec3 water=mix(vec3(.05,.13,.27),vec3(.09,.25,.4),noise(deep*.7)*.6+.3)*(.75+.35*sky);
        for(int k=0;k<2;k++){float f=k==0?1.5:1.;vec2 o=(p-.5)*f+.5+(k==0?vec2(.21,.17):vec2(0.));
          if(o.x>0.&&o.x<1.&&o.y>0.&&o.y<1.){vec4 t=cut(city,o);if(t.a>.5){float g=smoothstep(.36,.6,t.r-t.b*.55)*smoothstep(.45,.7,t.g+.1);
            vec3 c=t.rgb*vec3(.5,.72,.95)*(k==0?.62:1.);float cell=hash(floor(o*vec2(54.,30.)));c=mix(c,vec3(1.35,.95,.45),g*smoothstep(cell,cell+.08,lights)*(k==0?.6:1.)*(.8+.2*sin(time*2.+cell*40.)));water=mix(water,c,k==0?.7:.95);}}}
        water+=vec3(.5,.8,.9)*smoothstep(.1,0.,abs(noise(deep*1.6+time*.2)-noise(deep*1.6-time*.17+4.)))*.16;
        vec3 k=mix(top,water,open);
        k+=vec3(.95,.86,.95)*sky*(crest)*.55;
        k*=mix(.55,1.,smoothstep(${R.toFixed(2)},${(R - .8).toFixed(2)},r));
        gl_FragColor=vec4((k),1.);}`,
  }));
  pond.position.set(0, level, cz);
  scene.add(pond);
  const motes = place.motes(80, new V(6.5, 5, 6.5), { at: new V(0, level + 2.6, cz), color: 0xffd48a, alpha: 0, size: .055, sway: .5, speed: new V(0, .42, 0), add: true });
  const lampGlow = place.glow(0xffc070, 6, new V(0, level + .4, cz), scene, .5);
  const petals = place.motes(50, new V(9, 7, 9), { at: new V(0, -.5, cz), color: 0xf06aa8, alpha: .95, size: .07, sway: .8, speed: new V(.2, -.4, .1) });

  // 난간에 얹어 둔 돌과 떨어지는 돌
  const pebble = (size: number, tint: number) => { const s = new Solid(), g = new Group(); s.lathe('buried-stone', [[.001, -.7], [.62, -.52], [1, -.05], [.82, .42], [.4, .66], [.001, .7]], { seg: 8, around: 1.5, up: .6, tint }); g.add(s.group(place)); g.scale.setScalar(size); scene.add(g); return g; };
  const pile = ([[-.62, 0, .1], [-.42, .05, .085], [-.53, -.04, .075], [.98, .03, .09]] as const).map(([x, z, k], i) => { const g = pebble(k, 1.35 - i * .12); g.position.set(x, .86 + k * .6, z + cz + R + .2); g.rotation.set(i, i * 2, 0); return g; });
  const stones = Array.from({ length: 4 }, () => ({ g: pebble(.13, 1.3), from: new V(), to: new V(), t: -1 }));
  stones.forEach(s => { s.g.visible = false; });
  const drops = Array.from({ length: 3 }, () => { const m = place.motes(34, new V(.7, 1.4, .7), { at: new V(0, -50, 0), color: 0xdcecff, alpha: 0, size: .06, sway: .08, speed: new V(0, 2.2, 0) }); return { m, age: 9 }; });

  // 뒷산에서는 돌 하나에도 도시가 마저 떠오른다
  let risen = 0;
  let slot = 0, ring = 0, spray = 0, count = 0, rest = 0, sung = false;
  const hit = new V();
  const toss = (p: Vector2) => {
    hit.set(p.x, p.y, .5).unproject(camera).sub(camera.position).normalize();
    const y = Math.min(hit.y, -.28), k = (level - camera.position.y) / y;
    const x = camera.position.x + hit.x * k, z = camera.position.z + hit.z * k - cz, l = Math.hypot(x, z), f = l > R - .6 ? (R - .6) / l : 1;
    const s = stones[slot];
    slot = (slot + 1) % stones.length;
    s.from.copy(camera.position).add(new V(.18, -.35, -.3).applyAxisAngle(new V(0, 1, 0), kit.yaw));
    s.to.set(x * f, level, z * f + cz);
    s.t = 0;
    s.g.visible = true;
    place.note(320, { to: 180, long: .14, gain: .02, wave: 'triangle' });
  };
  const splash = (at: V) => {
    rings[ring].set(at.x, at.z - cz, 0);
    ring = (ring + 1) % rings.length;
    const d = drops[spray];
    spray = (spray + 1) % drops.length;
    d.age = 0;
    (d.m.uniforms.at.value as V).set(at.x, level + .7, at.z);
    count++;
    kit.acted?.();
    // 우물 벽에 되울리는 물소리
    for (let i = 0; i < 4; i++) { const g = .13 * .42 ** i; place.note(240 - i * 10, { to: 90, long: .22, gain: g, delay: i * .19 }); place.note(760, { to: 1500, long: .1, gain: g * .45, delay: .06 + i * .19 }); }
    place.note([262, 330, 392, 494, 523, 659][count % 6], { long: 2.6, gain: .035, wave: 'triangle', delay: .25, rise: .2 });
  };
  place.grab(null, { move(dx, dy) { kit.yaw += dx * 1.8; kit.pitch += dy * 1.6; }, up(tapped, p) { if (tapped) toss(p); } });
  const air = place.noise('lowpass', 260, .6), drip = place.noise('bandpass', 1500, 1.2);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { toss(x: number, y: number) { toss({ x, y } as Vector2); }, seen(v: number) { count = v * 6; pondU.seen.value = v; pondU.lights.value = v; } } });
  // 가리키는 자리는 물 한가운데보다 안쪽이다: 낮은 화면에서 아래 가운데의 단추에 걸리지 않게
  const mark = new V(0, level, cz - 1.2);
  return {
    guide: {
      how: '물을 눌러 돌을 던지세요',
      verb: '물에 돌 던지기',
      spot: () => stones.some(s => s.t >= 0) ? null : mark,
      // 보는 쪽이 어디든 화면 가운데 아래는 물이다
      act() { place.touch(); toss({ x: 0, y: -.25 } as Vector2); },
    },
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      for (const s of stones) {
        if (s.t < 0) continue;
        s.t += dt / 1.05;
        const k = Math.min(1, s.t);
        s.g.position.lerpVectors(s.from, s.to, k);
        s.g.position.y = s.from.y + (level - s.from.y) * k * k + .55 * k * (1 - k);
        s.g.rotation.set(t * 5, t * 3, 0);
        if (k >= 1) { s.t = -1; s.g.visible = false; splash(s.to); }
      }
      for (const o of rings) o.z += dt * kit.motion;
      for (const d of drops) { d.age += dt; d.m.uniforms.alpha.value = d.age < .55 ? .9 * (1 - d.age / .55) : 0; }
      // 돌을 던질수록 도시가 또렷해진다
      if (count && !kit.acted) risen = Math.min(1, risen + dt * .4);
      const want = Math.max(clamp(count / 6), risen);
      pondU.seen.value = ease(pondU.seen.value, want, .8, dt);
      pondU.lights.value = ease(pondU.lights.value, count ? .12 + want : 0, .7, dt);
      if (want === 1 && !sung) { sung = true; [392, 494, 587, 784, 988].forEach((f, i) => place.note(f, { long: 3.6, gain: .04, wave: 'triangle', delay: .9 + i * .24, rise: .3 })); }
      const bright = pondU.lights.value;
      u.lamp.value.set(1.5, 1, .55).multiplyScalar(bright * .85 * (1 + .06 * Math.sin(t * 1.3)));
      lampGlow.power.value = bright * .26;
      motes.uniforms.alpha.value = bright * .85;
      pondU.sky.value.set(...(dark ? [.5, .62, .95] : place.phase === 'morning' ? [1.35, 1.5, 1.5] : place.phase === 'dawn' ? [1.05, 1.05, 1.3] : [1.25, 1.1, 1.2]) as [number, number, number]);
      pile.forEach((g, i) => { g.scale.setScalar([.1, .085, .075, .09][i] * (1 + (rest > 1 ? .08 * Math.max(0, Math.sin(t * 2.4 - i * .6)) : 0))); });
      petals.uniforms.alpha.value = .9;
      camera.position.set(0, 1.95, cz + R + (narrow ? .75 : .42));
      place.look([-.8, .8], [-.36, .8], 62, 46, 0, narrow ? -.72 : -.78);
      air(.045, 230 + 40 * Math.sin(t * .4));
      drip(.004, 1500);
    },
    task: {
      how: '물을 눌러 돌을 던지세요', verb: '돌 던지기', kind: 'tap',
      spot: () => count || stones.some(s => s.t >= 0) ? null : mark,
      act() { place.touch(); place.face(); toss({ x: 0, y: -.25 } as Vector2); },
      far: () => pondU.seen.value > .85 ? 1 : count ? .1 + pondU.seen.value * .9 : 0,
    } satisfies Task,
    dispose: place.dispose,
  };
}
