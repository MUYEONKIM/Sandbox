import { PLAINS_SIZE, TILE_H, TILE_W } from '../config';
import { ORIGIN_Y } from '../iso';
import type { GameMap } from '../game/map';

/**
 * 시작마을 바닥(2026-12-12 B2): 64칸 바닥 그림(방향·철마다 한 장, `village/ground-field[-snow][-rN].webp`, 2048 × 1112)을 1:1로 옮긴다.
 * 그림은 미리 구워 둔다(art-source/town-b2/floor/bake_b2.py, 커밋 안 함). 재질은 B2_floor.csv(칸마다)이고
 * 공원 땅·풀밭·흙길(공원 바닥 타일 무늬), 보도블록·판석(T1·T2), 꽃밭(N4), 빈 필지(공원 풀밭 + 바깥 변 점선), 포장 둘레 경계석,
 * 크리스마스 판의 트리 밑 눈 둔덕, 상점 문 앞 매트가 다 들어 있다. 무늬는 화면 축 192 × 96 되풀이라 같은 무늬 바닥 타일을 놓으면 이어진다.
 * - 캔버스 자리: x = 1024 + (보기 x − 보기 y)·16, y = ORIGIN_Y + (보기 x + 보기 y)·8. 맵 밖은 투명하다(배경 그림이 비침).
 * - 길·광장·필지를 바꾸면 이 그림 여덟 장을 다시 굽는다(맵 자료로 칠하지 않음).
 * GameScene fieldJob·FloorBaker 흐름을 그대로 두려고 생성기 모양을 남겼다(한 번 쉬고 한 장 그림).
 */
export function* paintVillageField(image: CanvasImageSource, _r: number, _map: GameMap): Generator<void, HTMLCanvasElement, void> {
  const canvas = document.createElement('canvas');
  canvas.width = PLAINS_SIZE * TILE_W;
  canvas.height = ORIGIN_Y + PLAINS_SIZE * TILE_H + 16;
  yield;
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  return canvas;
}
