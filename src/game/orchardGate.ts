// 같은 접속 안에서 시작마을 문의 열림 여부가 달라지지 않게 한다.
let open = false;
export const orchardOpen = () => open;
export function setOrchardOpen(value: boolean) {
  open = value;
}
