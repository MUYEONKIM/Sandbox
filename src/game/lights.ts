import Phaser from 'phaser';
import { BLOCK_HEIGHT, TILE_W } from '../config';
import { asLight } from '../art/lightTexture';
import { groundPoint, sprite } from '../art/sprites';
import { skipOutside } from './blockChunks';
import { BLOCKS } from '../blocks';
import { ensureGlowTexture, ensureLookTexture, FIXED_LIGHTS, GLOW_LOOKS, GLOW_TEXTURE, LIGHT_BLOCKS, type FixedLight, type GlowLook, type GlowLookId } from '../art/glow';
import { keepDepth, projectView, tileCenter, viewRect } from '../iso';
import { CEIL_Z } from '../config';
import { ROOM_LIGHTS } from '../roomDecor';
import { LIGHT_TONES, USE_LIGHTS } from '../roomUse';
import { MORE_LIGHTS, MORE_TONES } from '../roomMore';
import type { DayPhase } from './daylight';

/**
 * 바깥 맵의 등과 조명 빛(2026-11-16 사용자 "가로등 장식품은 많이 있는데 빛이 나지 않는다", 설계 lantern-glow.md 7장).
 * - 고정 등(작업장·농장 등 기둥, 벌목장 모닥불): 맵에 들어올 때 웅덩이와 빛무리를 한 번 놓는다. 빛무리는 밤 덮개 위다.
 * - 플레이어 조명(조명 블록과 가구 조명): 화면(여백 64px) 안에서 화면 가운데에 가까운 30개까지만 켠다(사용자가 정함).
 *   빛 블록을 놓거나 치울 때, 블록 덩어리(BlockChunks)가 화면을 다시 볼 때, 맵에 들어올 때만 고른다. 이미지 30쌍을 다시 쓴다.
 *   빛무리는 그 조명 바로 위 깊이라 앞의 나무·건물·블록에 가려지고, 웅덩이는 바닥(z = 0)에 놓인 것만 서로 2칸 밖일 때 둔다.
 * - 깜빡임: 맵에 타이머 하나(0.1초)가 빛마다 위상만 다르게 4계단으로 진하기를 바꾼다(사용자 "등까지 살짝").
 * - 시간대: 아침 0, 노을 0.55, 저녁 1, 새벽 0.65. 바뀔 때 숫자 하나를 2.5초 동안 옮기고, 아침이면 숨기고 타이머를 멈춘다.
 * 켜는 맵: 바깥이고 전쟁터(dark)가 아니고 분위기 색(mood)이 없는 맵. 건물 안은 켜지 않는다.
 */

/** 플레이어 조명을 켜는 최대 수 */
export const MAX_PLAYER_LIGHTS = 30;
/** 바닥 웅덩이끼리 이 거리(칸, 8방위) 안이면 먼저 고른 하나만 둔다(가산이 겹쳐 하얗게 타지 않게). */
const POOL_GAP = 2;
/** 화면 밖 이만큼(월드 px)까지는 켠다. */
const MARGIN = 64;
const TICK_MS = 100;
const FADE_MS = 2500;
/** 바닥 웅덩이 깊이: 바닥 그림(0.6) 위, 블록·소품·사람 아래, 밤 덮개 아래 */
const DEPTH_POOL = 0.7;
/** 플레이어 조명 웅덩이는 조금 옅게(시안과 같음) */
const PLAYER_POOL_ALPHA = 0.8;
const STRENGTH: Record<DayPhase, number> = { morning: 0, sunset: 0.55, evening: 1, dawn: 0.65 };
/**
 * 건물 안에서 켠 등의 빛 진하기(2026-11-27 room-rules.md 6절). 실내는 늘 밝아 시간대를 따르지 않고 늘 이 값이다.
 * 밝은 바닥 위라 옅게 보인다. 사용자가 견본을 보고 진하기를 정한다(코드 세션 5가 정한 첫 값).
 */
export const INDOOR_STRENGTH = 0.6;

interface Lit {
  look: GlowLook;
  /** 깜빡임 위상(0~1). 칸과 높이로 정해 등마다 같은 때에 깜빡이지 않는다. */
  phase: number;
  pool: Phaser.GameObjects.Image | null;
  halo: Phaser.GameObjects.Image;
  /** 웅덩이 진하기 배율 */
  poolAlpha: number;
  /** 지난번 깜빡임 계단(0~3). 바뀔 때만 알파를 고친다. */
  level: number;
  /** 늘 같은 진하기(모험 맵 등불). 없으면 시간대 진하기를 따른다. */
  fixedStrength?: number;
  /** 켜고 끄는 고정 등이 지금 켜진 만큼(0~1). 없으면 늘 켜져 있다(setPower). */
  power?: number;
}

