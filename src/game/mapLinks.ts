import { orchardOpen, ORCHARD_FARM_ROW } from './orchardGate';
import { PLAINS_SIZE } from '../config';
import type { HillExit, HillMapId } from './hillMaps';
import { exitCells, hillMap } from './hillMaps';
import type { MapId, Portal } from './maps';
import { ranchOpen } from './ranchGate';
import { PLAIN_FLAG } from './plainMaps';

/**
 * 걸어서 이어지는 맵 짝(2026-12-19 언덕 1단계의 오픈월드 준비): 길 끝(맵, 변, 첫 칸, 폭)과 상대 맵의 맞은편 길 끝.
 * 길 끝 칸을 밟으면 상대 맵의 같은 줄 길 끝 바로 안쪽 칸에서 이어 걷는다. 포탈 그림·이름표·미니맵 점은 가운데 칸 하나에만 있다(Portal.light, 2026-12-27).
 * 두 맵의 크기와 모양은 달라도 된다(길 끝 칸은 각 맵의 글자 지도에서 찾음, exitCells). 양쪽 폭은 같게 둔다. 짝을 한 줄 넣으면 두 맵에서 모두 이어진다.
 */
export interface LinkEnd extends HillExit {
  map: HillMapId;
}

/**
 * 아무나 지나지 못하는 이음의 이름. 짝의 셋째 자리에 적는다. 닫혀 있으면 길 끝에 포탈도 이름표도 없다(길과 표지 그림은 그대로 서 있다).
 * 여는 것은 서버가 준 갈 수 있는 지역(PlainMe.open)이다. 여정을 받을 때마다 plainTrip.ts가 setGates로 알리고, 받기 전에는 닫혀 있다.
 */
export type LinkGate = 'marsh' | 'forest' | 'cliff' | 'ranch' | 'orchard';
const opened = new Set<string>();
/** 농장에서 나가는 길은 각 장소의 스위치가 연다. */
export const gateOpen = (gate: LinkGate): boolean => gate === 'orchard' ? orchardOpen() : gate === 'ranch' ? ranchOpen() : opened.has(gate);
/** 열린 이음을 통째로 바꾼다. 달라졌으면 true */
export function setGates(open: readonly string[]): boolean {
  if (open.length === opened.size && open.every((id) => opened.has(id))) return false;
  opened.clear();
  for (const id of open) opened.add(id);
  return true;
}

