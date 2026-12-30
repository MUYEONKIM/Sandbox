import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { beatOf, chartOf, SONGS } from '../../play/beatSongs';
import type { BeatDesk } from '../../play/beat';
import { tau } from '../kit/model';
import type { Kit } from '../viewer';
import { draw } from './arts';
import { cutouts, sheet } from './city-art';

export const view = 'seat',
  leave = '그만두기';
const art = sheet('beat-stage', 'stage audience', {}, 'avif');
export const load = art.load;

// A lane is one unit wide. At the front edge one unit projects to exactly
// one touch target. Interpolate reciprocal depth to keep screen speed constant.
const FRONT = 5.5,
  BACK = 16,
  LINE = 0.765,
  START = 0.34;
const colors = ['#ff567a', '#ffbe39', '#42e29a', '#559dff'];
function material(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, scale = 2) {
  const map = new CanvasTexture(
    draw(w * scale, h * scale, (g) => {
      g.scale(scale, scale);
      paint(g);
    }),
  );
  map.colorSpace = SRGBColorSpace;
  const m = new MeshBasicMaterial({ map });
  m.addEventListener('dispose', () => map.dispose());
  return m;
}

export function build(kit: Kit) {
  const { scene, camera, layer } = kit;
  const desk = (kit as Kit & { desk?: BeatDesk }).desk;
  layer.classList.add('concert');
  if (desk) {
    layer.append(desk.stage);
    desk.wake = kit.invalidate;
  }
  const paper = cutouts(kit, art.image);
  scene.background = new Color(0x110e2a);
  const backdrop = paper.solid(scene, 'stage', 0, 0, -30, 1, 1);
  // Leave the crescent round on a wide screen. Extra width falls on the
  // clouds between the moon and the two towers.
  backdrop.geometry.dispose();
  backdrop.geometry = new PlaneGeometry(1, 1, 64, 1);
  const floor = new Mesh(
    new PlaneGeometry(1, 1),
    material(
      512,
      256,
      (c) => {
        const grad = c.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, '#6d367e');
        grad.addColorStop(0.3, '#341e60');
        grad.addColorStop(1, '#100c29');
        c.fillStyle = grad;
        c.fillRect(0, 0, 512, 256);
        c.strokeStyle = '#a969cc48';
        for (let x = -16; x <= 16; x++) {
          c.beginPath();
          c.moveTo(256 + x * 13, 0);
          c.lineTo(256 + x * 54, 256);
          c.stroke();
        }
        c.fillStyle = '#d37ccc51';
        for (let i = 0; i < 14; i++) c.fillRect(0, i * i * 1.6, 512, 1);
      },
      4,
    ),
  );
  floor.renderOrder = 7;
  scene.add(floor);
  const crowd = Array.from({ length: 6 }, (_, i) => {
    const people = paper.place(scene, 'audience', 0, 0, -23 + i * 0.6, 1, 1);
    people.renderOrder = 5 - Math.floor(i / 2);
    people.material.color.setHex(0x514291);
    return people;
  });
  const glow = material(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.16, '#ffffff98');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });
  glow.blending = AdditiveBlending;
  glow.alphaTest = 0;
  glow.transparent = true;
  glow.depthWrite = false;
  const lights = Array.from({ length: 12 }, () => {
    const light = new Mesh(new PlaneGeometry(1, 1), glow.clone());
    scene.add(light);
    return light;
  });
  const rail = new Group();
  scene.add(rail);
  const tracks = colors.map((tint, i) => {
    const x = i - 1.5;
    const lane = new Mesh(
      new PlaneGeometry(1, 1),
      material(96, 512, (c) => {
        const grad = c.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, '#201134');
        grad.addColorStop(0.7, '#191537');
        grad.addColorStop(1, '#292044');
        c.fillStyle = grad;
        c.fillRect(0, 0, 96, 512);
        c.fillStyle = tint + '1a';
        c.fillRect(0, 0, 96, 512);
        c.fillStyle = '#100b24';
        c.fillRect(0, 0, 4, 512);
        c.fillRect(92, 0, 4, 512);
        c.fillStyle = tint;
        c.fillRect(4, 0, 1, 512);
        c.fillRect(91, 0, 1, 512);
        c.fillStyle = tint + '55';
        for (let y = 0; y < 512; y += 16) {
          c.fillRect(7, y, 1, 8);
          c.fillRect(88, y, 1, 8);
        }
        for (let y = 0; y < 512; y += 64) c.fillRect(8, y, 80, 1);
      }),
    );
    lane.position.x = x;
    rail.add(lane);
    const drum = new Group();
    scene.add(drum);
    const band = (r: number, y: number, h: number, m: MeshBasicMaterial) => {
      const obj = new Mesh(new CylinderGeometry(r, r, h, 48), m);
      obj.position.y = y;
      drum.add(obj);
      return obj;
    };
    const gold = new MeshBasicMaterial({ color: 0xffbc67 });
    const dark = new MeshBasicMaterial({ color: 0x271632 });
    band(
      0.445,
      -0.34,
      0.65,
      material(384, 96, (c) => {
        c.fillStyle = tint;
        c.fillRect(0, 0, 384, 96);
        const grad = c.createLinearGradient(0, 0, 0, 96);
        grad.addColorStop(0, '#150a25ca');
        grad.addColorStop(0.35, '#190c3133');
        grad.addColorStop(1, '#120622e0');
        c.fillStyle = grad;
        c.fillRect(0, 0, 384, 96);
        for (let j = 0; j <= 384; j += 24) {
          c.fillStyle = '#33112a';
          c.fillRect(j - 2, 0, 5, 96);
          c.fillStyle = '#ffe495';
          c.fillRect(j, 8, 2, 80);
          c.fillRect(j - 2, 14, 6, 6);
          c.fillRect(j - 2, 76, 6, 6);
        }
      }),
    );
    band(0.465, -0.64, 0.061, gold);
    band(0.475, -0.09, 0.14, dark);
    band(0.48, -0.076, 0.049, gold);
    const head = band(
      0.445,
      0,
      0.04,
      material(128, 128, (c) => {
        const grad = c.createRadialGradient(55, 44, 2, 64, 64, 64);
        grad.addColorStop(0, '#fffaec');
        grad.addColorStop(0.34, tint);
        grad.addColorStop(1, '#381439');
        c.fillStyle = grad;
        c.fillRect(0, 0, 128, 128);
        for (const r of [39, 54, 59]) {
          c.beginPath();
          c.arc(64, 64, r, 0, tau);
          c.strokeStyle = r === 54 ? tint : '#ffe9bc';
          c.lineWidth = 3;
          c.stroke();
        }
        c.translate(64, 64);
        c.rotate(Math.PI / 4);
        c.strokeStyle = '#fff0b6';
        c.lineWidth = 4;
        c.strokeRect(-12, -12, 24, 24);
      }),
    );
    const pulse = new Mesh(new PlaneGeometry(1.6, 1.1), glow.clone());
    pulse.material.color.set(tint);
    scene.add(pulse);
    const note = material(128, 48, (c) => {
      c.fillStyle = '#110c29';
      c.fillRect(2, 4, 124, 40);
      c.fillStyle = tint;
      c.fillRect(6, 7, 116, 34);
      c.fillStyle = '#ffffff';
      c.fillRect(10, 9, 108, 5);
      c.fillStyle = '#16082872';
      c.fillRect(9, 32, 110, 6);
      c.translate(64, 24);
      c.rotate(Math.PI / 4);
      c.fillStyle = '#301942';
      c.fillRect(-15, -15, 30, 30);
      c.fillStyle = '#fffada';
      c.fillRect(-10, -10, 20, 20);
    });
    note.alphaTest = 0.45;
    note.depthTest = false;
    const notes = Array.from({ length: 10 }, () => {
      const mesh = new Mesh(new PlaneGeometry(0.89, 0.29), note);
      mesh.renderOrder = 9;
      scene.add(mesh);
      return mesh;
    });
    return { x, lane, drum, head, pulse, notes };
  });
  const demo = SONGS[1];
  const chart = chartOf(demo).map((n) => ({ ...n, hit: -1 }));
  let width = 0,
    height = 0,
    focal = 0,
    frontY = 0,
    backY = 0;
  function layout() {
    width = innerWidth;
    height = innerHeight;
    const span = Math.min(width * 0.96, Math.max(288, height * 1.12));
    focal = (span * FRONT) / 4;
    camera.fov = (360 / Math.PI) * Math.atan((height * 0.5) / focal);
    camera.updateProjectionMatrix();
    layer.style.setProperty('--span', span + 'px');
    if (desk) desk.span = span;
    const aspect = Math.max(1.12, camera.aspect);
    const { position, uv } = backdrop.geometry.attributes;
    for (let j = 0; j < position.count; j++) {
      const u = uv.getX(j) - 0.5;
      const extra = Math.max(0, Math.min(1, (Math.abs(u) - 0.17) / 0.2));
      const k = 1.1 / aspect;
      position.setX(j, u * k + Math.sign(u) * 0.5 * (1 - k) * extra);
    }
    position.needsUpdate = true;
    backdrop.scale.set((aspect * height * 30) / focal, (0.55 * height * 30) / focal, 1);
    backdrop.position.y = (0.233 * height * 30) / focal;
    floor.position.set(0, (-0.18 * height * 27) / focal, -27);
    floor.scale.set((width * 27) / focal, (0.72 * height * 27) / focal, 1);
    crowd.forEach((obj, i) => {
      const side = i % 2 ? 1 : -1,
        row = Math.floor(i / 2);
      const unit = (-obj.position.z * height) / focal;
      const w = Math.max(0.63, camera.aspect * 0.69);
      obj.scale.set((row % 2 ? -1 : 1) * w * unit, w * 0.29 * unit, 1);
      obj.position.x = side * unit * (w * 0.5 + 0.06 - row * 0.08);
    });
    frontY = ((0.5 - LINE) * height * FRONT) / focal;
    backY = ((0.5 - START) * height * BACK) / focal;
    const length = Math.hypot(backY - frontY, BACK - FRONT);
    rail.position.set(0, (frontY + backY) / 2 - 0.04, -(FRONT + BACK) / 2 - 0.1);
    rail.rotation.x = -Math.atan2(BACK - FRONT, backY - frontY);
    tracks.forEach(({ lane, drum, x, pulse }) => {
      lane.scale.y = length;
      drum.position.set(x, frontY, -FRONT);
      drum.rotation.x = 0.51;
      pulse.position.set(x, frontY, -FRONT + 0.12);
    });
  }
  let playing = false;
  return {
    idle: () => !!desk && !playing,
    update() {
      camera.rotation.set(0, 0, 0);
      if (width !== innerWidth || height !== innerHeight) layout();
      const run = desk?.step();
      playing = !!run;
      const t = run?.time ?? (desk ? -1 : (((performance.now() - kit.since) / 1000) % 10) + 2.6);
      const song = run?.song ?? demo,
        beat = t / beatOf(song);
      const pulse = t < 0 ? 0 : (1 - (beat % 1)) ** 2,
        energy = Math.min(1, (run?.combo ?? 0) / 22);
      backdrop.material.color.setScalar(0.76 + energy * 0.21 + pulse * 0.03);
      crowd.forEach((obj, i) => {
        const row = Math.floor(i / 2);
        obj.position.y = ((-0.006 - 0.125 * row + 0.014 * Math.sin(beat * tau + i) * kit.motion) * -obj.position.z * height) / focal;
      });
      lights.forEach((light, i) => {
        const lane = i % 4,
          d = 18;
        light.position.set(((i - 5.5) * 0.57 * height * d) / focal / 6, ((0.19 + 0.013 * Math.sin(i)) * height * d) / focal, -d);
        light.scale.setScalar(((0.08 + pulse * 0.038 + energy * 0.055) * height * d) / focal);
        light.material.color.set(colors[lane]);
        light.material.opacity = (i + Math.floor(beat)) % 2 === 0 ? 0.86 : 0.36;
      });
      tracks.forEach(({ drum, head, pulse: burst, notes, x }, i) => {
        const age = run ? t - run.pressedAt[i] : 10;
        const down = run?.held[i] || age < 0.09;
        drum.position.y = frontY - (down ? 0.058 : 0);
        head.material.color.setScalar(down ? 1.85 : 0.96);
        burst.material.opacity = Math.max(0, 1 - age * 5) * 0.9 + 0.09 * pulse;
        let n = 0;
        for (const note of run?.notes ?? (desk ? [] : chart)) {
          if (note.at - t > song.fall) break;
          if (note.lane !== i || note.hit !== -1 || n >= notes.length) continue;
          const u = (note.at - t) / song.fall;
          if (u < -0.14) continue;
          const d = 1 / ((1 - u) / FRONT + u / BACK);
          const mesh = notes[n++];
          mesh.position.set(x, ((0.5 - LINE + u * (LINE - START)) * height * d) / focal, -d);
          mesh.visible = true;
        }
        for (; n < notes.length; n++) notes[n].visible = false;
      });
    },
    dispose() {
      paper.dispose();
      glow.dispose();
      if (desk) desk.wake = undefined;
    },
  };
}
