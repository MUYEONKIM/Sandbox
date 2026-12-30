import {
  BoxGeometry,
  CanvasTexture,
  DirectionalLight,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  MirroredRepeatWrapping,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import { GLAZES, SL, startShape, type WheelDesk } from '../../play/pottery';
import type { Kit } from '../viewer';
import { seed, tau } from '../kit/model';
import { draw } from './arts';
import { sheet, cutouts } from './city-art';

export const view = 'seat',
  leave = '일어나기';
const art = sheet('wheel', 'workshop wood hand tools palm', {}, 'avif');
export const load = art.load;

function texture(clay: boolean) {
  const rand = seed(54);
  const image = draw(1024, 384, (c) => {
    c.scale(2, 2);
    c.fillStyle = '#f4ede7';
    c.fillRect(0, 0, 512, 192);
    if (clay) {
      for (let i = 0; i < 125; i++) {
        const y = rand() * 192;
        c.strokeStyle = rand() < 0.5 ? '#78392d32' : '#fffbea99';
        c.beginPath();
        for (let x = 0; x <= 512; x += 8) c.lineTo(x, y + 1.5 * Math.sin((x * tau) / 512 + i));
        c.stroke();
      }
    } else {
      // A network of fine cracks under the glaze, with thicker runs just below the rim.
      const rows: number[][][] = Array.from({ length: 15 }, (_, y) =>
        Array.from({ length: 34 }, (_, x) => [x * 16 + rand() * 10 - 9, y * 15 + rand() * 12 - 10]),
      );
      c.strokeStyle = '#451b132e';
      for (let y = 1; y < rows.length; y++)
        for (let x = 1; x < 34; x++) {
          const [a, b] = rows[y][x];
          c.beginPath();
          c.moveTo(rows[y][x - 1][0], rows[y][x - 1][1]);
          c.lineTo(a, b);
          c.lineTo(rows[y - 1][x][0], rows[y - 1][x][1]);
          c.stroke();
        }
      for (let x = 0; x < 512; x += 4 + rand() * 19) {
        c.fillStyle = rand() > 0.4 ? '#85421944' : '#ffffff88';
        c.beginPath();
        c.ellipse(x, 2, 2 + rand() * 5, 6 + rand() ** 3 * 59, 0, 0, tau);
        c.fill();
      }
    }
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = rand() > 0.5 ? '#48212032' : '#fff9cf90';
      c.fillRect(rand() * 512, rand() * 192, 1, 1);
    }
  });
  const map = new CanvasTexture(image);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function lathe(profile: number[][], steps = 72) {
  return new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    steps,
  );
}

// During a drag the rings retain their topology. Only move vertices; avoid
// allocating and uploading a new mesh for every sample of the finger.
function reshape(geo: LatheGeometry, r: number[]) {
  const { position } = geo.attributes;
  const n = r.length,
    stride = 2 * n + 5;
  for (let j = 0; j <= 72; j++) {
    const a = (j * tau) / 72,
      x = Math.sin(a),
      z = Math.cos(a);
    const put = (k: number, d: number) => {
      const p = stride * j + k;
      position.setX(p, d * x);
      position.setZ(p, d * z);
    };
    put(1, r[0] - 1);
    for (let i = 0; i < n; i++) {
      put(2 + i, r[i]);
      if (i) put(stride - 1 - i, r[i] - 2.8);
    }
    put(n + 2, r[n - 1] - 0.45);
    put(n + 3, r[n - 1] - 1.4);
    put(n + 4, r[n - 1] - 2.35);
  }
  position.needsUpdate = true;
  geo.computeVertexNormals();
  // The two ends of the UV strip share the same physical edge.
  const normal = geo.attributes.normal;
  const v = new Vector3(),
    end = new Vector3();
  for (let i = 0; i < stride; i++) {
    const k = 72 * stride + i;
    v.fromBufferAttribute(normal, i).add(end.fromBufferAttribute(normal, k)).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
    normal.setXYZ(k, v.x, v.y, v.z);
  }
  geo.boundingSphere = null;
}
function vessel(r: number[]) {
  const outer = r.map((radius, i) => [radius, i * SL + 1]);
  const top = r.at(-1)!,
    h = r.length * SL;
  const inside = outer
    .slice(1)
    .reverse()
    .map(([d, y]) => [d - 2.8, y]);
  const geo = lathe([[0, 0], [r[0] - 1, 0], ...outer, [top - 0.45, h - 0.35], [top - 1.4, h], [top - 2.35, h - 0.35], ...inside, [0, 4]]);
  const { uv, position } = geo.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i) / h);
  return geo;
}

