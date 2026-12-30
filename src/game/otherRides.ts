import { rideKey, type HillRide } from './hillMaps';
import { RideView, type Passenger, type RideHost } from './rideView';

/**
 * 다른 사람이 탄 탈것(2026-12-26 사용자 "탈것에 탄 모습 다른사람한테도 보이기").
 * 탄 사람은 탈것 id, 탄 때, 자리 번호만 한 번 알리고(이동 알림과 접속 명단의 ride), 여기서 같은 길을 스스로 그린다. 타는 동안 자리는 오지 않는다.
 * 늦게 들어온 사람은 새로 들어온 사람에게 가는 이동 알림이나 접속 명단으로 중간부터 본다.
 */

/** 이동 알림과 접속 명단에 싣는 탄 것 */
export interface RideNote {
  /** 탈것(HillRide.id) */
  id: string;
  /** 도는 놀이 기구에서 잡은 자리 번호 */
  n: number;
  /** 탄 때(서버 시각 ms). 접속 명단은 늦게 읽히므로 이것으로 셈한다. */
  start: number;
  /** 보낸 때까지 탄 시간(ms). 바로 오는 이동 알림은 이것으로 셈해 서로의 시계가 달라도 맞는다. */
  age: number;
}

/** 다 간 뒤 내렸다는 알림을 기다리는 시간(ms). 지나면 탈것만 치운다. */
const GRACE_MS = 4000;

interface Riding {
  note: RideNote;
  view: RideView;
  /** 탄 때(performance.now 기준) */
  since: number;
}

export class OtherRides {
  private readonly list = new Map<string, Riding>();
  /** 사람마다 마지막으로 끝난 탈것의 탄 때. 늦게 온 명단이 내린 사람을 다시 태우지 않게 한다. */
  private readonly over = new Map<string, number>();

  constructor(
    private readonly host: RideHost,
    private readonly rideOf: (id: string) => HillRide | undefined,
    private readonly serverNow: () => number,
    /** 밤에 탈것을 따라가는 빛(HillRide.lit). null이면 끈다. */
    private readonly lamp: (id: string, at: { x: number; y: number } | null) => void,
  ) {}

  get size() {
    return this.list.size;
  }

  /** 그 사람이 탄 것(없으면 undefined) */
  of(id: string) {
    return this.list.get(id)?.view;
  }

  /** 그 탈것을 누가 타고 있는지 */
  riding(ride: string) {
    return [...this.list.values()].some(({ note }) => note.id === ride);
  }

  /** 도는 놀이 기구에서 남이 앉은 자리 번호들 */
  taken(ride: string) {
    return [...this.list.values()].filter(({ view }) => rideKey(view.ride) === ride).map(({ note }) => note.n);
  }

  /**
   * 알림에 실린 것에 맞춘다. live는 바로 온 이동 알림(내린 것도 이것으로 안다), 아니면 접속 명단(타고 있는 것만 더한다).
   * 새로 태웠으면 true
   */
  sync(id: string, note: RideNote | null, live: boolean, riders: () => readonly Passenger[]): boolean {
    const now = this.list.get(id);
    if (!note) {
      if (live && now) this.drop(id);
      return false;
    }
    if (now?.note.id === note.id && now.note.start === note.start) return false;
    if (this.over.get(id) === note.start) return false;
    const ride = this.rideOf(note.id);
    if (!ride) return false;
    const age = live ? note.age : Math.max(0, this.serverNow() - note.start);
    if (age >= ride.ms) return false;
    if (now) this.drop(id);
    const view = new RideView(this.host, ride, riders(), note.n);
    const riding = { note, view, since: performance.now() - age };
    this.list.set(id, riding);
    view.place(age / ride.ms);
    return true;
  }

  /** 내렸거나 쓰러졌거나 나갔다: 탈것을 치운다. */
  drop(id: string) {
    const riding = this.list.get(id);
    if (!riding) return;
    this.over.set(id, riding.note.start);
    this.list.delete(id);
    riding.view.destroy();
    if (riding.view.ride.lit) this.lamp(id, null);
  }

  /** 맵을 떠날 때 */
  clear() {
    for (const id of [...this.list.keys()]) this.drop(id);
    this.over.clear();
  }

  /** 매 프레임: 탄 사람이 있을 때만 부른다. */
  update() {
    const now = performance.now();
    for (const [id, { view, since }] of this.list) {
      const gone = now - since;
      if (gone > view.ride.ms + GRACE_MS) this.drop(id);
      else {
        view.place(Math.min(1, gone / view.ride.ms));
        if (view.ride.lit) this.lamp(id, view.car);
      }
    }
  }
}
