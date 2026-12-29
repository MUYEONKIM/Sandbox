import type { SpriteName } from '../../art/sprites';
import type { SpotKey } from '../../net/plains';
import type { HillSpots } from '../hillMaps';
import type { PlainMobs } from '../plainMobs';
import type { RunCell as Cell, RunSpots } from '../runMaps';
import type { RunFx } from '../runProps';
import type { RunHost } from '../runTrip';
import type { Tile, World } from '../world';

/**
 * 작은 맵의 기믹을 지역마다 파일 하나로 붙이는 길(2026-12-28). 새 지역은 run/<지역>Tricks.ts를 만들고 아래 LANDS에 한 줄을 더한다.
 * 맵 하나에 기믹 하나다. 공통으로 하는 일(걷기, 만나기, 상자를 여는 부름, 솟는 바람, 화면 기울이기)은 runCell.ts와 runTrip.ts가 하고, 여기 것은 그때그때 묻는 말에 답한다.
 * 평원의 풀숲, 바위, 상자 셋은 runCell.ts에 그대로 있다. 기믹을 못 해내도 평소대로 싸우거나 상자를 연다.
 */
export interface Trick {
  /** 매 프레임(몬스터가 움직이기 바로 앞). now는 장면의 때, passed는 지난 때(ms, 많아야 100). 바뀐 것이 있을 때만 그린다 */
  update?(now: number, passed: number): void;
  /** 무리에 닿아 싸움을 시작하는 순간: 해냈으면 서버에 보낼 이름, 아니면 null */
  meet?(): string | null;
  /** meet이 이름을 준 뒤 싸움이 열리기 전에 보일 장면. 끝나면 싸움이 열린다 */
  knock?(): Promise<void> | undefined;
  /** 상자 i를 지금 열면 잘 해낸 것인지(plain 대신 lucky를 보낸다) */
  lucky?(i: number): boolean;
  /** 상자 i를 아직 열 수 없는지 */
  shut?(i: number): boolean;
  /** 상자 i가 지금 금빛으로 빛나도 되는지. 없으면 맵에 선 동안이다. 숨은 것은 드러난 뒤에만 true이고, 어느 것이 진짜인지에 따라 다르면 안 된다 */
  lit?(i: number): boolean;
  /** 상자 둘레의 바닥빛이 기믹의 단서라서 금빛을 바닥에 깔지 않는다 */
  readonly bare?: boolean;
  /** 상자 i를 누른 순간(서버의 답을 기다리기 전). choose가 있는 기믹만 불린다 */
  press?(i: number): void;
  /** 상자 i를 고른 모습. 없으면 뚜껑이 열리고 나머지에 쇠사슬이 감긴다. lid는 소리를 내며 뚜껑을 연다. quiet면 이미 고른 뒤에 다시 들어온 것이라 바로 그 모습으로 둔다 */
  choose?(i: number, lid: () => void, quiet: boolean): Promise<void> | void;
  /** 화면이 먼저 함께 담을 자리(칸, 소수). 없으면 평소의 자리(무리, 상자) */
  focus?(): { x: number; y: number } | null;
  /** 들어설 때 그 자리를 화면 가운데로 잠깐 당겨 보인다(0은 평소, 1은 가운데) */
  gaze?(): number;
  /** 화면의 점이 기믹이 세운 그림 위면 걸어갈 칸. 그림이 움직이면 그때그때 칸을 알려 주는 것. 무리가 눌리지 않았을 때만 묻는다 */
  hit?(wx: number, wy: number): Tile | (() => Tile | undefined) | null;
  /** 걸어가려는 칸(to)이 걸어서 이어지지 않는 건너편이면 먼저 갈 칸. 손으로 걸으면 null이 온다 */
  via?(to: Tile | null): Tile | null;
  /** 건너편으로 가려고 기다리는 중인지 */
  readonly waiting?: boolean;
  /** 여는 것의 이름(적지 않으면 상자) */
  readonly thing?: string;
  /** 무리가 나를 알아보지 못하는 동안인지(돌아보지 않는다) */
  readonly unseen?: boolean;
  /** 지금 무리에 더 멀리서 닿는 만큼(칸) */
  readonly reach?: number;
  /** 이 맵의 무리에 이름표를 그리지 않는다 */
  readonly nameless?: boolean;
  /** 내가 만든 그림은 desk.fx로 만들었으면 저절로 치워진다. 그 밖의 것만 치운다 */
  destroy?(): void;
}