export const MAP_LINKS: readonly (readonly [LinkEnd, LinkEnd, { gate: LinkGate }?])[] = [
  [{ map: 'backhill', side: 'south', from: 12, width: 3 }, { map: 'lakeside', side: 'north', from: 12, width: 3 }],
  [{ map: 'backhill', side: 'west', from: 40, width: 3 }, { map: 'maplewood', side: 'east', from: 31, width: 3 }],
  [{ map: 'backhill', side: 'north', from: 19, width: 3 }, { map: 'snowfield', side: 'south', from: 16, width: 3 }],
  [{ map: 'lakeside', side: 'south', from: 37, width: 3 }, { map: 'wreckbeach', side: 'north', from: 38, width: 3 }],
  [{ map: 'lakeside', side: 'east', from: 28, width: 3 }, { map: 'oldtemple', side: 'west', from: 27, width: 3 }],
  [{ map: 'maplewood', side: 'west', from: 36, width: 3 }, { map: 'redcanyon', side: 'east', from: 23, width: 3 }],
  [{ map: 'maplewood', side: 'north', from: 38, width: 3 }, { map: 'hotspring', side: 'south', from: 30, width: 3 }],
  [{ map: 'snowfield', side: 'west', from: 23, width: 3 }, { map: 'hotspring', side: 'east', from: 43, width: 3 }],
  [{ map: 'snowfield', side: 'north', from: 29, width: 3 }, { map: 'skyisle', side: 'south', from: 32, width: 3 }],
  [{ map: 'wreckbeach', side: 'west', from: 18, width: 3 }, { map: 'lagoon', side: 'east', from: 18, width: 3 }],
  [{ map: 'redcanyon', side: 'west', from: 22, width: 3 }, { map: 'desert', side: 'east', from: 24, width: 3 }],
  [{ map: 'oldtemple', side: 'east', from: 34, width: 3 }, { map: 'bamboo', side: 'west', from: 38, width: 3 }],
  [{ map: 'hotspring', side: 'west', from: 38, width: 3 }, { map: 'volcano', side: 'east', from: 30, width: 3 }],
  [{ map: 'skyisle', side: 'east', from: 58, width: 3 }, { map: 'windisle', side: 'west', from: 31, width: 3 }],
  [{ map: 'lagoon', side: 'west', from: 20, width: 3 }, { map: 'cape', side: 'east', from: 29, width: 3 }],
  [{ map: 'desert', side: 'west', from: 27, width: 3 }, { map: 'saltflat', side: 'east', from: 26, width: 3 }],
  [{ map: 'volcano', side: 'north', from: 52, width: 3 }, { map: 'glacier', side: 'south', from: 31, width: 3 }],
  [{ map: 'bamboo', side: 'east', from: 46, width: 3 }, { map: 'mushwood', side: 'west', from: 32, width: 3 }],
  [{ map: 'windisle', side: 'east', from: 36, width: 3 }, { map: 'skyfalls', side: 'west', from: 35, width: 3 }],
  [{ map: 'mushwood', side: 'east', from: 39, width: 3 }, { map: 'mistpeak', side: 'west', from: 19, width: 3 }],
  [{ map: 'saltflat', side: 'north', from: 44, width: 3 }, { map: 'bonevale', side: 'south', from: 23, width: 3 }],
  [{ map: 'skyfalls', side: 'south', from: 57, width: 3 }, { map: 'worldtree', side: 'north', from: 41, width: 3 }],
  [{ map: 'cape', side: 'north', from: 54, width: 3 }, { map: 'oldcastle', side: 'south', from: 43, width: 3 }],
  [{ map: 'glacier', side: 'west', from: 40, width: 3 }, { map: 'crystal', side: 'east', from: 34, width: 3 }],
  // 도시 구역(대륙 지도 밖, offMap): 공원 남문과 주택 동네의 북쪽 끝. 동네 겉모습이 다른 안으로 정해지면 맵 이름만 바꾼다.
  [{ map: 'citypark', side: 'south', from: 31, width: 3 }, { map: 'cityhomes', side: 'north', from: 28, width: 3 }],
  [{ map: 'citypark', side: 'west', from: 27, width: 2 }, { map: 'citytower', side: 'east', from: 45, width: 2 }],
  // 번화가(2026-12-25): 사거리가 가운데이고 주택가 서쪽, 가게 거리, 뒷골목과 닿는다. 가게 거리는 전망 탑 산 남쪽, 작은 광장과 닿는다.
  [{ map: 'citydown', side: 'east', from: 15, width: 4 }, { map: 'cityhomes', side: 'west', from: 28, width: 4 }],
  [{ map: 'citydown', side: 'north', from: 16, width: 4 }, { map: 'downshops', side: 'south', from: 18, width: 4 }],
  [{ map: 'citydown', side: 'south', from: 6, width: 2 }, { map: 'downalley', side: 'north', from: 6, width: 2 }],
  [{ map: 'downshops', side: 'north', from: 18, width: 3 }, { map: 'citytower', side: 'south', from: 23, width: 3 }],
  [{ map: 'downshops', side: 'east', from: 12, width: 4 }, { map: 'downplaza', side: 'west', from: 12, width: 4 }],
  // 학교 구역(작은 맵 셋): 주택 동네의 남쪽 끝 ~ 정문 앞 거리 ~ 운동장 ~ 뒤뜰
  [{ map: 'cityhomes', side: 'south', from: 28, width: 3 }, { map: 'cityschool', side: 'north', from: 26, width: 3 }],
  [{ map: 'cityschool', side: 'north', from: 6, width: 4 }, { map: 'schoolyard', side: 'south', from: 21, width: 4 }],
  [{ map: 'schoolyard', side: 'north', from: 34, width: 2 }, { map: 'schoolback', side: 'south', from: 12, width: 2 }],
  // 골목길과 빌라촌(2026-12-25): 정문 앞 거리 서쪽 끝 ~ 골목길 ~ 빌라촌 ~ 정문 앞 거리 남쪽 끝으로 한 바퀴 돈다.
  [{ map: 'cityschool', side: 'west', from: 10, width: 4 }, { map: 'homealley', side: 'east', from: 6, width: 4 }],
  [{ map: 'homealley', side: 'east', from: 24, width: 2 }, { map: 'homevilla', side: 'west', from: 14, width: 2 }],
  [{ map: 'homevilla', side: 'north', from: 14, width: 2 }, { map: 'cityschool', side: 'south', from: 15, width: 2 }],
  [{ map: 'citypark', side: 'north', from: 31, width: 3 }, { map: 'cityarts', side: 'south', from: 16, width: 3 }],
  [{ map: 'cityarts', side: 'east', from: 19, width: 3 }, { map: 'artsway', side: 'west', from: 12, width: 3 }],
  // 강변(2026-12-25): 산책로의 둑 위 길이 사거리 서쪽과, 물가 자전거길의 두 끝이 선착장, 다리 밑과 닿는다.
  [{ map: 'citydown', side: 'west', from: 15, width: 4 }, { map: 'cityriver', side: 'east', from: 22, width: 4 }],
  [{ map: 'cityriver', side: 'west', from: 13, width: 2 }, { map: 'riverdock', side: 'east', from: 17, width: 2 }],
  [{ map: 'cityriver', side: 'east', from: 13, width: 2 }, { map: 'riverbridge', side: 'west', from: 14, width: 2 }],
  // 시장 골목(2026-12-25): 뒷골목의 남쪽 끝이 시장 골목 북쪽 어귀와, 골목 남쪽 샛길이 안뜰과 닿는다.
  [{ map: 'downalley', side: 'south', from: 4, width: 2 }, { map: 'citymarket', side: 'north', from: 30, width: 2 }],
  [{ map: 'citymarket', side: 'south', from: 26, width: 2 }, { map: 'marketyard', side: 'north', from: 12, width: 2 }],
  // 놀이동산(2026-12-25): 큰 다리를 건너면 입구 광장, 그 북쪽이 회전목마 마당, 그 북쪽이 관람차 언덕이다.
  [{ map: 'riverbridge', side: 'north', from: 12, width: 4 }, { map: 'fairgate', side: 'south', from: 12, width: 4 }],
  [{ map: 'fairgate', side: 'north', from: 12, width: 4 }, { map: 'fairround', side: 'south', from: 12, width: 4 }],
  [{ map: 'fairround', side: 'north', from: 12, width: 4 }, { map: 'fairwheel', side: 'south', from: 13, width: 4 }],
  // 역 앞 광장(2026-12-25): 시장 골목의 서쪽 끝이 광장 동쪽 길과, 다리 밑의 남쪽 끝이 광장 북쪽 길과 닿는다.
  [{ map: 'citymarket', side: 'west', from: 17, width: 3 }, { map: 'citygate', side: 'east', from: 14, width: 3 }],
  [{ map: 'riverbridge', side: 'south', from: 12, width: 4 }, { map: 'citygate', side: 'north', from: 18, width: 4 }],
  // 평원 맵 넷(2026-12-27)
  [{ map: 'duskfield', side: 'east', from: 26, width: 4 }, { map: 'goldpath', side: 'west', from: 26, width: 4 }],
  [{ map: 'duskfield', side: 'north', from: 34, width: 4 }, { map: 'bramble', side: 'south', from: 20, width: 4 }],
  [{ map: 'goldpath', side: 'north', from: 10, width: 3 }, { map: 'bramble', side: 'south', from: 46, width: 3 }],
  [{ map: 'goldpath', side: 'north', from: 40, width: 4 }, { map: 'beasthill', side: 'south', from: 28, width: 4 }],
  [{ map: 'bramble', side: 'east', from: 18, width: 3 }, { map: 'beasthill', side: 'west', from: 31, width: 3 }],
  // 늪 맵 넷(2026-12-27)
  [{ map: 'beasthill', side: 'north', from: 27, width: 3 }, { map: 'marshgate', side: 'south', from: 38, width: 3 }, { gate: 'marsh' }],
  [{ map: 'marshgate', side: 'west', from: 32, width: 4 }, { map: 'isleway', side: 'east', from: 28, width: 4 }],
  [{ map: 'marshgate', side: 'north', from: 41, width: 4 }, { map: 'blackpool', side: 'south', from: 47, width: 4 }],
  [{ map: 'isleway', side: 'north', from: 46, width: 3 }, { map: 'blackpool', side: 'west', from: 46, width: 3 }],
  [{ map: 'isleway', side: 'north', from: 9, width: 4 }, { map: 'wraithfen', side: 'south', from: 13, width: 4 }],
  [{ map: 'blackpool', side: 'west', from: 11, width: 3 }, { map: 'wraithfen', side: 'east', from: 33, width: 3 }],
  // 숲 맵 넷(2026-12-27)
  [{ map: 'wraithfen', side: 'north', from: 28, width: 4 }, { map: 'rootgate', side: 'south', from: 27, width: 4 }, { gate: 'forest' }],
  [{ map: 'rootgate', side: 'west', from: 19, width: 4 }, { map: 'gladeway', side: 'east', from: 43, width: 4 }],
  [{ map: 'rootgate', side: 'north', from: 37, width: 4 }, { map: 'thornway', side: 'south', from: 29, width: 4 }],
  [{ map: 'gladeway', side: 'north', from: 47, width: 3 }, { map: 'thornway', side: 'west', from: 46, width: 3 }],
  [{ map: 'gladeway', side: 'north', from: 8, width: 3 }, { map: 'oldgrove', side: 'south', from: 17, width: 3 }],
  [{ map: 'thornway', side: 'west', from: 11, width: 3 }, { map: 'oldgrove', side: 'east', from: 37, width: 3 }],
  // 벼랑 맵 넷(2026-12-27)
  [{ map: 'oldgrove', side: 'north', from: 30, width: 3 }, { map: 'cragfoot', side: 'south', from: 25, width: 3 }, { gate: 'cliff' }],
  [{ map: 'cragfoot', side: 'west', from: 10, width: 3 }, { map: 'ledgepath', side: 'east', from: 50, width: 3 }],
  [{ map: 'cragfoot', side: 'north', from: 40, width: 3 }, { map: 'windgap', side: 'south', from: 14, width: 3 }],
  [{ map: 'ledgepath', side: 'east', from: 28, width: 3 }, { map: 'windgap', side: 'west', from: 30, width: 3 }],
  [{ map: 'ledgepath', side: 'north', from: 10, width: 3 }, { map: 'cragtop', side: 'south', from: 15, width: 3 }],
  [{ map: 'windgap', side: 'north', from: 48, width: 3 }, { map: 'cragtop', side: 'east', from: 46, width: 3 }],
];

