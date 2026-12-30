import {
  CanvasTexture,
  CylinderGeometry,
  MeshLambertMaterial,
  RepeatWrapping,
  LinearFilter,
  SRGBColorSpace,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  BoxGeometry,
  TorusKnotGeometry,
  MeshStandardMaterial,
  HemisphereLight,
  DirectionalLight,
} from 'three';
import { ARTS_SIGHTS } from '../../game/sights/arts';
import { indoor, wood, brass, gold, panel, params, pictures, draw, fine, tiled, kitArts } from './arts';
import type { Kit } from '../viewer';

export const view = 'room',
  leave = '그만 보기';
const works = ARTS_SIGHTS.arts_gallery;
const art = pictures('gallery', ['frame', 'light', 'vase', 'bust', 'ivory', 'marble', 'parquet', ...works.map((_, i) => 'art' + i)]);
export const load = art.load;

export function build(kit: Kit) {
  const { scene, camera, layer } = kit;
  const { m, b, lamp, finish, mat } = indoor(kit, true);
  const night = kit.night,
    late = kit.phase === 'sunset';
  mat.uniforms.shade.value.setRGB(
    ...(night ? ([0.48, 0.47, 0.65] as const) : late ? ([0.87, 0.8, 0.76] as const) : ([0.88, 0.84, 0.85] as const)),
  );
  mat.uniforms.sun.value.setRGB(
    ...(night ? ([0.32, 0.28, 0.31] as const) : late ? ([0.58, 0.49, 0.41] as const) : ([0.57, 0.55, 0.54] as const)),
  );
  mat.uniforms.rough.value = 0.6;
  const query = params();
  const grain = (seed: number) => {
    let state = seed;
    return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  };
  const rand = grain(6);
  camera.fov = 60;
  camera.updateProjectionMatrix();
  const start = Math.min(7, Math.max(0, kitArts(kit)?.work ?? (Number(query.get('work')) || 0)));
  const origin = new Vector3();

  const previous = new Vector3();
  const floor = tiled(art.image('parquet'), 22, 16, 1.7);
  floor.material.color.setHex(night ? 0x77719a : late ? 0xffddbb : 0xffffff).multiplyScalar(1.45);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(11, 0.016, 8);
  scene.add(floor);
  kit.press(floor, () => {
    if (!enter) {
      focus = -1;
      turning = -1;
    }
  });

  for (const s of [0, 1]) {
    const plaster = night ? 0x837e9b : late ? 0xf0dece : 0xefe8dc;
    b(plaster, 11, 3.5, s * 16, 22, 7, 0.26, 0, true);
    b(wood, 11, 0.49, s * 16, 22, 0.98, 0.35, 0, false, 'wood');
    b(wood, s * 22, 0.49, 8, 0.35, 0.98, 16, 0, false, 'wood');
    for (let k = 0; k <= 22; k++) {
      b(0x995b34, k, 0.5, s * 16, 0.047, 0.88, 0.4);
      if (k <= 16) b(0x995b34, s * 22, 0.5, k, 0.4, 0.88, 0.047);
    }
    b(plaster, s * 22, 3.5, 8, 0.26, 7, 16, 0, true);
    for (const y of [0.11, 0.96, 4.44, 4.54, 6.43, 6.61]) {
      b(0xeacdab, 11, y, s * 16, 22, 0.13, 0.49);
      b(0xeacdab, s * 22, y, 8, 0.49, 0.13, 16);
    }
  }
  // Damask above the panelling, on the four walls.
  for (let k = 0; k < 4; k++) {
    const along = k % 2 ? 16 : 22;
    const paper = tiled(art.image('ivory'), along, 5.4, 2.2);
    paper.material.color.setHex(night ? 0x8b86a6 : late ? 0xfae2cc : 0xfdf6ea);
    paper.position.set([11, 0.14, 11, 21.86][k], 3.72, [0.14, 8, 15.86, 8][k]);
    paper.rotation.y = [0, Math.PI / 2, Math.PI, -Math.PI / 2][k];
    scene.add(paper);
  }
  const veins = new CanvasTexture(art.image('marble'));
  veins.colorSpace = SRGBColorSpace;
  veins.wrapS = veins.wrapT = RepeatWrapping;
  veins.repeat.set(1, 4);
  veins.anisotropy = 8;
  const marble = new MeshLambertMaterial({ map: veins, color: night ? 0x8a86ac : late ? 0xf0d2bc : 0xf0e8de });
  marble.addEventListener('dispose', () => veins.dispose());
  const pillar = new CylinderGeometry(0.2, 0.215, 7, 36);
  for (let i = 0; i <= 5; i++) {
    for (const side of [0, 1]) {
      const x = side ? 0.3 : 3.5 + 4 * i,
        z = side ? 1.55 + i * 4 : 0.3;
      if (x > 22 || z > 16) continue;
      const column = new Mesh(pillar, marble);
      column.position.set(x, 3.5, z);
      column.rotation.y = i * 1.9 + side;
      scene.add(column);
      for (const y of [0.24, 0.55, 4.2, 4.44, 6.55]) {
        m.add('tube', 0xe6c8a3, new Vector3(x, y, z), 0.62, 0.12, 0.62);
        m.add('tube', 0xf3dcbc, new Vector3(x, y + 0.09, z), 0.53, 0.07, 0.53);
      }
    }
  }
  b(night ? 0x303660 : late ? 0xffbd75 : 0xcde9ff, 11, 7, 8, 22, 0.17, 16, 0, true);
  for (let i = 0; i <= 22; i += 22 / 3) b(0x342d33, i, 6.81, 8, 0.065, 0.19, 16);
  for (let i = 0; i <= 16; i += 8) b(0x342d33, 11, 6.81, i, 22, 0.19, 0.075);
  // Soft painted contact shadows and pools of light below the skylight.
  const soft = draw(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, '#fff0');
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });
  function glow(x: number, y: number, z: number, w: number, d: number, lit = false) {
    const spot = panel(soft, w, d);
    spot.material.transparent = true;
    spot.material.alphaToCoverage = false;
    spot.material.alphaTest = 0;
    spot.material.depthWrite = false;
    spot.material.color.setHex(lit ? 0xffedbf : 0x482232);
    spot.material.opacity = lit ? 0.45 : 0.53;
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(x, y, z);
    scene.add(spot);
    return spot;
  }
  for (const x of [6, 14]) glow(x, 0.033, 10.5, 5, 2.4);
  for (const x of [3, 7, 11, 15, 19]) {
    glow(x, 0.027, 5, 5, 8, true);
    b(0xe8cab2, x, 3.46, 15.77, 0.56, 6.9, 0.36);
    const artWindow = panel(art.image(night ? 'art0' : 'art1'), 3.5, 4.48);
    artWindow.material.map!.repeat.set(0.2, 0.48);
    artWindow.material.map!.offset.set((19 - x) / 20, 0.34);
    artWindow.position.set(x, 3.64, 15.82);
    artWindow.rotation.y = Math.PI;
    scene.add(artWindow);
    for (const dx of [-1, 0, 1]) b(0xe4c79d, x + dx, 3.64, 15.76, 0.105, 4.52, 0.12);
    for (const y of [1.36, 2.73, 4.16, 5.88]) b(0xe4c79d, x, y, 15.76, 3.56, 0.14, 0.11);
  }
  for (const x of [7, 14]) {
    for (const s of [0, 2]) {
      m.post(brass, x + s, 0.51, 3, 0.07, 1);
      m.ball(gold, x + s, 1.06, 3, 0.18);
      m.post(brass, x + s, 0.09, 3, 0.34, 0.15);
    }
    const path = (u: number) => new Vector3(x + u * 2, 1 - 0.29 * Math.sin(u * Math.PI), 3);
    for (let j = 0; j < 12; j++) m.rope(0xb12c32, path(j / 12), path((j + 1) / 12), 0.072);
  }
  for (const x of [6, 14]) {
    b(wood, x, 0.45, 10.5, 3.12, 0.21, 1);
    b(0xa33030, x, 0.62, 10.5, 3.05, 0.2, 0.96, 0, false, 'cloth');
    for (const dx of [-1.32, 1.32]) b(wood, x + dx, 0.21, 10.5, 0.2, 0.42, 0.77);
  }

  for (const z of [3, 8, 13]) {
    const pane = panel(art.image(night ? 'art0' : 'art2'), 3.1, 3.9);
    pane.material.map!.repeat.set(1 / 3, 0.61);
    pane.material.map!.offset.set((z - 3) / 15, 0.25);
    pane.position.set(21.78, 3.3, z);
    pane.rotation.y = -Math.PI / 2;
    scene.add(pane);
    for (const dy of [-1.94, 0, 1.94]) b(0xe3c498, 21.69, 3.3 + dy, z, 0.15, 0.12, 3.29);
    for (const dz of [-1.6, 0, 1.6]) b(0xe3c498, 21.69, 3.3, z + dz, 0.15, 3.94, 0.1);
  }
  const spot = new DirectionalLight(0xffddad, 2.5);
  spot.position.set(3, 7, 2);
  scene.add(spot, new HemisphereLight(0xffeee0, 0x9484a1, 1.5));
  let turning = -1;
  const statues = [
    [11, 8],
    [4, 12],
    [13.5, 10],
  ].map(([x, z], i) => {
    glow(x, 0.03, z, 3.9, 3.4);
    const g = new Group();
    g.position.set(x, 1.22, z);
    scene.add(g);
    b(0xf6e4cd, x, 0.61, z, 1.35, 1.22, 1.35, 0, false, 'stone');
    for (const y of [0.1, 1.18]) b(0xfff0de, x, y, z, 1.53, 0.13, 1.53);
    if (i === 0) {
      const patina = new CanvasTexture(
        fine(256, 96, 3, (c) => {
          c.fillStyle = '#548576';
          c.fillRect(0, 0, 256, 96);
          for (let j = 0; j < 4100; j++) {
            c.fillStyle = rand() > 0.52 ? '#1d443b68' : '#9ac8ae39';
            c.beginPath();
            c.ellipse(rand() * 256, rand() * 96, 0.5 + rand() * 6, 0.5 + rand() * 2, 0, 0, 7);
            c.fill();
          }
          for (let j = 0; j < 180; j++) {
            c.fillStyle = '#ecc57c97';
            c.fillRect(rand() * 256, rand() * 96, rand() * 7, 1);
          }
        }),
      );
      patina.colorSpace = SRGBColorSpace;
      const bronze = new Mesh(
        new TorusKnotGeometry(0.66, 0.19, 180, 20, 2, 3),
        new MeshStandardMaterial({ map: patina, roughness: 0.38, metalness: 0.32 }),
      );
      bronze.material.addEventListener('dispose', () => patina.dispose());
      bronze.scale.y = 1.66;
      bronze.rotation.y = -0.76;
      bronze.position.y = 1.61;
      g.add(bronze);
    } else {
      const shape = panel(art.image(i === 1 ? 'bust' : 'vase'), i === 1 ? 1.13 : 0.72, 1.58);
      shape.material.side = DoubleSide;
      shape.position.y = 0.79;
      shape.rotation.y = -1.02;
      g.add(shape);
      if (i === 2) {
        const glass = new Mesh(
          new BoxGeometry(1.2, 1.85, 1.2),
          new MeshBasicMaterial({ transparent: true, opacity: 0.14, color: 0xa2ddff, depthWrite: false }),
        );
        glass.position.y = 0.94;
        g.add(glass);
        for (const dx of [-0.59, 0.59]) for (const dz of [-0.59, 0.59]) b(brass, x + dx, 2.15, z + dz, 0.035, 1.87, 0.035);
      }
    }
    kit.press(g, () => {
      turning = i;
      focus = -1;
    });
    return g;
  });
  const tick = finish();
  const title = document.createElement('div');
  title.style.cssText = 'position:absolute;bottom:7%;color:white;font-size:21px;text-shadow:0 1px 4px #281006,1px 1px 2px #281006';
  layer.append(title);
  const frames = works.map(({ x, y }, i) => {
    const g = new Group();
    scene.add(g);
    const side = x === 0;
    g.position.set(side ? 0.24 : x + 0.5, 2.15, side ? y + 0.5 : 0.24);
    g.rotation.y = side ? Math.PI / 2 : 0;
    const border = panel(art.image('frame'), 3.02, 2.31);
    border.position.set(0, 0.005, 0.06);
    const picture = panel(art.image('art' + i), 2.58, 1.7);
    const lampHead = panel(art.image('light'), 1.43, 0.57);
    lampHead.position.set(0, 1.46, 0.32);
    g.add(picture, border, lampHead);
    lamp(side ? 0.65 : x + 0.5, 3.48, side ? y + 0.5 : 0.65, 0.11);
    const wash = panel(soft, 3.8, 2.9);
    wash.position.set(0, 1, 0.095);
    wash.material.color.setHex(0xffce79);
    wash.material.transparent = true;
    wash.material.depthWrite = false;
    wash.material.alphaToCoverage = false;
    wash.material.alphaTest = 0;
    wash.material.opacity = 0.15;
    g.add(wash);
    picture.position.y = -0.065;
    const mirror = picture.clone();
    mirror.rotation.x = -Math.PI / 2;
    mirror.scale.y = -1;
    mirror.position.set(0, -2.12, 1.25);
    mirror.material = picture.material.clone();
    mirror.material.side = DoubleSide;
    mirror.material.transparent = true;
    mirror.material.opacity = 0.135;
    g.add(mirror);
    kit.press(picture, () => select(i));
    kit.press(border, () => select(i));
    return g;
  });
  let focus = -1,
    enter = query.has('inside'),
    zoom = enter ? 1 : 0,
    kick = 0;
  function select(i: number) {
    if (enter) {
      kick = 1;
      redraw = 0;
      return;
    }
    turning = -1;
    if (focus === i && camera.position.distanceTo(origin) < 0.6) {
      if (enter) kick = 1;
      else enter = true;
    }
    focus = i;
    const frame = frames[i];
    origin.set(0, 0, 3.33).applyQuaternion(frame.quaternion).add(frame.position);
  }
  const inside = enter;
  enter = false;
  select(Math.max(0, Math.min(7, start)));
  enter = inside;
  camera.position.copy(origin);
  kit.yaw = frames[focus].rotation.y;
  if (query.has('hall')) {
    focus = -1;
    camera.position.set(2.9, 2.05, 9.53);
    kit.yaw = innerWidth < innerHeight ? -1.28 : -1.04;
    if (innerWidth < innerHeight) {
      camera.position.set(2.7, 2.05, 10.3);
      kit.yaw = -1.15;
    }
  }
  const leaveButton = layer.querySelector('button')!;
  function back() {
    if (!enter) return false;
    kit.pitch = 0;
    kit.yaw = head;
    enter = false;
    return true;
  }
  const opts = kitArts(kit);
  if (opts) opts.back = back;
  leaveButton.onclick = () => {
    if (!back()) kit.onLeave();
  };

  const viewPanel = fine(768, 512, 1.5, () => {}),
    c = viewPanel.getContext('2d')!;
  const fish = fine(52, 24, 5, (f) => {
    const body = f.createLinearGradient(0, 3, 0, 22);
    ['#ffe0a0', '#f79648', '#d8582f', '#8f3340'].forEach((color, i) => body.addColorStop(i / 3, color));
    f.fillStyle = '#e2703a';
    for (const [x, y, u, v, w, h] of [[13, 12, 6, 3, 1, 3], [13, 12, 7, 20, 2, 22], [24, 6, 21, 0, 34, 4], [27, 18, 22, 23, 33, 20]]) {
      f.beginPath();
      f.moveTo(x, y);
      f.quadraticCurveTo(u, v, w, h);
      f.quadraticCurveTo((x + w) / 2 + 3, (y + h) / 2, x + 7, y);
      f.fill();
    }
    f.fillStyle = body;
    f.beginPath();
    f.moveTo(10, 12);
    f.bezierCurveTo(20, 1, 42, 2, 50, 12);
    f.bezierCurveTo(42, 22, 20, 21, 10, 12);
    f.fill();
    f.strokeStyle = '#ffeec566';
    f.lineWidth = 0.7;
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 3; k++) {
        f.beginPath();
        f.arc(18 + j * 4.4, 8.4 + k * 3.4, 2.1, -1.2, 1.2);
        f.stroke();
      }
    f.fillStyle = '#fff6d8';
    f.beginPath();
    f.arc(43.4, 10.2, 1.9, 0, 7);
    f.fill();
    f.fillStyle = '#422337';
    f.beginPath();
    f.arc(43.8, 10.2, 1.1, 0, 7);
    f.fill();
  });
  // Each splinter is a fan of flat faces around an off-centre ridge.
  const shards = [
    [[4, 1], [10, 3], [12, 8], [6, 12], [1, 8], [1, 4]],
    [[3, 1], [9, 0], [10, 5], [7, 11], [2, 12], [0, 6]],
  ].map((rim, n) =>
    fine(13, 13, 5, (f) => {
      rim.forEach(([x, y], j) => {
        const [u, v] = rim[(j + 1) % rim.length];
        f.fillStyle = ['#f5fbff', '#add8f6', '#659ed2', '#487fb7', '#84beeb', '#d9eeff'][j];
        f.beginPath();
        f.moveTo(x, y);
        f.lineTo(u, v);
        f.lineTo(5 + n, 5);
        f.fill();
      });
    }),
  );
  const deep = panel(viewPanel, 2.58, 1.7);
  // It is repainted many times a second, so it goes up without smaller copies.
  deep.material.map!.generateMipmaps = false;
  deep.material.map!.minFilter = LinearFilter;
  deep.visible = false;
  deep.position.z = 0.019;
  // The far sky stays nearly fixed. Land and the foreground edge have their own
  // depth profile. Moving the vertices keeps the brush strokes continuous.
  deep.geometry.dispose();
  deep.geometry = new PlaneGeometry(2.58, 1.7, 64, 42);
  const vertices = deep.geometry.attributes.position,
    uv = deep.geometry.attributes.uv;
  const horizon = [0.38, 0.4, 0.47, 0.53, 0.61, 0.51, 0.54, 0.53];
  let oldX = Infinity,
    oldY = Infinity,
    oldWork = -1;
  function relief(i: number, x: number, y: number) {
    if (oldWork === i && Math.abs(oldX - x) + Math.abs(oldY - y) < 0.003) return;
    oldX = x;
    oldY = y;
    oldWork = i;
    for (let n = 0; n < vertices.count; n++) {
      const a = uv.getX(n),
        b = 1 - uv.getY(n);
      const near = Math.max(0, (b - horizon[i]) / (1 - horizon[i]));
      const side = i === 0 || i === 3 || i === 6 ? Math.max(0, 1 - a * 4) * 0.48 : 0;
      const d = 0.12 + Math.min(1, near * near + side);
      vertices.setXYZ(n, (a - 0.5) * 2.69 + x * d * 0.102, (0.5 - b) * 1.68 - 0.075 - y * d * 0.071, d * 0.044);
    }
    vertices.needsUpdate = true;
  }
  const source = new Image();
  const temp = new Vector3();
  previous.copy(camera.position);
  let clock = 0,
    last = -1,
    redraw = 0;
  const circle = (x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  function animate(i: number) {
    const src = source.complete && source.naturalWidth ? source : art.image('art' + i);
    const t = 1 - kick;
    c.drawImage(src, 0, 0, 768, 512);
    if ([1, 2, 4].includes(i)) {
      const drift = 4 * Math.sin(clock * 0.24);
      c.save();
      c.globalAlpha = 0.45;
      c.drawImage(src, src.width * 0.19, 0, src.width * 0.4, src.height * 0.24, 146 + drift, 0, 307, 123);
      c.restore();
    }
    if (i === 0 || i === 1 || i === 6) {
      c.fillStyle = '#fff5bcaa';
      const cx = i === 0 ? 625 : i === 1 ? 140 : 391,
        cy = i === 0 ? 204 : i === 1 ? 212 : 296;
      for (let j = 0; j < 35; j++)
        c.fillRect(cx + Math.sin(j * 4.74) * 34, cy + ((j * 13) % 75), 5 + 4 * Math.sin(clock * 4 + j), 1.6);
    }
    if (i === 7) {
      const g = c.createRadialGradient(522, 269, 2, 522, 269, 73 + 8 * Math.sin(clock * 12));
      g.addColorStop(0, '#ffdd7777');
      g.addColorStop(1, '#fb661100');
      c.fillStyle = g;
      circle(522, 269, 85);
      c.drawImage(
        src,
        0.643 * src.width,
        0.409 * src.height,
        0.072 * src.width,
        0.109 * src.height,
        494 + 2 * Math.sin(clock * 11),
        209 + 3 * Math.sin(clock * 8),
        55,
        56,
      );
    }
    if (kick > 0) {
      c.save();
      c.globalAlpha = Math.min(1, kick * 4);
      if (i === 0) {
        const x = 468 - kick * 184, y = 308 - Math.sin(t * Math.PI) * 91;
        c.fillStyle = '#c8e7f7bf';
        for (let j = 0; j < 6; j++) {
          const lag = t - 0.045 * j;
          if (lag > 0 && lag < 0.53) {
            circle(276 + 146 * lag, 308 - (48 + 18 * Math.sin(j * 4)) * Math.sin(lag * 5.9), 1.3);
          }
        }
        c.translate(x, y);
        c.rotate(1.32 * (t - 0.5));
        c.drawImage(fish, -26, -13, 51, 22);
      } else if (i === 1) {
        c.translate(619, 83);
        c.fillStyle = '#ffe398';
        circle(0, 0, 9);
        c.scale(Math.cos((t - 0.32) * 2 * Math.PI), 1);
        const beam = c.createLinearGradient(0, 0, -550, 0);
        beam.addColorStop(0, '#fff6aece');
        beam.addColorStop(1, '#ffdf8c00');
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-550, -75);
        c.lineTo(-550, 118);
        c.fill();
      } else if (i === 2) {
        c.strokeStyle = '#372b42';
        c.lineWidth = 3;
        for (let j = 0; j < 14; j++) {
          const x = 80 + t * 545 + j * 13,
            y = 238 - 113 * Math.sin(t * 2.2) + Math.sin(j * 5.2) * 36;
          const wing = Math.cos(t * 45 + j) * 8;
          c.beginPath();
          c.moveTo(x - 10, y - wing);
          c.quadraticCurveTo(x - 4, y - wing, x, y + 3);
          c.quadraticCurveTo(x + 4, y - wing, x + 10, y - wing);
          c.stroke();
        }
      } else if (i === 4) {
        const x = 102 + t * 538,
          y = 175 - 57 * Math.sin(t * 3);
        c.save();
        c.translate(x, y);
        c.beginPath();
        c.moveTo(-43, -6);
        c.lineTo(-19, -12);
        c.lineTo(-8, -43);
        c.lineTo(4, -44);
        c.lineTo(13, -17);
        c.lineTo(47, -12);
        c.lineTo(33, -1);
        c.lineTo(14, 1);
        c.lineTo(6, 22);
        c.lineTo(-9, 24);
        c.lineTo(-14, 2);
        c.closePath();
        c.clip();
        c.drawImage(src, src.width * 0.002, src.height * 0.283, src.width * 0.177, src.height * 0.229, -54, -48, 108, 96);
        c.restore();
      } else if (i === 5) {
        for (let j = 0; j < 11; j++) {
          const x = 537 + j * 12 - 158 * t + 14 * Math.sin(j * 4),
            y = Math.min(305, 142 + 322 * t * t + j * 6 + Math.cos(j * 5) * 41);
          if (y < 305) {
            const size = 13 + ((j * 7) % 17);
            c.save();
            c.translate(x, y);
            c.rotate((j % 2 ? -1 : 1) * (t * 2.4 - 0.4));
            c.drawImage(shards[j % 2], -size / 2, -size / 2, size, size);
            c.restore();
          } else {
            c.strokeStyle = '#6baccd';
            c.lineWidth = 2;
            c.beginPath();
            c.ellipse(x, 308 + j * 3, t * 48, t * 9, 0, 0, 7);
            c.stroke();
          }
        }
      } else {
        const steam = i === 6,
          sparks = i === 7;
        for (let j = 0; j < 53; j++) {
          const v = (t + j * 0.127) % 1;
          const x = (steam ? 380 : sparks ? 521 : 365) + (sparks ? 70 : 252) * Math.sin(j * 11.5) + Math.sin(6 * v + j) * 25;
          const y = (steam ? 334 : sparks ? 284 : 365) - v * (sparks ? 149 : 228);
          c.fillStyle = steam ? '#fff7ed2b' : sparks ? '#ffc648' : '#fcf6a6bb';
          circle(x, y, steam ? 12 + v * 19 : 2 + (j % 3));
          if (steam && j < 12) {
            c.strokeStyle = '#fff';
            c.beginPath();
            c.arc(x, 329 - 58 * Math.sin(t * Math.PI + j * 0.13), 5, 0, 7);
            c.stroke();
          }
        }
      }
      c.restore();
    }
    deep.material.map!.needsUpdate = true;
  }
  let head = 0;
  kit.press(deep, () => {
    kick = 1;
    redraw = 0;
  });
  return {
    update(_: number, dt: number) {
      tick(dt);
      clock += dt;
      redraw -= dt;
      kick = Math.max(0, kick - dt * 0.58);
      if (turning >= 0) statues[turning].rotation.y += dt * 0.46;
      zoom += (Number(enter) - zoom) * (1 - Math.exp(-6 * dt));
      if (focus >= 0) {
        camera.position.copy(previous);
        if (focus !== last) {
          head = frames[focus].rotation.y;
          source.src = import.meta.env.BASE_URL + works[focus].pictures[focus].day;
          frames[focus].add(deep);
          last = focus;
        }
        if (enter) kit.yaw = Math.max(head - 0.55, Math.min(head + 0.55, kit.yaw));
        if (enter) kit.pitch = Math.max(-0.35, Math.min(0.35, kit.pitch));
        temp.copy(origin);
        const distance = 1.235 / Math.max(1, camera.aspect / 1.56);
        const fov = 60 + (1 - zoom) * Math.min(41, Math.max(0, 92 * (0.94 - camera.aspect)));
        if (Math.abs(camera.fov - fov) > 0.04) {
          camera.fov = fov;
          camera.updateProjectionMatrix();
        }
        if (zoom > 0.001) temp.lerp(frames[focus].position, zoom * (1 - distance / 3.33));
        camera.position.lerp(temp, 1 - Math.exp(-12 * dt));
        if (!enter && camera.position.distanceTo(origin) > 0.3) {
          kit.yaw += (head - kit.yaw) * (1 - Math.exp(-6 * dt));
          kit.pitch *= Math.exp(-6 * dt);
        }
        camera.rotation.set(kit.pitch * (1 - zoom), head + (kit.yaw - head) * (1 - zoom), 0, 'YXZ');
        deep.visible = zoom > 0.12;
        deep.position.z = 0.019 + Math.max(0, zoom - 0.8) * 0.28;
        if (deep.visible) relief(focus, (kit.yaw - head) / 0.55, kit.pitch / 0.35);
        if (deep.visible && redraw <= 0) {
          animate(focus);
          redraw = kick > 0 ? 1 / 24 : 1 / 12;
        }
      } else deep.visible = false;
      previous.copy(camera.position);
      const text = focus >= 0 && zoom < 0.05 && camera.position.distanceTo(origin) < 0.45 ? works[focus].name : '';
      if (title.textContent !== text) title.textContent = text;
    },
    dispose() {
      source.onload = null;
    },
  };
}
