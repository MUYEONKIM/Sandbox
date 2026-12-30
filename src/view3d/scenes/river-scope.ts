import { AdditiveBlending, ConeGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { gold, Model, tau } from '../kit/model';
import { kitArts } from './arts';
import { sheet, cutouts } from './city-art';
import { fireworks } from './fireworks';
import { riverBank, loadBank } from './river-bank';

export const view = 'scope';
const art = sheet('river-scope', 'wheel castle ship', { bike: 'sprites/city/rg-bike.png', walker: 'sprites/npc/walker.png' });
export async function load() {
  await Promise.all([loadBank(), art.load()]);
}

export function build(kit: Kit) {
  const { scene, camera } = kit;
  const bank = riverBank(kit, true),
    { m, light } = bank;
  const paper = cutouts(kit, art.image);
  const fire = import.meta.env.DEV && new URLSearchParams(location.search).has('fire');
  const start = fire ? 43208000 : (kitArts(kit)?.now?.() ?? Date.now());
  const show = fireworks({ ...kit, start, ms: Infinity }, [-54, -1, -86]);
  const castle = paper.place(scene, 'castle', 17, 14, -60, 27, 25);
  castle.material.color.setHex(kit.night ? 0xcabaf9 : 0xffecd2);
  const ship = new Group();
  const hull = paper.place(ship, 'ship', 0, 1.75, 0, 9.4, 3.72);
  hull.material.color.setHex(0xffe6be);
  scene.add(ship);
  const rider = new Group();
  scene.add(rider);
  paper.place(rider, 'bike', 0, 0.49, 0, 1.68, 1.21);
  const person = paper.place(rider, 'walker', -0.11, 1, -0.03, 0.81, 1.42);
  person.material.map!.repeat.x = 0.2;

  const rim = new Model(light),
    radius = 9;
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32,
      b = (tau * (i + 1)) / 32;
    const p = (angle: number, r: number) => new V(Math.cos(angle) * r, Math.sin(angle) * r, 0);
    rim.beam(0xac5842, p(a, radius), p(b, radius), 0.22);
    rim.beam(gold, p(a, 8.4), p(b, 8.4), 0.13);
    rim.beam(0xb68576, p(a, 0), p(a, radius), 0.069);
    rim.ball(0xffc553, Math.cos(a) * radius, Math.sin(a) * radius, 0, 0.37, true);
  }
  rim.ball(gold, 0, 0, 0, 1.44, true);
  const wheel = rim.group();
  wheel.position.set(-15, 12, -50);
  scene.add(wheel);
  for (const s of [-1, 1]) m.beam(0x973a3b, new V(-15 + s * 5, 0, -50), wheel.position, 0.55);
  const cars = new Model(light);
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16,
      x = Math.cos(a) * radius,
      y = Math.sin(a) * radius;
    cars.ball([0xff744b, 0x65bada, 0xffc437, 0xa277d8][i % 4], x, y, 0.1, 1.46);
    cars.ball(0xffdc91, x, y, 0.55, 0.76, true);
  }
  wheel.add(cars.group());

  const rail = new Model(light);
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36,
      x = Math.sin(a) * 1.93,
      z = Math.cos(a) * 1.93;
    rail.post(0xcb9972, x, 9.01, z, 0.145, 0.93);
    for (const y of [8.65, 9.34]) rail.post(0x9c654c, x, y, z, 0.19, 0.16);
    rail.box(0xf2bd85, x, 9.46, z, 0.362, 0.125, 0.24, a, false, 'stone');
    rail.box(0x9e5d41, x, 9.39, z, 0.352, 0.047, 0.24, a);
  }
  rail.post(0x9a5540, 0, 8.53, 0, 4.52, 0.21);
  scene.add(rail.group());
  const scope = new Model(light);
  scope.post(0x92623e, 0, -0.51, 0, 0.244, 0.96);
  scope.post(0xd1a37a, 0, -0.091, 0, 0.31, 0.1);
  scope.post(0x69351e, 0, 0, 0, 0.215, 0.09);
  scope.post(gold, 0, 0.09, 0, 0.157, 0.12);
  scope.post(0xca782c, 0, 0.225, 0, 0.074, 0.24);
  scope.ball(gold, 0, 0.34, 0, 0.14, true);
  const glass = scope.group();
  const tube = new Model(light);
  for (const [y, w, h, c] of [
    [0, 0.135, 0.52, 0x955126],
    [-0.23, 0.165, 0.106, 0x6d3624],
    [-0.28, 0.146, 0.04, gold],
    [0.23, 0.175, 0.071, gold],
    [0.28, 0.14, 0.03, 0x3f5578],
    [-0.304, 0.106, 0.02, 0x253652],
    [-0.315, 0.046, 0.012, 0x9fc2e8],
    [0, 0.146, 0.057, gold],
    [-0.14, 0.145, 0.024, gold],
  ]) {
    tube.post(c, 0, y, 0, w, h);
  }
  const barrel = tube.group();
  barrel.rotation.x = -1.77;
  barrel.rotation.z = 0.49;
  barrel.position.y = 0.415;
  const grip = new Mesh(new PlaneGeometry(0.45, 0.31), new MeshBasicMaterial({ visible: false }));
  grip.position.set(0, 0.43, 0.14);
  glass.add(barrel, grip);
  scene.add(glass);
  kit.press(glass, () => {
    if (glass.visible) {
      kit.zoom = 3.4;
      kit.yaw = 0;
      kit.pitch = -0.115;
    }
  });

  const crank = new Model(light);
  crank.box(0x693822, 0, -0.63, 0, 0.23, 0.97, 0.22, 0, false, 'wood');
  crank.box(0x7a4123, 0, -0.123, 0, 0.29, 0.067, 0.25, 0, false, 'wood');
  crank.post(0xce8536, 0, -0.061, 0, 0.07, 0.135);
  const base = crank.group();
  scene.add(base);
  const handle = paper.place(base, 'wheel', 0, 0.03, 0.064, 0.267, 0.267);
  handle.material.color.setHex(0xffdd8c);
  const knob = new Model(light);
  knob.ball(gold, 0.11, 0, 0.03, 0.05, true);
  handle.add(knob.group());
  const beam = new Mesh(
    new ConeGeometry(5.6, 43, 32, 1, true),
    new MeshBasicMaterial({
      color: 0xffdc75,
      opacity: 0.085,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    }),
  );
  const beacon = new Group();
  beam.rotation.x = Math.PI / 2 - 0.27;
  beam.position.set(0, -5.74, -20.72);
  beacon.position.y = 11.3;
  beacon.add(beam);
  scene.add(beacon);
  let sweep = 0;
  kit.grab(handle, {
    start() {
      if (base.visible) sweep = 1;
    },
    move() {},
    end() {},
  });
  bank.finish();
  let t = 0;
  camera.position.set(0, 10.45, -0.66);
  kit.pitch = -0.192;
  return {
    update(_: number, dt: number) {
      t += dt;
      const phone = camera.aspect < 0.8;
      const fov = (360 / Math.PI) * Math.atan((phone ? 0.84 : 0.52) / kit.zoom);
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.rotation.set(kit.pitch, kit.yaw, 0, 'YXZ');
      const close = kit.zoom > 1.08;
      glass.visible = base.visible = !close;
      const reach = Math.min(1, camera.aspect * 0.52);
      glass.position.set(phone ? 0.066 : 0.4 * reach, phone ? 9.37 : 9.56, -1.88);
      glass.scale.setScalar(phone ? 0.78 : 0.92);
      base.position.set(phone ? 0.238 : 0.788 * reach, phone ? 9.54 : 9.806, -1.756);
      handle.rotation.z = sweep * tau + Math.sin(t * 2.6) * 0.09;
      beacon.visible = sweep > 0;
      beacon.rotation.y = (sweep - 0.5) * 1.92;
      sweep = Math.max(0, sweep - dt * 0.31);
      wheel.rotation.z = t * 0.079;
      ship.position.set(Math.sin(t * 0.127 - 0.54) * 8, 0.07 * Math.sin(t * 2), -20 + 4 * Math.sin(t * 0.17));
      ship.rotation.y = Math.sin(t * 0.17) * 0.32;
      rider.position.set(-14.18, 1.16, -30 + ((t * 2.2) % 56));
      rider.rotation.y = 1.12;
      show?.();
      bank.tick(t, dt);
    },
    dispose() {
      bank.dispose();
      paper.dispose();
    },
  };
}
