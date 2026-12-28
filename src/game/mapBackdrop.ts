import { XMAS } from './xmasFlag';
import Phaser from 'phaser';
import { assetUrl } from '../assetUrl';
import type { BackdropSource } from '../art/backdropFloor';
import { decodeBackdrop } from './adventureBackdrop';
import type { MapId } from './maps';
import type { DayPhase } from './daylight';
import { TOUCH } from '../ui/touch';

/**
 * 맵 바깥 빈 곳에 깔 풍경 그림(2026-12-03 사용자 "작업장에 쓸 맵 뒤의 배경", "bg폴더에 평화로운 호숫가 초원 풍경.png 로 넣어놨다. 먼저적용", PM 전달).
 * 맵 id → 그림. 그림을 더하려면 여기 한 줄을 넣는다(원본은 본 저장소 `bg/`, 만들기는 본 저장소 `art-source/work-bg/convert.py`,
 * edge는 그 스크립트가 찍는 그림 가장자리 평균색).
 * 모험 지역 배경(adventureBackdrop.ts, 화면 고정)과 달리 **월드에 고정**한다: 맵과 함께 움직여 땅이 맵 밖으로 이어져 보인다.
 * 배경이 있는 맵은 바닥 그림의 앞쪽 블록 옆면을 지운다(ground.ts trimGroundSides, 떠 있는 판처럼 보이지 않게).
 * 그림을 읽으면 onReady로 알린다: 바닥을 배경 그림과 같은 그림체로 다시 굽는 맵(workGround.ts BACKDROP_FLOORS, 2026-12-03 낚시터)이 쓴다.
 *
 * 큰 그림(2026-12-03 사용자 "낚시터 배경이 마찬가지로 너무 뭉게지면서 나온다", 4K 그림, PM 전달):
 * - PC는 large(3840×2160)를 쓰고, 휴대폰(손가락 화면)·텍스처 한도가 작은 기기·메모리가 작은 기기는 file(같은 그림을 1672×941로 줄인 것)을 쓴다(useLarge, 제가 정한 것).
 * - 큰 그림을 한 번에 GPU에 올리면 한 프레임이 40ms 넘게 멈춘다(GT 730에서 잰 값). 그래서 가로 띠(약 110만 픽셀씩, 4K는 8개)로 잘라
 *   한 프레임에 한 띠씩 올리고(step, GameScene이 매 프레임 부름), 다 올리면 한꺼번에 보인다. 띠는 한 줄씩 겹쳐 이음매가 생기지 않게 한다.
 * - 원본 그림(ImageBitmap)은 올린 뒤 닫는다: 띠는 올리자마자, 통째 그림은 바닥 굽기가 다 읽은 뒤(releaseSource).
 *   Phaser는 WebGL 문맥을 되찾을 때 원본으로 텍스처를 다시 만들므로, 닫은 원본 대신 빈 텍스처를 만들게 하고(pixels = null) 되찾은 뒤 그림을 다시 읽는다(reload).
 */
