// 같은 접속 안에서 이미 그린 농장 바닥과 포탈의 열림 여부가 달라지지 않게 한다.
let open = false;
export const orchardOpen = () => open;
export function setOrchardOpen(value: boolean) {
  open = value;
}

export const ORCHARD_FARM_ROW = 24;
export const ORCHARD_FARM_ROAD = {
  half: 0.95,
  points: [[1, 25], [-3, 25], [-7, 24.8], [-10, 23], [-18, 23], [-28, 22], [-45, 15], [-62, 12]],
} as const;
