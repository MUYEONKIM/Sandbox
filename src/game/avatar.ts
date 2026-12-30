import Phaser from 'phaser';
import { brightenBody } from '../art/moonlight';
import type { SpriteName } from '../art/sprites';
import { BASE_HP } from '../config';
import { depthOf, gridToWorld, keepDepth, stepDepth, viewDir } from '../iso';
import { WEAPONS, type WeaponId } from '../items';
import { ensureTorchTexture, TORCH_FLAME, TORCH_FRAME_MS, TORCH_GRIP, TORCH_ORDER, TORCH_TEXTURE } from '../art/torch';
import {
  GOLD_BRIGHT_MS,
  GOLD_BRIGHT_ORDER,
  GOLD_HELD,
  GOLD_HELD_COLS,
  GOLD_HELD_SIZE,
  GOLD_MUZZLE,
  GOLD_SLASH,
  GOLD_SOFT_MS,
  GOLD_SOFT_ORDER,
  goldTier,
  type GoldTier,
} from '../art/goldArt';
import { ensureGold, goldNightOf, type GoldNight } from './weaponGlow';
import type { BulletLook } from './bullets';
import type { Tile } from './world';
import type { SfxKey } from '../sound/catalog';
import { PetFollower, type PetSeat } from './petFollower';
import type { PetKind, SentMood } from './pets';
import { Eating } from './eating';
import { lookBody, type Look, type LookFrame, type LookPose, type LookStandFrame } from './look';
import { lookTextures } from './lookTextures';
import { ashOf, warmAsh } from './ashTextures';

export { memberOf } from './look';

/** 캐릭터 그림 칸의 크기와, 칸 안에서 발이 닿는 높이(새 틀 body.json 서기·걷기 장도 22×40, 발 (11, 39)) */
export const TEAM_W = 22;
export const TEAM_H = 40;
const TEAM_FOOT_Y = 39;

/** 가만히 있을 때 두 장(idle0·idle1)을 번갈아 보여 주는 간격. */
const IDLE_FRAME_MS = 500;
/**
 * 걸음마다 살짝 뛰어오르는 높이(아트 픽셀). 걷는 그림(2026-12-06 새 틀 walk0~3)이 생겨 0으로 둔다(계획서 6.2절 4번).
 * 0이 아니면 예전처럼 걸음마다 뛴다.
 */
const STEP_HOP = 0;

/** 자전거 그림(48px 폭) 안에서 두 바퀴가 땅에 닿는 가운데와 안장 위(px). 앞모습은 오른쪽 아래, 뒷모습은 왼쪽 위로 달린다 */
const BIKE = {
  f: { name: 'city/rg-bike', over: 'city/rg-bike-over', ground: [23, 30], seat: [18, 5] },
  b: { name: 'city/rg-bike-back', over: 'city/rg-bike-over-back', ground: [24, 32], seat: [30, 12] },
} as const;
const BIKE_W = 48;

/** 서기·걷기 장 이름(앞 f, 뒤 b). 프레임마다 글자를 만들지 않으려고 표로 둔다. */
const IDLE_FRAMES: Record<'f' | 'b', readonly LookStandFrame[]> = { f: ['f-idle0', 'f-idle1'], b: ['b-idle0', 'b-idle1'] };
const WALK_FRAMES: Record<'f' | 'b', readonly LookStandFrame[]> = { f: ['f-walk0', 'f-walk1', 'f-walk2', 'f-walk3'], b: ['b-walk0', 'b-walk1', 'b-walk2', 'b-walk3'] };

/**
 * 장마다 손 자리(2026-12-06, body.json hand = 그림 오른쪽 손 가운데 칸). 횃불은 그 손 칸에 쥐고(뒤집으면 거울 자리),
 * 무기는 반대쪽 손이라 몸 가운데에서 HAND_HEIGHT 위·HAND_REACH 옆 점을 축으로 돌리고 손 높이만 따라 오르내린다(bob).
 * 반대쪽 손의 높이는 거울 걸음 장(walk0 ↔ walk2)의 손 높이로 본다(제가 정한 것).
 */
interface HandSpot {
  /** 횃불 손잡이 칸 왼쪽 위 모서리(발 기준 아트 px), 뒤집지 않음 / 뒤집음 */
  left: { dx: number; dy: number };
  right: { dx: number; dy: number };
  /** 무기 축이 서기 첫 장보다 내려가는 px */
  bob: number;
}
const MIRROR_STEP: Partial<Record<LookStandFrame, LookStandFrame>> = { 'f-walk0': 'f-walk2', 'f-walk2': 'f-walk0', 'b-walk0': 'b-walk2', 'b-walk2': 'b-walk0' };
let handSpots: Map<string, HandSpot> | null = null;

function handSpot(name: LookStandFrame): HandSpot {
  if (!handSpots) {
    const frames = lookBody().frames;
    const yOf = (f: LookFrame, fallback: number) => f.hand?.y ?? fallback;
    handSpots = new Map();
    for (const side of ['f', 'b'] as const) {
      const base = frames[IDLE_FRAMES[side][0]];
      const baseY = yOf(base, TEAM_FOOT_Y - 10);
      for (const n of [...IDLE_FRAMES[side], ...WALK_FRAMES[side]]) {
        const f = frames[n];
        const hx = f.hand?.x ?? base.hand?.x ?? 15;
        const hy = yOf(f, baseY);
        handSpots.set(n, {
          left: { dx: hx - TEAM_W / 2, dy: hy - TEAM_FOOT_Y },
          right: { dx: TEAM_W / 2 - 1 - hx, dy: hy - TEAM_FOOT_Y },
          bob: yOf(frames[MIRROR_STEP[n] ?? n], baseY) - baseY,
        });
      }
    }
  }
  return handSpots.get(name)!;
}

/** 무기를 들었을 때 손의 높이와 몸에서 떨어진 거리 (아트 픽셀) */
const HAND_HEIGHT = 12;
const HAND_REACH = 7;
const HIT_FLASH_MS = 120;
const DOWN_ALPHA = 0.4;

/** 칼을 휘두르는 시간과 각도 (라디안) */
const SWING_MS = 160;
const SWING_ARC = 2.4;
/** 칼자국의 반지름과 사라지는 시간. 바닥이 납작해 보이는 만큼 세로로 줄여 그린다. */
const SLASH_RADIUS = 20;
const SLASH_FADE_MS = 180;
const SLASH_FLATTEN = 0.6;

/**
 * 무기를 고르고 겨누지 않을 때 내려 든 각도(라디안, 2026-11-28 무기 금빛 weapon-glow.md 14-1): 앞모습은 바라보는 쪽 아래로,
 * 뒷모습은 바라보는 쪽 위로(몸 뒤). 공격 금지 맵의 나와, 공격하지 않을 때의 다른 사람이 이 자세다.
 */
const REST_ANGLE = 0.35;
/** 카메라 화면 밖 이만큼(월드 px)까지는 금빛 칸을 고르고 빛·효과를 보인다. 더 밖이면 건너뛴다(weapon-glow.md 13-3). */
const GOLD_VIEW_MARGIN = 64;
type GoldWeapon = keyof typeof GOLD_HELD;

/** 무기 그림의 금빛 단계. 기본 권총(과 금빛 그림 줄이 없는 무기)은 늘 0이다. */
function tierOf(id: WeaponId, level: number): GoldTier {
  return Object.hasOwn(GOLD_HELD, id) ? goldTier(level) : 0;
}

/** 사람마다 금빛 움직임 시작을 엇갈리게 하는 값(0~1999ms, id로 정해 어느 화면에서나 같음) */
function goldPhaseOf(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return hash % 2000;
}

/** 점프의 가장 높은 지점 (아트 픽셀). 벽 블록 높이보다 높아야 넘어가 보인다. */
const JUMP_HEIGHT = 24;

