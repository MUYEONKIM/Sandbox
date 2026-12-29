import type Phaser from 'phaser';
import { TILE_W } from '../config';
import { depthOf, projectView, tileCenter, toView, viewRect, viewTurn } from '../iso';
import type { Hall } from '../net/ranch';
import type { NameTags } from '../ui/nametags';
import type { BlockChunks } from './blockChunks';
import type { World } from './world';
import { PEN_EDGES, SECTOR_D, SECTOR_W, SECTORS, type PenEdge, type Sector } from './ranchPlan';

/**
 * 큰 축사에서 주인에 따라 모습이 달라지는 것(2026-12-29): 구역의 울타리, 바닥의 테두리 줄, 여물통과 물통, 이름.
 * 주인이 있으면 나무 울타리, 비었으면 줄을 친 말뚝이다. 테두리 줄은 내 것만 노랗다. 바뀐 것이 있을 때만 그림을 고친다.
 */
const PEN = 'sprites/ranch/pen.webp';
const KINDS = ['rail', 'rope', 'gate'] as const;
const PROPS = 'sprites/ranch/props/';
const DEPTH_LINE = 0.62;
const LINE = { mine: 0xffd84d, other: 0x8d5c35, empty: 0xe9dcae } as const;
export type PenLook = keyof typeof LINE;

export const penTag = (no: number) => `pen-${no}`;

/** 구역 둘레 줄 한 장: 화면에서 w × d칸 마름모의 안쪽을 따라 두 점 굵기. 흰색으로 굽고 빛깔은 입힌다 */
function paintLine(w: number, d: number, dashed: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = (w + d) * 16;
  canvas.height = (w + d) * 8;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#ffffff';
  const inset = 0.22;
  const corners = [[inset, inset], [w - inset, inset], [w - inset, d - inset], [inset, d - inset]].map(([x, y]) => [(d + x - y) * 16, (x + y) * 8]);
  corners.forEach(([x0, y0], i) => {
    const [x1, y1] = corners[(i + 1) % 4];
    const steps = Math.round(Math.abs(x1 - x0) / 2);
    for (let k = 0; k <= steps; k++) {
      if (dashed && k % 8 > 4) continue;
      g.fillRect(2 * Math.round((x0 + ((x1 - x0) * k) / steps) / 2) - 1, Math.round(y0 + ((y1 - y0) * k) / steps) - 1, 2, 2);
    }
  });
  return canvas;
}

type Picture = Phaser.GameObjects.Image;
interface Pen {
  sector: Sector;
  look: PenLook;
  name: string;
  full: boolean;
  line: Picture;
  trough?: Picture;
  water?: Picture;
}

