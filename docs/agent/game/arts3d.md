# 극장, 피아노, 미술관의 3D 보기

`src/view3d/on.ts`의 `VIEW3D_ON`이 켜져 있을 때만 3D로 엽니다. 꺼진 빌드는 기존 피아노, 장면 다시 보기, 전시 그림 넘기기와 도장을 그대로 씁니다.

공통 틀은 [view3d.md](view3d.md)를 봅니다.

## 극장

`?view3d=theater&dots&x=3&y=10&second=81`에서 자리와 상연 시각(초)을 고정합니다. 240초씩 세 극입니다. 각 극의 마지막 60초는 막이 닫힙니다. 662초부터는 영사막이 내려옵니다.

## 피아노

`?view3d=piano&dots`로 보고 업라이트는 `&upright`를 붙입니다. 다섯 옥타브(C2~C7)이고 자리를 옮기는 것은 좌우 단추, 띠, Z와 X입니다.

- 셈은 한곳에 있습니다: `play/pianoDesk.ts`(건반, 페달, 녹음, 곡), `play/pianoSound.ts`(소리), `play/pianoBar.ts`(단추와 책). 3D 장면과 평평한 창(`play/piano.ts`)은 건반만 저마다 그립니다. 기능을 더할 때는 앞의 셋을 고칩니다.
- 건반 크기는 `keyPx`(너비 600 아래 48px, 그 위 65px 이상)가 정하고 카메라가 거기에 맞춰 풀립니다. 카메라 숫자를 손으로 바꾸지 않습니다.
- 소리는 CC0 그랜드 피아노 음 열여섯을 두 세기로 묶은 `public/sound/piano/grand.m4a`입니다. 두 배 빠르게 담아 반으로 늦춰 틉니다. 출처는 `public/licenses/piano-sound.md`이고, 받는 동안은 만든 소리로 칩니다.
- 화면 건반의 뒤는 여리고 앞은 셉니다. 자판은 Shift를 함께 누르면 여립니다. 페달 단추와 스페이스는 따로 놓습니다.
- 녹음은 이 기기의 `localStorage`(`piano.takes`)에 세 자리, 한 자리에 네 겹까지입니다. 서버에 보내지 않습니다. 이름(`name`)과 겹치기 전 길이(`before`)는 예전 녹음에 없어도 됩니다.
- 들으며 겹칠 때 첫 음을 치기 전에 ‘처음부터’를 누르면 반주도 첫 음에 맞춰 시작합니다.
- 저절로 치는 여섯 곡은 새로 지은 곡이고 음 정보만 `public/sound/piano/songs.json`에 있습니다. 창밖(`SONG_SKY`)은 곡을 따릅니다.
- 도장은 음악실에서 직접 친 음 열한 개(`ENOUGH`)입니다. 저절로 친 음은 세지 않습니다.
- 다른 피아노: 방 소품이 `city/dr-piano*`, `city/sc-r-stagepiano*`이거나 가구가 `rd_piano_upright*`이면 저절로 열립니다.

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

## 그릇 공방과 오락실

- 물레(`?view3d=wheel`)는 `play/pottery.ts`의 켜마다 반지름을 읽어 흙의 안팎을 돌려 만듭니다. 유약 넷과 마지막 그릇 셋, PNG, 도장은 평면 판과 같습니다. 완성된 그릇은 한 바퀴 돌고 멈춥니다.
- 박자 놀이(`?view3d=beat-stage`)는 `play/beat.ts`의 시계와 판정, 곡, 점수와 소리를 씁니다. 누른 시각은 `event.timeStamp`를 `SongClock`으로 바꿉니다. 북의 가운데가 판정선이고 곡 선택과 결과 화면에서는 그리기를 쉽니다.
- 두 장면 모두 게임 안에서는 `play/shell.ts`가 창과 키를 맡습니다. 3D 장면을 열 수 없을 때는 같은 창에서 기존 평면 판을 엽니다. 미리보기에서는 장면만 보입니다.