/** 총에 맞았을 때 뒤로 밀려나는 거리와 몸이 기우는 각도 (라디안) */
const KNOCK_DISTANCE = 9;
const KNOCK_LEAN = 0.28;
const KNOCK_MS = 280;
/** 밀려나는 데 쓰는 시간의 비율. 나머지는 천천히 돌아온다. */
const KNOCK_OUT = 0.2;

/** 달릴 때 발밑에서 피어오르는 연기 */
const SMOKE_LIFE_MS = 380;
const SMOKE_ALPHA = 0.75;
/** 연기가 흩어지는 좌우 폭과 떠오르는 높이 (아트 픽셀) */
const SMOKE_SPREAD = 7;
const SMOKE_RISE = 9;

/** 앉았거나 누운 자세 그림과 놓을 자리 */
export interface Pose {
  kind: 'sit' | 'lie';
  /** 자세 장 이름(사람 그림 look-<키>의 칸, body.json 6자세) */
  frame: LookPose;
  x: number;
  y: number;
  originX: number;
  originY: number;
  flip: boolean;
  depth: number;
  /** 이 자세일 때 펫 자리(2026-11-28 펫, GameScene.applyPose가 정함) */
  pet?: PetSeat;
}

/** 바람에 실려 도는 차례(격자의 네 쪽)와 그동안의 깊이: 벽과 물건보다 앞, 밤 덮개보다 뒤 */
const SPIN = [{ dx: 0, dy: 1 }, { dx: 1, dy: 0 }, { dx: 0, dy: -1 }, { dx: -1, dy: 0 }] as const;
const GLIDE_DEPTH = 40_020;
/** 징검돌로 뛰는 높이(px)와, 뛰는 때 가운데 발이 닿기까지의 몫. 나머지는 선 채로 숨을 고른다 */
const LEAP_ARC = 40;
/** 물속에서 떠 가는 동안: 떠오르는 높이(px), 가장 높은 때(0~1), 몸이 흔들리는 각(라디안) */
const DRIFT_ARC = 18;
const DRIFT_TOP = 0.23;
const DRIFT_LEAN = 0.07;
/** 얼음 위를 미끄러질 때 몸이 뒤로 기우는 만큼(라디안) */
const SLIP_LEAN = 0.17;
const LEAP_LAND = 0.9;

/** 한 단 턱을 넘는 걸음(2026-12-30): 오를 때는 이만큼까지 뛰어올라 있고, 내릴 때는 이때부터 내려서기 시작해 끝난다(0~1). 폴짝 뜨는 높이(px). 제가 정한 것 */
const HOP_UP = 0.4;
const HOP_DOWN = [0.42, 0.86] as const;
const HOP_ARC = 5;
/** 넘는 한 걸음이 길어지는 만큼 */
export const HOP_SLOW = 1.35;

/** 턱을 넘는 걸음 하나: 떠난 땅과 내릴 땅의 높이(px)와 두 칸의 깊이 */
export interface Ledge {
  a: number;
  b: number;
  from: number;
  to: number;
}
/** 턱을 넘는 동안(t 0~1)의 몸 높이. 두 칸의 경계(0.5)를 지날 때는 늘 높은 쪽 땅 위에 있다. */
function hopLift({ a, b }: Ledge, t: number) {
  if (b > a) return a + (b - a) * Math.sin((Math.min(1, t / HOP_UP) * Math.PI) / 2) + HOP_ARC * 4 * t * (1 - t);
  const k = Math.min(1, Math.max(0, (t - HOP_DOWN[0]) / (HOP_DOWN[1] - HOP_DOWN[0])));
  return a + (b - a) * k * k;
}
/** 턱을 넘는 동안의 깊이: 앞쪽 칸이 높으면 그 위에 올라선 동안에만 그 칸 앞에 그린다(절벽에 가린 발이 튀어나오지 않게). 아니면 걷는 자리(walk) 그대로다. */
function hopDepth(ledge: Ledge, lift: number, walk: number) {
  const { a, b, from, to } = ledge;
  if (!frontHigh(ledge)) return walk;
  return lift >= Math.max(a, b) ? Math.max(from, to) : Math.min(from, to);
}
const frontHigh = ({ a, b, from, to }: Ledge) => from !== to && b > a === to > from;
/** 턱을 넘는 동안 그림자가 깔리는 땅의 높이. 앞쪽 칸이 높으면 올라선 동안 그 위에 깔린다(벽면에 찍히지 않게). */
function hopGround(ledge: Ledge, lift: number, t: number) {
  const { a, b } = ledge;
  if (frontHigh(ledge)) return lift >= Math.max(a, b) ? Math.max(a, b) : Math.min(a, b);
  return t < 0.5 ? a : b;
}

/** 맵 위의 캐릭터 하나. 내 캐릭터와 다른 플레이어가 함께 쓴다. */
export class Avatar {
  private readonly image: Phaser.GameObjects.Image;
  private readonly gun: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  /** 손에 든 횃불(2026-11-24, 디자인 torch.md 2절). 처음 들 때 만든다. */
  private torch: Phaser.GameObjects.Image | null = null;
  private torchOn = false;
  /** 이 사람의 소리(착지, 횃불). GameScene이 내 것·남의 것에 맞춰 단다. 없으면 소리를 내지 않는다. */
  sounds: ((key: SfxKey) => void) | null = null;
  /** 불꽃 가운데(월드 좌표). 횃불이 보일 때만 맞는 값이다. */
  readonly flame = { x: 0, y: 0 };
  /** 사람 그림 키(기본 캐릭터 p0~p6, 3단계의 꾸민 사람 <id>@<ver>)와 그 텍스처 이름(look-<키>) */
  private key: string;
  private texture: string;
  /** 성능 확인용: 모든 사람이 setTexture(그림 칸 바꾸기)를 부른 수 */
  static frameSets = 0;
  /** 땅 위의 위치. 카메라가 따라가므로 점프나 밀려남에 흔들리지 않는다. */
  readonly anchor = { x: 0, y: 0 };
  /** 카메라가 따라가는 점: 발밑(anchor)이고, 언덕 맵에서는 땅 높이만큼 위다. */
  readonly focus = { x: 0, y: 0 };
  private from: Tile;
  private t = 1;
  private ms = 1;
  private flip = false;
  /** 화면 위쪽을 보고 있으면 뒷모습을 그린다. */
  private back = false;
  /** 격자에서 바라보는 방향. 전쟁터 손전등이 이 쪽을 비춘다(처음엔 화면 왼쪽 아래 = y 방향). */
  private dir = { dx: 0, dy: 1 };
  /** 전쟁터에서 내 손전등 빛 밖에 있어 숨긴 캐릭터 */
  private hidden = false;
  /** 걷는 동안 보여 줄 그림. 걸음마다 바뀐다. */
  private stepFrame = 0;
  private aimAngle: number | null = null;
  private lowerGunAt = Infinity;
  private airborne = false;
  /** 솟는 바람에 실려 가는 중이면 떠난 땅과 내릴 땅의 높이, 더 솟는 높이(px), 돌기 시작한 쪽과 지금까지 돈 번 수 */
  private glide: { readonly a: number; readonly b: number; readonly arc: number; readonly dir: number; turned: number; readonly flat: boolean; readonly leap: boolean; readonly drift: boolean; readonly slip: boolean; readonly ride?: { lift(t: number): number; alpha(t: number): number } } | null = null;
  private swingT = 1;
  private knockX = 0;
  private knockY = 0;
  private knockT = 1;
  /** 작업 동작으로 몸을 움직이는 양 */
  private poseX = 0;
  private poseY = 0;
  private poseLean = 0;
  /** 칸에 선 캐릭터를 올려 그리는 높이(아트 px)를 주는 함수: 단·계단(2026-11-27, 보이기만 높음). 장면이 넣는다. */
  floorLift: ((x: number, y: number) => number) | null = null;
  /** 걷는 동안(칸 a → b, t 0~1) 올려 그리는 높이(World.walkLift). floorLift와 같이 넣는다. */
  walkLift: ((ax: number, ay: number, bx: number, by: number, t: number) => number) | null = null;
  /** 칸 a에서 b로 걸을 때 턱을 넘는지(World.isLedge). floorLift와 같이 넣는다. */
  isLedge: ((a: Tile, b: Tile) => boolean) | null = null;
  /** 넘고 있는 턱. 이어진 땅을 걸으면 null */
  private ledge: Ledge | null = null;
  private dusted = true;

