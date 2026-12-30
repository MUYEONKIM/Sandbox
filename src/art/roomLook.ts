import { spritePixels } from './sprites';
import { GALLERY_ART } from './galleryArt';
import { SNOW } from '../game/season';
import { frac, hash2, shade, type Color } from './pixels';

/**
 * 자료로 더하는 건물 안 방(game/cityRooms.ts)의 겉모습: 바닥 무늬와 뒤 두 벽.
 * 방마다 그림을 따로 그리지 않고 겉모습 이름 하나를 고른다. 색은 방끼리 한 벌로 맞도록 겉모습마다 여섯 가지 안쪽으로 둔다.
 * 새 겉모습은 ROOM_LOOKS에 한 줄 더하면 된다(바닥 꼴 다섯 가지 가운데 하나, 벽 색, 창을 낼지).
 */
export interface RoomLook {
  /** plank 긴 나무 널, tile 반 칸 타일, check 두 색 체크, stone 한 칸 돌판, carpet 결이 있는 카펫 */
  floor: 'plank' | 'tile' | 'check' | 'stone' | 'carpet' | 'hay';
  /** 바닥 색(둘 이상)과 줄눈 */
  tones: readonly Color[];
  grout: Color;
  /** 칠한 벽, 아래 판(없으면 벽 색 그대로), 걸레받이, 천장 테 */
  wall: Color;
  panel?: Color;
  base: Color;
  trim: Color;
  /** 뒤 두 벽에 네 칸마다 창을 낸다 */
  windows?: true;
  /** 벽이 통유리이고 밖으로 먼 풍경이 보인다(높은 층). 벽마다 다른 쪽 풍경이고 밤에는 밤 풍경이다(setRoomNight). */
  view?: true;
  /** 바닥 앞 턱의 왼쪽·오른쪽 색 */
  edge: readonly [Color, Color];
  /** 벽 위쪽에 띠(그림 거는 줄)와 천장 몰딩을 두른다 */
  mould?: true;
  /** 창밖 풍경(view, 벽 장식의 창과 아치)이 높은 데서 내려다본 것이 아니라 산기슭에서 올려다본 것이다 */
  low?: true;
  /** 창밖과 열린 문밖이 강이다(강변의 배 창고, 물레방앗간, 등대): 물결, 건너편 둑의 단풍나무, 하늘 */
  river?: true;
  slope?: number;
  balcony?: boolean;
  park?: boolean;
  /** 뚫린 바닥(백화점 위층): 그 칸들로 아래층 방의 바닥과 소품이 내려다보인다(interior.ts paintWell) */
  well?: { area: readonly [number, number, number, number]; below: string };
  /** 옥상(번화가 백화점): 벽 대신 돌난간이 서고 그 밖으로 시내 지붕들이 보인다. 밤에는 밤 그림이다 */
  roof?: true;
  margins?: readonly (readonly [number, number, number, number])[];
  formation?: 'bark' | 'ice' | 'quartz' | 'bone';
  windowView?: 'sky' | 'sea';
  windowRow?: number;
  /** 벽 장식 'paint'가 칠하는 다른 벽(한 구역만 다른 벽으로 할 때) */
  alt?: { wall: Color; panel: Color };
  /** 벽의 위쪽(아래 판 위)을 벽돌로 쌓는다. 값은 줄눈 색이고 벽돌은 wall 색이다 */
  brick?: Color;
  /** 벽을 세로 널로 세우고 밑에 막돌을 쌓는다(축사). 값은 널 사이의 틈 색이고 널은 wall 색이다 */
  boards?: Color;
  /** 방마다 더하는 구역 바닥(cityRooms.ts RoomDef.zones) */
  zones?: readonly RoomZone[];
  /** 방마다 더하는 벽 장식(cityRooms.ts RoomDef.walls) */
  decor?: readonly RoomDecor[];
}

/** 구역 바닥의 꼴: 방 바닥 꼴 다섯에 가운데 무늬(medallion), 탈것이 서는 낮은 바닥(pit), 승강장 끝의 노란 선(line)을 더했다. border는 구역 테두리 줄이다. */
interface FloorStyle {
  floor: RoomLook['floor'] | 'medallion' | 'pit' | 'line' | 'sun' | 'glow' | 'pool' | 'lanes' | 'lantern' | 'water' | 'track';
  tones: readonly Color[];
  grout: Color;
  border?: Color;
}

export const ROOM_FLOORS = {
  flood: { floor: 'pool', tones: [0x234659, 0x2a5362, 0x609ba2], grout: 0x4f4239 },
  drift: { floor: 'stone', tones: [0xc7e7f4, 0xd7f1fb, 0xcce7f3], grout: 0xb7d9e9 },
  pool_water: { floor: 'lanes', tones: [0x46a5c9, 0x55b3d4, 0xa9e3ef], grout: 0xf2f4ec, border: 0x2c7ea6 },
  // 배 창고 안으로 들어온 강물(2026-12-30)
  slip: { floor: 'pool', tones: [0x3a7388, 0x44809a, 0x8cc2cc], grout: 0x4f4239 },
  bilge: { floor: 'pool', tones: [0x285064, 0x325d69, 0x4d838a], grout: 0x4f4239 },
  waterlight: { floor: 'glow', tones: [0x83f4ff], grout: 0 },
  walnut: { floor: 'plank', tones: [0x9a6a42, 0x8f6039, 0xa5744a], grout: 0x5e3d22 },
  honey: { floor: 'plank', tones: [0xd8b47c, 0xcea970, 0xe0bf8a], grout: 0x9c7a48 },
  cream_tile: { floor: 'tile', tones: [0xf1ead8, 0xe8dfca, 0xf6f1e3], grout: 0xc4b89c, border: 0x9a8a68 },
  terra: { floor: 'check', tones: [0xf0e6d0, 0xc9825c], grout: 0xa98a6a, border: 0x7a5236 },
  slate: { floor: 'check', tones: [0xe6e2d8, 0x7f8a94], grout: 0x9a968c, border: 0x5a626c },
  green_rug: { floor: 'carpet', tones: [0x4f7a5e, 0x558264], grout: 0x3f6149, border: 0xd9b866 },
  red_rug: { floor: 'carpet', tones: [0xa8473c, 0xb04e42], grout: 0x7c3028, border: 0xd9b866 },
  blue_rug: { floor: 'carpet', tones: [0x4f6a92, 0x56729b], grout: 0x3c5272, border: 0xd9b866 },
  marble: { floor: 'stone', tones: [0xf2ede2, 0xe9e3d6, 0xf7f3ea], grout: 0xcfc6b2, border: 0xb09a6c },
  concrete: { floor: 'stone', tones: [0xcfcac0, 0xc6c1b6, 0xd6d2c8], grout: 0xa39e92 },
  dais: { floor: 'plank', tones: [0xb98a58, 0xae7f4e, 0xc39563], grout: 0x7a5630, border: 0x6a4826 },
  star: { floor: 'medallion', tones: [0xc98e6c, 0x5f7f6a, 0xf3ecdb, 0xe2d6b8], grout: 0x7a6a52 },
  compass: { floor: 'medallion', tones: [0x8a5e3c, 0x4f6a92, 0xf3ecdb, 0xe6d3a8], grout: 0x6a4826 },
  pit: { floor: 'pit', tones: [0x4a4d58, 0x3a3d47], grout: 0x23252c },
  line: { floor: 'line', tones: [0xf2c53a, 0xc99a1e], grout: 0xfaf5e8 },
  // 살림집(2026-12-25): 장판, 부엌 체크 둘, 깔개 넷, 돗자리, 창으로 든 볕(아래 바닥을 밝힌다)
  ondol: { floor: 'stone', tones: [0xe6cb8c, 0xdfc280, 0xead298], grout: 0xc0a05c },
  mint_check: { floor: 'check', tones: [0xf2efe4, 0xa9cdb8], grout: 0xa9b8a8, border: 0x5f8a72 },
  blue_check: { floor: 'check', tones: [0xf2efe4, 0x9fb6cf], grout: 0xa3adb8, border: 0x56708c },
  cream_rug: { floor: 'carpet', tones: [0xe8dcc0, 0xece2c9], grout: 0xc9b98f, border: 0xb08a5a },
  rose_rug: { floor: 'carpet', tones: [0xc98a86, 0xcf928e], grout: 0xa56a66, border: 0xf2e4c8 },
  mustard_rug: { floor: 'carpet', tones: [0xd4aa4c, 0xdab256], grout: 0xa67e2c, border: 0x7a5426 },
  navy_rug: { floor: 'carpet', tones: [0x3f5578, 0x455c80], grout: 0x2f4160, border: 0xe6d3a8 },
  straw: { floor: 'carpet', tones: [0xcfbd7e, 0xc6b372], grout: 0xa4925a, border: 0x4a6a48 },
  crest: { floor: 'medallion', tones: [0], grout: 0 },
  roseCompass: { floor: 'medallion', tones: [0], grout: 0 },
  sun: { floor: 'sun', tones: [0xfff0b4], grout: 0 },
  // 밤에만: 등 밑에 번지는 불빛(칸 네모에 꽉 차는 둥근 빛). 이 구역이 있는 방은 밤에 바닥이 어둑해진다.
  lantern: { floor: 'lantern', tones: [0xffc878], grout: 0 },
  // 시작마을 가게 안(2026-12-25, game/shopRooms.ts): 대장간의 그을린 돌바닥과 불빛이 비친 돌바닥
  soot: { floor: 'stone', tones: [0x57534d, 0x4f4b46, 0x5f5b55], grout: 0x34312d, border: 0x2a2724 },
  ember: { floor: 'stone', tones: [0x8c6c54, 0x82634d, 0x96755c], grout: 0x4a3628 },
  // 가게 방(2026-12-25, rooms/down.ts): 짙은 깔개 셋, 검은 체크, 흰 배경지 바닥, 벽돌 바닥
  violet_rug: { floor: 'carpet', tones: [0x4a356e, 0x513b78], grout: 0x35254f, border: 0x5ff0ff },
  teal_rug: { floor: 'carpet', tones: [0x2f6a6a, 0x357272], grout: 0x224e4e, border: 0xe6d3a8 },
  plum_rug: { floor: 'carpet', tones: [0x6e2f4a, 0x763552], grout: 0x4e2034, border: 0xd9b866 },
  black_check: { floor: 'check', tones: [0x2c2f3c, 0x3b3f50], grout: 0x1c1e28, border: 0x5ff0ff },
  paper: { floor: 'stone', tones: [0xf4f6f8, 0xeef1f4], grout: 0xeef1f4, border: 0xc9ced6 },
  brick_floor: { floor: 'tile', tones: [0xb86a4c, 0xa85e42, 0xc47656], grout: 0x7a4a36 },
  // 학교(2026-12-25): 체육관 마루와 칠한 구역, 무대, 교실 뒤 초록 깔개, 복도 가운데 띠, 분식집 주방 타일
  maple: { floor: 'plank', tones: [0xe6c48c, 0xdfbb82, 0xecce9a], grout: 0xb8935a, border: 0xf6f1e3 },
  court_key: { floor: 'carpet', tones: [0xc8694e, 0xcd6f54], grout: 0xb85c42, border: 0xf6f1e3 },
  court_mid: { floor: 'carpet', tones: [0x5f8fb0, 0x6496b6], grout: 0x4f7c9c, border: 0xf6f1e3 },
  stage: { floor: 'plank', tones: [0x8a5a36, 0x80522f, 0x95643e], grout: 0x4e3018, border: 0x3f2714 },
  moss_rug: { floor: 'carpet', tones: [0x6f9460, 0x759b66], grout: 0x587a4c, border: 0xe8dcc0 },
  runner: { floor: 'carpet', tones: [0x9c4a3e, 0xa35044], grout: 0x7a3229, border: 0xd9b866 },
  // 극장 스크린 빛이 앞줄 바닥에 번진 것(2026-12-25): 아래 바닥 색을 밝힌다. y0 쪽이 가장 밝고 멀수록, 양옆 끝으로 갈수록 옅다.
  screen_glow: { floor: 'glow', tones: [0xdfe8ff], grout: 0 },
  // 축사(2026-12-29): 두툼한 짚 잠자리, 짚이 흩어진 널 통로, 아직 쓰지 않는 안쪽
  bedding: { floor: 'hay', tones: [0xcfa755, 0xdcb968, 0xb98d42, 0xeacb82], grout: 0x9a7436 },
  barn_walk: { floor: 'plank', tones: [0x8a6644, 0x805d3c, 0x94704c], grout: 0x553c26 },
  barn_dim: { floor: 'hay', tones: [0x6f5a3c, 0x7a6340, 0x5f4c34, 0x8a7048], grout: 0x4a3b2a },
  // 백화점 옥상(2026-12-30): 잔디밭, 나무 널 자리
  lawn: { floor: 'hay', tones: [0x6f9a4c, 0x7fab58, 0x5c8540, 0x9cc070], grout: 0x55793a, border: 0xe6d6ba },
  deck: { floor: 'plank', tones: [0xb98a5c, 0xae7f52, 0xc59868], grout: 0x7c5836, border: 0x6e4c2e },
  // 백화점 층과 옥상의 구역(2026-12-30, rooms/store.ts): 연못, 자갈길, 장난감 기찻길, 식품관의 큰 무늬와 체크, 옅은 깔개 셋
  pond: { floor: 'water', tones: [0x3f8fa0, 0x4c9fae, 0x9fdde0], grout: 0xd8cbb2 },
  garden_path: { floor: 'tile', tones: [0xe2cfae, 0xd8c39f, 0xecdcbf], grout: 0xb59f7a, border: 0x8f7a58 },
  track: { floor: 'track', tones: [0xc9a878, 0x6b4a32], grout: 0x7d828c },
  market_star: { floor: 'medallion', tones: [0xc8694e, 0x4f7a5e, 0xf6ecd4, 0xe8c98a], grout: 0x8a5a3a },
  pink_check: { floor: 'check', tones: [0xfaf0e4, 0xe8a8a0], grout: 0xc99a90, border: 0xa85e5a },
  mint_check_big: { floor: 'check', tones: [0xf6f0e0, 0x9cc8b0], grout: 0xa5b5a0, border: 0x5f8a72 },
  sky_rug: { floor: 'carpet', tones: [0x8fbfd8, 0x97c6de], grout: 0x6f9fb8, border: 0xf6ecd0 },
  violet_soft: { floor: 'carpet', tones: [0xb9a2c8, 0xc0aace], grout: 0x9a84aa, border: 0xf2e4c8 },
  runner_soft: { floor: 'carpet', tones: [0xd8b0a6, 0xdeb8ae], grout: 0xb98e84, border: 0xc9a050 },
  steel_tile: { floor: 'tile', tones: [0xd9dde0, 0xcfd4d8, 0xe2e6e8], grout: 0xa9b0b6, border: 0x7d868e },
} as const satisfies Record<string, FloorStyle>;

export type RoomFloorId = keyof typeof ROOM_FLOORS;
/** 구역 바닥 하나: 방 안쪽 칸 사각형(x0, y0, x1, y1)과 바닥 이름. 뒤에 적은 것이 위에 깔린다. */
export type RoomZone = readonly [x0: number, y0: number, x1: number, y1: number, floor: RoomFloorId];

