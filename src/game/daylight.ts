import { XMAS } from './xmasFlag';
import type Phaser from 'phaser';
import { ensureLightHole, ensureTorchHole, TORCH_HOLE } from '../art/torch';
import type { LightHole } from './lights';

/**
 * 한국 시간(KST)에 따른 바깥 맵의 밝기(2026-11-13 사용자 요청 "아침, 노을, 저녁, 새벽 느낌을 화면 밝기로").
 * 시간 구간은 사용자가 고른 그대로다: 아침 06~17시 지금 밝기, 노을 17~19시 주황빛, 저녁 19~04시 어둡게, 새벽 04~06시 푸른빛.
 * 정각마다 바뀌고, 30초마다 시각을 확인한다. 건물 안과 전쟁터(늘 어두움)에는 쓰지 않는다.
 */
export type DayPhase = 'morning' | 'sunset' | 'evening' | 'dawn';

const CHECK_MS = 30_000;
const FADE_MS = 2500;
/** 횃불 구멍 덮개(DynamicTexture)의 키와 화면 밖 여유(월드 px). 카메라가 한 프레임에 움직이는 거리보다 넉넉해야 가장자리가 비지 않는다. */
const HOLE_COVER = 'torch-cover';
const HOLE_MARGIN = 64;
/** 내가 움직이지 않고 남의 횃불만 움직였을 때 다시 그리는 최소 간격(ms). 1초에 30번 */
const OTHERS_REDRAW_MS = 33;
/** 덮개 그림 자리를 이 px 계단으로 맞춘다(등 구멍만 있을 때 걷는 동안 매 프레임이 아니라 이만큼 움직일 때만 다시 그림). HOLE_MARGIN보다 작아야 한다. */
const HOLE_SNAP = 32;
/** 빛나는 장식품·가로등 구멍 진하기: 횃불(1)의 0.7(2026-12-02 사용자 "횃불의 0.7정도로는") */
const LAMP_HOLE_ALPHA = 0.7;

export interface Point {
  x: number;
  y: number;
}

/** 화면 전체에 덮는 색과 진하기. 아침은 덮지 않는다. */
const LOOK: Record<DayPhase, { color: number; alpha: number }> = {
  morning: { color: 0x000000, alpha: 0 },
  sunset: { color: 0xff6a2a, alpha: 0.22 },
  evening: { color: 0x101959, alpha: 0.46 },
  dawn: { color: 0x2e4a8c, alpha: 0.25 },
};
/** 시작마을과 같은 무늬의 바닥(fieldPattern.ts)이 깔린 맵의 밤: 눈과 풀이 보랏빛이 아니라 마을의 달빛처럼 푸르게 가라앉는다. */
const FIELD_NIGHT = XMAS ? { color: 0x0a2850, alpha: 0.48 } : { color: 0x04304f, alpha: 0.56 };

/** 창의 배경에 얹을 색(CSS). 바깥 맵에 덮는 것과 같다. 아침이면 빈 글 */
export function daylightShade(phase: DayPhase) {
  const { color, alpha } = LOOK[phase];
  return alpha ? `rgb(${color >> 16} ${(color >> 8) & 255} ${color & 255} / ${alpha * 100}%)` : '';
}

export function kstHour(now = Date.now()) {
  return Math.floor(now / 3_600_000 + 9) % 24;
}

export function phaseOf(hour: number): DayPhase {
  if (hour >= 6 && hour < 17) return 'morning';
  if (hour >= 17 && hour < 19) return 'sunset';
  if (hour >= 4 && hour < 6) return 'dawn';
  return 'evening';
}

