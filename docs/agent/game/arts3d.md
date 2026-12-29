# 극장, 피아노, 미술관의 3D 보기

`src/view3d/on.ts`의 `VIEW3D_ON`이 켜져 있을 때만 3D로 엽니다. 꺼진 빌드는 기존 피아노, 장면 다시 보기, 전시 그림 넘기기와 도장을 그대로 씁니다.

공통 틀은 [view3d.md](view3d.md)를 봅니다.

## 극장

`?view3d=theater&dots&x=3&y=10&second=81`에서 자리와 상연 시각(초)을 고정합니다. 240초씩 세 극입니다. 각 극의 마지막 60초는 막이 닫힙니다. 662초부터는 영사막이 내려옵니다.

## 피아노

`?view3d=piano&dots`로 보고 업라이트는 `&upright`를 붙입니다. 피아노 자판과 소리, 도장 기준은 기존 피아노와 공유합니다. 세로 화면은 C4~C5, G4~G5를 번갈아 보여 줍니다. 스무 건반 안에서 흰 건반 여덟 개씩을 보여 주기 위해 가운데가 겹칩니다.

### 연습곡의 출처

아래는 모두 발행한 지 95년이 넘은 악보에 실린 옛 선율입니다. 선율의 앞부분만 음 번호로 적었습니다. 가사, 편곡 반주와 녹음은 쓰지 않습니다. [Project Gutenberg 61009](https://www.gutenberg.org/ebooks/61009)의 MusicXML 파일 여섯 개는 대조용으로만 받았고 게임이나 저장소에 넣지 않습니다. 파일의 별도 이용 조건에 의존하지 않습니다.

- 작은 별은 모차르트(1756~1791)의 [K.265, 구 모차르트 전집 XXI](https://vmirror.imslp.org/files/imglnks/usimg/b/b3/IMSLP56885-PMLP55775-Mozart_Werke_Breitkopf_Serie_21_KV265.pdf) 주제입니다. 19세기 브라이트코프 운트 헤르텔 판입니다. 동요집의 twinkle.mxl은 다른 가락으로 미사용입니다.
- 종소리는 [Ding Dong Bell](https://www.gutenberg.org/cache/epub/61009/images/dingdong_music.jpg), 1911년 Augener판 13쪽의 전래 동요입니다. 대조 파일은 dingdong.mxl입니다.
- 뽕나무 둘레를 돌며는 [The Mulberry Bush](https://www.gutenberg.org/cache/epub/61009/images/mulberry_music.jpg), 같은 1911년판 17쪽의 전래 동요입니다. 대조 파일은 mulberry.mxl입니다.
- 양키 두들은 [Yankee Doodle](https://www.gutenberg.org/cache/epub/61009/images/yankeedoodle_music.jpg), 같은 1911년판 45쪽의 옛 노래입니다. 대조 파일은 yankeedoodle.mxl입니다.
- 생쥐 세 마리는 [Three Blind Mice](https://www.gutenberg.org/cache/epub/61009/images/threeblindmice_music.jpg), 같은 1911년판 15쪽의 전래 동요입니다. 대조 파일은 threeblindmice.mxl입니다.
- 메리의 어린 양은 [Mary Had a Little Lamb](https://www.gutenberg.org/cache/epub/61009/images/marylamb_music.jpg), 같은 1911년판 7쪽의 옛 동요입니다. 대조 파일은 marylamb.mxl입니다.

## 미술관

`?view3d=gallery&dots&work=0`에서 작품 번호를 0~7로 바꾸면 해당 그림 앞에서 시작합니다. `&hall`은 조각과 창을 보는 자리이고 `&inside`는 그림 속입니다. 원래 그림 여덟 장은 `src/game/sights/arts.ts`의 차례를 따릅니다. 홀에서는 축소본만 쓰고 가까워진 작품의 원화 한 장을 읽습니다. 높이와 수평선에 따라 면의 깊이를 다르게 두고 시선이 바뀔 때만 꼭짓점을 움직입니다. 그림을 누르면 차례로 물고기, 등대, 새 떼, 포자, 구름 사이 섬, 얼음, 온천의 물방울, 불티가 움직입니다.

## 게임에서 열고 닫기

- 스위치가 켜져 있으면 방의 물건 근처에 도착할 때 장면을 미리 받습니다. `src/view3d/artsVisit.ts`는 열려 있는 동안 자판 입력과 뒤로 가기를 맡고 원래 화면을 덮습니다. 장면을 열지 못하면 기존 상영 목록, 피아노 또는 그림 넘기기로 돌아갑니다.
- 객석에 앉은 채 0.6초가 지나면 해당 칸에서 엽니다. 일어나거나 맵을 옮기면 예약한 열기를 무시합니다. 다른 손님의 자리는 열 때 한 번 읽습니다. 동행은 빈 옆자리에 앉힙니다. 꽃은 던진 사람에게만 보입니다.
- 음악실을 비롯한 고정 피아노는 방 소품과 가구에서 찾고 설치한 피아노는 붙어 있는 칸의 가구에서 찾습니다. 같은 맵에 소리를 보내지 않습니다.
- 미술관은 작품 앞의 F나 눌러서 엽니다. 그림 속에서 뒤로 가면 먼저 액자 앞으로 돌아갑니다.