export interface MapBackdropArt {
  /** 그림 주소(public 아래). 휴대폰용(1672×941) */
  file: string;
  /** PC용 큰 그림(같은 그림, 같은 자리). 가로세로 픽셀은 기기가 올릴 수 있는지 볼 때 쓴다. */
  large?: { file: string; width: number; height: number };
  /**
   * 그림을 깐 뒤 카메라 바탕색: 그림 가장자리 평균색(줌 1에서 화면이 카메라 범위보다 넓을 때 그림 밖에 보임).
   * 그림을 깔기 전에는 maps.ts background가 보인다. 바닥 풀밭이 투명해 그림이 비치는 맵(workGround.ts BACKDROP_FLOORS)은
   * background를 그림 속 맵 자리 풀밭 평균색으로 두어, 그림을 읽는 동안·못 읽었을 때 맵 자리가 풀밭 색으로 보이게 한다.
   * 두 색은 본 저장소 art-source/work-bg/convert.py가 찍는다.
   */
  edge: string;
  /**
   * 시간대마다 다른 그림(2026-12-06 시작마을 D2 공원 속 마을): 있으면 file·large·edge 대신 지금 시간대 것을 쓰고, 시간대가 바뀌면
   * 새 그림을 읽어 FADE_MS 동안 겹쳐 바꾼 뒤 옛 그림을 GPU에서 지운다(setPhase). 그림마다 게임 시간대 덮개(daylight.ts LOOK) 몫을 미리 뺐다.
   */
  phases?: Record<DayPhase, { file: string; edge: string }>;
  /** 어느 화면 회전에서도 그대로 보이는 그림(마름모 둘레가 고르게 그려진 시작마을 배경). 없으면 회전 0에서만 보인다. */
  turnFree?: boolean;
  /**
   * 넓은 화면용 그림(2026-12-07, 그림마다 `<이름>-wide.webp`): 원래 그림을 (x, y)에 그대로 두고 둘레를 이어 그린 더 큰 그림이다.
   * 손가락 화면이 아닌 PC만 읽는다(useWide, 제가 정한 것). 원래 그림 자리는 같게 깐다.
   * 큰 그림(large, 낚시터 4K)을 쓰는 PC는 넓은 그림을 큰 그림과 한 층 더 깐다(MapBackdrop frame): 4K 그림까지 넓히면
   * 가로가 텍스처 한도 4096을 넘고 GPU 메모리가 두 배가 넘어서다.
   * 그 층은 `<이름>-frame.webp`(넓은 그림에서 원래 그림을 쓴 곳을 투명하게 뺀 것)를 큰 그림 **위에** 깐다(2026-12-07 코드 세션 27):
   * 아래에 깔면 원래 그림 테두리가 곧은 선으로 이어져 ChatGPT가 조금 다르게 다시 그린 바위·잎이 끊겨 보인다.
   * 위에 깔면 이음이 넓은 그림과 같은 최소 차이 선이 된다(art-source/village-follow/fish_wide.py).
   */
  wide?: { x: number; y: number };
}

/**
 * 시작마을 배경(제가 정한 것: 크리스마스 동안은 눈 덮인 공원, 평소는 눈 없는 늦가을 공원). edge는 그림 가장자리 평균색(시간대 덮개를 미리 뺀 그림 기준).
 * 2026-12-12 64칸 마을 크기에 맞춰 새로 그린 그림(5D 2차, art-source/town5d/tools/bg64.py webp).
 */
const VILLAGE_BG: Record<'snow' | 'autumn', Record<DayPhase, string>> = {
  snow: { morning: '#d8dee7', sunset: '#bcb6c5', evening: '#b5d1ea', dawn: '#baade1' },
  autumn: { morning: '#c5a045', sunset: '#b68934', evening: '#8c8d62', dawn: '#b8854a' },
};
const villagePhases = (season: 'snow' | 'autumn') =>
  Object.fromEntries(
    (Object.keys(VILLAGE_BG[season]) as DayPhase[]).map((phase) => [phase, { file: `sprites/village/bg/park-${season}-${phase}.webp`, edge: VILLAGE_BG[season][phase] }]),
  ) as Record<DayPhase, { file: string; edge: string }>;

/** 낚시터 넓은 그림 안 원래 그림(1672×941) 자리. 2560×1440 화면, 배율 1과 Q/E로 도는 동안 카메라가 범위 밖으로 나가는 만큼까지 덮는다(제가 정한 것). */
const FISHING_WIDE = { x: 400, y: 200 };

/** 시간대 그림을 겹쳐 바꾸는 시간(ms): 시간대 덮개가 바뀌는 시간(daylight.ts 2.5초)과 같다. */
const FADE_MS = 2500;

