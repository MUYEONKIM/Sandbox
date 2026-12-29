import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { SNOW } from '../../game/season';
import { canvas, surfaces } from '../kit/art';
import { tau } from '../kit/model';
import type { Kit } from '../viewer';
import { draw, panel } from './arts';
import { cutouts, sheet } from './city-art';
import { loadTrees, outdoors, progress } from './city-land';
import { make } from './fair-swan';
import { loadMachine } from './paintwork';
import { pond } from './pond';

export const view = 'ride';
const art = sheet('park-swan', 'dome', {
  kiosk: 'sprites/city/pk-kiosk.png', lilies: 'sprites/city/pk-lotus.png',
  gate: 'sprites/city/pk-arch.png', boathouse: 'sprites/city/pk-boathouse.png',
  clock: 'sprites/city/pk-clock.png', reeds: 'sprites/city/pk-reeds.png',
  fountain: 'sprites/city/pk-fountain.png', swan: 'sprites/city/pk-swan.png',
});
const machine = loadMachine('swan', 'floors', 'fittings');
export async function load() { await Promise.all([art.load(), loadTrees(), machine()]); }

export function build(kit: Kit) {
  const { scene, camera } = kit;
  const land = outdoors(kit), { m, light, tree, rand } = land;
  const { place, dispose } = cutouts(kit, art.image);
  const sheets = surfaces(kit, light);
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
  for (let i = 0; i < 240; i++) {
    const a = rand() * tau, r = 21 + rand() * 12, h = 3.2 + rand() * 7;
    const x = r * Math.sin(a), z = r * Math.cos(a);
    ground.fillStyle = '#314a673d';
    ground.beginPath();
    ground.ellipse(x + 25.6 - 0.1 * h, z + 25.6, 0.42 * h, 0.17 * h, -0.27, 0, tau);
    ground.fill();
    tree(i % 4, x, 0, z, h, h);
  }
  for (let n = 0; n < 48; n++) {
    const a = n * tau / 48, x = Math.sin(a), z = Math.cos(a);
    if (n % 4 === 0) {
      tree(4, x * 16.7, 0, z * 16.7, 1.16, 3.1);
      if (kit.night) m.ball(0xffda7d, x * 16.7, 2.82, z * 16.7, 0.45, true);
    } else {
      tree(n % 3 ? 5 : 6, x * 17.2, 0, z * 17.2, n % 3 ? 2 : 0.85, n % 3 ? 0.77 : 1.6);
    }
    if (n % 3 === 0) place(scene, 'reeds', x * 14.9, 0.37, z * 14.9, 1.36, 0.79, a);
    if (n % 5 === 1) place(scene, 'lilies', x * 11.7, 0.14, z * 11.7, 1.4, 0.35, a);
  }
  for (const [i, name] of ['dome', 'gate', 'clock', 'kiosk', 'boathouse', 'fountain'].entries()) {
    const a = tau * i / 6;
    const w = [6.8, 3, 4.6, 4.3, 5.25, 5.3][i];
    const artImage = art.image(name);
    const h = w * artImage.height / artImage.width;
    const x = 18.7 * Math.sin(a), z = 18.7 * Math.cos(a);
    place(scene, name, x, h / 2 - 0.09, z, w, h, a);
    ground.fillStyle = '#48546955';
    ground.beginPath();
    ground.ellipse(x + 25.6, z + 25.6, w * 0.54, w * 0.18, -a, 0, tau);
    ground.fill();
  }
  land.finish();
  const eye = new Vector3();
  const companion = place(scene, 'swan', 0, 0.65, 0, 1.98, 1.48);
  const wake = panel(draw(144, 96, c => {
    c.fillStyle = '#0c455cd0';
    c.beginPath();
    c.ellipse(72, 48, 44, 21, 0, 0, tau);
    c.fill();
    for (let i = 0; i < 85; i++) {
      const a = rand() * tau, r = 0.66 + rand() * 0.34;
      c.fillStyle = i % 3 ? '#9fe2d7ad' : '#f0ffffdb';
      c.fillRect(69 + 65 * Math.cos(a) * r, 47 + 39 * Math.sin(a) * r, 2 + rand() * 7, 2);
    }
  }), 2.8, 1.63);
  wake.material.transparent = true;
  wake.material.alphaTest = 0;
  wake.material.depthWrite = false;
  wake.rotation.x = -Math.PI / 2;
  scene.add(wake);
  const helm = new Group();
  helm.name = 'helm';
  const ride = make(light, helm);
  scene.add(ride.back, ride.front, ride.moving);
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
      ride.frame(a);
      steering = Math.min(3, steering + dt);
      const turn = Math.sin(steering * Math.PI / 3) * direction;
      helm.rotation.z = -turn * 2.28;
      ride.moving.rotation.y -= turn * 0.51;
      ride.moving.rotation.z = (turn * 0.055 + Math.sin(a * 11) * 0.016) * kit.motion;
      camera.rotation.set(kit.pitch - 0.16, kit.yaw, 0, 'YXZ');
      companion.position.set(8.7 * Math.sin(a + 1.1), 0.645 + Math.sin(19 * a) * 0.04, 5.2 * Math.cos(a + 1.1) - 6.4);
      camera.getWorldPosition(eye);
      eye.y = companion.position.y;
      companion.lookAt(eye);
      wake.position.copy(companion.position).y = 0.022;
      wake.rotation.z = companion.rotation.y;
      wake.scale.x = 1 + 0.07 * Math.sin(17 * a);
    },
    dispose() { sheets.dispose(); dispose(); land.dispose(); },
  };
}
