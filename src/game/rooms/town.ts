import type { RoomDef } from '../cityRooms';

/**
 * 시작마을 주점 안과 단독주택 열 채 안(2026-12-25, 사용자 "주방뿐만이 아니라 다른 건물들도 내부가 다 진짜처럼 그럴싸하게 꾸며져있어야한다", "건물은 들어갈 수 있어야 한다").
 * 방은 글자 자료뿐이고(cityRooms.ts RoomDef), 소품 그림(shoproom/, city/, kroom/)은 그 방에 들어갈 때 읽는다. 칸은 방 안쪽 (0, 0)부터 센다.
 * - 주점(tavern): 시작마을 주점 건물의 문으로 들어간다(maps.ts VILLAGE_DOORS, 도박장을 번화가로 옮겼을 때만. downSite.ts).
 *   주인이 설 칸은 카운터 뒤 TAVERN_KEEPER, 손님이 서는 칸은 카운터 앞 TAVERN_STAND다(자리만 비워 둠, 사람은 넣지 않음).
 * - 단독주택(home1~home10): 집마다 다른 방이다. 맵 id와 이름은 homes.ts 그대로이고, 방 틀만 여기 것으로 바뀐다(tower.ts와 maps.ts에서 뒤에 펼친 이 자료가 앞의 옛 줄을 덮는다).
 *   사는 사람은 정하지 않았다. 벽 빛깔은 바깥 그림의 빛깔에 맞춘다.
 * - 앉는 자리는 가구 이름에서 뽑는다(roomSeats.ts). 의자, 소파, 벤치를 놓으면 앉아진다.
 * 크기, 자리, 가구는 모두 제가 정한 것.
 */

/** 주점 주인이 설 칸과 손님이 서는 칸(방 안쪽 좌표) */
export const TAVERN_KEEPER: readonly [number, number] = [5, 1];
export const TAVERN_STAND: readonly [number, number] = [5, 3];

