import type { Adventure } from '../game/adventure';
import type { AdvView, AdvWeapon } from '../net/adventure';
import { supabase } from '../net/supabase';
import { element } from './dom';

/**
 * 모험 창 시험 조작판(로컬 개발 서버 전용, 2026-12-01 사용자 "컬렉션창에서 무기를 선택하면 얻기 빼기 등의 쉬운 시뮬레이터").
 * adventure.ts가 import.meta.env.DEV일 때만 이 파일을 불러온다. `npm run build`에는 들어가지 않는다.
 * 쓰기는 개발 서버 플러그인(scripts/adv-testkit/devpanel.mjs)이 로컬 DB에 한다. 운영 DB·서버 함수는 쓰지 않는다.
 * 그리기는 창이 다시 그릴 때(탭·서버 값이 바뀔 때)와 누른 뒤에만 한다. 매 프레임 하는 일은 없다.
 */

const PATH = '/__adv-dev';

// 조작판 모양(이 파일에만 둔다: style.css에 넣으면 빌드 CSS에 남음). 점선 테로 게임 화면과 나눈다.
const CSS = `
.adv-dev { border: 2px dashed #c0563f; padding: 4px 6px; margin: 6px 0; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; font-size: 13px; }
.adv-dev-inline { display: inline-flex; flex-direction: row; gap: 4px; border-width: 1px; padding: 1px 4px; margin: 0 0 0 8px; vertical-align: middle; font-weight: 400; }
.adv-dev-weapon { flex-direction: row; align-items: center; flex-wrap: wrap; }
.adv-dev-tag { align-self: flex-start; padding: 0 4px; color: #fff; background: #c0563f; font-size: 11px; font-weight: 700; }
.adv-dev-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.adv-dev-field { display: inline-flex; align-items: center; gap: 3px; }
.adv-dev-input { width: 74px; font: inherit; padding: 1px 3px; }
.adv-dev-select { font: inherit; max-width: 220px; }
.adv-dev-btn { padding: 2px 8px; }
.adv-dev-note, .adv-dev-count { opacity: 0.8; }
`;

interface DevState {
  town: { level: string; str: string; def: string; agi: string; luk: string; max_hp: string };
  slots: number;
  slotRange: [number, number];
  bosses: number;
  backup: boolean;
  prodValues: boolean;
  localBackup: boolean;
  presets: string[];
}

export interface DevCtx {
  adventure: Adventure;
  say(text: string): void;
  rerender(): void;
  /** 지금 맵 id */
  mapId(): string;
}

