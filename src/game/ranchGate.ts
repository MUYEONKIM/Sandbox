/**
 * 목장이 열렸는지(2026-12-29). 서버가 준 값만 들고 있고 다른 파일을 부르지 않는다. 접속할 때 한 번 정한다: 이미 그린 문과 이름이 도중에 어긋나지 않게 한다.
 * 닫혀 있으면 시작마을의 큰 축사 건물은 서 있고 들어갈 수 없다.
 */
/** 시작마을 축사의 문 앞 칸(maps.ts VILLAGE_DOORS). 나오면 여기에 선다. */
export const RANCH_DOOR = { x: 59, y: 21 } as const;

let open = false;
export const ranchOpen = () => open;
export function setRanchOpen(value: boolean) {
  open = value;
}
