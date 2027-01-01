import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V, Vector4 } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, ease, glsl, hill, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', ['far', 'cluster', 'pillar', 'small', 'drop', 'rock', 'stone'].map(n => 'geode-' + n));
export const load = art.load;

const surface = -.42;
/** 낮은음부터: 높낮이, 물 위로 번지는 빛깔 */
const tones: [number, V][] = ([[262, .55, .35, 1], [294, .7, .36, 1], [330, .9, .4, .95], [392, 1, .45, .75], [440, 1, .58, .5], [523, 1, .82, .5], [587, .6, 1, .72], [659, .42, .86, 1]] as const).map(([f, r, g, b]) => [f, new V(r, g, b)]);

/** 정동의 물 위 돌무대. 수정을 두드리면 음이 울리고 빛의 고리가 물 위로 번지고, 잠시 뒤 천장이 가락을 되돌려 준다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'evening', 90), { scene, camera } = kit, { u } = place, rand = seed(53);
  const day = place.phase === 'morning' ? 1 : place.phase === 'evening' ? 0 : .5;
  u.tone.value.set(.8 + day * .22, .78 + day * .22, .9 + day * .12);
  u.amb.value.set(.46 + day * .1, .42 + day * .1, .62 + day * .06);
  u.sun.value.set(.34, .26, .46);
  u.sunDir.value.set(0, .8, .5).normalize();
  u.lampAt.value.set(0, .6, -3);
  u.fall.value = .22;
  u.haze.value.set(.36, .28, .58);
  const sky = place.dome('geode-far', { arc: 1.8 });
  sky.stars.value = 0;

  // 물 위의 돌무대
  const stage = new Solid(), rim = (i: number, r: number, y: number) => { const a = i / 28 * Math.PI * 2; return new V(Math.sin(a) * r, y, .35 - Math.cos(a) * r); };
  for (let i = 0; i < 28; i++) {
    stage.quad('geode-stone', [rim(i, 2.3, 0), rim(i + 1, 2.3, 0), new V(0, 0, .35), new V(0, 0, .35)], [i * .3, 0, i * .3 + .3, 1.6], 1.35, 1.1);
    stage.quad('geode-stone', [rim(i, 2.46, -.02), rim(i + 1, 2.46, -.02), rim(i + 1, 2.3, 0), rim(i, 2.3, 0)], [i * .3, 0, i * .3 + .3, .14], 1.9);
    stage.quad('geode-stone', [rim(i, 2.5, surface - .3), rim(i + 1, 2.5, surface - .3), rim(i + 1, 2.46, -.02), rim(i, 2.46, -.02)], [i * .3, 0, i * .3 + .3, .4], 1.2, .4);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    // 양옆과 뒤의 동굴 벽
    const a = s * (1.12 + i * .3), b = s * (1.12 + (i + 1) * .3), r = (k: number) => 6.2 + .6 * Math.sin(k * 9);
    for (let j = 0; j < 4; j++) stage.quad('geode-rock', [around(a, r(a) - j * j * .16, -.7 + j * 1.6), around(b, r(b) - j * j * .16, -.7 + j * 1.6), around(b, r(b) - (j + 1) ** 2 * .16, .9 + j * 1.6), around(a, r(a) - (j + 1) ** 2 * .16, .9 + j * 1.6)], [i * .9, j * .8, i * .9 + .9, j * .8 + .8], 1.15 - j * .1);
  }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) stage.quad('geode-rock', [new V(-6 + i * 2, 5.4, -6 + j * 2), new V(-4 + i * 2, 5.4, -6 + j * 2), new V(-4 + i * 2, 5.4 + (j ? 0 : .5), -8 + j * 2), new V(-6 + i * 2, 5.4 + (j ? 0 : .5), -8 + j * 2)], [i * .7, j * .7, i * .7 + .7, j * .7 + .7], .8);
  scene.add(stage.group(place));
  for (const [x, z, h, s] of [[-3.9, -3.2, 2.2, 1], [4.1, -3.1, 2.4, -1], [-6.6, -7.6, 3.4, -1], [6.8, -7.8, 3.6, 1]] as const) {
    place.stand('geode-cluster', h, new V(x, surface - .1, z), { glow: .05 }).scale.x *= s;
    const m = place.stand('geode-cluster', h, new V(x, surface - .04, z), { blend: true, glow: .02 });
    m.scale.x *= s; m.scale.y *= -.8; m.material.uniforms.alpha.value = .28; m.renderOrder = 1;
  }

  // 소리 나는 수정 여덟. 큰 것이 낮은음이다
  const crystals = tones.map(([freq, color], i) => {
    const a = (3.5 - i) * .215, r = 3.75 + (i % 2) * .45, h = 1.9 - i * .11, at = around(a, r, surface - .04);
    const m = place.puff('geode-pillar', h, { depth: .85, glow: .08 }), low = place.puff('geode-pillar', h, { depth: .85, glow: .04, blend: true });
    m.position.copy(at); m.rotation.y = a; m.rotation.z = Math.sin(i * 2.4) * .05;
    low.position.copy(at); low.rotation.copy(m.rotation); low.rotation.z *= -1; low.scale.y = -.85; low.renderOrder = 1;
    low.material.uniforms.alpha.value = .3;
    m.material.uniforms.tint.value.copy(color).multiplyScalar(.42).addScalar(.68);
    const halo = place.glow(0xffffff, h * .85, around(a, r - .25, surface + h * .52));
    (halo.material.uniforms.color.value as V).copy(color);
    halo.power.value = 0;
    scene.add(m, low);
    const grip = place.handle(h * .46, h * 1.05, .5);
    grip.position.copy(at).setY(surface + h / 2);
    scene.add(grip);
    return { m, low, halo, grip, at, h, freq, color, lit: 0, sing: 0 };
  });

  // 천장에 매달린 수정. 가락을 되돌려 준다
  const drops = tones.map(([, color], i) => {
    const a = (3.5 - i) * .2 + (rand() - .5) * .05, r = 5.2 + (i * 5 % 3) * 1.1, h = 1.5 + rand() * .5;
    const m = place.stand('geode-drop', h, around(a, r, 3.35 + (i * 3 % 4) * .22), { glow: .03 });
    m.rotation.y = a;
    const halo = place.glow(0xffffff, h * 1.1, around(a, r - .2, m.position.y + h * .5));
    (halo.material.uniforms.color.value as V).copy(color);
    halo.power.value = 0;
    return { m, halo, lit: 0 };
  });

  // 물 위로 번지는 고리와 잔물결
  const rings = Array.from({ length: 10 }, () => new Vector4(0, 0, 99, 0)), hues = Array.from({ length: 10 }, () => new V());
  const pond = new Mesh(new PlaneGeometry(70, 70).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { ...u, rings: { value: rings }, hues: { value: hues } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${glsl}uniform vec4 rings[10];uniform vec3 hues[10];varying vec3 w;
      void main(){vec3 k=vec3(0.);float far=length(w.xz-cameraPosition.xz);
        float wob=(noise(w.xz*2.2+time*.4)-.5)*.1;
        for(int i=0;i<10;i++){vec4 o=rings[i];if(o.z>5.)continue;float d=length(w.xz-o.xy)+wob,r=o.z*.58;
          for(int j=0;j<3;j++){float e=d-r+float(j)*.95;k+=hues[i]*o.w*exp(-e*e*140.)*(1.-float(j)*.3)*smoothstep(5.,3.4,o.z)*step(0.,r-float(j)*.95);}
          k+=hues[i]*o.w*exp(-d*d*1.6)*exp(-o.z*2.4)*.5;}
        vec2 q=vec2(w.x*1.4,w.z*3.4);float s=smoothstep(.13,.0,abs(noise(q+vec2(time*.3,time*.5))-noise(q*1.6-vec2(time*.35,0.))));
        k+=vec3(.42,.32,.72)*s*.16*smoothstep(26.,3.,far);
        k=(1.-exp(-k*1.1))*.72;gl_FragColor=vec4(k*smoothstep(34.,16.,far),1.);}`,
  }));
  pond.position.y = surface;
  pond.renderOrder = 2;
  scene.add(pond);
  const dust = place.motes(110, new V(12, 6, 12), { at: new V(0, 2, -4), color: 0xf0c8ff, alpha: .75, size: .03, sway: .5, speed: new V(0, .12, 0), add: true });
  const spark = place.motes(70, new V(7, 3.4, 3), { at: new V(0, 1.2, -3.6), color: 0xffe2f4, alpha: 0, size: .045, sway: .3, speed: new V(0, 1.1, 0), add: true });

  let slot = 0, quiet = 0, joy = 0, rest = 0, last = -1;
  const song: { i: number; t: number }[] = [], reply: { i: number; wait: number }[] = [];
  const ripple = (i: number, power: number) => { const o = crystals[i]; rings[slot].set(o.at.x, o.at.z, 0, power); hues[slot].copy(o.color); slot = (slot + 1) % rings.length; };
  let struck = 0;
  const play = (i: number) => {
    const o = crystals[i];
    o.lit = 1; o.sing = 1; last = i; joy = Math.min(1, joy + .16);
    ripple(i, 1.3);
    place.bell(o.freq, .075);
    place.note(o.freq, { long: 2.8, gain: .06, rise: .012 });
    song.push({ i, t: u.time.value });
    struck++;
    if (song.length > 8) song.shift();
    quiet = 0;
    reply.length = 0;
  };
  // 누른 채 옆으로 훑으면 지나는 수정이 차례로 울린다
  const sweep = (p: { x: number; y: number }) => {
    let best = -1, near = .11;
    crystals.forEach((o, i) => { hit.copy(o.at).setY(surface + o.h * .5).project(camera); const d = Math.abs(hit.x - p.x) * camera.aspect; if (d < near * 1.6 && d < near && p.y < .6) { near = d; best = i; } });
    if (best >= 0 && best !== last) play(best);
  };
  const hit = new V();
  crystals.forEach((o, i) => place.grab(o.grip, { down() { play(i); }, move(_x, _y, p) { sweep(p); }, up() { last = -1; } }));
  place.grab(null, { move(dx, dy) { kit.yaw += dx * 1.9; kit.pitch += dy * 1.7; } });
  const air = place.noise('lowpass', 260, .5), water = place.noise('bandpass', 1300, .8);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { play(i: number) { play(i); }, get reply() { return reply.length; } } });
  // 스스로 수정 셋을 차례로 두드린다
  let self = -1;
  const mark = new V();
  return {
    guide: {
      how: '수정을 두드리세요',
      verb: '수정 두드리기',
      spot: () => {
        if (place.holding || song.length || reply.length) return null;
        // 낮은 화면(휴대폰 가로)은 아래 가운데가 단추 자리라 옆의 수정을 가리킨다
        const o = crystals[innerHeight < 500 ? 1 : 3];
        return mark.copy(o.at).setY(surface + o.h * .65);
      },
      act() { place.touch(); self = 0; },
    },
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      quiet += dt;
      if (self >= 0) {
        const before = self;
        self += dt;
        [2, 4, 3].forEach((i, k) => { const at = .15 + k * .35; if (before < at && self >= at) play(i); });
        if (self > 1) self = -1;
      }
      // 마지막 막에서는 하나만 두드려도 천장이 답한다
      if (quiet > 1.7 && song.length > (kit.acted ? 0 : 2) && !place.holding) {
        kit.acted?.();
        let at = 0;
        song.forEach((s, k) => { if (k) at += Math.min(.7, Math.max(.14, s.t - song[k - 1].t)); reply.push({ i: s.i, wait: at }); });
        song.length = 0;
      }
      if (quiet > 6) song.length = 0;
      for (let k = reply.length - 1; k >= 0; k--) {
        const r = reply[k];
        r.wait -= dt;
        if (r.wait < 0) { reply.splice(k, 1); drops[r.i].lit = 1; ripple(r.i, 1.15); place.bell(crystals[r.i].freq * 2, .028); }
      }
      // 셋을 울리면 동굴이 밝은 채로 남는다
      joy = !kit.acted && struck > 2 ? ease(joy, 1, 1.2, dt) : Math.max(0, joy - dt * .07);
      const hint = rest > 1 ? Math.floor(t * 1.4) % 14 : -1;
      const beam = new V();
      crystals.forEach((o, i) => {
        o.lit = ease(o.lit, 0, .9, dt);
        o.sing = ease(o.sing, 0, 3.5, dt);
        const breath = .04 * Math.sin(t * 1.3 + i * .8) + (hint === i ? .28 * Math.sin((t * 1.4 % 1) * Math.PI) : 0);
        o.m.material.uniforms.glow.value = .1 + breath + o.lit * .85;
        o.low.material.uniforms.glow.value = .06 + breath + o.lit * .7;
        o.m.position.x = o.at.x + Math.sin(t * 70) * .008 * o.sing * kit.motion;
        o.halo.power.value = o.lit * .85 + Math.max(0, breath) * .4;
        beam.addScaledVector(o.color, o.lit);
      });
      u.lamp.value.copy(beam).multiplyScalar(.55).addScalar(.12 + joy * .25);
      for (const o of drops) { o.lit = ease(o.lit, 0, 1.1, dt); o.m.material.uniforms.glow.value = .03 + o.lit * .9 + joy * .12; o.halo.power.value = o.lit * .7; }
      for (const r of rings) r.z += dt * kit.motion;
      spark.uniforms.alpha.value = joy * .8;
      dust.uniforms.alpha.value = .5 + joy * .3;
      camera.position.set(0, 1.55, narrow ? 1.75 : .85);
      place.look([-1.25, 1.25], [-.36, .4], 62, 50, 0, kit.acted ? .03 : -.12);
      air(.04, 230 + 40 * Math.sin(t * .3));
      water(.008 + .004 * Math.sin(t * .8), 1200);
    },
    task: {
      how: '수정 세 개를 두드리세요', verb: '수정 두드리기', kind: 'tap', steps: 3,
      spot: () => {
        if (struck > 2 || self >= 0) return null;
        const o = crystals[[2, 4, 3][struck]];
        return mark.copy(o.at).setY(surface + o.h * .65);
      },
      act() { place.touch(); place.face(); self = 0; },
      far: () => Math.min(1, struck / 3),
    } satisfies Task,
    dispose: place.dispose,
  };
}
