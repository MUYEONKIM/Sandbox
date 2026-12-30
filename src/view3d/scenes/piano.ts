import {
  BoxGeometry, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping, SRGBColorSpace, Texture, Vector2, Vector3,
} from 'three';
import type { Kit } from '../viewer';
import { daylight } from '../index';
import { SNOW } from '../../game/season';
import type { DayPhase } from '../../game/daylight';
import { Model } from '../kit/model';
import { kitArts, indoor, wood, brass, gold, draw, fine, panel, params, pictures, tiled } from './arts';
import { TOUCH } from '../../ui/touch';
import { pianoBar } from '../../play/pianoBar';
import { HIGH, LESSONS, LETTERS, LOW, NOTES, PianoDesk, WHITES, isBlack, keyPx, touchVelocity, whiteOf } from '../../play/pianoDesk';

/**
 * 앉아서 치는 피아노(2026-12-30 다섯 옥타브로). 건반의 크기는 화면 크기에서 거꾸로 셈한다: solve()가 흰 건반의 너비(keyPx)와
 * 건반이 차지할 높이에 맞는 카메라와 건반 길이를 찾는다. 곡을 저절로 치면 카메라가 far()로 천천히 물러난다.
 */
export const view = 'seat',
  leave = '일어나기';
const art = pictures('piano', ['book', 'shelf', 'inside']);
const papers = pictures('gallery', ['ivory']);
/** 창밖: 시간과 계절을 따르고, 곡을 저절로 치는 동안은 그 곡의 창밖이 된다(곡의 차례대로) */
type Sky = 'day' | 'dawn' | 'sunset' | 'night' | 'snow' | 'snownight' | 'rain';
function skyNow(given?: DayPhase | null): Sky {
  const phase = given ?? daylight().phase;
  if (phase === 'evening') return SNOW ? 'snownight' : 'night';
  if (phase === 'morning') return SNOW ? 'snow' : 'day';
  return phase;
}
const SONG_SKY: readonly Sky[] = ['snow', 'rain', 'sunset', 'night', 'dawn', 'day'];
/** 창에서 오는 빛과 벽의 반사광 */
const MOOD: Record<Sky, [number, number]> = {
  day: [0xffe5c8, 0xdbcfd3],
  snow: [0xe0eeff, 0xc0cde5],
  rain: [0xc4daff, 0x9999c3],
  sunset: [0xffba83, 0xde98a0],
  night: [0xa4baff, 0x7877aa],
  snownight: [0xb3cdff, 0x8189b6],
  dawn: [0xffd6aa, 0xe3bbbd],
};
const skies = new Map<Sky, ReturnType<typeof pictures>>();
async function skyImage(sky: Sky) {
  const picture = skies.get(sky) ?? pictures('piano', [`win-${sky}`]);
  skies.set(sky, picture);
  await picture.load();
  return picture.image(`win-${sky}`);
}
export const load = async () => {
  await Promise.all([art.load(), papers.load(), skyImage(skyNow())]);
};
/** 창밖이 바뀌는 시간(초) */
const SKY_S = 3;

/** 흰 건반 하나의 너비 */
const U = 0.6;
const HALF = (WHITES / 2) * U;
/** 흰 건반의 윗면, 검은 건반의 윗면과 길이(흰 건반에 견준 것) */
const TOP = 0.13;
const BLACK_TOP = 0.34;
const BLACK_LONG = 0.62;
/** 벽의 자리와 창 가운데의 높이 */
const WALL = -11;
/** 몸통의 깊이를 줄인 만큼 */
const DEEP = 0.5;
const WINDOW_Y = 4.4;
/** 단추 줄과 건반 위 띠의 높이(px) */
const BUTTONS = 74;
const ROW = 70;
/** 이만큼(초) 손을 대지 않으면 물러난다 */
const IDLE = 4;
const AWAY_S = 7;
const BACK_S = 0.9;

const xOf = (note: number) => (whiteOf(note) + (isBlack(note) ? 1 : 0.5)) * U - HALF;

interface Pose {
  x: number;
  y: number;
  z: number;
  /** 내려다보는 각 */
  pitch: number;
  /** 초점 거리(px) */
  focal: number;
}

