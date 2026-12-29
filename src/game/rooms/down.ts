import type { RoomLookId } from '../../art/roomLook';
import type { RoomDef } from '../cityRooms';

/**
 * 다시 꾸민 건물 안 셋(거래소, 도박장, 성형외과)에 얹는 꾸밈과 새 가게 방(2026-12-25, 자리는 모두 제가 정한 것).
 * 사용자 기준: "덩그러니 필요한 것만 있는게 아니라, 좀 넓고 실사처럼 제대로 꾸며져있으면 좋겠다".
 *
 * 앞의 셋은 맵 이름과 제 바닥·벽 그림(art/interior.ts)을 그대로 두고 넓히기만 했다(tower.ts의 방 넓이). 여기에는 그 위에 얹는 것만 적는다:
 * 구역 바닥(zones), 벽 장식(walls), 여러 칸 소품(props), 방 꾸미기 블록 그림 가구(furniture). 칸은 방 뒤 모서리(at)에서 잰다(roomDress.ts).
 * 전광판·게임판·경주로·황소 상처럼 그 방의 일과 묶인 것은 tower.ts에 그대로 있다.
 * 가구 방향: _1 앞이 +y, _2 +x, _3 −y, _4 −x. 소품 그림은 이름 그대로가 +y를 보고 -x가 붙은 것이 +x를 본다.
 */
export interface RoomDress extends Pick<RoomDef, 'props' | 'furniture' | 'zones' | 'walls'> {
  /** 방 뒤 모서리 칸(맵 안, tower.ts의 그 방 area와 같다) */
  at: readonly [number, number];
  /** 벽 장식과 구역 바닥의 색을 고르는 겉모습(art/roomLook.ts). 방의 벽과 바닥은 이것으로 칠하지 않는다. */
  look: RoomLookId;
}

/**
 * 거래소 안 26 × 22칸. 문은 앞 왼쪽 변 x 12~14.
 * - 뒤 오른쪽 벽: 큰 전광판과 그 아래 직원(x 9, y 1), 줄 서는 기둥, 전광판을 보는 긴 의자. 전광판 오른쪽은 매매 창구 둘과 그 뒤의 종, 문서장, 금고.
 * - 오른쪽 가운데(남색 깔개): 모니터가 여럿인 책상 섬 둘.
 * - 가운데: 황소 상과 문에서 이어지는 붉은 카펫(바닥 그림).
 * - 앞 오른쪽: 유리로 막은 상담실(둥근 탁자).
 * - 앞 왼쪽(붉은 깔개): 신문과 안락의자 자리, 커피 자리. 낮은 칸막이로 나눈다.
 * 플레이어가 놓은 블록이 있는 칸(x 1~4, y 6~9)에는 아무것도 놓지 않았다.
 */
const EXCHANGE: RoomDress = {
  at: [13, 13],
  look: 'office',
  zones: [
    [15, 4, 24, 9, 'navy_rug'],
    [20, 15, 25, 21, 'walnut'],
    [5, 6, 11, 8, 'navy_rug'],
    [1, 15, 7, 20, 'red_rug'],
  ],
  walls: [
    ['right', 'frame', 19.5, 3],
    ['right', 'lamp', 21.5],
    ['right', 'frame', 23.5, 4],
    ['left', 'lamp', 18],
    ['left', 'frame', 19.5, 3],
    ['left', 'lamp', 21],
    ['frontRight', 'frame', 3, 3],
    ['frontRight', 'lamp', 6],
    ['frontRight', 'clock', 9],
    ['frontRight', 'lamp', 12],
    ['frontRight', 'frame', 17, 4],
    ['frontLeft', 'frame', 3, 3],
    ['frontLeft', 'lamp', 6.5],
    ['frontLeft', 'lamp', 10],
    ['frontLeft', 'lamp', 16],
    ['frontLeft', 'frame', 19, 4],
    ['frontLeft', 'lamp', 23],
  ],
  props: [
    // 직원 앞 줄 서는 기둥
    ['city/dr-rope-x', 7, 3, 1, 2],
    ['city/dr-rope-x', 10, 3, 1, 2],
    // 전광판 오른쪽: 매매 창구 둘, 그 뒤 벽의 종·문서장·금고
    ['city/dr-teller', 18, 2, 3, 1],
    ['city/dr-teller', 21, 2, 3, 1],
    ['city/dr-bell', 18, 0, 1, 1],
    ['city/dr-files', 19, 0, 2, 1],
    ['city/dr-files', 21, 0, 2, 1],
    ['city/dr-safe', 23, 0, 1, 1],
    // 책상 섬 둘
    ['city/dr-desks', 16, 6, 3, 2],
    ['city/dr-desks', 21, 6, 3, 2],
    // 상담실
    ['city/dr-glass', 19, 14, 3, 1],
    ['city/dr-glass', 23, 14, 3, 1],
    ['city/dr-glass-x', 19, 15, 1, 3],
    ['city/dr-glass-x', 19, 18, 1, 3],
    ['city/dr-meeting', 22, 17, 2, 2],
    ['city/dr-files-x', 25, 15, 1, 2],
    // 신문과 안락의자 자리, 커피 자리
    ['city/dr-lowwall', 0, 13, 2, 1],
    ['city/dr-lowwall', 2, 13, 2, 1],
    ['city/dr-lowwall', 4, 13, 2, 1],
    ['city/dr-coffee-x', 0, 14, 1, 2],
    ['city/dr-news', 0, 17, 1, 1],
    ['city/dr-wing', 2, 16, 1, 1],
    ['city/dr-wing', 5, 16, 1, 1],
    // 전광판을 보는 대기 자리와 문 옆 서류 선반
    ['city/dr-files', 8, 16, 2, 1],
    ['city/dr-files-back', 8, 17, 2, 1],
  ],
  furniture: [
    ['rd_bookshelf_tall_2', 0, 18],
    ['rd_bookshelf_tall_2', 0, 19],
    ['rd_table_coffee_2', 3, 18],
    ['rd_armchair_2', 1, 18],
    ['rd_armchair_4', 6, 18],
    ['rd_sofa_long_3', 4, 20],
    ['rd_lamp_floor', 7, 15],
    ['rd_plant_monstera', 0, 21],
    ['rd_plant_tall', 20, 21],
    ['rd_plant_monstera', 25, 21],
    ['rd_plant_tall', 10, 21],
    ['rd_plant_tall', 16, 21],
    ['rd_bench_wood_2', 5, 5],
    ['rd_bench_wood_2', 11, 5],
    ['rd_bench_wood_2', 6, 7],
    ['rd_bench_wood_2', 9, 7],
    ['rd_plant_snake', 8, 7],
    ['rd_lamp_floor', 10, 16],
    ['rd_plant_snake', 15, 10],
    ['rd_plant_snake', 24, 10],
    ['rd_lamp_floor', 25, 13],
  ],
};

