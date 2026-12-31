import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, Vector3 as V, type Vector2 } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'rock', 'arch', 'column', 'isle', 'rose', 'stream', 'stone'].map(n => 'white-' + n), 'grass', 'volcano-stone']);
export const load = art.load;

const curtain = -2.3, drops = 26, step = .05, speed = 4.4;

/** 폭포 뒤의 굴. 물줄기에 손을 대면 그 아래로 물이 갈라지고, 대고 있을수록 넓게 벌어져 뒤뜰이 보인다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'morning', 120), { scene, camera } = kit, { u } = place;
  const dark = place.night;
  u.sunDir.value.set(.35, .55, -.75).normalize();
  place.dome('white-far', { arc: 1.8, lift: -.02 });

  // 뒤뜰: 떠 있는 섬의 풀밭과 돌길, 장미, 허물어진 아치
  const lawn = new Solid(), edge = Array.from({ length: 29 }, (_, i) => { const a = i / 28 * Math.PI * 2; return new V(Math.cos(a) * (8.6 + Math.sin(i * 2.3) * .5 + Math.sin(i * 1.1) * .4), -.5, -9.6 + Math.sin(a) * (6.9 + Math.sin(i * 1.7) * .4)); });
  const mound = (x: number, z: number) => new V(x, -.47 + .05 * Math.sin(x * 1.3 + z * .8) + .04 * Math.sin(z * 1.9 - x), z);
  for (let i = -11; i < 11; i++) for (let j = -9; j < 9; j++) {
    const x = i * .8, z = -9.6 + j * .8;
    if (((x + .4) / 8.6) ** 2 + ((z + 10) / 6.9) ** 2 > 1.02) continue;
    lawn.quad('grass', [mound(x, z + .8), mound(x + .8, z + .8), mound(x + .8, z), mound(x, z)], [x * .4, -z * .4 - .32, x * .4 + .32, -z * .4], 1.7);
  }
  for (let i = 0; i < 28; i++) {
    const a = edge[i], b = edge[i + 1];
    lawn.quad('volcano-stone', [new V(a.x * .8, -3.4, (a.z + 9.6) * .8 - 9.6), new V(b.x * .8, -3.4, (b.z + 9.6) * .8 - 9.6), b, a], [i * .4, 0, i * .4 + .4, 1.2], 1.6, .8);
  }
  for (let i = 0; i < 7; i++) lawn.box('white-stone', Math.sin(i * 1.3) * .34 - .2, -.4, -3.6 - i * 1.02, 1.25 - i * .05, .08, .74, { scale: .7, tint: 1.25, bevel: .04, shift: i * .37 });
  lawn.quad('white-stone', [new V(-3.6, 0, -1.9), new V(3.6, 0, -1.9), new V(3.6, -.42, -3.3), new V(-3.6, -.42, -3.3)], [0, 0, 2.4, .6], 1);
  scene.add(lawn.group(place));
  const garden = [
    place.stand('white-arch', 5.4, new V(.15, -.5, -11.4)), place.stand('white-column', 3.9, new V(-3.5, -.5, -8.6)), place.stand('white-column', 3, new V(3.9, -.5, -9.8)),
    place.stand('white-column', 4.4, new V(5.8, -.5, -12.6)),
  ];
  garden[2].scale.x *= -1;
  const roses: { at: V; h: number; flip?: boolean }[] = [[-2.1, -5.2, 1.15], [2.2, -5.4, 1.3], [-1.6, -7.7, .9], [1.7, -8, 1], [-4.3, -6.4, 1.5], [4.5, -6.8, 1.5], [-5.6, -9.4, 1.6], [2.7, -11, 1.2], [-2.6, -11.4, 1.2], [6.2, -9.4, 1.4], [-3, -13.4, 1.4], [3.6, -13.8, 1.4]].map(([x, z, h], i) => ({ at: new V(x, -.55, z), h, flip: i % 2 > 0 }));
  roses.sort((a, b) => a.at.z - b.at.z);
  place.crowd('white-rose', roses, { sway: .03 });
  const isles = ([[-11, 1.2, -22, 8], [12, 2.6, -25, 9], [-20, 5, -40, 11], [3.4, 6.4, -44, 9.5], [24, 1, -42, 12]] as const).map(([x, y, z, h], i) => ({ m: place.stand('white-isle', h, new V(x, y - h * .62, z)), y: y - h * .62, i }));
  const petals = place.motes(80, new V(13, 6, 12), { at: new V(0, 2, -9), color: 0xf2a8b8, alpha: .9, size: .085, sway: .8, speed: new V(-.5, -.35, .2) });

  // 물안개에 걸리는 무지개
  const bow = { value: 0 };
  const arc = new Mesh(new PlaneGeometry(17, 8.5), new ShaderMaterial({
    uniforms: { power: bow }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float power;varying vec2 v;void main(){vec2 p=vec2(v.x*2.-1.,v.y);float r=length(p),k=(r-.78)/.17;if(k<0.||k>1.)discard;
      vec3 c=clamp(abs(mod((.8-k*.8)*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);gl_FragColor=vec4(c*power*smoothstep(0.,.3,v.y)*.34,1.);}`,
  }));
  arc.position.set(.8, 4, -15);
  arc.renderOrder = 2;
  scene.add(arc);

  // 물줄기. 손이 지나간 자리들이 물과 같은 빠르기로 떨어지며 틈이 된다
  const holes = Array.from({ length: drops }, () => new V(0, 0, 0));
  const waterU = { ...u, map: { value: place.texture('white-stream') }, holes: { value: holes }, thin: { value: 0 }, shade: { value: new V(.62, .74, .95) } };
  const w = 5.2, h = 5.2, water = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
    uniforms: waterU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: `${glsl}uniform sampler2D map;uniform vec3 holes[${drops}],shade;uniform float thin;varying vec3 p;
      void main(){
        float fall=time*${speed.toFixed(1)},gap=9.;
        float wob=(noise(vec2(p.x*7.,p.y*1.6+fall*.9))-.5)*.16+(noise(vec2(p.x*19.,p.y*4.+fall*1.6))-.5)*.07;
        for(int i=0;i<${drops};i++){vec3 o=holes[i];if(o.z>0.){vec2 q=p.xy-o.xy;q.y*=q.y>0.?.9:.5;gap=min(gap,length(q)-o.z);}}
        gap+=wob;
        vec2 a=vec2(p.x*.52,p.y*.2+fall*.115),b=vec2(p.x*.9+.37,p.y*.3+fall*.19);
        vec3 k=texture2D(map,a).rgb*.62+texture2D(map,b).rgb*.5;
        float s=dot(k,vec3(.33)),line=noise(vec2(p.x*24.,p.y*.7+fall*.6));
        // 뒤에서 드는 빛: 얇은 자리는 뒤뜰의 빛깔이 비친다
        k=mix(vec3(.4,.55,.82),vec3(.97,1.,1.),smoothstep(.5,1.05,s*.75+line*.36));
        k=mix(k,vec3(.66,.8,.74),.32*smoothstep(.55,.25,line)*smoothstep(2.6,.4,abs(p.y-1.2)));
        k*=shade;
        float lip=smoothstep(.17,.02,gap)*step(0.,gap);
        k+=lip*(.35+.65*noise(vec2(p.x*22.,p.y*6.+fall*2.)))*vec3(.8,.9,1.)*.75;
        float cover=.93-.18*smoothstep(.55,.2,line)-thin*.5*smoothstep(.75,.35,line);
        cover*=smoothstep(-.03,.05,gap);
        if(gap<0.){float drip=step(.9,noise(vec2(p.x*34.,p.y*2.4+fall*2.2)));cover=drip*.55*smoothstep(-.5,-.02,gap);k=vec3(.9,.97,1.)*shade;}
        
        if(cover<.03)discard;gl_FragColor=vec4(k,cover);
      }`,
  }));
  water.position.set(0, h / 2 - .1, curtain);
  water.renderOrder = 5;
  scene.add(water);
  const spray = place.motes(150, new V(4.2, 1.1, .8), { at: new V(0, .4, curtain + .1), color: 0xeaf6ff, alpha: .7, size: .035, sway: .25, speed: new V(0, .9, .1) });
  const fog = Array.from({ length: 5 }, (_, i) => place.glow(0xb8d2ee, 1.5, new V(-1.7 + i * .85, .05, curtain + .15), scene, .4));

  // 굴: 넝쿨 덮인 바위 문과 젖은 바닥
  const cave = new Solid(), rim = (a: number, r: number, z: number) => new V(Math.cos(a) * r * 1.12, Math.max(-.12, 1.5 + Math.sin(a) * r), z);
  for (let i = 0; i < 18; i++) {
    const a = -.35 + i / 18 * (Math.PI + .7), b = -.35 + (i + 1) / 18 * (Math.PI + .7), r = (k: number, z: number) => 2.35 + .25 * Math.sin(k * 7.3 + z * 3) + .16 * Math.sin(k * 15 + z);
    for (const [z0, z1] of [[-1.95, -.6], [-.6, 1], [1, 2.9]]) cave.quad('volcano-stone', [rim(a, r(a, z0), z0), rim(b, r(b, z0), z0), rim(b, r(b, z1) + .25, z1), rim(a, r(a, z1) + .25, z1)], [i * .3, z0 * .5, i * .3 + .3, z1 * .5], z0 < -1 ? 1.75 : 1.3);
    cave.quad('volcano-stone', [rim(b, 1.98, -1.93), rim(a, 1.98, -1.93), rim(a, 6, -1.9), rim(b, 6, -1.9)], [i * .3 + .3, 0, i * .3, 1.8], 1.2);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const l = s * 4.4 - 2.4, y = -.2 + i * .8; cave.quad('volcano-stone', [new V(l, y, -1.95), new V(l + 4.8, y, -1.95), new V(l + 4.8, y + .8, -1.95), new V(l, y + .8, -1.95)], [0, i * .4, 2.2, i * .4 + .4], 1.2); }
  for (let i = 0; i < 6; i++) cave.quad('volcano-stone', [new V(-3.4, 0, -1.9 + i * .8 + .8), new V(3.4, 0, -1.9 + i * .8 + .8), new V(3.4, 0, -1.9 + i * .8), new V(-3.4, 0, -1.9 + i * .8)], [0, i * .4, 3.2, i * .4 + .4], 1.5 - i * .1, 1.7 - i * .1);
  scene.add(cave.group(place));
  const door = place.card('white-rock', 5.85, 5.18, { flat: false });
  door.geometry = door.geometry.clone();
  door.geometry.setAttribute('paint', door.geometry.getAttribute('normal').clone());
  const paint = door.geometry.getAttribute('paint');
  for (let i = 0; i < paint.count; i++) paint.setXYZ(i, 1.45, 1.45, 1.45);
  door.position.set(0, -.16, -1.86);
  scene.add(door);
  for (const [x, z, h, s] of [[-2.05, -1.2, .85, 1], [2.15, -1.1, .95, -1]]) { const r = place.stand('white-rose', h, new V(x, -.04, z), { outside: false }); r.scale.x *= s; r.material.uniforms.lit.value = dark ? .55 : .8; }

  // 젖은 바닥에 어리는 물빛
  const wet = { gap: { value: 0 }, time: u.time, tint: { value: new V(.5, .68, .9) } };
  const shimmer = new Mesh(new PlaneGeometry(4.6, 3.6).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: wet, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${glsl}uniform float gap;uniform vec3 tint;varying vec2 v;void main(){vec2 q=v*vec2(24.,17.);q+=(vec2(noise(q*.5+time*.5),noise(q*.5-time*.4+7.))-.5)*1.2;float n=noise(q+vec2(time*.5,time*.8)),m=noise(q*1.15-vec2(time*.6,-time*.5)+3.);
      float a=smoothstep(.075,.0,abs(n-m))*smoothstep(.55,1.,v.y)*smoothstep(0.,.2,v.x)*smoothstep(1.,.8,v.x)*.42;gl_FragColor=vec4(tint*a*(.35+gap*.45),1.);}`,
  }));
  shimmer.position.set(0, .012, -.1);
  scene.add(shimmer);

  const hit = new V();
  let hx = 0, hy = 1.6, on = false, size = 0, tick = 0, wide = 0, calm = 0, idle = 0;
  const reach = (p: Vector2) => { place.reachTo(p, curtain, hit); hx = clamp(hit.x, -2.4, 2.4); hy = clamp(hit.y, .2, 4.4); };
  place.grab(null, {
    down(_at, p) { reach(p); on = true; size = Math.max(size, .16); },
    move(_x, _y, p) { const x = hx, y = hy; reach(p); size = Math.max(.24, size - Math.hypot(hx - x, hy - y) * .12); },
    up() { on = false; },
  });
  const roar = place.noise('lowpass', 900, .4), hush = place.noise('bandpass', 2600, .7), low = place.noise('lowpass', 170, .8);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { touch(x: number, y: number, s = .3) { on = true; hx = x; hy = y; size = s; }, let() { on = false; } } });
  const front = new V(0, 1.7, curtain);
  // 다 벌어진 틈은 손을 떼도 닫히지 않는다
  let chimed = false, kept = false;
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      if (kept) on = true;
      // 가만히 대고 있으면 틈이 천천히 넓어진다
      size = on ? ease(size, 1.05, .55, dt) : ease(size, 0, 5, dt);
      idle = place.touched ? 0 : idle + dt;
      tick += dt * kit.motion;
      while (tick > step) {
        tick -= step;
        for (let i = drops - 1; i > 0; i--) { holes[i].copy(holes[i - 1]); holes[i].y -= speed * step; if (holes[i].z > 0) holes[i].z += .012; }
        holes[0].set(hx, hy, on ? size : 0);
      }
      if (on) holes[0].set(hx, hy, size);
      wide = ease(wide, on ? smooth(.2, .9, size) : 0, 2.4, dt);
      calm = clamp(calm + (wide > .75 ? dt * .5 : -dt * .06));
      if (calm > .5 && !chimed) { chimed = true; [659, 784, 988, 1319].forEach((f, i) => place.note(f, { long: 2.8, gain: .035, wave: 'triangle', delay: i * .22, rise: .15 })); }
      if (chimed) kept = true;
      waterU.thin.value = calm * .8;
      bow.value = ease(bow.value, calm * (dark ? .45 : 1), 1.2, dt);
      wet.gap.value = wide;

      const bright = .82 + wide * .3;
      u.amb.value.set(.42, .47, .6).multiplyScalar(dark ? .62 : bright);
      u.sun.value.set(.55, .55, .5).multiplyScalar(dark ? .35 : bright);
      waterU.shade.value.set(.9, .96, 1.02).multiplyScalar(dark ? .5 : .97);
      if (place.phase === 'sunset') waterU.shade.value.set(1.02, .86, .84);
      if (place.phase === 'dawn') waterU.shade.value.set(.82, .82, .98);
      wet.tint.value.copy(waterU.shade.value).multiplyScalar(.6);
      for (const o of isles) o.m.position.y = o.y + Math.sin(t * .35 + o.i * 1.7) * .22;
      fog.forEach((f, i) => { f.power.value = .5 + .14 * Math.sin(t * 2.1 + i * 1.9); });
      spray.uniforms.alpha.value = .7;
      petals.speed.z = .2 + wide * .5;
      camera.position.set(0, 1.62, (narrow ? 1.9 : 1.15) - wide * .35);
      place.look([-.6, .6], [-.3, .3], 62, 46, 0, .01);
      roar(.13 - wide * .05, 820 + wide * 500);
      hush(.02 + (on ? .03 : 0), 2400 + wide * 900);
      low(.09, 160);
    },
    task: {
      how: '폭포에 손을 대고 계세요', verb: '손 대기', kind: 'hold',
      spot: () => on ? null : front,
      act() { place.touch(); place.face(); hx = 0; hy = 1.7; on = true; size = Math.max(size, .16); },
      far: () => kept ? 1 : Math.min(.95, wide * .5 + calm),
    } satisfies Task,
    dispose: place.dispose,
  };
}
