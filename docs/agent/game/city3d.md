# 도시 망원경과 탈것

`src/view3d/on.ts`의 `VIEW3D_ON`이 꺼져 있으면 원래의 그림 창과 맵 위 탈것을 쓴다. 3D를 불러오지 못해도 같은 동작으로 이어진다. 장면을 추가하는 법은 [3D 장면 안내](view3d.md)에 있다.

| 장면 | 진입 | 개발 서버 미리보기 |
|---|---|---|
| 도시 망원경 | 전망 탑 아홉 자리 | `?view3d=city-scope&start=0&phase=evening&fire` |
| 주택가 망원경 | 언덕 위 쉼터 | `?view3d=homes-scope&phase=sunset` |
| 케이블카 | 위아래 승강장 | `?view3d=cable-car&down&phase=sunset` |
| 유람선 | 선착장 | `?view3d=river-boat&phase=evening` |
| 오리배 | 공원 선착장 | `?view3d=park-swan&phase=morning` |
| 옥상 회전목마 | 백화점 옥상 | `?view3d=roof-carousel&phase=evening` |
| 옥상 망원경, 시계탑 창 | 백화점 옥상 두 자리, 시계탑 꼭대기 | `?view3d=roof-scope&start=0&phase=morning` |

- 망원경은 `sights.ts`의 기존 자리와 도장을 쓴다. `start`는 북·동·남·서 순으로 0~3이다. `zoom`으로 처음 배율을 바꾼다. `fire`는 미리보기에서 불꽃을 시험한다. 게임은 서버 시각으로 21시부터 3분 동안 상연한다.
- 탈것은 `cityTransit.ts`의 `views`에서 맵과 기구를 함께 찾는다. 맵을 생략하면 놀이공원이다. 타고 내리는 시점과 위치는 맵의 탈것이 정한다. `city-land.ts`의 `progress`는 탑승한 뒤 흐른 시간으로 계산한다. 케이블카의 `angle`은 상행 0, 하행 π다. 중간에 내리면 탄 칸에 서고 완주하면 건너편 승강장에 선다.
- `city-art.ts`는 그림과 창 조명을 공유한다. `city-sound.ts`는 기존 효과음 설정을 따른다. 공원 오리배는 `fair-swan.ts`의 배와 `pond.ts`의 연못을 쓰고 공원 풍경은 따로 불러온다. 물가에 세우는 건물은 앞에서 똑바로 본 그림(`public/view3d/park-swan/`)만 쓴다. 맵의 비스듬한 그림을 세우면 기울어 보인다. 위에서 내려다본 꽃시계와 분수는 아래쪽을 둥근 수풀로 가린다.
- 백화점 옥상의 둘레는 `roof-town.ts` 하나이고 말과 지붕은 `fair-carousel.ts`의 `make`를 그대로 쓴다. `roof-scope`의 `start`는 망원경 둘(0, 1)과 시계탑 창(2)이다. 옥상의 물건을 옮기면 `rooms/store.ts`와 이 장면을 함께 고친다. 3D를 열 수 없으면 전처럼 그림 네 장이 열린다.
- 전차(`?view3d=tram`, 남북선은 `&ns`)는 맵과 같은 `trams.ts`의 `tramAt`에 서버 시각을 넣는다. 중간에 내리면 탄 칸, 끝까지 가면 다음 정류장이다.
- 강변 등불(`?view3d=lanterns`, 다시 앉기는 `&again`)은 그날 밤 등록이 끝난 사람만 물가에서 다시 본다. 밤은 한국 시각 18시부터 다음 날 5시까지다.
- 등대(`?view3d=river-scope&phase=evening&fire`)의 망원경은 3.4배로 당기며 손잡이는 등대 불을 한 번 돌린다. 21시부터 3분간 불꽃이 오른다.
- 주택가 쉼터(`?view3d=homes-scope`)에서 왼쪽은 북쪽 공원과 탑, 가운데는 언덕 아래 동네, 오른쪽은 동쪽 마을이다. 확대하면 창가의 사람, 굴뚝 연기와 전차가 보인다. 미리보기는 `angle`과 `tilt`(라디안), `zoom`(1~10)으로 시작 위치를 고른다.