/**
 * 도박장 안 26 × 22칸. 문은 앞 오른쪽 변 y 10~12. 게임판 둘(x 5, x 12)과 경주로(뒤 왼쪽 벽 y 4~14), 진행하는 사람 셋은 tower.ts·npcs.ts 그대로다.
 * - 뒤 오른쪽 벽: 게임판 둘 앞에 낮은 난간, 교환 창구(tower.ts), 기계 줄, 붉은 커튼 무대와 피아노.
 * - 무대 앞(남색 깔개): 작은 탁자와 의자, 둥근 소파.
 * - 가운데(초록 깔개): 카드 탁자 둘과 돌림판, 룰렛(tower.ts), 주사위 탁자(푸른 깔개).
 * - 앞 왼쪽(나무 바닥): 바와 높은 의자, 술 선반.
 * - 앞 오른쪽(겨자빛 깔개): 기계 줄 넷(보기만).
 */
const CASINO: RoomDress = {
  at: [13, 13],
  look: 'foyer',
  zones: [
    [7, 5, 15, 9, 'green_rug'],
    [18, 3, 25, 8, 'navy_rug'],
    [10, 15, 14, 18, 'blue_rug'],
    [0, 16, 5, 21, 'walnut'],
    [16, 14, 24, 20, 'mustard_rug'],
    [4, 9, 7, 12, 'green_rug'],
  ],
  walls: [
    ['frontRight', 'lamp', 2],
    ['frontRight', 'frame', 4.5, 4],
    ['frontRight', 'lamp', 7],
    ['frontRight', 'lamp', 15],
    ['frontRight', 'frame', 17.5, 3],
    ['frontRight', 'lamp', 20],
    ['frontLeft', 'lamp', 2],
    ['frontLeft', 'frame', 5, 3],
    ['frontLeft', 'lamp', 8],
    ['frontLeft', 'frame', 12, 4],
    ['frontLeft', 'lamp', 16],
    ['frontLeft', 'frame', 20, 3],
    ['frontLeft', 'lamp', 24],
  ],
  props: [
    // 게임판 앞 난간(가운데 두 칸은 드나드는 길)
    ['city/dr-rail', 3, 4, 2, 1],
    ['city/dr-rail', 7, 4, 2, 1],
    ['city/dr-rail', 10, 4, 2, 1],
    ['city/dr-rail', 14, 4, 2, 1],
    // 뒤 오른쪽 벽: 기계 줄, 무대, 피아노
    ['city/dr-slots', 17, 0, 3, 1],
    ['city/dr-stage', 20, 0, 4, 2],
    ['city/dr-piano', 24, 0, 2, 2],
    // 무대 앞 둥근 소파
    ['city/dr-sofa-x', 18, 5, 2, 2],
    // 가운데 탁자들
    ['city/dr-cards', 8, 6, 2, 2],
    ['city/dr-cards', 13, 7, 2, 2],
    ['city/dr-wheel', 16, 3, 1, 1],
    ['city/dr-dice', 11, 16, 3, 2],
    ['city/dr-cards', 5, 10, 2, 2],
    // 바
    ['city/dr-backbar-x', 0, 17, 1, 3],
    ['city/dr-bar-x', 2, 17, 1, 4],
    // 기계 줄 넷
    ['city/dr-slots', 17, 15, 3, 1],
    ['city/dr-slots', 21, 15, 3, 1],
    ['city/dr-slots', 17, 18, 3, 1],
    ['city/dr-slots', 21, 18, 3, 1],
    // 금빛 등
    ['city/dr-torch', 25, 8, 1, 1],
    ['city/dr-torch', 25, 14, 1, 1],
    ['city/dr-torch', 5, 21, 1, 1],
    ['city/dr-torch', 0, 20, 1, 1],
  ],
  furniture: [
    ['rd_bar_stool', 3, 17],
    ['rd_bar_stool', 3, 18],
    ['rd_bar_stool', 3, 19],
    ['rd_bar_stool', 3, 20],
    // 무대 앞 탁자와 의자(의자는 무대를 본다)
    ['rd_table_cafe', 21, 4],
    ['rd_chair_wood_rose_3', 21, 5],
    ['rd_chair_wood_rose_4', 22, 4],
    ['rd_table_cafe', 23, 6],
    ['rd_chair_wood_rose_3', 23, 7],
    ['rd_chair_wood_rose_2', 22, 6],
    // 앞쪽 소파 자리
    ['rd_sofa_long_3', 9, 21],
    ['rd_table_coffee_2', 8, 19],
    ['rd_armchair_2', 7, 20],
    ['rd_armchair_4', 11, 20],
    ['rd_plant_palm', 15, 21],
    ['rd_plant_monstera', 25, 21],
    ['rd_plant_tall', 25, 3],
  ],
};

/**
 * 성형외과 안 20 × 18칸. 문은 앞 오른쪽 변 y 7~9. 의사(x 7, y 1)와 진료 책상, 약장, 시술 의자, 거울 둘, 대기 의자는 tower.ts 그대로다.
 * - 뒤 오른쪽 벽: 약장, 세면대, 키 재는 저울, 진료 책상, 시술 의자, 전구 거울.
 * - 뒤 오른쪽 구석(민트 체크): 유리창으로 막은 수술실(침대와 큰 등).
 * - 뒤 왼쪽 벽: 상담 책상과 거울.
 * - 앞 왼쪽(푸른 깔개): 대기실(소파, 잡지, 어항).
 * - 문 맞은편: 접수대.
 * - 앞 오른쪽(푸른 체크): 회복 자리(커튼 침대 둘, 가림막).
 * 플레이어가 놓은 블록이 있는 칸 (0,8) (7,3) (9,11) (9,13) (10,9) (11,11) (11,13) (13,13)에는 아무것도 놓지 않았다.
 */
