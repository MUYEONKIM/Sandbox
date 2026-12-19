import Phaser from 'phaser';

/**
 * Q/E 화면 회전 애니메이션(2026-12-06 회전 2단계 1부, 사용자 "깜빡거리는 애니메이션은 이상하다", "중앙의 화면은 고정되어있고, 화면만 돌아가야지").
 *
 * 누른 순간 화면 가운데의 땅 점(축 P)을 지나는 세로축으로 맵을 90도 돌리는 모습을 짧게 보인다.
 * - 바닥은 평면이라 땅 위 점 s는 P + A(α)(s − P)로 정확히 옮겨진다. A(α) = M R(α) M⁻¹이고 M은 칸 → 화면(가로 2 : 세로 1)이다.
 * - 벽처럼 세로로 선 면은 밑선 점만 A로 옮기고 높이는 그대로 둔다(정사영이라 벽 면도 평행사변형으로 정확히 옮겨진다).
 *   그래서 바닥·벽·바닥에 깐 것·벽에 건 것은 Mesh2D 사각형으로 그림을 비틀어 그린다(그 동안 원래 그림은 숨김).
 * - 서 있는 것(가구, 소품, 사람, NPC, 블록)은 기준 땅 점만 A로 옮기고 그림은 그대로 세워 둔다. 깊이도 옮겨진 땅 점의 앞뒤로 맞춘다.
 * - 반쯤(45도) 돌았을 때 실제 새 배치(applyTurn)로 바꾸고, 그 배치를 −45도에서 0도로 마저 돌린다. 45도에서는 앞으로 가는 벽이 정확히 옆을 보고
 *   (두께 0) 새로 뒤가 되는 벽도 옆을 봐서, 바꾸는 순간이 이어진다. 끝 모습은 실제 새 배치 그대로다(끝에 툭 튀지 않음).
 * 자리·깊이·숨기기는 그리기 직전(장면 POST_UPDATE)에 바꾸고 그린 뒤(RENDER)에 되돌린다. 게임 셈(걷기, 누르기, 가림 판정)은 늘 실제 자리를 본다.
 */

export interface Point {
  x: number;
  y: number;
}

type Image = Phaser.GameObjects.Image;
export type TurnThing = Phaser.GameObjects.GameObject & {
  x: number;
  y: number;
  depth: number;
  visible: boolean;
  setDepth(value: number): unknown;
};

/** 그림 안 한 조각(바닥 그림의 바닥 마름모·벽·앞 턱): 그림 px 꼭짓점 넷(TL, BL, TR, BR)과 그 조각을 옮기는 법 */
export interface Piece {
  corners: readonly [Point, Point, Point, Point];
  /** 평면(바닥)이면 'flat', 세로 면이면 그 면의 밑선(그림 px 두 점) */
  rig: 'flat' | readonly [Point, Point];
}

/** 높은 땅의 한 면(hillTurn.ts): 꼭짓점 넷(TL, BL, TR, BR)의 땅 점(월드 px)과 그 위 높이(px), 텍스처 좌표 여덟 */
export interface ReliefQuad {
  at: readonly Point[];
  lift: readonly number[];
  uv: readonly number[];
}