export const MAP_BACKDROPS: Partial<Record<MapId, MapBackdropArt>> = {
  // 크리스마스 동안은 겨울판(디자인 세션 14 최종: 원본에 같은 덮기를 한 뒤 겨울 색, 1672 557KB·4K 1.3MB)으로 바꿔 낀다.
  // 넓은 화면(2026-12-07): 1672 그림 양옆 400px·위아래 200px을 ChatGPT로 이어 그린 2472×1341 그림(art-source/village-follow/make_fish_wide.py).
  fishing: XMAS
    ? { file: 'sprites/work/bg/fishing-winter.webp', large: { file: 'sprites/work/bg/fishing-winter-4k.webp', width: 3840, height: 2160 }, edge: '#5e8179', wide: FISHING_WIDE }
    : { file: 'sprites/work/bg/fishing.webp', large: { file: 'sprites/work/bg/fishing-4k.webp', width: 3840, height: 2160 }, edge: '#4f775a', wide: FISHING_WIDE },
  // 시작마을(64칸, 2026-12-12 5D 2차): 1536×1024 한 장, 맵 마름모가 그림 (55.7,531.5)·(1480.3,531.5)·(768,175.3)·(768,887.7)에 오게 맞춤(art-source/town5d/tools/align_bg64.py).
  // 카메라 범위(2208 × 1332)를 덮게 1.4375배로 깐다(show). 휴대폰은 이 그림만 읽는다(약 0.34~0.51MB, GPU 약 6.3MB).
  // 넓은 화면은 둘레를 ChatGPT로 이어 그린 1920×1152 그림이고 원래 그림은 (192, 64)에 있다(0.52~0.76MB, GPU 약 8.8MB). 2560×1440 화면, 배율 1과 Q·E로 도는 동안까지 덮는다.
  plains: XMAS ? { file: '', edge: '#c5a045', phases: villagePhases('snow'), turnFree: true, wide: { x: 192, y: 64 } } : undefined,
};

export const hasMapBackdrop = (id: MapId) => MAP_BACKDROPS[id] !== undefined;

/** 덮을 범위(월드): 카메라가 갈 수 있는 범위 */
export interface BackdropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 그림 격자: 그림 왼쪽 위 월드 자리, 배율(월드 픽셀 / 그림 픽셀), 그림 크기(픽셀), 넓은 그림이면 그 안 원래 그림 자리(픽셀) */
export interface BackdropGrid {
  left: number;
  top: number;
  scale: number;
  width: number;
  height: number;
  pad: { x: number; y: number };
}

/** 띠 하나의 픽셀 수(약 4.4MB). 4K 그림은 8띠, 1672 그림은 2띠 */
const STRIP_PIXELS = 1_100_000;
/** 띠끼리 겹치는 줄 수(이음매에 틈이 생기지 않게) */
const STRIP_OVERLAP = 1;

const keyOf = (id: string, strip: number, gen = 0) => (gen ? `work-backdrop-${id}-g${gen}-${strip}` : `work-backdrop-${id}-${strip}`);

/**
 * 큰 그림을 쓸지(제가 정한 것): 손가락 화면이 아니고(TOUCH, 휴대폰·태블릿), 텍스처 한도가 그림보다 크고, 기기 메모리를 알 수 있으면 4GB 이상.
 * 큰 그림은 GPU에 약 33MB, 작은 그림은 약 6.3MB다.
 */
function useLarge(scene: Phaser.Scene, large: { width: number; height: number }) {
  if (TOUCH) return false;
  const renderer = scene.game.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return false;
  if (renderer.getMaxTextureSize() < Math.max(large.width, large.height)) return false;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return memory === undefined || memory >= 4;
}

/**
 * 배경 그림(과 그 그림 격자로 구운 바닥)의 거르기(2026-12-03 4K 그림, 제가 정한 것). magnification = 화면 배율 × 그림 배율(화면 픽셀 / 그림 픽셀).
 * - 그림 1픽셀이 화면 1픽셀보다 크게 보이면 smoothPixelArt: 픽셀은 또렷하고 픽셀 사이 경계만 부드럽다.
 * - 작게 보이면(4K 그림을 배율 1·1.5·2로 볼 때) LINEAR: smoothPixelArt는 줄일 때 가까운 픽셀 하나만 골라 걸을 때 반짝인다.
 * 두 방식 모두 GPU는 LINEAR로 읽고, smoothPixelArt는 셰이더만 다르다. 그래서 배율을 바꿀 때 텍스처를 다시 올리지 않는다(useLinear).
 * 처음 smoothPixelArt로 그릴 때 Phaser가 셰이더를 한 번 만든다.
 */