const CLINIC: RoomDress = {
  at: [15, 15],
  look: 'grocery',
  zones: [
    [16, 0, 19, 5, 'mint_check'],
    [1, 10, 6, 16, 'blue_rug'],
    [14, 13, 19, 17, 'blue_check'],
    [7, 8, 12, 14, 'cream_rug'],
  ],
  walls: [
    ['right', 'sash', 3, 2],
    ['right', 'sash', 13, 2],
    ['left', 'sash', 8, 2],
    ['left', 'sash', 14.5, 2],
    ['frontRight', 'sash', 1, 2],
    ['frontRight', 'clock', 4.5],
    ['frontRight', 'lamp', 5.8],
    ['frontRight', 'lamp', 10.8],
    ['frontRight', 'frame', 12.5, 3],
    ['frontRight', 'sash', 14, 2],
    ['frontLeft', 'sash', 2, 3],
    ['frontLeft', 'frame', 7, 4],
    ['frontLeft', 'lamp', 9.5],
    ['frontLeft', 'sash', 11, 2],
    ['frontLeft', 'sash', 15, 3],
  ],
  props: [
    ['city/dr-sink', 3, 0, 1, 1],
    ['city/dr-scale', 4, 0, 1, 1],
    ['city/dr-vanity', 13, 0, 2, 1],
    // 수술실: 유리창 벽 둘과 앞 벽(문 자리 두 칸은 비움)
    ['city/dr-pane-x', 15, 0, 1, 3],
    ['city/dr-pane-x', 15, 3, 1, 3],
    ['city/dr-pane', 17, 6, 3, 1],
    ['city/dr-opbed', 17, 2, 2, 2],
    ['city/dr-cart', 16, 0, 1, 1],
    ['clinic-cabinet', 18, 0, 2, 1],
    // 상담 책상
    ['city/dr-consult-x', 0, 1, 1, 2],
    // 대기실
    ['city/dr-mags', 0, 13, 1, 1],
    ['city/dr-aqua-x', 0, 14, 1, 2],
    // 접수대
    ['city/dr-recept', 14, 10, 3, 1],
    // 회복 자리
    ['city/dr-curtbed', 17, 14, 2, 2],
    ['city/dr-curtbed', 14, 15, 2, 2],
    ['city/dr-screen-x', 16, 14, 1, 2],
  ],
  furniture: [
    ['rd_chair_office_2', 1, 2],
    ['rd_table_coffee_2', 3, 13],
    ['rd_sofa_long_3', 3, 16],
    ['rd_armchair_4', 6, 13],
    ['rd_plant_monstera', 0, 17],
    ['rd_plant_tall', 0, 0],
    ['rd_plant_palm', 19, 17],
    ['rd_plant_snake', 12, 6],
    ['rd_plant_tall', 19, 11],
    ['rd_plant_monstera', 10, 0],
    ['rd_nightstand_1', 19, 14],
    ['rd_stool_round', 16, 3],
    // 가운데 등받이를 맞댄 긴 소파 둘(블록이 놓인 칸을 비킨 자리)
    ['rd_sofa_long_1', 9, 6],
    ['rd_sofa_long_3', 9, 7],
    ['rd_plant_tall', 11, 6],
    ['rd_plant_tall', 7, 7],
    ['rd_plant_monstera', 7, 17],
  ],
};

export const OLD_ROOM_DRESS = { exchange: EXCHANGE, casino: CASINO, clinic: CLINIC } as const satisfies Record<string, RoomDress>;

/**
 * 새 가게 방 넷(자료로 더한 방, cityRooms.ts): 오락실, 사진관, 모퉁이 카페, 옷 가게. 문은 모두 앞 오른쪽 변이다.
 * 일하는 사람 자리와 해 보는 자리는 DOWN_SPOTS에 적었다(자리만, 사람과 화면은 다른 작업이 만든다).
 *
 * 오락실 18 × 14: 뒤 오른쪽 벽에 기계 줄과 인형 뽑기, 경품 선반, 계산대. 뒤 왼쪽 벽에 박자 놀이 기계(해 보는 자리), 농구, 경주, 춤 기계.
 *   가운데 기계 섬 두 줄(보랏빛 깔개)과 하키 탁자(검은 체크), 앞 왼쪽 구석에 사진 부스, 문 옆 쉬는 자리(청록 깔개).
 * 사진관 14 × 12: 뒤 구석에 배경 막과 조명 둘, 삼각대(해 보는 자리, 흰 배경지 바닥). 뒤 오른쪽 벽에 견본 사진과 접수대.
 *   뒤 왼쪽 벽에 소품 옷걸이와 거울, 앞 왼쪽 구석이 작은 현상실(검은 체크), 문 옆 기다리는 자리(크림 깔개).
 * 모퉁이 카페 18 × 14: 뒤 오른쪽 벽에 선반과 카운터, 케이크 진열장, 볶는 기계(벽돌 바닥). 뒤 구석이 소파와 벽난로 자리(청록 깔개).
 *   뒤 왼쪽 벽에 책 선반과 창가 긴 의자 자리, 가운데 큰 탁자(크림 깔개), 앞쪽에 두 사람 자리 셋.
 * 옷 가게 16 × 12: 뒤 오른쪽 벽에 옷걸이 줄과 신발 선반, 탈의실 둘과 거울. 뒤 왼쪽 벽이 마네킹 진열창(흰 단).
 *   가운데 옷걸이와 개어 놓은 옷 탁자(장밋빛 깔개), 앉는 자리, 문 옆 계산대.
 */
