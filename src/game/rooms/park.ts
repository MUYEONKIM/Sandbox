import type { RoomDef } from '../cityRooms';

/**
 * 호수 공원의 건물 안(2026-12-25 다시 꾸미기, hills/citypark.ts의 두 건물): 보트 대여소와 매점. 둘 다 안 14 × 12칸이고 문은 앞 오른쪽 변 y 6이다.
 * 구역마다 바닥이 다르고(zones) 벽에는 창, 깃발 줄, 노, 구명 튜브, 액자, 벽등을 칠했다(walls). 자리는 모두 제가 정한 것.
 *
 * 대여소: 뒤 오른쪽 벽을 따라 장비(구명조끼, 노, 공구장, 호수 지도)와 매표 창구(직원 자리 x 10~12, y 0),
 *   뒤 왼쪽 벽을 따라 배 선반과 사물함, 손보는 작업대, 물가 쪽 문(바닥까지 뚫린 아치, 그 앞 칸에서 오리배를 탄다).
 *   앞 왼쪽이 배를 손보고 올려 두는 콘크리트 바닥, 문 앞이 기다리는 자리(푸른 깔개)다.
 * 매점: 뒤 오른쪽 벽을 따라 계산대(주인은 계산대 끝 옆 x 4, y 1에 선다)와 음료, 냉장고, 과자 선반, 빵 진열장,
 *   뒤 왼쪽 벽을 따라 아이스크림과 창가 자리 둘, 가운데 팝콘·커피 섬, 문 쪽이 기념품 자리(붉은 깔개)다.
 */