/** 기믹이 쓰는 것 */
export interface TrickDesk {
  readonly host: RunHost;
  readonly fx: RunFx;
  readonly spots: RunSpots;
  /** 칸의 종류(fight, elite, chest)와, 전투와 강적에서 서버가 정한 기믹 이름. 싸우다 다시 들어왔으면 null이다 */
  readonly kind: string;
  readonly name: string | null;
  /** 상자를 이미 열었는지 */
  readonly opened: boolean;
  mobs(): PlainMobs | null;
  spot(): SpotKey | null;
  /** 다가가 F로 쓰는 것. 다른 일이 도는 동안에는 눌리지 않는다 */
  use(id: string, hint: string, cells: readonly Cell[], stand: Cell, live: () => boolean, run: () => void): void;
  /** 장면이 도는 동안 걷기와 싸움을 막는다 */
  hold(on: boolean): void;
  held(): boolean;
  /** 맵을 떠났으면 false. 기다린 뒤에는 늘 본다 */
  alive(): boolean;
}

/** 터의 무리가 다르게 움직이는 법(HillSpots.field의 넷째 값) */
export type Roam = NonNullable<NonNullable<HillSpots['field']>[number][3]>;

export interface LandTricks {
  /** 이 맵의 기믹. 없으면 null */
  make(desk: TrickDesk): Trick | null;
  /** 전투 맵의 무리를 다르게 세운다. 없으면 어슬렁거린다 */
  roam?(spots: RunSpots, name: string | null): Roam | undefined;
  /** 전투 맵의 무리가 설 칸. 셋째 값은 어슬렁거리는 거리(칸)이고, 없으면 가만히 선다. 돌려주는 것이 없으면 spots.foe의 터를 쓴다 */
  seat?(spots: RunSpots, name: string | null, world: World): Cell | readonly [x: number, y: number, r: number] | undefined;
}

const LANDS: Readonly<Record<string, () => Promise<LandTricks>>> = {
  marsh: () => import('./marshTricks').then((m) => m.MARSH_TRICKS),
  forest: () => import('./forestTricks').then((m) => m.FOREST_TRICKS),
  cliff: () => import('./cliffTricks').then((m) => m.CLIFF_TRICKS),
  prism: () => import('./prismTricks').then((m) => m.PRISM_TRICKS),
  cloud: () => import('./cloudTricks').then((m) => m.CLOUD_TRICKS),
  star: () => import('./starTricks').then((m) => m.STAR_TRICKS),
  cave: () => import('./caveTricks').then((m) => m.CAVE_TRICKS),
  castle: () => import('./castleTricks').then((m) => m.CASTLE_TRICKS),
  abyss: () => import('./abyssTricks').then((m) => m.ABYSS_TRICKS),
  hell: () => import('./hellTricks').then((m) => m.HELL_TRICKS),
  bone: () => import('./boneTricks').then((m) => m.BONE_TRICKS),
  volcano: () => import('./volcanoTricks').then((m) => m.VOLCANO_TRICKS),
  dragon: () => import('./dragonTricks').then((m) => m.DRAGON_TRICKS),
};

/** 그 지역의 기믹들. 아직 없는 지역은 null */
export const landTricks = (land: string): Promise<LandTricks | null> => LANDS[land]?.() ?? Promise.resolve(null);

/** 두 칸 넓이 자리의 가운데 */
export const mid = ([x, y]: Cell) => ({ x: x + 1, y: y + 1 });
export const isAt = (t: Tile, [x, y]: Cell) => t.x === x && t.y === y;
/** 매달려 있던 상자가 땅에 내려섰을 때, 덩굴이나 얼음이 걷혔을 때의 그림. 다른 상자는 그대로다 */
export const groundChest = (sprite: SpriteName) => sprite.replace('cl-load-', 'r-chest-').replace('-vine', '').replace('-icechest', '-chest') as SpriteName;