const SHOP_ROOMS = {
  down_arcade: {
    name: '오락실',
    size: [18, 14],
    look: 'arcade',
    out: { at: 7, to: 'citydown', art: 'shop' },
    zones: [
      [3, 3, 8, 9, 'violet_rug'],
      [9, 3, 12, 7, 'black_check'],
      [11, 9, 16, 12, 'teal_rug'],
    ],
    walls: [
      ['right', 'neon', 0.6, 0],
      ['right', 'neon', 5.5, 1],
      ['right', 'neon', 8.5, 2],
      ['right', 'neon', 12.5, 4],
      ['right', 'neon', 16.6, 3],
      ['left', 'neon', 1, 5],
      ['left', 'neon', 4.5, 3],
      ['left', 'neon', 7.5, 0],
      ['left', 'neon', 10.5, 1],
      ['left', 'neon', 13, 4],
      ['frontRight', 'neon', 1.5, 2],
      ['frontRight', 'neon', 4, 5],
      ['frontRight', 'neon', 10, 0],
      ['frontRight', 'neon', 12.5, 4],
      ['frontLeft', 'neon', 2, 1],
      ['frontLeft', 'neon', 5, 3],
      ['frontLeft', 'neon', 8, 4],
      ['frontLeft', 'neon', 11, 2],
      ['frontLeft', 'neon', 14, 0],
      ['frontLeft', 'neon', 16.5, 5],
    ],
    props: [
      // 뒤 오른쪽 벽
      ['city/dr-cab-a', 1, 0, 1, 1],
      ['city/dr-cab-b', 2, 0, 1, 1],
      ['city/dr-cab-c', 3, 0, 1, 1],
      ['city/dr-cab-a', 4, 0, 1, 1],
      ['city/dr-claw', 6, 0, 1, 1],
      ['city/dr-claw', 7, 0, 1, 1],
      ['city/dr-prize', 9, 0, 3, 1],
      ['city/dr-change', 12, 0, 1, 1],
      ['city/dr-acounter', 13, 1, 3, 1],
      ['city/dr-cab-b', 17, 0, 1, 1],
      // 뒤 왼쪽 벽: 박자 놀이(해 보는 자리, 앞 칸 x 1을 비움), 농구, 경주, 춤
      ['city/dr-rhythm-x', 0, 2, 1, 2],
      ['city/dr-hoops-x', 0, 5, 1, 2],
      ['city/dr-racer-x', 0, 8, 1, 2],
      ['city/dr-dance', 0, 11, 2, 2],
      // 가운데 기계 섬 두 줄과 하키
      ['city/dr-cab-b', 4, 4, 1, 1],
      ['city/dr-cab-c', 5, 4, 1, 1],
      ['city/dr-cab-a', 6, 4, 1, 1],
      ['city/dr-cab-b', 7, 4, 1, 1],
      ['city/dr-cab-c', 4, 8, 1, 1],
      ['city/dr-cab-a', 5, 8, 1, 1],
      ['city/dr-claw', 6, 8, 1, 1],
      ['city/dr-cab-b', 7, 8, 1, 1],
      ['city/dr-hockey', 10, 4, 2, 2],
      // 사진 부스
      ['city/dr-snap', 3, 12, 2, 1],
    ],
    furniture: [
      ['rd_stool_round', 4, 5],
      ['rd_stool_round', 6, 5],
      ['rd_stool_round', 5, 9],
      ['rd_stool_round', 7, 9],
      ['rd_sofa_long_3', 13, 12],
      ['rd_table_coffee_2', 13, 10],
      ['rd_beanbag', 11, 11],
      ['rd_lamp_floor', 16, 12],
      ['rd_speaker_tall_1', 17, 13],
      ['rd_speaker_tall_1', 8, 0],
      ['rd_plant_snake', 17, 3],
      ['rd_plant_snake', 7, 13],
    ],
  },
  down_photo: {
    name: '사진관',
    size: [14, 12],
    look: 'studio',
    out: { at: 6, to: 'citydown', art: 'shop' },
    zones: [
      [1, 1, 4, 4, 'paper'],
      [0, 9, 4, 11, 'black_check'],
      [7, 7, 11, 10, 'cream_rug'],
    ],
    walls: [
      ['right', 'frame', 5.6, 0],
      ['right', 'frame', 7, 1],
      ['right', 'frame', 8.4, 2],
      ['right', 'frame', 10.5, 4],
      ['right', 'frame', 12.4, 0],
      ['right', 'lamp', 13.4],
      ['left', 'sash', 6.5, 2],
      ['left', 'lamp', 5.6],
      ['left', 'frame', 10, 1],
      ['frontRight', 'frame', 1.5, 3],
      ['frontRight', 'lamp', 3.8],
      ['frontRight', 'lamp', 8.2],
      ['frontRight', 'frame', 10, 5],
      ['frontLeft', 'frame', 1.5, 2],
      ['frontLeft', 'sash', 5, 2],
      ['frontLeft', 'frame', 8.5, 0],
      ['frontLeft', 'sash', 10, 2],
      ['frontLeft', 'frame', 13, 1],
    ],
    props: [
      // 촬영 자리: 배경 막, 조명 둘, 삼각대
      ['city/dr-backdrop', 1, 0, 3, 1],
      ['city/dr-softbox', 0, 2, 1, 1],
      ['city/dr-softbox', 5, 1, 1, 1],
      ['city/dr-tripod', 2, 5, 1, 1],
      // 접수대
      ['city/dr-pcounter', 9, 1, 3, 1],
      // 소품 옷걸이와 거울
      ['city/dr-props-x', 0, 5, 1, 2],
      ['clinic-mirror-x', 0, 7, 1, 1],
      // 현상실
      ['city/dr-lowwall', 0, 8, 2, 1],
      ['city/dr-lowwall', 2, 8, 2, 1],
      ['city/dr-dark-x', 0, 9, 1, 2],
    ],
    furniture: [
        ['rd_sofa_two_3', 8, 10],
      ['rd_table_coffee_2', 8, 8],
      ['rd_armchair_4', 11, 8],
      ['rd_plant_monstera', 13, 0],
      ['rd_plant_tall', 6, 0],
      ['rd_plant_snake', 13, 11],
      ['rd_lamp_floor', 12, 10],
      ['rd_plant_snake', 3, 11],
      ['rd_plant_monstera', 5, 11],
      ['rd_chest_wood_1', 0, 4],
    ],
  },
  down_cafe: {
    name: '모퉁이 카페',
    size: [18, 14],
    look: 'brick_cafe',
    out: { at: 7, to: 'citydown', art: 'wood' },
    zones: [
      [9, 0, 17, 3, 'brick_floor'],
      [1, 1, 7, 4, 'teal_rug'],
      [5, 6, 10, 9, 'cream_rug'],
    ],
    walls: [
      ['right', 'lamp', 2.5],
      ['right', 'sash', 6.5, 2],
      ['right', 'lamp', 9.3],
      ['right', 'lamp', 16.5],
      ['left', 'frame', 1.5, 3],
      ['left', 'sash', 6, 3],
      ['left', 'lamp', 9.6],
      ['left', 'sash', 10.5, 2],
      ['frontRight', 'sash', 1, 2],
      ['frontRight', 'menu', 3.5],
      ['frontRight', 'lamp', 5.5],
      ['frontRight', 'lamp', 8.6],
      ['frontRight', 'sash', 10, 3],
      ['frontLeft', 'sash', 1.5, 3],
      ['frontLeft', 'frame', 6, 4],
      ['frontLeft', 'lamp', 8.5],
      ['frontLeft', 'sash', 10, 3],
      ['frontLeft', 'frame', 14.5, 3],
      ['frontLeft', 'lamp', 16.5],
    ],
    props: [
      // 카운터: 뒤 선반 둘, 카운터와 케이크 진열장, 볶는 기계
      ['city/dr-backshelf', 10, 0, 3, 1],
      ['city/dr-backshelf', 13, 0, 3, 1],
      ['city/dr-espresso', 10, 2, 4, 1],
      ['city/dr-cakes', 14, 2, 2, 1],
      ['city/dr-roaster', 16, 0, 1, 1],
      // 소파와 벽난로 자리
      ['city/dr-nook', 0, 0, 2, 2],
      ['city/dr-hearth', 3, 0, 2, 1],
      // 뒤 왼쪽 벽: 책 선반, 창가 긴 의자
      ['city/dr-books-x', 0, 3, 1, 2],
      ['city/dr-windowseat-x', 0, 6, 1, 3],
      // 가운데 큰 탁자, 두 사람 자리 셋
      ['city/dr-communal', 6, 7, 3, 2],
      ['city/dr-duo', 1, 10, 2, 2],
      ['city/dr-duo', 6, 11, 2, 2],
      ['city/dr-duo', 11, 11, 2, 2],
      ['city/dr-pastry', 16, 4, 1, 1],
    ],
    furniture: [
      ['rd_armchair_3', 3, 3],
      ['rd_armchair_3', 5, 3],
      ['rd_table_cafe', 1, 6],
      ['rd_table_cafe', 1, 8],
      ['rd_chair_wood_4', 2, 6],
      ['rd_chair_wood_4', 2, 8],
      ['rd_bar_stool', 10, 3],
      ['rd_bar_stool', 12, 3],
      ['rd_plant_monstera', 6, 0],
      ['rd_plant_tall', 9, 0],
      ['rd_plant_palm', 17, 13],
      ['rd_plant_snake', 0, 13],
      ['rd_plant_tall', 17, 0],
      ['rd_lamp_floor', 2, 2],
      ['rd_plant_monstera', 15, 12],
    ],
  },
  down_wear: {
    name: '옷 가게',
    size: [16, 12],
    look: 'boutique',
    out: { at: 6, to: 'citydown', art: 'shop' },
    zones: [
      [0, 1, 1, 7, 'paper'],
      [4, 3, 10, 8, 'rose_rug'],
      [11, 1, 15, 2, 'cream_rug'],
    ],
    walls: [
      ['right', 'lamp', 0.5],
      ['right', 'lamp', 4.5],
      ['right', 'lamp', 7.5],
      ['right', 'lamp', 10.5],
      ['left', 'sash', 1.5, 3],
      ['left', 'sash', 5, 3],
      ['left', 'lamp', 8.5],
      ['left', 'frame', 10, 3],
      ['frontRight', 'frame', 1.5, 4],
      ['frontRight', 'lamp', 3.8],
      ['frontRight', 'lamp', 8.2],
      ['frontRight', 'sash', 9, 2],
      ['frontLeft', 'sash', 1.5, 3],
      ['frontLeft', 'frame', 6, 3],
      ['frontLeft', 'clock', 8],
      ['frontLeft', 'sash', 10, 3],
      ['frontLeft', 'lamp', 14],
    ],
    props: [
      // 뒤 오른쪽 벽: 옷걸이, 신발 선반, 탈의실 둘, 거울
      ['city/dr-rack-a', 1, 0, 3, 1],
      ['city/dr-shoes', 5, 0, 2, 1],
      ['city/dr-rack-b', 8, 0, 2, 1],
      ['city/dr-fitting', 11, 0, 2, 1],
      ['city/dr-fitting', 13, 0, 2, 1],
      ['clinic-mirror', 15, 0, 1, 1],
      // 마네킹 진열창
      ['city/dr-manq-a', 0, 2, 1, 1],
      ['city/dr-manq-b', 0, 4, 1, 1],
      ['city/dr-manq-a', 0, 6, 1, 1],
      ['city/dr-rack-a-x', 0, 8, 1, 3],
      // 가운데 옷걸이, 계산대
      ['city/dr-rack-b', 5, 4, 2, 1],
      ['city/dr-shoes-x', 4, 6, 1, 2],
      ['city/dr-wcounter', 11, 10, 3, 1],
    ],
    furniture: [
      ['rd_table_big', 8, 5],
      ['rd_sofa_two_3', 7, 11],
      ['rd_stool_round', 12, 3],
      ['rd_plant_monstera', 0, 0],
      ['rd_plant_tall', 15, 11],
      ['rd_plant_palm', 0, 11],
      ['rd_lamp_floor', 10, 0],
      ['rd_plant_monstera', 15, 9],
      ['rd_basket_rattan', 3, 11],
      ['rd_coat_rack', 15, 3],
    ],
  },
} as const satisfies Record<string, RoomDef>;