export const PARK_ROOMS = {
  park_boat: {
    name: '보트 대여소',
    size: [14, 12],
    look: 'home',
    out: { at: 6, to: 'citypark', art: 'wood' },
    boards: [{ x: 0, y: 10, name: '오리배', map: 'citypark', ride: 'park-swan' }],
    zones: [
      [0, 0, 8, 3, 'walnut'],
      [9, 0, 13, 3, 'slate'],
      [0, 5, 6, 11, 'concrete'],
      [8, 5, 11, 9, 'blue_rug'],
    ],
    walls: [
      // 뒤 오른쪽 벽: 장비 위로 깃발 줄, 매표 창구 뒤에 창
      ['right', 'flags', 0.5, 9],
      ['right', 'lamp', 9.5],
      ['right', 'window', 10, 3],
      ['right', 'lamp', 13.5],
      // 뒤 왼쪽 벽: 배 선반과 작업대 사이에 구명 튜브, 작업대 위 선반, 물가 쪽 문
      ['left', 'ring', 0.5],
      ['left', 'shelf', 6, 3],
      ['left', 'lamp', 9.4],
      ['left', 'arch', 10, 2],
      // 문이 난 벽(문은 y 5~7)
      ['frontRight', 'frame', 1.5, 1],
      ['frontRight', 'clock', 3],
      ['frontRight', 'lamp', 4.3],
      ['frontRight', 'lamp', 8.7],
      ['frontRight', 'ring', 9.8],
      ['frontRight', 'fish', 11],
      // 앞 왼쪽 벽
      ['frontLeft', 'window', 1, 2],
      ['frontLeft', 'oars', 4.5],
      ['frontLeft', 'frame', 7, 3],
      ['frontLeft', 'fish', 9.5],
      ['frontLeft', 'window', 11, 2],
    ],
    props: [
      // 뒤 오른쪽 벽
      ['city/pk-r-vests', 1, 0, 2, 1],
      ['city/pk-r-oars', 3, 0, 2, 1],
      ['city/pk-r-tools', 5, 0, 2, 1],
      ['city/pk-r-map', 7, 0, 2, 1],
      ['city/pk-r-ticket', 10, 1, 3, 1],
      // 뒤 왼쪽 벽
      ['city/pk-r-rack-x', 0, 1, 1, 3],
      ['city/pk-r-lockers-x', 0, 4, 1, 2],
      ['city/pk-r-work-x', 0, 6, 1, 3],
      // 손보는 자리와 올려 둔 배
      ['city/pk-r-boat', 2, 7, 3, 1],
      ['city/pk-r-rowboat', 2, 10, 3, 1],
      // 기다리는 자리
      ['city/pk-r-wait-x', 7, 6, 1, 3],
      // 한 칸 소품
      ['city/pk-r-barrel', 0, 0, 1, 1],
      ['city/pk-r-rack2', 2, 2, 1, 1],
      ['city/pk-r-buoys', 2, 5, 1, 1],
      ['city/pk-r-crates', 5, 5, 1, 1],
      ['city/pk-r-crates', 0, 9, 1, 1],
      ['city/pk-r-cooler', 6, 11, 1, 1],
      ['city/pk-r-buoys', 13, 11, 1, 1],
    ],
    furniture: [
      ['rd_plant_tall', 9, 0],
      ['rd_basket_rattan', 13, 0],
      ['rd_coat_rack', 13, 3],
      ['rd_stool_round', 9, 3],
      ['rd_heater_round_on', 9, 6],
      ['rd_bench_wood_2', 9, 9],
      ['rd_plant_palm', 13, 9],
      ['rd_plant_monstera', 7, 11],
      ['rd_bench_wood_2', 10, 11],
      ['rd_box_cardboard', 6, 8],
    ],
  },
  park_shop: {
    name: '매점',
    size: [14, 12],
    look: 'shop',
    out: { at: 6, to: 'citypark', art: 'glass' },
    zones: [
      [0, 0, 5, 3, 'terra'],
      [6, 0, 13, 2, 'honey'],
      [0, 5, 4, 11, 'walnut'],
      [9, 7, 12, 10, 'red_rug'],
    ],
    walls: [
      // 뒤 오른쪽 벽: 계산대 뒤에 창, 선반들 위로 깃발 줄
      ['right', 'window', 1, 3],
      ['right', 'lamp', 4.5],
      ['right', 'flags', 5, 8],
      // 뒤 왼쪽 벽: 차림 그림판, 창가 자리마다 풍경이 보이는 창
      ['left', 'menu', 1.5],
      ['left', 'view', 6, 2],
      ['left', 'lamp', 8.5],
      ['left', 'view', 9, 2],
      // 문이 난 벽(문은 y 5~7)
      ['frontRight', 'frame', 1.5, 2],
      ['frontRight', 'shelf', 2.5, 2],
      ['frontRight', 'lamp', 4.4],
      ['frontRight', 'lamp', 8.6],
      ['frontRight', 'menu', 10],
      // 앞 왼쪽 벽
      ['frontLeft', 'window', 1, 2],
      ['frontLeft', 'frame', 4.5, 3],
      ['frontLeft', 'clock', 6.5],
      ['frontLeft', 'banner', 8, 0],
      ['frontLeft', 'window', 10, 3],
    ],
    props: [
      // 뒤 오른쪽 벽
      ['city/pk-r-counter', 1, 1, 3, 1],
      ['city/pk-r-drinks', 5, 0, 2, 1],
      ['city/pk-r-fridge', 7, 0, 2, 1],
      ['city/pk-r-snacks', 9, 0, 2, 1],
      ['city/pk-r-case', 11, 0, 2, 1],
      // 뒤 왼쪽 벽: 아이스크림과 창가 자리 둘
      ['city/pk-r-icecream-x', 0, 3, 1, 2],
      ['city/pk-r-booth', 0, 6, 2, 2],
      ['city/pk-r-booth', 0, 9, 2, 2],
      // 가운데 팝콘·커피 섬과 서서 먹는 탁자
      ['city/pk-r-coffee', 5, 5, 3, 1],
      ['city/pk-r-standtable', 5, 8, 2, 1],
      ['city/pk-r-standtable', 5, 10, 2, 1],
      // 기념품
      ['city/pk-r-souvenir', 9, 7, 2, 1],
      ['city/pk-r-gifts', 10, 9, 2, 1],
      ['city/pk-r-rack2', 12, 11, 1, 1],
      ['city/pk-r-crates', 13, 0, 1, 1],
      ['city/pk-r-cooler', 4, 0, 1, 1],
      ['city/pk-r-barrel', 13, 11, 1, 1],
    ],
    furniture: [
      ['rd_plant_tall', 0, 0],
      ['rd_balloons', 13, 3],
      ['rd_balloons', 12, 7],
      ['rd_plant_palm', 3, 11],
      ['rd_stool_round', 8, 8],
      ['rd_stool_round', 8, 10],
      ['rd_plant_monstera', 13, 9],
      ['rd_box_cardboard', 0, 5],
    ],
  },
} satisfies Record<string, RoomDef>;