export function setBackdropFilter(texture: Phaser.Textures.Texture, magnification: number) {
  useLinear(texture);
  const smooth = magnification >= SMOOTH_FROM;
  if (texture.smoothPixelArt !== smooth) texture.smoothPixelArt = smooth;
}
/** smoothPixelArt로 키우기 시작하는 화면 픽셀 / 그림 픽셀 */
const SMOOTH_FROM = 1;

/**
 * 넓은 화면용 그림을 읽을지: 손가락 화면이 아니면(PC). 화면이 맵 범위보다 넓을 때만이 아니라 작은 노트북도 읽는다:
 * Q/E로 도는 0.25초 동안 카메라가 맵 범위 밖으로 100px 남짓 나가는데, 원래 그림은 범위 가로를 딱 덮어 그 끝이 보인다(2026-12-07 1280×720에서 잼).
 */
function useWide() {
  return !TOUCH;
}

/** 큰 그림 위 넓은 그림 층이 필요한지: 시간대 그림이 아니고, 넓은 그림이 있고, PC이고, 큰 그림을 쓸 때 */
function needsFrame(scene: Phaser.Scene, art: MapBackdropArt) {
  return !art.phases && art.wide !== undefined && art.large !== undefined && useWide() && useLarge(scene, art.large);
}

/**
 * GPU 거르기를 LINEAR로. Phaser setFilter·setSmoothPixelArt(true)는 텍스처를 원본에서 통째로 다시 올린다(4K 그림이면 한 프레임 40ms 넘게,
 * 원본을 닫았으면 빈 텍스처가 됨). 그래서 GL 값만 바꾸고 Phaser가 적어 두는 값도 맞춘다(문맥을 되찾아 다시 만들 때 쓰임).
 */