/** 백화점의 벽: 기둥 사이마다 긴 창과 벽등. len은 벽 길이(칸) */
function salonWall(side: 'left' | 'right' | 'frontLeft' | 'frontRight', len: number) {
  const out: (readonly [typeof side, 'pillar' | 'tallwin' | 'lamp', number, number?])[] = [];
  for (let at = 0; at + 1 <= len; at += 6) {
    out.push([side, 'pillar', at]);
    if (at + 6 <= len) out.push([side, 'tallwin', at + 1.2, 4], [side, 'lamp', at + 5.6]);
  }
  return out;
}

/**
 * 큰 번화가의 새 방 넷(2026-12-30 "좀 넓고 실사처럼 제대로 꾸며져있으면 좋겠다"). 자리는 모두 제가 정한 것이고 그림은 큰 번화가 그림의 크림, 청록, 금빛을 따른다.
 * - 백화점 28 × 24: 가운데 분수, 큰 샹들리에 둘, 뒤 벽은 향수와 모자, 왼쪽 벽은 시계. 뒤 귀퉁이 둥근 계단이 옥상으로 간다.
 * - 옥상 26 × 22: 하늘이 트인 방. 돌난간 밖은 시내 지붕들이고, 가운데 회전목마는 이 방 안에서 탄다(rides).
 * - 시계탑 22 × 18: 벽을 따라 도는 계단 끝에 큰 시계판, 그 앞의 톱니 셋은 돈다(downTown.ts).
 * - 음반 가게 20 × 16: 가운데 축음기를 누르면 곡을 고른다(gramophone.ts).
 */
