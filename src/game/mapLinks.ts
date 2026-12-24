import type { HillExit, HillMapId } from './hillMaps';
import { exitCells, hillMap } from './hillMaps';
import type { MapId, Portal } from './maps';

/**
 * 걸어서 이어지는 맵 짝(2026-12-19 언덕 1단계의 오픈월드 준비): 길 끝(맵, 변, 첫 칸, 폭)과 상대 맵의 맞은편 길 끝.
 * 길 끝 칸을 밟으면 상대 맵의 같은 줄 길 끝 바로 안쪽 칸에서 이어 걷는다. 포탈 그림·이름표·미니맵 점은 없다(Portal.secret).
 * 두 맵의 크기와 모양은 달라도 된다(길 끝 칸은 각 맵의 글자 지도에서 찾음, exitCells). 양쪽 폭은 같게 둔다. 짝을 한 줄 넣으면 두 맵에서 모두 이어진다.
 */
export interface LinkEnd extends HillExit {
  map: HillMapId;
}

export const MAP_LINKS: readonly (readonly [LinkEnd, LinkEnd])[] = [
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
];

/** 이 맵의 길 끝 칸마다 상대 맵으로 넘어가는 보이지 않는 포탈 */
export function edgePortals(id: MapId, links = MAP_LINKS): Portal[] {
  const portals: Portal[] = [];
  for (const [a, b] of links) {
    for (const [here, there] of [
      [a, b],
      [b, a],
    ] as const) {
      if (here.map !== id) continue;
      const from = exitCells(hillMap(here.map), here);
      const to = exitCells(hillMap(there.map), there);
      from.cells.forEach((cell, i) => {
        const out = to.cells[Math.min(i, to.cells.length - 1)];
        portals.push({
          ...cell,
          to: there.map,
          secret: true,
          edge: true,
          landing: { x: cell.x + from.inward.dx, y: cell.y + from.inward.dy },
          arrive: { x: out.x + to.inward.dx, y: out.y + to.inward.dy },
        });
      });
    }
  }
  return portals;
}