export type Mover =
  /** 서 있는 것: 땅 점 at(월드 px, 이번 배치)을 따라 옮긴다. 그림은 비틀지 않는다. */
  | { kind: 'stand'; obj: TurnThing; at: Point | (() => Point) }
  /** 바닥에 깐 것: 그림 전체를 바닥과 같이 비튼다. layer가 있으면 그 층의 그림들을 그림 묶음마다 한 메시로 그리고 층을 숨긴다. */
  | {
      kind: 'flat';
      obj: Image;
      layer?: Phaser.GameObjects.Layer;
      /** 언덕 위에 깔린 것: 땅 높이(px)와, 절벽 그림과 앞뒤를 맞출 땅 점 */
      lift?: number;
      at?: Point;
    }
  /**
   * 벽에 붙은 것, 한 줄로 선 얇은 벽: 벽 밑선 line(월드 px 두 점)을 기준으로 비튼다.
   * at이 있으면(깊이 100 이상인 선 것) 그 땅 점이 옮겨진 만큼 깊이도 앞뒤로 맞춘다.
   */
  | { kind: 'wall'; obj: Image; line: readonly [Point, Point]; at?: Point }
  /** 바닥·벽을 한 장에 구운 그림(원점 0,0): 조각마다 따로 비튼다. */
  | { kind: 'pieces'; obj: Image; pieces: readonly Piece[] }
  /** 언덕의 윗면·비탈·절벽(hillTurn.ts): 사각형마다 땅 점을 옮기고 높이는 그대로 둔다. at이 있으면 깊이도 그 땅 점을 따라 맞춘다. keep이면 obj를 숨기지 않는다. */
  | { kind: 'relief'; obj: Image; quads: readonly ReliefQuad[]; at?: Point; keep?: true }
  /** 도는 동안 숨긴다(범위·길 표시처럼 금방 다시 그리는 것). */
  | { kind: 'hide'; obj: TurnThing };

export interface TurnHooks {
  /** 이번 배치에서 움직일 것들. 시작할 때와 반쯤에 바꾼 직후 한 번씩 부른다. */
  collect(): Mover[];
  /** 반쯤 돌았을 때: 실제 새 배치로 바꾸고 새 배치에서의 축(월드 px)을 돌려준다. */
  swap(): Point;
  /** 자리를 옮긴 뒤(그리기 전) 이름표처럼 화면 좌표를 따로 쓰는 것을 다시 놓는다. */
  placed?(): void;
  /** 다 돌았을 때 */
  done(): void;
}

/** 모아 둘 메시 수(넘으면 지움) */
const POOL_MAX = 1200;

/** 바닥 평면을 α 돌린 화면 변환 A(α) = M R(α) M⁻¹. M = [[16, −16], [8, 8]]이라 [[cos, −2 sin], [sin / 2, cos]]다. */
function floorTurn(alpha: number) {
  const c = Math.cos(alpha);
  const s = Math.sin(alpha);
  return { a: c, b: -2 * s, c: s / 2, d: c };
}

/**
 * 진행 곡선: 바로 빠르게 돌기 시작해서 끝에서만 느려진다(사인 감속). 처음에는 앞뒤가 모두 느린 곡선이었는데
 * 2026-12-06 사용자 "너무 부드럽게 돈다. 좀 더 빠르게 돌려라."로 바꿨다. 45도(새 배치로 바꾸기)는 전체 시간의 1/3쯤에 온다.
 */
function ease(p: number) {
  return Math.sin((p * Math.PI) / 2);
}

/** 그림 묶음 하나를 사각형 여럿으로 그리는 메시 */
class QuadMesh {
  readonly mesh: Phaser.GameObjects.Mesh2D;
  private readonly verts: number[] = [];
  private quads = 0;
  private built = -1;

  constructor(scene: Phaser.Scene, texture: string | Phaser.Textures.Texture) {
    this.mesh = scene.add.mesh2d(0, 0, texture, [], []);
    this.mesh.setUseOrderedIndices(true);
  }

  /** 모아 둔 메시를 다른 그림 묶음에 다시 쓴다(그림이 다르면 바꿔 끼움). */
  reuse(texture: Phaser.Textures.Texture) {
    if (this.mesh.texture !== texture) this.mesh.setTexture(texture.key);
    this.quads = 0;
  }

  begin() {
    this.quads = 0;
  }

  /** 꼭짓점 넷(TL, BL, TR, BR, 월드 px)과 텍스처 좌표 넷 */
  quad(p: readonly Point[], uv: readonly number[]) {
    const v = this.verts;
    let at = this.quads * 16;
    for (let i = 0; i < 4; i++) {
      v[at++] = p[i].x;
      v[at++] = p[i].y;
      v[at++] = uv[i * 2];
      v[at++] = uv[i * 2 + 1];
    }
    this.quads++;
  }