export const BIG_TOWN_ROOMS = {
  down_depart: {
    name: '백화점',
    size: [28, 24],
    look: 'salon',
    out: { at: 12, to: 'citydown', art: 'shop' },
    steps: [{ x: 3, y: 5, to: 'down_roof', label: '옥상 정원', stand: [23, 17] }],
    zones: [
      [0, 0, 6, 6, 'compass'], [8, 6, 20, 18, 'star'], [20, 11, 27, 13, 'runner'], [8, 1, 14, 4, 'rose_rug'], [17, 1, 25, 5, 'mustard_rug'],
      [1, 9, 5, 17, 'navy_rug'], [9, 19, 18, 22, 'green_rug'], [20, 17, 26, 22, 'cream_rug'], [2, 18, 6, 22, 'plum_rug'],
    ],
    walls: [
      ...salonWall('right', 28), ...salonWall('left', 24), ...salonWall('frontLeft', 28),
      ['frontRight', 'pillar', 0], ['frontRight', 'tallwin', 1.2, 4], ['frontRight', 'lamp', 5.6], ['frontRight', 'pillar', 6], ['frontRight', 'lamp', 9],
      ['frontRight', 'lamp', 15.5], ['frontRight', 'pillar', 18], ['frontRight', 'tallwin', 18.8, 4],
    ],
    props: [
      ['city/lm-stairs', 2, 2, 3, 3], ['city/bf-fountain', 12, 10, 5, 5],
      ['land/kc-chandelier', 11, 3, 1, 1], ['land/kc-chandelier', 3, 12, 1, 1],
      // 향수
      ['city/dt-r-perfume', 8, 0, 2, 1], ['city/dt-r-perfume', 10, 0, 2, 1], ['city/dr-vanity', 13, 0, 2, 1], ['city/dt-r-perfume', 10, 3, 2, 1],
      // 모자와 옷
      ['city/dr-manq-a', 17, 0, 1, 1], ['city/dr-shoes', 18, 0, 2, 1], ['city/dr-manq-b', 20, 0, 1, 1], ['city/dr-rack-a', 21, 0, 3, 1], ['city/dr-manq-a', 24, 0, 1, 1],
      ['city/dt-r-hats', 18, 3, 2, 1], ['city/dt-r-hats', 21, 3, 2, 1], ['city/dr-wcounter-x', 25, 3, 1, 3],
      // 시계
      ['city/dt-r-watch-x', 0, 9, 1, 2], ['city/dt-r-watch-x', 0, 11, 1, 2], ['city/dt-r-watch-x', 0, 14, 1, 2], ['city/dt-r-watch-x', 0, 16, 1, 2],
      ['city/dt-r-watch-x', 3, 11, 1, 2], ['city/dt-r-watch-x', 3, 14, 1, 2],
      // 안내대, 앞쪽 피아노와 여행 가방
      ['city/dr-recept', 22, 8, 3, 1], ['city/dr-piano', 3, 19, 2, 2], ['city/gt-r-bags', 20, 21, 2, 1], ['city/dr-manq-b', 6, 23, 1, 1], ['city/dr-manq-a', 4, 23, 1, 1],
    ],
    furniture: [
      ['rd_bench_wood_2', 14, 17], ['rd_bench_wood_2', 14, 8], ['rd_bench_wood_1', 10, 12],
      ['rd_ottoman', 9, 3], ['rd_ottoman', 13, 3], ['rd_mirror_tall', 26, 0], ['rd_mirror_stand_1', 16, 0],
      ['rd_sofa_chester_1', 10, 19], ['rd_table_marble', 11, 21], ['rd_armchair_2', 9, 21], ['rd_armchair_4', 16, 21], ['rd_sofa_two_1', 15, 19],
      ['rd_vase_flowers', 11, 21], ['rd_gift_big', 23, 19], ['rd_gift_box', 24, 19], ['rd_gift_small', 23, 20], ['rd_bear', 25, 20], ['rd_balloons', 22, 18], ['rd_penguin_doll_1', 24, 21],
      ['rd_plant_palm', 7, 0], ['rd_plant_palm', 15, 0], ['rd_plant_palm', 27, 0], ['rd_plant_palm', 0, 7], ['rd_plant_palm', 0, 23], ['rd_plant_palm', 27, 23],
      ['rd_plant_monstera', 8, 23], ['rd_plant_monstera', 19, 23], ['rd_plant_round', 27, 9], ['rd_plant_round', 27, 15], ['rd_plant_tulip', 8, 18], ['rd_plant_tulip', 20, 18], ['rd_plant_tulip', 8, 6],
    ],
  },
  down_roof: {
    name: '옥상 정원',
    size: [26, 22],
    look: 'rooftop',
    steps: [{ x: 23, y: 19, to: 'down_depart', label: '백화점', stand: [3, 7] }],
    flights: [{ area: [22, 18, 24, 20], up: 'y-' }],
    zones: [
      [1, 1, 7, 8, 'lawn'], [1, 15, 7, 20, 'lawn'], [8, 6, 17, 15, 'deck'], [19, 4, 24, 12, 'deck'],
    ],
    props: [
      // 온실과 텃밭
      ['city/hm-greenhouse', 2, 2, 2, 2], ['city/hm-greenhouse', 4, 2, 2, 2], ['city/hm-potshelf', 1, 1, 1, 1], ['city/hm-potshelf', 6, 1, 1, 1],
      ['city/hm-veg-tomato', 2, 6, 1, 1], ['city/hm-veg-lettuce', 3, 6, 1, 1], ['city/hm-veg-carrot', 4, 6, 1, 1], ['city/hm-veg-cabbage', 5, 6, 1, 1], ['city/hm-can', 6, 6, 1, 1],
      ['land/y-scope', 18, 1, 2, 2], ['land/y-scope', 1, 11, 2, 2],
      // 난간을 따라 선 돌 꽃밭과 나무
      ['city/dt-bed', 9, 0, 2, 1], ['city/dt-bed', 12, 0, 2, 1], ['city/dt-bed', 15, 0, 2, 1], ['city/dt-bed', 22, 0, 2, 1], ['city/dt-bed-x', 0, 9, 1, 2], ['city/dt-bed-x', 0, 14, 1, 2], ['city/dt-bed-x', 0, 18, 1, 2],
      ['city/dt-tree', 8, 0, 1, 1], ['city/dt-tree', 11, 0, 1, 1], ['city/dt-tree', 14, 0, 1, 1], ['city/dt-tree', 25, 0, 1, 1], ['city/dt-tree', 0, 13, 1, 1], ['city/dt-tree', 0, 21, 1, 1],
      ['city/bf-planter-a', 8, 6, 1, 1], ['city/bf-planter-a', 17, 6, 1, 1], ['city/bf-planter-a', 8, 15, 1, 1], ['city/bf-planter-a', 17, 15, 1, 1],
      ['city/dt-lamp', 8, 4, 1, 1], ['city/dt-lamp', 17, 4, 1, 1], ['city/dt-lamp', 8, 17, 1, 1], ['city/dt-lamp', 17, 17, 1, 1],
      ['city/dt-bench', 11, 6, 1, 1], ['city/dt-bench', 14, 6, 1, 1], ['city/dt-seat', 11, 16, 1, 1], ['city/dt-seat', 14, 16, 1, 1],
      ['city/dt-parasol', 20, 5, 1, 1], ['city/dt-parasol', 23, 7, 1, 1], ['city/dt-parasol', 20, 10, 1, 1], ['city/hm-swingseat', 3, 17, 2, 1],
      ['city/hm-tree-a', 6, 19, 1, 1], ['city/hm-tree-b', 2, 19, 1, 1],
    ],
    closed: [[10, 8, 15, 13]],
    rides: [{
      id: 'roof-carousel', name: '옥상 회전목마', sprite: 'city/fr-blank', x: 10, y: 8, w: 6, d: 6, stand: [12, 14],
      car: 'city/fr-blank', spin: true, path: [[12, 14, 0], [12, 14, 0]], ms: 60000, to: { at: [12, 14] },
    }],
  },
  down_clock: {
    name: '시계탑',
    size: [22, 18],
    look: 'belfry',
    out: { at: 9, to: 'citydown', art: 'wood' },
    zones: [[7, 7, 18, 10, 'stage'], [9, 12, 13, 16, 'red_rug'], [19, 8, 21, 10, 'runner'], [14, 1, 20, 4, 'green_rug'], [2, 7, 6, 12, 'slate']],
    walls: [
      ['right', 'dial', 6.75], ['right', 'beam', 10], ['right', 'lamp', 12], ['right', 'sash', 14.5, 2], ['right', 'lamp', 18], ['right', 'beam', 21],
      ['left', 'beam', 6], ['left', 'lamp', 8], ['left', 'dial', 11.5], ['left', 'lamp', 15], ['left', 'beam', 17],
      ['frontRight', 'beam', 0], ['frontRight', 'sash', 2, 3], ['frontRight', 'lamp', 6.5], ['frontRight', 'lamp', 11.5], ['frontRight', 'sash', 13, 3], ['frontRight', 'beam', 17],
      ['frontLeft', 'beam', 0], ['frontLeft', 'dial', 6], ['frontLeft', 'lamp', 10], ['frontLeft', 'dial', 15], ['frontLeft', 'beam', 21],
    ],
    props: [
      ['city/dt-r-stair-b', 0, 0, 9, 2], ['city/dt-r-stair-a', 0, 2, 2, 3], ['city/dt-r-bell', 10, 13, 2, 2],
      ['city/dr-files', 11, 0, 2, 1],
      // 고치는 자리: 떼어 낸 톱니, 연장, 상자와 통
      ['ruin/st-gear', 3, 9, 1, 1], ['ruin/st-gear', 5, 11, 1, 1], ['ruin/st-gears', 4, 8, 1, 1], ['city/hm-tools', 0, 11, 1, 1], ['coop-crates', 0, 7, 1, 1], ['smithy-barrel', 1, 7, 1, 1],
      ['coop-crates', 7, 17, 1, 1], ['coop-crates', 8, 17, 1, 1], ['smithy-barrel', 9, 17, 1, 1],
    ],
    closed: [[8, 8, 17, 8]],
    furniture: [
      ['rd_shelf_cube_1', 13, 0], ['rd_bookshelf_tall_1', 14, 0], ['rd_chest_wood_1', 19, 0], ['rd_table_long_2', 16, 2], ['rd_clock_desk', 16, 2], ['rd_lamp_desk', 17, 2],
      ['rd_stool_round', 16, 3], ['rd_armchair_4', 20, 3], ['rd_table_cafe', 20, 2], ['rd_hourglass', 20, 2], ['rd_box_cardboard', 21, 0], ['rd_box_cardboard', 20, 0],
      ['rd_chest_wood_2', 0, 8], ['rd_bench_wood_1', 0, 13], ['rd_firewood_1', 0, 16], ['rd_plant_rubber', 21, 5], ['rd_plant_snake', 21, 13],
      ['rd_armchair_3', 17, 15], ['rd_table_oak', 17, 13], ['rd_chess_board', 17, 13], ['rd_lamp_floor', 19, 16], ['rd_plant_tall', 0, 17], ['rd_bench_wood_2', 4, 15], ['rd_table_long_1', 3, 10], ['rd_clock_desk', 3, 10], ['rd_lamp_desk', 3, 11], ['rd_stool_round', 2, 10],
    ],
  },
  down_record: {
    name: '음반 가게',
    size: [20, 16],
    look: 'records',
    out: { at: 8, to: 'citydown', art: 'shop' },
    zones: [[7, 5, 13, 11, 'compass'], [2, 3, 5, 12, 'teal_rug'], [14, 7, 19, 9, 'runner'], [13, 11, 18, 14, 'red_rug'], [12, 1, 18, 2, 'cream_tile']],
    walls: [
      ['right', 'lamp', 11], ['right', 'lamp', 19], ['left', 'lamp', 11.5], ['left', 'frame', 13.5, 4],
      ['frontRight', 'sash', 1, 3], ['frontRight', 'lamp', 5], ['frontRight', 'lamp', 11], ['frontRight', 'sash', 12, 3],
      ['frontLeft', 'sash', 1, 3], ['frontLeft', 'lamp', 5], ['frontLeft', 'frame', 7, 3], ['frontLeft', 'sash', 9, 3], ['frontLeft', 'lamp', 13], ['frontLeft', 'sash', 15, 3],
    ],
    props: [
      ['city/dt-r-shelf', 1, 0, 3, 1], ['city/dt-r-shelf', 4, 0, 3, 1], ['city/dt-r-shelf', 7, 0, 3, 1], ['city/dt-r-shelf', 12, 0, 3, 1], ['city/dt-r-shelf', 15, 0, 3, 1],
      ['city/dt-r-shelf-x', 0, 2, 1, 3], ['city/dt-r-shelf-x', 0, 5, 1, 3], ['city/dt-r-shelf-x', 0, 8, 1, 3],
      ['city/dt-r-bin', 3, 4, 2, 1], ['city/dt-r-bin', 3, 7, 2, 1], ['city/dt-r-bin', 3, 10, 2, 1],
      ['city/dr-pcounter', 13, 3, 3, 1], ['city/dt-r-gramophone', 10, 8, 1, 1],
    ],
    furniture: [
      ['rd_armchair_2', 8, 8], ['rd_armchair_4', 12, 8], ['rd_armchair_3', 10, 10], ['rd_armchair_1', 10, 6],
      ['rd_sofa_two_1', 14, 11], ['rd_table_coffee_2', 14, 13], ['rd_books_stack_1', 14, 13], ['rd_speaker_tall_1', 13, 11], ['rd_speaker_tall_1', 17, 11],
      ['rd_console_1', 18, 11], ['rd_record_player_1', 18, 11], ['rd_table_cafe', 17, 13], ['rd_headphone_stand', 17, 13], ['rd_armchair_4', 18, 13],
      ['rd_guitar_stand_1', 10, 0], ['rd_cello_1', 11, 0], ['rd_lamp_floor', 18, 0], ['rd_plant_monstera', 19, 0], ['rd_plant_palm', 0, 12], ['rd_plant_tall', 0, 15],
      ['rd_plant_rubber', 19, 15], ['rd_bench_wood_2', 4, 14], ['rd_plant_snake', 19, 5], ['rd_plant_snake', 19, 11], ['rd_lamp_floor', 8, 14],
    ],
  },
} as const satisfies Record<string, RoomDef>;

