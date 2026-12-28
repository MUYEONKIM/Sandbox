import { loadSpriteLater } from '../art/sprites';
import { depthOf, gridToWorld, viewTurn } from '../iso';
import { heartBook } from '../net/heartScene';
import { supabase } from '../net/supabase';
import type { PlaySpot } from './plays';
import type { CampHost } from './tripCamp';

type Pair = readonly [number, number];
type Point = { x: number; y: number };
type Mount = 'arch' | 'pit' | 'cart' | 'tent' | 'cord';
type Mounts = Record<Mount, { at: () => Point; depth: () => number }>;

interface Thing {
  land: string;
  name: string;
  line: string;
  mount?: Mount;
  cell: Pair;
  stand: Pair;
  size: Pair;
  /** 받침 가운데서 그림 중심까지. 천막 천처럼 뒤에서 다르게 보이는 자리는 뒤쪽 값도 둔다. */
  offset: Pair;
  back?: Pair;
}

const SHEET = { sprite: 'ruin/tc-keepsakes', w: 64, h: 88, ax: 32, ay: 44, frames: 18 } as const;
const RING = 13;
const TURN = [0, 1, 2, 3, 4, 3, 2, 1];

/** 맵의 칸은 건드리지 않는다. 이미 있는 받침 위에 놓고 앞에서 살펴본다. */
const THINGS: readonly Thing[] = [
  { land: 'plain', mount: 'arch', name: '양 방울', cell: [51, 47], stand: [50, 47], size: [16, 21], offset: [-27, -56], back: [25, -43], line: '방울 안쪽에 종이를 접어 넣었던 자국이 있다.' },
  { land: 'forest', mount: 'pit', name: '가죽 장갑', cell: [57, 47], stand: [56, 51], size: [16, 14], offset: [-14, -15], line: '손가락 끝마다 마른 잎이 한 조각씩 붙어 있다.' },
  { land: 'cliff', mount: 'pit', name: '일지', cell: [58, 46], stand: [61, 47], size: [18, 14], offset: [28, -12], back: [17, 0], line: '매일 같은 시각에 그린 구름이 한 줄로 늘어서 있다.' },
  { land: 'prism', name: '흰 장갑', cell: [63, 43], stand: [63, 44], size: [17, 14], offset: [0, -14], line: '손끝이 이쪽을 가리킨다. 또 단추를 잘못 잠갔나.' },
  { land: 'bone', name: '놋주전자', cell: [59, 47], stand: [61, 48], size: [20, 17], offset: [0, -15], line: '뚜껑이 달싹인다. 말소리가 잠깐 멎는다.' },
  { land: 'abyss', name: '빈 병', cell: [62, 43], stand: [62, 44], size: [12, 20], offset: [0, -29], line: '병을 기울이니 가는 모래가 한 줄 흘러내린다.' },
  { land: 'dragon', mount: 'tent', name: '이빨 자국 난 종이', cell: [60, 40], stand: [62, 40], size: [19, 15], offset: [11, -28], back: [-25, -40], line: '작은 구멍 두 개 사이로 햇빛이 샌다.' },
  { land: 'castle', name: '펼친 책', cell: [57, 48], stand: [57, 51], size: [23, 15], offset: [0, -11], line: '책등은 차고, 불을 향한 쪽은 따뜻하다.' },
  { land: 'marsh', mount: 'arch', name: '은빛 등', cell: [55, 47], stand: [55, 51], size: [31, 81], offset: [42, -23], back: [-43, -53], line: '심지는 말랐는데 장대 끝에서 또 물이 한 방울 떨어진다.' },
  { land: 'cloud', mount: 'cart', name: '장미 덩굴', cell: [60, 42], stand: [62, 45], size: [50, 36], offset: [-11, -38], back: [-14, -34], line: '노란 장미 아래 이름표에 날짜가 한 줄씩 늘었다.' },
  { land: 'cave', mount: 'tent', name: '흙빛 손 그림', cell: [56, 40], stand: [52, 40], size: [38, 30], offset: [-28, -53], back: [2, -2], line: '손바닥 자국 아래로 사슴과 들소가 달린다.' },
  { land: 'volcano', mount: 'cord', name: '유리 풍경', cell: [63, 38], stand: [62, 38], size: [30, 41], offset: [0, 19], line: '바람이 지나가자 유리 셋이 차례로 울린다.' },
  { land: 'hell', mount: 'arch', name: '매듭 등', cell: [51, 48], stand: [50, 48], size: [18, 33], offset: [-45, -57], back: [45, -40], line: '붉은 매듭 한쪽을 당겨 봤더니 매듭이 하나 더 나온다.' },
  { land: 'star', mount: 'cart', name: '황동 고리', cell: [62, 42], stand: [63, 40], size: [31, 35], offset: [-3, -71], back: [-3, -67], line: '여길 몇 번이나 죄었는지 모서리가 동그랗다.' },
];

