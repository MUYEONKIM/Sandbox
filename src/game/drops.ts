import type Phaser from 'phaser';
import { goldTier, paintGlow, paintGoldPile, paintMemoNote, paintSparkle } from '../art/drops';
import type { Art } from '../art/props';
import { spriteUrl } from '../art/sprites';
import { paintItem } from '../items';
import { depthOf, tileCenter } from '../iso';
import type { GroundItem } from '../net/session';

/** 별 하나가 켜졌다 꺼지는 시간과, 다시 켜질 때까지 쉬는 시간 (ms) */
const TWINKLE_MS = 420;
const REST_MS = 700;
/** 바닥 빛이 한 번 밝아졌다 어두워지는 시간 (ms) */
const GLOW_MS = 900;
/** 별이 뜨는 범위: 물건 가운데에서 좌우, 위로 (월드 픽셀) */
const SPARKLE_SPREAD_X = 9;
const SPARKLE_SPREAD_UP = 12;

/** 땅에 떨어진 물건 그림 크기(px) */
const STUFF_PX = 16;
/** 붕어·풀 그림: 펫 먹이 목록·일터 아이콘과 같다(ui/office.ts PLACE_ICONS 낚시터·채집장) */
const STUFF_ICONS: Record<string, string> = { rebel_carp: 'buttons0007', roadside_grass: 'buttons0001' };

/**
 * 땅에 떨어진 물건(2026-11-30 ②) 그림: 거둔 작물은 다 자란 모습(씨앗 아이콘과 같음), 붕어·풀은 일터 아이콘.
 * 일터 아이콘은 미리 읽지 않은 그림이라 읽히면 칸에 그리고 ready로 텍스처를 고친다.
 */
function paintStuff(id: string, ready: () => void): Art {
  const canvas = document.createElement('canvas');
  canvas.width = STUFF_PX;
  canvas.height = STUFF_PX;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const draw = (src: CanvasImageSource, w: number, h: number) => {
    const k = Math.min(STUFF_PX / w, STUFF_PX / h);
    const dw = Math.round(w * k);
    const dh = Math.round(h * k);
    ctx.drawImage(src, Math.round((STUFF_PX - dw) / 2), STUFF_PX - dh, dw, dh);
  };
  const icon = STUFF_ICONS[id];
  if (icon) {
    const image = new Image();
    image.onload = () => {
      draw(image, image.naturalWidth, image.naturalHeight);
      ready();
    };
    image.src = spriteUrl(icon);
  } else {
    const crop = paintItem(`seed_${id}` as Parameters<typeof paintItem>[0]);
    draw(crop, crop.width, crop.height);
  }
  return { canvas, ax: STUFF_PX / 2, ay: STUFF_PX - 1 };
}

interface Shown {
  item: GroundItem;
  image: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  sparkles: Phaser.GameObjects.Image[];
}

/**
 * 땅에 놓인 메모와 골드(2026-11-13 사용자 요청 "땅바닥에 놓인 아이템은 반짝반짝 빛난다").
 * 물건 둘레에서 별 두 개가 번갈아 켜지고, 켜질 때마다 자리를 옮긴다.
 * 같은 칸에 선 사람보다 뒤에, 뒤쪽 칸 사람보다 앞에 그린다(아바타는 depthOf + 1, 그림자는 depthOf).
 */
export class GroundItems {
  private readonly shown = new Map<number, Shown>();
  private readonly arts = new Map<string, Art>();

