import {
  AdditiveBlending, BufferGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, Mesh, Quaternion, ShaderMaterial, Vector2, Vector3 as V,
} from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', ['far', 'ring', 'turtle', 'swim0', 'swim1', 'red', 'fan', 'arch', 'gate', 'fish', 'dial', 'face', 'plate', 'lever',
  'brass', 'sand', 'reef', 'bench', 'stone'].map(n => 'coral-' + n));
export const load = art.load;

const levels = [0, -15, -30], bed = -35.5, count = 190;

/** 놋쇠 잠수종의 둥근 창. 유리에 댄 손가락을 물고기 떼가 따라 돌고, 손잡이를 누르면 더 깊이 내려간다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'morning', 26), { scene, camera } = kit, { u } = place, rand = seed(53);
  const own = u.tone.value.clone();
  u.sat.value = 1.05;
  u.sunDir.value.set(.2, .95, .25).normalize();
  u.sun.value.set(.62, .8, .74);
  u.amb.value.set(.42, .52, .62);
  if (place.night) { u.sun.value.multiplyScalar(.5); u.amb.value.multiplyScalar(.75); }
  u.thick.value = .93;
  const sky = place.dome('coral-far', { arc: 2.1 });
  sky.stars.value = 0;
  const floor = place.ground('coral-sand', 9, 55, 90, 'float q=noise(w.xz*1.1+time*.4)+noise(w.xz*1.7-time*.3);k*=.72+.5*smoothstep(.8,1.3,q);');
  floor.mesh.position.y = bed;

  // 암초의 벽과 단
  const reef = new Solid(), ledges: V[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const z = -8 - i * 2.7 - rand() * 2, x = s * (5.4 + i * .8 + rand() * 2), top = [-1.4, .6, -12, -2.4, -17, -9, 1.5, -22, -6][i] - (s > 0 ? 1.1 : 0) + rand() * 1.4, w = 5 + rand() * 3;
    const lean = () => new Quaternion().setFromEuler(new Euler((rand() - .5) * .16, (rand() - .5) * 1.1, (rand() - .5) * .14));
    reef.box('coral-reef', x + s * 1.4, (top + bed) / 2, z, w, top - bed, 4 + rand() * 2, { scale: .15, bevel: .9, tint: 1 + rand() * .25, q: lean() });
    ledges.push(new V(x, top, z + 1.5));
    for (let k = 0; k < 4; k++) {
      const y = top - 5 - k * 6 - rand() * 3;
      if (y < bed + 1) break;
      const ww = 2.6 + rand() * 2;
      reef.box('coral-reef', x - s * (w * .3 + rand()), y - 1, z + 2.2, ww, 2 + rand() * 1.4, 2.6, { scale: .17, bevel: .6, tint: 1.2, q: lean() });
      ledges.push(new V(x - s * w * .3, y, z + 3));
    }
  }
  for (const [x, z, h] of [[-4.6, -21, 12], [4.7, -21.5, 9.5], [-9, -24, 7], [9.5, -23, 13]]) {
    reef.box('coral-stone', x, bed + h / 2, z, 2, h, 2, { scale: .2, bevel: .2 });
    reef.box('coral-stone', x, bed + h, z, 2.7, .7, 2.7, { scale: .2, bevel: .15, tint: 1.15 });
  }
  // 창 바로 앞의 선반. 처음 깊이에서 아래쪽을 채운다
  for (const [x, y, w] of [[-3.1, -2.3, 3.4], [3.3, -2.7, 3.2], [-.6, -4.6, 3]]) {
    reef.box('coral-reef', x, y - 1.1, -7.4, w, 2.2, 2.4, { scale: .2, bevel: .7, tint: 1.3 });
    ledges.push(new V(x - .5, y, -6.9), new V(x + .7, y - .1, -6.5));
  }
  for (let i = 0; i < 3; i++) reef.box('coral-stone', 0, bed + .3 + i * .45, -17.2 - i * .9, 9 - i * 1.4, .9, 1.6, { scale: .2, bevel: .12, tint: 1.1 });
  scene.add(reef.group(place, { 'coral-reef': { outside: true }, 'coral-stone': { outside: true } }));
  ledges.forEach((p, i) => {
    if (i % 3 === 2 && p.z < -22) return;
    const h = 1.9 + rand() * 1.8;
    if (p.z > -17) place.stand(i % 2 ? 'coral-fan' : 'coral-red', h * .7, p.clone().add(new V(p.x > 0 ? -1.5 : 1.5, -.5, .9)), { sway: .05 });
    place.stand(i % 2 ? 'coral-red' : 'coral-fan', h, p.clone().add(new V((rand() - .5) * 1.4, -.12, .3)), { sway: .05 });
  });
  for (let i = 0; i < 9; i++) place.stand(i % 2 ? 'coral-red' : 'coral-fan', 1.6 + rand() * 1.6, new V((i % 2 ? 1 : -1) * (3 + rand() * 4), bed - .1, -9 - rand() * 7), { sway: .05 });
  place.stand('coral-arch', 9, new V(-2.6, -21.5, -21)).rotation.y = .25;
  place.stand('coral-arch', 7, new V(5.4, -8, -25)).rotation.y = -.3;
  const gate = place.stand('coral-gate', 11.5, new V(0, bed + 1.2, -19.5));

  // 물낯에서 내려오는 빛기둥
  const strips: number[] = [];
  for (let i = 0; i < 9; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) strips.push(i, a, b);
  const beams = new BufferGeometry();
  beams.setAttribute('position', new Float32BufferAttribute(strips, 3));
  const shine = { time: u.time, power: { value: 1 }, eye: { value: 0 } };
  const rays = new Mesh(beams, new ShaderMaterial({
    uniforms: shine, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `uniform float eye;varying vec2 v;varying float id;
      void main(){id=position.x;v=position.yz;float w=1.2+mod(id*1.7,2.3);
        vec3 p=vec3((id-4.)*3.3+position.y*w*(1.+position.z*.7)-position.z*5.,eye+13.-position.z*24.,-9.-mod(id*3.7,9.));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `${glsl}uniform float power;varying vec2 v;varying float id;
      void main(){float a=sin(v.x*3.1416);a*=a*(1.-v.y)*(.35+.65*noise(vec2(id*7.+v.x*2.,time*.35)));
        gl_FragColor=vec4(vec3(.55,.95,.9)*a*.36*power,1.);}`,
  }));
  rays.frustumCulled = false;
  rays.renderOrder = 6;
  scene.add(rays);

  // 물고기 떼: 앞선 자리들을 늦게 따라가며 돈다
  const fishPos: number[] = [], fishUv: number[] = [], own4: number[] = [];
  for (let i = 0; i < count; i++) {
    const cell = i % 3 ? 6 + i % 6 : i % 6, cx = cell % 3, cy = 3 - Math.floor(cell / 3), k = [rand(), rand(), rand(), rand()];
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      fishPos.push(a - .5, b - .5, 0);
      fishUv.push((cx + .03 + a * .94) / 3, (cy + .04 + b * .92) / 4);
      own4.push(...k);
    }
  }
  const school = new BufferGeometry();
  school.setAttribute('position', new Float32BufferAttribute(fishPos, 3));
  school.setAttribute('uv', new Float32BufferAttribute(fishUv, 2));
  school.setAttribute('own', new Float32BufferAttribute(own4, 4));
  const trail = Array.from({ length: 8 }, () => new V(2, 0, -8));
  const fishU = { time: u.time, tone: u.tone, sat: u.sat, haze: u.haze, map: { value: place.texture('coral-fish') }, trail: { value: trail }, wide: { value: 1 }, whirl: { value: 0 }, reach: u.reach };
  const fish = new Mesh(school, new ShaderMaterial({
    uniforms: fishU, side: DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec4 own;uniform vec3 trail[8];uniform float time,wide,whirl;varying vec2 v;varying float d;
      vec3 at(float back){
        float lag=own.x*6.+back*4.;int i=int(min(6.,lag));vec3 c=mix(trail[i],trail[i+1],clamp(lag-float(i),0.,1.));
        float a=own.y*6.2832+whirl*(.75+own.z*.5)-back*1.5;float r=(.55+own.w*1.25)*wide;
        return c+vec3(cos(a)*r*1.25,sin(a)*r*.62+(own.z-.5)*1.1+.12*sin(time*2.+own.x*30.),sin(a)*r*.95+(own.x-.5)*1.4);
      }
      void main(){
        v=uv;vec3 p=at(0.),dir=normalize(p-at(.14)+vec3(.0001,0.,0.));dir.y*=.6;dir=normalize(dir);
        vec3 up=normalize(vec3(0.,1.,0.)-dir*dir.y),side=cross(dir,up);
        float s=.36+own.w*.2;
        p+=dir*position.x*s+up*position.y*s*.62+side*sin(time*13.+own.x*40.+position.x*4.)*.045*(.5-position.x);
        d=length(p-cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `${glsl}uniform sampler2D map;uniform vec3 haze;uniform float reach;varying vec2 v;varying float d;
      void main(){vec4 t=cut(map,v);t.a=edgeOf(t.a,.5);if(t.a<=0.)discard;gl_FragColor=vec4(mix(grade(t.rgb*1.1),haze,.7*(1.-exp(-d/reach))),t.a);}`,
  }));
  fish.frustumCulled = false;
  scene.add(fish);

  // 거북
  const turtle = new Group(), poses = ['coral-turtle', 'coral-swim0', 'coral-swim1'].map((n, i) => {
    const image = art.image(n), h = i ? 1.7 : 1.25, c = place.card(n, h * image.width / image.height, h, { middle: true, glow: place.night ? .32 : .06 });
    turtle.add(c);
    return c;
  });
  turtle.visible = false;
  scene.add(turtle);

  // 잠수종: 통 모양의 놋쇠 벽
  const bell = new Group(), hull = new Solid();
  scene.add(bell);
  hull.at.makeRotationX(-Math.PI / 2);
  hull.lathe('coral-brass', [[.88, 1.16], [.9, 1.18], [1.06, 1.18], [1.5, 1.1], [1.72, .75], [1.78, 0], [1.7, -1.1]], { seg: 26, around: 7, up: 1.15, tint: 1.05, smoothTint: i => [1.4, 1.4, 1, .95, .8, .6][i] });
  hull.lathe('coral-brass', [[.9, 1.5], [.86, 1.3], [.9, 1.16]], { seg: 30, around: 9, tint: 1.3 });
  hull.at.identity();
  hull.box('coral-bench', 0, -1.36, .1, 2.4, .12, .8, { scale: 1 });
  bell.add(hull.group(place, { 'coral-brass': { glow: .08 } }));
  const iron = { outside: false, middle: true };
  const add = (name: string, w: number, h: number, x: number, y: number, z: number, into: Group = bell) => { const c = place.card(name, w, h, iron); c.position.set(x, y, z); into.add(c); return c; };
  const ring = art.image('coral-ring');
  add('coral-ring', 2.42, 2.42 * ring.height / ring.width, 0, 0, -1.12);
  const box = new Group(), gauge = new Group();
  bell.add(box, gauge);
  add('coral-plate', .3, .47, 0, 0, 0, box);
  const arm = new Group();
  arm.position.set(0, -.05, .04);
  box.add(arm);
  const lever = add('coral-lever', .13, .44, 0, .2, 0, arm);
  const knob = place.handle(.55, .85, .3);
  box.add(knob);
  add('coral-dial', .46, .54, 0, 0, 0, gauge);
  const face = add('coral-face', .3, .3, 0, 0, .012, gauge);
  // 유리에 비친 빛
  const glint = new Mesh(poses[0].geometry, new ShaderMaterial({
    uniforms: { time: u.time }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;void main(){float r=length(v),a=atan(v.y,v.x);
      float k=smoothstep(.83,.86,r)*smoothstep(.95,.92,r)*smoothstep(.55,.35,abs(a-2.35))+smoothstep(.72,.74,r)*smoothstep(.79,.77,r)*smoothstep(.2,.1,abs(a-2.5))+.5*smoothstep(.86,.88,r)*smoothstep(.94,.92,r)*smoothstep(.35,.2,abs(a+.75));
      k+=.12*pow(r,6.)*step(r,.97);gl_FragColor=vec4(vec3(.7,1.,1.)*k*.42,1.);}`,
  }));
  glint.scale.set(1.94, 1.94, 1);
  glint.position.z = -1.2;
  bell.add(glint);

  const bubbles = place.motes(70, new V(9, 11, 7), { color: 0xcffcff, alpha: .55, size: .1, sway: .5, speed: new V(0, 1.1, 0) });
  const plankton = place.motes(150, new V(12, 9, 10), { color: place.night ? 0x8affea : 0xd9fff2, alpha: place.night ? .9 : .45, size: .035, sway: .6, speed: new V(.12, -.05, 0), add: place.night === 1 });

  let level = 0, depth = 0, pressed = 0, finger: Vector2 | undefined, calm = 0, visit = .001, first = true, gaze = 0, leaving = 0, whirl = 0, stroke = 0, tick = 0, sink = 0, blip = 1, met = false;
  // 거북은 내려가기 시작하면 따라온다
  let dived = !!kit.acted;
  if (!dived) visit = 0;
  let shown = false;
  const palm = new V();
  const goal = new V(1, 0, -7), at = new V(1, 0, -7), dir = new V(), pos = new V();
  place.grab(knob, {
    down() {
      if (Math.abs(levels[level] - depth) > 3) return;
      level = (level + 1) % 3;
      pressed = 1;
      calm = 0;
      place.note(190, { to: 90, long: .22, gain: .14, wave: 'square' });
      place.bell(220, .05, .1);
    },
  });
  const touch = (p: Vector2) => { finger = p; if (!first && visit > 0 && leaving === 0 && visit < .45) leaving = .001; };
  place.grab(null, {
    down(_at, p) { calm = 0; touch(p); place.note(700, { to: 980, long: .09, gain: .03 }); },
    move(_x, _y, p) { calm = 0; touch(p); },
    up() { finger = undefined; },
  });
  const sea = place.noise('lowpass', 210, .5), gush = place.noise('bandpass', 620, .9);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { set(v: number, turtleAt = 0) { level = v; depth = levels[v]; calm = 9; visit = turtleAt; } } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, before = depth;
      const gap = levels[level] - depth, top = level === 0 ? 5 : 3.1;
      sink = ease(sink, clamp(gap * .8, -top, top), 1.6, dt);
      depth += sink * dt;
      if (Math.abs(gap) < .02 && Math.abs(sink) < .05) { depth = levels[level]; sink = 0; }
      const low = clamp(-depth / 30), roll = Math.sin(t * .5) * .012 * kit.motion;
      const y = depth + Math.sin(t * .7) * .06 * kit.motion;
      // 깊을수록 푸르고 어두워진다
      u.tone.value.copy(own).multiply(dir.set(1 - low * .42, 1 - low * .24, 1 - low * .1));
      u.haze.value.set(.1 - low * .06, .55 - low * .3, .74 - low * .24).multiply(own);
      sky.lift.value = .1 - low * .34;
      shine.power.value = (1 - low * .8) * (place.night ? .35 : 1);
      shine.eye.value = y;
      bell.position.y = y;
      bell.rotation.z = roll;
      floor.mesh.visible = depth < -9;
      (bubbles.uniforms.at.value as V).set(0, y, -5);
      bubbles.uniforms.alpha.value = .5 + .4 * smooth(.3, 2, Math.abs(sink));
      bubbles.speed.y = 1.1 - sink * .9;
      (plankton.uniforms.at.value as V).set(0, y, -5.5);

      const tall = camera.aspect < 1.25;
      box.position.set(tall ? .36 : 1.13, tall ? -1.2 : -.5, tall ? -1.02 : -.92);
      gauge.position.set(tall ? -.36 : 1.13, tall ? -1.2 : .52, tall ? -1.02 : -.92);
      box.rotation.y = gauge.rotation.y = tall ? 0 : -.3;
      box.rotation.x = gauge.rotation.x = tall ? -.35 : 0;
      pressed = Math.max(0, pressed - dt * .85);
      arm.rotation.z = -.75 * Math.sin(Math.min(1, pressed * 1.4) * Math.PI) - .1;
      const ready = Math.abs(gap) < .5;
      lever.material.uniforms.rim.value = ready ? .45 + .45 * Math.sin(t * 2.6) : 0;
      face.rotation.z = -low * 2.5 + Math.sin(t * 3) * .01;

      // 손가락이 가리키는 물속의 한 점을 떼가 돈다
      camera.position.set(0, y, tall ? .62 : .46);
      const p = finger;
      kit.yaw = ease(kit.yaw, p ? -p.x * .2 : Math.sin(t * .21) * .03, 2, dt);
      kit.pitch = ease(kit.pitch, p ? p.y * .13 : 0, 2, dt);
      place.look([-.4, .4], [-.3, .3], tall ? 84 : 66, 56, 0, 0, roll);
      if (p) {
        dir.set(p.x, p.y, .5).unproject(camera).sub(camera.position).normalize();
        goal.copy(camera.position).addScaledVector(dir, 6.4 / Math.max(.6, -dir.z));
      } else goal.set(Math.sin(t * .33) * 3.6, y + Math.sin(t * .47) * 1.3 + .3, -8.4 + Math.cos(t * .33) * 2.2);
      const pace = p ? 3.1 : 1.1;
      at.x = ease(at.x, goal.x, pace, dt); at.y = ease(at.y, goal.y, pace, dt); at.z = ease(at.z, goal.z, pace, dt);
      tick += dt;
      while (tick > .09) { tick -= .09; for (let i = 7; i > 0; i--) trail[i].copy(trail[i - 1]); }
      trail[0].copy(at);
      whirl += dt * (p ? 2.3 : 1.25);
      fishU.whirl.value = whirl;
      fishU.wide.value = ease(fishU.wide.value, p ? .82 : 1.25, 2, dt);

      // 가만히 있으면 거북이 다가와 들여다본다
      calm += finger ? 0 : dt;
      if (!dived && level) { dived = true; visit = .001; }
      if (dived && calm > 4.5 && ready && !visit) { visit = .001; leaving = 0; met = false; }
      if (visit) {
        // 첫 방문에는 잠수종을 따라와 결과 글이 뜰 때까지 창 앞에 머문다.
        visit = Math.min(1, visit + dt / (first ? 4 : 7));
        if (visit >= 1) gaze += dt;
        if (!leaving && (first ? gaze > 12 : gaze > 9 || !ready)) leaving = .001;
        if (leaving) leaving += dt / 6;
        const come = smooth(0, 1, visit), go = leaving ? smooth(0, 1, leaving) : 0;
        const front = visit > .8 && !leaving;
        pos.set(-8.5 + 8.5 * come, y - 1.2 + 1.12 * come, -12 + 9.1 * come);
        if (go) pos.lerp(dir.set(9, y + 1.6, -11), go);
        pos.y += Math.sin(t * 1.1) * .07;
        turtle.position.copy(pos);
        turtle.visible = true;
        stroke += dt * (front ? .5 : 1.15);
        poses[0].visible = front;
        poses[1].visible = !front && Math.sin(stroke * 3.1) > 0;
        poses[2].visible = !front && !poses[1].visible;
        turtle.rotation.z = front ? Math.sin(t * .8) * .1 : .1 - .16 * come + Math.sin(stroke * 3.1) * .04;
        turtle.scale.setScalar(front ? 1 + .12 * smooth(.8, 1, visit) : 1);
        if (front && ready) shown = true;
        if (front && !met) { met = true; place.note(260, { to: 330, long: .5, gain: .06, rise: .1 }); place.note(330, { to: 300, long: .6, gain: .05, delay: .45, rise: .1 }); }
        if (leaving >= 1) { first = false; visit = leaving = gaze = 0; calm = 0; turtle.visible = false; }
      }
      gate.material.uniforms.lit.value = 1 + .16 * smooth(.8, 1, low) * (1 + Math.sin(t * .8) * .4);

      blip -= dt;
      if (blip < 0) { blip = .5 + rand() * 2.4; if (place.touched) place.note(380 + rand() * 500, { to: 900 + rand() * 700, long: .07, gain: .018 }); }
      sea(.085, 190 - low * 70 + 30 * Math.sin(t * .4));
      gush(clamp(Math.abs(depth - before) / Math.max(dt, .001) * .014, 0, .05));
    },
    task: {
      how: '손잡이를 눌러 더 깊이 내려가세요', verb: '내려가기', kind: 'tap',
      spot: () => level ? null : box.localToWorld(palm.set(0, .22, 0)),
      act() { place.touch(); level = 1; pressed = 1; calm = 0; place.note(190, { to: 90, long: .22, gain: .14, wave: 'square' }); },
      far: () => shown ? 1 : level ? Math.min(.95, .1 + .4 * visit + .4 * clamp(depth / levels[1])) : 0,
    } satisfies Task,
    dispose: place.dispose,
  };
}
