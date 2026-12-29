import { ORCHARDIST } from './orchardPlan';
import type { SpriteName } from '../art/sprites';
import { RANCH_KEEPER } from './ranchPlan';
import { ROOM_AT } from './cityRooms';
import type { MapId } from './maps';
import type { NpcSpec } from './npcs';
import { KEEPERS } from './stalls';
import { TAVERN_KEEPER, TAVERN_STAND } from './rooms/town';

/**
 * 자료로 세우는 NPC(2026-12-24 언덕 맵, 2026-12-25 건물 안 방과 한 맵에 여럿). 자기 일터 가까이에 서서 말을 걸면 돌아본다.
 * 이름, 성격 카드, 화제, 고정 대사, 좋아하는 선물, 설 수 있는 맵은 모두 DB에 있다(content_npcs 표와 content_* 표, SQL 20261225200000_hill_npcs.sql).
 * 화면에는 자리와 그림만 있다. DB 글을 받기 전이거나 content_npcs에서 끄면 이름표 없이 서 있기만 하고 말을 걸 수 없다(net/npcContent.ts).
 *
 * 다음 NPC를 넣을 때:
 *   1. DB: content_npcs 한 줄(maps에 서는 맵, place에 장소 이름), content_npc_cards, content_npc_topics, content_lines, content_gift_prefs.
 *      언덕 방식 맵이면 그 칸의 map_closed_rows를 '1'로. 건물 안 방은 금지 칸 표가 없어 넣지 않는다.
 *   2. 그림: public/sprites/npc/<id>.png(110×40, 22×40 다섯 장: 0·1 서기, 2·3·4 짧은 동작), public/sprites/npc-talk/<id>.webp(720×1300)와 표정 조각 public/sprites/npc-talk/mood/<id>.webp(npcPortrait.ts). sprites.ts NAMES에 'npc/<id>'.
 *      표정 시트 둘째 칸이 흐뭇한 얼굴이면 net/npcRomance.ts PLEASED에 id를 더한다.
 *   3. 아래에 한 줄. 맵 위는 spot(맵 칸), 방 안은 room(방 안쪽 (0, 0)부터 센 칸).
 * 고르는 것(more):
 *   - stand: 계산대나 창구 뒤에 선 사람은 손님이 서는 칸을 적는다. 멀리서 누르면 그 칸으로 걸어가 말을 건다. 말은 계산대 너머 네 칸 안이면 걸린다.
 *   - rise·over: 벤치에 앉은 사람. 그림(앉은 모습)을 앉는 면 높이만큼 올리고, 벤치가 차지한 칸들보다 앞에 그린다.
 *   - opens·workLabel: 가게를 여는 사람. 대화창에 그 이름의 단추가 생긴다(GameScene.openNpcWindow).
 *     음식을 파는 가게의 주인은 stalls.ts KEEPERS에 적으면 저절로 붙는다.
 *   - roam·pace: 가끔 걸어가는 근처 칸(2026-12-26). roam은 가서 머무는 칸(네 방향에서 가려지지 않는 칸만), pace는 다녀오기만 하는 칸이다.
 *     이것이 있는 사람의 자리는 지나갈 수 있고 블록만 놓지 못한다(map.ts). 가게를 지키는 사람은 한두 칸만 적는다.
 * 자리는 네 방향에서 가려지지 않고 길과 계단 앞을 막지 않는 칸으로 고른다. NPC 칸은 지나갈 수 없다(map.ts).
 */
type More = Pick<NpcSpec, 'stand' | 'rise' | 'over' | 'opens' | 'workLabel' | 'wide' | 'roam' | 'pace'>;

const spot = (id: string, x: number, y: number, face: NpcSpec['face'], frames: readonly number[], frameMs: number, more: More = {}): NpcSpec => ({
  id, name: '', x, y, face, row: 0, sheet: `npc/${id}` as SpriteName, action: { frames, frameMs },
  ...(KEEPERS[id] && { opens: `stall-${KEEPERS[id]}` as const, workLabel: '차림표' }),
  ...more,
});

