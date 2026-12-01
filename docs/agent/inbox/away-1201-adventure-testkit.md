# away/1201-adventure-testkit

로컬 전용 개발 도구다. 게임 코드, 마이그레이션, 실제 사이트는 바뀌지 않는다.

## 한 일
- 로컬 DB의 계정 하나(닉네임으로 찾음)에 모험 시험 상태를 넣는 스크립트 `npm run adv:test`.
  - 넣는 것: 마을 Lv·STR·DEF·AGI·LUK·최대 HP·골드, 장신구 칸 수, 처음 잡은 보스(지역 1~n, 그 지역 중간 보스 포함), 무기 컬렉션(지역·★·보스 무기·몫·id별 가진 수), 장착 무기, 낀 장신구·보석과 가방 장신구, 판 중 BP.
  - 미리 만든 설정: 밸런스 시험의 후반1~4(`late1`~`late4`, 마을 올스텟 200·최대 HP 300·칸 8), 빈 시작 계정(`empty`).
  - `show`: 그 계정의 `adventure_power` 결과와 설정 요약. 모험 스텟 창 숫자와 같다.
  - `restore`: 처음 넣기 전 상태로 되돌림(넣기 전 기록은 `scripts/adv-testkit/.backup/`, 커밋 안 됨).
  - `prod-values` / `local-values`: 로컬 DB의 지역·보스·중간 보스 세기와 흡혈 4단계를 운영 값으로 맞추고 되돌림.
- 연결은 `docker exec supabase_db_iso-sandbox psql` 하나뿐이다. 컨테이너 표식(`com.supabase.cli.project=iso-sandbox`)과 포트 54322가 아니면 멈춘다.
- 사용법: `scripts/adv-testkit/README.md`.

## 바꾼 파일
- scripts/adv-testkit.mjs
- scripts/adv-testkit/README.md, empty.json, late1.json, late2.json, late3.json, late4.json
- package.json (`adv:test` 스크립트)
- .gitignore (`scripts/adv-testkit/.backup/`)

## SQL
- 없음

## 업데이트 내역 초안 (제목 줄 + 자세한 줄)
- 없음(플레이어에게 보이는 변화 없음)

## 테스트 항목
1. 로컬 게임에서 가입 → `npm run adv:test -- apply 닉네임 late3` → 게임 새로 고침 → 시작마을 모험 창 [스텟]의 HP·ATK·DEF·AGI·LUC가 `npm run adv:test -- show 닉네임`과 같다.
2. 판을 시작해 7지역 보스를 잡고 8지역 이후로 간다.
3. `npm run adv:test -- prod-values` → 바뀌는 27줄이 출력된다 → 같은 판에서 7·8지역 보스가 더 오래 걸린다.
4. `npm run adv:test -- local-values`, `npm run adv:test -- restore 닉네임` → 가입했을 때 상태(마을 Lv 1, 무기·장신구 없음)로 돌아간다.

## 제가 정한 것
- `prod-values`는 흡혈 4단계만이 아니라 지역·보스·중간 보스 세기도 운영 값으로 맞춘다. 로컬 DB에는 사용자가 운영 DB에서 직접 바꾼 세기가 없어서 지역 7 보스가 운영의 절반 이하(8.6 vs 18.2)다. 값은 status.md '사용자가 실제 DB에서 직접 바꾼 값'(2026-11-30 Original)과 밸런스 시험 스크립트가 쓴 값과 같다. 흡혈 3단계는 이 가지의 15%를 그대로 둔다.
- 후반1~4 무기 목록은 밸런스 시험 스크립트(`accounts.mjs`의 build)와 같은 규칙으로 만든다. 넷 모두 로컬 DB에 넣어 그 스크립트 결과와 무기·가진 수·장착 무기가 모두 같음을 확인했다.
- 후반 설정의 가방 장신구(배움4·팔찌4·부적4·선제4)는 판 중 갈아 끼우기 시험용으로 넣었다. 끼지 않아서 전투력은 밸런스 시험과 같다.
- 장착 무기 `auto`는 밸런스 시험과 같은 규칙(가진 ATK 무기 가운데 장착 몫이 가장 큰 것, 크리티컬은 × 1.5로 셈).
- 넣기 전 기록은 처음 넣을 때 한 번만 쓴다. 다른 설정을 여러 번 넣어도 `restore`는 가입했을 때 상태로 돌아간다.
- `bp`는 판 중일 때만 넣는다(판을 시작하면 서버가 20으로 정함).
- `restore`로 판 밖이 되었는데 모험 맵에 서 있으면 시작마을(plains)로 옮긴다.
- 게임 띄우는 포트는 5174(`--port 5174`). 다른 세션의 5173과 겹치지 않게.

## 확인한 것
- 시험 계정(look-…@example.test, 브라우저 가입)에 `late3` → 시작마을 모험 스텟 창 HP 1,782,390,877 / ATK 569,235,158 / DEF 1,477,254,317 / AGI 759,271,350 / LUC 518,972,480이 `show`와 같음. 판 중(9지역)에도 같음.
- 로컬 값으로 판 시작 → 보스 1~8을 잡고 9지역(adv_9a)까지 감. `prod-values`로도 보스 1~8을 잡고 9지역까지 감(7지역 보스 4턴, 8지역 보스 9턴, 판 포인트는 나누지 않음).
- `restore`: 넣기 전과 뒤의 프로필·모험 행·컬렉션 md5가 같음(아주 큰 골드 값도 그대로). `prod-values` → `local-values` 뒤 세기·장신구 값 md5가 같음.
- README 예시 설정(★, id, 보석 칸 7, 골드)을 넣고 되돌림.
- `npx tsc --noEmit`, `npm run build` 통과. 시험 계정 지움(로컬 계정 0). 로컬 DB 값(흡혈 3단계 0.15, 4단계 0.02, 세기) 처음과 같음.

## 확인 못 한 것
- 이 PC 로컬 DB에는 사용자의 `test` 계정이 없었다(처음부터 계정 0).
- 판을 화면에서 걸어서 진행하지 않고, 같은 계정으로 게임의 RPC(adventure_start·move·battle)를 차례로 불러 진행했다. 결과는 게임 화면을 새로 고쳐 9지역 맵에서 봄.

## main 기준
- 시작한 커밋: origin/away/1201-adventure-drops d66bd0e(main을 따로 합치지 않음)
- 마지막으로 합친 main 커밋: 합치지 않음
