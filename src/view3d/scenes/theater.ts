import { InstancedMesh, Object3D, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { action, kitArts, fine, brass, gold, indoor, ink, panel, params, pictures, tiled, trimmed, wood } from './arts';

export const view = 'seat',
  leave = '일어나기';
const art = pictures('theater', ['arch', 'seat', 'balcony', 'wall', 'lustre', 'damask', ...Array.from({ length: 6 }, (_, i) => 'guest' + i)]);
import { paper, loadPaper } from './paper';
export async function load() {
  await Promise.all([art.load(), loadPaper()]);
}

export function build(kit: Kit) {
  const { camera, scene } = kit;
  const { m, b, lamp, finish, mat } = indoor(kit);
  mat.uniforms.sun.value.setRGB(0.76, 0.58, 0.44);
  mat.uniforms.shade.value.setRGB(0.59, 0.49, 0.61);
  for (let i = 0; i < 8; i++) {
    const z = 1 + i * 1.84;
    b(wood, 2, 8.84, z, 20, 0.23, 0.21);
    b(brass, 2, 8.7, z, 20, 0.045, 0.12);
  }
  const crimson = 0xb52434;
  const q = params(),
    col = kitArts(kit)?.x ?? +(q.get('x') || 5),
    row = ((kitArts(kit)?.y ?? +(q.get('y') || 10)) - 4) / 2;
  const seatX = (x: number) => Math.sign(x - 7) * (Math.abs(x - 7) - 0.45);
  camera.position.set(seatX(col), 1.47 + row * 0.22, 4.5 + row * 1.57);
  camera.lookAt(camera.position.x * 0.18, 2.6, -1.45);
  camera.rotation.reorder('YXZ');
  kit.yaw = camera.rotation.y;
  kit.pitch = camera.rotation.x;
  function place(name: string, w: number, h: number) {
    const plane = panel(art.image(name), w, h);
    const list: Object3D[] = [];
    return {
      add(x: number, y: number, z: number, yaw = 0) {
        const o = new Object3D();
        o.position.set(x, y, z);
        o.rotation.y = yaw;
        o.updateMatrix();
        list.push(o);
      },
      done() {
        const mesh = new InstancedMesh(plane.geometry, plane.material, list.length);
        // 가까운 것부터 그려 겹친 자리를 아낀다
        const gap = (o: Object3D) => o.position.distanceToSquared(camera.position);
        list.sort((a, c) => gap(a) - gap(c)).forEach((o, i) => mesh.setMatrixAt(i, o.matrix));
        scene.add(mesh);
      },
    };
  }
  const backs = place('seat', 1, 1.23),
    wall = place('wall', 3.96, 4.7),
    balcony = place('balcony', 3.8, 1.3);
  b(ink, 2.5, 4.5, 15, 21, 10, 0.3);
  b(0x472336, 2.5, 9, 5, 21, 0.3, 21, 0, false, 'wood');
  b(wood, 2.5, -0.15, 6, 21, 0.3, 18, 0, false, 'wood');
  for (let i = 0; i < 6; i++) {
    const z = 4.5 + i * 1.57,
      y = i * 0.22;
    b(wood, 2.5, y - 0.115, z, 21, 0.23, 1.57, 0, false, 'wood');
    for (const x of [0, 10]) {
      b(0x982338, x, y + 0.01, z, 2.12, 0.03, 1.57, 0, false, 'cloth');
      for (const s of [-1, 1]) for (const j of [0.87, 0.94]) b(brass, x + s * j, y + 0.03, z, 0.03, 0.02, 1.57);
    }
    for (const s of [-1, 1]) {
      const edge = 1.06 * s;
      m.post(brass, edge, y + 0.38, z, 0.073, 0.76);
      m.post(gold, edge, y + 0.065, z, 0.21, 0.08);
      m.ball(gold, edge, y + 0.82, z, 0.18);
      if (i < 5)
        for (let k = 0; k < 10; k++) {
          const end = (t: number) => new V(edge, y + 0.71 + 0.22 * t - 0.24 * Math.sin(Math.PI * t), z + t * 1.57);
          m.rope(crimson, end(k / 10), end((k + 1) / 10), 0.054);
        }
      for (let j = 0; j < 5; j++) {
        const x = seatX(7 + s * (j + 2));
        b(ink, x, y + 0.23, z + 0.16, 0.72, 0.42, 0.26);
        b(wood, x, y + 0.46, z - 0.1, 0.86, 0.1, 0.65);
        b(brass, x, y + 0.505, z - 0.1, 0.84, 0.018, 0.69);
        b(0x8c1928, x, y + 0.82, z + 0.21, 0.77, 0.48, 0.09, 0, false, 'cloth');
        b(crimson, x, y + 0.59, z - 0.1, 0.89, 0.18, 0.68, 0, false, 'cloth');
        b(0x8c1928, x, y + 0.77, z + 0.35, 0.85, 0.72, 0.19, 0, false, 'cloth');
        backs.add(x, y + 0.64, z + 0.46);
        for (const side of [-1, 1]) {
          const a = x + 0.447 * side;
          b(wood, a, y + 0.38, z - 0.26, 0.09, 0.71, 0.09);
          b(wood, a, y + 0.38, z + 0.29, 0.09, 0.71, 0.09);
          b(wood, a, y + 0.66, z, 0.11, 0.12, 0.85, 0, false, 'wood');
          m.ball(gold, a, y + 0.67, z - 0.43, 0.083);
          b(brass, a, y + 0.72, z, 0.1, 0.035, 0.85);
          b(0x904834, a, y + 0.77, z, 0.13, 0.08, 0.88);
          b(crimson, a, y + 0.82, z, 0.1, 0.045, 0.68);
        }
      }
    }
  }
  b(ink, 0, 0.43, 13.86, 0.56, 1.98, 0.5);
  b(0x302637, 0, 1.75, 13.86, 0.6, 0.75, 1);
  function damask(x: number, y: number, z: number, w: number, h: number, a = 0) {
    const paper = tiled(art.image('damask'), w, h, 2.2);
    paper.material.color.setHex(0xa8909c);
    paper.position.set(x, y, z);
    paper.rotation.y = a;
    paper.renderOrder = 2;
    scene.add(paper);
  }
  for (const x of [-7.6, 12.6]) {
    const s = Math.sign(x),
      a = (-s * Math.PI) / 2;
    damask(x - s * 0.13, 4.5, 6, 18, 9, a);
    for (let i = 0; i < 5; i++) {
      const z = i * 4 - 2;
      m.post(brass, x - s * 0.21, 4.5, z, 0.34, 9);
      for (const y of [0.5, 3.8, 4.1, 8.4]) m.post(gold, x - s * 0.21, y, z, 0.49, 0.15);
      b(wood, x - s * 0.15, 8.7, z, 0.3, 0.4, 4);
      if (i === 4) break;
      wall.add(x - s * 0.16, 2.57 + i * 0.21, z + 2, a);
      lamp(x - s * 0.36, 2.76 + i * 0.21, z + 2, 0.23);
      b(wood, x - s * 0.63, 4.6, z + 2, 1.25, 0.22, 3.85);
      balcony.add(x - s * 1.28, 5.07, z + 2, a);
      b(gold, x - s * 1.27, 5.68, z + 2, 0.13, 0.09, 3.8);
    }
  }
  wall.add(9.54, 2.57, 0.03);
  wall.add(9.54, 7.24, 0.03);
  for (const x of [7.51, 11.57]) m.post(gold, x, 4.45, 0.16, 0.18, 8.9);
  for (const h of [4.89, 5.08]) b(brass, 9.54, h, 0.22, 5.85, 0.09, 0.18);
  lamp(9.54, 2.87, 0.21, 0.25);
  b(wood, 9.54, 1.63, 0.02, 2.24, 3.26, 0.27);
  for (const x of [7.32, 11.76]) m.post(brass, x, 4, 0.09, 0.27, 8);
  for (const x of [9.34, 9.74]) m.ball(gold, x, 1.46, 0.23, 0.15);
  backs.done();
  wall.done();
  balcony.done();
  for (const z of [4, 10]) {
    m.post(brass, 0, 8, z, 0.056, 2);
    const chandelier = panel(art.image('lustre'), 2.4, 2.3);
    chandelier.position.set(0, 7, z);
    scene.add(chandelier);
    lamp(0, 6.63, z);
  }
  // Stage apron, stairs, footlights and upright.
  b(wood, 0, 0.45, -2.2, 14, 0.91, 6, 0, false, 'wood');
  b(0xad6c40, 0, 0.93, -2.2, 14, 0.08, 6.12, 0, false, 'wood');
  b(gold, 0, 0.83, 0.88, 14, 0.055, 0.05);
  for (let i = 0; i < 4; i++) {
    b(0x6a362b, 0, 0.11 + i * 0.216, 1.87 - i * 0.29, 1.83, 0.22, 0.29);
    b(0xe5ac71, 0, 0.22 + i * 0.216, 1.87 - i * 0.29, 1.87, 0.025, 0.31);
  }
  b(0x731e34, 0, 0.015, 2.25, 2.1, 0.022, 3, 0, false, 'cloth');
  for (let x = -6; x <= 6; x += 1.2) {
    if (Math.abs(x) < 0.1) continue;
    m.post(brass, x, 1.04, 0.65, 0.29, 0.15);
    lamp(x, 1.19, 0.65, 0.24);
  }
  b(wood, -6.65, 0.85, 2.15, 1, 1.7, 2.34);
  b(0xffebc2, -6.02, 0.86, 2.15, 0.32, 0.08, 2.19);
  for (let i = 0; i < 30; i++) if (i % 7 !== 2 && i % 7 !== 6) b(ink, -6.04, 0.94, 1.09 + i * 0.073, 0.22, 0.08, 0.042);
  for (const s of [-1, 1]) {
    damask(s * 8.9, 4.5, -0.02, 6, 9);
    m.post(brass, s * 6.5, 4, 0.18, 0.62, 8);
    for (const y of [1, 1.3, 6.9, 7.2]) m.post(gold, s * 6.5, y, 0.18, 0.83, 0.17);
  }
  b(0x572431, 0, 7.9, 0, 13, 2.4, 0.3);
  const arch = trimmed(art.image('arch'), 13.4, 6.94, 26, 14);
  arch.position.set(0, 4.37, 0.5);
  scene.add(arch);
  const visitors: { sprite: ReturnType<typeof panel>; base: number; clap: ReturnType<typeof panel>[] }[] = [];
  const locations = [
    [2, 0],
    [10, 0],
    [4, 1],
    [12, 2],
    [9, 3],
    [3, 4],
  ];
  const palm = fine(20, 28, 4, (c) => {
    c.fillStyle = '#cb8657';
    c.beginPath();
    c.ellipse(10, 14, 8, 12, 0.12, 0, 7);
    c.fill();
    c.fillStyle = '#533438';
    c.fillRect(2, 20, 17, 8);
  });
  const arrived = kitArts(kit)?.people?.() ?? [];
  const occupied = new Set(arrived.map((p) => p.x + ',' + p.y));
  function sit(x: number, i: number, image: HTMLImageElement | HTMLCanvasElement, player = false) {
    if (x === col && i === row) return;
    const base = 1.14 + i * 0.22;
    const sprite = panel(image, player ? 0.99 : 0.84, player ? 1.13 : 1.03);
    sprite.position.set(seatX(x), base, 4.45 + 1.57 * i);
    sprite.material.color.setHex(player ? 0xffffff : 0xba9a96);
    const clap = player
      ? []
      : [-1, 1].map((s) => {
          const hand = panel(palm, 0.12, 0.18);
          hand.position.set(0.29 * s, 0.22, -0.11);
          sprite.add(hand);
          return hand;
        });
    visitors.push({ sprite, base, clap });
    scene.add(sprite);
  }
  arrived.forEach((p) => sit(p.x, p.y, p.image, true));
  locations.forEach(([x, y], i) => {
    if (!occupied.has(x + ',' + y)) sit(x, y, art.image('guest' + i));
  });
  const tick = finish(),
    play = paper(kit);
  const visit = kitArts(kit);
  if (visit?.replay) {
    const replay = action(kit, '다시 보기', visit.replay);
    Object.assign(replay.style, { position: 'absolute', right: '10px', bottom: '12px' });
  }
  let aspect = 0;
  return {
    update(_: number, dt: number) {
      if (aspect !== camera.aspect) {
        aspect = camera.aspect;
        camera.fov = Math.max(60, Math.min(112, (Math.atan(6.5 / (camera.position.z + 1.1) / aspect) * 360) / Math.PI + 13));
        camera.updateProjectionMatrix();
      }
      const { curtain: light, u, act } = play.update(visit?.now?.() ?? Date.now(), dt);
      visitors.forEach(({ sprite, base, clap }, i) => {
        const applause = u >= 170 && u < 180;
        const laugh = act === 0 && u > 34 && u < 150 && u % 13 < 2;
        const v = Math.sin(u * 14 + i);
        sprite.position.y = base + (applause || laugh ? 0.03 * v : 0.007 * Math.sin(u * 1.8 + i));
        sprite.rotation.z = 0.018 * Math.cos(u * 0.8 + i);
        clap.forEach((hand, j) => {
          hand.visible = applause;
          hand.position.x = (j ? 1 : -1) * (0.22 + 0.18 * v);
          hand.rotation.z = (j ? 1 : -1) * v * 0.4;
        });
      });
      mat.uniforms.shade.value.setRGB(0.59 + light * 0.25, 0.49 + light * 0.22, 0.61 + light * 0.13);
      tick(dt);
    },
    dispose: play.dispose,
  };
}