function spin(host: CampHost, image: Phaser.GameObjects.Image) {
  let phase = 0;
  const timer = host.scene.time.addEvent({
    delay: 710,
    loop: true,
    callback: () => {
      const camera = host.scene.cameras.main;
      if (!camera.visible || !camera.worldView.contains(image.x, image.y)) return;
      phase = (phase + 1) % TURN.length;
      image.setFrame(String(RING + TURN[phase])).setFlipX(phase > 4);
    },
  });
  image.once('destroy', () => timer.remove());
}

export async function layThings(host: CampHost, here: () => boolean, mounts: Mounts): Promise<PlaySpot[]> {
  // 서버에서 내 기록만 받는다. 답이나 그림을 기다리는 동안에도 돌문과 지도는 쓸 수 있다.
  await heartBook.load();
  if (!heartBook.hasStoryApi || !here()) return [];
  const { data, error } = await supabase.rpc('camp_things');
  if (error || !Array.isArray(data) || !data.length || !here()) return [];
  try {
    await loadSpriteLater(SHEET.sprite);
  } catch {
    return [];
  }
  if (!here()) return [];
  host.frames(SHEET);
  const spots: PlaySpot[] = [];
  const lights = [];
  for (const [index, thing] of THINGS.entries()) {
    const { land, name, cell, stand, line, mount, size: [w, h] } = thing;
    if (!data.includes(land)) continue;
    const [x, y] = cell;
    const support = mount && mounts[mount];
    const at = support ? support.at : () => gridToWorld(x + 0.5, y + 0.5);
    const image = host.scene.add.image(0, 0, SHEET.sprite, String(index));
    host.own(image, at);
    const inspect = { line, left: 0, right: 0, top: 0, bottom: 0 };
    const place = () => {
      const turn = viewTurn();
      const flip = !!mount && mount !== 'pit' && (turn === 1 || turn === 3);
      const back = turn === 1 || turn === 2;
      const [dx, dy] = back && thing.back ? thing.back : thing.offset;
      const p = at();
      const cx = Math.round(p.x + (flip ? -dx : dx));
      const cy = Math.round(p.y + dy);
      const depth = support ? support.depth() : depthOf(x, y);
      const reverse = back && (mount === 'arch' || land === 'cave');
      image.setPosition(cx, cy).setDepth(depth + 0.3).setFlipX(reverse ? !flip : flip);
      inspect.left = cx - w / 2 - 2;
      inspect.top = cy - h / 2 - 2;
      inspect.right = cx + w / 2 + 2;
      inspect.bottom = cy + h / 2 + 2;
    };
    place();
    host.onTurn(place);
    if (index === RING) spin(host, image);
    if (land === 'marsh') lights.push({ sprite: 'camp-silver', x, y, at: () => ({ x: image.x + (image.flipX ? -6 : 6), y: image.y - 13 }) });
    if (land === 'volcano' || land === 'hell') {
      const lift = land === 'volcano' ? 7 : 17;
      lights.push({ sprite: 'ruin/tc-lantern', x, y, at: () => ({ x: image.x, y: image.y - lift }) });
    }
    spots.push({ id: 'camp-' + land, kind: 'camp', name: '', hint: '살펴보기 · ' + name, cells: [cell], stand, inspect });
  }
  if (lights.length) host.lights.add(lights);
  return spots;
}