  end() {
    const mesh = this.mesh;
    this.verts.length = this.quads * 16;
    mesh.vertices = this.verts;
    if (this.built !== this.quads) {
      // 사각형마다 삼각형 둘(p q r, q r s): SubmitterMeshToQuad가 (TL, BL, TR, BR) 한 사각형으로 보낸다.
      const index: number[] = [];
      for (let q = 0; q < this.quads; q++) {
        const b = q * 4;
        index.push(b, b + 1, b + 2, 0, b + 1, b + 2, b + 3, 0);
      }
      mesh.indices = index;
      mesh.indicesOrdered = index;
      this.built = this.quads;
    }
  }

  destroy() {
    this.mesh.destroy();
  }
}

/** 그림 한 장의 텍스처 좌표(그림 px → u, v) */
export function uvOf(frame: Phaser.Textures.Frame, px: number, py: number, flipX = false, w = frame.width) {
  const x = flipX ? w - px : px;
  return [frame.u0 + ((frame.u1 - frame.u0) * x) / frame.width, frame.v0 + ((frame.v1 - frame.v0) * py) / frame.height];
}

/** 그림의 네 꼭짓점(월드 px, TL BL TR BR). 원점·크기·회전을 따른다(뒤집기는 같은 자리에 텍스처만 거울로). */
function cornersOf(image: Image): Point[] {
  const w = image.frame.width * image.scaleX;
  const h = image.frame.height * image.scaleY;
  const left = -image.originX * w;
  const top = -image.originY * h;
  const local = [
    [left, top],
    [left, top + h],
    [left + w, top],
    [left + w, top + h],
  ];
  const cos = Math.cos(image.rotation);
  const sin = Math.sin(image.rotation);
  return local.map(([lx, ly]) => ({ x: image.x + lx * cos - ly * sin, y: image.y + lx * sin + ly * cos }));
}

function imageUVs(image: Image) {
  const f = image.frame;
  const fx = image.flipX;
  const fy = image.flipY;
  const u0 = fx ? f.u1 : f.u0;
  const u1 = fx ? f.u0 : f.u1;
  const v0 = fy ? f.v1 : f.v0;
  const v1 = fy ? f.v0 : f.v1;
  return [u0, v0, u0, v1, u1, v0, u1, v1];
}

interface Proxy {
  mesh: QuadMesh;
  /** 이 메시가 대신 그리는 그림들(층이면 층의 그림들) */
  mover: Exclude<Mover, { kind: 'stand' } | { kind: 'hide' }>;
  images: Image[];
  /** 층의 그림마다 땅 높이(언덕 위 바닥 타일). 없으면 0 */
  lifts?: number[];
  /** 숨길 것(그림 또는 층). null이면 숨기지 않는다. */
  hide: TurnThing | null;
}