export class RanchPens {
  readonly pens: readonly Pen[];
  private readonly edges: { edge: PenEdge; image: Picture; kind: string }[] = [];
  private ready = false;
  private gone = false;
  /** 그림을 고친 횟수(성능 확인용) */
  writes = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly world: World, private readonly tags: NameTags, private readonly chunks: BlockChunks) {
    for (const dashed of [false, true]) {
      for (const [w, d] of [[SECTOR_W, SECTOR_D], [SECTOR_D, SECTOR_W]]) {
        const key = this.lineKey(w, dashed);
        if (!scene.textures.exists(key)) scene.textures.addCanvas(key, paintLine(w, d, dashed));
      }
    }
    this.pens = SECTORS.map((sector) => ({ sector, look: 'empty', name: '', full: false, line: scene.add.image(0, 0, this.lineKey(SECTOR_W, true)).setOrigin(0, 0).setDepth(DEPTH_LINE) }));
    for (const { sector } of this.pens) this.tags.add(penTag(sector.no), '', 'lot');
    void this.load().then(() => {
      if (this.gone) return;
      this.ready = true;
      for (const edge of PEN_EDGES) this.edges.push({ edge, image: scene.add.image(0, 0, PEN).setOrigin(0, 0), kind: '' });
      this.relayout();
      for (const { image, edge } of this.edges) this.chunks.add(image, edge.x, edge.y);
    });
    this.relayout();
  }

  private lineKey(w: number, dashed: boolean) { return `pen-line-${w}${dashed ? '-dash' : ''}`; }

  private async load() {
    const { textures } = this.scene;
    const one = (key: string, frames = false) => new Promise<void>((done) => {
      if (textures.exists(key)) return done();
      const source = new Image();
      source.onload = () => {
        if (!textures.exists(key)) {
          const texture = textures.addImage(key, source);
          if (frames) KINDS.forEach((kind, k) => { for (const o of [0, 1]) texture?.add(`${kind}-${o}`, 0, (k * 2 + o) * 33, 0, 32, 40); });
        }
        done();
      };
      source.onerror = () => done();
      source.src = import.meta.env.BASE_URL + key;
    });
    await Promise.all([one(PEN, true), ...['trough', 'trough_full', 'water'].map((name) => one(PROPS + name + '.webp'))]);
  }

  /** 주인과 여물통이 달라진 구역만 고친다. fed: 여물통이 찬 구역 */
  sync(sectors: Hall['sectors'], fed: (no: number) => boolean) {
    let owners = false;
    for (const pen of this.pens) {
      const s = sectors.find((o) => o.no === pen.sector.no);
      const look: PenLook = !s ? 'empty' : s.mine ? 'mine' : 'other';
      const name = s ? s.name : '빈 구역';
      const full = fed(pen.sector.no);
      if (name !== pen.name) {
        pen.name = name;
        this.tags.setLabel(penTag(pen.sector.no), name);
      }
      if (look !== pen.look) {
        pen.look = look;
        owners = true;
        this.fill(pen);
        this.tags.setMine(penTag(pen.sector.no), look === 'mine');
        this.lineOf(pen);
      }
      if (look !== 'empty' && (full !== pen.full || !pen.trough)) {
        pen.full = full;
        this.furnish(pen);
      }
      pen.full = full;
      const shown = look !== 'empty';
      pen.trough?.setVisible(shown);
      pen.water?.setVisible(shown);
    }
    if (owners) this.dressEdges();
  }

  /** 여물통과 물통은 주인이 있을 때만 서고, 그때만 길을 막는다. */
  private fill({ sector: { trough, water }, look }: Pen) {
    const cells = [trough, { x: trough.x + 1, y: trough.y }, water];
    if (look === 'empty') this.world.openDecor(cells, []);
    else for (const { x, y } of cells) this.world.block(x, y);
  }

  private lineOf(pen: Pen) {
    const { x0, y0 } = pen.sector;
    const r = viewRect(x0, y0, SECTOR_W, SECTOR_D);
    const left = projectView(r.x0, r.y0 + r.b).x;
    const top = projectView(r.x0, r.y0).y;
    this.writes++;
    pen.line.setTexture(this.lineKey(r.a, pen.look === 'empty')).setPosition(left, top).setTint(LINE[pen.look]).setAlpha(pen.look === 'mine' ? 1 : 0.75);
  }

  private furnish(pen: Pen) {
    if (!this.ready || pen.look === 'empty') return;
    const odd = viewTurn() % 2 === 1;
    const put = (old: Picture | undefined, name: string, x: number, y: number, wide: boolean) => {
      const key = PROPS + name + '.webp';
      if (!this.scene.textures.exists(key)) return old;
      const c = tileCenter(x + (wide ? 0.5 : 0), y);
      this.writes++;
      return (old ?? this.scene.add.image(0, 0, key).setOrigin(0.5, 1)).setTexture(key).setPosition(c.x, c.y + 7).setFlipX(odd).setDepth(depthOf(x + (wide ? 0.5 : 0), y) + 1);
    };
    const { trough, water } = pen.sector;
    pen.trough = put(pen.trough, pen.full ? 'trough_full' : 'trough', trough.x, trough.y, true);
    pen.water = put(pen.water, 'water', water.x, water.y, false);
  }

  /** 울타리의 종류: 문, 어느 한쪽이라도 주인이 있으면 나무, 둘 다 비었으면 줄 */
  private dressEdges() {
    if (!this.ready) return;
    const orient = viewTurn() % 2;
    for (const e of this.edges) {
      const owned = e.edge.of.some((no) => this.pens[no - 1].look !== 'empty');
      const flat = (e.edge.side === 'top') === (orient === 0);
      const kind = `${e.edge.gate ? 'gate' : owned ? 'rail' : 'rope'}-${flat ? 0 : 1}`;
      if (kind === e.kind) continue;
      e.kind = kind;
      this.writes++;
      e.image.setFrame(kind);
    }
  }

  /** 화면을 돌리면 월드의 변을 지금 보기의 변으로 옮긴다(GameScene.placeFence와 같은 셈). */
  relayout() {
    for (const pen of this.pens) {
      this.lineOf(pen);
      this.furnish(pen);
    }
    this.dressEdges();
    for (const { edge: { x, y, side }, image } of this.edges) {
      const a = toView(x, y);
      const b = side === 'top' ? toView(x + 1, y) : toView(x, y + 1);
      const vx = Math.min(a.x, b.x);
      const vy = Math.min(a.y, b.y);
      image.setPosition(projectView(vx, vy + 1).x - Math.floor((32 - TILE_W) / 2), projectView(vx + 1, vy + 1).y - 40).setDepth(100 + (vx + vy) * 10 - 5);
    }
  }

  /** 이름표는 문 옆 울타리 위에 선다. */
  place(place: (tag: string, x: number, y: number) => void) {
    for (const { sector } of this.pens) {
      const at = tileCenter(sector.x0 + 3.5, sector.front + (sector.deep === 1 ? -0.5 : 0.5));
      place(penTag(sector.no), at.x, at.y - 20);
    }
  }

  destroy() {
    this.gone = true;
    for (const pen of this.pens) {
      pen.line.destroy();
      pen.trough?.destroy();
      pen.water?.destroy();
      this.tags.remove(penTag(pen.sector.no));
    }
    for (const { image, edge } of this.edges) {
      this.chunks.remove(image, edge.x, edge.y);
      image.destroy();
    }
  }
}
