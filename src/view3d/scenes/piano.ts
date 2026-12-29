import { Vector3, Raycaster, Vector2, Mesh, BoxGeometry, MeshStandardMaterial, HemisphereLight, DirectionalLight, Color } from 'three';
import type { Kit } from '../viewer';
import { kitArts, indoor, wood, brass, gold, panel, params, pictures, action } from './arts';
import { KEY_OF, strike, ENOUGH } from '../../play/piano';
import { sound } from '../../sound/engine';

export const view = 'seat',
  leave = '일어나기';
const art = pictures('piano', ['book', 'window', 'shelf', 'upright']);
export const load = art.load;
// First phrases, melody only. Mozart, Werke XXI K.265 (Breitkopf & Härtel) and
// Moffat, Our Old Nursery Rhymes (Augener, 1911), https://www.gutenberg.org/ebooks/61009.
const songs: [string, number[]][] = [
  ['작은 별', [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60]],
  ['종소리', [65, 60, 65, 69, 70, 67, 69, 65, 65, 60, 60, 65, 69, 70, 67, 69, 65]],
  ['뽕나무 둘레를 돌며', [67, 67, 67, 67, 71, 74, 71, 67, 67, 69, 69, 69, 67, 66, 64, 62]],
  ['양키 두들', [72, 72, 74, 76, 72, 72, 71, 67, 72, 72, 74, 76, 72, 71, 67]],
  ['생쥐 세 마리', [66, 64, 62, 62, 69, 67, 67, 66, 66, 69]],
  ['메리의 어린 양', [69, 69, 69, 69, 71, 69, 68, 66, 64, 64, 66, 66, 69, 74, 73, 73, 71, 69]],
];
export function build(kit: Kit) {
  const { scene, camera } = kit;
  const upright = kitArts(kit)?.upright ?? params().has('upright');
  const { m, b, finish, lamp } = indoor(kit, true);
  const ebony = upright ? 0x682d1f : 0x2e202b;
  const plane = (name: string, x: number, y: number, z: number, w: number, h: number) => {
    const p = panel(art.image(name), w, h);
    p.position.set(x, y, z);
    scene.add(p);
    return p;
  };
  b(upright ? 0xba8258 : 0xf3ccaa, 0, 2, -6, 22, 12, 0.2, 0, false, 'wood');
  b(wood, 0, -1.5, -1, 24, 0.12, 18, 0, false, 'wood');
  for (const s of [-1, 1]) {
    b(0xc89677, s * 9, 2, 2, 0.13, 10, 20, 0, false, 'cloth');
    b(wood, 0, 1, -5.76, 22, 0.11, 0.21);
    plane('shelf', s * 5, 1.17, -5.54, 4.42, 5.25);
    lamp(s * 2.6, 3.33, -5.36, 0.32);
    b(brass, s * 2.6, 3.01, -5.5, 0.1, 0.51, 0.22);
  }
  const win = plane('window', 0, 2, -5.5, 4.26, 4.76);
  if (kit.night) win.material.color.setHex(0x8574ac);
  if (upright) {
    const front = plane('upright', 0, 1.54, -1.55, 9, 2.6);
    front.material.map!.repeat.y = 0.49;
    front.material.map!.offset.y = 0.51;
  }
  b(ebony, 0, -0.28, 0.01, 8, 0.38, 4.56, 0, false, 'wood');
  b(ebony, 0, 0.2, -0.34, 8, 0.44, 0.37);
  b(gold, 0, 0.41, -0.13, 8, 0.043, 0.053);
  b(0xa71825, 0, 0.125, -0.09, 8, 0.09, 0.08);
  for (const s of [-1, 1]) {
    b(ebony, s * 3.82, 0.045, 1.14, 0.43, 0.48, 2.64, 0, false, 'wood');
    b(brass, s * 3.65, 0.29, 1.14, 0.038, 0.02, 2.63);
    b(ebony, s * 3.82, 0.3, -1.47, 0.41, 0.79, 2.74);
  }
  if (!upright) {
    b(ebony, 0, 0.36, -2.74, 7.74, 0.54, 0.37);
    m.beam(ebony, new Vector3(-3.9, 0.6, -1.4), new Vector3(3.9, 3.76, -1.4), 0.34);
    m.beam(brass, new Vector3(-3.9, 0.78, -1.28), new Vector3(3.9, 3.94, -1.28), 0.044);
    m.beam(wood, new Vector3(3, 0.52, -1.87), new Vector3(3, 3.32, -1.48), 0.11);
    const lid = plane('window', 0, 2.26, -1.15, 8.28, 0.285);
    lid.material.map!.repeat.y = 0.35;
    lid.material.map!.offset.y = 0.3;
    lid.material.color.setHex(0x9a6554);
    lid.rotation.z = 0.386;
  }

  const ray = new Raycaster(),
    targets: Mesh[] = [],
    keys = new Map<number, { key: Mesh<BoxGeometry, MeshStandardMaterial>; hammer: Mesh; base: number }>();
  const block = new BoxGeometry(),
    ivory = new Color(0xffefd2),
    black = new Color(0x211826),
    lit = new Color(0xffbf41);
  const light = new DirectionalLight(0xffe5c8, 1.9);
  light.position.set(-4, 6, 4);
  scene.add(light, new HemisphereLight(0xfff5ee, 0xa07c99, 1.9));
  const hammerMat = new MeshStandardMaterial({ color: 0xffd6a4 });
  let whites = 0;
  for (let note = 60; note < 80; note++) {
    const dark = [1, 3, 6, 8, 10].includes(note % 12);
    const x = (whites - 6 + (dark ? 0 : 0.5)) * 0.6;
    if (!dark) whites++;
    const key = new Mesh(block, new MeshStandardMaterial({ color: dark ? black : ivory, roughness: 0.42 }));
    key.scale.set(dark ? 0.33 : 0.585, dark ? 0.22 : 0.18, dark ? 1.49 : 2.42);
    key.position.set(x, dark ? 0.218 : 0.04, dark ? 0.695 : 1.16);
    const hammer = new Mesh(block, hammerMat);
    hammer.scale.set(0.18, 0.14, 0.31);
    hammer.position.set(x, 0.56, -0.84);
    b(brass, x, 0.93, -1.72, 0.025, 0.032, 1.92);
    b(wood, x, 0.39, -0.99, 0.09, 0.12, 0.85);
    scene.add(key, hammer);
    targets.push(key);
    key.userData.note = note;
    keys.set(note, { key, hammer, base: key.position.y });
  }
  // The window on the varnished lid is a dim mirrored copy of the room texture.
  const reflection = plane('window', -1.6, 0.48, -1.74, 2.4, 1.6);
  reflection.rotation.x = -Math.PI / 2;
  reflection.scale.y = -1;
  reflection.material.side = 2;
  reflection.material.transparent = true;
  reflection.material.opacity = 0.28;
  b(ebony, 0, -0.75, 2.3, 8, 0.92, 0.23, 0, false, 'wood');
  b(brass, 0, -0.37, 2.44, 8, 0.046, 0.06);
  b(ebony, 0, -1, 3.76, 4.57, 0.45, 1, 0, false, 'cloth');
  b(0x9e2338, 0, -0.78, 3.76, 4.48, 0.14, 0.95, 0, false, 'cloth');
  const tick = finish();
  const score = plane('book', 0, 1.22, -0.85, 3.78, 1.85);
  score.rotation.x = -0.26;
  // Keep the title at screen resolution, pinned to the top of the score.
  const title = document.createElement('span');
  title.className = 'piano-title';
  title.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;
    color:#4c241b;text-shadow:0 1px #fff2c9;font:700 16px/1.2 "Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
  kit.layer.append(title);
  const anchor = new Vector3();
  let titleX = NaN, titleY = NaN;
  function placeTitle() {
    camera.updateMatrixWorld();
    score.localToWorld(anchor.set(0, 0.48, 0.08)).project(camera);
    const x = Math.round((1 + anchor.x) * innerWidth / 2);
    const y = Math.round((1 - anchor.y) * innerHeight / 2);
    if (x === titleX && y === titleY) return;
    titleX = x;
    titleY = y;
    title.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
  }
  let song = 0,
    index = -1,
    turn = 0,
    played = 0,
    page = 0;
  function print() {
    title.textContent = songs[song][0];
    title.style.fontSize = title.textContent.length > 6 ? 'clamp(12px, min(4.5vw, 2.1vh), 24px)' : 'clamp(16px, 2.7vh, 28px)';
  }
  print();
  const voices = new Map<number, ReturnType<typeof strike>>(),
    held = new Map<string, number>();
  const narrow = () => camera.aspect < 0.74;
  const left = action(kit, '‹', () => (page = 0)),
    right = action(kit, '›', () => (page = 1));
  const release = (id: string) => {
    const n = held.get(id);
    if (n === undefined) return;
    held.delete(id);
    if (![...held.values()].includes(n)) {
      voices.get(n)?.stop();
      voices.delete(n);
    }
  };
  const hit = (id: string, n: number) => {
    if (held.get(id) === n) return;
    release(id);
    held.set(id, n);
    if (voices.has(n)) return;
    voices.set(n, strike(n));
    keys.get(n)!.hammer.userData.age = 0;
    if (++played === ENOUGH) kitArts(kit)?.done?.();
    if (songs[song][1][index] === n) {
      if (++index === songs[song][1].length) {
        index = 0;
        song = (song + 1) % songs.length;
        turn = 0.48;
        print();
      }
      const next = songs[song][1][index];
      if (next >= 73) page = 1;
      if (next < 67) page = 0;
    }
  };
  const canvas = kit.layer.querySelector('canvas')!;
  const fingers = new Set<number>();
  function pointer(e: PointerEvent) {
    const down = e.type === 'pointerdown';
    if (!down && !fingers.has(e.pointerId)) return;
    ray.setFromCamera(new Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    const key = ray.intersectObjects(targets, false).find((hit) => hit.object.visible)?.object;
    if (!key && !fingers.has(e.pointerId)) {
      if (down && ray.intersectObject(score, false).length) {
        index = 0;
        turn = 0.28;
        page = 0;
        kit.yaw = 0;
        kit.pitch = 0;
      } else return;
    }
    e.stopImmediatePropagation();
    if (down) {
      if (e.isTrusted) canvas.setPointerCapture(e.pointerId);
      fingers.add(e.pointerId);
    }
    if (key) hit('p' + e.pointerId, key.userData.note);
  }
  function lift(e: PointerEvent) {
    fingers.delete(e.pointerId);
    release('p' + e.pointerId);
  }
  canvas.addEventListener('pointerdown', pointer, true);
  canvas.addEventListener('pointermove', pointer, true);
  canvas.addEventListener('lostpointercapture', lift);
  canvas.addEventListener('pointerup', lift);
  const keyboard = (e: KeyboardEvent) => {
    const n = KEY_OF[e.code];
    if (!n || e.ctrlKey || e.altKey || e.metaKey) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.type === 'keyup') release(e.code);
    else if (!e.repeat) hit(e.code, n);
  };
  function silence() {
    for (const id of held.keys()) release(id);
  }
  window.addEventListener('keydown', keyboard, true);
  window.addEventListener('keyup', keyboard, true);
  window.addEventListener('blur', silence);
  sound.overlay('quiet');
  let aspect = 0, height = 0;
  return {
    update(_: number, dt: number) {
      tick(dt);
      const small = narrow();
      if (aspect !== camera.aspect || height !== innerHeight) {
        aspect = camera.aspect;
        height = innerHeight;
        // In landscape the top of the score can sit under the leave button.
        kit.layer.style.justifyContent = aspect > 1 && height < 520 ? 'flex-end' : '';
        camera.fov = (360 / Math.PI) * Math.atan((small ? 2.52 : Math.max(4.64, aspect * 2.84)) / aspect / (small ? 20 : 9.9));
        camera.updateProjectionMatrix();
      }
      left.hidden = right.hidden = !small;
      kit.yaw = Math.max(-0.698, Math.min(0.698, kit.yaw));
      kit.pitch = Math.max(-0.23, Math.min(0.38, kit.pitch));
      camera.position.set(small ? (page ? 1.2 : -1.2) : 0, small ? 11.3 : 5.65, small ? 16.5 : 8.14);
      camera.rotation.set(kit.pitch - 0.61, kit.yaw, 0, 'YXZ');
      score.position.x = camera.position.x;
      score.scale.setScalar(small ? 1.16 : 0.93);
      reflection.position.x = 1.68 + kit.yaw * 1.8;
      reflection.material.map!.offset.x = kit.yaw * 0.34;
      turn = Math.max(0, turn - dt);
      score.rotation.y = Math.sin(turn * 6.54) * 0.59;
      placeTitle();
      for (const [n, { key, hammer, base }] of keys) {
        const press = voices.has(n);
        key.visible = !small || (page ? n >= 67 : n <= 72);
        key.position.y += ((press ? base - 0.095 : base) - key.position.y) * Math.min(1, dt * 28);
        const age = hammer.userData.age ?? 1;
        if (age < 1) hammer.userData.age = age + dt;
        const swing = Math.max(0, 1 - Math.abs(age - 0.055) / (age < 0.055 ? 0.055 : 0.135));
        hammer.rotation.x = -0.45 * swing;
        hammer.position.y = 0.56 + 0.27 * swing;
        key.material.emissive
          .copy(lit)
          .multiplyScalar(songs[song][1][index] === n ? 0.96 + 0.26 * Math.sin(performance.now() * 0.006) : press ? 0.38 : 0);
      }
    },
    dispose() {
      silence();
      sound.overlay(null);
      window.removeEventListener('keydown', keyboard, true);
      window.removeEventListener('keyup', keyboard, true);
      window.removeEventListener('blur', silence);
    },
  };
}
