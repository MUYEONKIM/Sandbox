import {
  Group, Mesh, PlaneGeometry, Raycaster, ShaderMaterial, Vector2,
} from 'three';
import { iron, gold, Model, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { cutouts, sheet } from './city-art';
import { loadTrees, outdoors, progress } from './city-land';
import { rideSound } from './city-sound';

export const view = 'ride';
const art = sheet('river-boat', 'hull fence ring bell wall mooring row shops spire bridge trees cafe', {
  birds: 'sprites/land/cv-m-birds.png',
});
export async function load() { await Promise.all([art.load(), loadTrees()]); }

// The bank runs along both sides of a local channel. Its scale and route do not
// depend on tile coordinates, so the 2D river can change independently.
export function build(kit: Kit) {
  const { scene, camera } = kit, land = outdoors(kit);
  const { m, light, tree, rand } = land;
  const { place, dispose } = cutouts(kit, art.image);
  const audio = rideSound(), boat = new Group();
  const paint = new Model(light);
  const night = kit.night || kit.phase === 'dawn';
  scene.add(boat);
  boat.add(camera);
  const river = new Mesh(new PlaneGeometry(96, 167), new ShaderMaterial({
    uniforms: { time: { value: 0 }, dusk: { value: night ? 1 : kit.phase === 'sunset' ? 0.5 : 0 } },
    vertexShader: `varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;uniform float time,dusk;
    float noise(vec2 q){return fract(sin(dot(q,vec2(42.15,71.63)))*4375.14);}
    void main(){
      vec2 toEye=cameraPosition.xz-p.xz;
      float d=length(toEye);
      vec2 dir=toEye/max(d,.02);
      float r=sin(p.x*1.3+time)*.32+sin(p.z*.9-time)*.25;
      float fleck=noise(floor(vec2((p.x+r)*2.,p.z*13.+time*1.8)));
      vec3 water=mix(vec3(.11,.418,.64),vec3(.045,.103,.246),dusk);
      water+=vec3(.069,.071,.067)*(r+fleck);
      water+=vec3(.2,.24,.25)*step(.944,fleck)*(.85-.52*dusk);
      float side=(sign(dir.x)*23.+p.x)/(dir.x+0.0001);
      float end=(sign(dir.y)*65.+p.z)/(dir.y+0.0001);
      float travel=min(side,end);
      vec2 bank=p.xz-dir*travel;
      float pos=side<end?bank.y:bank.x;
      float shine=abs(fract((pos+r+fleck*1.6)/6.)-.5);
      float reflection=(1.-smoothstep(.02,.16,shine))*(1.-smoothstep(8.,19.,travel/max(d,.2)));
      water+=vec3(.98,.58,.23)*reflection*(.14+.86*dusk)*(.45+fleck);
      water*=.57+.43*smoothstep(2.,5.,abs(p.z));
      gl_FragColor=vec4(floor(water*45.)/45.,.79);
    }`,
    transparent: true, depthWrite: false,
  }));
  river.rotation.x = -Math.PI / 2;
  scene.add(river);
  for (const side of [-1, 1]) {
    m.box(0x6d5549, side * 28, 0.25, 0, 9, 2.1, 135, 0, false, 'stone');
    m.box(0x6d5549, 0, 0.25, side * 66, 55, 2.1, 4, 0, false, 'stone');
    for (let j = -5; j <= 5; j++) {
      if (j === 0) continue;
      const z = 12 * j, angle = -side * Math.PI / 2;
      const span = 10.1 + rand() * 4.5, center = z + rand() * 2 - 1;
      const kind = j === -2 * side ? 'spire' : j % 4 === 0 ? 'cafe' : j % 2 ? 'shops' : 'row';
      const h = kind === 'spire' ? 15 : 7.1 + rand() * 5.1;
      place(scene, kind, side * 29, h / 2 + 1.15, center, span, h, angle);
      const copy = place(scene, kind, side * 23, -h / 2, center, span, h, angle);
      copy.scale.y = -1;
      place(scene, 'wall', side * 23.45, 1.54, z, 12, 3.6, angle);
      for (let n = 0; n < 6; n++) {
        const x = side * (25.6 + rand() * 2.5);
        tree((n + j + 12) % 4, x, 1.28, z + rand() * 9 - 4.5, 3.3, 4 + rand() * 2.3);
        tree(6, side * 24.3, 1.3, z + rand() * 10 - 5, 0.9, 1.65);
      }
      for (let n = -4.5; n < 6; n += 3) {
        m.ball(0xffb75c, side * 23.35, 2.85, z + n, 0.4, true);
        if (night) for (const y of [4.9, 7]) m.box(0xffce6c, side * 28.91, y, z + n, 0.13, 1.07, 0.65, 0, true);
      }
    }
    // Broken roof lines, planted gaps and deeper setbacks at the bends.
    const bend = side > 0 ? ['shops', 'trees', 'spire', 'row', 'cafe'] : ['trees', 'row', 'cafe', 'shops', 'trees'];
    for (let j = 0; j < bend.length; j++) {
      const x = [-24.7, -13.8, -1.8, 8.8, 22.9][j] * side;
      const w = [12.6, 9.8, 12.8, 9.5, 15.2][j];
      const h = bend[j] === 'spire' ? 16 : [6.8, 10.4, 8.6, 11.1, 7.7][j];
      const facing = side > 0 ? Math.PI : 0;
      place(scene, bend[j], x, h / 2 + 1.19, side * (66 + rand() * 4), w, h, facing);
      place(scene, 'wall', 12 * (j - 2), 1.5, side * 63.9, 12.1, 3.6);
      place(scene, bend[j], x, -h / 2, side * 63, w, h, facing).scale.y = -1;
      for (let n = 0; n < 3; n++) {
        const size = 3.4 + rand() * 4;
        tree((j + n) % 4, x + w / 2 - rand() * 3, 1.28, side * (64.4 + rand()), size * 0.87, size);
      }
      for (const dx of [-3, 3]) m.ball(0xffb75c, 12 * (j - 2) + dx, 2.85, side * 63.74, 0.39, true);
    }
    place(scene, 'bridge', 0, 6.3, side * 3.06, 48, 14);
    for (let j = 0; j < 3; j++) place(scene, 'wall', 0, 8.3, side * (2.93 - j), 32, 3.8);
    m.box(0x65504a, side * 21, 2.2, 0, 7, 9, 6, 0, false, 'stone');
  }
  m.box(0x453e42, 0, 7.9, 0, 44, 3.3, 6, 0, false, 'stone');
  for (let i = -3; i <= 3; i++) m.box(0x6b4c36, 0, 6.18, i * 0.97, 39, 0.31, 0.3, 0, false, 'wood');
  land.finish();

  // The deck, trim and the bell travel in the same frame of reference.
  paint.box(0x956133, 0, 0.32, 0, 4.8, 0.18, 4.42, 0, false, 'wood');
  const panels: ReturnType<typeof place>[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4;
    const x = Math.sin(a), z = -Math.cos(a);
    panels.push(place(boat, 'hull', x * 2.15, 0.66, z * 2.04, 4.47, 0.75, -a));
    panels.push(place(boat, 'fence', x * 2.16, 1.12, z * 2.05, 4.48, 0.79, -a));
    paint.box(0x833f21, x * 2.15, 1.54, z * 2.05, 4.52, 0.096, 0.14, -a, false, 'wood');
    paint.box(gold, x * 2.15, 1.485, z * 2.05, 4.52, 0.036, 0.13, -a);
  }
  panels.push(place(boat, 'ring', -1.36, 1.09, -1.92, 0.84));
  panels.push(place(boat, 'mooring', -1.81, 0.76, -1.3, 0.88));
  const rig = new Group();
  boat.add(paint.group(), rig);
  paint.post(iron, 0.39, 1.88, -1.93, 0.062, 2.88);
  for (const h of [0.55, 1.53, 2.68, 3.18]) {
    paint.post(0x743d19, 0.39, h, -1.93, 0.088, 0.084);
    paint.post(gold, 0.39, h, -1.93, 0.094, 0.048);
  }
  paint.box(gold, 0.12, 3.21, -1.93, 0.65, 0.056, 0.08);
  rig.add(paint.group());
  const bell = place(rig, 'bell', 0, 2.38, -1.9, 0.56, 1.69);
  bell.name = 'bell';
  panels.push(bell);
  const birds = Array.from({ length: 7 }, () => place(boat, 'birds', 0, 0, 0, 1.39));
  const canvas = kit.layer.querySelector('canvas')!;
  const ray = new Raycaster(), pointer = new Vector2();
  let drag: number | undefined, pull = 0, y = 0, since = 8;
  function press(e: PointerEvent) {
    if (drag !== undefined) return;
    pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    ray.setFromCamera(pointer, camera);
    if (!ray.intersectObject(bell).length) return;
    e.stopImmediatePropagation();
    canvas.setPointerCapture(e.pointerId);
    drag = e.pointerId;
    y = e.clientY;
    pull = 0.06;
    if (since > 0.48) {
      audio.horn(Math.abs(boat.position.z) < 7);
      since = 0;
    }
  }
  function move(e: PointerEvent) {
    if (e.pointerId === drag) pull = Math.max(0.06, Math.min(0.41, (e.clientY - y) * 0.005));
  }
  function release(e: PointerEvent) {
    if (e.pointerId === drag) drag = undefined;
  }
  canvas.addEventListener('pointerdown', press, true);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('lostpointercapture', release);
  const base = bell.material.color.clone(), sun = light.uniforms.sun.value.clone();
  return {
    update(_t: number, dt: number) {
      const t = progress(kit), a = t * tau, time = t * 120;
      boat.position.set(8.4 * Math.sin(a), 0.037 * Math.sin(time * 1.8), 48 * Math.cos(a));
      const yaw = Math.atan2(-8.4 * Math.cos(a), 48 * Math.sin(a));
      boat.rotation.set(0, yaw, 0.01 * Math.sin(time * 1.72) * kit.motion, 'YXZ');
      const shade = Math.max(0, Math.min(1, (6 - Math.abs(boat.position.z)) / 3));
      for (const p of panels) p.material.color.copy(base).multiplyScalar(1 - shade * 0.65);
      light.uniforms.fog.value = 1 - shade * 0.52;
      light.uniforms.sun.value.copy(sun).multiplyScalar(1 - shade * 0.82);
      camera.position.y = 2.12;
      camera.rotation.set(kit.pitch - 0.108, kit.yaw, 0, 'YXZ');
      rig.position.x = Math.min(1.19, camera.aspect * 0.78);
      if (drag === undefined) pull *= Math.exp(-dt * 11);
      bell.position.y = 2.38 - pull;
      bell.rotation.z = 0.025 * Math.sin(time * 2) + Math.sin(since * 12) * 0.37 * Math.exp(-since * 2);
      river.material.uniforms.time.value = time;
      audio.air(0.097 + shade * 0.04, 530 - shade * 250 + Math.sin(time * 2) * 75);
      since += dt;
      for (let i = 0; i < birds.length; i++) {
        const bird = birds[i];
        bird.visible = since < 5;
        if (!bird.visible) continue;
        bird.position.set((i - 3) * (0.83 + since * 1.4), 0.38 + since * (2.65 + i * 0.28), -6 - 0.78 * i - since * 1.4);
        bird.scale.y = Math.sin(since * 14 + i) * 0.74;
      }
    },
    pause: audio.stop,
    dispose() {
      canvas.removeEventListener('pointerdown', press, true);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('lostpointercapture', release);
      audio.stop();
      dispose();
      land.dispose();
    },
  };
}