/** 고정 등이 달린 물건(FIXED_LIGHTS의 이름과 칸). at과 off는 Lights.enter */
export interface LitProp {
  sprite: string;
  x: number;
  y: number;
  w?: number;
  d?: number;
  lift?: number;
  at?: () => { x: number; y: number } | null;
  off?: boolean;
  /** 웅덩이를 밤 덮개 위에 깐다: 바닥보다 앞에 그리는 다리 상판을 비춘다 */
  over?: boolean;
}

/** 늘 켠 고정 빛 하나의 손잡이(Lights.addSteady) */
export interface SteadyLight {
  /** 진하기를 바꾼다. 다음 깜빡임 타이머(0.1초)에 반영된다. */
  setStrength(value: number): void;
  /** 빛 자리를 옮긴다(화면을 돌린 뒤 같은 칸을 따라가게, 2026-12-25 대장간 화로). */
  moveTo(at: { x: number; y: number }): void;
}

/** 밤 덮개에 구멍을 낼 등 자리: 바닥 점과 크기(횃불 구멍의 6분의 몇) */
export interface LightHole {
  x: number;
  y: number;
  sixths: number;
}

/** 등 빛 크기(웅덩이)로 정한 구멍 크기: 횃불(웅덩이 72)과 같으면 6, 작은 등은 3(제가 정한 것, 3~7) */
function holeSixths(look: GlowLook) {
  return look.holeSize ?? Math.min(7, Math.max(3, Math.round((look.pool / GLOW_LOOKS.torch.pool) * 6)));
}

/** 켜진 만큼 줄인 구멍 크기. 거의 꺼졌으면 0(구멍 없음) */
function litSixths({ look, power = 1 }: Lit) {
  if (power === 1) return holeSixths(look);
  return power < 0.15 ? 0 : Math.max(2, Math.round(holeSixths(look) * power));
}

interface PlayerLight {
  key: string;
  look: GlowLookId;
  x: number;
  y: number;
  z: number;
  /** 그 조명 그림의 깊이. 빛무리는 바로 위에 둔다. */
  depth: number;
  /** 빛 색(등 종류로 정함, 2026-11-27). 없으면 빛 그림 그대로(주황) */
  tint: number | null;
  /** 웅덩이 가운데(px, py)와 빛무리 가운데(hx, hy). 놓을 때 한 번 셈한다. */
  px: number;
  py: number;
  hx: number;
  hy: number;
}

/**
 * 플레이어 조명의 빛 자리. 보통은 칸 가운데 위로 head만큼 올린 곳이다.
 * 맵 소품 그림을 블록으로 놓은 것(가로등)은 블록이 그림 발끝을 칸 가운데에 두고(GameScene.dressBlock) 소품은 그림 아래를 칸 앞
 * 꼭짓점에 두어(showBuilding) 자리가 다르므로, 소품으로 놓을 때의 빛 자리와 그림 발끝의 차이를 그대로 써서 등 머리에 맞춘다.
 */
function lightSpot(id: string, look: GlowLook, x: number, y: number, lift: number, land: number) {
  const c = tileCenter(x, y);
  const art = (BLOCKS as Record<string, { art: { kind: string; sprite?: string } }>)[id]?.art;
  const fixed = art?.kind === 'sprite' && art.sprite ? FIXED_LIGHTS[art.sprite]?.[0] : undefined;
  if (!fixed || !art?.sprite) return { px: c.x, py: c.y - land, hx: c.x, hy: c.y - lift - look.head };
  const name = art.sprite as Parameters<typeof sprite>[0];
  const image = sprite(name);
  const foot = groundPoint(name);
  // 그림 안 자리 차이라 화면 회전과 상관없이 회전 0 투영으로 센다(그림은 한 시점뿐).
  const footX = projectView(0, 1).x - Math.floor((image.width - TILE_W) / 2) + foot.x;
  const footY = projectView(1, 1).y;
  const ground = projectView(fixed.gx, fixed.gy);
  const dx = ground.x - footX;
  const dy = ground.y - footY;
  return { px: c.x + dx, py: c.y + dy - land, hx: c.x + dx, hy: c.y - lift + dy - look.head };
}

interface Slot extends Lit {
  key: string | null;
  poolOn: boolean;
}

/** 고정 등 빛의 땅 점: 소품 칸 사각형(x, y, w, d)의 보기 사각형 왼쪽 위에서 그림 안 빛 자리만큼. 회전 0이면 gridToWorld(x + gx, y + gy)다. lift는 그 칸의 땅 높이(언덕 맵) */
function fixedGround(x: number, y: number, w: number, d: number, spot: FixedLight, lift = 0) {
  const v = viewRect(x, y, w, d);
  const p = projectView(v.x0 + spot.gx, v.y0 + spot.gy);
  p.y -= lift;
  return p;
}