/** 방 안: 칸을 방 안쪽 (0, 0)부터 센다(cityRooms.ts ROOM_AT) */
const room = (id: string, x: number, y: number, face: NpcSpec['face'], frames: readonly number[], frameMs: number, more: More = {}): NpcSpec =>
  spot(id, ROOM_AT + x, ROOM_AT + y, face, frames, frameMs, { ...more, stand: more.stand && { x: ROOM_AT + more.stand.x, y: ROOM_AT + more.stand.y } });

const WIDE = { wide: true } as const;

export const HILL_NPCS: Partial<Record<MapId, readonly NpcSpec[]>> = {
  ranch: [spot('rancher', ...RANCH_KEEPER, '+x', [2, 3, 4, 3], 240, { opens: 'ranch-care', workLabel: '목장' })],
  orchard: [spot('orchardist', ORCHARDIST.x, ORCHARDIST.y, '+y', [2, 3, 4, 3], 240, { opens: 'orchard-shop', workLabel: '사고팔기' })],
  cape: [spot('lightkeeper', 10, 22, '+x', [2, 3, 4, 3, 4], 240, WIDE)],
  hotspring: [spot('teahouse', 14, 49, '+x', [2, 3, 4, 3], 240)],
  glacier: [spot('explorer', 40, 77, '+y', [2, 3, 2, 4], 240, WIDE)],
  skyisle: [spot('stargazer', 36, 15, '+y', [2, 3, 3, 4], 260)],
  oldtemple: [spot('excavator', 54, 23, '+y', [2, 3, 4, 3, 4], 200, WIDE)],
  windisle: [spot('windmiller', 48, 23, '+y', [2, 3, 4, 3], 220)],
  mushwood: [spot('herbalist', 14, 53, '+x', [2, 3, 4, 3, 4], 220)],
  lakeside: [spot('ferryman', 11, 21, '+x', [2, 3, 4, 3, 4], 260, WIDE)],
  // 2026-12-25 건물 안과 공원의 사람들. 계산대와 창구 뒤 칸은 방 자료가 비워 둔 직원 자리다(rooms/*.ts).
  // 기념품 점원과 매점 주인은 계산대 위 물건에 가리지 않게 계산대 끝 옆에 서고, 승강장 직원은 개찰구에 가리지 않게 줄 울타리 뒤(4, 3)에 선다(네 방향 사진으로 확인).
  ch_shop: [room('cornershop', 15, 1, '+y', [2, 3, 4, 3], 220, { stand: { x: 15, y: 3 }, opens: 'city-grocery', workLabel: '물건 보기' })],
  tw_lobby: [room('giftclerk', 18, 3, '+y', [2, 3, 4, 3, 4], 200, { stand: { x: 18, y: 5 }, opens: 'city-gift', workLabel: '물건 보기' })],
  park_boat: [room('boatclerk', 9, 1, '+y', [2, 3, 4, 3], 240, { stand: { x: 9, y: 2 } })],
  // 벤치(32~33, 8)의 왼쪽 자리에 앉아 이젤(34, 8)의 그림을 본다. 오른쪽 자리는 이젤에 몸이 가려 쓰지 않는다
  citypark: [spot('painter', 32, 8, '+y', [2, 3, 4, 3, 4, 3], 260, { rise: 11, over: [{ x: 32, y: 8 }, { x: 33, y: 8 }] })],
  tw_deck: [room('deckguide', 11, 16, '+y', [2, 3, 4, 3], 240)],
  park_shop: [room('kiosk', 4, 1, '+y', [2, 3, 4, 3], 240, { stand: { x: 4, y: 3 } })],
  // 주택가의 두 사람: 자리는 이 두 줄만 고치면 바뀐다(맵, 칸, 보는 쪽, 앉으면 rise와 over). 어르신은 꼭대기 쉼터의 난간 앞 벤치(7, 9~10)에 앉고 집배원은 윗길의 우체통 옆에 선다
  cityhomes: [
    spot('elder', 7, 9, '+y', [2, 3, 4, 3], 280, { rise: 11, over: [{ x: 7, y: 9 }, { x: 7, y: 10 }] }),
    spot('postman', 25, 18, '+y', [2, 3, 4, 3], 220, { roam: [[21, 18], [24, 18], [27, 16], [28, 20]] }),
  ],
  // 주방의 요리사(2026-12-26): 음료대 뒤 빈 칸에 서서 홀을 본다. 손님은 바 의자 사이(10, 7)에 선다. 주방 설비를 판다(ui/kitchenGear.ts)
  kitchen: [room('chef', 10, 5, '+y', [2, 3, 2, 3, 4], 260, { stand: { x: 10, y: 7 }, opens: 'kitchen-gear', workLabel: '설비 보기' })],
  tw_low: [room('stationlow', 4, 3, '+x', [2, 3, 4, 3], 260)],
  tw_up: [room('stationup', 4, 3, '+x', [2, 3, 4, 3], 260)],
  // 2026-12-25 도시 2단계의 사람들. 방 안 자리는 방을 만든 쪽이 비워 둔 칸이다(rooms/down.ts DOWN_SPOTS, rooms/school.ts, rooms/river.ts, rooms/town.ts).
  // 바깥 자리는 맵을 만든 쪽이 비워 두고 서버 금지 칸으로도 막아 둔 칸이라, 옮기면 그 칸을 막는 SQL이 따로 필요하다.
  down_cafe: [room('cafeclerk', 16, 2, '+y', [2, 3, 4, 3], 240, { stand: { x: 16, y: 3 } })],
  down_arcade: [room('arcadeowner', 14, 0, '+y', [2, 3, 4, 3], 260, { stand: { x: 14, y: 2 } })],
  down_photo: [room('photographer', 10, 0, '+y', [2, 3, 2, 4], 300, { stand: { x: 10, y: 2 } })],
  down_wear: [room('wearclerk', 11, 9, '+y', [2, 3, 4, 3], 240, { stand: { x: 11, y: 11 } })],
  school_music: [room('musicteacher', 6, 6, '+y', [2, 3, 2, 3, 4], 220)],
  school_lib: [room('librarian', 15, 1, '+y', [2, 3, 4, 3], 280, { stand: { x: 15, y: 3 } })],
  school_shop: [room('stationer', 8, 1, '+y', [2, 3, 4, 3], 260, { stand: { x: 8, y: 3 } })],
  school_snack: [room('snackowner', 10, 2, '+y', [2, 3, 4, 3], 220, { stand: { x: 10, y: 3 } })],
  tavern: [room('tavernkeeper', TAVERN_KEEPER[0], TAVERN_KEEPER[1], '+y', [2, 3, 4, 3], 260, { stand: { x: TAVERN_STAND[0], y: TAVERN_STAND[1] } })],
  schoolyard: [spot('runner', 26, 15, '+y', [2, 3, 4, 3], 240, { roam: [[30, 17], [26, 19], [22, 17]] })],
  river_ticket: [room('ticketclerk', 7, 1, '+y', [2, 3, 4, 3], 260, { stand: { x: 7, y: 2 } })],
  river_cafe: [room('rivercafe', 11, 1, '+y', [2, 3, 4, 3], 260, { stand: { x: 11, y: 2 } })],
  riverbridge: [spot('angler', 22, 13, '+x', [2, 3, 4, 3], 320, { roam: [[21, 13], [23, 13]] })],
  cityriver: [spot('walker', 16, 23, '+y', [2, 3, 4, 3], 260, { roam: [[20, 22], [12, 22], [14, 20], [16, 19]] })],
  citydown: [
    spot('shoeshiner', 22, 13, '+y', [2, 3, 4, 3], 220, { pace: [[23, 12], [23, 14]] }),
    spot('florist', 32, 11, '+y', [2, 3, 4, 3], 260, { roam: [[33, 10]] }),
  ],
  downshops: [spot('busker', 28, 20, '+y', [2, 3, 4, 3], 240, { roam: [[27, 20], [27, 21]] })],
  downplaza: [spot('balloonseller', 20, 19, '+y', [2, 3, 4, 3], 300, { roam: [[20, 17], [21, 19], [22, 19]] })],
  // 2026-12-25 도시 3단계의 사람들. 바깥 자리는 2단계처럼 서버 금지 칸으로 막아 둔 칸이다.
  // 포장마차 주인은 두 채 사이(31, 16)에 서서 둘을 함께 본다(2026-12-26)
  citymarket: [
    spot('greengrocer', 11, 7, '+y', [2, 3, 4, 3], 260, { pace: [[10, 8], [12, 8]] }),
    spot('fishmonger', 24, 6, '+y', [2, 3, 4, 3], 240, { pace: [[25, 7], [23, 7]] }),
    spot('pojangkeeper', 31, 16, '+y', [2, 3, 2, 3, 4], 280, { pace: [[30, 17], [31, 15]] }),
  ],
  mk_noodle: [room('noodlecook', 6, 1, '+y', [2, 3, 4, 3], 260, { stand: { x: 6, y: 3 } })],
  mk_pantry: [room('pantrykeeper', 7, 2, '+y', [2, 3, 4, 3], 260, { stand: { x: 7, y: 3 } })],
  mk_pottery: [room('potter', 7, 3, '+y', [2, 3, 4, 3], 280, { stand: { x: 7, y: 4 } })],
  // 솜사탕 장수는 솜사탕 수레(5~6, 9)의 앞 왼쪽에 선다. 수레 바로 앞 칸은 비워 둔다(2026-12-26)
  fairround: [spot('carouselkeeper', 15, 18, '+y', [2, 3, 4, 3], 260, { pace: [[16, 18], [16, 19]] }), spot('cottoncandy', 3, 10, '+y', [2, 3, 4, 3], 300, { pace: [[3, 9], [4, 12]] })],
  fairwheel: [spot('wheelkeeper', 17, 9, '+y', [2, 3, 4, 3], 280, { roam: [[17, 11]] })],
  fair_snack: [room('fairsnack', 7, 0, '+y', [2, 3, 4, 3], 240, { stand: { x: 7, y: 2 } })],
  fair_ticket: [room('fairticket', 8, 1, '+y', [2, 3, 4, 3], 280, { stand: { x: 8, y: 2 } })],
  arts_library: [room('citylibrarian', 18, 3, '+x', [2, 3, 4, 3], 300, { stand: { x: 20, y: 4 } })],
  arts_gallery: [room('galleryguide', 20, 3, '+y', [2, 3, 4, 3], 280, { stand: { x: 18, y: 4 } })],
  cityarts: [spot('violinist', 25, 25, '+y', [2, 3, 4, 3], 280, { roam: [[24, 24], [24, 27]] })],
  artsway: [spot('bookcart', 15, 17, '+y', [2, 3, 4, 3], 300, { roam: [[15, 16], [16, 17]] })],
  lane_wash: [room('laundrykeeper', 10, 3, '+y', [2, 3, 4, 3], 240, { stand: { x: 10, y: 4 } })],
  lane_books: [room('bookshopkeeper', 10, 1, '+y', [2, 3, 4, 3], 300, { stand: { x: 10, y: 3 } })],
  lane_lobby: [room('villakeeper', 0, 4, '+x', [2, 3, 4, 3], 280, { stand: { x: 2, y: 4 } })],
  citygate: [spot('busdriver', 8, 24, '+y', [2, 3, 4, 3], 280, { roam: [[9, 24], [8, 25], [8, 22]] }), spot('porter', 7, 8, '+y', [2, 3, 4, 3], 240, { roam: [[6, 9], [7, 10]] })],
  gate_station: [
    room('infoclerk', 11, 0, '+y', [2, 3, 4, 3], 260, { stand: { x: 11, y: 2 } }),
    room('stationkiosk', 19, 1, '+y', [2, 3, 4, 3], 260, { stand: { x: 19, y: 3 } }),
  ],
};

const IDS: ReadonlySet<string> = new Set(Object.values(HILL_NPCS).flatMap((list) => list.map(({ id }) => id)));

/** 대화창 일러스트가 있는 NPC인지(npcPortrait.ts) */
export const isHillNpc = (id: string) => IDS.has(id);

/** 그 맵에 들어가기 전에 읽을 NPC 그림(GameScene bakeAhead·travel, main.ts) */
export const hillNpcSprites = (id: MapId): SpriteName[] => (HILL_NPCS[id] ?? []).flatMap(({ sheet }) => (sheet ? [sheet] : []));

/** 그 칸에 NPC가 앉아 있는지(그 자리에는 플레이어가 앉지 못한다, campfire.ts propSeatAt) */
export const npcSeatedAt = (map: string, x: number, y: number) => !!(HILL_NPCS as Record<string, readonly NpcSpec[] | undefined>)[map]?.some((npc) => npc.rise !== undefined && npc.x === x && npc.y === y);