export function build(kit: Kit) {
  const { scene, camera, layer } = kit;
  const deskState = (kit as Kit & { desk?: WheelDesk }).desk;
  const preview = startShape();
  if (deskState) {
    layer.classList.add('wheel');
    layer.querySelector('canvas')!.after(deskState.canvas);
    layer.append(deskState.tools);
    const point = new Vector3();
    deskState.point = (e) => {
      point.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5).unproject(camera);
      point
        .sub(camera.position)
        .multiplyScalar(-camera.position.z / point.z)
        .add(camera.position);
      return { d: Math.abs(point.x), h: point.y };
    };
  }
  camera.near = 10;
  camera.far = 800;
  const paper = cutouts(kit, art.image);
  const wall = paper.solid(scene, 'workshop', 0, 0, -160, 1, 1);
  const desk = paper.solid(scene, 'wood', 0, -17, -26, 1300, 425);
  desk.renderOrder = 7;
  desk.rotation.x = -Math.PI / 2;
  const planks = desk.material.map!;
  planks.wrapS = planks.wrapT = MirroredRepeatWrapping;
  planks.repeat.set(7, 2);
  planks.anisotropy = 4;
  desk.material.color.setHex(kit.night ? 0xbb9caa : 0xe4ba96);
  const sun = new DirectionalLight(kit.phase === 'sunset' ? 0xffb678 : 0xffe2c7, 2.05);
  sun.position.set(-5, 7, 4);
  scene.add(sun, new HemisphereLight(0xfff0e2, 0xe8afb4, 1.42));
  const wet = texture(true),
    glaze = texture(false);
  const body = (parent: Object3D, profile: number[][], color: number, x = 0, y = 0, z = 0) => {
    const obj = new Mesh(lathe(profile), new MeshPhongMaterial({ color }));
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };
  const ring = (parent: Object3D, r: number, w: number, y: number, color: number) => {
    const mesh = new Mesh(new RingGeometry(r - w, r, 96), new MeshBasicMaterial({ color }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    parent.add(mesh);
    return mesh;
  };
  const soft = new CanvasTexture(
    draw(96, 96, (c) => {
      const fall = c.createRadialGradient(48, 48, 1, 48, 48, 48);
      fall.addColorStop(0, '#270d12de');
      fall.addColorStop(0.68, '#2c0d1580');
      fall.addColorStop(1, '#23051700');
      c.fillStyle = fall;
      c.fillRect(0, 0, 96, 96);
    }),
  );
  function shadow(x: number, y: number, z: number, w: number, d: number) {
    const mesh = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    scene.add(mesh);
  }
  const tools = paper.place(scene, 'tools', 100, -16.5, -10, 102);
  tools.rotation.set(-Math.PI / 2, 0, -0.26);
  shadow(102, -16.9, -8, 100, 87);
  shadow(7, -16.9, 3, 175, 163);
  shadow(-88, -16.9, -28, 71, 61);
  shadow(4, -16.9, -99, 284, 92);
  const turn = new Group();
  scene.add(turn);
  body(
    scene,
    [
      [0, -17],
      [58, -17],
      [64, -12],
      [65, -6],
      [64, -5],
      [61, -5],
      [61, -9],
      [0, -9],
    ],
    0x694034,
  );
  body(
    turn,
    [
      [0, -10],
      [55, -10],
      [57, -8],
      [57, -2],
      [56, -0.3],
      [55, 0],
      [0, 0],
    ],
    0xb0957f,
  );
  for (const r of [55, 53, 48, 40, 32, 24, 16]) {
    ring(turn, r, 0.46, 0.04, 0x7d6254);
    ring(turn, r - 0.52, 0.32, 0.04, 0xf6d5af);
  }
  const rand = seed(97);
  for (let i = 0; i < 12; i++) {
    const mark = new Mesh(new RingGeometry(51, 54, 8, 1, (i * tau) / 12, 0.039), new MeshBasicMaterial({ color: 0x614635 }));
    mark.position.y = 0.08;
    mark.rotation.x = -Math.PI / 2;
    turn.add(mark);
  }
  const clay = new Mesh(vessel(startShape()), new MeshPhongMaterial({ color: 0xc68567, map: wet, shininess: 33, specular: 0x886454 }));
  clay.renderOrder = 3;
  clay.material.transparent = true;
  scene.add(clay);
  const shade = ring(turn, 1, 1, 0.1, 0x452518);
  shade.scale.setScalar(32);
  const bucket = body(
    scene,
    [
      [0, 0],
      [19, 0],
      [23, 29],
      [24, 29],
      [24, 32],
      [21, 32],
      [21, 27],
      [0, 27],
    ],
    0x426060,
    -93,
    -17,
    -31,
  );
  for (const y of [4, 26, 32]) ring(bucket, y === 4 ? 20 : 24, 2, y + 0.1, 0xf4c687);
  ring(bucket, 21, 21, 27.1, 0x89bfbc);
  for (let i = 0; i < 4; i++) {
    const stick = body(
      bucket,
      [
        [1, 0],
        [1.3, 20],
        [2, 21],
        [2, 28],
        [0, 29],
      ],
      0xb37542,
      i * 3,
      27,
      -8,
    );
    stick.rotation.z = 0.42 - i * 0.3;
  }
  const shelf = new Mesh(new BoxGeometry(188, 6, 42), new MeshPhongMaterial({ map: desk.material.map, color: 0xd69669 }));
  shelf.position.set(0, 8, -104);
  scene.add(shelf);
  for (const s of [-1, 1]) {
    const leg = new Mesh(new BoxGeometry(8, 23, 36), shelf.material);
    leg.position.set(s * 85, -5.5, -104);
    scene.add(leg);
  }
  for (const s of [-1, 1]) {
    shadow(74 * s, 11.1, -104, 44, 40);
    shadow(47 * s, 11.1, -100, 34, 29);
    body(
      scene,
      [
        [0, 0],
        [12, 0],
        [12, 2],
        [17, 7],
        [16, 19],
        [9, 26],
        [10, 29],
        [7, 29],
        [6, 16],
        [0, 15],
      ],
      0xc98357,
      74 * s,
      11,
      -104,
    ).material.map = wet;
    body(
      scene,
      [
        [0, 0],
        [8, 0],
        [12, 2],
        [13, 6],
        [14, 11],
        [12, 11],
        [7, 3],
        [0, 3],
      ],
      0xe0b38b,
      47 * s,
      11,
      -100,
    ).material.map = wet;
  }
  const hands = [-1, 1].map((s) => {
    const hand = paper.place(scene, 'hand', 0, 0, 0, 115, 105);
    hand.scale.x = -s;
    hand.material.color.setHex(0xffeee2);
    hand.material.depthTest = false;
    hand.material.transparent = true;
    hand.material.forceSinglePass = true;
    hand.renderOrder = 3;
    return hand;
  });
  const palms = [-1, 1].map((s) => {
    const palm = paper.place(scene, 'palm', 0, 0, 0, 102, 91);
    palm.scale.x = -s;
    palm.material.color.setHex(0xffead9);
    palm.material.depthTest = false;
    palm.material.transparent = true;
    palm.material.forceSinglePass = true;
    palm.material.depthWrite = false;
    palm.renderOrder = 2;
    return palm;
  });
  const saved = [-1, 0, 1].map((s) => {
    const pot = new Mesh(vessel(preview), new MeshPhongMaterial({ map: glaze }));
    pot.position.set(s * 22, 11, -103);
    pot.scale.setScalar(0.218);
    scene.add(pot);
    return pot;
  });
  // Draw the slip in the same transparent pass as the fingers.
  const slip = new MeshPhongMaterial({
    color: 0xb76339,
    specular: 0xfcd5ab,
    shininess: 14,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const drips = Array.from({ length: 10 }, (_, i) => {
    const drop = new Mesh(new SphereGeometry(0.62 + rand() * 0.76, 7, 5), slip);
    drop.renderOrder = 4;
    scene.add(drop);
    return { drop, s: i % 2 ? 1 : -1, v: rand() * 11 + 9 };
  });
  const tray = new Group();
  scene.add(tray);
  const board = new Mesh(new BoxGeometry(108, 4, 25), shelf.material);
  tray.add(board);
  const cups = GLAZES.map((gl, i) => {
    const cup = body(
      tray,
      [
        [0, 0],
        [7, 0],
        [8, 1],
        [8, 3],
        [11, 8],
        [11.4, 12],
        [10, 12.7],
        [9.4, 12],
        [9.4, 10],
        [0, 10],
      ],
      0xffffff,
      (i - 1.5) * 26,
      2,
      0,
    );
    cup.material.color.set(gl.tones[2]);
    cup.material.map = glaze;
    const pool = ring(cup, 9.6, 9.6, 10.2, 0xffffff);
    pool.material.color.set(gl.tones[1]);
    ring(cup, 8, 0.46, 10.3, 0xfff3d9);
    const rim = ring(cup, 11.5, 1.6, 12.8, 0xffcf75);
    kit.press(cup, () => {
      if (tray.visible) deskState?.choose(i);
    });
    return { cup, rim };
  });
  const tilt = 0.34;
  let previous: WheelDesk['pots'] | undefined;
  let oldR: number[] = [];
  let lastPhase = '',
    lastGlaze = -1;
  let elapsed = 0,
    spun = 0;
  deskState?.tools.addEventListener('click', kit.invalidate);
  return {
    idle: () => spun >= tau,
    update(_: number, dt: number) {
      elapsed += dt;
      const phase = deskState?.phase ?? 'shape',
        hand = deskState?.hand;
      const shaping = phase === 'shape',
        done = phase === 'done',
        chosen = deskState?.glaze ?? 0;
      const r = deskState?.r ?? preview;
      if (shaping) deskState?.step(Math.min(dt, 0.05));
      if (phase !== lastPhase || chosen !== lastGlaze) {
        lastPhase = phase;
        lastGlaze = chosen;
        if (deskState) {
          deskState.canvas.hidden = !shaping;
          deskState.tools.dataset.phase = phase;
        }
        clay.material.color.set(shaping ? 0xc68567 : GLAZES[chosen].tones[2]);
        clay.material.specular.set(shaping ? 0x745742 : 0x76727f);
        clay.material.shininess = shaping ? 33 : 56;
        clay.material.map = shaping ? wet : glaze;
      }
      if (!previous || (deskState && previous !== deskState.pots)) {
        previous = deskState?.pots ?? [];
        saved.forEach((mesh, i) => {
          const pot = previous![i];
          mesh.visible = !!pot;
          if (!pot) return;
          mesh.geometry.dispose();
          mesh.geometry = vessel(pot.r);
          mesh.material.color.set((GLAZES.find((g) => g.id === pot.glaze) ?? GLAZES[0]).tones[2]);
        });
      }
      if (oldR.length !== r.length || r.some((v, i) => v !== oldR[i])) {
        if (oldR.length !== r.length) {
          clay.geometry.dispose();
          clay.geometry = vessel(r);
          oldR = r.slice();
        } else {
          reshape(clay.geometry, r);
          for (let i = 0; i < r.length; i++) oldR[i] = r[i];
        }
        shade.scale.setScalar(r[0] + 1.7);
      }
      const height = Math.max(176, 150 / camera.aspect);
      const lift = Math.max(0, r.length * SL + (done ? 12 : 0) - 82) * 0.8;
      camera.fov = (360 / Math.PI) * Math.atan(height / 600);
      camera.position.set(0, 34 + lift + 300 * Math.sin(tilt), 300 * Math.cos(tilt));
      camera.rotation.set(-tilt, 0, 0);
      camera.updateProjectionMatrix();
      wall.scale.set(Math.max(532, height * camera.aspect * 1.68), height * 1.18, 1);
      wall.position.y = height * 0.59 - 19;
      tray.visible = phase === 'glaze';
      tray.position.set(0, 1 + lift, 76);
      if (tray.visible)
        cups.forEach(({ cup, rim }, i) => {
          rim.material.color.set(i === chosen ? 0xffdd76 : 0x996045).multiplyScalar(1 + 0.35 * Math.sin(elapsed * 3));
          cup.position.y = i === chosen ? 5 : 2;
        });
      if (shaping) turn.rotation.y += dt * tau * 1.4;
      spun = done ? Math.min(tau, spun + dt * 0.64) : 0;
      clay.rotation.y = turn.rotation.y + spun;
      clay.position.y = done ? 12 : 0;
      shade.visible = !done;
      const y = hand?.shown ? Math.max(0, Math.min(hand.h, r.length * SL)) : 23;
      const edge = r[Math.min(r.length - 1, Math.floor(y / SL))];
      const d = hand?.down ? edge - 1 : Math.max(edge + 5, Math.min(48, hand?.d ?? 32));
      drips.forEach(({ drop, s, v }, i) => {
        drop.visible = shaping && !!hand?.down;
        if (!drop.visible) return;
        const t = (elapsed * 2.4 + i * 0.13) % 1;
        drop.position.set(s * (edge + v * t), y + 49 * t - 55 * t * t, 6 + v * t);
        drop.scale.setScalar(1 - t);
      });
      palms.forEach((obj, i) => {
        obj.visible = done;
        obj.quaternion.copy(camera.quaternion);
        obj.position.set((i ? 1 : -1) * (r[0] * 0.42 + 45), -26, 0);
        obj.translateY(-lift * 0.15);
        obj.scale.set((i ? -1 : 1) * 1.44, 1.67 + lift * 0.02, 1);
      });
      hands.forEach((obj, i) => {
        obj.quaternion.copy(camera.quaternion);
        obj.visible = shaping;
        obj.position.set((i ? 1 : -1) * (d + 50), y + (hand?.down ? 0 : Math.sin(elapsed * 2 + i) * 1.1), 0);
        // Stretch the sleeve so it stays below the frame even at the tallest lip.
        const length = Math.max(1, (y + Math.min(188, height) * 0.5 - 26) / 87);
        obj.scale.set((i ? -1 : 1) * Math.sqrt(length), length, 1);
        obj.translateX((i ? 1 : -1) * 50 * (Math.sqrt(length) - 1));
        obj.translateY(-40 * length);
      });
    },
    dispose() {
      deskState?.tools.removeEventListener('click', kit.invalidate);
      paper.dispose();
      soft.dispose();
      wet.dispose();
      glaze.dispose();
    },
  };
}
