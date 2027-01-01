import type { Vector3 } from 'three';
import type { Kit } from './viewer';

/** 손짓을 모르는 사람을 위한 안내. 랜드마크의 마지막 막에서만 쓴다 */
export interface Guide {
  /** 할 일 한 줄과 큰 단추의 글 */
  how: string;
  verb: string;
  /** 손을 댈 물건이 눈에 띄지 않는 장면: 고리 대신 손가락이 큰 단추를 가리킨다 */
  press?: boolean;
  /** 지금 손을 댈 자리. 손짓하는 중이면 null */
  spot(): Vector3 | null;
  /** 장면이 스스로 손짓한다. 끝에는 kit.acted가 불린다 */
  act(): void;
}

/** 뒷산의 전경(사건 0)에서 손으로 할 일 하나. 안내는 task.ts가 얹는다 */
export interface Task {
  /** 할 일 한 줄과 큰 단추의 글 */
  how: string;
  verb: string;
  /** 시범 손의 손짓. to는 끌고 갈 거리(화면 높이의 몇 배) 또는 화면 가운데, r은 문지르는 폭 */
  kind: 'rub' | 'drag' | 'tap' | 'hold';
  to?: readonly [number, number] | 'middle';
  r?: number;
  /** 여러 번 해야 하면 그 수 */
  steps?: number;
  begin?(): void;
  /** 지금 손을 댈 자리. 손댄 것에 장면이 답하는 중이면 null */
  spot(): Vector3 | null;
  /** 장면이 스스로 한다 */
  act(): void;
  /** 0에서 1까지. 1이면 다 했고, 그 모습은 그대로 남는다 */
  far(): number;
}

export interface World {
  update(t: number, dt: number): void;
  /** Stop after this frame until an input or resize calls kit.invalidate(). */
  idle?(): boolean;
  pause?(): void;
  /** 재워 둔 장면을 다시 열었다 */
  enter?(): void;
  task?: Task;
  guide?: Guide;
  shadow?(visible: boolean): void;
  dispose(): void;
}

export interface SceneModule {
  view: 'ride' | 'scope' | 'seat' | 'room';
  /** 나가는 단추의 글. 빈 글이면 단추를 만들지 않는다(부르는 쪽의 창에 이미 있다) */
  leave?: string;
  /** extra: 부르는 쪽이 preloadView3D에 준 것(어느 지역, 누구) */
  load?(extra?: unknown): Promise<void>;
  build(kit: Kit): World;
}

export const scenes = {
  'beat-stage': () => import('./scenes/beat-stage'),
  wheel: () => import('./scenes/wheel'),
  tram: () => import('./scenes/tram'),
  lanterns: () => import('./scenes/lanterns'),
  'homes-scope': () => import('./scenes/homes-scope'),
  'river-scope': () => import('./scenes/river-scope'),
  'city-scope': () => import('./scenes/city-scope'),
  'roof-scope': () => import('./scenes/roof-scope'),
  'cable-car': () => import('./scenes/cable-car'),
  'river-boat': () => import('./scenes/river-boat'),
  'park-swan': () => import('./scenes/park-swan'),
  gallery: () => import('./scenes/gallery'),
  piano: () => import('./scenes/piano'),
  theater: () => import('./scenes/theater'),
  'fair-coaster': () => import('./scenes/fair-coaster'),
  'fair-wheel': () => import('./scenes/fair-wheel'),
  'fair-ship': () => import('./scenes/fair-ship'),
  'fair-swing': () => import('./scenes/fair-swing'),
  'fair-cups': () => import('./scenes/fair-cups'),
  'fair-drop': () => import('./scenes/fair-drop'),
  'fair-swan': () => import('./scenes/fair-swan'),
  'fair-carousel': () => import('./scenes/fair-carousel'),
  'roof-carousel': () => import('./scenes/roof-carousel'),
  'fair-flume': () => import('./scenes/fair-flume'),
  'fair-bump': () => import('./scenes/fair-bump'),
  'fair-train': () => import('./scenes/fair-train'),
  'fair-scope': () => import('./scenes/fair-scope'),
  telescope: () => import('./scenes/telescope'),
  'hill-cape': () => import('./scenes/hill-cape'),
  'hill-wind': () => import('./scenes/hill-wind'),
  'hill-cliff': () => import('./scenes/hill-cliff'),
  'hill-coral': () => import('./scenes/hill-coral'),
  'hill-train': () => import('./scenes/hill-train'),
  'hill-snow': () => import('./scenes/hill-snow'),
  'trip-camp': () => import('./scenes/trip-camp'),
  'trip-chest': () => import('./scenes/trip-chest'),
  'trip-gate': () => import('./scenes/trip-gate'),
  'barn-peek': () => import('./scenes/barn-peek'),
  'hill-castle': () => import('./scenes/hill-castle'),
  'hill-ice': () => import('./scenes/hill-ice'),
  'hill-pagoda': () => import('./scenes/hill-pagoda'),
  'hill-volcano': () => import('./scenes/hill-volcano'),
  'hill-white': () => import('./scenes/hill-white'),
  'hill-mist': () => import('./scenes/hill-mist'),
  'hill-geode': () => import('./scenes/hill-geode'),
  'hill-mush': () => import('./scenes/hill-mush'),
  'hill-hill': () => import('./scenes/hill-hill'),
  'hill-maple': () => import('./scenes/hill-maple'),
  'hill-lake': () => import('./scenes/hill-lake'),
  'hill-tree': () => import('./scenes/hill-tree'),
  'hill-buried': () => import('./scenes/hill-buried'),
  'hill-bone': () => import('./scenes/hill-bone'),
  'hill-old': () => import('./scenes/hill-old'),
  'hill-wreck': () => import('./scenes/hill-wreck'),
  'hill-tea': () => import('./scenes/hill-tea'),
} satisfies Record<string, () => Promise<SceneModule>>;