export type RoomWall = 'right' | 'left' | 'frontRight' | 'frontLeft';
/**
 * 벽 장식 하나: 벽(right는 y 0 변, left는 x 0 변, frontRight는 x 끝 변, frontLeft는 y 끝 변), 종류, 벽을 따라 잰 자리(칸, right·frontLeft는 x, left·frontRight는 y), 종류마다 다른 수.
 * 벽에 칠하는 것이라 그 벽이 앞 변이 되는 방향에서는 함께 사라진다. 적은 차례로 칠한다.
 * - pillar 기둥 · window 큰 아치 창(수 = 폭 칸) · view 풍경이 보이는 창(수 = 폭 칸) · arch 바닥까지 뚫린 아치(수 = 폭 칸)
 * - frame 액자(수 = 그림 번호, 3부터는 큰 액자) · clock 시계 · lamp 벽등 · banner 드림천(수 = 색 번호)
 * - wheel 큰 도르래 바퀴(수 = 줄이 뻗는 칸, 음수면 뒤쪽으로) · map 노선 그림판 · menu 차림 그림판 · shelf 벽 선반(수 = 폭 칸)
 * - paint 그 구간만 다른 벽(RoomLook.alt, 수 = 폭 칸)
 * - oars 엇갈려 건 노 두 자루 · ring 구명 튜브 · flags 세모 깃발 줄(수 = 폭 칸) · fish 나무판에 건 물고기 장식
 * - neon 네온 그림(수 = 모양과 빛깔 번호: 별, 번개, 동그라미, 세모, 하트, 물결) · drape 묶어 둔 긴 커튼(수 = 폭 칸, 빛깔은 겉모습 아래 판)
 * - sash 커튼을 단 네모 창(수 = 폭 칸) · door 닫힌 안쪽 문(수 = 0 나무 문, 1 작은 창이 난 흰 문) · shoji 창호지 미닫이(수 = 폭 칸) · post 짙은 나무 기둥
 * - chalk 칠판(수 = 폭 칸, 글자 없이 분필 선과 도형) · cork 알림판(수 = 폭 칸, 빈 색종이들) · hoop 농구 골대 · bars 벽에 붙은 사다리 틀(수 = 폭 칸) · curtain 무대 막(수 = 폭 칸)
 * - beam 굵은 나무 기둥과 버팀목 · pane 네모난 헛간 창(수 = 폭 칸, 창턱에 볕) · tack 벽에 건 밧줄과 굴레, 말굽
 * - art 그림 파일을 그대로 건다(수 = HANGINGS의 차례)
 * - dart 다트판(주점, 2026-12-25) · dial 안에서 본 시계탑의 큰 시계판
 */
export type RoomDecor = readonly [wall: RoomWall, kind: 'schoolFrame' | 'dial' | 'dragon' | 'breach' | 'pillar' | 'window' | 'view' | 'arch' | 'frame' | 'clock' | 'lamp' | 'banner' | 'wheel' | 'map' | 'menu' | 'shelf' | 'paint' | 'oars' | 'ring' | 'flags' | 'fish' | 'sash' | 'door' | 'shoji' | 'post' | 'neon' | 'drape' | 'chalk' | 'cork' | 'hoop' | 'bars' | 'curtain' | 'beam' | 'pane' | 'tack' | 'dart' | 'canvas' | 'screen' | 'tallwin' | 'art', at: number, n?: number];

