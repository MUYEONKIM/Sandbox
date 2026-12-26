/**
 * 체험을 끝까지 했을 때 부르는 자리(2026-12-25). id는 자료에 적은 바뀌지 않는 짧은 영문 이름이다(탈것은 HillRide.id, 볼거리는 Sight.id,
 * 낚시는 'fish:<맵>'). 도중에 그만둔 것은 부르지 않는다.
 * 듣는 쪽은 도시 도장(game/stamps.ts)과 같이 다니는 사람(game/myMate.ts, 하고 싶다던 것을 함께 했는지)이다. 어느 체험이 어느 도장을 찍는지는 서버 표가 정하므로 여기와 부르는 쪽에는 도장 이름이 없다.
 */
const listeners: ((id: string) => void)[] = [];

export function onExperience(listen: (id: string) => void) {
  listeners.push(listen);
}

export function experience(id: string) {
  for (const listen of listeners) listen(id);
}
