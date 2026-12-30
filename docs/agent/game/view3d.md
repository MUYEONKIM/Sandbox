# 3D 장면을 더하는 법

켜고 끄는 스위치는 `src/view3d/on.ts`의 `VIEW3D_ON` 하나다. 끄면 모두 예전 화면이다. 장면을 더할 때는 `src/view3d/scenes.ts`의 `scenes` 표에 `'my-room': () => import('./scenes/my-room')`을 넣고 `src/view3d/scenes/my-room.ts`를 만든다. 첫 화면과 다른 장면에 모형이나 그림을 넣지 않는다.

```ts
import type { Kit } from '../viewer';
import type { World } from '../scenes';
import { room } from '../kit/room';
import { Model } from '../kit/model';

export const view = 'room';
export const leave = '그만 보기';
export function build(kit: Kit): World {
  const model = new Model(room(kit, 12, 10, 5));
  model.box(0x955532, 0, 1, 0, 1, 2, 1, 0, false, 'wood');
  const object = model.group();
  kit.scene.add(object);
  kit.press(object, () => { object.rotation.y += Math.PI / 2; });
  return { update() {}, dispose() {} };
}
```

- `ride`는 손을 뗀 지 2초 뒤 정면으로 돌아오며 밖에서 볼 수 있다. `scope`는 휠, 두 손가락과 단추로 확대한다. 이 둘은 장면에서 `kit.yaw`, `kit.pitch`(라디안), `kit.zoom`을 카메라에 적용한다.
- `seat`와 `room`은 공통 틀이 회전을 맡는다. 앞은 −Z, 위는 +Y다. 앉으면 좌우 110도와 위아래 50도까지 본다. 방에서는 등록한 물건이나 바닥을 누르면 그 앞으로 간다. 6px를 넘겨 끌면 누름을 취소한다. 바닥은 `room()`이 등록한다. 따로 만들 때는 `kit.press(floor, () => {})`로 등록한다.
- `kit/model.ts`의 `paint(kit)`은 시간대별 빛과 안개, `Model`은 같은 모형을 모아 그린다. 상자의 마지막 인자는 stone, brick, wood, cloth, snow, grass와 눈앞에 놓는 촘촘한 pave(벽돌), slab(돌) 가운데 하나다. 무늬는 `grain.webp`이고, 장면의 `load()`에서 `await loadGrain()`을 불러야 나온다. 둥근 것은 `rope`(밧줄, 관)와 `tube`를 쓴다. 1칸은 1단위다.
- `kit/art.ts`에서 `atlas(['oaktree.png'])`로 게임 그림을 최대 16개씩 준비한다. 경로는 public/sprites 기준이다. 장면의 `export async function load()`에서 `await images.load()`, build에서 `const batch = images.build(kit, paint(kit), 개수)`와 `batch.place(번호, x, 높이, z, 폭, 키)`를 쓴다. `horizon()`은 산과 구름 띠를 그린다.
- `update(t, dt)`의 t는 탑승 진행률 0~1, dt는 초다. `dispose()`에서 만든 텍스처와 소리, 타이머 등을 돌려준다. 그림 묶음은 `batch.dispose()`로 돌려준다. 장면 트리에 둔 geometry, material, InstancedMesh는 틀이 정리한다. 밖에서 보는 동안 소리를 끄려면 `pause()`를 둔다.
- **선명하게(2026-12-30)**: 화면의 해상도 그대로 그린다. 느린 기기에서는 `viewer.ts`가 스스로 해상도를 낮추므로 장면에서 따로 정하지 않는다. 그림은 화면에 보이는 크기의 한 배 이상으로 뽑고, 줄이거나 색을 묶어 도트로 만들지 않는다. 2D 도트 그림을 키워 쓰지 않는다. 눈송이, 불티, 별은 둥글게 그린다. 이어지는 벽과 바닥 무늬는 512px이고 민무늬 판을 크게 두지 않는다. 나무는 `trees.webp`, 도시 풍경은 `city-land.ts`의 `outdoors()`, 실내는 `arts.ts`의 `indoor()`와 `tiled()`를 쓴다.
- **망원경의 배율**: `kit.zoomMax`(기본 10)로 그림이 뭉개지지 않는 데까지만 확대하게 한다.
- **가린 것을 그리지 않기**: 겹쳐 그리는 것이 가장 비싸다. 가까운 것부터 그리게 `renderOrder`를 정하고(예: 창틀, 방, 바깥 순서), `Model.group(false, 보는 자리)`로 상자를 가까운 차례로 놓는다. 가운데가 뚫린 큰 그림은 `arts.ts`의 `trimmed()`로 빈 칸을 버린다.
- **끌기**: `kit.grab(물건, { start, move(dx, dy, e), end(moved) })`. 쥐고 있는 동안 화면은 돌지 않는다. `moved`가 false면 누르기만 한 것이다.
- **나가는 단추 없이**: `leave = ''`이면 단추를 만들지 않는다(부르는 쪽의 창에 이미 있을 때).
- **넘길 것이 있는 장면**: `preloadView3D(id, extra)`의 extra가 `load(extra)`로 간다. 어느 지역, 누구인지에 따라 그림을 다르게 받는다.
- **재우고 다시 쓰기**: `viewer.mount(...)`가 준 것의 `rest()`는 그리기를 멈추고 화면에서 떼며, `wake(바뀐 것)`은 새 root에 붙여 바로 다시 그린다. 이때 장면의 `enter()`가 불린다. 다 쓰면 받은 것을 그대로 불러 버린다. 쓰는 곳은 `play/trip/view3d.ts`다.
- **닫기와 키(2026-12-30)**: 장면은 `history`와 `keydown`을 직접 다루지 않는다. 휴대폰의 뒤로 가기는 `look.ts`의 `closeOnBack(close)`이 기록 한 칸으로 받고, 돌려받은 것을 닫힐 때 부르면 그 칸을 치운다. 탈것은 `cityTransit.ts`의 `hookBack`이 타자마자 건다(아직 내릴 수 없는 때면 다시 건다). Esc는 `main.ts`의 `onEscape`가 열린 창을 먼저 닫고, 없으면 내린다(`GameScene.leaveRideView`). 3D가 게임을 덮은 동안 `Keys`는 F, 빈칸, 엔터(채팅), Esc만 받는다(`covered`).
- **열리는 때**: `viewer.ts`는 첫 장을 그린 뒤에 `cover(true)`와 `ready`를 부른다. 먼저 덮으면 장면을 짓는 0.1~0.4초 동안 까맣게 빈다. 사람이 눌러서 여는 것은 `look.ts`의 `loadSoon(id)`로 다 받은 뒤에 연다. 받는 사이에 자리를 떴으면 열지 않고, 4초가 넘으면 예전 화면을 연다.
- 개발 주소는 `?view3d=my-room&phase=evening`다. 시간대는 생략할 수 있다. 브라우저에서 PC·휴대폰과 닫기, 맵 복귀를 확인한다. 화면에는 조작법이나 조건을 적지 않는다.
- 그리기 120회, 삼각형 18만, 텍스처 64MB, 받는 그림 1.2MB 이내. GT 730의 1920×945에서 한 장에 16ms 이내로 그린다. 실시간 그림자와 후처리는 쓰지 않는다.