  /** 칸 a에서 b로 가는 걸음의 턱(없으면 null). 펫도 이것으로 넘는다. */
  ledgeOf(a: Tile, b: Tile): Ledge | null {
    if (!Avatar.onHills || !this.floorLift || !this.isLedge?.(a, b)) return null;
    return { a: this.floorLift(a.x, a.y), b: this.floorLift(b.x, b.y), from: depthOf(a.x, a.y), to: depthOf(b.x, b.y) };
  }

  /** 턱을 넘는 중인지 */
  get hopping() {
    return this.ledge !== null && this.t < 1;
  }

  /** 펫이 내 옆에 설 수 있는 칸인지. 언덕 맵은 나와 같은 높이의 칸만(절벽 아래에 서지 않게) */
  petCanStand(x: number, y: number) {
    if (this.canStand && !this.canStand(x, y)) return false;
    return !Avatar.onHills || !this.floorLift || this.floorLift(x, y) === this.floorLift(this.tile.x, this.tile.y);
  }

  /** 펫이 턱을 넘는 동안의 높이와 깊이 */
  petHop(ledge: Ledge, t: number, walk: number) {
    const lift = hopLift(ledge, t);
    return { lift, depth: hopDepth(ledge, lift, walk) };
  }

  /** 펫이 칸 a → b로 걷는 동안의 깊이. 언덕 맵은 옆걸음에 앞의 절벽 위로 나오지 않게 두 칸 가운데 앞쪽 칸까지만이다. */
  petDepth(from: Tile, to: Tile) {
    return Avatar.onHills ? Math.max(depthOf(from.x, from.y), depthOf(to.x, to.y)) : stepDepth(from.x, from.y, to.x, to.y);
  }

  /** 펫이 칸 a → b로 걷는 동안의 높이: 언덕은 밟는 자리(walkLift), 그 밖은 도착 칸 높이(floorLift) */
  petLift(ax: number, ay: number, bx: number, by: number, t: number) {
    if (Avatar.onHills && this.walkLift) return this.walkLift(ax, ay, bx, by, t);
    return this.floorLift ? this.floorLift(bx, by) : 0;
  }