export const ROOM_LOOKS = {
  // 축사(2026-12-29, rooms/barn.ts): 다져진 흙에 짚이 흩어진 바닥, 꿀빛 세로 널 벽과 막돌 밑단, 굵은 들보
  barn: { floor: 'hay', tones: [0x9c7d54, 0xa6875c, 0x8d6f49, 0xcaa65c], grout: 0x73593a, wall: 0xb08050, boards: 0x6e4a2a, base: 0x6a4a2e, trim: 0x5e4026, edge: [0x5e4730, 0x4e3a26] },
  // 살림집 거실: 따뜻한 참나무 널과 크림색 벽
  home: { floor: 'plank', tones: [0xc79a64, 0xbd8f5a, 0xd2a670], grout: 0x8a6238, wall: 0xf3ead8, panel: 0xe2d3b8, base: 0x7a5a3c, trim: 0xfaf5ea, windows: true, edge: [0x6e4f33, 0x5c4129] },
  // 가게: 밝은 타일과 흰 벽
  shop: { floor: 'tile', tones: [0xece8de, 0xe4dfd3, 0xf2efe7], grout: 0xc9c2b4, wall: 0xf4f1ea, panel: 0xd9e3df, base: 0x5f7570, trim: 0xffffff, windows: true, edge: [0x7f8a86, 0x6c7672] },
  // 공부방: 나무 널과 연두색 아래 판
  study: { floor: 'plank', tones: [0xd3b07c, 0xc9a570, 0xdcbb88], grout: 0x9a7a4c, wall: 0xf2efe2, panel: 0xbfd3b0, base: 0x5c7350, trim: 0xfbf9f0, windows: true, edge: [0x7c6440, 0x675334] },
  // 복도와 로비: 두 색 체크 돌바닥
  hall: { floor: 'check', tones: [0xe6e0d2, 0xcfc8b8], grout: 0xb5ad9c, wall: 0xeee9dd, panel: 0xcdbfa6, base: 0x6f6452, trim: 0xf8f5ee, edge: [0x857b68, 0x716856] },
  // 사무실: 회청색 카펫
  office: { floor: 'carpet', tones: [0x66708a, 0x6c7691], grout: 0x596279, wall: 0xedf0f4, panel: 0xcfd6e0, base: 0x4a5266, trim: 0xffffff, windows: true, edge: [0x4d556a, 0x40475a] },
  // 대합실: 크림색과 붉은 돌의 체크 바닥, 짙은 초록 아래 판
  station: { floor: 'check', tones: [0xe9dfc8, 0xc98e6c], grout: 0xa98a6a, wall: 0xf1e9d6, panel: 0x5f7f6a, base: 0x3f5648, trim: 0xfaf5e8, mould: true, low: true, edge: [0x7a6a52, 0x665842] },
  // 높은 곳의 대합실: 크림색과 푸른 돌의 체크 바닥, 짙은 남색 아래 판
  station_high: { floor: 'check', tones: [0xece6d6, 0x8fa3b8], grout: 0x9a9a94, wall: 0xeef0ea, panel: 0x4f6480, base: 0x34445a, trim: 0xfafaf2, mould: true, edge: [0x6a7280, 0x565e6c] },
  // 큰 로비: 크림색과 쑥색 돌의 체크 바닥, 호두나무 아래 판
  foyer: { floor: 'check', tones: [0xefe7d4, 0x9db09a], grout: 0xa9a48c, wall: 0xf3ecdb, panel: 0x8a5e3c, base: 0x4e3322, trim: 0xfaf5e8, mould: true, edge: [0x7a6a52, 0x665842] },
  // 높은 층 전망실: 꿀빛 나무 널과 통유리
  lookout: { floor: 'plank', tones: [0xd8b47c, 0xcea970, 0xe0bf8a], grout: 0x9c7a48, wall: 0xe9e2d2, base: 0x6b5a48, trim: 0xf6f1e4, view: true, alt: { wall: 0xf3ead6, panel: 0x7a5236 }, edge: [0x7c6440, 0x675334] },
  // 살림집(2026-12-25, rooms/cityhomes.ts): 창은 방마다 벽 장식으로 적는다. 벽 빛깔 넷, 좌식 집(흰 회벽과 짙은 나무), 작업실(흰 벽과 돌바닥), 다락(나무 판자 벽), 동네 가게
  house_cream: { floor: 'plank', tones: [0xcfa26a, 0xc5975f, 0xd9ae78], grout: 0x8f673a, wall: 0xf5ecd8, panel: 0xe4d2b0, base: 0x7a5a3c, trim: 0xfbf6ea, mould: true, edge: [0x6e4f33, 0x5c4129] },
  house_sage: { floor: 'plank', tones: [0xd8b47c, 0xcea970, 0xe0bf8a], grout: 0x9c7a48, wall: 0xf0f1e2, panel: 0xa9bf9c, base: 0x56704e, trim: 0xfbfaf0, mould: true, edge: [0x7c6440, 0x675334] },
  house_blue: { floor: 'plank', tones: [0xdcc296, 0xd3b889, 0xe4cca3], grout: 0xa58a5c, wall: 0xeef2f4, panel: 0x9fb6cf, base: 0x4e6480, trim: 0xffffff, mould: true, edge: [0x86704c, 0x705c3e] },
  house_rose: { floor: 'plank', tones: [0xb98458, 0xaf7a4e, 0xc38f63], grout: 0x7a5230, wall: 0xf7eee8, panel: 0xdcb0a6, base: 0x7c4e44, trim: 0xfdf8f2, mould: true, edge: [0x66462c, 0x553a24] },
  hanok: { floor: 'plank', tones: [0xba8a50, 0xb08048, 0xc4945c], grout: 0x6e4a24, wall: 0xf5f0e2, base: 0x5a3d24, trim: 0x6e4a2c, edge: [0x5e4226, 0x4e361e] },
  atelier: { floor: 'stone', tones: [0xcfcac0, 0xc6c1b6, 0xd6d2c8], grout: 0xa39e92, wall: 0xf1eee8, panel: 0xd8d2c4, base: 0x5a5f66, trim: 0xfafaf6, edge: [0x77726a, 0x66615a] },
  attic: { floor: 'plank', tones: [0xa87848, 0x9e6e40, 0xb28252], grout: 0x66441f, wall: 0xdcbb8c, panel: 0xc9a476, base: 0x6a4826, trim: 0x8a6238, edge: [0x5e4226, 0x4e361e] },
  grocery: { floor: 'tile', tones: [0xeef0ea, 0xe6e9e2, 0xf4f5f0], grout: 0xc4cabf, wall: 0xf7f5ee, panel: 0xb9d3b0, base: 0x4f7a5e, trim: 0xffffff, edge: [0x7f8a86, 0x6c7672] },
  // 가게 방(2026-12-25, rooms/down.ts): 오락실(어두운 카펫과 짙은 벽), 사진관(밝은 나무와 흰 벽), 벽돌 카페(벽돌 벽과 짙은 청록 판), 옷 가게(꿀빛 나무와 연분홍 벽)
  arcade: { floor: 'carpet', tones: [0x262a44, 0x2b3050], grout: 0x1a1d30, wall: 0x2a2d48, panel: 0x1c1e32, base: 0x101220, trim: 0x5ff0ff, edge: [0x1c1e32, 0x14162a] },
  studio: { floor: 'plank', tones: [0xdcc7a0, 0xd3bd94, 0xe4d1ae], grout: 0xa8926a, wall: 0xf4f2ee, panel: 0xdad6ce, base: 0x4a4a52, trim: 0xffffff, edge: [0x86704c, 0x705c3e] },
  brick_cafe: { floor: 'plank', tones: [0x8f6238, 0x855a32, 0x9a6c40], grout: 0x553720, wall: 0xb5654a, brick: 0x7c4332, panel: 0x2f5f5f, base: 0x1f4040, trim: 0xe8d6b0, edge: [0x553720, 0x452c18] },
  boutique: { floor: 'plank', tones: [0xe2c79a, 0xd9bd8e, 0xe9d1a8], grout: 0xab9060, wall: 0xfaf0ea, panel: 0xedd5cb, base: 0x8a6a5c, trim: 0xfffaf4, mould: true, edge: [0x86704c, 0x705c3e] },
  // 시작마을 주점과 단독주택 안(2026-12-25, rooms/town.ts): 주점은 짙은 널과 그을린 회벽, 집은 바깥 그림의 빛깔(붉은, 산호, 연보라, 청록)을 아래 판에 쓴다. 창은 방마다 벽 장식으로 적는다.
  vault: { brick: 0x493e42, floor: 'stone', tones: [0x605451, 0x77665d, 0x655b57], grout: 0x3d3534, wall: 0x7e706a, panel: 0x554750, base: 0x332b30, trim: 0xa89072, edge: [0x554750, 0x332b30] },
  keep: { brick: 0x555157, floor: 'stone', tones: [0x888584, 0x797875, 0x9a9690], grout: 0x554e48, wall: 0x88817f, panel: 0x555157, base: 0x3b3640, trim: 0xccb294, edge: [0x555157, 0x3b3640] },
  heartwood: { formation: 'bark', floor: 'plank', tones: [0xa87a43, 0xa7723f, 0x926438], grout: 0x643e22, wall: 0x966236, panel: 0x4b5331, base: 0x47301f, trim: 0x60371d, edge: [0x4b5331, 0x47301f] },
  sandstone: { brick: 0xa56e3d, floor: 'stone', tones: [0xd9b278, 0xe5bd80, 0xd0a667], grout: 0xaf7c42, wall: 0xd1a565, panel: 0xa56e3d, base: 0x785330, trim: 0xf8d693, edge: [0xa56e3d, 0x785330] },
  mossstone: { brick: 0x485343, floor: 'stone', tones: [0x858a74, 0x979988, 0x797f6d], grout: 0x555e52, wall: 0x75836d, panel: 0x485343, base: 0x414339, trim: 0xb2b394, edge: [0x485343, 0x414339] },
  cloudstone: { floor: 'stone', tones: [0xdeecfa, 0xf9f9ef, 0xeef6ff], grout: 0xb3ccdc, wall: 0xb7d1e5, panel: 0x8aabc4, base: 0x68789c, trim: 0xffe5a3, edge: [0x8aabc4, 0x68789c] },
  frost: { formation: 'ice', floor: 'stone', tones: [0x88bcd9, 0xa1d5e5, 0x9cc9e1], grout: 0x749fc1, wall: 0x598db9, panel: 0x4571a1, base: 0x355c82, trim: 0xbfeaff, edge: [0x4571a1, 0x355c82] },
  amethyst: { formation: 'quartz', floor: 'stone', tones: [0x594a72, 0x51466b, 0x5e537d], grout: 0x403653, wall: 0x47375e, panel: 0x37324f, base: 0x282039, trim: 0x926dc4, edge: [0x37324f, 0x282039] },
  palace: { floor: 'stone', tones: [0xeedab5, 0xe5cda3, 0xf9edcd], grout: 0xb99464, wall: 0xf6e6c4, panel: 0xa43338, base: 0x79412c, trim: 0xeabc62, mould: true, edge: [0xc29555, 0x916745] },
  ivory: { formation: 'bone', floor: 'stone', tones: [0xb69b79, 0xbba17e, 0xc2a886], grout: 0x926b50, wall: 0xd6bc90, panel: 0xad8967, base: 0x87664e, trim: 0xf4dfb3, edge: [0xad8967, 0x87664e] },
  basalt: { brick: 0x493d3c, floor: 'stone', tones: [0x4c4950, 0x565155, 0x5b5557], grout: 0x343038, wall: 0x675653, panel: 0x493d3c, base: 0x352c2b, trim: 0xbf7145, edge: [0x493d3c, 0x352c2b] },
  coast: { windowView: 'sea', floor: 'plank', tones: [0xb98452, 0xc5925d, 0xd9a775], grout: 0x85572f, wall: 0xe1c79d, panel: 0x437e7a, base: 0x513721, trim: 0x996038, edge: [0x437e7a, 0x513721] },
  clay: { brick: 0xb35f3d, floor: 'stone', tones: [0xcb8a59, 0xc17c4b, 0xd08c5a], grout: 0x995836, wall: 0xe1aa78, panel: 0xb35f3d, base: 0x7c3f2e, trim: 0x915134, edge: [0xb35f3d, 0x7c3f2e] },
  cabin: { slope: 0.065, windowView: 'sea', floor: 'plank', tones: [0x946344, 0x845539, 0xa16f49], grout: 0x44271f, wall: 0xb48561, panel: 0x61382a, base: 0x39201b, trim: 0x583322, mould: true, edge: [0x513123, 0x39201b] },
  haunted: { floor: 'plank', tones: [0x413544, 0x524051, 0x493342], grout: 0x26192d, wall: 0x493c5b, panel: 0x3c3048, base: 0x211a2b, trim: 0xb79166, edge: [0x372d43, 0x262137] },
  // 성의 방들(2026-12-30): 무도회장(장밋빛과 크림 체크, 짙은 푸른 벽), 거울의 방(은빛 돌과 청록), 보물의 방(짙은 자줏빛과 금)
  ballroom: { floor: 'check', tones: [0xf6ead2, 0xe9b9ab], grout: 0xc79c86, wall: 0x35508a, panel: 0x263a68, base: 0x18264a, trim: 0xf0c765, mould: true, edge: [0xb98f62, 0x8c6744] },
  mirrors: { floor: 'stone', tones: [0xd9eaec, 0xc8dfe3, 0xe8f4f4], grout: 0x93b4bb, wall: 0x9fd0cd, panel: 0x2f7d80, base: 0x1f5659, trim: 0xf6e3a4, mould: true, edge: [0x7fa3a8, 0x64868c] },
  jewels: { floor: 'stone', tones: [0x5b4a63, 0x54435c, 0x65536d], grout: 0x382b40, wall: 0x7b2f4b, panel: 0x4c2138, base: 0x2c1424, trim: 0xf2c65a, mould: true, edge: [0x4a3a50, 0x3a2c40] },
  parkTower: { park: true, floor: 'stone', tones: [0xeddcc3, 0xe1d0b8], grout: 0xb8a382, wall: 0xbc9669, base: 0x967653, trim: 0xffda80, edge: [0x99805e, 0x88684a] },
  // 큰 번화가의 새 방 넷(2026-12-30, rooms/down.ts): 백화점(크림 대리석과 청록 판), 그 옥상(돌난간), 시계탑 안(따뜻한 돌벽), 음반 가게(붉은 널과 청록 판)
  salon: { floor: 'check', tones: [0xf5eddc, 0xe3cfb4], grout: 0xc4ab88, wall: 0xf6eddb, panel: 0x3f716f, base: 0x274c4c, trim: 0xe6b860, mould: true, edge: [0xa88a62, 0x8c7050] },
  store_food: { brick: 0xb98a64, floor: 'check', tones: [0xf0dfbe, 0xd9a878], grout: 0xb08a60, wall: 0xdcb088, panel: 0x2f5a48, base: 0x1f3d32, trim: 0xf0c060, edge: [0x8a6040, 0x70492f] },
  store_wear: { floor: 'plank', tones: [0xeadbc6, 0xe2d1ba, 0xf0e4d2], grout: 0xbfa88c, wall: 0xf9efe9, panel: 0xc98f98, base: 0x7c4a56, trim: 0xe6b860, mould: true, edge: [0xa88a72, 0x8c705c] },
  store_toys: { floor: 'plank', tones: [0xdcb67e, 0xd3ab72, 0xe5c28e], grout: 0x9f7c4c, wall: 0xf6f0da, panel: 0x5f9fb0, base: 0x35606e, trim: 0xf0c060, mould: true, edge: [0x86684a, 0x6e543a] },
  rooftop: { roof: true, floor: 'stone', tones: [0xd6c8b2, 0xcabba4, 0xe0d4c0], grout: 0xa4937c, wall: 0xf0e4cc, base: 0xc2ab8a, trim: 0xe0b058, edge: [0xe6d6ba, 0xc8b492] },
  belfry: { brick: 0x9a7f62, floor: 'plank', tones: [0xa9794c, 0x9f6f43, 0xb38456], grout: 0x664420, wall: 0xd2b592, panel: 0xa58868, base: 0x6a4a30, trim: 0xe6b860, edge: [0x8a6c4c, 0x72583c] },
  records: { floor: 'plank', tones: [0xb07a50, 0xa67046, 0xbb865c], grout: 0x70462a, wall: 0xf3e6cc, panel: 0x2f6468, base: 0x1f4448, trim: 0xe6b860, mould: true, edge: [0x66462c, 0x553a24] },
  // 큰 강변의 새 방 셋(2026-12-30, rooms/river.ts): 배 창고(꿀빛 세로 널과 막돌 밑단), 물레방앗간(크림 회벽과 돌바닥), 등대의 등실(흰 벽과 남색 판)
  boatshed: { river: true, floor: 'plank', tones: [0xa67c52, 0x9c7249, 0xb0865c], grout: 0x64462c, wall: 0xc39a68, boards: 0x7c5836, base: 0x6a4a2e, trim: 0x4f6a92, edge: [0x5e4730, 0x4e3a26] },
  millhouse: { river: true, floor: 'stone', tones: [0xcbbda2, 0xc0b196, 0xd6c9b0], grout: 0x94866c, wall: 0xf1e4c8, panel: 0xb98a58, base: 0x6e4a2c, trim: 0x8a6238, mould: true, edge: [0x857456, 0x706146] },
  lamproom: { river: true, floor: 'plank', tones: [0xc29463, 0xb7895a, 0xcc9f70], grout: 0x7c5836, wall: 0xf6f2e8, panel: 0x4a6490, base: 0x2f4468, trim: 0xe6b860, mould: true, edge: [0x5c6c86, 0x4a5870] },
  balcony: { balcony: true, floor: 'stone', tones: [0x53658d, 0x4e5d7f, 0x5b7093], grout: 0x243152, wall: 0x40577e, base: 0x263155, trim: 0xf1ce84, edge: [0x52648a, 0x364468] },
  dome: { windowView: 'sky', floor: 'stone', tones: [0xd4dcea, 0xc4cde3, 0xe3e5f3], grout: 0x9ca8c6, wall: 0x435683, panel: 0x27365d, base: 0xb58e54, trim: 0xffe2a0, mould: true, edge: [0x52648a, 0x364468] },
  tavern: { floor: 'plank', tones: [0x7a5234, 0x70492d, 0x845b3b], grout: 0x3f2916, wall: 0xd9bf94, panel: 0x6a4428, base: 0x3f2716, trim: 0x8a6238, mould: true, edge: [0x4a3020, 0x3c2618] },
  house_red: { floor: 'plank', tones: [0xc79a64, 0xbd8f5a, 0xd2a670], grout: 0x8a6238, wall: 0xf6ecdc, panel: 0xc9786a, base: 0x7c3f36, trim: 0xfdf8f0, mould: true, edge: [0x6e4f33, 0x5c4129] },
  house_coral: { floor: 'plank', tones: [0xd8b47c, 0xcea970, 0xe0bf8a], grout: 0x9c7a48, wall: 0xf9efe2, panel: 0xeeaa8e, base: 0x9a5c46, trim: 0xfffaf2, mould: true, edge: [0x7c6440, 0x675334] },
  house_lilac: { floor: 'plank', tones: [0xcbb08c, 0xc2a680, 0xd4ba98], grout: 0x94785a, wall: 0xf3eef6, panel: 0xc2b0dc, base: 0x66568a, trim: 0xfdfbff, mould: true, edge: [0x7c6440, 0x675334] },
  house_teal: { floor: 'plank', tones: [0xc4a070, 0xba9566, 0xcdab7c], grout: 0x8c6c40, wall: 0xedf3f0, panel: 0x7fb8b0, base: 0x356a66, trim: 0xfbfffd, mould: true, edge: [0x6e5a3a, 0x5c4a2e] },
  // 창고와 지하: 돌판
  stone: { floor: 'stone', tones: [0xb9b4a8, 0xaea99d, 0xc2beb3], grout: 0x8d887d, wall: 0xd9d4c8, base: 0x6b665c, trim: 0xe9e5db, edge: [0x77726a, 0x66615a] },
  // 학교(2026-12-25, rooms/school.ts): 교실(꿀빛 널과 연두 아래 판), 복도(크림 돌 체크와 나무 아래 판), 체육관(밝은 단풍 마루와 흰 벽), 도서실(짙은 널과 호두나무 판), 음악실(붉은 널과 방음 판), 분식집(크림 타일과 붉은 아래 판), 문구점(밝은 널과 노란 아래 판)
  classroom: { floor: 'plank', tones: [0xd6b27c, 0xcca770, 0xdfbd8a], grout: 0x9a7848, wall: 0xf4f0e2, panel: 0xb7cfa6, base: 0x5a7350, trim: 0xfbf9f0, mould: true, edge: [0x7c6440, 0x675334] },
  corridor: { floor: 'check', tones: [0xefe8d6, 0xd9cdb4], grout: 0xb8ac94, wall: 0xf3eedf, panel: 0xa9805a, base: 0x5e4630, trim: 0xfaf6ea, mould: true, edge: [0x857b68, 0x716856] },
  gymhall: { floor: 'plank', tones: [0xe6c48c, 0xdfbb82, 0xecce9a], grout: 0xb8935a, wall: 0xf2efe6, panel: 0x7c9cb4, base: 0x4c6478, trim: 0xffffff, edge: [0x8a744e, 0x73603f] },
  library: { floor: 'plank', tones: [0xa8774a, 0x9e6d41, 0xb28254], grout: 0x66441f, wall: 0xf1ead6, panel: 0x7a5236, base: 0x4e3322, trim: 0xf8f2e0, mould: true, edge: [0x5e4226, 0x4e361e] },
  musicroom: { floor: 'plank', tones: [0xb9805a, 0xaf764f, 0xc48c66], grout: 0x7a4e30, wall: 0xf5ede0, panel: 0xc9b48c, base: 0x6a4a30, trim: 0xfcf7ec, mould: true, edge: [0x66462c, 0x553a24] },
  diner: { floor: 'tile', tones: [0xf2ecdc, 0xeae3d0, 0xf7f3e6], grout: 0xc8bc9e, wall: 0xf6f0e0, panel: 0xb4503e, base: 0x6e2f24, trim: 0xfdf9ee, edge: [0x8a7a62, 0x74664f] },
  // 골목길(2026-12-25, rooms/lanes.ts): 빨래방(흰 타일과 하늘빛 아래 판), 작은 책방(짙은 널과 청록 판)
  laundry: { floor: 'tile', tones: [0xf3f5f6, 0xe9eef1, 0xf8fafb], grout: 0xc3ced6, wall: 0xf6f8f8, panel: 0xa9cfe2, base: 0x4f7f9c, trim: 0xffffff, edge: [0x7f8a90, 0x6c767c] },
  bookshop: { floor: 'plank', tones: [0xa9794c, 0x9f6f43, 0xb38456], grout: 0x664420, wall: 0xf3ead6, panel: 0x3f7474, base: 0x274c4c, trim: 0xf8f0dc, mould: true, edge: [0x5e4226, 0x4e361e] },
  papershop: { floor: 'plank', tones: [0xe0c69a, 0xd8bc8d, 0xe8d0a8], grout: 0xa88c5e, wall: 0xf7f3e6, panel: 0xe8c860, base: 0x8a6a2c, trim: 0xffffff, edge: [0x86704c, 0x705c3e] },
  // 문화 거리(2026-12-25, rooms/arts.ts): 도서관(크림과 모래빛 돌 체크, 짙은 초록 판), 미술관(밝은 단풍 널과 흰 벽), 극장 로비(붉은 카펫과 크림 벽), 객석(짙은 붉은 카펫과 어두운 벽)
  athenaeum: { floor: 'check', tones: [0xf0e7d0, 0xd3c19a], grout: 0xae9c76, wall: 0xf4edd9, panel: 0x4f6e58, base: 0x2f4638, trim: 0xfaf5e6, mould: true, edge: [0x7a6a52, 0x665842] },
  gallery: { floor: 'plank', tones: [0xe9d4ac, 0xe1caa0, 0xefdcb8], grout: 0xb39a6c, wall: 0xfbfaf6, panel: 0xf1efe9, base: 0xb3afa6, trim: 0xffffff, edge: [0x8a744e, 0x73603f] },
  playhouse: { floor: 'carpet', tones: [0x9c3a3c, 0xa34042], grout: 0x7a2a2e, wall: 0xf1e4cc, panel: 0x6e2f2a, base: 0x3f1a18, trim: 0xd9b866, mould: true, edge: [0x5a2022, 0x48181a] },
  auditorium: { floor: 'carpet', tones: [0x6e2a32, 0x742f37], grout: 0x561e26, wall: 0x3a2a36, panel: 0x2a1d28, base: 0x18101a, trim: 0xd9b866, edge: [0x3a161c, 0x2c1016] },
} as const satisfies Record<string, RoomLook>;

export type RoomLookId = keyof typeof ROOM_LOOKS;

/** 바닥 꼴 하나의 무늬. (gx, gy)는 방 안쪽 칸 좌표, (sx, sy)는 그림 px다. */
function pattern(kind: RoomLook['floor'], tones: readonly Color[], grout: Color): (gx: number, gy: number, sx: number, sy: number) => Color {
  const pick = (a: number, b: number) => tones[Math.floor(hash2(a, b) * tones.length)];
  if (kind === 'plank') {
    // 널 한 줄은 반 칸 폭, 길이는 두 칸 반이고 줄마다 어긋난다.
    return (gx, gy, sx, sy) => {
      const row = Math.floor(gy * 2);
      const along = gx / 2.5 + hash2(row, 7) * 2.5;
      if (frac(gy * 2) < 0.07 || frac(along) < 0.02) return grout;
      const c = pick(Math.floor(along), row);
      return (sx + row * 3) % 9 === 0 ? shade(c, 0.95) : hash2(sx, sy) > 0.995 ? shade(c, 0.88) : c;
    };
  }
  if (kind === 'tile') {
    return (gx, gy, sx, sy) => {
      if (frac(gx * 2) < 0.05 || frac(gy * 2) < 0.05) return grout;
      const c = pick(Math.floor(gx * 2), Math.floor(gy * 2));
      return hash2(sx, sy) > 0.993 ? shade(c, 0.95) : c;
    };
  }
  if (kind === 'check') {
    return (gx, gy) => {
      if (frac(gx) < 0.04 || frac(gy) < 0.04) return grout;
      return tones[(Math.floor(gx) + Math.floor(gy)) & 1];
    };
  }
  if (kind === 'hay') {
    // 짚: 짧은 줄기들이 세 방향으로 겹쳐 눕는다. 바탕 두 색 위에 그늘진 줄기와 밝은 줄기를 화면 px로 얹는다.
    const [low, mid, dark, light] = tones;
    return (gx, gy, sx, sy) => {
      const patch = hash2(Math.floor(gx * 1.4 + hash2(Math.floor(gy * 1.4), 3)), Math.floor(gy * 1.4));
      for (let k = 0; k < 3; k++) {
        // 줄기 하나는 폭 9 × 높이 4의 칸에서 한 번 나온다. 기울기는 층마다 다르다(가로, 오른쪽 위, 오른쪽 아래).
        const lean = [0, 0.5, -0.5][k];
        const x = sx + k * 5;
        const y = Math.floor(sy + x * lean) + k * 2;
        const cx = Math.floor(x / 9);
        const cy = Math.floor(y / 4);
        const h = hash2(cx + k * 57, cy + k * 31);
        if (h > 0.62) continue;
        const at = Math.floor(h * 6.4);
        const run = x - cx * 9 - Math.floor(hash2(cy, cx + k) * 3);
        if (run < 0 || run > 6 || y - cy * 4 !== (at & 3)) continue;
        return run === 0 || run === 6 ? dark : h < 0.2 ? light : h < 0.4 ? mid : grout;
      }
      return hash2(sx, sy) > 0.97 ? dark : patch > 0.55 ? mid : low;
    };
  }
  if (kind === 'carpet') {
    return (gx, gy, sx, sy) => {
      const c = tones[(Math.floor(gx * 2) + Math.floor(gy * 2)) & 1];
      const n = hash2(sx, sy);
      return n > 0.9 ? shade(c, 1.06) : n < 0.1 ? shade(c, 0.94) : c;
    };
  }
  return (gx, gy) => (frac(gx) < 0.04 || frac(gy) < 0.04 ? grout : pick(Math.floor(gx), Math.floor(gy)));
}