/**
 * 시작마을(64 × 64칸 옛 방식 맵)의 길 끝과 언덕 방식 맵의 길 끝을 잇는 짝(2026-12-24 건물 틀). 넘어가는 방식은 MAP_LINKS와 같다.
 * 시작마을 쪽 끝은 변과 그 변을 따라 잰 첫 칸, 폭이다. 맵이 네모라 그 줄의 가장자리 칸이 그대로 길 끝이다.
 * - 서쪽 길 끝은 { map: 'plains', side: 'west', from: 39, width: 2 }다: 서쪽으로 나가는 길은 y 39·40 두 칸 폭이고(townPlan.ts MAP_ROWS의 '='와 'g'),
 *   (0, 40)은 행인이 드나드는 칸(residentSchedule.ts HOME_GATES)이기도 하다. 행인은 포탈을 타지 않으므로 그대로 둔다. 상대 맵의 길 끝도 폭 2로 맞춘다.
 * - 이 칸들과 그 안쪽 칸은 시작마을에서 이미 블록 금지 칸이라(서버 plains_reserved가 64 × 64 전부) 서버를 고칠 것이 없다.
 * - 대륙 지도(continent.ts)는 뒷산에서 MAP_LINKS로 닿는 맵만 놓는다. 여기 적은 짝으로만 닿는 맵은 hillMaps.ts의 offMap을 켜 두거나 대륙 자리를 따로 정해야 한다.
 */