/** 지금 방향에서 끄는 빛을 치워 두는 자리(화면 밖) */
const FAR = { x: -1e6, y: -1e6 };

const phaseOf = (x: number, y: number, z: number) => ((x * 73 + y * 151 + z * 37) % 100) / 100;

export class Lights {
  private enabled = false;
  /** 건물 안: 플레이어 조명만 늘 같은 진하기로 켠다. */
  private indoor = false;
  private strength = 0;
  private target = 0;
  /** 빛 진하기를 마지막으로 그린 값. 바뀌면 모든 빛의 알파를 다시 쓴다. */
  private drawnStrength = -1;
  private fade: Phaser.Tweens.Tween | null = null;
  private readonly fixed: Lit[] = [];
  /** 고정 등마다 놓인 소품 칸 사각형과 그림 안 빛 자리(화면을 돌리면 다시 셈) */
  private readonly fixedAt: { x: number; y: number; w: number; d: number; spot: FixedLight; lift: number; at?: () => { x: number; y: number } | null }[] = [];
  /** 지난번에 고른 플레이어 조명(구멍을 다시 만들 때) */
  private chosen: readonly PlayerLight[] = [];
  /**
   * 밤 덮개에 구멍을 낼 등(2026-12-02 사용자 "횃불보다는 덜 밝게. 횃불의 0.7정도로는 빛나는 장식품들은 빛이 나야 한다"): 고정 등과 고른 플레이어 조명.
   * 등을 고를 때만 다시 만들고 holesVersion을 올린다(Daylight가 바뀐 때만 다시 그림).
   */
  readonly holes: LightHole[] = [];
  holesVersion = 0;
  private readonly fixedHoles: LightHole[] = [];
  /**
   * 모험 맵 등불 빛(2026-11-24, 디자인 adv-lights.md 8절 4번): 진하기가 지역마다 늘 같고(시간대를 따르지 않아 아침에도 켬),
   * 지옥(분위기 색) 맵에서도 켠다. enter의 enabled와 상관없다. 깜빡임은 같은 타이머가 한다.
   */
  private readonly adventure: Lit[] = [];
  private readonly blocks = new Map<string, PlayerLight>();
  /** 플레이어 조명용으로 만들어 둔 이미지(최대 30쌍). key는 지금 맡은 조명, poolOn은 웅덩이를 둘지 */
  private readonly slots: Slot[] = [];
  private readonly view = new Phaser.Geom.Rectangle(0, 0, 0, 0);
  private hasView = false;
  private chooseQueued = false;
  private readonly timer: Phaser.Time.TimerEvent;
  /** 고르기 횟수와 깜빡임 타이머가 돈 횟수(성능 확인용) */
  chooses = 0;
  ticks = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    /** 고정 등 빛무리 깊이(밤 덮개 바로 위) */
    private readonly haloDepth: number,
    phase: DayPhase,
  ) {
    this.strength = this.target = STRENGTH[phase];
    this.timer = scene.time.addEvent({ delay: TICK_MS, loop: true, paused: true, callback: () => this.tick() });
  }

  /**
   * 맵에 들어올 때. enabled가 아니면(전쟁터, 분위기 맵) 아무것도 놓지 않는다. props는 그 맵의 건물·소품 목록이다.
   * indoor면 건물 안이다: 플레이어가 놓은 등만 늘 같은 진하기(INDOOR_STRENGTH)로 켠다.
   */
  enter(
    enabled: boolean,
    /** at이 있으면 빛의 땅 점(월드 픽셀)을 그 함수가 준다: 방향마다 자리가 다른 빛(농장 바깥 건물의 창). null이면 그 방향에서는 끈다. */
    /** off면 꺼진 채로 놓는다(setPower로 켠다). */
    props: readonly LitProp[],
    indoor = false,
  ) {
    this.clear();
    this.enabled = enabled;
    this.indoor = indoor;
    if (!enabled) return;
    this.add(props);
  }

  /** 고정 등을 더 놓는다(맵에 들어온 뒤에 서는 것도). 시간대를 따르고, 화면을 돌리면 함께 옮긴다. */
  add(props: readonly LitProp[]) {
    if (!this.enabled) return;
    for (const { sprite, x, y, w = 1, d = 1, lift = 0, at, off, over } of props) {
      const spots = FIXED_LIGHTS[sprite];
      if (!spots) continue;
      ensureGlowTexture(this.scene);
      spots.forEach((spot, i) => {
        const look: GlowLook = GLOW_LOOKS[spot.look];
        const ground = at ? (at() ?? FAR) : fixedGround(x, y, w, d, spot, lift);
        // 웅덩이 진하기(GlowLook.soft)가 0이면 웅덩이를 두지 않고, hole이 false면 밤 덮개에 구멍도 내지 않는다.
        const soft: number = look.soft ?? 1;
        const pool = soft > 0 ? this.image(`pool:${spot.look}`, ground.x, ground.y, over ? this.haloDepth : DEPTH_POOL) : null;
        const halo = this.image(`halo:${spot.look}`, ground.x, ground.y - look.head, this.haloDepth);
        this.fixed.push({ look, phase: phaseOf(x, y, i), pool, halo, poolAlpha: soft, level: -1, ...(off && { power: 0 }) });
        this.fixedAt.push({ x, y, w, d, spot, lift, at });
        if (ground !== FAR && look.hole !== false && !off) this.fixedHoles.push({ x: ground.x, y: ground.y, sixths: holeSixths(look) });
      });
    }
    this.setHoles([]);
    this.queueChoose();
    this.refresh();
  }

  /**
   * 모험 맵 등불 빛을 놓는다(맵에 들어올 때 enter 뒤에). key는 그 지역 빛 텍스처 이름, look은 빛 값, spots는 칸 [x, y, 뒤집기],
   * pool·halo는 칸 가운데에서 웅덩이·빛무리까지(뒤집으면 x 부호를 바꿈), haloDepth는 빛무리 깊이. 만든 이미지와 칸을 돌려준다(화면 밖 덩어리에 넣음).
   */
  addAdventureLamps(
    key: string,
    look: { color: number; pool: number; halo: number; flicker: number; fire: boolean; strength: number },
    spots: readonly (readonly [number, number, number])[],
    at: { px: number; py: number; hx: number; hy: number },
    haloDepth: number,
  ) {
    ensureLookTexture(this.scene, key, look);
    const glow: GlowLook = { color: look.color, pool: look.pool, halo: look.halo, head: 0, flicker: look.flicker, fire: look.fire };
    const made: { image: Phaser.GameObjects.Image; x: number; y: number }[] = [];
    for (const [x, y, flip] of spots) {
      const c = tileCenter(x, y);
      const sign = flip ? -1 : 1;
      const pool = asLight(this.scene.add.image(c.x + sign * at.px, c.y + at.py, key, 'pool')).setDepth(DEPTH_POOL);
      const halo = asLight(this.scene.add.image(c.x + sign * at.hx, c.y + at.hy, key, 'halo')).setDepth(haloDepth);
      this.adventure.push({ look: glow, phase: phaseOf(x, y, 0), pool, halo, poolAlpha: 1, level: -1, fixedStrength: look.strength });
      made.push({ image: pool, x, y }, { image: halo, x, y });
    }
    this.refresh();
    return made;
  }

  /**
   * 늘 켠 고정 빛(캠프파이어 맵, 2026-11-28 디자인 camp-map.json "고정 빛은 늘 세기 1"): 건물 안 맵이어도, 아침이어도 켠다.
   * 빛 그림은 key 이름으로 따로 만든다(모든 맵이 쓰는 빛 그림 한 장을 키우지 않으려고). at은 빛 자리 땅 점(월드 좌표), 빛무리는 head만큼 위다.
   * 진하기를 바꿀 손잡이를 돌려준다(장작을 넣으면 1.35배에서 천천히 1로).
   */
  addSteady(key: string, look: GlowLook, at: { x: number; y: number }, strength = 1): SteadyLight {
    ensureLookTexture(this.scene, key, look);
    const pool = asLight(this.scene.add.image(at.x, at.y, key, 'pool')).setDepth(DEPTH_POOL);
    const halo = asLight(this.scene.add.image(at.x, at.y - look.head, key, 'halo')).setDepth(this.haloDepth);
    const lit: Lit = { look, phase: phaseOf(Math.round(at.x), Math.round(at.y), 0), pool, halo, poolAlpha: 1, level: -1, fixedStrength: strength };
    this.adventure.push(lit);
    this.refresh();
    return {
      setStrength: (value: number) => {
        if (lit.fixedStrength === value) return;
        lit.fixedStrength = value;
        lit.level = -1;
      },
      moveTo: (to: { x: number; y: number }) => {
        pool.setPosition(to.x, to.y);
        halo.setPosition(to.x, to.y - look.head);
      },
    };
  }

  /**
   * 화면을 돌린 뒤(작업장 Q/E, 2026-12-06): 고정 등(길가 등 기둥, 모닥불)의 빛 자리를 지금 보기로 다시 놓는다.
   * 소품 그림은 방향마다 같은 그림이라 빛도 보기 칸에서 같은 자리다(fixedGround).
   */
  relayout() {
    if (!this.fixedAt.length) return;
    this.fixedHoles.length = 0;
    this.fixedAt.forEach(({ x, y, w, d, spot, lift, at }, i) => {
      const lit = this.fixed[i];
      const ground = at ? (at() ?? FAR) : fixedGround(x, y, w, d, spot, lift);
      lit.pool?.setPosition(ground.x, ground.y);
      lit.halo.setPosition(ground.x, ground.y - lit.look.head);
      const sixths = litSixths(lit);
      if (ground !== FAR && lit.look.hole !== false && sixths) this.fixedHoles.push({ x: ground.x, y: ground.y, sixths });
    });
    // 새 자리는 다음에 화면을 다시 볼 때(setView) 가린다.
    this.skipFixed(true);
    this.setHoles(this.chosen);
  }

  /**
   * 꺼진 채 놓은 고정 등(enter의 off)을 켜고 끈다. power는 0~1이고 빛은 다음 깜빡임 타이머(0.1초)에 바뀐다.
   * 밤 덮개의 구멍은 크기 계단이 달라질 때만 다시 만든다.
   */
  setPower(x: number, y: number, power: number) {
    let changed = false;
    this.fixedAt.forEach((at, i) => {
      if (at.x !== x || at.y !== y) return;
      const lit = this.fixed[i];
      const before = litSixths(lit);
      lit.power = power;
      lit.level = -1;
      if (litSixths(lit) !== before) changed = true;
    });
    if (changed) this.pierce();
  }

  /** 밤 덮개의 구멍을 고정 등이 켜진 만큼으로 다시 만든다. */
  private pierce() {
    this.fixedHoles.length = 0;
    this.fixedAt.forEach(({ x: fx, y: fy, w, d, spot, lift, at }, i) => {
      const lit = this.fixed[i];
      const ground = at ? (at() ?? FAR) : fixedGround(fx, fy, w, d, spot, lift);
      const sixths = litSixths(lit);
      if (ground !== FAR && lit.look.hole !== false && sixths) this.fixedHoles.push({ x: ground.x, y: ground.y, sixths });
    });
    this.setHoles(this.chosen);
  }

  /** 고정 등을 자리마다 켠 만큼(0~1)으로 바꾼다(번화가의 저녁 6시). 밤 덮개의 구멍은 바뀐 것이 있을 때 한 번만 다시 만든다. */
  setPowers(of: (x: number, y: number) => number) {
    let changed = false;
    this.fixedAt.forEach(({ x, y }, i) => {
      const lit = this.fixed[i];
      const power = of(x, y);
      if ((lit.power ?? 1) === power) return;
      lit.power = power;
      lit.level = -1;
      changed = true;
    });
    if (changed) this.pierce();
  }

  /**
   * 고정 등 하나를 끈다(2026-12-13 시작마을 장식 지우기: 지운 가로등). (x, y)는 그 소품의 왼쪽 위 칸이다. 그 소품의 빛 이미지를 지우고 밤 덮개 구멍을 다시 만든다.
   * 지울 때만 부른다(매 프레임 비용 없음).
   */
  removeFixedAt(x: number, y: number) {
    let removed = false;
    for (let i = this.fixedAt.length - 1; i >= 0; i--) {
      if (this.fixedAt[i].x !== x || this.fixedAt[i].y !== y) continue;
      const lit = this.fixed[i];
      lit.pool?.destroy();
      lit.halo.destroy();
      this.fixed.splice(i, 1);
      this.fixedAt.splice(i, 1);
      removed = true;
    }
    if (!removed) return;
    this.fixedHoles.length = 0;
    this.fixedAt.forEach(({ x: fx, y: fy, w, d, spot, lift }) => {
      const ground = fixedGround(fx, fy, w, d, spot, lift);
      if ((GLOW_LOOKS[spot.look] as GlowLook).hole !== false) this.fixedHoles.push({ x: ground.x, y: ground.y, sixths: holeSixths(GLOW_LOOKS[spot.look]) });
    });
    this.setHoles(this.chosen);
    this.refresh();
  }

  /** 도는 애니메이션(turnMotion.ts): 고정 등 빛무리와 그 땅 점. 빛무리는 밤 덮개 위 깊이라 따로 옮긴다(웅덩이는 바닥과 같이 비틂). */
  turnParts(): { image: Phaser.GameObjects.Image; at: { x: number; y: number } }[] {
    return this.fixed.map((lit) => ({ image: lit.halo, at: { x: lit.halo.x, y: lit.halo.y + lit.look.head } }));
  }

  /** 맵을 떠날 때. 고정 등 이미지는 지우고 플레이어 조명 이미지는 숨겨 두었다가 다시 쓴다. */
  clear() {
    // 맵을 옮기면 옮기던 진하기(불을 켠 방의 건물 안으로 가기 등)를 끝 값으로 끝낸다(다음 맵에서 건물 안이 되지 않게).
    this.fade?.remove();
    this.fade = null;
    this.strength = this.target;
    this.fixedHoles.length = 0;
    this.fixedAt.length = 0;
    this.setHoles([]);
    for (const lit of [...this.fixed, ...this.adventure]) {
      lit.pool?.destroy();
      lit.halo.destroy();
    }
    this.fixed.length = 0;
    this.adventure.length = 0;
    this.blocks.clear();
    for (const slot of this.slots) {
      slot.key = null;
      slot.halo.setVisible(false);
      slot.pool?.setVisible(false);
    }
    this.enabled = false;
    this.timer.paused = true;
  }

  /**
   * 건물 안(늘 INDOOR_STRENGTH) ↔ 바깥처럼(시간대 진하기)을 바꾼다(2026-12-02 불을 끈 방). 바깥처럼으로 갈 때는 지금 보이는 진하기에서
   * 이어 받아 뒤이은 setPhase가 옮기고, 건물 안으로 갈 때는 fade면 2.5초 동안 INDOOR_STRENGTH로 옮긴 뒤 건물 안이 된다.
   */
  setIndoor(indoor: boolean, fade: boolean) {
    if (!this.enabled) return;
    this.fade?.remove();
    this.fade = null;
    if (!indoor) {
      if (this.indoor) this.strength = INDOOR_STRENGTH;
      this.indoor = false;
      this.refresh();
      return;
    }
    if (!fade || this.indoor) {
      this.indoor = true;
      this.strength = this.target;
      this.refresh();
      return;
    }
    const from = this.strength;
    this.fade = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: FADE_MS,
      onUpdate: (tween) => {
        this.strength = from + (INDOOR_STRENGTH - from) * tween.getValue()!;
      },
      onComplete: () => {
        this.fade = null;
        this.indoor = true;
        this.strength = this.target;
        this.refresh();
      },
    });
    this.refresh();
  }

  /** 시간대가 바뀌었다(Daylight). fade면 2.5초 동안 옮긴다. */
  setPhase(phase: DayPhase, fade: boolean) {
    this.target = STRENGTH[phase];
    this.fade?.remove();
    this.fade = null;
    if (!fade || this.target === this.strength) {
      this.strength = this.target;
      this.refresh();
      return;
    }
    const from = this.strength;
    this.fade = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: FADE_MS,
      onUpdate: (tween) => {
        this.strength = from + (this.target - from) * tween.getValue()!;
      },
      onComplete: () => {
        this.fade = null;
        this.strength = this.target;
        this.refresh();
      },
    });
    this.refresh();
  }

  /**
   * 빛 블록이 놓였다. 빛 블록이 아니면 아무것도 하지 않는다. depth는 그 블록 그림의 깊이, lift는 그 블록이 선 높이(아트 px,
   * 아래 것들의 윗면 합, 2026-11-24 장식품 위 장식품)다. 방 꾸미기 조명은 그림마다 빛무리 높이가 따로 있다(ROOM_LIGHTS).
   * ground는 그 칸의 땅 높이(언덕 맵)로, 바닥 웅덩이가 그 위에 놓인다. lift에는 이미 들어 있다.
   */
  addBlock(id: string, x: number, y: number, z: number, depth: number, lift = z * BLOCK_HEIGHT, ground = 0, as?: GlowLookId) {
    const use = USE_LIGHTS[id] ?? MORE_LIGHTS[id];
    const room = ROOM_LIGHTS[id] ?? use;
    const own = (room?.look as GlowLookId | undefined) ?? LIGHT_BLOCKS[id];
    // as: 맵이 그 자리의 빛 모양만 바꿀 때(언덕 맵의 꾸밈). 빛 블록이 아니면 as가 있어도 켜지 않는다.
    const look = own && as ? as : own;
    if (!look || !this.enabled) return;
    const key = `${x},${y},${z}`;
    const shape = room ? { ...GLOW_LOOKS[look], head: room.head } : GLOW_LOOKS[look];
    const tone = use && use.tone !== 'warm' ? (LIGHT_TONES[use.tone] ?? MORE_TONES[use.tone] ?? null) : null;
    this.blocks.set(key, { key, look, x, y, z, depth, tint: tone, ...lightSpot(id, shape, x, y, lift, ground) });
    this.queueChoose();
  }

  removeBlock(x: number, y: number, z: number) {
    if (this.blocks.delete(`${x},${y},${z}`)) this.queueChoose();
  }

  /** 블록 덩어리가 화면 범위를 다시 볼 때(카메라가 32px 넘게 움직였거나 화면 크기가 바뀜) 부른다. */
  setView(view: Phaser.Geom.Rectangle) {
    this.view.setTo(view.x, view.y, view.width, view.height);
    this.hasView = true;
    this.skipFixed();
    if (this.blocks.size || this.slots.some((slot) => slot.key)) this.choose();
  }

  /** 화면 밖 고정 등의 빛은 그리지 않는다(2026-12-26: 맵의 등 모두를 그려 주택가는 66장 가운데 50장이 화면 밖이었다). all이면 모두 그린다(화면을 돌리는 동안). */
  skipFixed(all = false) {
    const view = all ? null : this.view;
    for (const { halo, pool } of this.fixed) {
      skipOutside(halo, view);
      if (pool) skipOutside(pool, view);
    }
  }

  /** 지금 등 빛 진하기(켜지 않는 맵이면 0). 횃불 빛(torches.ts)이 같은 진하기를 쓴다. */
  get glow() {
    return this.enabled && !this.indoor ? this.strength : 0;
  }

  /** 플레이어 조명에 쓰는 진하기: 건물 안은 늘 같다. */
  private get playerStrength() {
    return this.indoor ? INDOOR_STRENGTH : this.strength;
  }

  /** 지금 켠 플레이어 조명 수(확인용) */
  get shownPlayerLights() {
    return this.slots.filter((slot) => slot.key && slot.halo.visible).length;
  }

  private image(frame: string, x: number, y: number, depth: number) {
    return asLight(this.scene.add.image(x, y, GLOW_TEXTURE, frame)).setDepth(depth).setVisible(false);
  }

  /** 빛 블록을 한꺼번에 많이 받을 때(맵에 들어와 블록을 읽을 때) 한 번만 고르게 다음 프레임으로 미룬다. */
  private queueChoose() {
    if (this.chooseQueued) return;
    this.chooseQueued = true;
    this.scene.time.delayedCall(0, () => {
      this.chooseQueued = false;
      if (this.enabled) this.choose();
    });
  }

  /** 화면 안 빛 블록 가운데 화면 가운데에서 가까운 30개를 슬롯에 나눈다. 계속 켜진 조명은 같은 슬롯을 쓴다. */
  private choose() {
    if (!this.enabled || !this.hasView) return;
    this.chooses++;
    const v = this.view;
    const cx = v.x + v.width / 2;
    const cy = v.y + v.height / 2;
    const inView: { light: PlayerLight; d: number }[] = [];
    for (const light of this.blocks.values()) {
      const c = tileCenter(light.x, light.y);
      if (c.x < v.x - MARGIN || c.x > v.right + MARGIN || c.y < v.y - MARGIN || c.y > v.bottom + MARGIN) continue;
      inView.push({ light, d: (c.x - cx) ** 2 + (c.y - cy) ** 2 });
    }
    inView.sort((a, b) => a.d - b.d);
    const chosen = inView.slice(0, MAX_PLAYER_LIGHTS).map((entry) => entry.light);
    const pooled = new Set<string>();
    const poolAt: PlayerLight[] = [];
    for (const light of chosen) {
      // 바닥에 놓인 것과 천장 등만 바닥 웅덩이를 둔다.
      if ((light.z !== 0 && light.z !== CEIL_Z) || !GLOW_LOOKS[light.look].pool) continue;
      if (poolAt.some((q) => Math.max(Math.abs(q.x - light.x), Math.abs(q.y - light.y)) <= POOL_GAP)) continue;
      poolAt.push(light);
      pooled.add(light.key);
    }

    const wanted = new Map(chosen.map((light) => [light.key, light]));
    // 계속 켜진 조명은 슬롯을 그대로 쓰고, 빠진 조명의 슬롯은 비운다.
    for (const slot of this.slots) {
      if (slot.key && !wanted.has(slot.key)) {
        slot.key = null;
        slot.halo.setVisible(false);
        slot.pool?.setVisible(false);
      }
    }
    const taken = new Set(this.slots.filter((slot) => slot.key).map((slot) => slot.key));
    for (const light of chosen) {
      let slot = taken.has(light.key) ? this.slots.find((s) => s.key === light.key) : undefined;
      if (!slot) {
        slot = this.slots.find((s) => !s.key) ?? this.newSlot();
        slot.key = light.key;
        slot.level = -1;
      }
      this.place(slot, light, pooled.has(light.key));
    }
    this.setHoles(chosen);
    this.refresh();
  }

  private setHoles(chosen: readonly PlayerLight[]) {
    this.chosen = chosen;
    this.holes.length = 0;
    this.holes.push(...this.fixedHoles);
    for (const light of chosen) this.holes.push({ x: light.px, y: light.py, sixths: holeSixths(GLOW_LOOKS[light.look]) });
    this.holesVersion++;
  }

  private newSlot() {
    ensureGlowTexture(this.scene);
    const halo = this.image('halo:lamp', 0, 0, 0);
    const pool = this.image('pool:lamp', 0, 0, DEPTH_POOL);
    const slot: Slot = { key: null, poolOn: false, look: GLOW_LOOKS.lamp, phase: 0, pool, halo, poolAlpha: PLAYER_POOL_ALPHA, level: -1 };
    this.slots.push(slot);
    return slot;
  }

  /** 슬롯 이미지를 그 조명 자리·모양·깊이로 옮긴다. 같으면 건드리지 않는다. */
  private place(slot: Slot, light: PlayerLight, withPool: boolean) {
    slot.look = GLOW_LOOKS[light.look];
    slot.phase = phaseOf(light.x, light.y, light.z);
    const haloFrame = `halo:${light.look}`;
    if (slot.halo.frame.name !== haloFrame) slot.halo.setFrame(haloFrame);
    if (slot.halo.x !== light.hx || slot.halo.y !== light.hy) slot.halo.setPosition(light.hx, light.hy);
    keepDepth(slot.halo, light.depth + 0.005);
    const pool = slot.pool!;
    if (light.tint === null) {
      if (slot.halo.isTinted) slot.halo.clearTint();
      if (pool.isTinted) pool.clearTint();
    } else if (slot.halo.tintTopLeft !== light.tint) {
      slot.halo.setTint(light.tint);
      pool.setTint(light.tint);
    }
    if (withPool) {
      const poolFrame = `pool:${light.look}`;
      if (pool.frame.name !== poolFrame) pool.setFrame(poolFrame);
      if (pool.x !== light.px || pool.y !== light.py) pool.setPosition(light.px, light.py);
    }
    slot.poolOn = withPool;
  }

  /** 켤지(진하기 > 0, 빛이 있음)에 따라 이미지를 보이고 타이머를 돌리거나 멈춘다. */
  private refresh() {
    const on = this.enabled && !this.indoor && (this.strength > 0 || this.target > 0);
    const byDay = this.enabled && !this.indoor && this.fixed.some((lit) => lit.look.day);
    for (const lit of this.fixed) {
      const shown = on || (byDay && !!lit.look.day);
      lit.halo.setVisible(shown);
      lit.pool?.setVisible(shown);
    }
    const playerOn = on || (this.enabled && this.indoor);
    for (const slot of this.slots) {
      const shown = playerOn && slot.key !== null;
      slot.halo.setVisible(shown);
      slot.pool?.setVisible(shown && slot.poolOn);
    }
    const any = byDay || (on && this.fixed.length > 0) || (playerOn && this.slots.some((slot) => slot.key));
    const adventure = this.adventure.length > 0;
    this.timer.paused = !(any || adventure);
    this.drawnStrength = -1;
    if (any || adventure) this.tick();
  }

  /** 0.1초마다: 빛마다 깜빡임 계단을 셈해 바뀐 것만 알파를 고친다. 진하기가 바뀌는 동안은 모두 고친다. */
  private tick() {
    this.ticks++;
    const t = this.scene.time.now / 1000;
    const all = this.drawnStrength !== this.strength;
    this.drawnStrength = this.strength;
    const update = (lit: Lit, strength = this.strength) => {
      const speed = lit.look.fire ? 1.5 : 0.5;
      const s = Math.sin((t * speed + lit.phase) * Math.PI * 2) * 0.5 + 0.5;
      const level = Math.round(s * 3);
      if (!all && level === lit.level) return;
      lit.level = level;
      const k = (lit.fixedStrength ?? strength) * (lit.power ?? 1) * (1 - (lit.look.flicker * level) / 3);
      lit.halo.setAlpha(k);
      lit.pool?.setAlpha(k * lit.poolAlpha);
    };
    if (this.enabled) for (const lit of this.fixed) update(lit, Math.max(this.strength, lit.look.day ?? 0));
    for (const lit of this.adventure) update(lit);
    if (this.enabled) for (const slot of this.slots) if (slot.key) update(slot, this.playerStrength);
  }
}
