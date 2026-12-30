import { Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type Object3D } from 'three';
import { gold, Model, paint, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { kitArts, params } from './arts';
import { cutouts, sheet } from './city-art';
import { make } from './fair-carousel';
import { lamps } from './lamps';
import { loadMachine } from './paintwork';
import { CLOCK, load as town, roofTown, STREET } from './roof-town';

/** 백화점 옥상의 망원경 둘(0, 1)과 시계탑 꼭대기 창(2): 끌어서 둘러보고 당겨 본다. 당기면 보이는 것들은 누르면 움직인다. */
export const view = 'scope';
const machine = loadMachine('carousel', 'floors', 'ride-detail');
const small = sheet('city-scope', 'cat tram kite line', { balloon: 'sprites/land/c-balloon.png', birds: 'sprites/land/cv-m-birds.png' });
export const load = async () => { await Promise.all([town(), machine(), small.load()]); };

/** 눈의 자리와 처음 보는 쪽(라디안, 0이 -z이고 왼쪽으로 돌수록 커진다) */
const EYES = [
  { at: [16.9, 4.4, 1], yaw: -2.75 },
  { at: [-16.9, 4.4, -5], yaw: 0.62 },
  { at: [CLOCK[0], 21, CLOCK[1]], yaw: Math.atan2(CLOCK[0], CLOCK[1]) },
] as const;

export function build(kit: Kit) {
  const { camera, scene, layer } = kit;
  const query = params();
  const which = Math.min(2, Math.max(0, kitArts(kit)?.work ?? (Number(query.get('start')) || 0)));
  const eye = EYES[which];
  const material = paint(kit);
  const around = roofTown(kit, material, which === 2);
  const { back, front, moving, motion, frame } = make(material);
  for (const part of [back, front, moving]) scene.add(part);
  const twinkle = kit.night ? [back, front, moving].map((part) => lamps(part, true)) : [];
  if (which < 2) {
    const lens = document.createElement('div');
    lens.className = 'view3d-lens';
    layer.insertBefore(lens, layer.querySelector('button'));
  } else {
    // 꼭대기 방: 기둥 넷과 난간, 처마
    const m = new Model(material), [x, y, z] = eye.at;
    for (let k = 0; k < 4; k++) {
      const a = eye.yaw + Math.PI / 4 + k * tau / 4;
      m.box(0xf0e2c8, x + Math.sin(a) * 3.2, y, z + Math.cos(a) * 3.2, 0.5, 6, 0.5, eye.yaw, false, 'slab');
      m.box(gold, x + Math.sin(a) * 3.2, y + 1.7, z + Math.cos(a) * 3.2, 0.66, 0.3, 0.66, eye.yaw);
    }
    for (let k = 0; k < 4; k++) {
      const a = eye.yaw + k * tau / 4, dx = Math.sin(a) * 2.26, dz = Math.cos(a) * 2.26;
      m.box(0xf6ead2, x + dx, y - 1.15, z + dz, 4.5, 0.2, 0.4, a, false, 'slab');
      m.box(0x2f6a68, x + dx * 1.1, y + 2.3, z + dz * 1.1, 5.2, 0.5, 0.6, a);
      for (let j = -5; j <= 5; j++) m.box(gold, x + dx + Math.cos(a) * j * 0.4, y - 1.7, z + dz - Math.sin(a) * j * 0.4, 0.09, 0.95, 0.09, a);
    }
    m.box(0x7c4a30, x, y + 2.75, z, 5.4, 0.2, 5.4, eye.yaw);
    scene.add(m.group());
  }
  kit.yaw = eye.yaw;
  layer.classList.add('scope');
  kit.zoomMax = 5;
  kit.zoom = Math.max(1, Math.min(kit.zoomMax, Number(query.get('zoom')) || 1));

  const { place, dispose } = cutouts(kit, small.image);
  const tram = place(scene, 'tram', 0, STREET + 2, 0, 9);
  const flock = Array.from({ length: 7 }, () => place(scene, 'birds', 0, 0, 0, 1.6));
  let elapsed = 0;
  const secrets: (() => void)[] = [];
  /** 당겨 보면 나타나는 것: 누르면 kind대로 움직인다 */
  function hide(name: string, x: number, y: number, z: number, size: number, kind: 'hop' | 'fly' | 'flutter') {
    const mesh = place(scene, name, x, y, z, size);
    const target = new Mesh(new PlaneGeometry(size * 1.8, size * 1.8), new MeshBasicMaterial({ visible: false }));
    mesh.add(target);
    let begin = -10;
    kit.press(target, () => { if (mesh.visible) begin = elapsed; });
    secrets.push(() => {
      mesh.visible = kit.zoom >= 1.6;
      if (!mesh.visible) return;
      const t = Math.min(1, (elapsed - begin) / 2.2), wave = Math.sin(t * Math.PI);
      mesh.position.y = y + Math.sin(elapsed * 2 + x) * size * 0.03 + (kind === 'fly' ? wave * size * 2.4 : kind === 'hop' ? Math.abs(Math.sin(t * tau)) * size * 0.5 * (1 - t) : 0);
      mesh.rotation.z = kind === 'flutter' ? 0.3 * Math.sin(t * 23) * wave : 0.04 * Math.sin(elapsed * 3 + x);
    });
  }
  hide('cat', 40, 1.9, 2, 3, 'hop');
  hide('kite', 52, 14, -34, 4, 'fly');
  hide('balloon', -60, 16, -46, 9, 'fly');
  hide('line', -40, 3.4, 8, 6, 'flutter');
  hide('cat', -44, 2, -40, 3, 'hop');
  hide('balloon', 60, 20, 40, 9, 'fly');
  const look = new Vector3();
  const facing = (mesh: Object3D) => { mesh.rotation.y = Math.atan2(eye.at[0] - mesh.position.x, eye.at[2] - mesh.position.z); };
  for (const child of scene.children) if (child instanceof Mesh && child.children.length) facing(child);
  return {
    update(_t: number, dt: number) {
      elapsed += dt * kit.motion;
      const z = kit.zoom, max = which === 2 ? 0.75 : 0.62 - 0.4 / z;
      kit.pitch = Math.max(-Math.max(0.24, max), Math.min(0.4, kit.pitch));
      camera.fov = 360 / Math.PI * Math.atan(0.616 * Math.max(1, 1 / camera.aspect) / z);
      camera.updateProjectionMatrix();
      camera.position.set(eye.at[0], eye.at[1], eye.at[2]);
      camera.rotation.set(kit.pitch - (which === 2 ? 0.22 : 0.06), kit.yaw, 0, 'YXZ');
      if (which === 2) camera.position.addScaledVector(camera.getWorldDirection(look), (1 - 1 / z) * 3);
      frame(motion((elapsed / 60) % 1));
      for (const step of twinkle) step(elapsed);
      around.update(elapsed);
      tram.position.set(23, STREET + 2.9, 90 - (elapsed * 7) % 180);
      facing(tram);
      flock.forEach((bird, i) => {
        const a = 0.12 * elapsed + i * 0.05 + Math.abs(i - 3) * 0.04;
        bird.position.set(Math.sin(a) * 58, 17 + i * 0.5 + Math.sin(elapsed + i), Math.cos(a) * 58);
        bird.scale.y = 0.45 + 0.5 * Math.sin(elapsed * 7 + i * 3);
        facing(bird);
      });
      for (const step of secrets) step();
    },
    dispose() { around.dispose(); dispose(); },
  };
}
