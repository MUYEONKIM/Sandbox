import type Phaser from 'phaser';
import type { HillCover, HillCovers } from '../art/terrainArt';
import { depthOf, tileCenter, tileCorner, viewTurn } from '../iso';
import type { BlockChunks } from './blockChunks';
import { coverQuads, reliefQuads } from './hillTurn';
import { HIDE_REACH, hillView, TERRACE, type Hill } from './terrain';
import { uvOf, type Mover } from './turnMotion';

type Image = Phaser.GameObjects.Image;

/**
 * 언덕 맵에서 장면에 세우는 것(2026-12-19 언덕 1단계): 뒤의 낮은 땅을 가리는 칸의 그림(art/terrainArt.ts가 바닥을 구울 때 같이 담은 것).
 * - 깊이는 그 칸에 선 것보다 8 뒤다. 같은 단의 바로 뒤 칸에서 걸어 나오는 사람의 발을 자르지 않고, 뒤의 낮은 칸에 선 사람은 가린다.
 * - 그림 아래의 바닥 그림에도 같은 절벽이 그려져 있어서, 반투명하게 하면 그 뒤의 사람만 비친다.
 * - 높낮이가 없는 맵에서는 아무것도 하지 않는다.
 */
export const COVER_DEPTH = -8;
/** 가리는 칸 위에 깐 바닥 타일과 칸 표시(길 표시, 놓기 미리보기 칸 등) */
export const COVER_TILE_DEPTH = -7.9;
export const COVER_MARK_DEPTH = -7.8;

/** 내 캐릭터의 가슴까지 가리는 절벽의 불투명도. 아래 바닥 그림에 같은 절벽이 있어 지형은 그대로 보이므로 낮게 잡는다(3·4단은 여러 칸이 겹쳐 가린다). */
const FADED = 0.2;
const FADE_MS = 120;
/** 발에서 이만큼 위(아트 px)까지 가려지면 반투명하게 한다(1단 절벽은 허리 아래만 가려 그대로 둠). */
const CHEST = 16;

const coverKey = (id: string, r: number) => `hill-${id}-r${r}`;

