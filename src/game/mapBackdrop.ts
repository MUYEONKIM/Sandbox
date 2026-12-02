import Phaser from 'phaser';
import { assetUrl } from '../assetUrl';
import type { BackdropSource } from '../art/backdropFloor';
import { decodeBackdrop } from './adventureBackdrop';
import type { MapId } from './maps';

/**
 * 맵 바깥 빈 곳에 깔 풍경 그림(2026-12-03 사용자 "작업장에 쓸 맵 뒤의 배경", "bg폴더에 평화로운 호숫가 초원 풍경.png 로 넣어놨다. 먼저적용", PM 전달).
 * 맵 id → 그림. 그림을 더하려면 여기 한 줄을 넣는다(원본은 본 저장소 `bg/`, 줄이기는 본 저장소 `art-source/work-bg/convert.py`,
 * edge는 그 스크립트가 찍는 그림 가장자리 평균색).
 * 모험 지역 배경(adventureBackdrop.ts, 화면 고정)과 달리 **월드에 고정**한다: 맵과 함께 움직여 땅이 맵 밖으로 이어져 보인다.
 * 배경이 있는 맵은 바닥 그림의 앞쪽 블록 옆면을 지운다(ground.ts trimGroundSides, 떠 있는 판처럼 보이지 않게).
 * 그림을 읽으면 onReady로 알린다: 바닥을 배경 그림과 같은 그림체로 다시 굽는 맵(workGround.ts BACKDROP_FLOORS, 2026-12-03 낚시터)이 쓴다.
 */
export interface MapBackdropArt {
  /** 그림 주소(public 아래) */
  file: string;
  /**
   * 그림을 깐 뒤 카메라 바탕색: 그림 가장자리 평균색(줌 1에서 화면이 카메라 범위보다 넓을 때 그림 밖에 보임).
   * 그림을 깔기 전에는 maps.ts background가 보인다. 바닥 풀밭이 투명해 그림이 비치는 맵(workGround.ts BACKDROP_FLOORS)은
   * background를 그림 속 맵 자리 풀밭 평균색으로 두어, 그림을 읽는 동안·못 읽었을 때 맵 자리가 풀밭 색으로 보이게 한다.
   * 두 색은 본 저장소 art-source/work-bg/convert.py가 찍는다.
   */
  edge: string;
}

export const MAP_BACKDROPS: Partial<Record<MapId, MapBackdropArt>> = {
  fishing: { file: 'sprites/work/bg/fishing.webp', edge: '#4f775a' },
};

export const hasMapBackdrop = (id: MapId) => MAP_BACKDROPS[id] !== undefined;

/** 덮을 범위(월드): 카메라가 갈 수 있는 범위 */
export interface BackdropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

const keyOf = (id: MapId) => `work-backdrop-${id}`;

export class MapBackdrop {
  image: Phaser.GameObjects.Image | null = null;
  private source: BackdropSource | null = null;
  private mapId: MapId | null = null;
  private epoch = 0;
  /** 성능 확인용: 그림을 받기 시작한 횟수, 받고 풀기(비동기, ms), 텍스처 올리고 그림 만들기(한 프레임 안, ms) */
  loads = 0;
  loadMs = 0;
  buildMs = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
    /** 그림을 깐 직후(그 맵에 있는 동안 한 번): 원본 그림과 그림 격자(왼쪽 위 월드 자리, 배율 = 월드 픽셀 / 원본 픽셀) */
    private readonly onReady?: (id: MapId, source: BackdropSource, grid: { left: number; top: number; scale: number }) => void,
  ) {}

  /** 그림이 깔려 있는지(확인용) */
  get shown() {
    return this.image !== null;
  }

  /**
   * 맵에 들어갈 때. 그 맵 그림이 없으면 내려놓는다. 그림 가운데를 area 가운데에 두고 area를 덮게 키운다(맵 크기는 정해져 있어 한 번만 맞춤).
   * 매 프레임 하는 일은 없다.
   */
  show(id: MapId, area: BackdropArea) {
    const art = MAP_BACKDROPS[id];
    if (!art) {
      this.hide();
      return;
    }
    if (id === this.mapId) return;
    this.hide();
    this.mapId = id;
    const epoch = ++this.epoch;
    const started = performance.now();
    this.loads++;
    decodeBackdrop(assetUrl(art.file))
      .then((source) => {
        if (epoch !== this.epoch) {
          if (source instanceof ImageBitmap) source.close();
          return;
        }
        this.loadMs = performance.now() - started;
        this.build(id, source, area);
      })
      .catch(() => {
        // 못 읽으면 maps.ts background 단색 그대로. 다시 들어오면 다시 읽는다.
        if (epoch === this.epoch) this.mapId = null;
      });
  }

  private build(id: MapId, source: BackdropSource, area: BackdropArea) {
    const started = performance.now();
    const key = keyOf(id);
    const textures = this.scene.textures;
    // smoothPixelArt: 화면에서 2.2배(줌 2)로 커지므로 픽셀은 또렷하게, 픽셀 사이 경계만 부드럽게 키운다(2026-12-03, adventureBackdrop.ts와 같음).
    if (!textures.exists(key)) textures.addImage(key, source as HTMLImageElement)?.setSmoothPixelArt(true);
    this.source = source;
    const image = this.scene.add.image(area.x + area.width / 2, area.y + area.height / 2, key).setDepth(this.depth);
    image.setScale(Math.max(area.width / image.width, area.height / image.height));
    this.image = image;
    this.scene.cameras.main.setBackgroundColor(MAP_BACKDROPS[id]!.edge);
    this.buildMs = performance.now() - started;
    this.onReady?.(id, source, { left: image.x - image.displayWidth / 2, top: image.y - image.displayHeight / 2, scale: image.scaleX });
  }

  /** 맵을 떠날 때: 그림을 지우고 텍스처를 GPU에서 내려놓는다. 읽는 중이면 버린다. */
  hide() {
    this.epoch++;
    this.image?.destroy();
    this.image = null;
    if (this.mapId && this.scene.textures.exists(keyOf(this.mapId))) this.scene.textures.remove(keyOf(this.mapId));
    if (this.source instanceof ImageBitmap) this.source.close();
    this.source = null;
    this.mapId = null;
  }
}