export class TurnMotion {
  private active = false;
  /** 시작한 뒤 흐른 시간(ms). 장면 POST_UPDATE의 delta를 더한다(한 프레임에 50ms까지만 셈: 멈칫한 뒤에도 도는 모습이 보이게). */
  private elapsed = 0;
  private ms = 400;
  private dir: 1 | -1 = 1;
  private swapped = false;
  private pivot: Point = { x: 0, y: 0 };
  private movers: Mover[] = [];
  private proxies: Proxy[] = [];
  /**
   * 다 쓴 메시를 모아 다음 배치·다음 회전·다른 맵에서 다시 쓴다. 8층 칸막이처럼 수백 개일 때 반쯤 바꾸는 프레임에 새로 만들지 않게 한다.
   * 모아 둔 동안은 장면 목록에서 빼 둔다(평소 걸을 때 깊이 정렬에 끼지 않게). prewarm으로 쉬는 프레임에 미리 만들어 둘 수 있다.
   */
  private readonly pool: QuadMesh[] = [];
  private saved: { obj: TurnThing; x: number; y: number; depth: number }[] = [];
  private hidden: { obj: TurnThing; visible: boolean }[] = [];
  /** 이번 프레임의 바닥 변환(축 기준) */
  private m = floorTurn(0);
  /** 성능 확인용: 도는 동안 한 프레임에 자리 맞추기에 든 시간(ms)과 반쯤에 바꾸기(swap + 다시 모으기)에 든 시간 */
  readonly stepTimes: number[] = [];
  swapMs = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: TurnHooks,
  ) {
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, (_time: number, delta: number) => this.step(delta));
    scene.events.on(Phaser.Scenes.Events.RENDER, () => this.restore());
  }

  /** 도는 중인지 */
  get busy() {
    return this.active;
  }

  /** 지금 축(월드 px, 지금 배치). 카메라가 이 점을 화면 가운데에 둔다. */
  get center(): Readonly<Point> {
    return this.pivot;
  }

  /** 땅 점 p(월드 px, 지금 배치)가 이번 프레임에 그려지는 자리. 이름표처럼 그림 밖에서 자리를 쓰는 것에 쓴다. */
  move(p: Point): Point {
    const { m, pivot: P } = this;
    const dx = p.x - P.x;
    const dy = p.y - P.y;
    return { x: P.x + m.a * dx + m.b * dy, y: P.y + m.c * dx + m.d * dy };
  }

  /** dir 1은 E(r + 1, 화면에서 시계 방향), −1은 Q. ms 동안 돈다. */
  start(pivot: Point, dir: 1 | -1, ms: number) {
    this.abort();
    this.active = true;
    this.elapsed = 0;
    this.ms = ms;
    this.dir = dir;
    this.swapped = false;
    this.pivot = { ...pivot };
    this.m = floorTurn(0);
    this.stepTimes.length = 0;
    this.swapMs = 0;
    this.movers = this.hooks.collect();
  }

  /** 맵을 떠나는 등으로 멈춘다(바꾸지 않은 채면 그대로 회전 0 배치). */
  abort() {
    this.restore();
    this.dropProxies();
    this.movers = [];
    this.active = false;
  }

  private dropProxies() {
    for (const proxy of this.proxies) this.release(proxy.mesh);
    this.proxies = [];
  }

  private release(mesh: QuadMesh) {
    if (this.pool.length >= POOL_MAX || !mesh.mesh.scene) {
      mesh.destroy();
      return;
    }
    mesh.mesh.setVisible(false);
    mesh.mesh.removeFromDisplayList();
    this.pool.push(mesh);
  }

  private takeMesh(texture: Phaser.Textures.Texture) {
    let mesh = this.pool.pop();
    while (mesh && !mesh.mesh.scene) mesh = this.pool.pop();
    if (!mesh) return new QuadMesh(this.scene, texture);
    mesh.reuse(texture);
    mesh.mesh.addToDisplayList();
    return mesh;
  }

  /**
   * 메시를 count개까지 미리 만들어 모아 둔다(한 번에 16개씩, 쉬는 프레임에 FloorBaker가 나눠 부름).
   * 큰 층에 들어왔을 때 첫 회전에서 칸막이 수백 개의 메시를 한꺼번에 만들지 않게 한다.
   */
  *prewarm(count: number, texture: Phaser.Textures.Texture): Generator<void, void, void> {
    const want = Math.min(count, POOL_MAX);
    while (this.pool.length + this.proxies.length < want) {
      for (let i = 0; i < 16 && this.pool.length + this.proxies.length < want; i++) this.release(new QuadMesh(this.scene, texture));
      yield;
    }
  }

  /**
   * 그림 묶음 셰이더를 미리 만든다(한 번에 하나, 쉬는 프레임에 FloorBaker가 나눠 부름).
   * Phaser는 한 번에 묶어 그리는 그림 장수(1~16)마다 셰이더를 따로 만들고 하나에 6~10ms 걸린다. 도는 동안은 그리는 순서가 바뀌어
   * 처음 보는 장수가 나오기 쉬워서, 첫 회전에서 12~17ms 멈추던 것을 없앤다(2026-12-06 잰 값). 이미 만든 것은 바로 넘어간다.
   */
  *warmShaders(): Generator<void, void, void> {
    const renderer = this.scene.renderer;
    if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
    const quad = renderer.renderNodes.getNode('BatchHandlerQuad') as unknown as {
      maxTexturesPerBatch: number;
      finalizeTextureCount(count: number): void;
      programManager: { getCurrentProgramSuite(): unknown };
    } | null;
    if (!quad?.finalizeTextureCount) return;
    for (let count = 1; count <= quad.maxTexturesPerBatch; count++) {
      // 그릴 때마다 run()이 장수를 다시 정하므로 여기서 바꿔 둔 설정은 남지 않는다.
      quad.finalizeTextureCount(count);
      quad.programManager.getCurrentProgramSuite();
      yield;
    }
  }

  private step(delta: number) {
    if (!this.active) return;
    const t0 = performance.now();
    this.elapsed += Math.min(Math.max(delta, 0), 50);
    const p = Math.min(1, this.elapsed / this.ms);
    const e = ease(p);
    if (!this.swapped && e >= 0.5) {
      this.dropProxies();
      this.pivot = { ...this.hooks.swap() };
      this.swapped = true;
      this.movers = this.hooks.collect();
      this.swapMs = performance.now() - t0;
    }
    if (p >= 1) {
      this.dropProxies();
      this.movers = [];
      this.active = false;
      this.hooks.done();
      return;
    }
    const alpha = this.dir * (Math.PI / 2) * (this.swapped ? e - 1 : e);
    this.apply(floorTurn(alpha));
    this.hooks.placed?.();
    this.stepTimes.push(performance.now() - t0);
  }

  private apply(m: { a: number; b: number; c: number; d: number }) {
    this.m = m;
    const P = this.pivot;
    const flat = (s: Point): Point => {
      const dx = s.x - P.x;
      const dy = s.y - P.y;
      return { x: P.x + m.a * dx + m.b * dy, y: P.y + m.c * dx + m.d * dy };
    };
    // 세로 면 위의 점: 밑선 위 같은 x의 점을 바닥처럼 옮기고 높이(밑선에서 잰 화면 px)는 그대로 둔다.
    const wall = (s: Point, [a, b]: readonly [Point, Point]): Point => {
      const baseY = a.y + ((s.x - a.x) * (b.y - a.y)) / (b.x - a.x);
      const h = baseY - s.y;
      const g = flat({ x: s.x, y: baseY });
      return { x: g.x, y: g.y - h };
    };

    if (!this.proxies.length) this.makeProxies();

    for (const mover of this.movers) {
      if (mover.kind === 'stand') {
        const obj = mover.obj;
        if (!obj.scene) continue;
        const at = typeof mover.at === 'function' ? mover.at() : mover.at;
        const to = flat(at);
        const dx = to.x - at.x;
        const dy = to.y - at.y;
        this.saved.push({ obj, x: obj.x, y: obj.y, depth: obj.depth });
        obj.x += dx;
        obj.y += dy;
        // 깊이 100 + (보기 x + y)·10은 화면 y 8px마다 10이다. 옮겨진 땅 점의 앞뒤로 다시 줄 세운다.
        if (obj.depth >= 100) obj.setDepth(obj.depth + dy * 1.25);
      } else if (mover.kind === 'hide') {
        this.hide(mover.obj);
      }
    }

    for (const proxy of this.proxies) {
      const { mesh, mover } = proxy;
      mesh.begin();
      let shown = false;
      for (let k = 0; k < proxy.images.length; k++) {
        const image = proxy.images[k];
        if (!image.scene || (!image.visible && mover.kind !== 'relief')) continue;
        shown = true;
        if (mover.kind === 'relief') {
          for (const { at, lift, uv } of mover.quads) {
            mesh.quad(at.map((c, i) => {
              const to = flat(c);
              return { x: to.x, y: to.y - lift[i] };
            }), uv);
          }
          if (mover.at) mesh.mesh.setDepth(image.depth + (flat(mover.at).y - mover.at.y) * 1.25);
          continue;
        }
        if (mover.kind === 'pieces') {
          const frame = image.frame;
          for (const piece of mover.pieces) {
            const world = piece.corners.map((c) => ({ x: image.x + c.x, y: image.y + c.y }));
            const rig = piece.rig;
            const line = rig === 'flat' ? null : ([{ x: image.x + rig[0].x, y: image.y + rig[0].y }, { x: image.x + rig[1].x, y: image.y + rig[1].y }] as const);
            const moved = world.map((c) => (line ? wall(c, line) : flat(c)));
            const uv = piece.corners.flatMap((c) => uvOf(frame, c.x, c.y));
            mesh.quad(moved, uv);
          }
        } else {
          const corners = cornersOf(image);
          const lift = proxy.lifts?.[k] ?? (mover.kind === 'flat' ? (mover.lift ?? 0) : 0);
          const raised = (c: Point) => {
            const to = flat({ x: c.x, y: c.y + lift });
            return { x: to.x, y: to.y - lift };
          };
          const moved = mover.kind === 'wall' ? corners.map((c) => wall(c, mover.line)) : corners.map(lift ? raised : flat);
          mesh.quad(moved, imageUVs(image));
          if (mover.at) mesh.mesh.setDepth(image.depth + (flat(mover.at).y - mover.at.y) * 1.25);
        }
      }
      mesh.end();
      const head = proxy.images[0];
      const m2 = mesh.mesh;
      m2.setVisible(shown);
      if (head?.scene) {
        m2.setAlpha(head.alpha);
        // Mesh2D는 색 하나를 곱한다(Phaser 4.2 런타임에 setTint·setTintMode가 있으나 타입 정의에는 없음).
        const tinted = m2 as unknown as { setTint(color: number): void; setTintMode(mode: number): void };
        const look = head as unknown as { tint?: number; tintMode?: number };
        if (typeof look.tint === 'number') tinted.setTint(look.tint);
        if (typeof look.tintMode === 'number') tinted.setTintMode(look.tintMode);
        m2.setBlendMode(head.blendMode);
      }
      if (proxy.hide) this.hide(proxy.hide);
    }
  }

  /** 지금 배치의 바닥·벽 그림을 대신 그릴 메시를 만든다(배치마다 한 번). */
  private makeProxies() {
    const groups = new Map<Phaser.GameObjects.Layer, Map<string, Proxy>>();
    for (const mover of this.movers) {
      if (mover.kind === 'stand' || mover.kind === 'hide') continue;
      const image = mover.obj;
      if (!image.scene) continue;
      if (mover.kind === 'flat' && mover.layer) {
        // 층(바닥 타일)은 그림 묶음마다 메시 하나를 층 깊이에 둔다(타일끼리는 겹치지 않음).
        let byTexture = groups.get(mover.layer);
        if (!byTexture) groups.set(mover.layer, (byTexture = new Map()));
        const key = image.texture.key;
        let proxy = byTexture.get(key);
        if (!proxy) {
          proxy = { mesh: this.takeMesh(image.texture), mover, images: [], hide: mover.layer as unknown as TurnThing };
          proxy.mesh.mesh.setDepth(mover.layer.depth);
          byTexture.set(key, proxy);
          this.proxies.push(proxy);
        }
        proxy.images.push(image);
        if (mover.lift) (proxy.lifts ??= [])[proxy.images.length - 1] = mover.lift;
        continue;
      }
      const keep = mover.kind === 'relief' && mover.keep;
      const proxy: Proxy = { mesh: this.takeMesh(image.texture), mover, images: [image], hide: keep ? null : (image as unknown as TurnThing) };
      proxy.mesh.mesh.setDepth(image.depth + (keep ? 0.01 : 0));
      this.proxies.push(proxy);
    }
  }

  private hide(obj: TurnThing) {
    if (!obj.visible) return;
    this.hidden.push({ obj, visible: true });
    obj.visible = false;
  }

  /** 그린 뒤: 실제 자리·깊이·보이기로 되돌리고 대신 그린 메시는 숨긴다. */
  private restore() {
    for (let i = this.saved.length - 1; i >= 0; i--) {
      const { obj, x, y, depth } = this.saved[i];
      if (!obj.scene) continue;
      obj.x = x;
      obj.y = y;
      if (obj.depth !== depth) obj.setDepth(depth);
    }
    this.saved.length = 0;
    for (const { obj, visible } of this.hidden) if (obj.scene) obj.visible = visible;
    this.hidden.length = 0;
    for (const proxy of this.proxies) proxy.mesh.mesh.setVisible(false);
  }
}