export class Daylight {
  private readonly cover: Phaser.GameObjects.Rectangle;
  /**
   * 횃불 구멍을 낸 덮개(2026-11-24 횃불, 공유 노트 code-torch-check-1124.md 1장 C): 화면 크기의 흰 DynamicTexture에 횃불마다 구멍 그림을
   * 지우기로 찍고, 시간대 색으로 물들여 사각형 덮개 대신 보인다. 횃불이 화면에 없으면 숨기고 사각형을 쓴다(평소 비용 0).
   */
  private holeTex: Phaser.Textures.DynamicTexture | null = null;
  private holeImage: Phaser.GameObjects.Image | null = null;
  private holesOn = false;
  private color = 0x000000;
  /** 지난번에 그린 화면 자리·내 횃불(mine)과 남의 횃불(others), 그린 시각 */
  private drawnMine = '';
  private drawnOthers = '';
  private drawnAt = 0;
  /** 성능 확인용: 구멍 덮개를 다시 그린 횟수와 마지막 한 번 그리는 데 든 시간(ms, CPU) */
  holeDraws = 0;
  holeMs = 0;
  /** 성능 확인용: 마지막으로 그릴 때 찍은 등 구멍 수 */
  lampHoles = 0;
  private phase: DayPhase = phaseOf(kstHour());
  private outdoor = false;
  private town = false;
  private field = false;
  /** 실제 시각 대신 쓰는 시간대(불을 끈 방은 'evening'). 있으면 건물 안이어도 바깥 맵처럼 덮고 횃불 구멍을 낸다. */
  private forced: DayPhase | null = null;
  /** 시간대 대신 늘 덮는 색(지옥 던전처럼 분위기가 정해진 맵) */
  private mood: { color: number; alpha: number } | null = null;
  /** 시간대가 정해지거나 바뀔 때 부른다(등 빛이 진하기를 맞춘다, lights.ts). fade면 2.5초 동안 바뀌는 중이다. */
  onPhase: ((phase: DayPhase, fade: boolean) => void) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
  ) {
    this.cover = scene.add.rectangle(0, 0, 1, 1, 0x000000, 0).setOrigin(0, 0).setDepth(depth);
    scene.time.addEvent({ delay: CHECK_MS, loop: true, callback: () => this.check() });
  }

  /** 처음 맵에 들어갈 때 구멍 그림(횃불, 등 크기 3~7)을 한 번 만들어 둔다(그리는 중에 만들면 한 프레임 멈춤). 걸린 시간(ms, 확인용) */
  holeArtMs = -1;

  /** 맵에 들어갈 때 부른다. outdoor면 그 맵 범위(월드 좌표)를 시간대 색으로, mood가 있으면 그 색으로 덮는다. */
  setMap(outdoor: boolean, left: number, top: number, width: number, height: number, mood: { color: number; alpha: number } | null = null, town = false, field = false) {
    this.town = town;
    this.field = field;
    if (this.holeArtMs < 0) {
      const started = performance.now();
      ensureTorchHole(this.scene);
      for (let sixths = 2; sixths <= 7; sixths++) ensureLightHole(this.scene, sixths);
      this.holeArtMs = performance.now() - started;
    }
    this.outdoor = outdoor;
    this.mood = mood;
    this.forced = null;
    this.scene.tweens.killTweensOf(this.cover);
    this.cover.setPosition(left, top).setSize(width, height);
    this.paint(false);
  }

  private check() {
    const phase = phaseOf(kstHour());
    if (phase === this.phase) return;
    this.phase = phase;
    if (!this.forced) this.paint(true);
  }

  /** 지금 화면에 쓰는 시간대(정해 둔 것이 있으면 그것) */
  get moonlit() {
    return this.outdoor && !this.mood && !this.forced && this.current === 'evening';
  }

  get current() {
    return this.forced ?? this.phase;
  }

  /** 실제 시각과 상관없이 이 시간대로 덮는다(null이면 되돌림). 맵을 옮기면(setMap) 풀린다. fade면 2.5초 동안 바뀐다. */
  force(phase: DayPhase | null, fade: boolean) {
    if (phase === this.forced) return;
    this.forced = phase;
    this.paint(fade);
  }

  private paint(fade: boolean) {
    const phase = this.current;
    this.onPhase?.(phase, fade);
    const { color, alpha } = this.mood ?? (this.field && phase === 'evening' ? FIELD_NIGHT : LOOK[phase]);
    const target = this.moonlit && this.town ? alpha * 0.5 : this.mood ? alpha : this.outdoor || this.forced ? alpha : 0;
    this.color = color;
    this.holeImage?.setTint(color);
    this.cover.setFillStyle(color, 1);
    this.scene.tweens.killTweensOf(this.cover);
    if (fade) this.scene.tweens.add({ targets: this.cover, alpha: target, duration: FADE_MS });
    else this.cover.setAlpha(target);
  }

  /** 횃불 구멍을 낼 수 있는 덮개인지: 바깥 맵의 시간대 덮개(지옥 분위기 색과 전쟁터 어둠은 그대로 둔다) */
  private get holeable() {
    return (this.outdoor || this.forced !== null) && !this.mood;
  }

  /**
   * 매 프레임(GameScene.update) 부른다. view는 카메라 화면 범위(월드), mine은 내 횃불 발밑, others는 화면 안 남의 횃불 발밑(가까운 8명까지),
   * lamps는 빛나는 장식품·가로등 바닥 점(Lights.holes, lampsVersion이 바뀔 때만 다름).
   * 바뀐 것이 없으면 아무것도 하지 않는다. 내 횃불이 움직이거나 화면이 32px 계단을 넘으면 바로, 남만 움직이면 1초에 30번까지 다시 그린다.
   */
  setHoles(view: Phaser.Geom.Rectangle, mine: Point | null, others: readonly Point[], now: number, lamps: readonly LightHole[] = [], lampsVersion = 0) {
    const want = this.holeable && (mine !== null || others.length > 0 || lamps.length > 0) && this.cover.alpha > 0;
    if (!want) {
      if (this.holesOn) {
        this.holesOn = false;
        this.holeImage?.setVisible(false);
        this.cover.setVisible(true);
        this.drawnMine = this.drawnOthers = '';
      }
      return;
    }
    const w = Math.ceil((Math.ceil(view.width) + HOLE_MARGIN * 2) / 2) * 2;
    const h = Math.ceil((Math.ceil(view.height) + HOLE_MARGIN * 2) / 2) * 2;
    if (!this.holeTex) {
      ensureTorchHole(this.scene);
      this.holeTex = this.scene.textures.addDynamicTexture(HOLE_COVER, w, h)!;
      this.holeImage = this.scene.add.image(0, 0, HOLE_COVER).setOrigin(0, 0).setDepth(this.depth).setTint(this.color);
    } else if (this.holeTex.width !== w || this.holeTex.height !== h) {
      this.holeTex.setSize(w, h);
      this.holeImage!.setSize(w, h).setFrame(this.holeTex.get());
      this.drawnMine = '';
    }
    const left = Math.floor((view.x - HOLE_MARGIN) / HOLE_SNAP) * HOLE_SNAP;
    const top = Math.floor((view.y - HOLE_MARGIN) / HOLE_SNAP) * HOLE_SNAP;
    const spot = (p: Point) => `${Math.round(p.x) - left},${Math.round(p.y) - top}`;
    const mineKey = `${left},${top},${w},${h},${mine ? spot(mine) : ''},${lamps.length ? lampsVersion : ''}`;
    const othersKey = others.map(spot).join(';');
    const image = this.holeImage!;
    if (image.alpha !== this.cover.alpha) image.setAlpha(this.cover.alpha);
    if (!this.holesOn) {
      this.holesOn = true;
      image.setVisible(true);
      this.cover.setVisible(false);
    } else if (mineKey === this.drawnMine && (othersKey === this.drawnOthers || now - this.drawnAt < OTHERS_REDRAW_MS)) {
      return;
    }
    const started = performance.now();
    const tex = this.holeTex;
    tex.fill(0xffffff, 1);
    // 프레임을 찍을 때 (x, y)는 그림 가운데다. 등 구멍은 그림 밖이면 건너뛴다(구멍 반지름은 횃불 것 × sixths/6, 넉넉히 140px 기준).
    let lampsDrawn = 0;
    for (const lamp of lamps) {
      const x = Math.round(lamp.x) - left;
      const y = Math.round(lamp.y) - top;
      const r = (140 * lamp.sixths) / 6;
      if (x < -r || y < -r || x > w + r || y > h + r) continue;
      tex.erase(ensureLightHole(this.scene, lamp.sixths), x, y, LAMP_HOLE_ALPHA);
      lampsDrawn++;
    }
    this.lampHoles = lampsDrawn;
    for (const p of mine ? [mine, ...others] : others) tex.erase(TORCH_HOLE, Math.round(p.x) - left, Math.round(p.y) - top);
    tex.render();
    if (image.x !== left || image.y !== top) image.setPosition(left, top);
    this.drawnMine = mineKey;
    this.drawnOthers = othersKey;
    this.drawnAt = now;
    this.holeDraws++;
    this.holeMs = performance.now() - started;
  }
}
