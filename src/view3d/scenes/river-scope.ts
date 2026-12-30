import { AdditiveBlending, ConeGeometry, DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector2, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { gold, Model, tau } from '../kit/model';
import { kitArts } from './arts';
import { sheet, cutouts } from './city-art';
import { brassGrip, turned } from './brass';
import { fireworks } from './fireworks';
import { riverBank, loadBank } from './river-bank';

export const view = 'scope';
const art = sheet('river-scope', 'wheel castle ship');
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
  const castle = paper.place(scene, 'castle', 17, 12.76, -60, 27, 25);
  m.box(0x8f786e, 16.5, -0.38, -61.9, 25, 1.3, 5, 0, false, 'stone');
  castle.material.color.setHex(kit.night ? 0xcabaf9 : 0xffecd2);
  const ship = new Group();
  const hull = paper.place(ship, 'ship', 0, 1.75, 0, 9.4, 3.72);
  hull.material.color.setHex(0xffe6be);
  scene.add(ship);
  const rider = bank.tree(6, -15.8, 1.1, -30, 2.03, 2.04);
  const bicycle = new Matrix4();
  bank.cards.getMatrixAt(rider, bicycle);

  const rim = new Model(light),
    radius = 9;
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36,
      b = (tau * (i + 1)) / 36;
    const p = (angle: number, r: number) => new V(Math.cos(angle) * r, Math.sin(angle) * r, 0);
    rim.beam(0xac5842, p(a, radius), p(b, radius), 0.22);
    rim.beam(gold, p(a, 8.4), p(b, 8.4), 0.13);
    rim.beam(0xb68576, p(a, 0), p(a, radius), 0.069);
    rim.ball(0xffc553, Math.cos(a) * radius, Math.sin(a) * radius, 0, 0.37, true);
  }
  const wheel = rim.group();
  brassGrip(wheel, light, 0, 0, 0.48, 0.69).rotation.x = Math.PI / 2;
  wheel.position.set(-15, 12, -50);
  scene.add(wheel);
  m.box(0x947562, -15, 0.32, -50, 13, 1.65, 5, 0, false, 'stone');
  for (const s of [-1, 1]) m.beam(0x973a3b, new V(-15 + s * 5, 0, -50), wheel.position, 0.55);
  const cabins = Array.from({ length: 12 }, () => bank.tree(7, 0, 0, -49.76, 1.89, 2.17));
  const cabin = new Matrix4();
  bank.cards.getMatrixAt(cabins[0], cabin);

  const rail = new Model(light);
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36,
      x = Math.sin(a) * 1.93,
      z = Math.cos(a) * 1.93;
    rail.post(0xcb9972, x, 9.01, z, 0.145, 0.93);
    for (const y of [8.65, 9.34]) rail.post(0x9c654c, x, y, z, 0.19, 0.16);
  }
  for (let i = 0; i < 90; i++) {
    const a = (tau * i) / 90, x = Math.sin(a) * 1.93, z = Math.cos(a) * 1.93;
    rail.box(0xf2bd85, x, 9.46, z, 0.147, 0.125, 0.24, a, false, 'slab');
    rail.box(0x9e5d41, x, 9.39, z, 0.143, 0.047, 0.24, a);
  }
  rail.add('tube', 0xc07a5c, new V(0, 8.53, 0), 4.52, 0.21, 4.52, undefined, false, 'pave');
  scene.add(rail.group());
  const scope = new Model(light);
  scope.post(0x92623e, 0, -0.51, 0, 0.244, 0.96);
  scope.post(0xd58b37, 0, -0.091, 0, 0.31, 0.1);
  scope.post(0x69351e, 0, 0, 0, 0.215, 0.09);
  scope.post(gold, 0, 0.09, 0, 0.157, 0.12);
  scope.post(0xca782c, 0, 0.225, 0, 0.074, 0.24);
  const glass = scope.group();
  brassGrip(glass, light, 0, 0.34, 0, 0.067);
  const barrel = new Group();
  const ring = (y: number, radius: number, h: number, tint?: number) => {
    const cap = h / 2,
      edge = Math.min(0.005, cap * 0.4);
    const profile = [
      [0, -cap],
      [radius - edge, -cap],
      [radius, edge - cap],
      [radius, cap - edge],
      [radius - edge, cap],
      [0, cap],
    ];
    turned(
      barrel,
      light,
      profile.map(([r, v]) => new Vector2(r, v)),
      tint,
    ).position.y = y;
  };
  ring(0, 0.068, 0.52, 0x975127);
  ring(-0.23, 0.083, 0.106, 0x69321f);
  ring(-0.28, 0.076, 0.04);
  ring(0.23, 0.088, 0.071);
  ring(0.28, 0.07, 0.03, 0x3f5578);
  ring(-0.304, 0.053, 0.02, 0x253652);
  ring(-0.315, 0.023, 0.012, 0x9fc2e8);
  ring(0, 0.074, 0.057);
  ring(-0.14, 0.074, 0.024);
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
  crank.post(0xce8536, 0, -0.044, 0, 0.07, 0.171);
  crank.beam(0x955126, new V(0, 0.03, 0), new V(0, 0.03, 0.056), 0.022);
  const base = crank.group();
  scene.add(base);
  const handle = paper.place(base, 'wheel', 0, 0.03, 0.064, 0.267, 0.267);
  handle.material.color.setHex(0xffdd8c);
  brassGrip(handle, light, 0.077, 0.041, 0.04, 0.027).rotation.x = Math.PI / 2;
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
      // The twelve cabins hang upright through the same two-minute turn as the park wheel.
      wheel.rotation.z = (((start + t * 1000) % 120000) / 120000) * tau;
      for (let i = 0; i < cabins.length; i++) {
        const angle = wheel.rotation.z + (i * tau) / cabins.length;
        cabin.elements[12] = wheel.position.x + Math.cos(angle) * radius;
        cabin.elements[13] = wheel.position.y + Math.sin(angle) * radius - 2.04;
        bank.cards.setMatrixAt(cabins[i], cabin);
      }
      ship.position.set(Math.sin(t * 0.127 - 0.54) * 8, 0.07 * Math.sin(t * 2), -20 + 4 * Math.sin(t * 0.17));
      ship.rotation.y = Math.sin(t * 0.17) * 0.32;
      bicycle.elements[14] = -28 + ((t * 2.2) % 54);
      bank.cards.setMatrixAt(rider, bicycle);
      bank.cards.instanceMatrix.addUpdateRange(rider * 16, (1 + cabins.length) * 16);
      bank.cards.instanceMatrix.needsUpdate = true;
      show?.();
      bank.tick(t, dt);
    },
    dispose() {
      bank.dispose();
      paper.dispose();
    },
  };
}