const TAVERN: RoomDef = {
  name: '주점',
  size: [20, 16],
  look: 'tavern',
  out: { at: 8, to: 'plains', art: 'wood' },
  zones: [
    // 카운터 뒤, 연주 무대, 벽난로 앞 깔개, 긴 탁자 자리
    [0, 0, 9, 1, 'soot'],
    [15, 0, 19, 3, 'dais'],
    [1, 6, 3, 9, 'red_rug'],
    [1, 7, 1, 8, 'ember'],
    [1, 10, 8, 14, 'walnut'],
  ],
  walls: [
    ['right', 'door', 11, 0],
    ['right', 'lamp', 10.3],
    ['right', 'dart', 13.5],
    ['right', 'flags', 15, 5],
    ['left', 'lamp', 4.5],
    ['left', 'lamp', 9.8],
    ['left', 'sash', 11, 3],
    ['left', 'lamp', 14.7],
  ],
  props: [
    // 뒤 오른쪽 벽: 술통과 병 선반, 그 앞에 긴 카운터
    ['shoproom/tv-casks', 0, 0, 2, 1],
    ['shoproom/tv-shelf', 2, 0, 2, 1],
    ['shoproom/tv-shelf', 4, 0, 2, 1],
    ['shoproom/tv-shelf', 6, 0, 2, 1],
    ['shoproom/tv-casks', 8, 0, 2, 1],
    ['shoproom/tbar', 1, 2, 3, 1],
    ['shoproom/tbar', 4, 2, 3, 1],
    ['shoproom/tbar', 7, 2, 3, 1],
    // 둥근 탁자 넷, 서서 마시는 술통 탁자 둘
    ['shoproom/tv-round', 6, 7, 1, 1],
    ['shoproom/tv-round', 12, 6, 1, 1],
    ['shoproom/tv-round', 16, 6, 1, 1],
    ['shoproom/tv-round', 14, 11, 1, 1],
    ['shoproom/tv-cask', 10, 13, 1, 1],
    ['shoproom/tv-cask', 17, 13, 1, 1],
    ['kroom/crates', 3, 15, 1, 1],
    ['kroom/crates', 15, 15, 1, 1],
  ],
  furniture: [
    // 카운터 앞 바 의자, 카운터 왼쪽 끝
    ['rd_bar_stool', 2, 3],
    ['rd_bar_stool', 3, 3],
    ['rd_bar_stool', 7, 3],
    ['rd_bar_stool', 8, 3],
    ['hd_old_barrel', 0, 2],
    ['rd_rack_wine_2', 0, 3],
    // 벽난로와 안락의자
    ['rd_lamp_floor', 0, 5],
    ['rd_firewood_2', 0, 6],
    ['rd_fireplace_2', 0, 7],
    ['rd_firewood_2', 0, 9],
    ['rd_armchair_4', 3, 7],
    ['rd_armchair_4', 3, 8],
    ['rd4_table_round_low', 3, 9],
    ['rd_candle', 3, 9],
    // 둥근 탁자의 의자
    ['rd_chair_wood_2', 5, 7],
    ['rd_chair_wood_4', 7, 7],
    ['rd_chair_wood_1', 6, 6],
    ['rd_chair_wood_3', 6, 8],
    ['rd_chair_wood_2', 11, 6],
    ['rd_chair_wood_4', 13, 6],
    ['rd_chair_wood_1', 12, 5],
    ['rd_chair_wood_3', 12, 7],
    ['rd_chair_wood_2', 15, 6],
    ['rd_chair_wood_4', 17, 6],
    ['rd_chair_wood_1', 16, 5],
    ['rd_chair_wood_3', 16, 7],
    ['rd_chair_wood_2', 13, 11],
    ['rd_chair_wood_4', 15, 11],
    ['rd_chair_wood_1', 14, 10],
    ['rd_chair_wood_3', 14, 12],
    // 술통 탁자의 바 의자
    ['rd_bar_stool', 9, 13],
    ['rd_bar_stool', 11, 13],
    ['rd_bar_stool', 16, 13],
    ['rd_bar_stool', 18, 13],
    // 긴 탁자 둘과 긴 의자
    ['rd_table_long_2', 2, 12],
    ['rd_candle', 2, 12],
    ['rd_mug_1', 3, 12],
    ['rd_bench_wood_2', 2, 11],
    ['rd_bench_wood_2', 2, 13],
    ['rd_table_long_2', 6, 12],
    ['rd4_wine_glasses_1', 6, 12],
    ['rd_bread_basket', 7, 12],
    ['rd_bench_wood_2', 6, 11],
    ['rd_bench_wood_2', 6, 13],
    // 창 아래 긴 의자, 앞쪽 벽의 술통과 술 선반
    ['rd_bench_wood_1', 0, 11],
    ['rd_plant_rubber', 0, 13],
    ['hd_old_barrel', 0, 14],
    ['hd_old_barrel', 0, 15],
    ['hd_old_barrel', 1, 15],
    ['rd_rack_wine_3', 5, 15],
    ['hd_old_barrel', 8, 15],
    ['hd_old_barrel', 12, 15],
    ['hd_old_barrel', 13, 15],
    // 연주 무대: 피아노, 드럼, 기타, 스피커, 연주자 의자
    ['rd_piano_upright_1', 15, 0],
    ['rd_stool_round', 15, 1],
    ['rd_speaker_tall_1', 17, 0],
    ['rd_drum_set_1', 18, 0],
    ['rd_guitar_stand_1', 19, 2],
    ['rd_stool_round', 17, 2],
    // 문 옆: 옷걸이, 우산꽂이, 화분
    ['rd_plant_rubber', 19, 5],
    ['rd_coat_rack', 19, 11],
    ['rd_umbrella_stand_2', 19, 12],
    ['rd_plant_palm', 19, 15],
  ],
};

export const TOWN_ROOMS = {
  tavern: TAVERN,
} satisfies Record<string, RoomDef>;
