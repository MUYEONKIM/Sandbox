# 화면 도트 글꼴

둘 다 SIL Open Font License 1.1이다. 라이선스 전문은 옆의 두 파일에 있다. 원래 이름은 예약된 이름이라, 나눈 파일 안의 이름은 바꾸었다.

| 파일 | 바꾼 이름 | 원본 | 저작권 | 쓰는 크기 |
| --- | --- | --- | --- | --- |
| `dot-head-*` | ITS Dot Head | NeoDunggeunmo 1.601, https://github.com/neodgm/neodgm | Copyright (c) 2017-2021, Eunbin Jeong (Dalgona.) | 16px의 배수 |
| `dot-body-*` | ITS Dot Body | Galmuri11 Regular 2.40.4, https://github.com/quiple/galmuri | Copyright (c) 2019-2025 Lee Minseo | 12px의 배수 |
| `dot-small-*` | ITS Dot Small | Galmuri11 Bold 2.40.4, 같은 곳 | Copyright (c) 2019-2025 Lee Minseo | 12px의 배수 |

바꾼 것: 글자 모양은 그대로이고, 파일을 셋(`common` 게임 글에 나오는 글자, `more` 나머지 흔한 한글, `rare` 그 밖)으로 나누고 합자와 힌팅 표를 뺐다.
`font.css`의 `unicode-range` 덕분에 화면에 나온 글자가 든 파일만 받는다. 게임 글에 새 글자가 들어가도 `more`나 `rare`에서 나오므로 다시 나누지 않아도 된다.
