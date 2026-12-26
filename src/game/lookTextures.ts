import type Phaser from 'phaser';
import { composeLook, LOOK_POSES, LOOK_STAND, lookBody, presetIndex, presetLook, sheetSpot, type Look } from './look';

/** 아무도 안 쓴 지 이만큼 지나면 꾸민 사람의 그림을 지운다(계획서 6.2절 3번). 기본 7명은 지우지 않는다. */
const KEEP_MS = 60_000;

/**
 * 사람 그림 텍스처(2026-12-06 캐릭터 도트 꾸미기 2단계). 키마다 `look-<키>` 한 장(288×80)을 만들고 6.0절 장 이름으로 칸을 등록한다.
 * 키는 기본 캐릭터 p0~p6(처음 쓰일 때 만들고 지우지 않음), 3단계의 꾸민 사람 `<id>@<ver>`이다.
 * 쓰는 사람 수를 세어 아무도 안 쓴 지 1분이 지나면 지운다. 게임 전체의 텍스처 관리자마다 하나다(lookTextures).
 */
export class LookTextures {
  private readonly users = new Map<string, number>();
  private readonly idleSince = new Map<string, number>();
  private timer = 0;
  /** 성능 확인용: 텍스처를 만든 수와 올리는 데(합성 빼고 addCanvas·칸 등록) 걸린 시간 합(ms) */
  static made = 0;
  static addMs = 0;

  constructor(private readonly textures: Phaser.Textures.TextureManager) {}

  /**
   * key의 그림을 (없으면 만들어) 쓰기 시작한다. 돌려주는 값은 텍스처 이름이다. 꾸민 사람이면 look을 준다.
   * 기본 캐릭터 키가 아닌데 look이 없으면 기본 캐릭터 0번 그림을 쓴다.
   */
  acquire(key: string, look?: Look | null): string {
    if (presetIndex(key) < 0 && !look && !this.textures.exists(`look-${key}`)) key = 'p0';
    const name = `look-${key}`;
    if (!this.textures.exists(name)) this.create(name, look ?? presetLook(presetIndex(key), lookBody()));
    this.users.set(key, (this.users.get(key) ?? 0) + 1);
    this.idleSince.delete(key);
    return name;
  }

  /** 코드로 만든 사람 그림(npcBody.ts, composeLook과 같은 꼴)을 key의 그림으로 올린다. 이미 있으면 그대로 둔다. */
  adopt(key: string, draw: () => HTMLCanvasElement | null) {
    const name = `look-${key}`;
    if (this.textures.exists(name)) return true;
    const canvas = draw();
    if (canvas) this.register(name, canvas);
    return canvas !== null;
  }

  /** acquire로 받은 텍스처 이름을 다 썼다. */
  release(name: string) {
    const key = name.slice('look-'.length);
    const n = (this.users.get(key) ?? 0) - 1;
    if (n > 0) {
      this.users.set(key, n);
      return;
    }
    this.users.delete(key);
    if (presetIndex(key) >= 0) return;
    this.idleSince.set(key, Date.now());
    if (!this.timer) this.timer = window.setTimeout(() => this.sweep(), KEEP_MS + 1000);
  }

  private sweep() {
    this.timer = 0;
    const now = Date.now();
    for (const [key, since] of this.idleSince) {
      if (now - since < KEEP_MS) continue;
      this.idleSince.delete(key);
      if (!this.users.has(key)) this.textures.remove(`look-${key}`);
    }
    if (this.idleSince.size) this.timer = window.setTimeout(() => this.sweep(), KEEP_MS);
  }

  private create(name: string, look: Look) {
    this.register(name, composeLook(look, lookBody()));
  }

  private register(name: string, canvas: HTMLCanvasElement) {
    const body = lookBody();
    const t0 = performance.now();
    const texture = this.textures.addCanvas(name, canvas)!;
    for (const frame of [...LOOK_STAND, ...LOOK_POSES]) {
      const spot = sheetSpot(frame);
      const f = body.frames[frame];
      texture.add(frame, 0, spot.x, spot.y, f.w, f.h);
    }
    LookTextures.made++;
    LookTextures.addMs += performance.now() - t0;
  }
}

const byManager = new WeakMap<Phaser.Textures.TextureManager, LookTextures>();

/** 이 장면(게임)의 사람 그림 텍스처 */
export function lookTextures(scene: Phaser.Scene): LookTextures {
  let looks = byManager.get(scene.textures);
  if (!looks) byManager.set(scene.textures, (looks = new LookTextures(scene.textures)));
  return looks;
}
