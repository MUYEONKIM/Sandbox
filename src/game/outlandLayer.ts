import type Phaser from 'phaser';
import { worldRect } from '../art/ground';
import { type FarLit, outlandFog, outlandLit, outlandTownLit, type OutlandFrame, paintOutlandSteps, type TownLit } from '../art/outlandArt';
import { ensureFarLit, FAR_LIT_TEXTURE, farLitFrame } from '../art/farWindows';
import { farmFog, paintFarmOutlandSteps } from '../art/farmOutland';
import { generateMap } from './map';
import { TOUCH } from '../ui/touch';
import { hillMap, hillSize, isHillMap, type HillMapId } from './hillMaps';
import { type FloorBaker, propArt, removeFloorTexture } from './interiorTurn';
import { turnPoint } from '../iso';
import type { StillThing } from '../art/stillSea';
import { hasSprite } from '../art/sprites';
import { hillView } from './terrain';

/** 맵을 보여 준 뒤에 다 구워진 바깥 땅이 나타나는 시간(ms) */
const FOG_LIFT_MS = 700;
/** 울타리 밖 도시(outland.ts town)의 켜진 창을 모은 한 장. 지금 깔린 방향의 것만 둔다. */
const TOWN_LIT_TEXTURE = 'town-lit';
/** 밤이 되고 걷힐 때 먼 건물의 창 불빛이 바뀌는 시간(ms, 밤 덮개와 같음) */
const LIT_FADE_MS = 2500;
/** 농장(2026-12-24, farmLand.ts): 맵 틀에서 카메라가 더 나가는 만큼(px). 바깥 들판이 보이게 다른 맵보다 넓다(제가 정한 것). */
export const FARM_VIEW_PAD = { x: 160, y: 200 };

/**
 * 네 방향의 바닥을 다 두기에는 무거운 맵인지: 휴대폰의 놀이공원(한 방향 45 MiB)과 강변(39 MiB)은 지금 방향과 양옆 방향만 둔다.
 * 다른 맵은 넷을 합쳐 142 MiB 아래라 모두 두고, 그래서 화면을 연달아 돌려도 기다리지 않는다.
 */
export const threeSided = (id: string) => TOUCH && (id === 'fairgate' || id === 'cityriver');