/** 흰 건반이 want(px)가 되고 건반이 화면 아래 tall(px)을 채우는 카메라와 건반 길이 */
function solve(w: number, h: number) {
  const want = keyPx(w);
  const tall = h * (w < 600 ? 0.42 : h < 520 ? 0.5 : 0.47);
  const lean = w < 600 ? 0.8 : 0.66;
  const front = h / 2 - 8;
  const back = h / 2 - tall;
  const at = (long: number) => {
    const far = Math.max(8.4, 1.5 * long + 3.4);
    const y = TOP + far * Math.sin(lean);
    const z = long / 2 + far * Math.cos(lean);
    const near = Math.atan2(y - TOP, z - long);
    const rear = Math.atan2(y - TOP, z);
    let lo = rear - 1;
    let hi = near - 0.001;
    for (let i = 0; i < 40; i++) {
      const pitch = (lo + hi) / 2;
      if (Math.tan(rear - pitch) * front > back * Math.tan(near - pitch)) lo = pitch;
      else hi = pitch;
    }
    const focal = front / Math.tan(near - lo);
    /** 건반의 이 깊이에서 흰 건반 하나의 너비(px) */
    const px = (k: number) => (focal * U) / ((z - long * k) * Math.cos(lo) + (y - TOP) * Math.sin(lo));
    return { pose: { x: 0, y, z, pitch: lo, focal }, long, px: px(BLACK_LONG), edge: px(1) };
  };
  let lo = 1;
  let hi = 16;
  for (let i = 0; i < 40; i++) {
    const long = (lo + hi) / 2;
    if (at(long).px > want) lo = long;
    else hi = long;
  }
  return { ...at(lo), tall };
}

/** 책의 위쪽은 제목에 남겨 둔다. 아래 두 줄에는 친 음의 높낮이를 먹색으로 찍는다. */
function scoreInk() {
  const map = new CanvasTexture(fine(12, 22, 6, (c) => {
    c.fillStyle = '#fff';
    c.fillRect(8.8, 0, 1.6, 17);
    c.beginPath();
    c.ellipse(5.5, 17, 5.5, 4, -0.4, 0, 2 * Math.PI);
    c.fill();
  }));
  const material = new MeshBasicMaterial({ map, alphaTest: 0.35 });
  material.addEventListener('dispose', () => map.dispose());
  const capacity = 24;
  const marks = new InstancedMesh(new PlaneGeometry(0.09, 0.16), material, capacity);
  marks.frustumCulled = false;
  marks.count = 0;
  const ink = new Color(0x653824);
  const fresh = new Color(0xb42f18);
  const pos = new Matrix4();
  let head = 0;
  function mark(note: number) {
    if (marks.count) marks.setColorAt((head + capacity - 1) % capacity, ink);
    const line = Math.floor(head / 6);
    const x = (line < 2 ? -0.85 : 0.10) + (head % 6) * 0.14;
    const y = 0.12 - (line % 2) * 0.265 + (note - 66) * 0.003;
    marks.setMatrixAt(head, pos.makeTranslation(x, y, 0.012));
    marks.setColorAt(head, fresh);
    marks.count = Math.min(capacity, marks.count + 1);
    marks.instanceMatrix.needsUpdate = true;
    marks.instanceColor!.needsUpdate = true;
    head = (head + 1) % capacity;
  }
  return { marks, mark, clear() { marks.count = head = 0; } };
}

