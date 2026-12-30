import { CircleGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial } from 'three';
import { SNOW } from '../../game/season';
import { canvas, surfaces } from '../kit/art';
import { gritMap, RIPPLE } from '../kit/clear';
import { tau } from '../kit/model';
import type { Kit } from '../viewer';
import { draw, panel } from './arts';
import { cutouts, sheet } from './city-art';
import { loadTrees, outdoors, progress } from './city-land';
import { make } from './fair-swan';
import { loadMachine } from './paintwork';
import { pond } from './pond';

export const view = 'ride';
const art = sheet('park-swan', 'dome kiosk boathouse lilies gate clock reeds fountain');
const machine = loadMachine('swan', 'floors', 'fittings');
export async function load() { await Promise.all([art.load(), loadTrees(), machine()]); }

export function build(kit: Kit) {
  const { scene, camera } = kit;
  const land = outdoors(kit), { m, light, tree, rand } = land;
  const { place, dispose } = cutouts(kit, art.image);
  const sheets = surfaces(light);
  const ground = canvas(1024, 1024);
  ground.scale(20, 20);
  ground.fillStyle = SNOW ? '#e1e7e5' : '#91a859';
  ground.fillRect(0, 0, 51.2, 51.2);
  for (let i = 0; i < 8400; i++) {
    ground.fillStyle = i % 3 ? '#ffffff55' : '#48506a26';
    ground.fillRect(rand() * 51, rand() * 51, 0.06 + rand() * 0.27, 0.08);
  }
  pond(ground, 25.6, 25.6, 15.5, rand, kit.night);
  // Connect the shared boat landing to the park promenade.
  for (let i = 0; i < 42; i++) {
    const z = 1.16 + i * 0.38;
    m.box(i % 2 ? 0x985133 : 0xad6944, 0, 0.21, z, 2.4, 0.24, 0.37, 0, false, 'wood');
    if (i % 6 === 0) for (const side of [-1, 1]) {
      const x = side * 1.16;
      m.post(0x794229, x, 0.47, z, 0.14, 1.22);
      m.post(0xe6a449, x, 0.91, z, 0.16, 0.067);
      m.post(0xe6a449, x, 1.08, z, 0.18, 0.06);
      if (i < 36) m.box(0x945329, x, 0.96, z + 1.14, 0.1, 0.08, 2.28, 0, false, 'wood');
    }
  }
  const plane = new Mesh(new PlaneGeometry(51.2, 51.2), sheets.surface(ground));
  plane.rotation.x = -Math.PI / 2;
  scene.add(plane);
  const dusk = kit.night || kit.phase === 'dawn' ? 1 : kit.phase === 'sunset' ? 0.5 : 0;
  const water = new Mesh(new CircleGeometry(15.4, 96), new ShaderMaterial({
    uniforms: { grit: { value: gritMap() }, time: { value: 0 }, dusk: { value: dusk } },
    vertexShader: `varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;uniform float time,dusk;
    ${RIPPLE}
    void main(){
      float r=length(p.xz);
      vec2 wave=ripples(p.xz*1.5,time);
      vec3 c=mix(vec3(.15,.5,.55),vec3(.06,.17,.31),dusk)*(.84+.32*wave.x);
      c+=vec3(.2,.26,.25)*wave.y*(1.-.45*dusk);
      // The lamps around the pond stretch over the water after dusk.
      float a=fract(atan(p.x,p.z)*1.9099+.5+.05*(wave.x-.5))-.5;
      c+=vec3(1.,.66,.28)*dusk*(1.-smoothstep(.02,.13,abs(a)))*smoothstep(7.,14.,r)*(.25+wave.x*.5);
      c*=1.-.35*smoothstep(14.6,15.4,r);
      gl_FragColor=vec4(c,1.);
    }`,
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.015;
  scene.add(water);
  for (let i = 0; i < 240; i++) {
    const a = rand() * tau, r = 21 + rand() * 12, h = 3.2 + rand() * 7;
    const x = r * Math.sin(a), z = r * Math.cos(a);
    ground.fillStyle = '#314a673d';
    ground.beginPath();
    ground.ellipse(x + 25.6 - 0.1 * h, z + 25.6, 0.42 * h, 0.17 * h, -0.27, 0, tau);
    ground.fill();
    tree(i % 4, x, 0, z, h, h);
  }
  // Round flowering shrubs look the same from every side, so they also hide the feet of the flat cutouts.
  let kind = 0;
  const shrub = (x: number, z: number, size: number) => tree(8 + kind++ % 4, x, -0.05, z, size, size * 0.94);
  for (let n = 0; n < 48; n++) {
    const a = n * tau / 48, x = Math.sin(a), z = Math.cos(a);
    // Every eighth step faces a building or the pier, so it stays open.
    if (n % 8 === 0) continue;
    if (n % 4 === 2) {
      const u = x * 16.7, v = z * 16.7;
      m.post(0x284740, u, 1.3, v, 0.11, 2.6);
      m.post(0x223a3b, u, 0.25, v, 0.34, 0.5);
      for (const y of [0.52, 2.36, 2.9]) m.post(0xd58b37, u, y, v, 0.3, 0.07);
      m.box(0xffcc73, u, 2.63, v, 0.28, 0.44, 0.28, a, kit.night);
      m.post(0x223a3b, u, 3.05, v, 0.54, 0.28, true);
    } else {
      if (n % 3 === 0) tree(4 + (n % 2), x * 17.2, 0, z * 17.2, 0.85, 1.6);
      else for (let i = -1; i <= 1; i++) {
        const b = a + i * 0.045, r = 17.2 + (i ? 0 : 0.35);
        shrub(Math.sin(b) * r, Math.cos(b) * r, 0.9 + rand() * 0.35);
      }
    }
    if (n % 3 === 0) place(scene, 'reeds', x * 14.9, 0.37, z * 14.9, 1.36, 0.79, a);
    if (n % 5 === 1) place(scene, 'lilies', x * 11.7, 0.14, z * 11.7, 1.4, 0.35, a);
  }
  for (const [i, name] of ['dome', 'gate', 'clock', 'kiosk', 'boathouse', 'fountain'].entries()) {
    const a = tau * i / 6;
    const w = [6.8, 3, 4.6, 5.2, 5.4, 5.3][i];
    const artImage = art.image(name);
    const h = w * artImage.height / artImage.width;
    const x = 18.7 * Math.sin(a), z = 18.7 * Math.cos(a);
    place(scene, name, x, h / 2 - 0.09, z, w, h, a);
    ground.fillStyle = '#48546955';
    ground.beginPath();
    ground.ellipse(x + 25.6, z + 25.6, w * 0.54, w * 0.18, -a, 0, tau);
    ground.fill();
    // The clock and the fountain were drawn from above. A hedge covers their lower rims.
    const low = name === 'clock' || name === 'fountain';
    const count = low ? 9 : 4;
    for (let j = 0; j < count; j++) {
      const s = low ? (j / (count - 1) - 0.5) * (w + 0.5) : (j < 2 ? -1 : 1) * (w / 2 + (j % 2) * 0.75);
      const r = 18.2 - (j % 2) * 0.3;
      shrub(r * Math.sin(a) + s * Math.cos(a), r * Math.cos(a) - s * Math.sin(a), low ? 1.45 : 1.05);
    }
  }
  land.finish();
  const wake = panel(draw(576, 384, c => {
    c.scale(4, 4);
    c.fillStyle = '#0c455c90';
    c.beginPath();
    c.ellipse(72, 48, 44, 21, 0, 0, tau);
    c.fill();
    for (let i = 0; i < 85; i++) {
      const a = rand() * tau, r = 0.66 + rand() * 0.34;
      c.fillStyle = i % 3 ? '#9fe2d7ad' : '#f0ffffdb';
      c.beginPath();
      c.ellipse(72 + 65 * Math.cos(a) * r, 48 + 39 * Math.sin(a) * r, 1.5 + rand() * 3.5, 0.8, 0, 0, tau);
      c.fill();
    }
  }), 2.8, 1.63);
  wake.material.transparent = true;
  wake.material.alphaToCoverage = false;
  wake.material.alphaTest = 0;
  wake.material.depthWrite = false;
  wake.rotation.x = -Math.PI / 2;
  const helm = new Group();
  const ride = make(light, helm);
  helm.name = 'helm';
  scene.add(ride.back, ride.front, ride.moving);
  const ripples = ride.boats.map((_, i) => i ? wake.clone() : wake);
  scene.add(...ripples);
  ride.seat.add(camera);
  const target = new Mesh(new PlaneGeometry(1, 0.75), new MeshBasicMaterial({ visible: false }));
  target.position.set(0, 0.96, -0.22);
  ride.moving.add(target);
  let steering = 3, direction = 1;
  kit.press(target, point => {
    direction = ride.moving.worldToLocal(point).x > 0 ? 1 : -1;
    steering = 0;
  });
  return {
    update(_t: number, dt: number) {
      const t = progress(kit), a = ride.motion(t);
      water.material.uniforms.time.value = _t;
      ride.frame(a);
      steering = Math.min(3, steering + dt);
      const turn = Math.sin(steering * Math.PI / 3) * direction;
      helm.rotation.z = -turn * 2.28;
      ride.moving.rotation.y -= turn * 0.51;
      ride.moving.rotation.z = (turn * 0.055 + Math.sin(a * 11) * 0.016) * kit.motion;
      camera.rotation.set(kit.pitch - 0.16, kit.yaw, 0, 'YXZ');
      for (let i = 0; i < ripples.length; i++) {
        const boat = ride.boats[i], ripple = ripples[i];
        // The park water is at zero. Sink each hull to its waterline after frame() resets it.
        boat.position.y -= 0.32;
        ripple.position.copy(boat.position).y = 0.022;
        ripple.rotation.z = boat.rotation.y + Math.PI / 2;
        ripple.scale.x = 1 + 0.07 * Math.sin(17 * a + i);
      }
    },
    dispose() { sheets.dispose(); dispose(); land.dispose(); },
  };
}