  /**
   * hidden(x, y)가 참인 칸의 것은 그리지 않고 줍기 안내에도 잡히지 않는다. 숨은 방 안에 놓인 것이 방 밖 사람 화면에서
   * 반짝여 방 자리가 드러나지 않게 한다(2026-11-15 사용자 보고). 판단이 바뀌면 refresh를 부른다.
   */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hidden: (x: number, y: number) => boolean = () => false,
    /** 칸의 땅 높이(px, 언덕 맵) */
    private readonly lift: (x: number, y: number) => number = () => 0,
  ) {}

  /** 숨길 칸이 바뀌었을 때(숨은 방이 열리거나 닫힐 때) 모든 것의 보임을 다시 정한다. */
  refresh() {
    for (const shown of this.shown.values()) this.applyHidden(shown);
  }

  private applyHidden(shown: Shown) {
    const visible = !this.hidden(shown.item.x, shown.item.y);
    for (const object of [shown.image, shown.glow, ...shown.sparkles]) object.setVisible(visible);
  }

  private art(key: string, paint: () => Art) {
    let art = this.arts.get(key);
    if (!art) {
      art = paint();
      this.arts.set(key, art);
      if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, art.canvas);
    }
    return art;
  }

  /** 맵의 것을 모두 바꾼다. 맵에 들어오거나 다시 붙었을 때 서버 목록으로 맞춘다. */
  set(items: GroundItem[]) {
    this.clear();
    for (const item of items) this.add(item);
  }

  add(item: GroundItem) {
    if (this.shown.has(item.id)) return;
    const { amount, stuff } = item;
    const key = stuff ? `drop-stuff-${stuff.id}` : amount === null ? 'drop-memo' : `drop-gold-${goldTier(amount)}`;
    const art = this.art(key, () =>
      stuff
        ? paintStuff(stuff.id, () => (this.scene.textures.get(key) as Phaser.Textures.CanvasTexture).refresh())
        : amount === null
          ? paintMemoNote()
          : paintGoldPile(goldTier(amount)),
    );
    if (!this.scene.textures.exists('drop-sparkle')) this.scene.textures.addCanvas('drop-sparkle', paintSparkle());
    if (!this.scene.textures.exists('drop-glow')) this.scene.textures.addCanvas('drop-glow', paintGlow());

    // 한 칸에 여럿 놓이면 조금씩 비켜 보이게 한다.
    const c = tileCenter(item.x, item.y);
    const x = c.x + ((item.id * 7) % 9) - 4;
    const y = c.y - this.lift(item.x, item.y) + ((item.id * 5) % 5) - 2;
    const depth = depthOf(item.x, item.y) + 0.2;
    const glow = this.scene.add.image(x, y, 'drop-glow').setDepth(depth - 0.05).setAlpha(0.35);
    this.scene.tweens.add({ targets: glow, alpha: 0.9, duration: GLOW_MS, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const image = this.scene.add
      .image(x, y, key)
      .setOrigin(art.ax / art.canvas.width, art.ay / art.canvas.height)
      .setDepth(depth);

    const sparkles = [0, 1].map((i) => {
      const star = this.scene.add.image(x, y, 'drop-sparkle').setDepth(depth + 0.1).setAlpha(0);
      const hop = () =>
        star.setPosition(
          x + Math.round((Math.random() * 2 - 1) * SPARKLE_SPREAD_X),
          y - 2 - Math.round(Math.random() * SPARKLE_SPREAD_UP),
        );
      hop();
      this.scene.tweens.add({
        targets: star,
        alpha: { from: 0, to: 1 },
        scale: { from: 0.5, to: 1.15 },
        duration: TWINKLE_MS,
        yoyo: true,
        repeat: -1,
        repeatDelay: REST_MS,
        delay: i * (TWINKLE_MS + REST_MS / 2) + (item.id % 5) * 90,
        onRepeat: hop,
      });
      return star;
    });
    const shown = { item, image, glow, sparkles };
    this.shown.set(item.id, shown);
    this.applyHidden(shown);
  }

  remove(id: number) {
    const shown = this.shown.get(id);
    if (!shown) return;
    this.scene.tweens.killTweensOf([...shown.sparkles, shown.glow]);
    for (const star of shown.sparkles) star.destroy();
    shown.glow.destroy();
    shown.image.destroy();
    this.shown.delete(id);
  }

  clear() {
    for (const id of [...this.shown.keys()]) this.remove(id);
  }

  /** 화면 회전(Q/E) 뒤: 놓인 것을 새 자리에 다시 그린다(빌라 방에 놓인 몇 개뿐이라 다시 만든다). */
  relayout() {
    if (this.shown.size) this.set([...this.shown.values()].map(({ item }) => item));
  }

  /** 칸 (x, y)에 놓인 것, 나중에 놓인 것부터 */
  at(x: number, y: number): GroundItem[] {
    const items: GroundItem[] = [];
    if (this.hidden(x, y)) return items;
    for (const { item } of this.shown.values()) if (item.x === x && item.y === y) items.push(item);
    return items.sort((a, b) => b.id - a.id);
  }
}
