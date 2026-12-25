/**
 * 거래소, 성형외과, 도박장이 서는 곳(2026-12-25). 스위치는 DOWN_SITE 하나다(villaSite.ts와 같은 꼴).
 * - true: 세 건물의 문이 시작마을에서 빠지고 번화가의 작은 맵에 선다(거래소 → 사거리, 성형외과 → 가게 거리, 도박장 → 뒷골목).
 *   건물 자리와 문은 그 맵 자료(hills/citydown.ts, downshops.ts, downalley.ts)에 있다. 시작마을의 주점 건물은 남고 문만 닫힌다.
 * - false: 시작마을에 그대로 선다. 번화가의 맵 자료에는 건물이 남아 있으므로 번화가를 열지 않을 때만 쓴다.
 * 방 안(exchange, clinic, casino)의 맵 이름과 그 안의 블록, 저장된 자리는 바뀌지 않는다. 안에 있던 사람은 나올 때 새 문 앞에 선다.
 * 되돌리려면 시작마을의 빈자리 꾸밈과 서버의 판(plains_reserved, plains_decor_code)도 함께 되돌린다.
 */
export const DOWN_SITE: boolean = true;

/** 번화가로 옮긴 방과 그 건물이 서는 맵 */
const AWAY = { exchange: 'citydown', clinic: 'downshops', casino: 'downalley' } as const;
export type DownRoom = keyof typeof AWAY;

/** 시험할 때만(개발 서버에서 주소에 ?down=0): 시작마을에 그대로 둔다 */
function trial(): boolean | null {
  if (!import.meta.env.DEV || typeof location === 'undefined') return null;
  const found = /[?&]down=([01])/.exec(location.search);
  return found ? found[1] === '1' : null;
}

const on = trial() ?? DOWN_SITE;

/** 세 건물을 번화가로 옮겼는가 */
export const downMoved = (): boolean => on;

/** 그 방의 나가는 문이 나가는 맵 */
export const downOutMap = (room: DownRoom): string => (on ? AWAY[room] : 'plains');
