import { BoxGeometry, CanvasTexture, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, SRGBColorSpace, Vector3 } from 'three';
import { cutout, cutoutPaint } from '../kit/clear';
import { kitArts, draw, panel } from './arts';
import { cutouts, sheet } from './city-art';
import { riverBank, loadBank } from './river-bank';
import { lights } from './river-light';
import type { Kit } from '../viewer';
import { sound } from '../../sound/engine';
import { kstHour, phaseOf } from '../../game/daylight';

export const view = 'seat';
export const leave = '일어나기';
export const grain = 0.62;
const art = sheet('lanterns', 'hand lantern shore');
export async function load() {
  await Promise.all([loadBank(), art.load()]);
}

function preview() {
  const list = Array.from({ length: 13 }, (_, i) => ({ id: String(i), name: ['다래', '봄', '구름', '나루'][i % 4], at: i * 1813, tint: i % 4 }));
  return { list, mine: '12', launch: !new URLSearchParams(location.search).has('again') };
}

export function build(kit: Kit) {
  const clock = kitArts(kit)?.now;
  if (clock) {
    kit.phase = phaseOf(kstHour(clock()));
    kit.night = kit.phase === 'evening';
  }
  const { camera, scene } = kit,
    bank = riverBank(kit, false);
  const { m, tree, rand } = bank,
    paper = cutouts(kit, art.image);
  const opts = kitArts(kit)?.lanterns ?? (import.meta.env.DEV ? preview() : undefined);
  if (!opts) throw new Error('Missing lantern visit');
  const { mine, launch } = opts;
  const list = [...opts.list].sort((a, b) => Number(b.id === mine) - Number(a.id === mine) || b.at - a.at);
  camera.position.set(0, 0.886, 0);
  kit.pitch = -0.078;
  for (const s of [-1, 1]) {
    m.box(0x92775e, s * 4, -0.03, 1.3, 9.3, 0.54, 3.22, 0, false, 'stone');
    for (let i = 0; i < 14; i++) {
      const x = s * (1.1 + i * 0.65),
        z = -0.4 - i * 0.69;
      const size = 0.95 + rand() * 0.61;
      m.add('ball', 0x735e57, new Vector3(x, 0.08, z), size, size, size, undefined, false, 'stone');
      if (i > 0 && i % 3 === 0) paper.place(scene, 'shore', x, 0.39, z, 1.76, 1.12);
      if (i === 10 || i === 13) tree(i === 10 ? 0 : 1, x + s * 1.4, 0, z, 3.7, 3.6 + rand());
    }
    for (let i = 0; i < 11; i++) {
      m.box(0x9f846b, s * 12.6, 0.06 + i * 0.1, -10 - i, 5, 0.21 + i * 0.2, 1.1, 0, false, 'stone');
      if (i % 3 === 1) paper.place(scene, 'shore', s * 10, 0.4, -10 - i, 2.3, 1.36, -s * 1.04);
    }
  }
  bank.finish();

  const hands = [-1, 1].map((s) => {
    const arm = new Group();
    scene.add(arm);
    const hand = paper.place(arm, 'hand', 0, 0, 0, 0.61, 0.54);
    hand.scale.x = -s;
    hand.material.color.setHex(0xffd5b0);
    return arm;
  });
  const texture = cutout(new CanvasTexture(art.image('lantern')));
  texture.anisotropy = 8;
  texture.colorSpace = SRGBColorSpace;
  // Keep the transparent corners outside the joins between the paper panels.
  texture.offset.set(0.044, 0.086);
  texture.repeat.set(0.912, 0.904);
  const paperLight = new InstancedMesh(new BoxGeometry(1, 1, 1), cutoutPaint({ map: texture }), list.length);
  const base = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0x773220 }), list.length);
  const mat = new Matrix4(),
    xyz = new Vector3();
  const faces = lights(kit, new Array(list.length * 3).fill(0), 1.1);
  const reflection = lights(kit, new Array(list.length * 9).fill(0), 0.73);
  faces.points.material.opacity = 0.48;
  reflection.points.material.opacity = 0.68;
  paperLight.frustumCulled = base.frustumCulled = false;
  scene.add(paperLight, base);
  const font = getComputedStyle(kit.layer).getPropertyValue('--font-head') || 'sans-serif';
  const names = list.map((l, i) => {
    paperLight.setColorAt(i, new Color([0xffe39e, 0xff776d, 0x84bbff, 0xfffafa][l.tint]));
    const label = panel(
      draw(256, 40, (c) => {
        c.font = '26px ' + font;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.strokeStyle = '#242337';
        c.lineWidth = 5;
        c.strokeText(l.name, 128, 20, 244);
        c.fillStyle = '#ffe7b7';
        c.fillText(l.name, 128, 20, 244);
      }),
      1,
      0.156,
    );
    scene.add(label);
    return label;
  });
  const phases = list.map((l, i) => (i === 0 ? 0 : 0.15 + i * 1.43 + (l.at % 2000) * 0.0008));
  let t = 0,
    kick = 0,
    push = 0,
    bright = false;
  kit.press(bank.water, (point) => {
    if (bank.age.value < 0.24) return;
    bank.ripple.value.set(point.x, point.z);
    bank.age.value = 0;
    kick = 0.86;
    sound.play('fish_cast');
  });
  return {
    update(_: number, dt: number) {
      t += dt;
      const phone = camera.aspect < 0.78;
      const fov = phone ? 82 : 56;
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      if (!bright && t >= 30) {
        bright = true;
        const button = kit.layer.querySelector('button');
        if (button) {
          button.style.transition = 'filter 1.2s';
          button.style.filter = 'brightness(1.32)';
        }
      }
      bank.tick(t, dt);
      const fall = launch ? Math.min(1, Math.max(0, (t - 1.15) / 2.15)) : 1;
      const u = fall * fall * (3 - 2 * fall);
      const opening = Math.min(1, Math.max(0, (fall - 0.62) / 0.38));
      const nudge = Math.max(0, 1 - bank.age.value * 1.67);
      kick *= Math.exp(-dt * 2.2);
      push = Math.min(10, push + kick * dt * 2.6);
      hands.forEach((hand, i) => {
        const s = i ? 1 : -1;
        hand.visible = fall < 1 || nudge > 0;
        hand.scale.setScalar(phone ? 0.76 : 0.93);
        hand.position.set(
          s * ((phone ? 0.334 : 0.397) + 0.19 * opening),
          0.472 - 0.28 * u - 0.32 * opening + 0.47 * nudge,
          -0.872 - 0.4 * u + 0.26 * nudge,
        );
        hand.rotation.set(-0.28, s * 0.23, s * (0.06 - opening * 0.45));
      });
      list.forEach((l, i) => {
        const own = l.id === mine;
        const a = phases[i] + (own ? (launch ? Math.max(0, t - 3.3) * 0.24 : 2 + t * 0.24) + push : t * 0.19);
        const dist = own ? 1.02 + u * (0.47 + a) : 2 + (a % 41);
        const x = own ? Math.sin(a * 0.58) * 0.24 : Math.sin(l.at * 0.017 + i) * Math.min(10, dist * 0.356);
        const y = (own ? 0.611 - 0.431 * u : 0.18) + 0.018 * Math.sin(2.6 * t + i * 3);
        const size = own && phone ? 0.248 : 0.307;
        mat
          .makeRotationY(0.34 * Math.sin(i + t * 0.53))
          .scale(xyz.set(size, 0.32, size))
          .setPosition(x, y, -dist);
        paperLight.setMatrixAt(i, mat);
        mat.scale(xyz.set(1.08, 0.085, 1.08)).setPosition(x, y - 0.165, -dist);
        base.setMatrixAt(i, mat);
        faces.positions.setXYZ(i, x, y, -dist + 0.19);
        for (let j = 0; j < 3; j++) reflection.positions.setXYZ(i * 3 + j, x + 0.035 * Math.sin(4 * t + i + j), 0.02, -dist + 0.215 + j * 0.22);
        const label = names[i];
        label.visible = dist < 8 && (!own || dist > 2.8);
        if (label.visible) {
          label.position.set(x, 0.67, -dist);
          label.quaternion.copy(camera.quaternion);
          label.scale.setScalar((phone ? 0.328 : 0.196) * dist);
        }
      });
      faces.positions.needsUpdate = reflection.positions.needsUpdate = true;
      base.instanceMatrix.needsUpdate = paperLight.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      bank.dispose();
      paper.dispose();
      texture.dispose();
    },
  };
}