/** 구역 바닥 한 점의 색. 구역 밖이거나 둥근 무늬의 바깥이면 null(아래 바닥이 보인다). */
export function zoneFloor([x0, y0, x1, y1, id]: RoomZone): (gx: number, gy: number, sx: number, sy: number) => Color | null {
  const style: FloorStyle = ROOM_FLOORS[id];
  const { tones, grout, border } = style;
  const inside = (gx: number, gy: number) => gx >= x0 && gy >= y0 && gx < x1 + 1 && gy < y1 + 1;
  if (id === 'crest' || id === 'roseCompass') {
    const { width, height, data } = spritePixels(id === 'crest' ? 'city/fc-crest' : 'city/fc-compass');
    return (gx, gy) => {
      if (!inside(gx, gy)) return null;
      const x = Math.floor((gx - x0) * width / (x1 + 1 - x0));
      const y = Math.floor((gy - y0) * height / (y1 + 1 - y0));
      const i = (y * width + x) * 4;
      return data[i + 3] ? (data[i] << 16) | (data[i + 1] << 8) | data[i + 2] : null;
    };
  }
  if (style.floor === 'pool') {
    const full = id === 'flood' || id === 'slip';
    return (gx, gy, sx, sy) => {
      if (!inside(gx, gy)) return null;
      const depth = 1 - (gy - y0) / (y1 + 1 - y0) - Math.abs((gx - x0) / (x1 + 1 - x0) - 0.5);
      const edge = depth + hash2(Math.floor(gx * 3), Math.floor(gy * 4)) * 0.18;
      if (!full && edge < 0.16) return null;
      if (!full && edge < 0.22) return grout;
      const glint = hash2(Math.floor(sx / 5), sy);
      return glint > 0.95 ? tones[2] : glint > 0.69 ? tones[1] : tones[0];
    };
  }
  if (style.floor === 'lanes') {
    // 수영장: 흰 테두리와 안쪽 벽 그늘, 두 칸마다 붉고 흰 줄, 물길 가운데의 짙은 바닥 줄
    return (gx, gy, sx, sy) => {
      if (!inside(gx, gy)) return null;
      const u = gx - x0;
      const v = gy - y0;
      const edge = Math.min(u, v, x1 + 1 - gx, y1 + 1 - gy);
      if (edge < 0.22) return grout;
      if (u < 0.6 || v < 0.75) return border ?? grout;
      const lane = v % 2;
      if (v > 1 && y1 + 1 - gy > 1 && Math.min(lane, 2 - lane) < 0.07) return Math.floor(u * 1.5) % 2 ? 0xf4f0e6 : 0xd9553f;
      if (Math.abs(lane - 1) < 0.1 && u > 1.6 && x1 + 1 - gx > 1.6) return border ?? grout;
      const glint = hash2(Math.floor((sx + sy) / 6), sy);
      return glint > 0.94 ? tones[2] : glint > 0.6 ? tones[1] : tones[0];
    };
  }
  if (style.floor === 'water') {
    // 연못: 돌 테두리 안의 물. 가장자리는 얕아 밝고 잔물결이 화면 px로 흩어진다.
    const [cx, cy, rx, ry] = [(x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2, (x1 + 1 - x0) / 2, (y1 + 1 - y0) / 2];
    return (gx, gy, sx, sy) => {
      const a = Math.atan2((gy - cy) / ry, (gx - cx) / rx);
      const r = Math.pow(Math.pow(Math.abs((gx - cx) / rx), 2.6) + Math.pow(Math.abs((gy - cy) / ry), 2.6), 1 / 2.6) + Math.sin(a * 5) * 0.025;
      if (r > 1) return null;
      if (r > 0.88) return hash2(Math.floor(a * 9), 5) > 0.5 ? grout : shade(grout, r > 0.95 ? 0.82 : 1.08);
      if (r > 0.84) return shade(tones[0], 0.7);
      const n = hash2(Math.floor((sx + sy * 3) / 7), sy);
      return n > 0.95 ? tones[2] : n > 0.6 || r > 0.7 ? tones[1] : tones[0];
    };
  }
  if (style.floor === 'track') {
    // 장난감 기찻길: 네모의 테두리 한 칸만 칠한다. 침목과 쇠 두 줄이다.
    return (gx, gy) => {
      if (!inside(gx, gy)) return null;
      const u = Math.min(gx - x0, x1 + 1 - gx);
      const v = Math.min(gy - y0, y1 + 1 - gy);
      const k = Math.min(u, v);
      if (k > 1) return null;
      const along = u < v ? gy : gx;
      const at = Math.abs(k - 0.5);
      if (at > 0.4) return null;
      if (Math.abs(at - 0.2) < 0.045) return grout;
      if (at < 0.33 && frac(along * 3) < 0.36) return tones[1];
      return tones[0];
    };
  }
  if (style.floor === 'medallion') {
    // 여덟 갈래 별: 가운데 원, 번갈아 두 색인 별 살, 바깥 두 겹 테
    const cx = (x0 + x1 + 1) / 2;
    const cy = (y0 + y1 + 1) / 2;
    const size = Math.min(x1 - x0 + 1, y1 - y0 + 1) / 2;
    return (gx, gy) => {
      const r = Math.hypot(gx - cx, gy - cy) / size;
      if (r > 1) return null;
      if (r > 0.94 || (r > 0.78 && r < 0.82)) return grout;
      if (r > 0.82) return tones[3];
      if (r < 0.13) return tones[0];
      const a = Math.atan2(gy - cy, gx - cx) + Math.PI;
      const ray = 0.2 + 0.56 * Math.pow(Math.abs(Math.cos(a * 2)), 2.2);
      const short = 0.2 + 0.3 * Math.pow(Math.abs(Math.sin(a * 2)), 2.2);
      if (r < ray) return Math.floor(a / (Math.PI / 4) + 0.5) & 1 ? tones[0] : shade(tones[0], 0.82);
      if (r < short) return Math.floor(a / (Math.PI / 4)) & 1 ? tones[1] : shade(tones[1], 0.84);
      return tones[2];
    };
  }
  if (style.floor === 'pit') {
    // 한 단 낮은 바닥: 승강장 턱(x 큰 쪽) 아래가 그늘지고, 가운데로 받침 줄 두 가닥이 지난다.
    return (gx, gy, sx, sy) => {
      if (!inside(gx, gy)) return null;
      const under = x1 + 1 - gx;
      if (under < 0.3) return grout;
      const lane = gx - x0;
      if (Math.abs(lane - 0.55) < 0.06 || Math.abs(lane - 1.25) < 0.06) return frac(gy * 2) < 0.12 ? shade(tones[0], 0.7) : 0x8a8f9a;
      const n = hash2(sx, sy);
      const c = under < 0.6 ? tones[1] : tones[0];
      return n > 0.94 ? shade(c, 1.2) : n < 0.08 ? shade(c, 0.82) : c;
    };
  }
  if (style.floor === 'line') {
    // 노란 선: 승강장 끝 쪽(x 작은 쪽)이 흰 턱이고 그 안쪽에 점이 박힌 노란 띠
    return (gx, gy) => {
      if (!inside(gx, gy)) return null;
      const k = gx - x0;
      if (k < 0.16) return grout;
      if (k < 0.22 || k > 0.8) return k > 0.86 ? null : tones[1];
      return Math.hypot(frac(gx * 4) - 0.5, frac(gy * 4) - 0.5) < 0.22 ? tones[1] : tones[0];
    };
  }
  if (style.floor === 'sun' || style.floor === 'glow' || style.floor === 'lantern') return () => null;
  const base = pattern(style.floor, tones, grout);
  return (gx, gy, sx, sy) => {
    if (!inside(gx, gy)) return null;
    if (border !== undefined) {
      const rim = Math.min(gx - x0, gy - y0, x1 + 1 - gx, y1 + 1 - gy);
      if (rim < 0.1) return border;
      if (style.floor === 'carpet' && rim > 0.3 && rim < 0.4) return border;
    }
    return base(gx - x0, gy - y0, sx, sy);
  };
}

/** 바닥 한 점의 색. (gx, gy)는 방 안쪽 칸 좌표, (sx, sy)는 그림 px다. 구역 바닥이 있으면 그 위에 깐다(뒤에 적은 구역이 위). */
export function roomFloor(look: RoomLook, under0?: (gx: number, gy: number, sx: number, sy: number) => Color): (gx: number, gy: number, sx: number, sy: number) => Color {
  // under0: 예전부터 있던 방의 제 바닥 무늬(game/roomDress.ts). 있으면 겉모습의 바닥 대신 그것을 밑에 깐다.
  const floor = under0 ?? pattern(look.floor, look.tones, look.grout);
  const slope = look.slope;
  const base = slope ? (gx: number, gy: number, sx: number, sy: number) => {
    const row = Math.floor((gy + gx * slope) * 2);
    const along = gx / 2.5 + hash2(row, 7) * 2.5;
    const wear = hash2(Math.floor(along), row + 39);
    const gap = frac(along) + hash2(Math.floor(sx / 3), row) * 0.12;
    if (wear < 0.115 && gap < 0.62) {
      if (gap > 0.56) return 0xb68851;
      if (gap > 0.5 || frac((gy + gx * slope) * 2) < 0.24) return 0x351e14;
      return hash2(Math.floor(sx / 6), sy) > 0.86 ? 0x448189 : 0x153b4b;
    }
    return shade(floor(gx, gy + gx * slope, sx, sy), wear < 0.28 ? 0.78 : wear > 0.88 ? 1.12 : 1);
  } : floor;
  if (!look.zones?.length) return base;
  const zones = look.zones.filter((zone) => ROOM_FLOORS[zone[4]].floor !== 'sun' && ROOM_FLOORS[zone[4]].floor !== 'glow' && ROOM_FLOORS[zone[4]].floor !== 'lantern').map(zoneFloor).reverse();
  const glows = look.zones.filter((zone) => ROOM_FLOORS[zone[4]].floor === 'glow');
  // 창으로 든 볕(sun): 아래 바닥 색을 밝힌다. 창살 그림자 두 줄이 지나고 밤에는 없다.
  const suns = night ? [] : look.zones.filter((zone) => ROOM_FLOORS[zone[4]].floor === 'sun');
  const rim = new Set<number>();
  for (const [x0, y0, x1, y1] of look.margins ?? []) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) rim.add(x + y * 32);
  }
  const lanterns = night ? look.zones.filter((zone) => ROOM_FLOORS[zone[4]].floor === 'lantern') : [];
  const under = (gx: number, gy: number, sx: number, sy: number) => {
    if (rim.size && rim.has(Math.floor(gx) + Math.floor(gy) * 32)) {
      const facet = frac(gx + gy * 0.7);
      return facet < 0.17 ? look.trim : facet < 0.6 ? look.wall : look.base;
    }
    for (const zone of zones) {
      const c = zone(gx, gy, sx, sy);
      if (c !== null) return c;
    }
    return base(gx, gy, sx, sy);
  };
  if (!suns.length && !glows.length && !lanterns.length) return under;
  return (gx, gy, sx, sy) => {
    let c = under(gx, gy, sx, sy);
    if (lanterns.length) {
      let lit = 0;
      for (const [x0, y0, x1, y1] of lanterns) {
        const far = Math.hypot((gx - (x0 + x1 + 1) / 2) / ((x1 + 1 - x0) / 2), (gy - (y0 + y1 + 1) / 2) / ((y1 + 1 - y0) / 2));
        if (far < 1) lit += 1 - far;
      }
      // 다섯 계단으로 끊고 경계는 도트로 섞는다
      const step = Math.min(5, Math.floor(Math.min(1, lit) * 5 + hash2(sx, sy) * 0.7)) / 5;
      c = mix(mix(c, 0x2a2438, 0.34 * (1 - step)), ROOM_FLOORS.lantern.tones[0], step * 0.34);
    }
    for (const [x0, y0, x1, y1, id] of glows) {
      if (gx < x0 || gy < y0 || gx >= x1 + 1 || gy >= y1 + 1) continue;
      const far = (gy - y0) / (y1 + 1 - y0);
      const edge = Math.min(1, Math.min(gx - x0, x1 + 1 - gx) / 1.5);
      // 세 계단으로 끊어 도트 결을 지킨다
      c = mix(c, ROOM_FLOORS[id].tones[0], Math.round((1 - far) * edge * 4) / 4 * 0.42);
    }
    for (const [x0, y0, x1, y1, id] of suns) {
      // 볕은 기울어 떨어진다: y가 클수록 x 쪽으로 밀린다.
      const k = gx - (gy - y0) * 0.35;
      if (k < x0 || gy < y0 || k >= x1 + 1 || gy >= y1 + 1) continue;
      const bar = Math.abs(k - (x0 + x1 + 1) / 2) < 0.06 || Math.abs(gy - (y0 + y1 + 1) / 2) < 0.06;
      return bar ? c : mix(c, ROOM_FLOORS[id].tones[0], 0.34);
    }
    return c;
  };
}

/** 창 한 짝의 자리: 64px(네 칸)마다 폭 26px, 바닥에서 30~60px */
const WINDOW_EVERY = 64;
const WINDOW = { u0: 19, u1: 45, v0: 30, v1: 60 };
const GLASS = [0x9fd3ee, 0xbfe4f6, 0xdff3fb];
const FRAME = 0x6b5a48;

let night = false;
/** 통유리 벽(view)의 풍경을 밤 것으로 칠할지. 값이 바뀌면 true를 돌려준다(부른 쪽이 그 방의 그림을 다시 굽는다). */
export function setRoomNight(value: boolean) {
  if (night === value) return false;
  night = value;
  return true;
}