/** 맵 바깥의 땅(outland.ts) 그림 한 장을 바닥 밑에 깐다. 방향마다 한 장이고, 맵을 떠나면 그 맵의 것을 모두 내린다(한 번에 지금 맵 하나의 것만 남음). */
export class OutlandLayer {
  readonly image: Phaser.GameObjects.Image;
  private shown: string | null = null;
  /**
   * 밤에 먼 건물의 창에 켜는 불(2026-12-25, art/farWindows.ts): 켜진 창만 찍은 작은 그림을 건물 자리에 겹친다(밤 덮개 위, 한 맵에 80장까지).
   * 굽는 때 자리를 적어 두고(outlandLit) 그림을 깔 때와 시간대가 바뀔 때만 놓는다. 매 프레임 하는 일은 없다.
   */
  private readonly lit = new Map<string, readonly FarLit[]>();
  private readonly townLit = new Map<string, TownLit>();
  private readonly litBox: Phaser.GameObjects.Container;
  private night = false;
  /** 지금 깔려 있는 텍스처 이름(없으면 빈 글자) */
  get showing() {
    return this.shown ? this.image.texture.key : '';
  }

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
    /** 맵 틀에서 카메라가 더 나가는 만큼(px) */
    private readonly pad: { x: number; y: number },
    /** 창 불빛의 깊이(밤 덮개 위) */
    litDepth: number,
  ) {
    this.litBox = scene.add.container(0, 0).setDepth(litDepth).setVisible(false);
    this.image = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(depth).setVisible(false);
  }

  /** 바깥 땅이 있는 맵이면 그 자료 */
  of(id: string) {
    return isHillMap(id) ? (hillMap(id).outland ?? null) : null;
  }

  /** 바깥 땅 그림을 까는 맵인지(언덕 맵 가운데 바깥 땅이 있는 것과 농장) */
  has(id: string) {
    return id === 'farm' || this.of(id) !== null;
  }

  /** 카메라 바탕색(그림의 가장자리와 같은 안개색). 바깥 땅이 없는 맵이면 null */
  fog(id: string, snow: boolean) {
    if (id === 'farm') return farmFog(snow);
    const out = this.of(id);
    return out && outlandFog(out, snow);
  }

  key(id: string, r: number) {
    return `outland-${id}-r${r}`;
  }

  /** 그 방향 그림이 있는지. 바깥 땅이 없는 맵이면 늘 true */
  ready(id: string, r: number) {
    return !this.has(id) || this.scene.textures.exists(this.key(id, r));
  }

  /** 그 방향 그림이 있으면 true. 없으면 굽기 줄에 넣고(urgent면 맨 앞) false */
  want(baker: FloorBaker, id: string, r: number, snow: boolean, urgent: boolean) {
    if (id === 'farm') return this.ready(id, r) || baker.wantKey(id, r, this.key(id, r), () => paintFarmOutlandSteps(r, this.farmFrame(), snow), urgent);
    if (!isHillMap(id) || this.ready(id, r)) return true;
    return baker.wantKey(id, r, this.key(id, r), () => this.job(id, r, snow), urgent);
  }

  /** 카메라가 갈 수 있는 범위. 큰 화면(2560 × 1440)에서는 배율 1에 보이는 만큼 넓힌다. 그보다 큰 화면의 바깥은 안개색 바탕이다. */
  private frame(id: HillMapId): OutlandFrame {
    const rect = worldRect(hillSize(hillMap(id)));
    const { width: screenW, height: screenH } = this.scene.scale;
    const width = Math.ceil(Math.max(rect.width + this.pad.x * 2, Math.min(screenW, 2560)) / 2) * 2;
    const height = Math.ceil(Math.max(rect.height + this.pad.y * 2, Math.min(screenH, 1440)) / 2) * 2;
    return { left: Math.round(rect.left + rect.width / 2 - width / 2), top: Math.round(rect.height / 2 - height / 2), width, height, covers: screenW <= width && screenH <= height };
  }

  /** 농장의 그림 범위: 맵 틀 46칸에 FARM_VIEW_PAD, 큰 화면에서는 배율 1에 보이는 만큼 */
  private farmFrame(): OutlandFrame {
    const rect = worldRect(46);
    const { width: screenW, height: screenH } = this.scene.scale;
    const width = Math.ceil(Math.max(rect.width + FARM_VIEW_PAD.x * 2, Math.min(screenW, 2560)) / 2) * 2;
    const height = Math.ceil(Math.max(rect.height + FARM_VIEW_PAD.y * 2, Math.min(screenH, 1440)) / 2) * 2;
    return { left: Math.round(rect.left + rect.width / 2 - width / 2), top: Math.round(rect.height / 2 - height / 2), width, height };
  }

  /** 그 방향 그림을 나눠 굽는 일(FloorBaker). 맵에 들어가는 프레임에 네 방향을 줄에 넣으므로 셈은 굽기 시작할 때 한다. */
  *job(id: HillMapId, r: number, snow: boolean): Generator<void, HTMLCanvasElement, void> {
    const data = hillMap(id);
    const canvas = yield* paintOutlandSteps(data, data.outland!, hillView(generateMap(id).hill!, r), this.frame(id), snow, data.outland!.still || data.outland!.town || data.outland!.townSouth ? this.things(id, r) : undefined, id);
    const lit = outlandLit(canvas);
    if (lit.length) this.lit.set(this.key(id, r), lit);
    const town = outlandTownLit(canvas);
    if (town) this.townLit.set(this.key(id, r), town);
    return canvas;
  }

  /** 맵 안에 선 물건들(잔잔한 물에 비치거나, 바깥 도시의 켜진 창을 가리는 것): 그 방향에서 보이는 그림과 놓인 자리 */
  private things(id: HillMapId, r: number): StillThing[] {
    const { hill, size } = generateMap(id);
    const data = hillMap(id);
    return [...(data.props ?? []), ...(data.outland!.town || data.outland!.townSouth ? (data.buildings ?? []) : []), ...data.trees.map((t) => ({ ...t, w: 1, d: 1 }))].flatMap(({ sprite, x, y, w, d }) => {
      const { name, flip } = propArt(sprite, w, d, hasSprite, r);
      if (!hasSprite(name) || hill!.isOutside(x, y)) return [];
      const a = turnPoint(x, y, r, size);
      const b = turnPoint(x + w, y + d, r, size);
      return [{ name, flip, vx: Math.min(a.x, b.x), vy: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), d: Math.abs(a.y - b.y), level: hill!.levelAt(x, y) }];
    });
  }

  /** 맵에 들어왔거나 방향이 바뀌었거나 그림이 다 구워졌을 때: 있으면 깔고, 없으면 숨긴다(안개색 바탕이 보임). late면 안개가 걷히듯 나타난다. */
  show(id: string, r: number, late = false) {
    this.scene.tweens.killTweensOf(this.image);
    this.image.setAlpha(1);
    const key = this.key(id, r);
    const farm = id === 'farm';
    const on = (farm || (this.of(id) !== null && isHillMap(id))) && this.scene.textures.exists(key);
    this.shown = on ? id : null;
    this.image.setVisible(on);
    this.dressLit(late ? FOG_LIFT_MS : 0);
    if (!on || !(farm || isHillMap(id))) return;
    const frameOf = () => (isHillMap(id) ? this.frame(id) : this.farmFrame());
    const { left, top } = frameOf();
    const { width, height } = this.scene.textures.get(key).getSourceImage();
    // 화면 크기가 바뀌기 전에 구운 그림도 가운데가 같다.
    const now = frameOf();
    // 마주 보는 방향은 두지 않는 맵(threeSided, GameScene.applyWorkGround와 같음)
    const far = this.key(id, (r + 2) % 4);
    if (threeSided(id) && far !== this.image.texture.key) {
      this.lit.delete(far);
      this.townLit.delete(far);
      removeFloorTexture(this.scene.textures, far);
    }
    this.image.setTexture(key).setPosition(left + (now.width - width) / 2, top + (now.height - height) / 2);
    if (late) this.scene.tweens.add({ targets: this.image.setAlpha(0), alpha: 1, duration: FOG_LIFT_MS });
  }

  /**
   * 맵을 떠날 때: 이 맵의 그림을 네 방향 모두 GPU에서 내린다(2026-12-21 PM "한 번에 지금 맵 하나의 바깥 그림만 남게", 휴대폰 메모리).
   * 다시 들어오면 새로 굽는다. 같은 맵에 다시 서는 것(to가 같음)이면 그대로 둔다.
   * keep이면 숨기기만 하고 그림은 둔다: 그 맵의 건물 안으로 들어가는 것이라 곧 돌아온다(2026-12-26, GameScene.outside). 내릴 때는 drop을 부른다.
   */
  leave(id: string, to: string, keep = false) {
    this.scene.tweens.killTweensOf(this.image);
    this.image.setVisible(false).setTexture('__DEFAULT');
    this.shown = null;
    this.dressLit(0);
    if (!keep && to !== id) this.drop(id);
  }

  /** 지금 있지 않은 맵의 그림을 네 방향 모두 내린다. */
  drop(id: string) {
    for (let k = 0; k < 4; k++) {
      this.lit.delete(this.key(id, k));
      this.townLit.delete(this.key(id, k));
      if (this.has(id)) removeFloorTexture(this.scene.textures, this.key(id, k));
    }
  }

  /** 밤(저녁 시간대)인지 알린다. 바뀌면 창 불빛을 켜거나 끈다(fade면 천천히). */
  setNight(night: boolean, fade: boolean) {
    if (night === this.night) return;
    this.night = night;
    if (night || !fade || !this.litBox.visible) return this.dressLit(fade ? LIT_FADE_MS : 0);
    this.scene.tweens.killTweensOf(this.litBox);
    this.scene.tweens.add({ targets: this.litBox, alpha: 0, duration: LIT_FADE_MS, onComplete: () => this.dressLit(0) });
  }

  /** 화면을 돌리는 동안에는 창 불빛을 내린다. 다 돌고 그림을 다시 깔 때(show) 새 방향 자리에 놓는다. */
  hideLit() {
    this.scene.tweens.killTweensOf(this.litBox);
    this.litBox.setVisible(false);
  }

  /** 다 돌았을 때: 내려 둔 창 불빛을 지금 깔린 그림의 자리에 다시 놓는다. */
  showLit() {
    if (!this.litBox.visible) this.dressLit(FOG_LIFT_MS);
  }

  /** 지금 깔린 그림의 창 불빛을 다시 놓는다(밤이 아니거나 그림이 없으면 치운다). fadeMs가 있으면 그 시간 동안 나타난다. */
  private dressLit(fadeMs: number) {
    this.scene.tweens.killTweensOf(this.litBox);
    this.litBox.removeAll(true);
    if (this.scene.textures.exists(TOWN_LIT_TEXTURE)) this.scene.textures.remove(TOWN_LIT_TEXTURE);
    const key = this.night && this.shown ? this.image.texture.key : '';
    const spots = this.lit.get(key);
    const town = this.townLit.get(key);
    this.litBox.setVisible(!!(spots || town));
    if (!spots && !town) return;
    if (spots) ensureFarLit(this.scene);
    for (const { base, kind, x, y, flip, alpha } of spots ?? []) {
      this.litBox.add(this.scene.add.image(x, y, FAR_LIT_TEXTURE, farLitFrame(base, kind)).setOrigin(0, 0).setFlipX(flip).setAlpha(alpha));
    }
    if (town) {
      const sheet = this.scene.textures.addCanvas(TOWN_LIT_TEXTURE, town.sheet)!;
      town.spots.forEach(({ x, y, sx, sy, w, h, alpha }, n) => {
        sheet.add(n + 1, 0, sx, sy, w, h);
        this.litBox.add(this.scene.add.image(x, y, TOWN_LIT_TEXTURE, n + 1).setOrigin(0, 0).setAlpha(alpha));
      });
    }
    this.litBox.setAlpha(fadeMs ? 0 : 1);
    if (fadeMs) this.scene.tweens.add({ targets: this.litBox, alpha: 1, duration: fadeMs });
  }

  /** 켜 놓은 창 불빛 그림 수(확인용) */
  get litCount() {
    return this.litBox.visible ? this.litBox.length : 0;
  }

  /** 도는 애니메이션이 비틀 그림(없으면 null) */
  get turning() {
    return this.shown ? this.image : null;
  }
}
