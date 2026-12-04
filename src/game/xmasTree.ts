import type Phaser from 'phaser';
import { addOrnament, loadOrnaments, moveOrnament, readOrnament, removeOrnament } from '../net/tree';
import { bakeTree, ORNAMENTS_SHOWN, paintTreeGlow, XMAS_TREE, type Ornament } from './xmas';

/** GameScene addXmasGlow가 만드는 트리 빛 텍스처 이름 */
const GLOW_KEY = 'xmas-tree-glow';

/**
 * 시작마을 큰 트리의 장식 목록과 구운 텍스처(2026-12-04). 트리 건물 그림(세로 띠)은 XMAS_TREE.sprite 이름의 캔버스 텍스처를 쓰고,
 * 장식이 바뀔 때만 그 캔버스를 다시 굽고 한 번 올린다(장식마다 그림을 만들지 않음). 여러 변경은 0.2초에 한 번으로 모은다.
 * 다른 사람이 단 것은 맵 채널의 Realtime(tree_ornaments)으로 받는다.
 */
export class XmasTreeView {
  private list: Ornament[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private texture: Phaser.Textures.CanvasTexture | null = null;
  private timer = 0;
  private loadedAt = -Infinity;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly scene: Phaser.Scene,
    readonly myId: string,
  ) {}

  get ornaments(): readonly Ornament[] {
    return this.list;
  }

  /** 트리 건물을 그리기 전에: 구운 캔버스 텍스처를 그 그림 이름으로 둔다(처음 한 번). */
  ensureTexture() {
    if (this.texture && this.scene.textures.exists(XMAS_TREE.sprite)) return;
    if (this.scene.textures.exists(XMAS_TREE.sprite)) this.scene.textures.remove(XMAS_TREE.sprite);
    const canvas = document.createElement('canvas');
    canvas.width = XMAS_TREE.width;
    canvas.height = XMAS_TREE.height;
    this.canvas = canvas;
    bakeTree(canvas, this.list);
    this.texture = this.scene.textures.addCanvas(XMAS_TREE.sprite, canvas);
  }

  /** 마을에 들어올 때(1분 안이면 다시 받지 않음, Realtime이 사이를 메움) */
  async load() {
    if (performance.now() - this.loadedAt < 60_000) return;
    const list = await loadOrnaments();
    if (!list) return;
    this.loadedAt = performance.now();
    this.list = list;
    this.changed();
  }

  /** 맵 채널 Realtime 한 건 */
  apply(event: string, row: unknown, old: unknown) {
    if (event === 'DELETE') {
      const id = Number((old as { id?: unknown } | null)?.id);
      if (!this.list.some((o) => o.id === id)) return;
      this.list = this.list.filter((o) => o.id !== id);
    } else {
      const o = readOrnament(row);
      if (!o) return;
      const i = this.list.findIndex((p) => p.id === o.id);
      if (i >= 0) this.list[i] = o;
      else this.list.push(o);
      if (this.list.length > ORNAMENTS_SHOWN * 2) this.list = [...this.list].sort((a, b) => b.createdAt - a.createdAt).slice(0, ORNAMENTS_SHOWN);
    }
    this.changed();
  }

  onChange(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private changed() {
    for (const fn of this.listeners) fn();
    if (this.timer) return;
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      if (!this.canvas || !this.texture) return;
      bakeTree(this.canvas, this.list);
      this.texture.refresh();
      // 불 들어오는 장식의 밤 빛도 같은 때 한 장에 다시 굽는다(2026-12-04 "트리 장식품들 중 조명같은것들은 빛나야 한다").
      if (this.scene.textures.exists(GLOW_KEY)) {
        const glow = this.scene.textures.get(GLOW_KEY) as Phaser.Textures.CanvasTexture;
        paintTreeGlow(this.list, glow.getCanvas());
        glow.refresh();
      }
    }, 200);
  }

  async add(kind: string, x: number, y: number) {
    const got = await addOrnament(kind, x, y);
    if (got && typeof got === 'object' && !this.list.some((o) => o.id === got.id)) {
      this.list.push(got);
      this.changed();
    }
    return got;
  }

  async move(id: number, x: number, y: number) {
    const o = this.list.find((p) => p.id === id && p.owner === this.myId);
    if (!o) return false;
    const ok = await moveOrnament(id, x, y);
    if (ok) {
      o.x = Math.round(x);
      o.y = Math.round(y);
      this.changed();
    }
    return ok;
  }

  async remove(id: number) {
    const ok = await removeOrnament(id);
    if (ok) {
      this.list = this.list.filter((o) => o.id !== id);
      this.changed();
    }
    return ok;
  }
}