function useLinear(texture: Phaser.Textures.Texture) {
  const renderer = texture.manager.game.renderer;
  const source = texture.source[0];
  const wrapper = source?.glTexture;
  if (!wrapper || !(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const gl = renderer.gl;
  if (wrapper.minFilter === gl.LINEAR && wrapper.magFilter === gl.LINEAR) return;
  const units = renderer.glTextureUnits;
  const current = units.units[0];
  units.bind(wrapper, 0);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  wrapper.minFilter = gl.LINEAR;
  wrapper.magFilter = gl.LINEAR;
  source.scaleMode = Phaser.ScaleModes.LINEAR;
  if (current) units.bind(current, 0);
}

/** 텍스처의 원본을 닫은 뒤: 문맥을 되찾을 때 Phaser가 닫힌 원본을 올리지 않고 빈 텍스처를 만들게 한다. */
function forgetPixels(texture: Phaser.Textures.Texture) {
  const glTexture = texture.source[0]?.glTexture;
  if (glTexture) glTexture.pixels = null;
}

interface Strip {
  /** 그림 안 첫 줄과 끝 줄(끝은 들지 않음) */
  y0: number;
  y1: number;
  bitmap: BackdropSource | null;
}

export class MapBackdrop {
  /** 띠 그림들(위에서 아래로). 다 올리기 전에는 비어 있다. */
  images: Phaser.GameObjects.Image[] = [];
  /** 그림 격자(다 깔았을 때) */
  grid: BackdropGrid | null = null;
  private source: BackdropSource | null = null;
  private strips: Strip[] = [];
  private uploading: { id: MapId; area: BackdropArea; next: number; started: number; gen: number; fade: boolean; pad: { x: number; y: number } } | null = null;
  private mapId: MapId | null = null;
  /** 시간대 그림(phases)이면 지금 시간대, 텍스처 이름 세대(바꿔 낄 때마다 늘림), 겹쳐 바꾸는 중인 옛 그림 */
  private phase: DayPhase | null = null;
  private gen = 0;
  private fading: { images: Phaser.GameObjects.Image[]; gen: number; strips: number; tween: Phaser.Tweens.Tween } | null = null;
  private area: BackdropArea | null = null;
  /** 원본을 닫았는지(문맥을 되찾으면 다시 읽어야 함) */
  private released = false;
  private epoch = 0;
  /** 화면을 돌린 작업장(Q/E, 2026-12-06): 그림은 회전 0에서 본 한 장이라 그때만 보인다(setShown). */
  private turnShown = true;
  /** 성능 확인용: 그림을 받기 시작한 횟수, 받고 풀기(비동기, ms), 띠 하나 올리기 가운데 가장 긴 것(ms), 띠 수, 읽은 그림 주소 */
  loads = 0;
  loadMs = 0;
  buildMs = 0;
  stripCount = 0;
  file: string | null = null;

  /** 큰 그림 위에 까는 넓은 그림 층(가운데가 투명해 둘레만 보임, 2026-12-07 낚시터 PC). 그 층 자신이면 null */
  private readonly under: MapBackdrop | null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
    /**
     * 그림을 다 깐 직후(그 맵에 있는 동안 한 번): 원본 그림(통째)과 그림 격자.
     * 원본 그림을 더 읽을 것이면 true를 돌려주고 다 읽은 뒤 releaseSource를 부른다. 아니면 바로 닫는다.
     */
    private readonly onReady?: (id: MapId, source: BackdropSource, grid: BackdropGrid) => boolean,
    /** 큰 그림 위 넓은 그림 층인지(큰 그림을 쓰는 PC에서만 깔림, needsFrame) */
    private readonly frameOnly = false,
  ) {
    // 넓은 그림 층은 큰 그림 위(가운데가 투명한 -frame 그림, MapBackdropArt.wide). 바닥(DEPTH_GROUND)보다는 아래다.
    this.under = frameOnly ? null : new MapBackdrop(scene, depth + 0.5, undefined, true);
    const renderer = scene.game.renderer;
    // 넓은 그림 층은 큰 그림 층이 다시 읽을 때 같이 다시 읽는다(reload → hide·show).
    if (!frameOnly && renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
      const restore = () => this.reload();
      renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, restore);
      scene.events.once(Phaser.Scenes.Events.DESTROY, () => renderer.off(Phaser.Renderer.Events.RESTORE_WEBGL, restore));
    }
  }

  /** 띠 텍스처 이름. 넓은 그림 층은 따로 붙인다(같은 세대 번호라 이름이 겹치면 그 층이 큰 그림 띠를 그대로 써 버림, 2026-12-07 코드 세션 27). */
  private texKey(id: MapId, strip: number, gen = 0) {
    return keyOf(this.frameOnly ? `${id}-frame` : id, strip, gen);
  }

  /** 그림이 다 깔려 있는지(확인용) */
  get shown() {
    return this.grid !== null;
  }

  /** 깔린 그림 전부(위 넓은 그림 층 포함): 화면을 돌리는 동안 함께 옮긴다. */
  get allImages(): Phaser.GameObjects.Image[] {
    return [...this.images, ...(this.under?.images ?? [])];
  }

  /** 확인용: 위 넓은 그림 층(없으면 null) */
  get frameLayer() {
    return this.under;
  }

  /**
   * 맵에 들어갈 때. 그 맵 그림이 없으면 내려놓는다. 그림 가운데를 area 가운데에 두고 area를 덮게 키운다(맵 크기는 정해져 있어 한 번만 맞춤).
   * 그림을 받고 풀기는 메인 스레드 밖이고, 띠로 자른 뒤 step이 한 프레임에 한 띠씩 올린다.
   */
  show(id: MapId, area: BackdropArea, phase: DayPhase = 'morning') {
    const art = MAP_BACKDROPS[id];
    if (!art || (this.frameOnly && !needsFrame(this.scene, art))) {
      this.hide();
      return;
    }
    if (id === this.mapId) return;
    this.hide();
    this.mapId = id;
    this.area = area;
    this.phase = art.phases ? phase : null;
    this.load(id, area, false);
    // 넓은 그림 층은 이 층을 내려놓은(hide) 뒤에 깐다: 먼저 깔면 이 층 hide가 그 층까지 내려놓아 읽지 않는다(2026-12-07 코드 세션 27).
    this.under?.show(id, area, phase);
  }

  /** 시간대가 바뀌었을 때(GameScene.setDayPhase): 시간대 그림이 있는 맵이면 새 그림을 읽어 겹쳐 바꾼다. 매 프레임 일은 띠 올리기와 겹치기 동안뿐이다. */
  setPhase(phase: DayPhase) {
    const id = this.mapId;
    const area = this.area;
    if (!id || !area || !MAP_BACKDROPS[id]?.phases || phase === this.phase) return;
    this.phase = phase;
    // 아직 첫 그림을 읽거나 올리는 중이면 처음부터 새 시간대 그림으로 다시 읽는다.
    if (!this.grid) {
      this.dropPending();
      this.load(id, area, false);
      return;
    }
    this.dropPending();
    this.load(id, area, true);
  }

  /** 읽거나 올리는 중인 그림을 버린다(깔아 둔 그림은 둔다). */
  private dropPending() {
    this.epoch++;
    const up = this.uploading;
    if (!up) return;
    for (let i = 0; i < this.strips.length; i++) if (this.scene.textures.exists(this.texKey(up.id, i, up.gen))) this.scene.textures.remove(this.texKey(up.id, i, up.gen));
    // 올리던 띠와 그 원본을 닫고, 겹쳐 바꾸던 중이면 깔아 둔 그림의 띠 목록으로 되돌린다.
    closeAll(this.source, this.strips);
    this.source = null;
    this.strips = up.fade ? this.liveStrips : [];
    this.liveStrips = [];
    this.uploading = null;
  }

  /** 깔아 둔 그림의 띠 수(겹쳐 바꾸는 동안 새 띠 목록과 따로 둠) */
  private liveStrips: Strip[] = [];

  private load(id: MapId, area: BackdropArea, fade: boolean) {
    const art = MAP_BACKDROPS[id]!;
    const epoch = ++this.epoch;
    const started = performance.now();
    this.loads++;
    // 큰 그림(4K)은 넓히지 않는다: 넓은 그림은 그 위 층(frameOnly)이 가운데를 비운 -frame 그림으로 따로 깐다.
    const large = !this.frameOnly && !art.phases && art.large !== undefined && useLarge(this.scene, art.large);
    const wide = art.wide && useWide() && !large ? art.wide : null;
    const pad = wide ?? { x: 0, y: 0 };
    const base = art.phases && this.phase ? art.phases[this.phase].file : art.file;
    const file = large ? art.large!.file : wide ? base.replace(/\.webp$/, this.frameOnly ? '-frame.webp' : '-wide.webp') : base;
    this.file = file;
    const gen = ++this.gen;
    decodeBackdrop(assetUrl(file))
      .then(async (source) => {
        const strips = await cutStrips(source);
        if (epoch !== this.epoch) {
          closeAll(source, strips);
          return;
        }
        if (fade) {
          // 겹쳐 바꿀 때는 깔아 둔 그림의 원본은 이미 닫았다. 새 원본을 받는다.
          this.liveStrips = this.strips;
          this.releaseSource();
        }
        this.source = source;
        this.strips = strips;
        this.stripCount = strips.length;
        this.loadMs = performance.now() - started;
        this.uploading = { id, area, next: 0, started: performance.now(), gen, fade, pad };
      })
      .catch(() => {
        // 못 읽으면 maps.ts background 단색 그대로(겹쳐 바꿀 때는 옛 그림 그대로). 다시 들어오면 다시 읽는다.
        if (epoch === this.epoch && !fade) this.mapId = null;
      });
  }

  /**
   * 매 프레임(GameScene update): 올릴 띠가 있으면 하나 올린다. 마지막 띠를 올리면 띠 그림을 만들어 한꺼번에 보인다.
   * 넓은 그림 층은 이 층 띠를 다 올린 뒤에 올린다(한 프레임에 띠 하나).
   */
  step() {
    const up = this.uploading;
    if (!up) {
      this.under?.step();
      return;
    }
    const started = performance.now();
    const textures = this.scene.textures;
    const strip = this.strips[up.next];
    const key = this.texKey(up.id, up.next, up.gen);
    if (!textures.exists(key) && strip.bitmap) {
      const texture = textures.addImage(key, strip.bitmap as HTMLImageElement);
      // 띠 원본은 올리자마자 닫는다(ImageBitmap일 때).
      if (texture && typeof ImageBitmap !== 'undefined' && strip.bitmap instanceof ImageBitmap) {
        forgetPixels(texture);
        strip.bitmap.close();
        strip.bitmap = null;
        this.released = true;
      }
    }
    up.next++;
    this.buildMs = Math.max(this.buildMs, performance.now() - started);
    if (up.next < this.strips.length) return;
    this.uploading = null;
    this.build(up.id, up.area, up.gen, up.fade, up.pad);
  }

  /** 띠 그림을 깐다. pad는 넓은 그림 안 원래 그림의 자리(원래 그림이면 0): 원래 그림이 area를 덮게 맞추고 둘레는 그 밖으로 나간다. */
  private build(id: MapId, area: BackdropArea, gen: number, fade: boolean, pad: { x: number; y: number }) {
    const source = this.source!;
    const coreW = source.width - pad.x * 2;
    const coreH = source.height - pad.y * 2;
    const scale = Math.max(area.width / coreW, area.height / coreH);
    const left = area.x + area.width / 2 - (coreW * scale) / 2 - pad.x * scale;
    const top = area.y + area.height / 2 - (coreH * scale) / 2 - pad.y * scale;
    const old = fade ? { images: this.images, gen: this.shownGen, strips: this.liveStrips.length } : null;
    this.finishFade();
    this.images = this.strips.map((strip, i) =>
      this.scene.add
        .image(left, top + strip.y0 * scale, this.texKey(id, i, gen))
        .setOrigin(0, 0)
        .setScale(scale)
        .setDepth(this.depth)
        .setVisible(this.turnShown)
        .setAlpha(old ? 0 : 1),
    );
    this.shownGen = gen;
    this.liveStrips = [];
    this.grid = { left, top, scale, width: source.width, height: source.height, pad };
    this.applyFilter();
    const art = MAP_BACKDROPS[id]!;
    if (!this.frameOnly) this.scene.cameras.main.setBackgroundColor(art.phases && this.phase ? art.phases[this.phase].edge : art.edge);
    if (old) {
      // 새 그림을 옛 그림 위에 투명하게 놓고 FADE_MS 동안 진하게 한 뒤 옛 그림을 지운다(겹치는 동안만 배경을 두 번 그림).
      const tween = this.scene.tweens.add({ targets: this.images, alpha: 1, duration: FADE_MS, onComplete: () => this.finishFade() });
      this.fading = { ...old, tween };
    }
    const keep = this.onReady?.(id, source, this.grid) ?? false;
    if (!keep) this.releaseSource();
  }

  /** 지금 깔린 그림의 텍스처 세대 */
  private shownGen = 0;

  /** 겹쳐 바꾸기를 끝낸다: 옛 그림과 그 텍스처를 지우고 새 그림을 다 보이게 한다. */
  private finishFade() {
    const fading = this.fading;
    if (!fading) return;
    this.fading = null;
    fading.tween.remove();
    for (const image of fading.images) image.destroy();
    for (const image of this.images) image.setAlpha(1);
    const id = this.mapId;
    if (id) for (let i = 0; i < fading.strips; i++) if (this.scene.textures.exists(this.texKey(id, i, fading.gen))) this.scene.textures.remove(this.texKey(id, i, fading.gen));
  }

  /** 회전이 바뀌어도 그대로 보이는 그림인지(시작마을) */
  turnFree(id: MapId) {
    return MAP_BACKDROPS[id]?.turnFree === true;
  }

  /** 그림을 보일지(화면 회전 0일 때만). 숨겨도 텍스처는 그대로 둔다. */
  setShown(on: boolean) {
    this.under?.setShown(on);
    this.turnShown = on;
    for (const image of this.images) image.setVisible(on);
    for (const image of this.fading?.images ?? []) image.setVisible(on);
  }

  /** 화면 배율이 바뀌었을 때와 그림을 깔 때: 거르기를 맞춘다(setBackdropFilter). */
  applyFilter() {
    this.under?.applyFilter();
    const grid = this.grid;
    if (!grid) return;
    const zoom = this.scene.cameras.main.zoom;
    for (const image of [...this.images, ...(this.fading?.images ?? [])]) setBackdropFilter(image.texture, zoom * grid.scale);
  }

  /** 통째 원본 그림(ImageBitmap)을 닫는다: 텍스처는 띠로 이미 GPU에 올라가 있다(큰 그림이면 약 33MB를 아낌). */
  releaseSource() {
    const source = this.source;
    if (typeof ImageBitmap === 'undefined' || !(source instanceof ImageBitmap)) return;
    source.close();
    this.source = null;
  }

  /** WebGL 문맥을 되찾았을 때: 원본을 닫아 빈 텍스처가 된 그림을 다시 읽는다. */
  private reload() {
    if (!this.released || !this.mapId || !this.area) return;
    const id = this.mapId;
    const area = this.area;
    const phase = this.phase ?? undefined;
    this.hide();
    this.show(id, area, phase);
  }

  /** 맵을 떠날 때: 그림을 지우고 텍스처를 GPU에서 내려놓는다. 읽거나 올리는 중이면 버린다. */
  hide() {
    this.under?.hide();
    this.epoch++;
    this.finishFade();
    for (const image of this.images) image.destroy();
    this.images = [];
    this.grid = null;
    if (this.mapId) {
      const gens = new Set([this.shownGen, this.uploading?.gen ?? this.shownGen]);
      for (const gen of gens) {
        for (let i = 0; i < Math.max(this.strips.length, this.liveStrips.length); i++) {
          const key = this.texKey(this.mapId, i, gen);
          if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
        }
      }
    }
    closeAll(null, this.liveStrips);
    this.liveStrips = [];
    this.phase = null;
    closeAll(this.source, this.strips);
    this.source = null;
    this.strips = [];
    this.uploading = null;
    this.released = false;
    this.mapId = null;
    this.area = null;
  }
}