export function build(kit: Kit) {
  const { scene, camera, layer } = kit;
  const arts = kitArts(kit);
  const upright = arts?.upright ?? params().has('upright');
  layer.classList.add('piano');
  const desk = new PianoDesk(() => arts?.done?.());
  const bar = pianoBar(desk, layer, layer);
  if (arts) arts.back = () => bar.back();

  // ---- 방(뒤 그림). 가까이 앉았을 때도 창이 보이게 통째로 오르내린다 ----
  const { b, finish, lamp, mat } = indoor(kit, true);
  const room = new Group();
  const plane = (into: Group, name: string, x: number, y: number, z: number, w: number, h: number) => {
    const p = panel(art.image(name), w, h);
    p.position.set(x, y, z);
    into.add(p);
    return p;
  };
  // 벽지, 아래는 나무 판
  const paper = tiled(papers.image('ivory'), 80, 16, 5);
  paper.position.set(0, 6.4, WALL - 0.1);
  room.add(paper);
  const paperTone = new Color(upright ? 0xc99a72 : 0xf2cfb0);
  for (let i = -9; i <= 9; i++) {
    b(wood, i * 4, -3.6, WALL - 0.1, 4, 3.9, 0.3, 0, false, 'wood');
    b(0x8a4a2e, i * 4, -3.6, WALL + 0.1, 2.9, 3, 0.1, 0, false, 'wood');
    b(0x5a2a20, i * 4 + 2, -3.6, WALL, 0.2, 4, 0.34);
  }
  b(0x8f5234, 0, -1.55, WALL, 80, 0.3, 0.6);
  b(brass, 0, -1.36, WALL, 80, 0.07, 0.66);
  b(0x5a2a20, 0, -5.8, WALL, 80, 0.5, 0.5);
  b(0x8f5234, 0, 14.4, WALL, 80, 0.6, 0.8);
  b(brass, 0, 14, WALL, 80, 0.1, 0.9);
  for (const s of [-1, 1]) {
    plane(room, 'shelf', s * 19, 0.6, WALL + 0.5, 9.4, 9.4);
    lamp(s * 3.6, 7.3, WALL + 0.5, 0.7);
    b(brass, s * 3.6, 6.6, WALL + 0.2, 0.2, 1, 0.2);
    lamp(s * 14.4, 7.3, WALL + 0.5, 0.7);
    b(brass, s * 14.4, 6.6, WALL + 0.2, 0.2, 1, 0.2);
  }
  plane(room, 'shelf', 0, -0.4, WALL + 0.4, 7.4, 7.4);
  // 창은 두 겹이다. 앞의 것이 서서히 나타난 뒤 뒤의 것과 바뀐다.
  const pane = new PlaneGeometry(9.6, 9.9);
  const rightPane = pane.clone();
  const uv = rightPane.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 1);
  const panes = [0, 1].map((k) => {
    const material = new MeshBasicMaterial({ transparent: k === 1, alphaTest: k ? 0.01 : 0.45 });
    const meshes = [-9, 9].map((x) => {
      const mesh = new Mesh(x < 0 ? pane : rightPane, material);
      mesh.position.set(x, WINDOW_Y, WALL + 0.2 + k * 0.03);
      mesh.visible = false;
      room.add(mesh);
      return mesh;
    });
    return { material, show: (on: boolean) => meshes.forEach((mesh) => (mesh.visible = on)) };
  });
  const views = new Map<Sky, Texture>();
  const viewOf = (sky: Sky, image: HTMLImageElement) => {
    let map = views.get(sky);
    if (!map) {
      // 두 창은 같은 그림을 반복하되 해나 달이 있는 때만 오른쪽 창에 옆 하늘을 잇는다.
      if (sky === 'night' || sky === 'dawn') {
        const w = image.naturalWidth;
        // 덮을 자리는 너비 316인 그림에서 잰 값이다.
        const k = w / 316;
        map = new CanvasTexture(draw(w * 2, image.naturalHeight, (c) => {
          c.drawImage(image, 0, 0);
          c.drawImage(image, w, 0);
          const [x, y, wide, tall, to] = sky === 'night' ? [142, 63, 19, 18, 189] : [137, 153, 42, 48, 86];
          c.drawImage(image, x * k, y * k, wide * k, tall * k, w + to * k, y * k, wide * k, tall * k);
        }));
        map.repeat.x = 0.5;
      } else map = new Texture(image);
      map.wrapS = RepeatWrapping;
      map.needsUpdate = true;
      map.colorSpace = SRGBColorSpace;
      views.set(sky, map);
    }
    return map;
  };
  const home = skyNow(kit.phase);
  const sun = new Color();
  const shade = new Color();
  const wall = mat.uniforms.shade.value;
  const baseline = mat.uniforms.sun.value.clone();
  /** 벽지는 빛을 스스로 받지 않아서 방의 빛에 맞춰 물들인다 */
  const dyePaper = () => paper.material.color.copy(light.color).multiplyScalar(0.45).addScalar(0.55).multiply(paperTone);
  let sky: Sky | null = null;
  let fading = 0;
  let closed = false;
  const settleSky = () => {
    panes[0].material.map = panes[1].material.map;
    panes[0].material.needsUpdate = true;
    panes[0].show(true);
    panes[1].show(false);
    fading = 0;
  };
  function lookOut(next: Sky) {
    if (sky === next) return;
    const first = sky === null;
    sky = next;
    const [direct, ambient] = MOOD[next];
    sun.setHex(direct);
    shade.setHex(ambient).convertLinearToSRGB();
    void skyImage(next).then((image) => {
      if (closed || sky !== next) return;
      if (fading) settleSky();
      panes[1].material.map = viewOf(next, image);
      panes[1].material.opacity = 0;
      panes[1].material.needsUpdate = true;
      if (first) return settleSky();
      panes[1].show(true);
      fading = 0.001;
    }, () => undefined);
  }
  lookOut(home);
  // 바닥과 깔개는 피아노 가운데에 맞춘다(벽처럼 옆으로 밀리지 않는다).
  const ground = new Model(mat);
  for (let i = -7; i <= 7; i++) ground.box(i % 2 ? 0x7c3a26 : 0x88442b, i * 5, -6.1, 4, 4.95, 0.2, 34, 0, false, 'wood');
  ground.box(0x6d1f30, 0, -5.98, 5, 34, 0.06, 20);
  ground.box(0xc98a3c, 0, -5.96, 5, 32.6, 0.05, 18.6);
  ground.box(0x8b2a3a, 0, -5.94, 5, 32, 0.05, 18);
  ground.box(0xb9743a, 0, -5.92, 5, 28.4, 0.05, 14.4);
  ground.box(0x7a2435, 0, -5.9, 5, 28, 0.05, 14);
  const floor = ground.group();
  scene.add(floor);
  const known = new Set(scene.children);
  const tick = finish();
  room.add(...scene.children.filter((o) => !known.has(o)));
  scene.add(room);

  // ---- 피아노 몸통 ----
  const ebony = upright ? 0x682d1f : 0x2e202b;
  const edge = HALF + 0.5;
  /** 길이가 화면을 따르는 것(건반 바닥, 양옆 볼) */
  const bedModel = new Model(mat);
  bedModel.box(0x160d12, 0, -0.16, 0.5, HALF * 2, 0.2, 1);
  bedModel.box(ebony, 0, -0.5, 0.52, edge * 2 + 0.6, 0.5, 1.04, 0, false, 'wood');
  for (const s of [-1, 1]) {
    bedModel.box(ebony, s * (HALF + 0.44), 0.1, 0.5, 0.8, 0.62, 1.04, 0, false, 'wood');
    bedModel.box(brass, s * (HALF + 0.1), 0.42, 0.5, 0.06, 0.03, 1);
  }
  const bed = bedModel.group();
  /** 건반 뚜껑: 높이가 화면을 따른다 */
  const lipModel = new Model(mat);
  lipModel.box(ebony, 0, 0.5, -0.4, edge * 2 + 0.6, 1, 0.5, 0, false, 'wood');
  lipModel.box(0xa71825, 0, 0.06, -0.06, HALF * 2, 0.16, 0.12);
  const lip = lipModel.group();
  /** 건반 뚜껑 위와 뒤의 것 */
  const backModel = new Model(mat);
  backModel.box(gold, 0, 0.02, -0.2, edge * 2 + 0.6, 0.05, 0.08);
  if (!upright) {
    for (const s of [-1, 1]) {
      backModel.box(ebony, s * (edge + 0.1), -0.3, -4.7, 0.5, 1.5, 9, 0, false, 'wood');
      backModel.box(brass, s * (edge + 0.1), 0.47, -4.7, 0.08, 0.04, 9);
    }
    backModel.box(ebony, 0, -0.3, -9.2, edge * 2 + 0.7, 1.5, 0.5, 0, false, 'wood');
    // 뒤로 접어 둔 뚜껑
    backModel.box(ebony, 0, 0.52, -7.9, edge * 2 + 0.9, 0.18, 3.2, 0, false, 'wood');
    backModel.box(brass, 0, 0.6, -6.31, edge * 2 + 0.9, 0.05, 0.05);
  } else {
    backModel.box(ebony, 0, -0.06, -1.1, edge * 2 + 0.6, 0.12, 1.1, 0, false, 'wood');
    backModel.box(ebony, 0, 1.3, -1.9, edge * 2 + 0.6, 2.7, 0.7, 0, false, 'wood');
    backModel.box(0x7d3825, 0, 2.74, -1.8, edge * 2 + 1, 0.2, 1.1, 0, false, 'wood');
    backModel.box(brass, 0, 2.62, -1.4, edge * 2 + 0.8, 0.05, 0.1);
    for (const x of [-7.6, 7.6]) {
      backModel.box(brass, x, 1.32, -1.52, 6.3, 1.7, 0.06);
      backModel.box(0x83402a, x, 1.32, -1.5, 6.1, 1.5, 0.08, 0, false, 'wood');
    }
  }
  const back = backModel.group();
  // 앉은 자리에서 방이 보이게 몸통은 얕다.
  if (!upright) {
    back.scale.z = DEEP;
    const inside = plane(room, 'inside', 0, -0.62, -4.7, edge * 2, 9);
    inside.rotation.x = -Math.PI / 2;
    inside.material.map!.anisotropy = 8;
    back.add(inside);
  }
  // 아래쪽: 물러났을 때 보인다
  const under = new Model(mat);
  under.box(ebony, 0, -1.2, -0.6, edge * 2 + 0.5, 1.2, 1.6, 0, false, 'wood');
  under.box(brass, 0, -0.7, 0.24, edge * 2 + 0.5, 0.06, 0.06);
  if (upright) under.box(0x5a271b, 0, -3.8, -1.4, edge * 2, 5, 1, 0, false, 'wood');
  for (const s of [-1, 1]) {
    under.box(ebony, s * (edge - 0.7), -3.6, 0.6, 0.9, 4.8, 0.9, 0, false, 'wood');
    under.box(brass, s * (edge - 0.7), -5.6, 0.6, 1.05, 0.3, 1.05);
    under.box(gold, s * (edge - 0.7), -1.9, 0.6, 1.05, 0.12, 1.05);
  }
  under.box(ebony, 0, -3.6, -0.6, 2.4, 3.6, 0.4, 0, false, 'wood');
  for (const x of [-0.7, 0, 0.7]) under.box(gold, x, -5.4, 0.5, 0.36, 0.12, 1.4);
  const bench = new Model(mat);
  bench.box(ebony, 0, -2.6, 0, 7, 0.6, 2.6, 0, false, 'wood');
  bench.box(0x9e2338, 0, -2.2, 0, 6.9, 0.36, 2.5, 0, false, 'cloth');
  for (const x of [-3, 3]) for (const z of [-1, 1]) bench.box(ebony, x, -4.4, z, 0.4, 3.2, 0.4);
  const seat = bench.group();
  scene.add(bed, lip, back, under.group(), seat);

  // ---- 건반과 망치: 저마다 한 번에 그린다 ----
  const light = new DirectionalLight(0xffe5c8, 1.9);
  light.position.set(-4, 6, 4);
  scene.add(light, new HemisphereLight(0xfff5ee, 0xa07c99, 1.9));
  // 뒤 모서리 위를 축으로 삼는다: 누르면 앞이 내려간다.
  const block = new BoxGeometry().translate(0, -0.5, 0.5);
  const stuff = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 });
  const whites = NOTES.filter((n) => !isBlack(n));
  const blacks = NOTES.filter(isBlack);
  const rows = [whites, blacks].map((notes) => {
    const mesh = new InstancedMesh(block, stuff, notes.length);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { notes, mesh };
  });
  const hammers = new InstancedMesh(new BoxGeometry(0.15, 0.13, 0.34), new MeshStandardMaterial({ color: 0xffd6a4 }), NOTES.length);
  hammers.frustumCulled = false;
  hammers.visible = !upright;
  scene.add(hammers);

  const score = plane(room, 'book', 0, 0, 0, 3.78, 1.85);
  const ink = scoreInk();
  score.add(ink.marks);
  scene.add(score);
  // 제목은 화면의 해상도 그대로, 악보 위쪽에 붙인다.
  const title = document.createElement('span');
  title.className = 'piano-title';
  title.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;
    color:#4c241b;text-shadow:0 1px #fff2c9;font-family:var(--font-head)`;
  layer.append(title);
  const labels = TOUCH
    ? []
    : LETTERS.map(([up, sign]) => {
        const el = document.createElement('span');
        el.className = isBlack(LOW + up) ? 'piano-label black' : 'piano-label';
        el.textContent = sign;
        layer.append(el);
        return { up, el };
      });

  const spot = new Vector3();
  const pin = (el: HTMLElement) => {
    spot.project(camera);
    const at = `translate(${Math.round(((1 + spot.x) * innerWidth) / 2)}px,${Math.round(((1 - spot.y) * innerHeight) / 2)}px) translate(-50%,-50%)`;
    if (el.style.transform !== at) el.style.transform = at;
  };

  // ---- 화면 크기에 맞추기 ----
  let sized = '';
  let near: Pose = { x: 0, y: 6, z: 9, pitch: 0.6, focal: 900 };
  let long = 3;
  let ledge = 0.9;
  /** 악보의 크기와 기울기: 가까이서는 단추 줄과 띠 사이에 맞고, 물러나면 알아볼 크기가 된다 */
  let page = { size: 1, tilt: 0.4 };
  function prop(away: number, wide: number) {
    // 제목이 책 안에 들어가는 너비
    const size = page.size + (Math.max(page.size, 1, 170 / 3.78 / wide) - page.size) * away;
    const tilt = page.tilt + (Math.min(page.tilt, 0.35) - page.tilt) * away;
    score.scale.setScalar(size);
    score.rotation.x = -tilt;
    score.position.y = ledge + 0.92 * size * Math.cos(tilt) + 0.03;
    score.position.z = -0.75 - 0.92 * size * Math.sin(tilt);
  }
  function fit() {
    const w = innerWidth;
    const h = innerHeight;
    const key = `${w} ${h}`;
    if (key === sized) return;
    sized = key;
    const got = solve(w, h);
    near = got.pose;
    long = got.long;
    desk.setSpan(w / got.px, w / got.edge - 0.6);
    bed.scale.z = long;
    // 건반 뚜껑은 띠와 좌우 단추가 놓일 만큼 높다.
    const unit = near.focal / (near.z * Math.cos(near.pitch) + near.y * Math.sin(near.pitch));
    ledge = Math.min(2.2, ROW / unit / Math.cos(near.pitch));
    lip.scale.y = ledge;
    back.position.y = ledge;
    bar.row.style.top = `${Math.round(h - got.tall - ROW + 5)}px`;
    // 악보는 단추 줄과 띠 사이에 꽉 차게
    const tilt = near.pitch * 0.7;
    /** 이 크기일 때 악보 위 모서리의 화면 높이(px) */
    const topOf = (k: number) => {
      const y = near.y - (ledge + 1.85 * k * Math.cos(tilt));
      const z = near.z + 0.75 + 1.85 * k * Math.sin(tilt);
      return h / 2 + near.focal * Math.tan(Math.atan2(y, z) - near.pitch);
    };
    let size = Math.min(2.6, (w * 0.62) / unit / 3.78);
    while (size > 0.3 && topOf(size) < BUTTONS) size -= 0.02;
    page = { size, tilt };
    seat.position.z = long + 4.4;
    dirty = true;
  }
  /** 물러나 앉은 자리: 넓은 화면은 피아노 전체, 좁은 화면은 치는 손 둘레 */
  function far(): Pose {
    const w = innerWidth;
    const h = innerHeight;
    const slim = w / h < 0.9;
    const cover = slim ? 11 : Math.max(20, Math.min(29, (14 * w) / h));
    const away = slim ? 27 : 21;
    const focal = (w * away) / cover;
    const y = slim ? 11 : 8.6;
    const pitch = Math.atan2(y, away) - Math.atan((0.42 * h) / 2 / focal);
    return { x: slim ? hands : 0, y, z: long / 2 + away, pitch, focal };
  }
  /** 이 자리에서 화면 높이 at(-1~1)에 오는 벽의 높이 */
  const wallAt = (p: Pose, at: number, h: number) => p.y - Math.tan(p.pitch - Math.atan((at * h) / 2 / p.focal)) * (p.z - WALL);

  // ---- 그리기 ----
  const down = new Float32Array(NOTES.length);
  const glow = new Float32Array(NOTES.length);
  const looks = new Uint8Array(NOTES.length);
  const seen = new Uint32Array(NOTES.length);
  const swing = new Float32Array(NOTES.length).fill(1);
  const ivory = new Color(0xffefd2);
  const black = new Color(0x241a29);
  const mineColor = new Color(0xffa928);
  const autoColor = new Color(0x6fa9e4);
  const nextColor = new Color(0xffb52e);
  const tint = new Color();
  const mx = new Matrix4();
  const turn = new Quaternion();
  const at = new Vector3();
  const size = new Vector3();
  const axis = new Vector3(1, 0, 0);
  let dirty = true;
  let clock = 0;
  let piece = desk.playing;
  let keyRevision = -1;
  let moving = false;
  let cue: number | null = null;
  function drawKeys(dt: number) {
    const next = desk.nextNote;
    if (piece !== desk.playing) {
      piece = desk.playing;
      ink.clear();
    }
    if (!dirty && !moving && keyRevision === desk.revision && !next && !cue) return;
    cue = next;
    moving = false;
    keyRevision = desk.revision;
    let high = 0;
    for (const { notes, mesh } of rows) {
      let moved = false;
      let painted = false;
      notes.forEach((note, i) => {
        const k = note - LOW;
        const hit = seen[k] !== desk.struck[k];
        if (hit) {
          seen[k] = desk.struck[k];
          high = Math.max(high, note);
          swing[k] = 0;
          glow[k] = 1;
        }
        const force = desk.mine[k] || desk.auto[k] || (hit ? Math.abs(desk.attack[k]) : 0);
        const goal = force ? 0.55 + 0.45 * Math.min(1, force * 1.2) : 0;
        const dark = isBlack(note);
        if (dirty || Math.abs(goal - down[k]) > 0.002) {
          down[k] += (goal - down[k]) * Math.min(1, dt * (goal ? 45 : 22));
          if (Math.abs(goal - down[k]) <= 0.002) down[k] = goal;
          moving = true;
          const length = dark ? long * BLACK_LONG : long;
          turn.setFromAxisAngle(axis, (down[k] * 0.2) / length);
          at.set(xOf(note), dark ? BLACK_TOP : TOP, 0);
          size.set(dark ? 0.35 : U - 0.02, dark ? 0.24 : 0.2, length);
          mesh.setMatrixAt(i, mx.compose(at, turn, size));
          moved = true;
        }
        const look = desk.mine[k] ? 1 : desk.auto[k] ? 2 : next === note ? 3 : 0;
        if (dirty || look !== looks[k] || look === 3 || glow[k]) {
          looks[k] = look;
          tint.copy(dark ? black : ivory);
          if (!hit) glow[k] = Math.max(0, glow[k] - dt * 4);
          if (look === 1) tint.lerp(mineColor, 0.52 + 0.36 * force + 0.16 * glow[k]);
          if (look === 2) tint.lerp(autoColor, 0.62 + 0.28 * force + 0.12 * glow[k]);
          if (look === 3) tint.lerp(nextColor, 0.55 + 0.35 * Math.sin(clock * 5));
          if (!look && glow[k]) tint.lerp(desk.attack[k] < 0 ? autoColor : mineColor, glow[k] ** 2 * 0.75);
          if (glow[k]) moving = true;
          mesh.setColorAt(i, tint);
          painted = true;
        }
      });
      if (moved) mesh.instanceMatrix.needsUpdate = true;
      if (painted && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    if (high) ink.mark(high);
    if (upright) return;
    let struck = dirty;
    NOTES.forEach((note, k) => {
      if (swing[k] >= 1 && !dirty) return;
      swing[k] = Math.min(1, swing[k] + dt * 5);
      const lift = Math.sin(Math.min(1, swing[k] * 1.6) * Math.PI) * (swing[k] < 0.63 ? 1 : 0);
      turn.setFromAxisAngle(axis, -0.5 * lift);
      mx.compose(at.set(xOf(note), ledge + 0.02 + 0.26 * lift, -0.95), turn, size.set(1, 1, 1));
      hammers.setMatrixAt(k, mx);
      struck = true;
    });
    if (struck) hammers.instanceMatrix.needsUpdate = true;
  }

  // ---- 누르기: 화면의 점이 어느 건반인지 셈한다 ----
  const canvas = layer.querySelector('canvas')!;
  const ray = new Vector3();
  const point = new Vector2();
  function meet(height: number) {
    const k = (height - camera.position.y) / ray.y;
    return ray.y < 0 ? point.set(camera.position.x + ray.x * k, camera.position.z + ray.z * k) : null;
  }
  /** 건반이면 [음, 앞쪽일수록 1] */
  function keyAt(e: PointerEvent): [number, number] | null {
    camera.updateMatrixWorld();
    ray.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position);
    const high = meet(BLACK_TOP);
    if (high && high.y > -0.1 && high.y < long * BLACK_LONG) {
      const hit = blacks.find((n) => Math.abs(xOf(n) - high.x) < 0.21);
      if (hit) return [hit, high.y / (long * BLACK_LONG)];
    }
    const low = meet(TOP);
    if (!low || low.y < -0.12 || low.y > long + 0.5 || Math.abs(low.x) >= HALF) return null;
    return [whites[Math.floor((low.x + HALF) / U)], Math.min(1, low.y / long)];
  }
  const fingers = new Set<number>();
  let looking = 0;
  function pointer(e: PointerEvent) {
    const first = e.type === 'pointerdown';
    if (first && bar.back()) {
      e.stopImmediatePropagation();
      return;
    }
    if (!first && !fingers.has(e.pointerId)) return;
    const key = keyAt(e);
    if (first) {
      desk.touched = performance.now() / 1000;
      if (!key) {
        looking++;
        return;
      }
      if (e.isTrusted) canvas.setPointerCapture(e.pointerId);
      fingers.add(e.pointerId);
    }
    e.stopImmediatePropagation();
    if (key) desk.press(`p${e.pointerId}`, key[0], touchVelocity(key[1]));
  }
  function lift(e: PointerEvent) {
    if (fingers.delete(e.pointerId)) desk.release(`p${e.pointerId}`);
    else looking = Math.max(0, looking - 1);
  }
  canvas.addEventListener('pointerdown', pointer, true);
  canvas.addEventListener('pointermove', pointer, true);
  canvas.addEventListener('lostpointercapture', lift);
  const keyboard = (e: KeyboardEvent) => {
    if (bar.editKey(e)) return;
    if (e.type === 'keydown' && (e.ctrlKey || e.altKey || e.metaKey)) return;
    if (!desk.key(e.code, e.type === 'keydown', e)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  window.addEventListener('keydown', keyboard, true);
  window.addEventListener('keyup', keyboard, true);
  /** 마우스를 움직이면 단추만 돌아온다 */
  let stirred = 0;
  const stir = () => (stirred = performance.now() / 1000);
  layer.addEventListener('pointermove', stir);

  let away = 0;
  let x = NaN;
  let hands = 0;
  let camKey = '';
  if (import.meta.env.DEV) {
    Object.assign(layer, { desk, piano: { get away() { return away; }, get long() { return long; }, at: (note: number, z = 0.8) => {
      camera.updateMatrixWorld();
      spot.set(xOf(note), isBlack(note) ? BLACK_TOP : TOP, long * (isBlack(note) ? BLACK_LONG : 1) * z).project(camera);
      return { x: ((1 + spot.x) * innerWidth) / 2, y: ((1 - spot.y) * innerHeight) / 2 };
    } } });
  }

  return {
    update(_: number, dt: number) {
      tick(dt);
      clock += dt;
      fit();
      const nowS = performance.now() / 1000;
      const song = desk.playing?.kind === 'song';
      const idle = song && nowS - desk.touched > IDLE;
      away = Math.min(1, Math.max(0, away + (idle ? dt / AWAY_S : -dt / BACK_S)));
      const hidden = idle && nowS - stirred > IDLE;
      layer.classList.toggle('away', hidden);

      lookOut(song ? SONG_SKY[desk.playing!.index] : home);
      if (!light.color.equals(sun)) {
        const mix = Math.min(1, dt * 1.6);
        light.color.lerp(sun, mix);
        wall.lerp(shade, mix);
        if (Math.abs(light.color.r - sun.r) + Math.abs(light.color.g - sun.g) + Math.abs(light.color.b - sun.b) < 0.001) {
          light.color.copy(sun);
          wall.copy(shade);
        }
        mat.uniforms.sun.value.copy(baseline).multiply(light.color);
        dyePaper();
      }
      if (fading) {
        fading = Math.min(1, fading + dt / SKY_S);
        panes[1].material.opacity = fading;
        if (fading === 1) settleSky();
      }

      const goal = (desk.center - WHITES / 2) * U;
      x = Number.isNaN(x) ? goal : x + (goal - x) * Math.min(1, dt * 9);
      if (song) {
        let sum = 0;
        let count = 0;
        desk.auto.forEach((v, k) => {
          if (!v) return;
          sum += xOf(k + LOW);
          count++;
        });
        if (count) hands += (Math.max(-5, Math.min(5, sum / count)) - hands) * Math.min(1, dt * 0.35);
      }
      if (!looking) {
        kit.yaw *= Math.exp(-dt * 4);
        kit.pitch *= Math.exp(-dt * 4);
      }
      kit.yaw = Math.max(-0.3, Math.min(0.3, kit.yaw));
      kit.pitch = Math.max(-0.12, Math.min(0.25, kit.pitch));
      const e = away * away * (3 - 2 * away);
      const mix = (a: number, c: number) => a + (c - a) * e;
      const end = far();
      const focal = near.focal * (end.focal / near.focal) ** e;
      const fov = (360 / Math.PI) * Math.atan(innerHeight / 2 / focal);
      if (Math.abs(fov - camera.fov) > 0.001) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.position.set(mix(x, end.x), mix(near.y, end.y), mix(near.z, end.z));
      camera.rotation.set(kit.pitch - mix(near.pitch, end.pitch), kit.yaw, 0, 'YXZ');
      camera.updateMatrixWorld();
      // 벽은 멀리 있는 것처럼 천천히 따라온다. 좁은 화면에서는 창 하나가 가운데에 온다.
      const slim = innerWidth / innerHeight < 1.2 ? 1 : 0;
      room.position.set(camera.position.x * 0.8 - slim * mix(6.5, 7.5), mix(wallAt(near, 0.72, innerHeight) - WINDOW_Y, slim ? 1.5 : 0), 0);
      floor.position.y = mix(room.position.y, 0);
      score.position.x = mix(x, 0);
      prop(e, end.focal / (end.z - long / 2));
      seat.visible = away > 0.05;
      drawKeys(dt);
      bar.refresh();

      const name = desk.playing?.title ?? (desk.lesson ? LESSONS[desk.lesson.song][0] : '');
      if (title.textContent !== name) title.textContent = name;
      const seenFrom = `${camera.position.x.toFixed(3)} ${camera.position.z.toFixed(3)} ${kit.yaw.toFixed(4)} ${kit.pitch.toFixed(4)} ${sized} ${desk.base} ${hidden}`;
      if (seenFrom !== camKey) {
        camKey = seenFrom;
        score.updateMatrixWorld();
        score.localToWorld(spot.set(0, 0.5, 0.05));
        pin(title);
        // 글씨는 악보가 보이는 크기를 따른다.
        const top = spot.y;
        score.localToWorld(spot.set(0, -0.5, 0.05)).project(camera);
        const font = Math.max(12, Math.min(34, (top - spot.y) * innerHeight * 0.075));
        title.style.fontSize = `${Math.round(font)}px`;
        for (const { up, el } of labels) {
          if (hidden) break;
          const note = desk.base + up;
          el.hidden = note > HIGH;
          const dark = isBlack(note);
          spot.set(xOf(note), dark ? BLACK_TOP : TOP, long * (dark ? BLACK_LONG * 0.86 : 0.93));
          pin(el);
        }
      }
      dirty = false;
    },
    dispose() {
      closed = true;
      for (const map of views.values()) map.dispose();
      desk.close();
      if (arts) arts.back = undefined;
      window.removeEventListener('keydown', keyboard, true);
      window.removeEventListener('keyup', keyboard, true);
      block.dispose();
    },
  };
}
