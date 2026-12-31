import { BackSide, Group, Mesh, ShaderMaterial, SphereGeometry, Vector2, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'giant', 'dune', 'ribs', 'flag', 'twist', 'skull', 'sand'].map(n => 'bone-' + n), 'cliff-leather', 'cape-brass']);
export const load = art.load;

const gz = -.46;
/** 이야기의 장면에서 누르기 전의 모래바람: 앞의 뼈가 비쳐 보일 만큼만 덮는다 */
const THIN = .62;

/** 모래바람 속의 뼈 골짜기. 이마의 고글을 끌어내려 쓰면 렌즈 너머로 모래가 가라앉고 걸어가는 거인이 보인다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'sunset', 60), { scene, camera } = kit, { u } = place;
  const dark = place.night;
  u.haze.value.set(...(dark ? [.24, .2, .28] : place.phase === 'morning' ? [.93, .68, .4] : place.phase === 'dawn' ? [.78, .54, .46] : [.86, .5, .22]) as [number, number, number]);
  u.sunDir.value.set(.55, .6, -.2).normalize();
  if (!dark) { u.amb.value.set(.5, .4, .34); u.sun.value.set(.7, .5, .3); }
  place.dome('bone-far', { arc: 1.8, lift: .01 });
  place.ground('bone-sand', 11, 40, 85, 'k*=.86+.3*noise(vec2(w.x*.7,w.z*2.6+noise(w.xz*.5)*3.))+.12*step(.8,noise(vec2(w.x*3.,w.z*14.)));');
  for (const [name, h, x, z, s] of [['ribs', 6.4, -7.4, -11, 1], ['ribs', 5.4, 8.6, -13.5, -1], ['skull', 2.5, 3.9, -6.6, -1], ['dune', 1.6, -4.6, -6.4, 1], ['dune', 2.6, 8.5, -20, -1], ['dune', 3, -11, -24, 1], ['dune', 1.1, 1.4, -4.4, 1]] as const)
    place.stand('bone-' + name, h, new V(x, -.12, z)).scale.x *= s;
  const flags = ([[-3.5, -4.6, 2.7], [6.3, -9.6, 3]] as const).map(([x, z, h]) => place.stand('bone-flag', h, new V(x, -.08, z), { sway: .09 }));
  const twist = place.stand('bone-twist', 9, new V(14, -.3, -38), { sway: .25 }), tw = twist.scale.x;

  // 멀리 걸어가는 거인과 뒤따르는 작은 거인
  const giants = ([[17, -46, 0], [9.5, -41, 11]] as const).map(([h, z, late]) => {
    const m = place.stand('bone-giant', h, new V(0, 0, z), { sway: .02 });
    m.material.uniforms.tint.value.set(.42, .34, .36);
    return { m, h, z, late, w: m.scale.x, x: (kit.acted ? -16 : -11) - late, step: 0 };
  });
  const puffs = giants.map(g => { const p = place.glow(0xe0a860, g.h * .55, new V(), scene, .35); p.power.value = 0; return p; });

  // 모래바람: 눈앞을 덮는 껍질. 렌즈 안쪽만 걷힌다
  const storm = { lens: { value: new V(0, 1.6, 0) }, wide: { value: 1 }, worn: { value: 0 }, size: { value: new Vector2(1, 1) }, amount: { value: kit.acted ? THIN : .74 } };
  const veil = new Mesh(new SphereGeometry(8, 24, 14), new ShaderMaterial({
    uniforms: { ...u, ...storm }, side: BackSide, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 ray;varying vec4 c;void main(){ray=position;c=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=c;}',
    fragmentShader: `${glsl}uniform vec3 haze,lens;uniform float wide,worn,amount;uniform vec2 size;varying vec3 ray;varying vec4 c;
      void main(){vec3 d=normalize(ray);float a=atan(d.x,-d.z),h=d.y;
        vec2 q=vec2(a*3.+time*1.5,h*5.+a*.6);
        float n=noise(q)*.42+noise(q*vec2(2.6,3.4)+vec2(time*2.2,0.))*.3+noise(q*vec2(5.,11.)+vec2(time*4.4,0.))*.18+noise(q*vec2(9.,34.)+vec2(time*8.,0.))*.12;
        float cover=.46+n*.72-smoothstep(.1,.75,h)*.22;
        // 렌즈의 안쪽
        vec2 p=c.xy/c.w;p.x*=size.x/size.y;vec2 l=vec2((p.x-lens.x)/wide,(p.y-lens.y)/lens.z);l=pow(abs(l),vec2(2.5));
        float r=pow(l.x+l.y,.4),in_=smoothstep(1.02,.96,r);
        cover=mix(cover,(.02+.22*smoothstep(.45,.75,n))*(1.-.35*worn),in_*step(.001,lens.z));
        float k=clamp(cover*amount,0.,.97);
        vec3 col=haze*(.74+n*.55);
        col=mix(col,vec3(.98,.66,.26)*(.6+.4*haze),in_*.35);
        gl_FragColor=vec4(col,k+in_*.05);}`,
  }));
  veil.frustumCulled = false;
  veil.renderOrder = 8;
  scene.add(veil);
  const grit = place.motes(190, new V(7, 3.6, 5), { at: new V(0, 1.7, -2.6), color: 0xf3bd70, alpha: .85, size: .022, sway: .2, speed: new V(5.2, .15, .4) });

  // 고글: 넓은 한 알 렌즈를 두른 놋쇠 테와 가죽, 가죽끈
  const thin = innerWidth < innerHeight * .85, rx = thin ? .135 : .235, ry = thin ? .17 : .118;
  const goggles = new Group(), s = new Solid();
  const oval = (more: number, z: number) => Array.from({ length: 44 }, (_, i) => { const a = i / 44 * Math.PI * 2, c = Math.cos(a), k = Math.sin(a); return new V(Math.sign(c) * Math.abs(c) ** .8 * (rx + more), Math.sign(k) * Math.abs(k) ** .8 * (ry + more), z); });
  s.tube('cape-brass', oval(.004, 0), .0105, { sides: 7, closed: true, scale: 5, tint: 1.7 });
  s.tube('cliff-leather', oval(.024, .014), .02, { sides: 7, closed: true, scale: 4, tint: 1.25 });
  for (const p of oval(.003, -.004).filter((_, i) => i % 4 === 1)) s.box('cape-brass', p.x, p.y, -.008, .009, .009, .012, { scale: 6, tint: 2.1 });
  for (const k of [-1, 1]) s.box('cliff-leather', k * (rx + .17), 0, .03, .3, .07, .012, { scale: 5, tint: 1.15, turn: true });
  goggles.add(s.group(place));
  goggles.traverse(o => { if (o instanceof Mesh) { o.renderOrder = 12; o.material.transparent = true; } });
  scene.add(goggles);
  const grip = place.handle(rx * 2 + .2, ry * 2 + .14, .1);
  goggles.add(grip);
  const skins = (goggles.children[0] as Group).children.map(m => (m as Mesh<SphereGeometry, ShaderMaterial>).material.uniforms);

  let worn = 0, want = 0, held = false, rest = 0, shake = 0, sung = false;
  const at = new V();
  // 뒷산에서는 한 번 쓴 고글이 벗겨지지 않는다. 이야기의 마지막 장면도 같다
  let kept = false;
  const rim = new V();
  place.grab(grip, {
    down() { held = true; place.note(240, { to: 190, long: .08, gain: .035, wave: 'triangle' }); },
    move(_dx, dy) { want = clamp(want + dy * 2.6); },
    // 반쯤 끌면 제자리에 척 걸린다. 톡 눌러도 쓰거나 올린다
    up(tapped) { held = false; const on = tapped ? want < .5 : want > .4; want = on ? 1 : 0; if (on && kit.acted) return act(); place.note(on ? 150 : 210, { to: on ? 90 : 260, long: .12, gain: .07, wave: 'triangle' }); },
  });
  place.grab(null, { move(dx, dy) { kit.yaw += dx * 1.8; kit.pitch += dy * 1.6; }, up(tapped) { if (kit.acted && tapped) act(); } });
  const gale = place.noise('bandpass', 420, .6), hiss = place.noise('highpass', 3000, .5), low = place.noise('lowpass', 120, .8);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { wear(v: number) { want = v; }, walk(v: number) { for (const g of giants) g.x = v - g.late; } } });
  let lit = -1;
  const sparks = kit.acted ? Array.from({ length: 9 }, (_, i) => {
    const ember = place.glow(0xff903a, 1.8, new V(1.5 - i * .65, .36 + .08 * (i % 2), -6 - i * 2.2));
    ember.power.value = i ? 0 : 1;
    return ember;
  }) : [];
  function act() {
    if (lit >= 0) return;
    place.touch();
    lit = 0;
    want = 1;
    giants.forEach(g => { g.x = 3 - g.late; });
    place.note(150, { to: 90, long: .12, gain: .07, wave: 'triangle' });
  }
  return {
    guide: { how: '단추를 눌러 불씨를 이으세요', verb: '불씨 잇기', press: true, spot: () => lit < 0 ? sparks[0].position : null, act },
    update(_: number, dt: number) {
      place.update(dt);
      if (lit >= 0) {
        if (lit < 1.5 && lit + dt >= 1.5) kit.acted?.();
        lit += dt;
        sparks.forEach((o, i) => {
          const age = lit - i * .16;
          o.power.value = smooth(0, .13, age) * (1.8 + Math.sin(age * 16) * .3);
          o.position.y = .36 + .08 * (i % 2) + smooth(0, 1, age) * .45;
        });
      }
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      if (!held && want === 1 && worn > .9 && !kept) { kept = true; grip.visible = false; }
      worn = ease(worn, want, held ? 16 : 7, dt);
      const on = smooth(.55, 1, worn), wind = 1 - on * .55;

      giants.forEach((g, i) => {
        // 느린 걸음. 화면 밖으로 나가면 반대쪽에서 다시 걸어온다
        const pace = .62 + i * .12, phase = t * pace, stride = Math.max(0, Math.sin(phase * Math.PI * 2)) * 1.6;
        const halt = i === 0 ? smooth(.8, .2, Math.abs(g.x - 3)) * .8 : 0;
        g.x += stride * (1 - halt) * dt * (1 + i * .25);
        if (g.x > 34) g.x = -34;
        g.m.position.set(g.x, -.5 + Math.abs(Math.sin(phase * Math.PI)) * .02 * g.h, g.z);
        g.m.rotation.z = Math.sin(phase * Math.PI * 2) * .025;
        g.m.scale.x = g.w;
        g.m.material.uniforms.lit.value = .85 + on * .3;
        const n = Math.floor(phase + .02);
        if (n !== g.step) { g.step = n; if (Math.abs(g.x) < 26) { shake = i ? .15 : .5; puffs[i].power.value = .5; place.note(i ? 78 : 54, { to: i ? 48 : 34, long: .5, gain: (i ? .05 : .13) * (.45 + .55 * on), rise: .02 }); } }
        puffs[i].power.value = Math.max(0, puffs[i].power.value - dt * .55);
        puffs[i].position.set(g.x + g.h * .1, .6, g.z + 1);
      });
      if (on > .95 && !sung) { sung = true; [220, 262, 330, 440].forEach((f, i) => place.note(f, { long: 3.4, gain: .04, wave: 'triangle', delay: .2 + i * .26, rise: .4 })); }
      twist.position.x = 15 + Math.sin(t * .11) * 9;
      twist.scale.x = tw * (1 + .12 * Math.sin(t * 2.3));
      for (const f of flags) f.material.uniforms.sway.value = .06 + wind * .05 + .03 * Math.sin(t * 2.7);
      grit.uniforms.alpha.value = .85 * (1 - on * .75);
      grit.speed.x = 5.2 * wind;
      storm.worn.value = on;
      if (kit.acted) storm.amount.value = THIN + (1 - THIN) * smooth(0, .8, Math.max(0, lit));

      shake = Math.max(0, shake - dt * 1.6);
      camera.position.set(0, 1.62 + Math.sin(t * 38) * .006 * shake * kit.motion, narrow ? .6 : .2);
      place.look([-.75, .75], [-.3, .36], 60, 46, Math.sin(t * .7) * .006 * wind, .05);
      camera.updateMatrixWorld();
      // 고글은 머리에 붙어 다닌다. 쓰면 눈앞으로 다가와 렌즈가 넓어진다
      const reach = gz + on * .2, tall = Math.tan(camera.fov * Math.PI / 360) * -reach, wide = tall * camera.aspect;
      const lift = tall * ((kit.acted ? 1.02 : .5) - .12 * (held ? 1 : 0)), scale = narrow ? Math.min(1, wide / .175) : 1;
      at.set(0, lift * (1 - smooth(0, 1, worn)) - tall * .02 * on + (rest > 1 ? -.012 * Math.max(0, Math.sin(t * 2.4)) : 0), reach);
      const grow = scale * (1 + on * (narrow ? .02 : .2));
      goggles.position.copy(at).applyMatrix4(camera.matrixWorld);
      goggles.quaternion.copy(camera.quaternion);
      goggles.scale.setScalar(grow);
      for (const k of skins) k.lit.value = 1.15 + (rest > 1 ? .25 * Math.max(0, Math.sin(t * 2.4)) : 0);
      const f = 1 / (Math.tan(camera.fov * Math.PI / 360) * -at.z);
      storm.lens.value.set(at.x * f, at.y * f, ry * grow * f);
      storm.wide.value = rx * grow * f;
      storm.size.value.set(camera.aspect, 1);
      gale(.05 + .09 * wind + .02 * Math.sin(t * .9), 330 + 200 * wind + 90 * Math.sin(t * .6));
      hiss(.028 * wind, 3200);
      low(.05, 110);
    },
    task: {
      how: '고글을 아래로 끌어내려 쓰세요', verb: '고글 쓰기', kind: 'drag', to: [0, .3],
      spot: () => want === 1 && !held ? null : goggles.localToWorld(rim.set(0, -ry, 0)),
      act() { place.touch(); place.face(); want = 1; place.note(150, { to: 90, long: .12, gain: .07, wave: 'triangle' }); },
      far: () => kept ? 1 : worn * .95,
    } satisfies Task,
    dispose: place.dispose,
  };
}