export interface TownEnd extends HillExit {
  map: 'plains';
}

export const TOWN_LINKS: readonly (readonly [TownEnd, LinkEnd])[] = [
  // 시작마을 서쪽 길 끝과 집이 있는 동네의 동쪽 끝(2026-12-25)
  [{ map: 'plains', side: 'west', from: 39, width: 2 }, { map: 'cityhomes', side: 'east', from: 29, width: 2 }],
];

/** 농장(46 × 46칸 옛 방식 맵)의 길 끝. 시작마을처럼 네모라 그 줄의 끝 칸이다. */
export interface FarmEnd extends HillExit {
  map: 'farm';
}

/** 농장 양쪽 끝에서 두 칸씩 잇는다. 닫혀 있으면 길도 표지도 없다. */
export const FARM_LINKS: readonly (readonly [FarmEnd, LinkEnd, { gate: LinkGate }])[] = [
  [{ map: 'farm', side: 'west', from: ORCHARD_FARM_ROW, width: 2 }, { map: 'orchard', side: 'east', from: 27, width: 2 }, { gate: 'orchard' }],
  [{ map: 'farm', side: 'east', from: 6, width: 2 }, { map: 'ranch', side: 'west', from: 17, width: 2 }, { gate: 'ranch' }],
];

/** 개발 서버에서 길 이음을 시험할 때 쓰는 짝(주소에 ?townlink=<맵>,<변>,<첫 칸>). 배포판에서는 늘 빈 배열이다. */
function trialLinks(): readonly (readonly [TownEnd, LinkEnd])[] {
  if (!import.meta.env.DEV || typeof location === 'undefined') return [];
  const found = /[?&]townlink=([a-z0-9_]+),(west|north|east|south),(\d+)/.exec(location.search);
  return found ? [[{ map: 'plains', side: 'west', from: 39, width: 2 }, { map: found[1] as HillMapId, side: found[2] as HillExit['side'], from: Number(found[3]), width: 2 }]] : [];
}