export const DOWN_ROOMS = { ...SHOP_ROOMS, ...BIG_TOWN_ROOMS } as const satisfies Record<string, RoomDef>;

/**
 * 자리만 적은 것(방 안쪽 칸, 맵 칸은 +15): 일하는 사람이 설 칸(staff)과, 해 보는 물건의 칸(thing)·그 앞에 서는 칸(stand).
 * 사람과 누르면 열리는 화면은 다른 작업이 만든다.
 */
export const DOWN_SPOTS = {
  down_arcade: { staff: [14, 0], thing: [0, 2], stand: [1, 2] },
  down_photo: { staff: [10, 0], thing: [2, 5], stand: [2, 2] },
  down_cafe: { staff: [12, 1] },
  down_wear: { staff: [12, 9] },
} as const;

/**
 * 소품 그림에 든 앉는 자리(맵 칸): 칸, 보는 쪽(+x 남동, +y 남서), 앉는 면 높이, 앉으러 가는 칸. 화면을 돌리면 보는 쪽도 같이 돈다.
 * 거래소 신문 자리의 날개 의자 둘, 모퉁이 카페 창가 긴 의자 세 칸. 탁자와 한 그림인 의자(회의 탁자, 카드 탁자, 두 사람 탁자)는 앉지 않는다.
 */
export const DOWN_SEATS: Record<string, readonly (readonly [x: number, y: number, face: 'SE' | 'SW', z: number, fx: number, fy: number])[]> = {
  exchange: [
    [15, 29, 'SW', 11, 15, 30],
    [18, 29, 'SW', 11, 18, 30],
  ],
  down_cafe: [
    [15, 21, 'SE', 11, 16, 22],
    [15, 22, 'SE', 11, 16, 22],
    [15, 23, 'SE', 11, 16, 22],
  ],
};