function btn(parent: HTMLElement, text: string, onClick: () => void, cls = 'adv-btn adv-dev-btn') {
  const b = element(cls, parent, 'button') as HTMLButtonElement;
  b.type = 'button';
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

function numField(parent: HTMLElement, label: string, value: string | number, min = 0) {
  const f = element('adv-dev-field', parent, 'label');
  element('adv-dev-label', f, 'span').textContent = label;
  const input = element('adv-dev-input', f, 'input') as HTMLInputElement;
  input.type = 'number';
  input.min = String(min);
  input.step = '1';
  input.value = String(value);
  return input;
}

export class AdvDev {
  private state: DevState | null = null;
  private busy = false;
  /** 바뀌면 창이 다시 그린다(renderKey) */
  version = 0;

  constructor(private readonly ctx: DevCtx) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    void this.load();
  }

  private async post(op: string, body: Record<string, unknown> = {}) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { error: '로그인한 뒤에 쓰세요.' };
    try {
      const r = await fetch(PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ op, ...body }),
      });
      return (await r.json()) as { ok?: boolean; result?: unknown; state?: DevState; error?: string };
    } catch {
      return { error: '개발 서버에 닿지 않습니다.' };
    }
  }

  /** 조작판 값을 다시 읽는다(창을 열 때, 처음 한 번) */
  async load() {
    const r = await this.post('state');
    if (r.ok && r.state) {
      this.state = r.state;
      this.version++;
      this.ctx.rerender();
    } else if (r.error) this.ctx.say(`시험: ${r.error}`);
  }

  /** 조작 하나: 보내고, 조작판 값과 모험 창 값을 다시 읽는다(새로고침 없이 숫자가 바뀜). */
  private async run(op: string, body: Record<string, unknown> = {}) {
    if (this.busy) return;
    this.busy = true;
    document.querySelectorAll<HTMLButtonElement>('.adv-dev button').forEach((b) => (b.disabled = true));
    const r = await this.post(op, body);
    if (r.ok) {
      if (r.state) this.state = r.state;
      await this.ctx.adventure.refresh();
      // 되돌리기로 판이 없어졌는데 모험 맵에 서 있으면 다시 불러 시작마을로 간다(서버가 맵을 시작마을로 바꿔 둠).
      // 판 없이 필드에 남지 않게 하는 이 한 경우만 새로 고친다.
      if (!this.ctx.adventure.view?.inRun && this.ctx.mapId().startsWith('adv_')) {
        this.ctx.say('시험: 판이 없어져 시작마을로 갑니다.');
        window.setTimeout(() => location.reload(), 800);
        return;
      }
    }
    this.busy = false;
    this.version++;
    this.ctx.rerender();
    this.ctx.say(r.ok ? `시험: ${String(r.result ?? '')}` : `시험: ${r.error ?? '실패했습니다.'}`);
  }

  private box(parent: HTMLElement, first = false) {
    const box = element('adv-dev', parent);
    if (first) parent.prepend(box);
    element('adv-dev-tag', box, 'span').textContent = '시험';
    return box;
  }

  // ---------- 스텟 탭 ----------
  stats(parent: HTMLElement, view: AdvView) {
    const s = this.state;
    const box = this.box(parent, true);
    if (!s) {
      box.append(' 불러오는 중');
      return;
    }
    const row = element('adv-dev-row', box);
    const t = s.town;
    const level = numField(row, '마을 Lv', t.level, 1);
    const base = numField(row, '베이스 Lv', Math.floor(Number(t.level) / 1000));
    // 베이스 레벨을 고치면 마을 Lv = 베이스 × 1000(나머지는 그대로)
    base.addEventListener('input', () => {
      const b = Math.max(0, Math.floor(Number(base.value) || 0));
      level.value = String(Math.max(1, b * 1000 + ((Number(level.value) || 0) % 1000)));
    });
    level.addEventListener('input', () => (base.value = String(Math.floor((Number(level.value) || 0) / 1000))));
    const str = numField(row, 'STR', t.str);
    const def = numField(row, 'DEF', t.def);
    const agi = numField(row, 'AGI', t.agi);
    const luk = numField(row, 'LUK', t.luk);
    const hp = numField(row, '최대 HP', t.max_hp, 1);
    // BP·판 중은 늘 새로 읽는 창 값(view)으로 본다(판을 시작하거나 싸우면 바뀜)
    const bp = numField(row, view.inRun ? 'BP' : 'BP(판 중만)', view.bp);
    bp.disabled = !view.inRun;
    btn(row, '넣기', () =>
      void this.run('town', {
        town: { level: level.value, str: str.value, def: def.value, agi: agi.value, luk: luk.value, max_hp: hp.value },
        bp: view.inRun ? bp.value : undefined,
      }), 'adv-btn gold adv-dev-btn');

    const row2 = element('adv-dev-row', box);
    const bosses = numField(row2, '처음 잡은 보스: 지역 1~', s.bosses);
    btn(row2, '넣기', () => void this.run('bosses', { n: bosses.value }));

    const row3 = element('adv-dev-row', box);
    element('adv-dev-label', row3, 'span').textContent = '프리셋';
    for (const p of s.presets) btn(row3, p, () => void this.run('preset', { name: p }));
    const row4 = element('adv-dev-row', box);
    btn(row4, '처음으로 되돌리기', () => void this.run('restore')).disabled = !s.backup;
    btn(row4, '운영 세기로', () => void this.run('prodValues')).disabled = s.prodValues;
    btn(row4, '로컬 세기로', () => void this.run('localValues')).disabled = !s.localBackup;
    element('adv-dev-note', row4, 'span').textContent = s.prodValues ? '지금 운영 세기' : '지금 로컬 세기(운영과 다름)';
  }

  // ---------- 장신구 탭 ----------
  gear(parent: HTMLElement, view: AdvView) {
    const s = this.state;
    const box = this.box(parent, true);
    const row = element('adv-dev-row', box);
    const pick = element('adv-dev-select', row, 'select') as HTMLSelectElement;
    const items = [...view.shop].sort((a, b) => (a.kind === b.kind ? a.tier - b.tier || a.id.localeCompare(b.id) : a.kind.localeCompare(b.kind)));
    for (const it of items) {
      const o = element('', pick, 'option') as HTMLOptionElement;
      o.value = it.id;
      o.textContent = `${it.name} ${it.tier}단계${it.shop === false ? ' (드롭)' : ''}`;
    }
    btn(row, '얻기', () => void this.run('giveItem', { id: pick.value }), 'adv-btn gold adv-dev-btn');
    const row2 = element('adv-dev-row', box);
    const [lo, hi] = s?.slotRange ?? [2, 8];
    const slots = numField(row2, `칸 수(${lo}~${hi})`, view.slots, lo);
    slots.max = String(hi);
    btn(row2, '넣기', () => void this.run('slots', { n: slots.value }));
  }

  /** 가진 장신구 카드 아래 [지우기] */
  dropButton(foot: HTMLElement, ownedId: number) {
    const wrap = element('adv-dev adv-dev-inline', foot, 'span');
    btn(wrap, '지우기', () => void this.run('dropItem', { owned: ownedId }));
  }

  // ---------- 컬렉션 탭 ----------
  collectionTop(parent: HTMLElement) {
    const box = this.box(parent, true);
    btn(box, '모두 빼기', () => void this.run('clearWeapons'));
    element('adv-dev-note', box, 'span').textContent = '무기 칸을 누르면 얻기·빼기';
  }

  zoneHead(head: HTMLElement, zoneId: string) {
    const wrap = element('adv-dev adv-dev-inline', head, 'span');
    btn(wrap, '지역 모두 얻기', () => void this.run('zone', { zone: zoneId, give: true }));
    btn(wrap, '지역 모두 빼기', () => void this.run('zone', { zone: zoneId, give: false }));
  }

  weaponFoot(foot: HTMLElement, w: AdvWeapon) {
    const n = this.ctx.adventure.copies(w.id);
    const box = element('adv-dev adv-dev-weapon', foot);
    element('adv-dev-tag', box, 'span').textContent = '시험';
    if (n === 0) btn(box, '얻기', () => void this.run('weapon', { id: w.id, copies: 1 }), 'adv-btn gold adv-dev-btn');
    else btn(box, '빼기', () => void this.run('weapon', { id: w.id, copies: 0 }));
    btn(box, '−', () => void this.run('weapon', { id: w.id, copies: n - 1 })).disabled = n <= 0;
    element('adv-dev-count', box, 'span').textContent = `가진 수 ${n} / 5`;
    btn(box, '+', () => void this.run('weapon', { id: w.id, copies: n + 1 })).disabled = n >= 5;
  }
}

export const createDev = (ctx: DevCtx) => new AdvDev(ctx);