/** 시작마을의 길 끝 짝(시험용 짝 포함). 도시 지도(cityAtlas.ts)도 이것으로 길을 잇는다. */
export const TOWN_ENDS = [...TOWN_LINKS, ...trialLinks()];

const FARM_SIZE = 46;
/** 길 끝의 가장자리 칸들과 맵 안쪽 방향. 시작마을은 네모라 그 줄의 끝 칸이다. */
function endCells(end: LinkEnd | TownEnd | FarmEnd) {
  if (end.map === 'farm') return exitCells({ rows: Array.from({ length: FARM_SIZE }, () => '.'.repeat(FARM_SIZE)) }, end);
  if (end.map !== 'plains') return exitCells(hillMap(end.map), end);
  // 글자 지도 대신 64 × 64칸이 모두 땅인 틀로 같은 셈을 한다.
  return exitCells({ rows: Array.from({ length: PLAINS_SIZE }, () => '.'.repeat(PLAINS_SIZE)) }, end);
}

/** 한쪽으로만 나가는 길 끝: 들판의 북서쪽 끝은 시작마을 야영지의 돌문 앞으로 나온다(들어갈 때는 깃발에서 떠난다, plainTrip.ts) */
const ONE_WAY: readonly (LinkEnd & { to: MapId; arrive: { x: number; y: number } })[] = [{ map: 'duskfield', side: 'west', from: 11, width: 4, to: 'plains', arrive: PLAIN_FLAG }];

/** 이 맵의 길 끝 칸마다 상대 맵으로 넘어가는 포탈. 빛기둥은 길 폭의 가운데 칸 하나에만 선다(Portal.light). */
export function edgePortals(id: MapId, links: readonly (readonly [LinkEnd | TownEnd | FarmEnd, LinkEnd, { gate: LinkGate }?])[] = [...MAP_LINKS, ...TOWN_ENDS, ...FARM_LINKS]): Portal[] {
  const portals: Portal[] = [];
  for (const [a, b, lock] of links) {
    if (lock && !gateOpen(lock.gate)) continue;
    for (const [here, there] of [
      [a, b],
      [b, a],
    ] as const) {
      if (here.map !== id) continue;
      const from = endCells(here);
      const to = endCells(there);
      from.cells.forEach((cell, i) => {
        const out = to.cells[Math.min(i, to.cells.length - 1)];
        portals.push({
          ...cell,
          to: there.map,
          secret: true,
          edge: true,
          ...(i === (from.cells.length - 1) >> 1 && { light: true as const }),
          landing: { x: cell.x + from.inward.dx, y: cell.y + from.inward.dy },
          arrive: { x: out.x + to.inward.dx, y: out.y + to.inward.dy },
        });
      });
    }
  }
  for (const { to, arrive, ...end } of ONE_WAY) {
    if (end.map !== id) continue;
    const { cells, inward } = endCells(end);
    cells.forEach((cell, i) => {
      portals.push({ ...cell, to, secret: true, edge: true, ...(i === (cells.length - 1) >> 1 && { light: true as const }), landing: { x: cell.x + inward.dx, y: cell.y + inward.dy }, arrive: { ...arrive } });
    });
  }
  return portals;
}