/** 그림을 가로 띠로 자른다(ImageBitmap이면 위아래가 뒤집혀 있어 아래쪽부터 자름). <img>면 띠 없이 한 장이다. */
async function cutStrips(source: BackdropSource): Promise<Strip[]> {
  const { width, height } = source;
  if (typeof ImageBitmap === 'undefined' || !(source instanceof ImageBitmap)) return [{ y0: 0, y1: height, bitmap: source }];
  const rows = Math.max(1, Math.floor(STRIP_PIXELS / width));
  const count = Math.ceil(height / rows);
  const strips: Strip[] = [];
  for (let i = 0; i < count; i++) {
    const y0 = i * rows;
    const y1 = Math.min(height, (i + 1) * rows + STRIP_OVERLAP);
    strips.push({ y0, y1, bitmap: null });
  }
  await Promise.all(
    strips.map(async (strip) => {
      strip.bitmap = await createImageBitmap(source, 0, height - strip.y1, width, strip.y1 - strip.y0);
    }),
  );
  return strips;
}

function closeAll(source: BackdropSource | null, strips: Strip[]) {
  const isBitmap = (b: BackdropSource | null): b is ImageBitmap => typeof ImageBitmap !== 'undefined' && b instanceof ImageBitmap;
  for (const strip of strips) if (isBitmap(strip.bitmap)) strip.bitmap.close();
  if (isBitmap(source)) source.close();
}
