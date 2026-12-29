import { fetchLooks, myLook, type LookRow } from '../net/look';
import { loadLookBody, lookBody, parseLook, presetKey, type Look } from './look';

/**
 * 꾸민 사람의 꾸밈 자료 받기와 캐시(2026-12-06 캐릭터 도트 꾸미기 3단계, 계획서 plan-avatar-1205.md 6.3절 4번).
 * - 이동 알림·접속 명단에는 꾸밈 버전(look)만 실린다. (id, 버전)을 처음 보면 200ms 모았다가 한 번에 받는다.
 * - 받는 동안은 아는 것 중 가장 새 꾸밈(없으면 기본 캐릭터)으로 그린다. 받으면 onLoad로 알린다(그리는 쪽이 그림만 바꿈).
 *   알림은 프레임마다 4ms 몫씩 나눈다(한꺼번에 받은 여러 사람의 합성이 한 프레임에 몰리지 않게).
 * - 받은 것은 메모리와 localStorage(`look:<id>` = {ver, look})에 둔다. 다시 접속해도 같은 버전은 다시 받지 않는다.
 * - 실패하면 그대로 두고 30초 뒤 다시 받는다. 형식이 틀린 자료는 통째로 버리고 그 사람은 기본 캐릭터로 그린다(같은 버전은 다시 받지 않음).
 * - 옛 화면은 look을 보내지 않아(null) 기본 캐릭터로 보인다.
 * 게임 전체에 하나다(장면이 바뀌어도 남음).
 */

/** 모았다가 받는 시간 */
const BATCH_MS = 200;
/** 실패하면 이만큼 뒤에 다시 받는다 */
const RETRY_MS = 30_000;
/** 한 번에 받는 사람 수(주소 길이) */
const CHUNK = 50;
const STORE = 'look:';
/** 잇달아 실패하면 30초마다 다시 받는 최대 횟수. 넘으면 그 버전은 그만 묻고, 더 높은 버전이 오면 그때 한 번 더 묻는다. */
const RETRY_MAX = 5;
/** 계정 id 꼴. 아니면 묻지 않는다(한 묶음에 섞이면 서버가 묶음 전체를 거절함). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * 받은 꾸밈을 그리는 쪽에 알리는 한 프레임 몫(ms, 제가 정한 것). 알리면 그 사람 그림을 합성한다(한 사람 0.3~0.7ms).
 * 50명 묶음이 한 번에 오면 30ms 넘게 한 프레임에 몰리므로 프레임마다 이만큼씩 나눠 알린다.
 */
const NOTIFY_BUDGET_MS = 4;

/** 아는 꾸밈. look이 null이면 형식이 틀린 자료라 기본 캐릭터로 그린다. */
export interface KnownLook {
  ver: number;
  look: Look | null;
}

/** 그릴 그림: 텍스처 키(꾸민 사람 `<id>@<ver>`, 아니면 기본 캐릭터 p0~p6)와 꾸밈 자료 */
export interface LookPick {
  key: string;
  look: Look | null;
}

class LookCache {
  private readonly mem = new Map<string, KnownLook>();
  /** localStorage를 이미 읽어 본 사람 */
  private readonly disk = new Set<string>();
  /** 받을 사람과 바라는 버전 */
  private readonly queue = new Map<string, number>();
  /** 받는 중인 사람 */
  private readonly busy = new Set<string>();
  /** 이미 서버에 물어본 버전(서버에 그보다 낮은 버전만 있었어도 같은 버전은 다시 묻지 않는다) */
  private readonly asked = new Map<string, number>();
  /** 사람마다 잇달아 실패한 수 */
  private readonly fails = new Map<string, number>();
  private timer = 0;
  private readonly listeners = new Set<(id: string) => void>();
  /** 아직 알리지 않은 사람(버전이 오름) */
  private readonly pending = new Set<string>();
  private frame = 0;
  /** 성능 확인용: 서버에 보낸 요청 수와 받은 줄 수 */
  readonly stats = { requests: 0, rows: 0, failures: 0 };

