/**
 * 빌라 건물이 서는 곳(2026-12-24 건물 틀). 스위치는 VILLA_SITE 하나다.
 * - null(지금): 시작마을 (17, 2)에 그대로 선다(maps.ts VILLA).
 * - 맵과 자리를 적으면: 시작마을에서 건물과 문이 빠지고, 그 언덕 방식 맵에 같은 그림·같은 문으로 선다. 로비의 나가는 문도 그 맵으로 나간다.
 * 빌라 안(villa1 로비, 엘리베이터, 2층 복도, 옥상, 201~210호)과 방 주인(서버 villa_rooms), 방 안의 블록은 맵 이름이 그대로라 바뀌지 않는다.
 * 켜기 전에 볼 것은 docs/agent/game.md의 '빌라 옮기기' 표다(주민 시간표의 문 칸, 그 맵의 블록 금지 칸 SQL, 서버에 저장된 자리).
 */
export interface VillaSite {
  /** 언덕 방식 맵(hillMaps.ts)의 id */
  map: string;
  /** 건물이 차지하는 8 × 6칸의 위쪽 귀퉁이. 문은 앞 왼쪽 면(+y)의 여섯째 칸이고 문 앞 칸은 (x + 5, y + 6)이다. */
  x: number;
  y: number;
}

export const VILLA_SITE: VillaSite | null = { map: 'cityhomes', x: 14, y: 1 };

/** 시험할 때만 쓰는 자리(개발 서버에서 주소에 ?villa=<맵>,<x>,<y>를 붙임). 배포판에서는 늘 VILLA_SITE다. */
function trial(): VillaSite | null {
  if (!import.meta.env.DEV || typeof location === 'undefined') return null;
  const found = /[?&]villa=([a-z0-9_]+),(\d+),(\d+)/.exec(location.search);
  return found ? { map: found[1], x: Number(found[2]), y: Number(found[3]) } : null;
}

const site = trial() ?? VILLA_SITE;

/** 빌라가 옮겨 간 자리. 시작마을에 그대로면 null */
export const villaSite = (): VillaSite | null => site;

/** 빌라 로비의 나가는 문이 나가는 맵 */
export const villaOutMap = (): string => site?.map ?? 'plains';