export class HillLayer {
  /** 텍스처 이름 → 담긴 그림들 */
  private readonly sheets = new Map<string, HillCover[]>();
  /** 지금 세운 그림들(깊이가 같고 나란한 칸을 몇 개씩 묶은 것) */
  private pieces: { image: Image; run: HillCover }[] = [];
  /** 월드 칸 번호 → 그 칸이 담긴 그림 */
  private readonly images = new Map<number, Image>();
  /** 절벽 그림이 선 칸에 걸친 여러 칸 깔개: 깔개(칸,층) → 그 칸들만 다시 그린 마름모 조각 */
  private readonly rugs = new Map<string, Phaser.GameObjects.Mesh2D[]>();
  private faded = new Set<Image>();
  /** 마지막으로 가림을 본 내 칸 */
  private seenAt = -1;
  private hill: Hill | null = null;
  private id = '';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly chunks: BlockChunks,
  ) {}

  /** 바닥을 구우며 나온 그림 모음을 올린다. */
  register(id: string, r: number, { canvas, runs }: HillCovers) {
    const key = coverKey(id, r);
    const { textures } = this.scene;
    if (textures.exists(key)) return;
    const texture = textures.addCanvas(key, canvas);
    if (!texture) return;
    runs.forEach((run, i) => texture.add(i, 0, run.sx, run.sy, run.w, run.h));
    this.sheets.set(key, runs);
  }

  /** 맵에 들어올 때(평평한 맵이면 null) */
  enter(id: string, hill: Hill | null) {
    this.id = id;
    this.hill = hill;
    this.place();
  }

  /** 지금 보기 방향에 맞춰 세운다(들어올 때와 화면을 돌린 때). 놓인 것보다 먼저 부른다. */
  place() {
    if (!this.hill) return;
    const key = coverKey(this.id, viewTurn());
    this.unfade();
    this.clear();
    (this.sheets.get(key) ?? []).forEach((run, i) => {
      const { x, y } = run.cells[0];
      const image = this.scene.add.image(run.left, run.top, key, i).setOrigin(0, 0).setDepth(depthOf(x, y) + COVER_DEPTH);
      this.pieces.push({ image, run });
      for (const c of run.cells) this.images.set(c.x + c.y * this.hill!.size, image);
      this.chunks.add(image, x, y);
    });
  }

  private clear() {
    for (const { image, run } of this.pieces) {
      this.chunks.remove(image, run.cells[0].x, run.cells[0].y);
      image.destroy();
    }
    this.pieces = [];
    this.images.clear();
  }

  /** 지금 보기에서 그 칸을 가리는 그림의 깊이. 없으면 null(다리 밑을 지나는 탈것이 상판 뒤로 가는 데 쓴다) */
  coverDepth(x: number, y: number): number | null {
    return (this.hill && this.images.get(x + y * this.hill.size)?.depth) ?? null;
  }

  /** 지금 보기에서 뒤를 가리는 그림이 선 칸인지 */
  isCover(x: number, y: number) {
    return this.hill !== null && hillView(this.hill, viewTurn()).covers.has(x + y * this.hill.size);
  }

  /**
   * 여러 칸 깔개는 그림 한 장이라 한 깊이로는 절벽 그림 위이면서 깔개에 선 사람 아래일 수 없다. 절벽 그림이 선 칸만 깔개 그림의 그 칸 마름모를 한 번 더 그린다.
   * cells가 비면 치운다.
   */
  layRug(key: string, image: Image, cells: readonly { x: number; y: number }[], z = 0) {
    for (const piece of this.rugs.get(key) ?? []) piece.destroy();
    this.rugs.delete(key);
    if (!this.hill) return;
    const pieces: Phaser.GameObjects.Mesh2D[] = [];
    const { frame } = image;
    const cos = Math.cos(image.rotation);
    const sin = Math.sin(image.rotation);
    for (const { x, y } of cells) {
      if (!this.isCover(x, y)) continue;
      const lift = this.hill.lift(x, y);
      const verts: number[] = [];
      for (const name of ['top', 'left', 'right', 'bottom'] as const) {
        const p = tileCorner(x, y, name);
        const dx = p.x - image.x;
        const dy = p.y - lift - image.y;
        const px = dx * cos + dy * sin + image.originX * frame.width;
        const py = -dx * sin + dy * cos + image.originY * frame.height;
        verts.push(p.x, p.y - lift, ...uvOf(frame, px, py, image.flipX));
      }
      const mesh = this.scene.add.mesh2d(0, 0, image.texture, verts, [0, 1, 2, 0, 1, 2, 3, 0]);
      pieces.push(mesh.setDepth(depthOf(x, y) + COVER_TILE_DEPTH + 0.0005 + z * 0.001));
    }
    if (pieces.length) this.rugs.set(key, pieces);
  }

  /** 깔개 조각들(도는 동안 숨김) */
  *rugPieces() {
    for (const pieces of this.rugs.values()) yield* pieces;
  }

  /** 그림에 담긴 칸 수(도는 동안 칸마다 메시가 하나씩 든다) */
  get count() {
    return this.images.size;
  }

  /** 화면 회전 애니메이션(turnMotion.ts)에서 높은 땅을 옮기는 법: 바닥 그림 위에 얹을 면들과, 뒤를 가리는 칸마다 하나 */
  turnMovers(ground: Image, left: number): Mover[] {
    if (!this.hill) return [];
    const view = hillView(this.hill, viewTurn());
    const movers: Mover[] = [{ kind: 'relief', obj: ground, quads: reliefQuads(view, left, ground.frame), keep: true }];
    for (const { image, run } of this.pieces) {
      for (const { x, y } of run.cells) movers.push({ kind: 'relief', obj: image, quads: coverQuads(view, view.cellOf(x, y)!, image.frame, run.left, run.top), at: tileCenter(x, y) });
    }
    return movers;
  }

  /** 내 칸이 바뀔 때: 내 가슴까지 가리는 앞 절벽만 반투명하게 한다. 높이 자료만 보고 그림 픽셀은 읽지 않는다. */
  fadeFor(x: number, y: number) {
    const { hill } = this;
    if (!hill || this.seenAt === x + y * hill.size) return;
    this.seenAt = x + y * hill.size;
    const view = hillView(hill, viewTurn());
    const me = view.cellOf(x, y);
    const next = new Set<Image>();
    const mine = hill.lift(x, y);
    const found: { x: number; y: number }[] = [];
    if (me) {
      for (let j = 0; j <= HIDE_REACH; j++) {
        for (let i = Math.max(0, j - 1); i <= Math.min(HIDE_REACH, j + 1); i++) {
          if (!i && !j) continue;
          const c = view.at(me.vx + i, me.vy + j);
          if (!c) continue;
          const drop = view.top(c) - mine;
          if (drop > TERRACE && 8 * (i + j) + 4 * Math.abs(i - j) - drop < 8 - CHEST) found.push(c);
        }
      }
    }
    // 몸을 가리는 칸의 옆과 앞도 같이 흐리게 해 구멍이 칸 모양으로 뚝 끊기지 않게 한다.
    for (const c of found) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const image = this.images.get(c.x + dx + (c.y + dy) * hill.size);
        if (image) next.add(image);
      }
    }
    for (const image of this.faded) if (!next.has(image)) this.tween(image, 1);
    for (const image of next) if (!this.faded.has(image)) this.tween(image, FADED);
    this.faded = next;
  }

  private tween(image: Image, alpha: number) {
    this.scene.tweens.killTweensOf(image);
    this.scene.tweens.add({ targets: image, alpha, duration: FADE_MS });
  }

  private unfade() {
    for (const image of this.faded) {
      this.scene.tweens.killTweensOf(image);
      image.setAlpha(1);
    }
    this.faded.clear();
    this.seenAt = -1;
  }

  /** 맵을 떠날 때: 세운 그림을 지우고 그림 모음은 방향 keep 것만 남긴다(바닥 그림과 같음). all이면 네 방향 모두 둔다(그 맵의 건물 안으로 들어감). */
  leave(keep: number, all = false) {
    if (!this.hill) return;
    this.unfade();
    this.clear();
    for (const pieces of this.rugs.values()) for (const piece of pieces) piece.destroy();
    this.rugs.clear();
    for (let k = 1; k < 4; k++) {
      const key = coverKey(this.id, k);
      if (all || k === keep || !this.sheets.delete(key)) continue;
      this.scene.textures.remove(key);
    }
    this.hill = null;
  }

  /** 지금 있지 않은 맵의 그림 모음을 네 방향 모두 내린다(그 맵의 바닥 그림을 내릴 때 함께. 다시 구울 때 register가 새로 올림). */
  drop(id: string) {
    if (this.hill && id === this.id) return;
    for (let k = 0; k < 4; k++) if (this.sheets.delete(coverKey(id, k))) this.scene.textures.remove(coverKey(id, k));
  }
}