  /** 꾸밈을 새로 받았을 때(버전이 오름) 부른다. 돌려주는 함수로 끊는다. */
  onLoad(listener: (id: string) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** 아는 것 중 가장 새 꾸밈(메모리, 없으면 localStorage) */
  known(id: string): KnownLook | null {
    const hit = this.mem.get(id);
    if (hit || this.disk.has(id)) return hit ?? null;
    this.disk.add(id);
    let saved: { ver?: unknown; look?: unknown } | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORE + id) ?? 'null');
    } catch {
      saved = null;
    }
    const ver = Number(saved?.ver);
    if (!saved || !Number.isSafeInteger(ver) || ver < 1 || typeof saved.look !== 'string') return null;
    const entry = { ver, look: parseLook(saved.look, lookBody()) };
    this.mem.set(id, entry);
    return entry;
  }

  /**
   * id가 보낸 꾸밈 버전 ver(없으면 null)로 그릴 그림. 모르는 버전이면 받기를 걸고, 그동안 아는 것 중 가장 새 꾸밈이나 기본 캐릭터를 준다.
   * skin은 꾸미지 않은 사람의 기본 캐릭터 번호(옛 스킨, 없으면 id로)다.
   */
  pick(id: string, skin: number | null | undefined, ver: number | null | undefined): LookPick {
    if (!ver) return { key: presetKey(id, skin), look: null };
    const entry = this.known(id);
    if (!entry || entry.ver < ver) this.request(id, ver);
    return entry?.look ? { key: `${id}@${entry.ver}`, look: entry.look } : { key: presetKey(id, skin), look: null };
  }

  /** 내가 저장했거나 접속할 때 읽은 내 꾸밈을 넣는다. */
  put(row: LookRow) {
    const old = this.mem.get(row.id);
    if (old && old.ver > row.ver) return;
    this.mem.set(row.id, { ver: row.ver, look: parseLook(row.look, lookBody()) });
    this.disk.add(row.id);
    try {
      localStorage.setItem(STORE + row.id, JSON.stringify({ ver: row.ver, look: row.look }));
    } catch {
      // 저장 공간이 차면 메모리에만 둔다.
    }
    if (!old || old.ver !== row.ver) this.notify(row.id);
  }

  private notify(id: string) {
    this.pending.add(id);
    if (!this.frame) this.frame = requestAnimationFrame(this.drain);
  }

  /** 한 프레임에 NOTIFY_BUDGET_MS까지 알리고 남은 사람은 다음 프레임에 */
  private readonly drain = () => {
    this.frame = 0;
    const t0 = performance.now();
    for (const id of this.pending) {
      this.pending.delete(id);
      for (const listener of this.listeners) listener(id);
      if (performance.now() - t0 >= NOTIFY_BUDGET_MS) break;
    }
    if (this.pending.size) this.frame = requestAnimationFrame(this.drain);
  };

  private request(id: string, ver: number) {
    if (!UUID.test(id) || (this.asked.get(id) ?? 0) >= ver || (this.queue.get(id) ?? 0) >= ver) return;
    this.queue.set(id, ver);
    if (!this.timer) this.timer = window.setTimeout(() => this.flush(), BATCH_MS);
  }

  private flush() {
    this.timer = 0;
    const wanted = [...this.queue].filter(([id]) => !this.busy.has(id));
    for (const [id] of wanted) this.queue.delete(id);
    for (let i = 0; i < wanted.length; i += CHUNK) void this.load(wanted.slice(i, i + CHUNK));
  }

  private async load(batch: [string, number][]) {
    const ids = batch.map(([id]) => id);
    for (const id of ids) this.busy.add(id);
    this.stats.requests++;
    const rows = await fetchLooks(ids);
    for (const id of ids) this.busy.delete(id);
    if (!rows) {
      this.stats.failures++;
      const again = batch.filter(([id]) => {
        const n = (this.fails.get(id) ?? 0) + 1;
        this.fails.set(id, n);
        return n < RETRY_MAX;
      });
      // 다시 받을 때까지 바란 버전은 물어본 것으로 둔다(그보다 높은 버전이 오면 바로 받음).
      for (const [id, ver] of batch) this.asked.set(id, Math.max(ver, this.asked.get(id) ?? 0));
      window.setTimeout(() => {
        for (const [id, ver] of again) {
          if ((this.asked.get(id) ?? 0) === ver) this.asked.set(id, ver - 1);
          this.request(id, ver);
        }
      }, RETRY_MS);
    } else {
      for (const [id] of batch) this.fails.delete(id);
      this.stats.rows += rows.length;
      for (const [id, ver] of batch) this.asked.set(id, Math.max(ver, this.asked.get(id) ?? 0));
      for (const row of rows) this.put(row);
    }
    // 받는 동안 더 높은 버전을 바랐으면 다시 받는다(request가 asked를 보고 거름).
    if (this.queue.size && !this.timer) this.timer = window.setTimeout(() => this.flush(), BATCH_MS);
  }
}

export const lookCache = new LookCache();

/** 접속할 때 내 꾸밈을 한 번 읽는다(틀과 함께 읽고, 틀이 온 뒤에 넣는다). 못 읽으면 localStorage에 남은 것을 쓴다. */
export async function loadMyLook(id: string) {
  const [row] = await Promise.all([myLook(id), loadLookBody()]);
  if (row) lookCache.put(row);
}