  /** 지금 맵에 땅 높낮이가 있는지(언덕, GameScene.showMap). 뛰는 동안의 깊이를 절벽과 맞춘다. */
  static onHills = false;
  /**
   * 가구에 앉았거나 누운 자세(2026-11-27, 그림은 2026-12-06 새 틀의 6자세). frame은 자세 장 이름, (x, y)는 그 그림 기준점을
   * 둘 월드 자리(앉는 면·눕는 면), origin은 기준점(뒤집었으면 뒤집은 값), depth는 그 가구 바로 앞 깊이다.
   */
  private posture: Pose | null = null;
  /** 손에 든 무기 그림의 종류와 금빛 단계(0 없음, 1 은은 +20~+29, 2 찬란 +30~) */
  private weapon: WeaponId | null = null;
  private tier: GoldTier = 0;
  /** 고른 칸의 무기(모든 맵에서 손에 듦, 2026-11-28). 겨누지 않으면 내려 든다. 무기를 고르지 않았으면 null */
  private carryKind: WeaponId | null = null;
  private carryTier: GoldTier = 0;
  /** 금빛 칸: 사람마다 엇갈림(ms), 지금 무기의 첫 칸 번호(줄 × 23), 지금 칸 */
  private readonly goldPhase: number;
  private goldRow = 0;
  private goldFrame = -1;
  /** 장면이 정한 밤 빛 그림 진하기·깊이(weaponGlow.ts) */
  private readonly goldNight: GoldNight;
  /** 밤 빛 그림(가산 혼합, 밤 덮개 위). 금빛 무기를 밤에 처음 그릴 때 만든다. */
  private glow: Phaser.GameObjects.Image | null = null;
  private glowFrame = -1;
  /** +30 금빛 칼자국(납작한 컨테이너 안에서 돌린 그림)과 총구 터짐. 처음 쓸 때 만들어 다시 쓴다. 칸이 -1이면 쉬는 중 */
  private goldSlash: { box: Phaser.GameObjects.Container; image: Phaser.GameObjects.Image } | null = null;
  private slashAt = 0;
  private slashFrame = -1;
  private muzzle: Phaser.GameObjects.Image | null = null;
  private muzzleAt = 0;
  private muzzleFrame = -1;
  /** 성능 확인용: 모든 사람의 금빛 그림(손에 든 것, 빛, 칼자국, 총구) 칸을 바꾼 횟수 */
  static goldFrameSets = 0;
  /** 타고 있는 자전거(강변, riverPlay.ts): 몸 뒤의 그림과 몸 앞의 조각. 타지 않으면 null */
  private bike: { back: Phaser.GameObjects.Image; over: Phaser.GameObjects.Image; texture: (name: SpriteName) => string } | null = null;
  /** 가게에서 산 음식을 먹는 모습(2026-12-26, eating.ts). 먹지 않으면 null */
  private eating: Eating | null = null;
  private onAte: (() => void) | null = null;
  hp: number;
  /** 최대 체력. HP 스텟에 따라 사람마다 다르다. */
  maxHp: number;
  /** 따라오는 펫(2026-11-28). 없으면 null */
  pet: PetFollower | null = null;
  /** 데리고 다니는 사람의 모습(2026-12-26, mates.ts). 펫이 같은 칸에 서지 않게 본다. */
  mate: Avatar | null = null;
  /** 다른 사람 펫의 지어 준 이름(2026-11-30 ③, 이동 신호의 petName). 짓지 않았으면 null이고 이름표를 띄우지 않는다. */
  petName: string | null = null;
  /** 펫이 설 수 있는 칸인지(주인 뒤로 옮길 때, GameScene이 넣음). 없으면 어디든 */
  canStand: ((x: number, y: number) => boolean) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    id: string,
    public tile: Tile,
    hp = BASE_HP,
    /** 사람 그림 키(look.ts presetKey: 꾸민 적 없으면 skin ?? memberOf(id) → p<번호>) */
    lookKey = 'p0',
    maxHp = BASE_HP,
    /** 꾸민 사람(3단계, 키 `<id>@<ver>`)의 꾸밈 자료. 기본 캐릭터면 null */
    look: Look | null = null,
  ) {
    this.from = tile;
    this.hp = hp;
    this.maxHp = maxHp;
    this.key = lookKey;
    this.texture = lookTextures(scene).acquire(lookKey, look);
    this.goldPhase = goldPhaseOf(id);
    this.goldNight = goldNightOf(scene);
    this.image = scene.add.image(0, 0, this.texture, 'f-idle0').setOrigin(0.5, TEAM_FOOT_Y / TEAM_H);
    this.gun = scene.add.image(0, 0, 'pistol').setVisible(false);
    this.setWeapon('pistol');
    this.shadow = scene.add.image(0, 0, 'jump-shadow');
    this.setHp(hp);
    this.sync();
  }

  get sprite() {
    return this.image;
  }

  /** 화면 회전 애니메이션(turnMotion.ts)에서 이 사람과 같이 옮길 그림들. 기준 땅 점은 anchor다. */
  turnParts() {
    const parts: (Phaser.GameObjects.Image | Phaser.GameObjects.Container)[] = [this.image, this.gun, this.shadow];
    if (this.torch) parts.push(this.torch);
    if (this.glow) parts.push(this.glow);
    if (this.goldSlash) parts.push(this.goldSlash.box);
    if (this.muzzle) parts.push(this.muzzle);
    if (this.eating) parts.push(...this.eating.parts);
    if (this.bike) parts.push(this.bike.back, this.bike.over);
    return parts;
  }

  get moving() {
    return this.t < 1;
  }

  /** 지금 칸 이동이 얼마나 진행됐는지 (0~1) */
  get progress() {
    return this.t;
  }

  /** 솟는 바람에 실려 가는 중인지(glideTo) */
  get gliding() {
    return this.glide !== null;
  }

  get jumping() {
    return this.airborne;
  }

  /** 격자에서 바라보는 방향(dx, dy는 -1, 0, 1) */
  get gridFacing() {
    return this.dir;
  }

  /** 전쟁터 빛 밖이나 닫힌 숨은 방 안이라 숨겨 두었는지 */
  get isHidden() {
    return this.hidden;
  }

  /** 횃불을 든다(9번 칸 등 횃불 칸을 골랐을 때, 다른 사람은 이동 알림의 torch). 전쟁터에서는 부르는 쪽이 false를 준다. */
  setTorch(on: boolean) {
    if (on === this.torchOn) return;
    this.torchOn = on;
    this.sounds?.(on ? 'torch_on' : 'torch_off');
    if (on && !this.torch) {
      ensureTorchTexture(this.scene);
      this.torch = this.scene.add.image(0, 0, TORCH_TEXTURE, 'torch-l0').setOrigin(TORCH_GRIP.x / 7, TORCH_GRIP.y / 22);
    }
    if (!on) this.torch?.setVisible(false);
    else this.sync();
  }

  /** 횃불이 보이는지(들었고, 쓰러지지 않았고, 숨기지 않음) */
  get torchLit() {
    return this.torchOn && !this.isDown && !this.hidden;
  }

  /** 전쟁터에서 빛 밖에 있거나 닫힌 숨은 방 안에 있으면 캐릭터와 그림자, 무기를 숨긴다. 바뀌었으면 true */
  setHidden(hidden: boolean) {
    if (hidden === this.hidden) return false;
    this.hidden = hidden;
    this.image.setVisible(!hidden);
    this.shadow.setVisible(!hidden && !this.posture);
    if (hidden) {
      this.gun.setVisible(false);
      this.hideGoldLights();
    }
    return true;
  }

  get cycling() {
    return this.bike !== null;
  }

  /** 자전거에 태운다. texture는 그림의 텍스처 이름을 주는 함수, null이면 내린다 */
  setBike(texture: ((name: SpriteName) => string) | null) {
    if ((texture !== null) === this.cycling) return;
    this.stopEating();
    if (texture) {
      const make = (name: SpriteName) => this.scene.add.image(0, 0, texture(name)).setOrigin(0, 0);
      this.bike = { back: make(BIKE.f.name), over: make(BIKE.f.over), texture };
    } else {
      this.bike?.back.destroy();
      this.bike?.over.destroy();
      this.bike = null;
      this.image.setOrigin(0.5, TEAM_FOOT_Y / TEAM_H);
    }
    this.sync();
  }

  /** 자전거와 안장에 앉은 몸을 (x, y) 땅 점에 맞춘다. */
  private syncBike(x: number, y: number, depth: number) {
    const { back, over, texture } = this.bike!;
    const art = this.back ? BIKE.b : BIKE.f;
    const mirrored = this.back === this.flip;
    const side = (px: number) => (mirrored ? BIKE_W - px : px);
    const left = Math.round(x) - side(art.ground[0]);
    const top = Math.round(y) - art.ground[1];
    for (const [image, name, d] of [[back, art.name, depth - 0.02], [over, art.over, depth + 0.02]] as const) {
      const key = texture(name);
      if (image.texture.key !== key) image.setTexture(key);
      image.setVisible(!this.hidden).setFlipX(mirrored).setPosition(left, top);
      keepDepth(image, d);
    }
    const frame = this.back ? 'sitBack' : 'sit';
    const { w, h, ax, ay } = lookBody().frames[frame];
    this.showFrame(frame);
    const bob = this.t < 1 && this.stepFrame ? 1 : 0;
    this.image.setFlipX(this.flip).setOrigin((this.flip ? w - ax : ax) / w, ay / h).setRotation(0).setPosition(left + side(art.seat[0]), top + art.seat[1] - bob);
    keepDepth(this.image, depth);
  }

  /** 가구에 앉히거나 눕힌다. null이면 일어난다. */
  setPosture(posture: Pose | null) {
    // 앉거나 일어나면 먹는 모습이 끝난다(화면을 돌려 같은 자세를 다시 입히는 것은 아님)
    if (!posture !== !this.posture) this.stopEating();
    this.posture = posture;
    if (!posture) this.image.setOrigin(0.5, TEAM_FOOT_Y / TEAM_H);
    this.shadow.setVisible(!posture && !this.hidden);
    this.sync();
  }

  /** 사람 그림 키(기본 캐릭터 p0~p6, 3단계의 꾸민 사람 <id>@<ver>) */
  get lookKey() {
    return this.key;
  }

  /** 그림만 바꾼다(3단계에서 꾸밈이 바뀔 때). 같은 키면 아무것도 하지 않는다. */
  setLook(key: string, look?: Look | null) {
    if (key === this.key) return;
    const looks = lookTextures(this.scene);
    const old = this.texture;
    this.key = key;
    this.texture = looks.acquire(key, look);
    this.ash = null;
    this.sync();
    looks.release(old);
  }

  get postureKind() {
    return this.posture?.kind ?? null;
  }

  /** 지금 자세(펫이 자리를 읽음). 서 있으면 null */
  get posturePose() {
    return this.posture;
  }

  /** 마지막 한 칸 걸음 시간(펫이 같은 빠르기로 따라옴). 아직 걷지 않았으면 0 */
  get stepMs() {
    return this.ms > 1 ? this.ms : 0;
  }

  /**
   * 펫을 데리고 다닌다(kind null이면 없앰). 같은 종류면 그대로 두고 기분 얼굴만 바꾼다. mood는 다른 사람 펫 머리 위 기분 얼굴(내 펫은 null).
   * weak: 배부름이나 함께함이 0인 동안의 힘없는 걸음.
   */
  setPet(kind: PetKind | null, mood: SentMood | null = null, weak = false) {
    if (this.pet && this.pet.kind !== kind) {
      this.pet.destroy();
      this.pet = null;
    }
    if (!kind) return;
    if (!this.pet) {
      this.pet = new PetFollower(this.scene, this, kind);
      if (this.night !== 0xffffff) this.pet.setTint(this.night);
    }
    this.pet.weak = weak;
    this.pet.setMood(mood);
  }

  /** 지금 바라보는 화면 방향. 오른쪽이 1이다. */
  get facing() {
    return this.flip ? 1 : -1;
  }

  /** 작업 동작을 위해 몸을 옮기고 기울인다. 0을 주면 제자리로 돌아온다. */
  pose(x: number, y: number, lean: number) {
    if (x || y || lean) this.stopEating();
    this.poseX = x;
    this.poseY = y;
    this.poseLean = lean;
  }

  get isDown() {
    return this.hp <= 0;
  }

  /**
   * 격자 이동 방향으로 몸을 돌린다. 그림이 왼쪽을 보므로 화면 오른쪽으로 갈 때 뒤집는다.
   * dx·dy는 월드 방향이고(gridFacing에 그대로 둠), 화면 좌우·앞뒤는 화면 회전(Q/E)을 거친 방향으로 고른다.
   */
  face(dx: number, dy: number) {
    if (dx || dy) this.dir = { dx: Math.sign(dx), dy: Math.sign(dy) };
    const v = viewDir(dx, dy);
    const screenX = v.dx - v.dy;
    if (screenX !== 0) this.flip = screenX > 0;
    const screenY = v.dx + v.dy;
    if (screenY !== 0) this.back = screenY < 0;
  }

  /** 화면 회전(Q/E) 뒤: 보던 월드 방향 그대로 화면 좌우·앞뒤를 다시 고른다. 앉은 자세는 부르는 쪽이 다시 입힌다. */
  refaceView() {
    this.face(this.dir.dx, this.dir.dy);
    // 그림 자리·땅 점도 바로 새 배치로 옮긴다(화면 회전 애니메이션이 반쯤 바꾼 그 프레임에 새 자리로 그리게, 2026-12-06).
    this.sync();
    this.pet?.relayout();
  }

  /** 지금 위치에서 to까지 걸어간다. 이동 중에 불러도 끊기지 않고 이어진다. */
  stepTo(to: Tile, ms: number) {
    if (to.x !== this.tile.x || to.y !== this.tile.y) this.stopEating();
    this.face(to.x - this.tile.x, to.y - this.tile.y);
    this.from = this.position();
    this.ledge = this.ledgeOf({ x: Math.round(this.from.x), y: Math.round(this.from.y) }, to);
    this.dusted = !this.ledge;
    this.tile = to;
    this.t = ms > 0 ? 0 : 1;
    this.ms = ms;
    this.stepFrame = 1 - this.stepFrame;
    this.airborne = false;
    this.endGlide();
  }

  /** 솟는 바람에 실려 to까지 떠 간다: 몸이 한 바퀴 돌고, 오를 때는 높이 솟고 내려올 때는 미끄러진다. 땅의 막힌 칸은 보지 않는다. flat이면 돌거나 뜨지 않고 선 채로 실려 간다(오가는 발판). leap이면 돌지 않고 가는 쪽을 보며 높이 뛴다(징검돌). drift면 물속이라 살짝 떠올랐다가 흔들리며 천천히 간다. slip이면 얼음 위라 몸이 뒤로 기운 채 빠르게 나가다가 느려진다(flat과 함께 준다). */
  glideTo(to: Tile, ms: number, flat = false, leap = false, drift = false, slip = false, ride?: { lift(t: number): number; alpha(t: number): number }) {
    const from = this.position();
    const a = this.focus.y ? this.anchor.y - this.focus.y : (this.floorLift?.(this.tile.x, this.tile.y) ?? 0);
    const b = this.floorLift?.(to.x, to.y) ?? 0;
    this.stopEating();
    if (!flat && !drift) this.puff();
    this.from = from;
    this.tile = to;
    this.t = ms > 0 ? 0 : 1;
    this.ms = ms;
    this.airborne = false;
    this.ledge = null;
    if (leap || drift) this.face(Math.sign(to.x - Math.round(from.x)), Math.sign(to.y - Math.round(from.y)));
    const { dx, dy } = this.dir;
    this.glide = { a, b, flat, leap, drift, slip, ride, arc: drift ? DRIFT_ARC : leap ? LEAP_ARC : flat ? 0 : b > a + 4 ? 34 : b < a - 4 ? 10 : 46, dir: Math.max(0, SPIN.findIndex((d) => d.dx === (dy ? 0 : dx) && d.dy === dy)), turned: 0 };
  }

  /** 발판에 선 채 실려 가는 중인지 */
  get ferried() {
    return this.glide?.flat === true;
  }

  /** 얼음 위를 미끄러지는 중인지 */
  get slipping() {
    return this.glide?.slip === true;
  }

  /** 물속에서 천천히 떠 가는 중인지 */
  get drifting() {
    return this.glide?.drift === true;
  }

  /** 징검돌 위로 뛰는 중인지 */
  get leaping() {
    return this.glide?.leap === true;
  }

  private endGlide() {
    if (!this.glide) return;
    if (this.glide.ride) this.image.setAlpha(1);
    this.glide = null;
    this.shadow.setAlpha(1);
  }

  /** 떠 가는 동안의 칸 진행(0~1): 천천히 떠올라 천천히 내려선다 */
  private get eased() {
    if (this.glide?.leap) return Math.min(1, this.t / LEAP_LAND);
    if (this.glide?.slip) return 1 - (1 - this.t) ** 1.7;
    return this.glide ? this.t * this.t * (3 - 2 * this.t) : this.t;
  }

  /** to까지 포물선을 그리며 뛴다. 제자리 점프도 된다. */
  jumpTo(to: Tile, ms: number) {
    this.stopEating();
    this.stepTo(to, ms);
    this.airborne = true;
  }

  /** 총알이 (dirX, dirY) 쪽으로 밀어낸다. 화면 방향의 단위 벡터다. */
  hitBack(dirX: number, dirY: number) {
    this.knockX = dirX;
    this.knockY = dirY;
    this.knockT = 0;
  }

  /** stepTo처럼 움직이되 발밑에 하얀 연기를 남긴다. */
  runTo(to: Tile, ms: number) {
    this.puff();
    this.stepTo(to, ms);
  }

  /** 연기 한 덩이를 발밑에 놓고, 흩어지며 떠올라 사라지게 한다. */
  private puff() {
    const { x, y, depth } = this.image;
    const spread = () => (Math.random() - 0.5) * SMOKE_SPREAD * 2;
    const scale = 0.6 + Math.random() * 0.5;
    const smoke = this.scene.add
      .image(x + spread(), y + Math.random() * 3, 'smoke')
      .setDepth(depth - 0.1)
      .setAlpha(SMOKE_ALPHA)
      .setScale(scale);
    this.scene.tweens.add({
      targets: smoke,
      x: smoke.x + spread(),
      y: smoke.y - SMOKE_RISE * (0.5 + Math.random() * 0.5),
      scale: scale * 1.7,
      alpha: 0,
      duration: SMOKE_LIFE_MS,
      ease: 'Sine.easeOut',
      onComplete: () => smoke.destroy(),
    });
  }

  /** 걷지 않고 바로 옮긴다. */
  teleport(to: Tile) {
    if (to.x !== this.tile.x || to.y !== this.tile.y) this.stopEating();
    this.from = to;
    this.tile = to;
    this.t = 1;
    this.airborne = false;
    this.ledge = null;
    this.endGlide();
  }

  /** 소수 격자 좌표로 본 지금 위치. 칸의 왼쪽 위 모서리 기준이다. */
  position(): Tile {
    return {
      x: this.from.x + (this.tile.x - this.from.x) * this.eased,
      y: this.from.y + (this.tile.y - this.from.y) * this.eased,
    };
  }

  /** 손에 든 무기 그림을 바꾼다. level은 그 자루의 강화 단계(+20부터 금빛, weapon-glow.md). 같은 그림이면 아무것도 하지 않는다. */
  setWeapon(id: WeaponId, level = 0) {
    this.showWeapon(id, tierOf(id, level));
  }

  private showWeapon(id: WeaponId, tier: GoldTier) {
    if (id === this.weapon && tier === this.tier) return;
    this.weapon = id;
    this.tier = tier;
    this.glowFrame = -1;
    if (!tier) {
      const { size, grip } = WEAPONS[id].art;
      this.gun.setTexture(id).setOrigin(grip.x / size, grip.y / size);
      this.hideGoldLights();
      return;
    }
    // 금빛: gold-held.png의 그 무기 줄. 첫 칸을 두고, 움직이는 칸은 sync가 고른다.
    const { row, x, y } = GOLD_HELD[id as GoldWeapon];
    this.goldRow = row * GOLD_HELD_COLS;
    this.goldFrame = this.goldRow + (tier === 2 ? GOLD_BRIGHT_ORDER[0] : GOLD_SOFT_ORDER[0]);
    this.gun.setTexture(ensureGold(this.scene, 'held'), this.goldFrame).setOrigin(x / GOLD_HELD_SIZE, y / GOLD_HELD_SIZE);
  }

  /**
   * 고른 칸의 무기를 손에 든다(2026-11-28 "모든 맵에서", 다른 사람은 이동 알림의 arm). null이면 들지 않는다.
   * 겨누지 않을 때는 내려 든 자세로 그린다. 바뀐 때만 그림을 바꾼다(매 프레임 불러도 된다).
   */
  hold(id: WeaponId | null, level = 0) {
    const tier = id ? tierOf(id, level) : 0;
    if (id === this.carryKind && tier === this.carryTier) return;
    this.carryKind = id;
    this.carryTier = tier;
    if (id) this.showWeapon(id, tier);
  }

  /** +30 총을 쏠 때 총구 금빛 터짐(weapon-glow.md 13-2). 그 밖의 무기와 화면 밖에서는 아무것도 하지 않는다. */
  muzzleFlash() {
    if (this.tier !== 2 || WEAPONS[this.weapon!].melee) return;
    this.muzzleAt = this.scene.time.now;
    this.muzzleFrame = -2;
  }

  /** 이 사람이 쏘는 총알 그림: +30이면 금빛 총알과 그 깊이(밤에는 덮개 위), 아니면 null(지금 총알) */
  get bulletLook(): BulletLook | null {
    if (this.tier !== 2) return null;
    return { texture: ensureGold(this.scene, 'bullet'), depth: this.goldNight.fxDepth };
  }

  /** 칼을 화면 각도 angle 쪽으로 휘두르고 칼자국을 남긴다. +30이면 금빛 칼자국이다. */
  swing(angle: number, holdMs?: number) {
    this.aim(angle, holdMs);
    this.swingT = 0;

    const { x, y, depth } = this.image;
    const center = Math.atan2(Math.sin(angle) / SLASH_FLATTEN, Math.cos(angle));
    if (this.tier === 2) {
      this.goldSwing(x, y - HAND_HEIGHT, center, depth + 1);
      return;
    }
    const slash = this.scene.add
      .graphics()
      .setPosition(x, y - HAND_HEIGHT)
      .setScale(1, SLASH_FLATTEN)
      .setDepth(depth + 1);
    slash.lineStyle(3, 0xffffff, 0.9).beginPath();
    slash.arc(0, 0, SLASH_RADIUS, center - SWING_ARC / 2, center + SWING_ARC / 2);
    slash.strokePath();
    this.scene.tweens.add({
      targets: slash,
      alpha: 0,
      duration: SLASH_FADE_MS,
      onComplete: () => slash.destroy(),
    });
  }

  /**
   * +30 금빛 칼자국(gold-slash.png 4장 × 50ms): 흰 호와 같은 자리·납작함·각도. 사람마다 하나를 만들어 다시 쓴다.
   * 밤 덮개가 있는 밤에는 덮개 위에 둔다. 화면 밖이면 그리지 않는다.
   */
  private goldSwing(x: number, y: number, center: number, depth: number) {
    if (!this.onScreen(x, y)) return;
    let slash = this.goldSlash;
    if (!slash) {
      const image = this.scene.add.image(0, 0, ensureGold(this.scene, 'slash'), 0);
      const box = this.scene.add.container(0, 0, [image]).setScale(1, SLASH_FLATTEN);
      slash = this.goldSlash = { box, image };
    }
    slash.box.setPosition(x, y).setDepth(this.goldNight.fxDepth ?? depth).setVisible(true);
    slash.image.setRotation(center).setFrame(0);
    this.slashAt = this.scene.time.now;
    this.slashFrame = 0;
    Avatar.goldFrameSets++;
  }

  /** 금빛 칼자국 칸을 넘기고, 다 보였으면 숨긴다. */
  private stepGoldSlash() {
    const slash = this.goldSlash!;
    const k = Math.floor((this.scene.time.now - this.slashAt) / GOLD_SLASH.ms);
    if (k >= GOLD_SLASH.frames) {
      slash.box.setVisible(false);
      this.slashFrame = -1;
    } else if (k !== this.slashFrame) {
      this.slashFrame = k;
      slash.image.setFrame(k);
      Avatar.goldFrameSets++;
    }
  }

  /** 카메라 화면(여백 GOLD_VIEW_MARGIN) 안의 자리인지 */
  private onScreen(x: number, y: number) {
    const view = this.scene.cameras.main.worldView;
    return x > view.x - GOLD_VIEW_MARGIN && x < view.right + GOLD_VIEW_MARGIN && y > view.y - GOLD_VIEW_MARGIN && y < view.bottom + GOLD_VIEW_MARGIN;
  }

  /** 밤 빛 그림과 총구 터짐을 숨긴다(무기를 숨기거나 금빛이 아니게 될 때). */
  private hideGoldLights() {
    if (this.glow?.visible) this.glow.setVisible(false);
    if (this.muzzleFrame !== -1) {
      this.muzzle?.setVisible(false);
      this.muzzleFrame = -1;
    }
  }

  /** 총을 화면 각도 angle로 겨눈다. holdMs를 주면 그 시간이 지나 내린다. */
  aim(angle: number, holdMs?: number) {
    this.stopEating();
    this.aimAngle = angle;
    this.lowerGunAt = holdMs === undefined ? Infinity : this.scene.time.now + holdMs;
  }

  lowerGun() {
    this.aimAngle = null;
    this.lowerGunAt = Infinity;
    // 다른 사람이 공격할 때 바꿔 든 무기(shot)가 고른 무기와 다르면 고른 무기로 돌아간다.
    if (this.carryKind) this.showWeapon(this.carryKind, this.carryTier);
  }

  setHp(hp: number) {
    if (hp < this.hp) this.flash();
    this.hp = hp;
    this.image.setAlpha(this.isDown ? DOWN_ALPHA : 1);
    if (this.isDown) this.stopEating();
  }

  /**
   * 음식을 먹는 모습을 시작한다(eating.ts, 5초). 움직이거나 때리거나 쓰러지면 그 자리에서 끝나고, 끝까지 먹었을 때만 done을 부른다.
   * 서서 등을 보이고 있으면 얼굴이 보이게 돌아선다(그림만, 바라보는 칸은 그대로). onBite는 한 입마다(내 것의 소리).
   */
  eat(food: string, onBite: Parameters<typeof Eating.start>[3] = null, done: (() => void) | null = null) {
    this.stopEating();
    if (this.isDown) return;
    this.eating = Eating.start(this.scene, food, this.skinTone(), onBite);
    if (!this.eating) return;
    this.onAte = done;
    this.eating.setTint(this.night);
    if (!this.posture) this.back = false;
    this.sync();
  }

  stopEating() {
    this.eating?.destroy();
    this.eating = null;
    this.onAte = null;
  }

  /** 손 자리의 살빛(서기 첫 장의 손 칸) */
  private skinTone() {
    const { hand } = lookBody().frames['f-idle0'];
    const frame = this.scene.textures.getFrame(this.texture, 'f-idle0');
    const color = hand && frame ? this.scene.textures.getPixel(hand.x, hand.y, this.texture, 'f-idle0') : null;
    return color && color.alpha > 200 ? color.color : 0xf0c4a0;
  }

  /** 먹는 음식을 사람 그림에 맞춰 옮긴다. (x, y)는 음식 아래 가운데 */
  private syncEating(x: number, y: number, depth: number, back: boolean, flip: boolean) {
    this.eating?.place({ x, y, depth, back, flip }, !this.hidden && this.onScreen(x, y));
  }

  private flash() {
    this.image.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xff6b5e);
    this.scene.time.delayedCall(HIT_FLASH_MS, () => {
      if (this.image.active) this.setMoonlight(this.moonlit);
    });
  }

  /** 늘 밤인 맵(캠프파이어 맵, 2026-11-28)에서 사람과 손에 든 것에 곱하는 색. 흰색이면 그대로다. */
  private night = 0xffffff;
  private moonlit = false;

  setMoonlight(on: boolean) {
    this.moonlit = on;
    if (on) brightenBody(this.image);
    else this.image.setTintMode(Phaser.TintModes.MULTIPLY).setTint(this.night);
  }

  /** 잿빛으로 물든 동안 보여 줄 사본(ashTextures.ts). null이면 제 빛깔 */
  private ash: string | null = null;
  /** 빛깔을 빼고 잿빛으로 물들인다(ashTextures.ts의 단, 0이면 제 빛깔). 내 펫도 함께다 */
  setAsh(step: number) {
    if (!this.image.active) return;
    this.ash = step ? ashOf(this.scene, this.texture, step) : null;
    this.showFrame(this.image.frame.name);
    this.pet?.setAsh(step);
  }
  /** 물들 사본 하나를 미리 굽는다. 다 있으면 false */
  warmAsh(): boolean {
    return warmAsh(this.scene, this.texture) || (this.pet?.warmAsh() ?? false);
  }
  /** 내 펫이 앉아 기다릴 칸(없으면 따라온다). 펫 그림이 늦게 와도 그 칸에서 기다린다 */
  petSpot: Tile | null = null;

  setNight(tint: number | null) {
    const next = tint ?? 0xffffff;
    if (next === this.night) return;
    this.night = next;
    this.setMoonlight(this.moonlit);
    this.gun.setTint(next);
    this.eating?.setTint(next);
    this.pet?.setTint(tint);
  }

  update(delta: number) {
    if (this.t < 1) this.t = Math.min(1, this.t + delta / this.ms);
    if (this.glide) {
      // 가는 동안 한 바퀴 돌아 처음 보던 쪽으로 선다.
      const { dir, turned, flat, leap, drift } = this.glide;
      const next = flat || leap || drift ? turned : Math.min(SPIN.length, Math.floor(this.t * (SPIN.length + 0.6)));
      if (next !== turned) {
        this.glide.turned = next;
        const to = SPIN[(dir + next) % SPIN.length];
        this.face(to.dx, to.dy);
      }
      if (this.t >= 1) {
        this.endGlide();
        this.sync();
        for (let i = 0; i < 4 && !flat; i++) this.puff();
      }
    }
    if (this.t >= 1 && this.airborne) {
      this.airborne = false;
      this.sounds?.('land');
    }
    if (this.knockT < 1) this.knockT = Math.min(1, this.knockT + delta / KNOCK_MS);
    if (this.swingT < 1) this.swingT = Math.min(1, this.swingT + delta / SWING_MS);
    if (this.scene.time.now >= this.lowerGunAt) this.lowerGun();
    if (this.slashFrame >= 0) this.stepGoldSlash();
    if (this.eating?.step()) {
      const done = this.onAte;
      this.stopEating();
      done?.();
    }
    this.sync();
    // 턱을 넘어 발이 닿는 때 먼지 한 번
    if (!this.dusted && this.ledge && this.t >= (this.ledge.b > this.ledge.a ? HOP_UP : HOP_DOWN[1])) {
      this.dusted = true;
      if (!this.hidden) this.puff();
    }
    this.pet?.wait(this.petSpot);
    this.pet?.update(delta);
  }

  /** 빠르게 밀려났다가 천천히 돌아오는 정도 (0~1) */
  private get knockAmount() {
    const t = this.knockT;
    return t < KNOCK_OUT ? t / KNOCK_OUT : ((1 - t) / (1 - KNOCK_OUT)) ** 2;
  }

  /** 그림 칸을 바꾼다. 텍스처나 칸이 바뀐 때만 setTexture를 부른다(계획서 6.2절 4번). */
  private showFrame(frame: string) {
    const texture = this.ash ?? this.texture;
    if (this.image.frame.name === frame && this.image.texture.key === texture) return;
    this.image.setTexture(texture, frame);
    Avatar.frameSets++;
  }

  private sync() {
    // 앉았거나 누웠으면 자세 그림 한 장을 그 자리에 둔다(걷기·점프·무기 그림 없음).
    if (this.posture) {
      const p = this.posture;
      const at = gridToWorld(this.tile.x + 0.5, this.tile.y + 0.5);
      this.anchor.x = at.x;
      this.anchor.y = at.y;
      this.focus.x = at.x;
      this.focus.y = at.y - (Avatar.onHills && this.floorLift ? this.floorLift(this.tile.x, this.tile.y) : 0);
      this.showFrame(p.frame);
      this.image.setFlipX(p.flip).setOrigin(p.originX, p.originY).setRotation(0).setPosition(p.x, p.y);
      keepDepth(this.image, p.depth);
      this.gun.setVisible(false);
      this.hideGoldLights();
      this.torch?.setVisible(false);
      if (this.eating) {
        // 자세 그림의 가운데 아래(손 높이)에 든다
        const { w, ay, head } = lookBody().frames[p.frame];
        const mid = (0.5 - p.originX) * w;
        this.syncEating(p.x + mid, p.y - ay + (head && typeof head === 'object' ? head.y : 0) + 31, p.depth, p.frame.endsWith('Back'), p.flip);
      }
      return;
    }
    const { x, y } = this.position();
    const pos = gridToWorld(x + 0.5, y + 0.5);
    this.anchor.x = pos.x;
    this.anchor.y = pos.y;
    // 단·계단 위에서는 그 높이만큼 올려 그린다(걷는 동안은 두 칸 높이 사이를 잇고, 언덕은 밟은 자리의 땅 높이). 앉거나 누우면 앉는 면 높이다.
    const { glide } = this;
    // 바람에 실려 가는 동안: 오를 때는 먼저 솟고, 내려올 때는 늦게 가라앉는다.
    const rise = glide && (glide.b > glide.a ? 1 - (1 - this.t) ** 2 : this.t * this.t);
    const ledge = this.t < 1 && !this.airborne ? this.ledge : null;
    const ground = glide?.ride ? glide.ride.lift(this.t) : glide ? glide.a + (glide.b - glide.a) * rise! : ledge ? hopLift(ledge, this.t) : this.walkLift ? this.walkLift(this.from.x, this.from.y, this.tile.x, this.tile.y, this.t) : 0;
    const air = glide?.leap ? this.eased : this.t;
    const float = !glide ? 0 : glide.drift ? glide.arc * (air < DRIFT_TOP ? Math.sin((air / DRIFT_TOP) * (Math.PI / 2)) : (1 + Math.cos(((air - DRIFT_TOP) / (1 - DRIFT_TOP)) * Math.PI)) / 2) : glide.arc * 4 * air * (1 - air);
    this.focus.x = pos.x;
    // 턱을 넘을 때 화면은 폴짝거리지 않고 두 높이 사이를 고르게 잇는다.
    this.focus.y = Avatar.onHills ? pos.y - (ledge ? ledge.a + (ledge.b - ledge.a) * this.t * this.t * (3 - 2 * this.t) : ground) - float * 0.4 : pos.y;

    const walking = this.t < 1 && !this.airborne && !glide;
    const hop = walking ? STEP_HOP * Math.sin(Math.PI * this.t) : 0;
    const lift = this.airborne ? JUMP_HEIGHT * 4 * this.t * (1 - this.t) : hop + float;
    const knock = this.knockAmount;
    const drawX = pos.x + this.knockX * KNOCK_DISTANCE * knock + this.poseX;
    const drawY = pos.y + this.knockY * KNOCK_DISTANCE * 0.6 * knock - lift + this.poseY - ground;
    const idleFrame = Math.floor(this.scene.time.now / IDLE_FRAME_MS) % 2;
    // 걷기: 한 칸이 반 걸음 두 장(walk0·1 또는 walk2·3), 걸음마다 발을 바꾼다.
    const side = this.back ? 'b' : 'f';
    const frame = walking ? WALK_FRAMES[side][this.stepFrame * 2 + (this.t >= 0.5 ? 1 : 0)] : IDLE_FRAMES[side][idleFrame];
    const hand = handSpot(frame);
    // 공중에서는 넘어가는 벽보다 앞에 그려져야 벽에 가리지 않는다.
    // 언덕 맵의 대각선 점프는 두 칸 가운데 앞쪽 칸까지만 앞으로 둔다(앞의 절벽 위로 올라와 그려지지 않게).
    const depth = glide && !glide.flat && this.t > 0.04 && this.t < 0.97
      ? GLIDE_DEPTH
      : this.airborne
      ? (Avatar.onHills ? Math.max(depthOf(this.from.x, this.from.y), depthOf(this.tile.x, this.tile.y)) : stepDepth(this.from.x, this.from.y, this.tile.x, this.tile.y)) + 1
      : (ledge ? hopDepth(ledge, ground, depthOf(x, y)) : depthOf(x, y)) + (glide?.ride ? 9 : 1);
    if (glide?.ride) this.image.setAlpha(glide.ride.alpha(this.t));
    this.showFrame(frame);
    this.image
      .setPosition(drawX, drawY)
      .setFlipX(this.flip)
      .setRotation(this.knockX * KNOCK_LEAN * knock + this.poseLean + (glide && !glide.flat && !glide.leap ? Math.sin(this.t * Math.PI * 2) * (glide.drift ? DRIFT_LEAN : 0.14) : 0) + (glide?.slip ? -Math.sign(gridToWorld(this.tile.x, this.tile.y).x - gridToWorld(this.from.x, this.from.y).x) * SLIP_LEAN * Math.min(1, this.t * 7, (1 - this.t) * 4) : 0));
    keepDepth(this.image, depth);
    keepDepth(this.shadow.setPosition(pos.x, pos.y - (ledge ? hopGround(ledge, ground, this.t) : ground)), ledge ? depth - 1 : depthOf(x, y));
    if (glide?.ride) this.shadow.setAlpha(0);
    else if (glide?.leap) this.shadow.setAlpha(1 - 0.7 * Math.sin(Math.PI * air));
    else if (glide && !glide.flat) this.shadow.setAlpha(this.t < 0.08 || this.t > 0.92 ? 1 : 0);

    if (this.bike) this.syncBike(drawX, drawY, depth);
    if (this.eating) this.syncEating(drawX, drawY - 8, depth, this.back, this.flip);

    if (this.torch) {
      const lit = this.torchLit && !this.bike;
      this.torch.setVisible(lit);
      if (lit) {
        // 손잡이 칸을 그 장의 손 칸에(body.json hand, 뒤집으면 거울 자리). 점프는 drawY에 들어 있다.
        const at = this.flip ? hand.right : hand.left;
        const tx = drawX + at.dx;
        const ty = drawY + at.dy;
        const name = `torch-${this.flip ? 'r' : 'l'}${TORCH_ORDER[Math.floor(this.scene.time.now / TORCH_FRAME_MS) % TORCH_ORDER.length]}`;
        if (this.torch.frame.name !== name) this.torch.setFrame(name);
        if (this.torch.x !== tx || this.torch.y !== ty) this.torch.setPosition(tx, ty);
        keepDepth(this.torch, depth + 0.5);
        this.flame.x = tx - TORCH_GRIP.x + TORCH_FLAME.x;
        this.flame.y = ty - TORCH_GRIP.y + TORCH_FLAME.y;
      }
    }

    // 겨누는 중이면 겨눈 쪽, 아니면 고른 무기를 내려 든 자세(모든 맵, 2026-11-28 weapon-glow.md 14-1). 쓰러지면 숨긴다.
    const aiming = this.aimAngle !== null;
    const armed = (aiming || this.carryKind !== null) && !this.isDown && !this.hidden && !this.eating && !this.bike;
    this.gun.setVisible(armed);
    if (armed) {
      let angle: number;
      let bob = 0;
      if (aiming) angle = this.aimAngle! + (this.swingT < 1 ? (this.swingT - 0.5) * SWING_ARC : 0);
      else {
        angle = this.back ? (this.flip ? -REST_ANGLE : REST_ANGLE - Math.PI) : this.flip ? REST_ANGLE : Math.PI - REST_ANGLE;
        // 내려 든 무기는 그 장의 손 높이를 따라 오르내린다(쉬는 둘째 장 1px 아래, 걸을 때 팔 흔들기).
        bob = hand.bob;
      }
      const flipY = Math.abs(angle) > Math.PI / 2;
      const gx = drawX + Math.cos(angle) * HAND_REACH;
      const gy = drawY - HAND_HEIGHT + bob + Math.sin(angle) * HAND_REACH * 0.5;
      this.gun.setPosition(gx, gy).setRotation(angle).setFlipY(flipY);
      keepDepth(this.gun, Math.sin(angle) < 0 ? depth - 0.5 : depth + 0.5);
      if (this.tier) this.syncGold(gx, gy, angle, flipY, depth);
    } else this.hideGoldLights();
  }

  /**
   * 금빛 무기(weapon-glow.md 5·13절): 지금 칸을 골라 바뀔 때만 setFrame, 밤이면 같은 칸의 빛 그림을 무기에 겹치고,
   * +30 총이면 쏜 뒤 0.12초 총구 터짐을 총구에 둔다. 화면 밖이면 칸을 고르지 않고 빛·효과를 숨긴다.
   */
  private syncGold(x: number, y: number, angle: number, flipY: boolean, depth: number) {
    if (!this.onScreen(x, y)) {
      this.hideGoldLights();
      return;
    }
    const now = this.scene.time.now;
    const bright = this.tier === 2;
    const order = bright ? GOLD_BRIGHT_ORDER : GOLD_SOFT_ORDER;
    const frame = this.goldRow + order[Math.floor((now + this.goldPhase) / (bright ? GOLD_BRIGHT_MS : GOLD_SOFT_MS)) % order.length];
    if (frame !== this.goldFrame) {
      this.goldFrame = frame;
      this.gun.setFrame(frame, false, false);
      Avatar.goldFrameSets++;
    }

    // 밤 빛 그림: 몸 앞에 든 무기만. 몸 뒤로 든 무기(뒷모습, 위로 겨눔)는 빛을 덮개 위에 두면 몸 위로 무기 빛이 비치고,
    // 몸 아래에 두면 사람 사이에 가산 그림이 끼어 그리기 묶음이 끊겨(120명 밤 그리기 약 0.57 → 0.85ms) 빛을 끈다(제가 정한 것).
    const night = this.goldNight;
    if (night.strength > 0 && Math.sin(angle) >= 0) {
      let glow = this.glow;
      if (!glow) glow = this.glow = this.scene.add.image(0, 0, ensureGold(this.scene, 'light'), frame).setBlendMode(Phaser.BlendModes.ADD);
      if (frame !== this.glowFrame) {
        this.glowFrame = frame;
        glow.setFrame(frame, false, false);
        Avatar.goldFrameSets++;
      }
      if (glow.originX !== this.gun.originX || glow.originY !== this.gun.originY) glow.setOrigin(this.gun.originX, this.gun.originY);
      if (glow.alpha !== night.strength) glow.setAlpha(night.strength);
      keepDepth(glow.setPosition(x, y).setRotation(angle).setFlipY(flipY).setVisible(true), night.lightDepth);
    } else if (this.glow?.visible) this.glow.setVisible(false);

    if (this.muzzleFrame === -1) return;
    const k = Math.floor((now - this.muzzleAt) / GOLD_MUZZLE.ms);
    if (k >= GOLD_MUZZLE.frames || !bright) {
      this.muzzle?.setVisible(false);
      this.muzzleFrame = -1;
      return;
    }
    const muzzle = (this.muzzle ??= this.scene.add.image(0, 0, ensureGold(this.scene, 'muzzle'), 0));
    if (k !== this.muzzleFrame) {
      this.muzzleFrame = k;
      muzzle.setFrame(k);
      Avatar.goldFrameSets++;
    }
    // 총구 자리: 손잡이에서 총구까지(그림 안)를 무기와 같이 뒤집고 돌린다.
    const art = GOLD_HELD[this.weapon as GoldWeapon];
    const tx = art.tipX - art.x;
    const ty = (flipY ? -1 : 1) * (art.tipY - art.y);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    muzzle.setPosition(x + cos * tx - sin * ty, y + sin * tx + cos * ty).setRotation(angle).setFlipY(flipY).setVisible(true);
    keepDepth(muzzle, night.fxDepth ?? depth + 1);
  }

  destroy() {
    this.stopEating();
    this.setBike(null);
    this.pet?.destroy();
    this.pet = null;
    this.image.destroy();
    lookTextures(this.scene).release(this.texture);
    this.torch?.destroy();
    this.gun.destroy();
    this.glow?.destroy();
    this.goldSlash?.box.destroy();
    this.muzzle?.destroy();
    this.shadow.destroy();
  }
}
