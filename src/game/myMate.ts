import { backFromRest, blockMates, canMate, enterMates, matePlaceLine, startMate, stopMate, type MateNote, type MateRules } from '../net/mates';
import { affinityStage } from './affinityScale';
import { kstDay } from '../net/npcAffinity';
import type { Tile } from './world';

/**
 * 내가 데리고 다니는 사람(2026-12-26). 시작과 헤어지기, 함께 온 장소의 한마디, 내가 쉬다가 돌아왔을 때를 맡는다.
 * 그림과 걸음은 mates.ts, 누구와 다닐 수 있는지와 하루 한 번은 서버(net/mates.ts)가 정한다.
 */

/** 장소에 닿고 이만큼 뒤에 말한다(ms). 맵을 지나치는 동안에는 말하지 않는다. */
const ARRIVE_MS = 3000;
/** 움직인 자리가 서버에 저장된(session.ts SAVE_DELAY_MS) 뒤에 돌아왔다고 알린다. 먼저 알리면 그 틈에 다시 데려갈 수 있다. */
const BACK_MS = 2600;

export interface MyMateHost {
  map(): string;
  now(): number;
  /** 데리고 다니는 사람이 바뀌었다: 그림을 맞추고 남에게 한 번 알린다. */
  changed(note: MateNote | null): void;
  /** 데리고 다니는 사람이 말한다. */
  say(line: string, gain: number): void;
  points(npc: string): number | null;
  setPoints(npc: string, points: number): void;
  /** 돌아온 사람에게: 그동안 함께 다닌 사람들 */
  walked(names: readonly string[]): void;
  failed(): void;
}

export class MyMate {
  note: MateNote | null = null;
  private rules: MateRules | null = null;
  private busy = false;
  /** 오늘 이미 말한 장소('날짜 장소') */
  private readonly said = new Set<string>();
  private timer = 0;
  private movedAt = performance.now();
  private at: Tile | null = null;
  private backTimer = 0;

  constructor(private readonly host: MyMateHost) {}

  async enter() {
    this.rules = await enterMates();
    if (this.rules?.walked.length) this.host.walked(this.rules.walked);
  }

  get ready() {
    return this.rules?.on === true;
  }

  get blocked() {
    return this.rules?.blocked ?? false;
  }

  /** 막기를 바꾼다. 못 바꿨으면 그대로다. */
  async setBlocked(on: boolean) {
    const now = await blockMates(on);
    if (now !== null && this.rules) this.rules = { ...this.rules, blocked: now };
  }

  /** 이 NPC에게 [같이 다니기]를 보일지(서버도 다시 본다) */
  npcOk(npc: string, points: number | null) {
    const { rules } = this;
    return !!rules?.on && points !== null && affinityStage(points) >= rules.stage && !rules.off.includes(npc);
  }

  async playerOk(id: string) {
    return this.ready && this.note?.id !== id && (await canMate(id));
  }

  async start(kind: MateNote['kind'], id: string) {
    if (this.busy) return;
    this.busy = true;
    const note = await startMate(kind, id);
    this.busy = false;
    if (!note) return this.host.failed();
    this.note = note;
    this.host.changed(note);
    this.arrived();
  }

  /** 헤어진다. told면 서버가 이미 끝낸 것(그 사람이 돌아옴)이라 다시 알리지 않는다. */
  stop(told = false) {
    if (!this.note) return;
    this.note = null;
    window.clearTimeout(this.timer);
    if (!told) void stopMate();
    this.host.changed(null);
  }

  /** 맵에 들어왔거나(ride 없음) 탈것에 함께 탔다: 말할 장소면 잠시 뒤 한마디를 받는다. */
  arrived(ride: string | null = null) {
    window.clearTimeout(this.timer);
    if (this.note?.kind !== 'npc' || !this.rules) return;
    const map = this.host.map();
    const place = this.rules.places.find((p) => p.maps.includes(map) && (ride ? p.rides.includes(ride) : !p.rides.length));
    const npc = this.note.id;
    if (!place || this.said.has(`${kstDay(this.host.now())} ${place.id}`)) return;
    this.timer = window.setTimeout(() => void this.speak(place.id, npc, map), ARRIVE_MS);
  }

  private async speak(place: string, npc: string, map: string) {
    if (this.note?.id !== npc || this.host.map() !== map) return;
    const day = kstDay(this.host.now());
    const got = await matePlaceLine(place);
    // 서버에 닿지 못했으면 다음에 올 때 다시 묻는다.
    if (got === undefined) return;
    this.said.add(`${day} ${place}`);
    if (!got) return;
    if (got.points !== null) this.host.setPoints(got.npc, got.points);
    if (this.note?.id === got.npc && this.host.map() === map) this.host.say(got.line, got.gain);
  }

  /** 매 프레임: 내 칸이 바뀌었는지만 본다. 쉬는 사람으로 칠 만큼 오래 있다가 움직였으면 서버에 돌아왔다고 알린다. */
  watch(tile: Tile) {
    if (this.at && tile.x === this.at.x && tile.y === this.at.y) return;
    const now = performance.now();
    const rested = this.at !== null && this.rules !== null && now - this.movedAt >= this.rules.idle;
    this.at = { x: tile.x, y: tile.y };
    this.movedAt = now;
    if (!rested || this.backTimer) return;
    this.backTimer = window.setTimeout(async () => {
      this.backTimer = 0;
      const names = await backFromRest();
      if (names.length) this.host.walked(names);
    }, BACK_MS);
  }
}