const mix = (a: Color, b: Color, t: number): Color =>
  (Math.round(((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t)) << 16) |
  (Math.round(((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t)) << 8) |
  Math.round((a & 255) + ((b & 255) - (a & 255)) * t);

/** 강변의 방에서 보이는 강: x는 벽을 따라 잰 px, t는 아래에서 위로 0~1 */
function riverView(x: number, t: number, dark: boolean): Color {
  const bank = 0.5 + Math.sin(x / 37) * 0.012;
  if (t < bank) {
    // 물결은 가까울수록 굵다. 밤에는 건너편 등불이 길게 비친다.
    const row = Math.floor(Math.sqrt(t / bank) * 22);
    const wave = hash2(Math.floor((x + row * 5) / (13 - row / 2.5)), row);
    if (dark) return Math.abs((x % 58) - 20) < 2 && row % 2 ? 0xe0b06a : wave > 0.84 ? 0x3a5478 : mix(0x1b2f50, 0x263f63, t / bank);
    return wave > 0.86 ? 0xc6e4e6 : wave < 0.12 ? 0x3f8196 : mix(0x4b90a5, 0x86bfc9, t / bank);
  }
  if (t < bank + 0.035) return dark ? 0x4a4860 : 0xe2d6bc;
  const crown = bank + 0.16 + Math.abs(Math.sin(x / 9.5 + Math.sin(x / 31) * 2)) * 0.07;
  if (t < crown) {
    if (dark) return Math.abs((x % 58) - 20) < 1.5 && t < bank + 0.09 ? 0xffd88a : 0x232c48;
    const tree = hash2(Math.floor(x / 19), 5);
    const leaf = tree > 0.72 ? 0x4f7b56 : tree > 0.46 ? 0xd98f3a : tree > 0.24 ? 0xb9523a : 0xe2b250;
    return hash2(x >> 1, Math.floor(t * 60)) > 0.62 ? shade(leaf, 1.14) : t < bank + 0.07 ? shade(leaf, 0.76) : leaf;
  }
  const k = (t - bank) / (1 - bank);
  if (dark) return hash2(x, Math.floor(t * 70)) > 0.99 ? 0xfff3c4 : mix(0x344268, 0x18203f, k);
  return Math.sin(x / 23) + Math.sin(x / 9) * 0.4 - Math.abs(t - 0.86) * 14 > 0.6 ? 0xfafdff : mix(0xe2f1f6, 0x92c8ea, k);
}

/**
 * 통유리 밖의 먼 풍경 한 점. 아래에서 위로 숲, 집들, 강이나 못(쪽마다 다름), 먼 산, 하늘이다. side는 벽마다 다른 수(0~3)다.
 * u는 벽을 따라 잰 px, t는 유리 안에서 아래 0 ~ 위 1이다.
 */
function farView(side: number, u: number, t: number, dark: boolean, low = false): Color {
  const x = u + side * 977;
  if (low) return nearView(x, t, dark);
  // 하늘
  if (t > 0.6) {
    const k = (t - 0.6) / 0.4;
    if (dark) return hash2(x, Math.floor(t * 90)) > 0.988 ? 0xfff3c4 : mix(0x2a3558, 0x141a36, k);
    const cloud = Math.sin(x / 27 + side) + Math.sin(x / 11 + side * 2) * 0.4 - Math.abs(t - 0.8) * 16;
    return cloud > 0.55 ? 0xf6fbff : mix(0xd4ecf7, 0x8fc6ea, k);
  }
  // 먼 산 두 겹
  const far = 0.52 + Math.sin(x / 47 + side * 1.7) * 0.04 + Math.sin(x / 19 + side) * 0.02;
  if (t > far) return dark ? 0x222b4a : 0xa9c3d8;
  const near = 0.46 + Math.sin(x / 31 + side * 2.3) * 0.035;
  if (t > near) return dark ? 0x1d2742 : 0x86a9b4;
  // 물: 북쪽과 서쪽은 강, 동쪽은 못
  const water = side === 0 || side === 3 ? t > 0.37 && t < 0.43 + Math.sin(x / 60) * 0.015 : side === 1 && Math.hypot((frac(x / 260) - 0.5) * 6, (t - 0.38) * 14) < 1;
  if (water) {
    const glint = hash2(Math.floor(x / 3), Math.floor(t * 50)) > 0.9;
    if (dark) return glint ? 0xf2c26a : 0x1c2a4a;
    return glint ? 0xdff0f8 : 0x7fb6d6;
  }
  // 집들: 폭 8px의 터마다 한 채(셋에 하나는 빈터), 남쪽은 더 높다. 멀수록 낮고 흐리다.
  if (t > 0.14) {
    const row = Math.floor((t - 0.14) / 0.11);
    const lot = Math.floor((x + row * 3) / 8);
    const inLot = (x + row * 3) % 8;
    const base = 0.14 + row * 0.11;
    const tall = (0.05 + hash2(lot, side + row * 7) * (side === 2 ? 0.1 : 0.05)) * (1 - row * 0.2);
    const roof = hash2(lot, side + 9 + row);
    if (hash2(lot, 17 + side + row * 3) > 0.36 && inLot > 0 && inLot < 7 && t < base + tall + 0.025) {
      if (t > base + tall) return dark ? 0x2c2a3c : roof > 0.6 ? 0xb5604a : roof > 0.3 ? 0x74808f : 0xc9825c;
      const lit = inLot % 3 === 1 && Math.floor(t * 46) % 2 === 0 && hash2(lot * 7 + inLot, Math.floor(t * 46)) > (dark ? 0.45 : 0.6);
      if (dark) return lit ? 0xffd27a : 0x34324a;
      return lit ? 0x9a8a78 : roof > 0.5 ? 0xe8dcc6 : 0xdccab0;
    }
    // 집 사이의 나무와 길
    if (dark) return 0x1c2932;
    const g = hash2(Math.floor(x / 4), Math.floor(t * 30) + side);
    return g > 0.93 ? 0xd9903e : g > 0.5 ? 0x5c8c4c : 0x527f46;
  }
  // 발아래 숲: 둥근 나무 머리
  const bump = hash2(Math.floor(x / 5), Math.floor(t * 34) + side * 5);
  if (dark) return bump > 0.5 ? 0x1a2a2c : 0x162326;
  return bump > 0.9 ? 0xdc7a2a : bump > 0.82 ? 0xe6b545 : bump > 0.4 ? 0x3f7a4a : 0x346b42;
}

/** 산기슭에서 올려다본 풍경: 가까운 나무 머리, 그 위로 솟은 산등성이 두 겹, 하늘 */
function nearView(x: number, t: number, dark: boolean): Color {
  const ridge = 0.62 + Math.sin(x / 67 + 1) * 0.14 + Math.sin(x / 23) * 0.04;
  const back = 0.7 + Math.sin(x / 91 + 4) * 0.12;
  if (t > ridge && t > back) {
    if (dark) return hash2(x, Math.floor(t * 90)) > 0.985 ? 0xfff3c4 : mix(0x2a3558, 0x141a36, (t - 0.6) / 0.4);
    const cloud = Math.sin(x / 31) + Math.sin(x / 13) * 0.4 - Math.abs(t - 0.86) * 18;
    return cloud > 0.6 ? 0xf6fbff : mix(0xd4ecf7, 0x8fc6ea, (t - 0.6) / 0.4);
  }
  if (t > ridge) return dark ? 0x1d2742 : 0x8fb0b0;
  const bump = hash2(Math.floor(x / 4), Math.floor(t * 30));
  if (t > 0.3) {
    if (dark) return bump > 0.5 ? 0x1c2c30 : 0x18262a;
    return bump > 0.97 ? 0xdc8a3a : bump > 0.92 ? 0xe6c055 : bump > 0.45 ? 0x4f8a52 : 0x447c4a;
  }
  if (dark) return bump > 0.5 ? 0x16242a : 0x121d22;
  return bump > 0.96 ? 0xd9702a : bump > 0.5 ? 0x3a7446 : 0x2f653c;
}

const VIEW = { v0: 13, v1: 67, every: 32 };
const VIEW_FRAME = 0x6a5236;

/** 벽 장식 'art'가 거는 그림(2026-12-30, 놀이공원의 성)과 바닥에서 띄우는 높이(px). 장식의 수가 여기의 차례다. */
export const HANGINGS = [
  ['city/fc-w-window', 3], ['city/fc-w-glass', 3], ['city/fc-w-horse', 5], ['city/fc-w-star', 5],
  ['city/fc-w-mirror', 4], ['city/fc-w-paint', 14], ['city/fc-w-lamp', 34], ['city/fc-w-curtain', 4],
  ['city/fc-portrait', 10], ['city/fc-shield', 14],
] as const;

/** roomWall이 벽에 옮겨 그리는 그림들. 다 읽기 전에 벽을 구우면 오류가 나므로 방에 들어갈 때 이 그림부터 기다린다(GameScene.travel). */
export const WALL_ART: ReadonlySet<string> = new Set([
  'city/sg-gallery',
  'city/fc-crest', 'city/fc-compass', 'city/bf-view', 'city/lm-breach', 'city/lm-dragon', 'city/lm-hull', 'city/lm-islands', 'city/lm-views',
  ...HANGINGS.map(([name]) => name),
]);

/** 벽 한 점의 색. u는 벽을 따라 잰 px, v는 바닥에서 위로 잰 px, height는 벽 높이, length는 벽 길이, side는 벽마다 다른 수(통유리 풍경의 쪽)다. */
export function roomWall(look: RoomLook, height: number, length: number, side = 0): (u: number, v: number) => Color | null {
  const { wall, base, trim } = look;
  if (look.formation) {
    const rock = look.formation;
    const span = rock === 'bark' ? 21 : rock === 'bone' ? 49 : 35;
    // 층이 접히는 선을 기울이고 윗선을 불규칙하게 깎아 벽 모서리가 이어지지 않게 한다.
    return (u, v) => {
      const shift = rock === 'bone' ? v * v / 180 : rock === 'bark' ? Math.sin(v / 15) * 3 : v * 0.25;
      const s = (u + shift) / span;
      const k = Math.floor(s);
      const f = frac(s);
      const peak = height - Math.floor(hash2(k, side) * 22) - Math.abs(f - 0.5) * 19;
      if (v > peak) return null;
      const rim = 5 + hash2(k, side + 8) * 13;
      if (v < rim) return f < 0.4 ? base : look.panel ?? base;
      if (rock === 'bark') {
        const grain = frac(f * 4 + Math.sin(v / 9 + k) * 0.15);
        if (f < 0.08 || grain < 0.06) return trim;
        return shade(wall, 0.72 + hash2(k, side) * 0.4 + grain * 0.16);
      }
      if (rock === 'bone') {
        if (f < 0.2) return base;
        return f < 0.27 ? look.panel ?? base : f < 0.44 ? trim : shade(wall, 1.12 - f * 0.28);
      }
      if (v > peak - 2 || f < 0.04) return trim;
      const facet = f > 0.25 + v / 150 ? wall : look.panel ?? base;
      return mix(facet, trim, (rock === 'ice' ? 0.22 : 0.1) + hash2(k, side) * 0.29);
    };
  }
  if (look.park) {
    const view = spritePixels('city/bf-view');
    return (u, v) => {
      if (v < 5) return base;
      if (v === 22 || v === 23 || v === 28 || (v < 28 && u % 32 < 3)) return trim;
      if (v < 28 && u % 8 === 0) return wall;
      const x = Math.floor((u + length * side) * view.width / (length * 4)) % view.width;
      const y = Math.max(0, view.height - 1 - Math.floor(v * view.height / height));
      const i = (y * view.width + x) * 4;
      const color = (view.data[i] << 16) | (view.data[i + 1] << 8) | view.data[i + 2];
      if (!night) return color;
      // 저녁에는 하늘과 숲에 남색 그늘이 지고 기구의 금빛 불은 남는다.
      if (view.data[i] > 222 && view.data[i + 1] > 156 && view.data[i + 2] < 145) return 0xffda88;
      return mix(color, 0x101748, 0.74);
    };
  }
  if (look.roof) {
    // 난간 밖은 비워 두고 뒤에 깐 시내(game/roofView.ts)가 비치게 한다.
    return (u, v) => {
      // 돌난간: 받침, 배가 부른 기둥들, 갓돌. 여섯 칸마다 굵은 기둥이 갓돌 위로 솟는다.
      const post = u % 96;
      if (post < 11 && v < 33) return v > 29 ? (v === 30 ? shade(base, 0.8) : trim) : post === 0 || post === 10 || v === 5 ? shade(base, 0.86) : post < 4 ? 0xfaf1de : wall;
      if (v < 6) return v === 5 ? wall : base;
      if (v >= 22 && v < 27) return v === 22 ? shade(base, 0.8) : v === 26 ? 0xfaf1de : wall;
      const k = (u % 8) - 3.5;
      const belly = v < 9 || v > 19 ? 2.6 : 1.4 + Math.sin(((v - 9) / 10) * Math.PI) * 1.9;
      if (v < 22 && Math.abs(k) < belly) return k < -0.6 ? 0xfaf1de : k > 1 ? base : wall;
      return null;
    };
  }
  if (look.slope || look.balcony) {
    const { width, height: h, data } = spritePixels(look.balcony ? 'city/lm-islands' : 'city/lm-hull');
    const sample = (u: number, v: number) => {
      const i = ((h - 1 - Math.floor(v * h / height)) * width + u % width) * 4;
      return (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    };
    if (!look.balcony) return (u, v) => sample(u + 83 * side, v);
    return (u, v) => {
      if (v < 5) return base;
      if (v === 22 || v === 23 || v === 28 || (v < 28 && u % 32 < 3)) return trim;
      if (v < 28 && u % 8 === 0) return wall;
      return sample(Math.floor(u * (side % 2 ? 0.58 : 1)) + 63, Math.floor(v * 0.73));
    };
  }
  if (look.view) {
    const dark = night;
    return (u, v) => {
      if (v < 5) return v === 4 ? shade(base, 1.25) : base;
      if (v >= height - 3) return trim;
      if (v < VIEW.v0 - 2 || v >= VIEW.v1 + 2) return v === VIEW.v0 - 3 ? shade(wall, 0.88) : wall;
      const edge = v < VIEW.v0 || v >= VIEW.v1 || u % VIEW.every < 2 || u < 3 || u >= length - 3;
      if (edge) return VIEW_FRAME;
      const c = farView(side, u, (v - VIEW.v0) / (VIEW.v1 - VIEW.v0), dark);
      // 유리에 비친 빛 줄
      return (u + v) % 64 < 3 && !dark ? mix(c, 0xffffff, 0.35) : c;
    };
  }
  const panel = look.panel;
  return (u, v) => {
    if (look.boards === undefined && v < 5) return v === 4 ? shade(base, 1.25) : base;
    if (v >= height - 3) return trim;
    if (v === height - 4) return shade(wall, 0.9);
    if (look.mould) {
      // 천장 몰딩(턱 두 줄)과 그림 거는 띠
      if (v >= height - 8) return v === height - 8 ? shade(trim, 0.78) : v === height - 6 ? shade(trim, 0.86) : shade(trim, 0.95);
      if (v === 61 || v === 62) return v === 61 ? shade(wall, 0.8) : trim;
    }
    if (panel !== undefined && v < 26) {
      if (v === 25) return shade(panel, 0.8);
      return u % 16 === 0 ? shade(panel, 0.9) : panel;
    }
    // 창은 벽 양끝 한 칸 안쪽에만 낸다(모서리에 걸치지 않게). 벽 장식을 적은 방은 장식과 겹치므로 내지 않는다.
    const w = u % WINDOW_EVERY;
    const whole = u - w + WINDOW_EVERY <= length - 8 && u - w >= 8;
    if (look.windows && !look.decor?.length && whole && w >= WINDOW.u0 && w < WINDOW.u1 && v >= WINDOW.v0 && v < WINDOW.v1) {
      const edge = w === WINDOW.u0 || w === WINDOW.u1 - 1 || v === WINDOW.v0 || v === WINDOW.v1 - 1;
      const bar = w === (WINDOW.u0 + WINDOW.u1) >> 1 || v === (WINDOW.v0 + WINDOW.v1) >> 1;
      if (edge || bar) return FRAME;
      return GLASS[Math.min(2, Math.floor(((v - WINDOW.v0) / (WINDOW.v1 - WINDOW.v0)) * 3))];
    }
    if (look.boards !== undefined) {
      if (v < 14) {
        // 막돌 밑단: 줄마다 어긋나게 쌓은 돌
        const row = v < 9 ? 0 : 1;
        const k = u + row * 7 + side * 5;
        const stone = Math.floor(k / 13);
        if (v === 9 || k % 13 === 0) return 0x5c564c;
        const c = [0x8f887a, 0x9b9486, 0x837c70][Math.floor(hash2(stone, row + side * 9) * 3)];
        return v === 13 || v === 8 ? shade(c, 1.14) : k % 13 === 12 ? shade(c, 0.86) : hash2(u, v) > 0.93 ? 0x76804e : c;
      }
      // 세로 널: 폭 9px, 널마다 빛깔이 조금 다르고 나뭇결과 못 자국이 있다. 가운데와 위에 가로 들보가 지난다.
      if (v >= height - 11) return v === height - 11 ? shade(base, 0.72) : v === height - 4 ? shade(base, 1.35) : shade(base, 1.08);
      if (v >= 42 && v < 48) return v === 42 ? shade(base, 0.72) : v === 47 ? shade(base, 1.4) : shade(base, 1.12);
      const board = Math.floor(u / 9);
      const k = u % 9;
      if (k === 0) return look.boards;
      const n = hash2(board, side * 17 + 3);
      const c = shade(wall, (0.9 + n * 0.2) * (night ? 0.86 : 1));
      if (k === 1) return shade(c, 1.12);
      if ((v === 38 || v === 52) && k === 4) return 0x4a3a2c;
      if (v === 41 || v === height - 12) return shade(c, 0.78);
      return hash2(board * 11 + k, v >> 3) > 0.84 ? shade(c, 0.88) : c;
    }
    if (look.brick !== undefined) {
      // 벽돌: 한 장 8×4px, 줄마다 반 장씩 어긋난다. 군데군데 빛깔이 다르다.
      const row = v >> 2;
      const k = u + (row & 1) * 4;
      if (v % 4 === 0 || k % 8 === 0) return look.brick;
      const n = hash2(k >> 3, row + side * 31);
      return n > 0.86 ? shade(wall, 1.12) : n < 0.14 ? shade(wall, 0.86) : wall;
    }
    return wall;
  };
}

const STEEL = [0x4a4f58, 0x2f3238, 0x8a909a];
const BRASS = [0xc9973f, 0x8a5e2c, 0xf0cf7a];
const CHALK = 0xe8e4d4;

/** 아치 창 안쪽인지: 폭 w, 높이 h의 네모 위쪽이 반원이다. (k, j)는 왼쪽 아래에서 잰 px, inset만큼 안쪽을 본다. */
function inArch(k: number, j: number, w: number, h: number, inset: number) {
  if (k < inset || k >= w - inset || j < inset) return false;
  const r = w / 2;
  if (j < h - r) return true;
  return Math.hypot(k + 0.5 - r, j + 0.5 - (h - r)) <= r - inset;
}

/** 액자 속 그림 한 점: 하늘과 언덕, 번호마다 빛깔이 다르고 가운데에 가는 탑이 선다. (k, j)는 그림 안 px, w·h는 그림 크기다. */
function picture(n: number, k: number, j: number, w: number, h: number): Color {
  const sky = [[0xbfe4f6, 0x8fc6ea], [0xf6c98a, 0xe58a6a], [0xcfd8f0, 0x8a94c8]][n % 3];
  const land = [0x5c8c4c, 0x7a5a4a, 0x4a6a7a][n % 3];
  const hill = h * 0.38 + Math.sin((k / w) * 5 + n) * h * 0.12;
  if (j < hill) return j < hill - 3 && hash2(k + n * 31, j) > 0.8 ? shade(land, 1.15) : land;
  if (Math.abs(k - w * 0.62) < 1 && j < h * 0.82) return 0xf3ecdb;
  if (Math.abs(k - w * 0.62) < 2 && j >= h * 0.66 && j < h * 0.74) return 0xf3ecdb;
  return mix(sky[0], sky[1], (j - hill) / (h - hill));
}

/**
 * 벽 장식 하나가 칠하는 네모와 그 안 한 점의 색(null이면 벽이 그대로 보인다). u는 벽을 따라 잰 px, v는 바닥에서 위로 잰 px다.
 * side는 벽마다 다른 수(창밖 풍경의 쪽), height는 벽 높이다.
 */
export function roomDecor(look: RoomLook, [, kind, at, n = 0]: RoomDecor, side: number, height: number): { u0: number; u1: number; v0: number; v1: number; color: (u: number, v: number) => Color | null } {
  const c = Math.round(at * 16);
  const dark = night;
  const stone = [shade(look.trim, 0.9), look.trim, shade(look.trim, 0.72)];
  const foot = look.panel === undefined ? 6 : 28;
  if (kind === 'schoolFrame') {
    // 3×3. 마지막 줄은 창 너머의 트랙과 연못, 시계탑이다.
    const { data, width } = spritePixels('city/sg-gallery');
    const x = n % 3 * 48;
    const y = Math.floor(n / 3) * 32;
    const window = n >= 6;
    const v0 = window ? 26 : 34;
    return {
      u0: c, u1: c + 48, v0, v1: v0 + 32,
      color: (u, v) => {
        const i = u - c;
        const j = v - v0;
        if (window && (i === 15 || i === 31 || j === 22)) return 0xf1e5ce;
        const k = ((y + 31 - j) * width + x + i) * 4;
        const color = (data[k] << 16) | (data[k + 1] << 8) | data[k + 2];
        return window && dark ? shade(color, 0.46) : color;
        },
      };
    }
  if (kind === 'art') {
    const [name, v0] = HANGINGS[n];
    const { width, height: h, data } = spritePixels(name);
    // 밤에는 창 유리만 어두워진다.
    const glass = dark && n === 0;
    return {
      u0: c, u1: c + width, v0, v1: Math.min(height - 1, v0 + h),
      color: (u, v) => {
        const i = ((h - 1 - (v - v0)) * width + u - c) * 4;
        if (data[i + 3] < 128) return null;
        const color = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
        return glass && data[i + 2] > data[i] + 24 ? mix(color, 0x1b2550, 0.78) : color;
      },
    };
  }
  if (kind === 'dragon') {
    const {width, height: h, data} = spritePixels('city/lm-dragon');
    // 밝은 얼음 틈 양쪽으로 같은 그림자가 이어지면 얇은 푸른 막만 남긴다.
    const shadow = (i: number) => data[i+2]-data[i+1]>43 && data[i+1]<148;
    const top = height+34;
    return {
      u0:c, u1:c+width, v0:0, v1:top,
      color:(u,v)=>{
        const x=u-c, y=Math.floor((top-v-1)*h/top);
        const i=(y*width+x)*4;
        const edge=Math.min(x,width-x-1);
        if (edge<1 || v>=height-15+edge*2 || data[i+3]<128) return null;
        const g=data[i+1];
        if (x>34 && x<width-33 && y>6 && y<h-3) {
          if (shadow(i)) return g<95?0x163b65:g<118?0x204d78:0x2e6088;
          if ((shadow(i-12)&&shadow(i+12)) || (shadow(i-width*8)&&shadow(i+width*8))) return 0x41789e;
        }
        return g<134?0x5b9ec0:g<172?0x75bbd4:g<199?0x8acfe4:g<228?0xa0d9eb:0xcceff8;
      },
    };
  }
  if (kind === 'breach') {
    const { width, height: h, data } = spritePixels('city/lm-breach');
    return {
      u0: c, u1: c + width, v0: 0, v1: h,
      color: (u, v) => {
        const i = ((h - 1 - v) * width + u - c) * 4;
        return (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      },
    };
  }
  if (kind === 'pillar') {
    return {
      u0: c - 5, u1: c + 5, v0: 0, v1: height - 3,
      color: (u, v) => {
        const k = u - (c - 5);
        const wide = v < 9 || v >= height - 12;
        if (!wide && (k < 1 || k > 8)) return null;
        if (v === 8 || v === height - 12) return stone[2];
        if (v === 7 || v === height - 11) return stone[1];
        return k < 3 ? stone[1] : k < 7 ? stone[0] : stone[2];
      },
    };
  }
  if (kind === 'window' || kind === 'view' || kind === 'arch') {
    const open = kind === 'arch';
    const view = look.windowRow === undefined ? undefined : spritePixels('city/lm-views');
    const row = (look.windowRow ?? 0)*64;
    const w = (n || 2) * 16 - (open ? 0 : 6);
    const u0 = c + (open ? 0 : 3);
    const v0 = open ? 0 : foot + 2;
    const h = (open ? height - 10 : height - 16) - v0;
    const rim = open ? 4 : 2;
    const frame = open ? stone : [FRAME, shade(FRAME, 1.3), shade(FRAME, 0.8)];
    return {
      u0: u0 - 2, u1: u0 + w + 2, v0: v0 - (open ? 0 : 3), v1: v0 + h,
      color: (u, v) => {
        const k = u - u0;
        const j = v - v0;
        // 창턱
        if (!open && j < 0) return j === -1 ? look.trim : shade(look.trim, 0.8);
        if (!inArch(k, j, w, h + (open ? 0 : 0), 0)) return null;
        if (!inArch(k, j, w, h, rim)) return open ? (k < 2 || j > h - 2 ? frame[1] : k >= w - 2 ? frame[2] : frame[0]) : frame[0];
        if (open && !inArch(k, j, w, h, rim + 2)) return 0x3a3a44;
        if (!open) {
          // 창살: 가운데 세로, 아치 아래 가로
          if (Math.abs(k + 0.5 - w / 2) < 1 || j === Math.floor(h - w / 2)) return frame[0];
          if (w > 30 && (Math.abs(k + 0.5 - w / 4) < 0.6 || Math.abs(k + 0.5 - (w * 3) / 4) < 0.6)) return frame[0];
        }
        if (view) {
          const x=(u+side*33)%view.width;
          const y=row+Math.floor((h-j-1)*64/h);
          const i=(y*view.width+x)*4;
          const rgb=(view.data[i]<<16)|(view.data[i+1]<<8)|view.data[i+2];
          return dark ? shade(rgb,.78) : rgb;
        }
        if (look.windowView === 'sea') {
          const sea = mix(0x145279, 0x77e4ea, j / h);
          return (u + v) % 23 < 2 ? mix(sea, 0xffffff, 0.5) : sea;
        }
        if ((kind === 'window' && !look.river) || look.windowView === 'sky') {
          if (dark || look.windowView === 'sky') return hash2(u, v) > 0.985 ? 0xfff3c4 : mix(0x2a3558, 0x141a36, j / h);
          const g = mix(0xdff3fb, 0x8fc6ea, j / h);
          return (u + v) % 23 < 2 ? mix(g, 0xffffff, 0.5) : g;
        }
        if (look.river) return riverView(u + side * 311, open ? j / h : 0.28 + (j / h) * 0.72, dark);
        // 아치로는 하늘이 더 보이게 풍경을 조금 내려 잡는다.
        const far = farView(side, u, open ? 0.22 + (j / h) * 0.78 : j / h, dark, look.low);
        return !open && (u + v) % 41 < 2 && !dark ? mix(far, 0xffffff, 0.35) : far;
      },
    };
  }
  if (kind === 'frame') {
    const big = n >= 3;
    const w = big ? 30 : 16;
    const h = big ? 20 : 14;
    const v0 = big ? 36 : 40;
    return {
      u0: c - w / 2, u1: c + w / 2, v0, v1: v0 + h,
      color: (u, v) => {
        const k = u - (c - w / 2);
        const j = v - v0;
        if (k < 2 || j < 2 || k >= w - 2 || j >= h - 2) return k === 0 || j === h - 1 ? BRASS[2] : k === w - 1 || j === 0 ? BRASS[1] : BRASS[0];
        return picture(n, k - 2, j - 2, w - 4, h - 4);
      },
    };
  }
  if (kind === 'clock') {
    const cv = 52;
    return {
      u0: c - 8, u1: c + 8, v0: cv - 8, v1: cv + 8,
      color: (u, v) => {
        const du = u + 0.5 - c;
        const dv = v + 0.5 - cv;
        const r = Math.hypot(du, dv);
        if (r > 8) return null;
        if (r > 6.2) return r > 7.2 ? BRASS[1] : BRASS[0];
        if ((Math.abs(du) < 1 && dv > 0 && dv < 5) || (Math.abs(dv) < 1 && du > 0 && du < 4)) return 0x3a3028;
        if (r > 4.6 && (Math.abs(du) < 1 || Math.abs(dv) < 1)) return 0x6b5a48;
        return 0xfaf5e8;
      },
    };
  }
  if (kind === 'dial') {
    // 시계탑 안에서 본 큰 시계판: 우윳빛 유리로 밖의 빛이 들고 숫자 자리와 바늘은 뒤집혀 비친다.
    const cv = 55;
    const R = 19;
    return {
      u0: c - R - 1, u1: c + R + 1, v0: cv - R, v1: cv + R + 1,
      color: (u, v) => {
        const du = u + 0.5 - c;
        const dv = v + 0.5 - cv;
        const r = Math.hypot(du, dv);
        if (r > R) return null;
        if (r > R - 3) return r > R - 1 ? BRASS[1] : r > R - 2 ? BRASS[2] : BRASS[0];
        if (Math.abs(du) < 0.8 || Math.abs(dv) < 0.8 || Math.abs(r - 9) < 0.6) return shade(BRASS[1], 0.7);
        const a = (Math.atan2(dv, du) / (Math.PI / 6) + 12.5) % 1;
        if (r > R - 6 && Math.abs(a - 0.5) < 0.16) return 0x6b5038;
        const glow = 1 - r / R;
        return dark ? mix(0xe8b25a, 0xfff0b8, glow) : mix(0xcfe6ee, 0xfffbe8, glow);
      },
    };
  }
  if (kind === 'lamp') {
    const cv = 46;
    return {
      u0: c - 12, u1: c + 12, v0: 30, v1: 60,
      color: (u, v) => {
        const du = u + 0.5 - c;
        const j = v - cv;
        if (Math.abs(du) < 1 && j >= -6 && j < 0) return BRASS[1];
        if (j === -7 && Math.abs(du) < 2.5) return BRASS[0];
        if (j >= 0 && j < 7 && Math.abs(du) <= 2 + (6 - j) * 0.45) return j === 6 ? BRASS[0] : j < 2 ? 0xfff6c8 : 0xffe08a;
        const r = Math.hypot(du, (j - 3) * 1.1);
        return r < 12 ? mix(look.wall, 0xffe9a8, (1 - r / 12) * 0.75) : null;
      },
    };
  }
  if (kind === 'neon') {
    // 네온 그림: 어두운 판 없이 벽에 바로 단 빛나는 줄. 둘레 벽이 그 빛으로 물든다.
    const tube = [0xff4fb8, 0x5ff0ff, 0xffe45a, 0x7dff8a, 0xff8a4a, 0xb48aff][n % 6];
    const cv = 46;
    const dist = (du: number, dv: number): number => {
      const shape = n % 6;
      if (shape === 2) return Math.abs(Math.hypot(du, dv) - 7);
      if (shape === 3) return Math.min(Math.abs(dv + 6) + Math.max(0, Math.abs(du) - 8), Math.abs(Math.abs(du) * 1.6 + dv - 7) * 0.6 + Math.max(0, -dv - 6));
      if (shape === 1) {
        // 번개: 꺾인 세 토막
        const seg = (ax: number, ay: number, bx: number, by: number) => {
          const t = Math.max(0, Math.min(1, ((du - ax) * (bx - ax) + (dv - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
          return Math.hypot(du - ax - (bx - ax) * t, dv - ay - (by - ay) * t);
        };
        return Math.min(seg(2, 9, -3, 0), seg(-3, 0, 3, 0), seg(3, 0, -2, -9));
      }
      if (shape === 4) {
        // 하트
        const x = Math.abs(du) / 7;
        const y = dv / 7 + 0.2;
        return Math.abs((x * x + y * y - 1) ** 3 - x * x * y * y * y) < 0.25 ? 0 : 3;
      }
      if (shape === 5) return Math.abs(dv - Math.sin(du / 2.2) * 4) + Math.max(0, Math.abs(du) - 10);
      // 별: 다섯 갈래
      const a = Math.atan2(du, dv);
      const r = Math.hypot(du, dv);
      const edge = 4.2 + 4.2 * Math.abs(Math.cos(a * 2.5)) ** 1.6;
      return Math.abs(r - edge);
    };
    return {
      u0: c - 16, u1: c + 16, v0: cv - 16, v1: cv + 16,
      color: (u, v) => {
        const d = dist(u + 0.5 - c, v + 0.5 - cv);
        if (d < 0.8) return mix(tube, 0xffffff, 0.55);
        if (d < 1.7) return tube;
        const r = Math.hypot(u + 0.5 - c, v + 0.5 - cv);
        return r < 16 ? mix(look.wall, tube, (1 - r / 16) * 0.38) : null;
      },
    };
  }
  if (kind === 'drape') {
    // 묶어 둔 긴 커튼: 위에 금빛 봉과 주름 단, 양쪽으로 걷어 묶은 천
    const w = (n || 3) * 16;
    const cloth = look.panel ?? 0xa8473c;
    return {
      u0: c, u1: c + w, v0: 6, v1: height - 6,
      color: (u, v) => {
        const k = u - c;
        const top = height - 6;
        if (v >= top - 2) return BRASS[v === top - 1 ? 2 : 0];
        if (v >= top - 9) return (k + (v & 1)) % 6 < 3 ? cloth : shade(cloth, 0.82);
        const side = Math.min(k, w - 1 - k);
        // 묶은 자리(v 30) 위로는 넓고 아래로는 좁다
        const reach = v > 30 ? 6 + ((v - 30) / (top - 39)) * (w * 0.32) : 7 - Math.abs(v - 18) * 0.12;
        if (side > reach) return null;
        if (v === 30 || v === 31) return BRASS[0];
        return side % 4 < 2 ? cloth : shade(cloth, 0.8);
      },
    };
  }
  if (kind === 'banner') {
    const cloth = [0xa8473c, 0x4f7a5e, 0x4f6a92][n % 3];
    return {
      u0: c - 6, u1: c + 6, v0: 30, v1: 60,
      color: (u, v) => {
        const k = u - (c - 6);
        if (v >= 58) return BRASS[v === 59 ? 2 : 1];
        if (k < 1 || k > 10) return null;
        const mid = Math.abs(k - 5.5);
        if (v < 36 && v - 30 < mid) return null;
        if (k === 1 || k === 10) return BRASS[0];
        return Math.abs(v - 47) + mid < 4 ? BRASS[2] : k < 5 ? cloth : shade(cloth, 0.9);
      },
    };
  }
  if (kind === 'wheel') {
    const cv = 44;
    const to = c + n * 16;
    return {
      u0: Math.min(c - 19, to), u1: Math.max(c + 19, to), v0: 5, v1: cv + 19,
      color: (u, v) => {
        const du = u + 0.5 - c;
        const dv = v + 0.5 - cv;
        const r = Math.hypot(du, dv);
        if (r <= 18) {
          if (r > 15.5) return 0xb4452f;
          if (r > 13.5) return STEEL[1];
          if (r < 2) return STEEL[1];
          if (r < 5) return BRASS[0];
          const a = Math.atan2(dv, du);
          if (Math.abs(Math.sin(a * 3)) * r < 1.6) return STEEL[2];
        }
        // 바퀴 위아래로 줄 두 가닥, 아래로 받침 기둥
        if ((u - c) * Math.sign(n) > 0 && (u - to) * Math.sign(n) < 0 && (Math.abs(dv - 17) < 1 || Math.abs(dv + 17) < 1)) return 0x33333a;
        if (r > 18 && Math.abs(du) < 3 && dv < 0) return Math.abs(du) < 1 ? STEEL[2] : STEEL[0];
        if (v < 10 && Math.abs(du) < 7) return STEEL[0];
        return null;
      },
    };
  }
  if (kind === 'map' || kind === 'menu') {
    const w = 32;
    const h = 22;
    const v0 = 34;
    return {
      u0: c - w / 2, u1: c + w / 2, v0, v1: v0 + h,
      color: (u, v) => {
        const k = u - (c - w / 2);
        const j = v - v0;
        if (k < 2 || j < 2 || k >= w - 2 || j >= h - 2) return k === 0 || j === h - 1 ? shade(look.base, 1.5) : look.base;
        if (kind === 'map') {
          // 산과 오르는 줄, 정류장 점 셋
          const hill = 3 + (k / w) * 11 + Math.sin(k / 3) * 1.2;
          const line = 4 + (k / w) * 13;
          for (const stop of [6, 16, 26]) if (Math.hypot(k - stop, j - (4 + (stop / w) * 13)) < 1.6) return 0xb4452f;
          if (Math.abs(j - line) < 0.6) return 0x3a3a44;
          return j < hill ? (hash2(k, j) > 0.8 ? 0x6fa05e : 0x5c8c4c) : 0xf1e6c8;
        }
        // 잔 그림 셋과 그 아래 점 줄(글자 없음)
        const slot = Math.floor((k - 3) / 9);
        const a = (k - 3) % 9;
        if (slot >= 0 && slot < 3) {
          if (j >= 11 && j < 16 && a >= 1 && a < 6) return j === 15 || a === 1 || a === 5 || j === 11 ? CHALK : [0xf2c26a, 0xc98e6c, 0x9db09a][slot];
          if (j >= 12 && j < 15 && a === 6) return CHALK;
          if (j === 7 && a >= 1 && a < 7 && a % 2 === 1) return CHALK;
          if (j === 4 && a >= 1 && a < 5 && a % 2 === 1) return 0xf2c26a;
        }
        return 0x2f3b36;
      },
    };
  }
  if (kind === 'oars') {
    // 엇갈려 건 노 두 자루: 자루는 나무, 넓적한 날은 흰색에 붉은 띠
    const cv = 47;
    return {
      u0: c - 14, u1: c + 14, v0: cv - 12, v1: cv + 12,
      color: (u, v) => {
        const du = u + 0.5 - c;
        const dv = v + 0.5 - cv;
        for (const s of [1, -1]) {
          // 노 하나는 (-13, -9)에서 (13, 9)로, 다른 하나는 거울
          const along = (du * 13 * s + dv * 9) / Math.hypot(13, 9);
          const off = Math.abs((du * 9 * s - dv * 13) / Math.hypot(13, 9));
          if (Math.abs(along) > 15.5) continue;
          if (along > 7) {
            if (off < 2.6) return along > 12 && along < 14 ? 0xb4452f : off > 1.8 ? 0xd8d2c4 : 0xf6f1e3;
          } else if (off < 0.9) return along < -13 ? BRASS[1] : 0x9a6a42;
        }
        return null;
      },
    };
  }
  if (kind === 'ring') {
    // 구명 튜브: 붉은 띠 넷
    const cv = 48;
    return {
      u0: c - 8, u1: c + 8, v0: cv - 8, v1: cv + 8,
      color: (u, v) => {
        const du = u + 0.5 - c;
        const dv = v + 0.5 - cv;
        const r = Math.hypot(du, dv);
        if (r > 7.6 || r < 3.2) return null;
        if (r > 6.8 || r < 3.9) return 0x8a8478;
        return Math.abs(Math.abs(du) - Math.abs(dv)) < 2.2 ? 0xc8483a : dv > 0 ? 0xffffff : 0xece6da;
      },
    };
  }
  if (kind === 'flags') {
    // 늘어진 줄에 매단 세모 깃발
    const w = (n || 3) * 16;
    const top = height - 14;
    return {
      u0: c, u1: c + w, v0: top - 12, v1: top + 1,
      color: (u, v) => {
        const k = u - c;
        const line = top - Math.round(Math.sin((k / w) * Math.PI) * 4);
        if (v === line) return 0x6b5a48;
        const a = k % 8;
        const j = line - 1 - v;
        if (j < 0 || j > 5 || Math.abs(a - 3.5) > 3.5 - j * 0.6) return null;
        const cloth = [0xc8483a, 0xf2c53a, 0x4f8fb8, 0xf6f1e3][Math.floor(k / 8) % 4];
        return a < 3.5 ? cloth : shade(cloth, 0.88);
      },
    };
  }
  if (kind === 'fish') {
    // 나무판에 건 물고기
    const w = 22;
    const h = 12;
    const v0 = 42;
    return {
      u0: c - w / 2, u1: c + w / 2, v0, v1: v0 + h,
      color: (u, v) => {
        const k = u - (c - w / 2);
        const j = v - v0;
        const du = (k + 0.5 - w / 2) / (w / 2);
        const dv = (j + 0.5 - h / 2) / (h / 2);
        if (du * du + dv * dv > 1) return null;
        if (du * du + dv * dv > 0.8) return shade(look.base, 1.2);
        // 몸통(타원)과 꼬리(세모)
        const bx = (k - 9.5) / 6;
        const by = (j - 5.5) / 2.6;
        if (bx * bx + by * by < 1) return k === 13 && j === 6 ? 0x2a2a30 : j > 5 ? 0x7fa8c0 : 0xdfe8ea;
        if (k >= 2 && k < 5 && Math.abs(j - 5.5) < (5 - k) * 1.1 + 0.6) return 0x7fa8c0;
        return shade(look.base, 1.75);
      },
    };
  }
  if (kind === 'sash') {
    // 살림집 창: 흰 틀의 네모 창에 창살, 양옆으로 걷은 커튼(벽과 자리마다 색이 다름), 아래 창턱
    const w = (n || 2) * 16 - 8;
    const u0 = c + 4;
    const v0 = foot + 4;
    const h = height - 18 - v0;
    const cloth = [0xc98a86, 0x8fb09a, 0xd9b45c, 0x8fa3c8, 0xe6dcc8][Math.floor(hash2(c + side * 31, 5) * 5)];
    return {
      u0: u0 - 4, u1: u0 + w + 4, v0: v0 - 3, v1: v0 + h + 4,
      color: (u, v) => {
        const k = u - u0;
        const j = v - v0;
        // 커튼 봉
        if (j >= h + 1) return j === h + 2 && k >= -4 && k < w + 4 ? BRASS[1] : null;
        if (j < 0) return k < -2 || k >= w + 2 ? null : j === -1 ? look.trim : shade(look.trim, 0.78);
        // 커튼: 위는 넓고 아래로 갈수록 묶여 좁아진다
        const drape = 3 + Math.max(0, (j - h * 0.35) / (h * 0.65)) * (w * 0.2);
        const fold = (q: number) => (q % 3 === 0 ? shade(cloth, 0.86) : cloth);
        if (k < drape - 4 + 4 && k >= -4 && k < drape) return fold(k + 4);
        if (k >= w - drape && k < w + 4) return fold(w + 3 - k);
        if (k < 0 || k >= w) return null;
        if (k < 2 || k >= w - 2 || j < 2 || j >= h - 2) return 0xfaf7ee;
        if (Math.abs(k + 0.5 - w / 2) < 1 || j === Math.floor(h / 2)) return 0xf0ece0;
        if (dark) return hash2(u, v) > 0.985 ? 0xfff3c4 : mix(0x2a3558, 0x141a36, j / h);
        // 낮: 하늘 아래로 이웃집 지붕과 나무 머리가 조금 보인다
        const roof = 4 + Math.sin((u + side * 40) / 7) * 2 + (hash2(Math.floor((u + side * 17) / 9), side) > 0.5 ? 3 : 0);
        if (j < roof) return hash2(Math.floor((u + side * 17) / 9), side + 3) > 0.55 ? 0xb5604a : 0x5c8c4c;
        const g = mix(0xdff3fb, 0x8fc6ea, j / h);
        return (u + v) % 23 < 2 ? mix(g, 0xffffff, 0.5) : g;
      },
    };
  }
  if (kind === 'door') {
    // 닫힌 안쪽 문: 나무 문(0)이거나 작은 창이 난 흰 문(1)
    const wood = n === 1 ? 0xf2efe6 : shade(look.base, 1.5);
    const dim = shade(wood, 0.82);
    return {
      u0: c - 2, u1: c + 18, v0: 0, v1: 56,
      color: (u, v) => {
        const k = u - c;
        if (k < 0 || k >= 16 || v >= 54) return shade(look.base, 1.15);
        if (v < 2) return dim;
        if (k === 12 && v >= 24 && v < 27) return BRASS[2];
        if (n === 1 && k >= 4 && k < 12 && v >= 36 && v < 48) return k === 4 || k === 11 || v === 36 || v === 47 ? dim : dark ? 0x2a3558 : 0xbfe0ee;
        const inPanel = (a: number, b: number) => k >= 3 && k < 13 && v >= a && v < b;
        if (inPanel(6, 22) || inPanel(30, 50)) return (k === 3 || k === 12 || v === 6 || v === 21 || v === 30 || v === 49) ? dim : shade(wood, 0.94);
        return wood;
      },
    };
  }
  if (kind === 'shoji') {
    // 창호지 미닫이: 짙은 나무 틀에 한지와 가는 살. 아래는 나무 판
    const w = (n || 2) * 16;
    const frame = shade(look.base, 0.9);
    return {
      u0: c, u1: c + w, v0: 0, v1: 58,
      color: (u, v) => {
        const k = u - c;
        if (v < 5) return frame;
        if (k < 2 || k >= w - 2 || v >= 56 || Math.abs(k % 16) < 1 && k > 0) return frame;
        if (v < 16) return v === 15 ? frame : shade(look.base, 1.25);
        if (k % 4 === 0 || (v - 16) % 8 === 0) return shade(look.base, 1.5);
        return dark ? 0xf2d79a : 0xf7f1dc;
      },
    };
  }
  if (kind === 'dart') {
    // 다트판: 검은 테, 크림색과 검은 칸, 붉고 푸른 띠, 가운데 붉은 점
    const cv = 50;
    return {
      u0: c - 9, u1: c + 9, v0: cv - 9, v1: cv + 9,
      color: (u, v) => {
        const du = u + 0.5 - c;
        const dv = v + 0.5 - cv;
        const r = Math.hypot(du, dv);
        if (r > 8.6) return null;
        if (r > 7.4) return 0x3a2a1e;
        if (r < 1.3) return 0xc8483a;
        const wedge = Math.floor(((Math.atan2(dv, du) + Math.PI) / (Math.PI * 2)) * 8 + 0.5) % 2 === 0;
        if (r > 6.2 || (r > 3.2 && r < 4.2)) return wedge ? 0xc8483a : 0x4f8a5e;
        return wedge ? 0xf2e6c4 : 0x3a3a3a;
      },
    };
  }
  if (kind === 'beam') {
    // 굵은 기둥과 위쪽 들보를 받치는 버팀목 둘
    return {
      u0: c - 14, u1: c + 14, v0: 0, v1: height - 11,
      color: (u, v) => {
        const k = u - c;
        const wood = shade(look.base, 1.12);
        if (Math.abs(k) <= 3) return k === -3 ? shade(wood, 1.3) : k === 3 ? shade(wood, 0.68) : v < 5 ? 0x8f887a : hash2(k + side * 7, v >> 2) > 0.85 ? shade(wood, 0.86) : wood;
        const up = height - 11 - v;
        const arm = Math.abs(k) - 3 + up;
        if (up > 0 && up < 13 && arm >= 10 && arm < 14) return arm === 13 ? shade(wood, k < 0 ? 1.25 : 0.8) : arm === 10 ? shade(wood, 0.72) : wood;
        return null;
      },
    };
  }
  if (kind === 'pane') {
    // 헛간 창: 흰 나무 틀, 십자 창살, 밖은 하늘과 풀밭
    const w = (n || 2) * 16 - 8;
    const u0 = c + 4;
    const v0 = 20;
    const h = 20;
    return {
      u0: u0 - 2, u1: u0 + w + 2, v0: v0 - 2, v1: v0 + h + 2,
      color: (u, v) => {
        const k = u - u0;
        const j = v - v0;
        if (j < 0) return j === -1 ? 0xe2d3b0 : 0x8a7452;
        if (k < 1 || k >= w - 1 || j >= h - 1) return k === -2 || j === h + 1 ? 0x8a7452 : k >= w ? 0xb9a57e : 0xe2d3b0;
        if (Math.abs(k + 0.5 - w / 2) < 1 || j === h >> 1) return 0xcdbb94;
        if (dark) return hash2(u, v) > 0.98 ? 0xfff3c4 : mix(0x2a3558, 0x18203f, j / h);
        const grass = 5 + Math.sin((u + side * 40) / 6) * 1.5;
        if (j < grass) return SNOW ? (hash2(u >> 1, v) > 0.6 ? 0xffffff : 0xdce8f3) : hash2(u >> 1, v) > 0.6 ? 0x86ad58 : 0x739a4b;
        return (u + v) % 17 < 2 ? 0xffffff : mix(0xf4f6e2, 0xa9d5ec, j / h);
      },
    };
  }
  if (kind === 'tack') {
    // 나무 걸이에 건 밧줄 다발, 굴레, 말굽
    return {
      u0: c - 18, u1: c + 18, v0: 22, v1: 42,
      color: (u, v) => {
        const k = u - c;
        if (v >= 39) return v === 41 ? shade(look.base, 1.5) : shade(look.base, 1.1);
        const coil = Math.hypot((k + 11) * 1.25, v - 31);
        if (coil < 7 && coil > 3) return coil > 6 || coil < 4 ? 0x9a7c4a : 0xd9bf86;
        const strap = Math.hypot((k - 1) * 1.5, v - 31);
        if (strap < 7.4 && strap > 5.6) return v < 27 ? 0xc9973f : 0x7a3f26;
        const shoe = Math.hypot(k - 12, v - 33);
        if (shoe < 5 && shoe > 2.6 && !(v < 31 && Math.abs(k - 12) < 2)) return shoe > 4.2 ? 0x565b62 : 0x8a909a;
        return null;
      },
    };
  }
  if (kind === 'post') {
    return {
      u0: c - 3, u1: c + 3, v0: 0, v1: height - 3,
      color: (u) => (u - c < -2 ? shade(look.base, 1.3) : u - c > 1 ? shade(look.base, 0.8) : look.base),
    };
  }
  if (kind === 'shelf') {
    const w = (n || 2) * 16 - 6;
    const u0 = c + 3;
    return {
      u0, u1: u0 + w, v0: 34, v1: 60,
      color: (u, v) => {
        const k = u - u0;
        const row = v < 47 ? 36 : 49;
        if (v === row || v === row - 1) return v === row ? shade(look.base, 1.4) : look.base;
        if ((k === 1 || k === w - 2) && v < row && v >= row - 4) return look.base;
        const slot = Math.floor(k / 5);
        const a = k % 5;
        const tall = 3 + Math.floor(hash2(slot + side * 13, row) * 6);
        const j = v - row - 1;
        if (a === 0 || j < 0 || j >= tall || hash2(slot, row + side) < 0.12) return null;
        const jar = [0xe9dfc8, 0xc98e6c, 0x9db09a, 0xf2c26a, 0x8fa3b8, 0xf6f1e3][Math.floor(hash2(slot * 7 + side, row * 3) * 6)];
        return j === tall - 1 ? shade(jar, 0.7) : a === 1 ? shade(jar, 1.1) : jar;
      },
    };
  }
  if (kind === 'chalk' || kind === 'cork') {
    // 칠판과 알림판: 나무 틀, 아래에 받침. 칠판은 분필 선과 도형, 알림판은 색종이
    const w = (n || 4) * 16 - 4;
    const u0 = c + 2;
    const v0 = 28;
    const h = 30;
    const wood = shade(look.base, 1.45);
    return {
      u0, u1: u0 + w, v0: v0 - 2, v1: v0 + h,
      color: (u, v) => {
        const k = u - u0;
        const j = v - v0;
        if (j < 0) return kind === 'chalk' ? (j === -1 ? wood : shade(wood, 0.75)) : null;
        if (k < 2 || k >= w - 2 || j < 2 || j >= h - 2) return k === 0 || j === h - 1 ? shade(wood, 1.15) : wood;
        if (kind === 'cork') {
          const slot = Math.floor((k - 3) / 9);
          const a = (k - 3) % 9;
          const row = j < 14 ? 0 : 1;
          const b = j - (row ? 15 : 4);
          const pick = hash2(slot * 5 + side * 7 + c, row * 11);
          if (k >= 3 && a >= 1 && a < 7 && b >= 0 && b < 9 - Math.floor(pick * 3)) {
            const paper = [0xfaf5e8, 0xf6d86a, 0xf2a9a0, 0xa9d3c0, 0xa9c4e6, 0xfaf5e8][Math.floor(pick * 6)];
            if (b === 8 - Math.floor(pick * 3) - 0 && a === 3) return 0xc8483a;
            return b % 3 === 1 && a > 1 && a < 6 ? shade(paper, 0.86) : paper;
          }
          return hash2(u, v) > 0.8 ? 0xc79a64 : 0xbd8f5a;
        }
        const board = hash2(u >> 1, v >> 1) > 0.9 ? 0x3f6a52 : 0x376149;
        // 분필 선: 물결 줄 셋, 세모, 동그라미(글자 없음)
        if (k > 5 && k < w * 0.55 && (j === 22 || j === 17 || j === 12) && hash2(k, j) > 0.25 && k % 7 !== 0) return CHALK;
        const tx = k - w * 0.72;
        const ty = j - 8;
        if (ty >= 0 && ty < 9 && (ty === 0 || Math.abs(Math.abs(tx) - (9 - ty) * 0.6) < 0.6)) return Math.abs(tx) <= 5.6 ? 0xf6d86a : board;
        const r = Math.hypot(k - w * 0.72, j - 22);
        if (Math.abs(r - 3.5) < 0.6) return 0xf2a9a0;
        return board;
      },
    };
  }
  if (kind === 'hoop') {
    // 농구 골대: 흰 판과 붉은 네모, 주황 테, 흰 그물
    return {
      u0: c - 11, u1: c + 11, v0: 30, v1: 64,
      color: (u, v) => {
        const k = u - (c - 11);
        const j = v - 30;
        if (j >= 16) {
          const b = j - 16;
          if (k < 0 || k >= 22 || b >= 18) return null;
          if (b === 0 || b === 17 || k === 0 || k === 21) return 0x8a8f96;
          if (k >= 7 && k < 15 && b >= 2 && b < 9 && (k === 7 || k === 14 || b === 2 || b === 8)) return 0xc8483a;
          return 0xf7f5ee;
        }
        // 테와 그물
        if (j >= 13 && k >= 5 && k < 17) return 0xe07a30;
        const inset = (13 - j) * 0.28;
        if (j >= 3 && k >= 5 + inset && k < 17 - inset) return (k + j) % 3 === 0 || (k - j + 30) % 3 === 0 ? 0xf2efe6 : null;
        return null;
      },
    };
  }
  if (kind === 'bars') {
    // 벽에 붙은 나무 사다리 틀
    const w = (n || 2) * 16 - 2;
    const u0 = c + 1;
    return {
      u0, u1: u0 + w, v0: 6, v1: 60,
      color: (u, v) => {
        const k = u - u0;
        if (k % 15 < 2) return k % 15 === 0 ? 0xc79a64 : 0x9a6a42;
        return (v - 6) % 5 === 0 ? 0xd8b47c : (v - 6) % 5 === 4 ? 0x9a7a4c : null;
      },
    };
  }
  if (kind === 'canvas') {
    // 미술관의 큰 액자(2026-12-25): n번째 그림(galleryArt.ts, 1부터)을 넣는다. 위에 놋쇠 그림 등, 아래에 글자 없는 이름판. 등 빛은 액자 위 벽에만 옅게 둔다.
    const art = GALLERY_ART[Math.max(1, n) - 1];
    const cells = Array.from(art.cells, (ch) => art.colors[parseInt(ch, 36)]);
    const big = art.w > 40;
    const w = art.w + 6;
    const h = art.h + 6;
    const u0 = c - w / 2;
    const v0 = big ? 30 : 33;
    const rim = big ? BRASS : [0x4a3526, 0x2f2018, 0x6b4c36];
    const reach = Math.round(w * 0.3);
    return {
      u0: u0 - 1, u1: u0 + w + 1, v0: v0 - 6, v1: v0 + h + 6,
      color: (u, v) => {
        const k = u - u0;
        const j = v - v0;
        const mid = Math.abs(k + 0.5 - w / 2);
        if (k >= 0 && k < w && j >= 0 && j < h) {
          if (k < 2 || j < 2 || k >= w - 2 || j >= h - 2) return k === 0 || j === h - 1 ? rim[2] : k === w - 1 || j === 0 ? rim[1] : rim[0];
          // 그림 둘레의 흰 속지 한 줄
          if (k < 3 || j < 3 || k >= w - 3 || j >= h - 3) return 0xfdfcf8;
          return cells[(art.h - 1 - (j - 3)) * art.w + (k - 3)];
        }
        if (j === -1 && k >= 1 && k < w) return shade(look.wall, 0.9);
        if (j >= -6 && j < -3 && mid < 4) return j === -4 ? BRASS[2] : BRASS[0];
        if (j === h + 3 || j === h + 4) return mid < reach ? (j === h + 4 ? BRASS[2] : BRASS[1]) : null;
        if (j >= h && j < h + 3) return mid < 1 ? BRASS[1] : mid < reach ? mix(look.wall, 0xffe2a0, 0.45) : null;
        return null;
      },
    };
  }
  if (kind === 'screen') {
    // 극장 스크린(2026-12-25): 어두운 틀 안의 밝은 막. 가운데가 가장 밝고 가장자리로 갈수록 푸르스름하다(구운 그림이라 매 프레임 그리지 않는다).
    const w = (n || 8) * 16;
    const v0 = 12;
    const v1 = height - 16;
    return {
      u0: c, u1: c + w, v0: v0 - 6, v1,
      color: (u, v) => {
        const k = u - c;
        const j = v - v0;
        // 막 아래 벽에 번진 빛
        if (j < 0) return k > 6 && k < w - 6 ? mix(look.panel ?? look.wall, 0xdfe8ff, (6 + j) * 0.035) : null;
        if (k < 2 || k >= w - 2 || j < 2 || v >= v1 - 2) return 0x17121c;
        const r = Math.hypot((k + 0.5 - w / 2) / (w / 2), (j - (v1 - v0) / 2) / ((v1 - v0) / 2) * 0.8);
        return mix(0xffffff, 0xcfdcf6, Math.min(1, Math.round(r * 4) / 4));
      },
    };
  }
  if (kind === 'tallwin') {
    // 전시실의 높은 창(2026-12-25): 커튼 없이 흰 틀과 가는 창살, 위쪽 삼분의 일은 흰 블라인드
    const w = (n || 2) * 16 - 8;
    const u0 = c + 4;
    const v0 = foot + 2;
    const h = height - 9 - v0;
    return {
      u0: u0 - 2, u1: u0 + w + 2, v0: v0 - 2, v1: v0 + h,
      color: (u, v) => {
        const k = u - u0;
        const j = v - v0;
        if (j < 0) return j === -1 ? look.trim : shade(look.trim, 0.8);
        if (k < 0 || k >= w) return null;
        if (k < 2 || k >= w - 2 || j < 2 || j >= h - 2) return 0xffffff;
        if (j >= h * 0.68) return (h - j) % 3 === 0 ? 0xdedbd2 : 0xf6f4ee;
        if ((k - 1) % 13 === 0) return 0xf0eee8;
        if (dark) return hash2(u, v) > 0.985 ? 0xfff3c4 : mix(0x2a3558, 0x141a36, j / h);
        const g = mix(0xe6f5fb, 0x9fcfee, j / h);
        return (u + v) % 23 < 2 ? mix(g, 0xffffff, 0.5) : g;
      },
    };
  }
  if (kind === 'curtain') {
    // 무대 막: 위는 금빛 술이 달린 가로 막, 양옆은 묶은 붉은 막
    const w = (n || 4) * 16;
    const cloth = 0xa8372e;
    return {
      u0: c, u1: c + w, v0: 6, v1: height - 3,
      color: (u, v) => {
        const k = u - c;
        const top = height - 3 - v;
        if (top < 12) return top === 11 ? BRASS[0] : (k + Math.floor(top / 3)) % 6 < 3 ? cloth : shade(cloth, 0.84);
        const side_ = Math.min(k, w - 1 - k);
        const wide = 12 - Math.min(6, Math.abs(v - 30) * 0.25);
        if (side_ < wide) return v > 28 && v < 32 ? BRASS[0] : side_ % 4 === 0 ? shade(cloth, 0.78) : cloth;
        return null;
      },
    };
  }
  // paint: 그 구간만 다른 벽(아래 판과 타일 벽)
  const alt = look.alt ?? { wall: look.wall, panel: look.panel ?? look.base };
  const u0 = c;
  const u1 = c + (n || 2) * 16;
  return {
    u0, u1, v0: 0, v1: height - 3,
    color: (u, v) => {
      if (v < 5) return v === 4 ? shade(look.base, 1.25) : look.base;
      if (u < u0 + 2 || u >= u1 - 2) return VIEW_FRAME;
      if (v < 26) return v === 25 ? shade(alt.panel, 0.8) : (u - u0) % 16 === 0 ? shade(alt.panel, 0.9) : alt.panel;
      if (v === 61) return shade(alt.wall, 0.8);
      return (u - u0) % 8 === 0 || v % 8 === 2 ? shade(alt.wall, 0.94) : alt.wall;
    },
  };
}
