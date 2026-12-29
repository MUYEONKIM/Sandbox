import {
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
import { indoor, wood, brass, gold, panel, params, pictures, draw, kitArts } from './arts';
import type { Kit } from '../viewer';

export const view = 'room',
  leave = '그만 보기';
const works = ARTS_SIGHTS.arts_gallery;
const art = pictures('gallery', ['frame', 'light', 'vase', 'bust', 'lake', ...works.map((_, i) => 'art' + i)]);
export const load = art.load;

export function build(kit: Kit) {
  const { scene, camera, layer } = kit;
  const { m, b, lamp, finish, mat } = indoor(kit, true);
  const night = kit.night,
    late = kit.phase === 'sunset';
  mat.uniforms.shade.value.setRGB(
    ...(night ? ([0.48, 0.47, 0.65] as const) : late ? ([0.95, 0.65, 0.46] as const) : ([0.88, 0.84, 0.85] as const)),
  );
  mat.uniforms.sun.value.setRGB(
    ...(night ? ([0.32, 0.28, 0.31] as const) : late ? ([0.66, 0.45, 0.33] as const) : ([0.59, 0.56, 0.53] as const)),
  );
  mat.fragmentShader = mat.fragmentShader.replace('c*=.38+.77', 'c*=.72+.36');
  const query = params();
  camera.fov = 60;
  camera.updateProjectionMatrix();
  const start = kitArts(kit)?.work ?? Number(query.get('work') || 0);
  const origin = new Vector3();

  const previous = new Vector3();
  const floor = new Mesh(new PlaneGeometry(22, 16), new MeshBasicMaterial({ color: 0xefe0cd, transparent: true, opacity: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(11, 0.016, 8);
  scene.add(floor);
  kit.press(floor, () => {
    if (!enter) {
      focus = -1;
      turning = -1;
    }
  });
  b(0xce9e79, 11, -0.1, 8, 22, 0.2, 16, 0, false, 'wood');
  for (const s of [0, 1]) {
    b(0xfbead6, 11, 3.5, s * 16, 22, 7, 0.26, 0, false, 'snow');
    b(0xfbead6, s * 22, 3.5, 8, 0.26, 7, 16, 0, false, 'snow');
    for (const y of [0.22, 0.52, 4.44, 4.54, 6.43, 6.61]) {
      b(0xeacdab, 11, y, s * 16, 22, 0.13, 0.49);
      b(0xeacdab, s * 22, y, 8, 0.49, 0.13, 16);
    }
  }
  for (let i = 0; i <= 5; i++) {
    for (const side of [0, 1]) {
      const x = side ? 0.3 : 3.5 + 4 * i,
        z = side ? 1.55 + i * 4 : 0.3;
      if (x > 22 || z > 16) continue;
      m.post(0xffebcf, x, 3.5, z, 0.43, 7);
      for (const y of [0.24, 0.55, 4.2, 4.44, 6.55]) m.post(0xe6c8a3, x, y, z, 0.62, 0.18);
    }
  }
  b(night ? 0x303660 : late ? 0xffbd75 : 0xcde9ff, 11, 7, 8, 22, 0.17, 16, 0, true);
  for (let i = 0; i <= 22; i++) b(0x937668, i, 6.81, 8, 0.065, 0.19, 16);
  for (let i = 0; i <= 16; i++) b(0xdabda4, 11, 6.81, i, 22, 0.19, 0.075);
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
    for (let j = 0; j < 12; j++) m.beam(0xb12c32, path(j / 12), path((j + 1) / 12), 0.072);
  }
  for (const x of [6, 14]) {
    b(wood, x, 0.45, 10.5, 3.12, 0.21, 1);
    b(0xa33030, x, 0.62, 10.5, 3.05, 0.2, 0.96, 0, false, 'cloth');
    for (const dx of [-1.32, 1.32]) b(wood, x + dx, 0.21, 10.5, 0.2, 0.42, 0.77);
  }

  for (const z of [3, 8, 13]) {
    const pane = panel(art.image(night ? 'art0' : 'art2'), 3.1, 3.9);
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
      const bronze = new Mesh(
        new TorusKnotGeometry(0.66, 0.19, 96, 9, 2, 3),
        new MeshStandardMaterial({ color: 0x4d8170, roughness: 0.49, metalness: 0.32, flatShading: true }),
      );
      bronze.scale.y = 1.66;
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
    const border = panel(art.image('frame'), 3.34, 2.18);
    border.position.z = 0.06;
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
    kit.yaw = -1.04;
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

  const viewPanel = draw(768, 512, () => {}),
    c = viewPanel.getContext('2d')!;
  const deep = panel(viewPanel, 2.58, 1.7);
  deep.visible = false;
  deep.position.z = 0.019;
  const lake = art.image('lake');
  const lakeMask = draw(768, 512, (c) => {
    c.drawImage(art.image('art0'), 0, 0, 768, 512);
    c.globalCompositeOperation = 'destination-in';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(350, 0);
    c.lineTo(135, 106);
    c.lineTo(53, 85);
    c.lineTo(34, 216);
    c.lineTo(90, 165);
    c.lineTo(101, 200);
    c.lineTo(94, 257);
    c.lineTo(150, 245);
    c.lineTo(266, 234);
    c.lineTo(248, 293);
    c.lineTo(145, 317);
    c.lineTo(56, 361);
    c.lineTo(635, 366);
    c.lineTo(768, 247);
    c.lineTo(768, 512);
    c.lineTo(0, 512);
    c.fill();
  });
  const source = new Image();
  source.src = import.meta.env.BASE_URL + works[start].pictures[start].day;
  const temp = new Vector3();
  previous.copy(camera.position);
  let clock = 0,
    last = -1,
    redraw = 0;
  function animate(i: number, dx: number, dy: number) {
    const src = source.complete && source.naturalWidth ? source : art.image('art' + i);
    if (i === 0 && !query.has('depth')) {
      c.drawImage(lake, -62 + dx * 9, -42 + dy * 8, 892, 571);
      c.drawImage(lakeMask, -62 + dx * 56, -42 + dy * 38, 892, 571);
    } else {
      for (let y = 0; y < 512; y += 2) {
        const d = Math.pow(y / 512, 2);
        c.drawImage(
          src,
          0,
          ((y + 8 - dy * (6 + 8 * d)) * src.height) / 600,
          src.width,
          (2.2 * src.height) / 600,
          -36 + dx * (6 + d * 28),
          y,
          840,
          2,
        );
      }
    }
    if (i === 0) {
      c.fillStyle = '#fff4c985';
      for (let j = 0; j < 21; j++) {
        c.fillRect(555 + ((j * 73) % 95), 226 + ((j * 31) % 112), 5 + 5 * Math.sin(clock * 4 + j), 2);
      }
      if (kick > 0) {
        c.save();
        c.translate(395 - kick * 120, 318 - Math.sin(kick * Math.PI) * 95);
        c.rotate(1.3 * (0.5 - kick));
        c.fillStyle = '#ef9849';
        c.beginPath();
        c.ellipse(0, 0, 24, 11, 0, 0, 7);
        c.fill();
        c.beginPath();
        c.moveTo(-18, 0);
        c.lineTo(-33, -14);
        c.lineTo(-33, 14);
        c.fill();
        c.restore();
      }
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
      kick = Math.max(0, kick - dt);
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
        const distance = 1.214 / Math.max(1, camera.aspect / 1.56);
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
        if (deep.visible && redraw <= 0) {
          animate(focus, (kit.yaw - head) / 0.55, kit.pitch / 0.35);
          redraw = 1 / 24;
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
