import Phaser from 'phaser';
import { assetUrl } from '../assetUrl';

/**
 * 모험 지역 맵 바깥 빈 곳의 배경 그림(2026-12-03 사용자 "모험 맵 뒤의 공허 배경", "프로젝트 폴더에 bg 폴더에 사진 위치시켜뒀다", PM 전달).
 * 지역 번호(맵 자료 zone = 지역 sort 1~14)마다 한 장 `public/sprites/adventure/bg/<번호>.webp`(1600×900, 원본은 본 저장소 `bg/<번호>.png`,
 * 줄이는 스크립트는 본 저장소 `art-source/adventure-bg/convert.py`). 입구 맵(adv_gate)은 지역이 없어 그리지 않는다.
 * - 화면에 고정(scrollFactor 0)해 맵 뒤 가장 아래에 깔고, 화면을 덮게(cover) 맞춘다. 시차 없음.
 * - 그 지역에 들어갈 때 그 장만 읽고, 다른 지역이나 마을로 나가면 텍스처를 내려놓는다. 같은 지역 안에서 맵을 옮기면 그대로 둔다.
 * - 읽는 동안이나 못 읽으면 카메라 배경 단색(maps.ts background) 그대로다. 지옥 분위기 덮개(Daylight mood)는 그림 위에 예전처럼 덮인다.
 * - 그림이 걷는 땅보다 밝아 묻히는 지역은 그림 위에 검은 반투명 막(DIM)을 얹는다.
 * 매 프레임 하는 일은 카메라 크기·줌 숫자 비교뿐이고, 바뀌었을 때만 크기를 다시 맞춘다(fit).
 */

/**
 * 지역마다 그림 위 검은 막의 진하기(0이면 막 없음). 2026-12-03 지역별 화면을 보고 정함(제가 정한 것):
 * 평원은 그림이 밝고 무늬가 많아 걷는 땅보다 눈에 띄고, 구름 정원은 화면 전체가 밝고, 심연 골짜기는 땅과 그림이 같은 청록색이다.
 * 나머지는 그림이 땅보다 어둡거나 색이 달라 막을 두지 않는다(뼈 사막은 그림이 어둡고 땅이 밝다).
 */
const DIM: Record<number, number> = { 1: 0.35, 6: 0.2, 9: 0.25 };

const keyOf = (zone: number) => `adv-backdrop-${zone}`;
const urlOf = (zone: number) => assetUrl(`sprites/adventure/bg/${zone}.webp`);

/**
 * 그림을 받아 풀어 둔다. ImageBitmap으로 풀면(받기·풀기는 메인 스레드 밖) 텍스처로 올릴 때 한 프레임 약 10ms이고,
 * <img>를 그대로 올리면 그때 다시 풀어 약 80ms가 든다(2026-12-03 1600×900 잰 값). createImageBitmap이 없는 브라우저만 <img>.
 */
async function decodeBackdrop(url: string): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`backdrop ${res.status}`);
    return createImageBitmap(await res.blob());
  }
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

export class AdventureBackdrop {
  private image: Phaser.GameObjects.Image | null = null;
  private dim: Phaser.GameObjects.Rectangle | null = null;
  /** 텍스처의 원본(ImageBitmap이면 내려놓을 때 닫는다) */
  private source: ImageBitmap | HTMLImageElement | null = null;
  /** 지금 보이거나 읽는 중인 지역(0이면 없음) */
  private zone = 0;
  private epoch = 0;
  private fitW = 0;
  private fitH = 0;
  private fitZoom = 0;
  /** 성능 확인용: 그림을 받기 시작한 횟수, 받고 풀기(비동기, 메인 스레드 밖, ms), 텍스처 올리고 그림 만들기(한 프레임 안, ms), 크기를 다시 맞춘 횟수 */
  loads = 0;
  loadMs = 0;
  buildMs = 0;
  fits = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
  ) {}

  /** 그림이 깔려 있는 지역(없으면 0, 확인용) */
  get shownZone() {
    return this.image ? this.zone : 0;
  }

  /** 맵에 들어갈 때. zone이 없으면(입구 맵, 마을, 그 밖) 내려놓는다. 같은 지역이면 그대로 둔다. */
  show(zone: number | undefined) {
    if (!zone) {
      this.hide();
      return;
    }
    if (zone === this.zone) return;
    this.hide();
    this.zone = zone;
    const epoch = ++this.epoch;
    const started = performance.now();
    this.loads++;
    decodeBackdrop(urlOf(zone))
      .then((source) => {
        if (epoch !== this.epoch) {
          if (source instanceof ImageBitmap) source.close();
          return;
        }
        this.loadMs = performance.now() - started;
        this.build(zone, source);
      })
      .catch(() => {
        // 못 읽으면 단색 그대로. 같은 지역에 다시 들어오면(다른 지역을 거쳐) 다시 읽는다.
        if (epoch === this.epoch) this.zone = 0;
      });
  }

  private build(zone: number, source: ImageBitmap | HTMLImageElement) {
    const started = performance.now();
    const key = keyOf(zone);
    const textures = this.scene.textures;
    if (!textures.exists(key)) textures.addImage(key, source as HTMLImageElement)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.source = source;
    this.image = this.scene.add.image(0, 0, key).setScrollFactor(0).setDepth(this.depth);
    const dim = DIM[zone] ?? 0;
    if (dim > 0) this.dim = this.scene.add.rectangle(0, 0, 1, 1, 0x000000, dim).setScrollFactor(0).setDepth(this.depth + 0.001);
    this.fitW = 0;
    this.update(this.scene.cameras.main);
    this.buildMs = performance.now() - started;
  }

  /** 카메라가 움직일 때마다 부른다(FOLLOW_UPDATE). 화면 크기나 줌이 바뀐 때만 다시 맞춘다. */
  update(cam: Phaser.Cameras.Scene2D.Camera) {
    const image = this.image;
    if (!image || (cam.width === this.fitW && cam.height === this.fitH && cam.zoom === this.fitZoom)) return;
    this.fitW = cam.width;
    this.fitH = cam.height;
    this.fitZoom = cam.zoom;
    // 화면 고정 물체는 카메라 가운데를 축으로 줌이 곱해진다: 가운데에 두고, 줌을 나눈 화면 크기를 덮게 키운다.
    const viewW = cam.width / cam.zoom;
    const viewH = cam.height / cam.zoom;
    const scale = Math.max(viewW / image.width, viewH / image.height);
    image.setPosition(cam.width / 2, cam.height / 2).setScale(scale);
    this.dim?.setPosition(cam.width / 2, cam.height / 2).setSize(viewW + 2, viewH + 2).setOrigin(0.5, 0.5);
    this.fits++;
  }

  /** 지역을 떠날 때: 그림을 지우고 텍스처를 GPU에서 내려놓는다. 읽는 중이면 버린다. */
  hide() {
    this.epoch++;
    this.image?.destroy();
    this.image = null;
    this.dim?.destroy();
    this.dim = null;
    if (this.zone && this.scene.textures.exists(keyOf(this.zone))) this.scene.textures.remove(keyOf(this.zone));
    if (this.source instanceof ImageBitmap) this.source.close();
    this.source = null;
    this.zone = 0;
  }
}
