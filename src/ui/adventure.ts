import { buffText } from '../game/cooking';
import { cookBook } from '../net/cooking';
import { adventureArt, HERO_ART, itemIcon, loadAdventureArt, weaponIcon } from '../art/adventureArt';
import { bigText, type Adventure } from '../game/adventure';
import { bpDots } from '../game/adventureBattle';
import { ADV_STATS, baseLevel, BP_RUN, equipFlat, equipPct, MAX_SLOTS, PER_POINT, slotCap, slotPrice, SPLIT, TOWN_EXP_PER_WIN, TOWN_X, type AdvStat, type AdvStats } from '../game/adventureRules';
import { formatNumber } from '../game/level';
import { myBattleSheet } from '../game/look';
import { goldText } from '../game/gold';
import { adventureAssign, adventureBuy, adventureBuySlot, adventureEquip, adventureSell, adventureSetAuto, adventureSavePreset, adventureEquipWeapon, type AdvEquipFx, type AdvItem, type AdvPreset, type AdvWeapon, type AdvResult, type AdvView, adventureRanking, adventureStartZones, type AdvStartZone, type AdvRanking } from '../net/adventure';
import { bigOf, COUNT, countUp, type Counter } from './countUp';
import { element } from './dom';
import { Modal } from './modal';
import { sound } from '../sound/engine';
import type { SfxKey } from '../sound/catalog';
import { helpButton } from './help';
import type { HelpId } from './helpText';

/**
 * 모험 창(2026-11-17, 기획 docs/balance/dungeon-rework.md 3장, 디자인 세션 시안 adventure-ui.md 4장).
 * 상태 칸(BP, 판, 금화, 베이스 레벨, 마을 골드)과 탭 다섯(들어가기, 스텟, 상점, 장신구, 컬렉션).
 * 창은 서버 값이 바뀌거나(Adventure.version) 탭을 바꾸거나 그림을 다 읽었을 때만 다시 쓴다.
 * 상점과 장신구는 시작마을에서, 판 중이 아닐 때만 된다(서버도 막음). 스텟 탭은 모험 맵에서도 열고, 필드의 스텟 판(I)도 같은 줄을 쓴다.
 * '들어가기' 탭은 큰 버튼 하나다(2026-11-18 모험 손보기): 판이 없으면 새 판으로 입구 맵에, 판 중이면 남긴 맵 입구에 선다.
 */

export const STAT_NAME: Record<AdvStat, string> = { hp: 'HP', atk: 'ATK', def: 'DEF', agi: 'AGI', luc: 'LUC' };
const STAT_DESC: Record<AdvStat, string> = {
  hp: '최대 체력 · 1포인트 +5',
  atk: '주는 피해 · 1포인트 +1',
  def: '받는 피해 줄임 · 1포인트 +3',
  agi: '연속 공격·크리티컬 확률 · 1포인트 +1',
  luc: '금화·무기·크리티컬 · 1포인트 +1',
};

type Tab = 'enter' | 'stats' | 'shop' | 'gear' | 'collection';
const TABS: [Tab, string][] = [
  ['enter', '들어가기'],
  ['stats', '스텟'],
  ['shop', '상점'],
  ['gear', '장신구'],
  ['collection', '컬렉션'],
];

/** 탭마다 ? 설명 글(helpText.ts) */
const TAB_HELP: Record<Tab, HelpId> = { enter: 'advEnter', stats: 'advStats', shop: 'advShop', gear: 'advGear', collection: 'advCollection' };

/** 서버 오류 글을 보이는 말로 */
const FAIL: Record<string, string> = {
  'not enough gold': '마을 골드가 모자랍니다.',
  'item locked': '아직 상점에 나오지 않은 물건입니다.',
  'slot locked': '보스를 더 잡아야 칸이 열립니다.',
  'one of a kind': '같은 종류의 장신구는 하나만 낄 수 있습니다.',
  'not at the gate': '시작마을의 모험하기 포탈에서만 할 수 있습니다.',
  'in run': '모험 중에는 할 수 없습니다.',
  'no run': '모험 중이 아닙니다.',
  'no monster': '여기에는 몬스터가 없습니다.',
  'bad map': '갈 수 없는 맵입니다.',
  'not enough points': '남은 포인트가 모자랍니다.',
  'bad points': '포인트는 0 이상의 정수로 적어 주세요.',
  'bad slot': '없는 칸입니다.',
  'not owned': '가지고 있지 않은 장신구입니다.',
  'weapon not owned': '가지고 있지 않은 무기입니다.',
  'no bp': 'BP가 없습니다.',
  'too fast': '잠시 뒤에 다시 해 주세요.',
  'zone locked': '아직 열리지 않은 지역입니다.',
  'bad zone': '없는 지역입니다.',
  'not in the field': '이 맵에서는 싸울 수 없습니다.',
  'bad preset name': '이름은 1~8자로 적어 주세요.',
  'bad preset': '스텟마다 0~10, 합 1 이상으로 적어 주세요.',
};
export const failText = (reason: string) => FAIL[reason] ?? '잠시 후 다시 해 주세요.';
/** 장신구 끼기·빼기에서만 다르게 보이는 오류 글(판 중 다른 맵, 2026-12-01) */
export const EQUIP_FAIL: Record<string, string> = { 'not in the field': '지금 맵에서는 바꿀 수 없습니다.' };

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;

export function itemEffect(item: AdvItem) {
  switch (item.kind) {
    case 'gem': {
      // 보석은 그 스텟 고정 포인트(2026-11-19 사용자 "보석은 %로 하지않고, 절대값으로 한다."): 화면은 HP × 5, DEF × 3(무기 고정 수치와 같음)
      // 균형의 보석(stat 'all', 2026-12-01)은 다섯 스텟을 모두 적는다.
      if (item.stat === 'all') return ADV_STATS.map((s) => `${STAT_NAME[s]} +${formatNumber(item.value * PER_POINT[s])}`).join(' · ');
      const stat = item.stat ?? 'hp';
      return `${STAT_NAME[stat]} +${formatNumber(item.value * PER_POINT[stat])}`;
    }
    case 'learn':
      return `경험치 +${pct(item.value)}`;
    case 'pouch':
      return `금화 +${pct(item.value)}`;
    case 'combo':
      return `콤보 확률 +${pct(item.value)}p, 상한 ${pct(item.value2 ?? 0.5)}`;
    case 'sharp':
      return `크리티컬 피해 ×${item.value}`;
    case 'leech':
      return `때린 피해의 ${pct(item.value)} 회복`;
    case 'endure':
      return item.value >= 1 ? '0이 될 때 한 번 1로 버팀' : `0이 될 때 ${pct(item.value)} 확률로 한 번 1로 버팀`;
    case 'ward':
      return `받는 피해 −${pct(item.value)}`;
    case 'hunt':
      return `보스·중간 보스·수문장에게 주는 피해 +${pct(item.value)}`;
    case 'first':
      return `첫 턴 공격 피해 +${pct(item.value)}`;
  }
}

/** 작은 줄 하나를 [글, 클래스] 조각으로 만든다(서버 글은 textContent로만 넣는다). */
function line(cls: string, parent: HTMLElement, parts: (string | [string, string])[], tag = 'div') {
  const el = element(cls, parent, tag);
  for (const part of parts) {
    if (typeof part === 'string') el.append(part);
    else element(part[1], el, part[1] === 'b' ? 'b' : 'span').textContent = part[0];
  }
  return el;
}

export function button(cls: string, parent: HTMLElement, text: string, onClick: () => void, disabled = false) {
  const b = element(cls, parent, 'button') as HTMLButtonElement;
  b.type = 'button';
  b.textContent = text;
  b.disabled = disabled;
  b.addEventListener('click', onClick);
  return b;
}

/** 서버 함수를 부르고 값을 바꾼다. 실패하면 say로 이유를 보인다. */
export async function adventureCall(
  adventure: Adventure,
  call: () => Promise<AdvView | string>,
  say: (text: string) => void,
  done = '',
  okSound?: SfxKey,
  fail?: Record<string, string>,
) {
  const view = await call();
  if (typeof view === 'string') {
    sound.play('deny');
    say(fail?.[view] ?? failText(view));
    return false;
  }
  if (okSound) sound.play(okSound);
  adventure.set(view);
  say(done);
  return true;
}

/** 장신구 끼기·빼기가 되는지(서버 adventure_equip과 같음): 판 밖이면 시작마을, 판 중이면 그 판의 필드 */
export const canSwapTrinkets = (view: AdvView, mapId: string) => (view.inRun ? mapId === view.runMap : mapId === 'plains');

/** 남은 포인트(서버가 글자로 보냄)를 BigInt로. 못 읽으면 0 */
function pointsOf(text: string) {
  try {
    return BigInt(text.split('.')[0]);
  } catch {
    return 0n;
  }
}

/** adventure_assign에 보낼 값: 안전한 정수면 숫자, 더 크면 글자(서버 numeric) */
const assignArg = (v: bigint) => (v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v.toString());

/** 서버가 나누기 셋을 보내지 않을 때(SQL 20261128300000 전) 쓰는 처음 값: 모두 추천대로 비율 */
const DEFAULT_PRESETS: AdvPreset[] = [1, 2, 3].map((n) => ({ name: `나누기 ${n}`, ...SPLIT }));
const presetsOf = (view: AdvView) => (view.presets?.length === 3 ? view.presets : DEFAULT_PRESETS);
/** 버튼 아래 작은 비율 글 "3:3:1:1:0"(HP : ATK : DEF : AGI : LUC) */
const ratioText = (r: AdvStats) => ADV_STATS.map((k) => r[k]).join(':');

/**
 * 스텟 줄(창의 스텟 탭과 필드의 스텟 판, 디자인 세션 시안 adventure-ui.md 13절, 2026-11-28 기획 growth-1127.md 8-5·9-4).
 * 위에 [추천대로 (3 : 3 : 1 : 1)] [고르게], 그 아래 [나누기 1] [나누기 2] [나누기 3](이름만, 아래 작은 글씨로 비율과 [고치기]),
 * 스텟마다 [+1] [+10] [+100] [절반] [전부]. 누르면 바로 나눈다(adventure_assign).
 * 추천대로는 HP 3 : ATK 3 : DEF 1 : AGI 1, 나누기 1~3은 저장한 비율, 고르게는 다섯 스텟에 똑같이 나누고 나머지는 남긴다.
 * 절반은 남은 포인트의 반(내림, 적어도 1), 전부는 남은 포인트 모두다. 남은 포인트보다 큰 버튼은 꺼 둔다.
 * 계산은 화면이 하고 남은 포인트는 큰 수일 수 있어 BigInt로 센다.
 * 스텟 다섯 줄 아래 전투 수치(combatRows), 맨 아래 저절로 나누기 줄([추천대로] [나누기 1~3] 가운데 고른 것이 밝음).
 * 저절로 나누기에서 고른 비율의 버튼을 돌려준다(레벨 업 창의 "나누고 닫기"가 누름).
 * view가 바뀔 때만 부른다(창은 Adventure.version, 필드 판은 panelVersion). 매 프레임 하는 일은 없다.
 */
export function statRows(parent: HTMLElement, adventure: Adventure, view: AdvView, compact: boolean, say: (text: string) => void): HTMLButtonElement {
  const points = pointsOf(view.points);
  const top = element('adv-points', parent);
  line('adv-points-left', top, ['남은 포인트 ', [bigText(view.points), 'b']]);
  if (!compact) element('adv-status-dim', top).textContent = `모험 Lv. ${bigText(view.level)}`;
  const buttons: HTMLButtonElement[] = [];
  // 누른 뒤 서버 값이 올 때까지 모두 끈다(두 번 눌러 모자란 포인트를 보내지 않게). 실패하면 다시 켠다.
  const send = (values: Partial<Record<AdvStat, bigint>>, done: string) => {
    const on = buttons.filter((b) => !b.disabled);
    for (const b of on) b.disabled = true;
    const args = Object.fromEntries(ADV_STATS.map((k) => [k, assignArg(values[k] ?? 0n)])) as Record<AdvStat, number | string>;
    void adventureCall(adventure, () => adventureAssign(args), say, done, 'stat_up').then((ok) => {
      if (!ok) for (const b of on) b.disabled = false;
    });
  };
  // 비율 r로 나눌 버튼: unit = 남은 포인트 ÷ 다섯 합(내림), 나머지는 남긴다(서버 저절로 나누기와 같음). unit이 0이면 꺼 둔다.
  const ratioButton = (cls: string, host: HTMLElement, text: string, r: AdvStats, done: string) => {
    const parts = BigInt(ADV_STATS.reduce((a, k) => a + r[k], 0));
    const unit = parts > 0n ? points / parts : 0n;
    const b = button(cls, host, text, () => send(Object.fromEntries(ADV_STATS.map((k) => [k, unit * BigInt(r[k])])), done), unit === 0n);
    buttons.push(b);
    return b;
  };
  const quick = element('adv-quick', parent);
  const recommend = ratioButton('adv-btn', quick, '추천대로 (3 : 3 : 1 : 1)', SPLIT, '추천대로 나눴습니다.');
  const even = points / 5n;
  const evenly = button('adv-btn', quick, '고르게', () => send(Object.fromEntries(ADV_STATS.map((k) => [k, even])), '고르게 나눴습니다.'), even === 0n);
  buttons.push(evenly);
  const presets = presetsOf(view);
  const presetRow = element('adv-presets', parent);
  const presetButtons = presets.map((p, i) => {
    const cell = element('adv-preset', presetRow);
    const b = ratioButton('adv-btn', cell, p.name, p, `${p.name}대로 나눴습니다.`);
    b.title = p.name; // 좁은 판에서 이름이 줄임표로 잘릴 때
    const foot = element('adv-preset-foot', cell);
    element('adv-preset-ratio', foot, 'span').textContent = ratioText(p);
    button('adv-preset-edit', foot, '고치기', () => editPreset(parent, adventure, i + 1, p));
    return b;
  });
  const half = points >= 2n ? points / 2n : points;
  const list = element('adv-stats', parent);
  const p = view.power;
  for (const k of ADV_STATS) {
    const row = element('adv-stat', list);
    element('adv-stat-key', row).textContent = STAT_NAME[k];
    const mid = element('', row);
    element('adv-stat-value', mid).textContent = bigText(p[k]);
    element('adv-stat-desc', mid).textContent = compact ? STAT_DESC[k] : `${STAT_DESC[k]} · 나눈 포인트 ${bigText(view.spent[k])} · 마을 +${bigText(p.town[k] * TOWN_X)}${p.townBonus?.[k] ? ` (+${pct(p.townBonus[k])})` : ''} · 무기 +${bigText(p.flat?.[k] ?? 0)}${p.gem?.[k] ? ` · 보석 +${bigText(p.gem[k])}` : ''}`;
    const add = element('adv-stat-add', row);
    const steps: [string, bigint][] = [['+1', 1n], ['+10', 10n], ['+100', 100n], ['절반', half], ['전부', points]];
    for (const [label, amount] of steps) {
      buttons.push(button('adv-step wide', add, label, () => send({ [k]: amount }, `${STAT_NAME[k]}에 ${bigText(amount.toString())} 나눴습니다.`), amount <= 0n || amount > points));
    }
  }
  combatRows(parent, view, compact);
  // 저절로 나누기 줄: 켜기 상자(누르면 켜고 끔)와 쓸 비율 넷. 휴대폰 폭의 창과 필드 판은 나누기 버튼을 숫자만(CSS adv-auto-num).
  const auto = element('adv-auto', parent);
  const toggle = element(`adv-toggle${view.auto ? ' on' : ''}`, auto);
  element('adv-toggle-box', toggle);
  const label = element('', toggle, 'span');
  element('adv-auto-long', label, 'span').textContent = '레벨이 오르면 ';
  label.append('저절로 나누기');
  toggle.addEventListener('click', () => void adventureCall(adventure, () => adventureSetAuto(!view.auto), say));
  const chosen = view.autoPreset ?? 0;
  const picks = element('adv-auto-picks', auto);
  for (let n = 0; n <= presets.length; n++) {
    const b = button(`adv-btn adv-auto-pick${n === chosen ? ' chosen' : ''}`, picks, n ? '' : '추천대로', () => {
      if (n !== chosen) void adventureCall(adventure, () => adventureSetAuto(view.auto, n), say);
    });
    b.setAttribute('aria-pressed', String(n === chosen));
    if (n) {
      b.setAttribute('aria-label', presets[n - 1].name);
      element('adv-auto-full', b, 'span').textContent = presets[n - 1].name;
      element('adv-auto-num', b, 'span').textContent = String(n);
    }
  }
  return (chosen && presetButtons[chosen - 1]) || recommend;
}

/** 배율 글: 소수 둘째 자리(×2.75, 기획 9-1 끝) */
const times = (v: number) => `×${v.toFixed(2)}`;
/** 줄이는 몫 글: "−49.4%"(0이면 "0%") */
const cut = (v: number) => {
  const t = pct(v);
  return t === '0%' ? t : `−${t}`;
};
const NO_VALUE = '-';

/**
 * 전투 수치(2026-11-28 사용자 요청, 기획 growth-1127.md 9-1·9-4). 내 능력 값 숫자만 보이고 이길 확률이나 설명은 넣지 않는다.
 * 레벨이 드는 다섯(크리티컬, 연속 공격, 받는 피해, 판 금화, 무기 드랍)은 서버 view.combat(지금 판 레벨 기준), 나머지는 view.power.fx다.
 * 판이 없으면 레벨이 드는 다섯은 "-", 지역이 없는 맵은 받는 피해만 "-". 흡혈·버팀은 0이면 숨긴다.
 * 창(compact 아님): 머리글 "전투 수치 · Lv. n 상대"와 두 칸 격자, 괄호 몫(휴대폰 폭에서는 CSS가 한 줄에 하나로 바꾸고 괄호를 숨김).
 * 필드 판(compact): 머리글·괄호 없이 줄바꿈되는 세 줄.
 */
function combatRows(parent: HTMLElement, view: AdvView, compact: boolean) {
  const c = view.combat;
  if (!c) return;
  const fx = view.power.fx;
  const crit = c.crit === null ? NO_VALUE : pct(c.crit);
  const combo = c.combo === null ? NO_VALUE : pct(c.combo);
  const taken = c.taken === null ? NO_VALUE : cut(1 - c.taken);
  const gold = c.goldMul === null ? NO_VALUE : times(c.goldMul);
  const drop = c.dropMul === null ? NO_VALUE : times(c.dropMul);
  const exp = `+${pct(fx.exp)}`;
  const critMul = times(fx.critMul);
  const comboMax = pct(fx.comboMax);
  const leech = fx.leech > 0 ? pct(fx.leech) : '';
  const endure = fx.endure.map(([chance]) => pct(chance)).join(' · ');
  // 새 장신구 둘(2026-12-01): 낀 때만 보인다
  const hunt = (fx.hunt ?? 0) > 0 ? `+${pct(fx.hunt ?? 0)}` : '';
  const first = (fx.first ?? 0) > 0 ? `+${pct(fx.first ?? 0)}` : '';
  if (compact) {
    const box = element('adv-combat-lines', parent);
    const row = (items: [string, string, string?][]) => {
      const el = element('adv-cb-line', box);
      items.forEach(([key, value, rest], i) => {
        if (i) el.append(' · ');
        const item = element('adv-cb-item', el, 'span');
        element('adv-cb-key', item, 'span').textContent = key;
        item.append(' ');
        element('', item, 'b').textContent = value;
        if (rest) item.append(` ${rest}`);
      });
    };
    row([['크리티컬', crit, critMul], ['연속 공격', combo, `(상한 ${comboMax})`]]);
    row([['받는 피해', taken], ['경험치', exp], ['금화', gold], ['드랍', drop]]);
    const extra: [string, string][] = [];
    if (leech) extra.push(['흡혈', leech]);
    if (endure) extra.push(['버팀', endure]);
    if (hunt) extra.push(['보스 피해', hunt]);
    if (first) extra.push(['첫 턴 피해', first]);
    if (extra.length) row(extra);
    return;
  }
  element('adv-combat-head', parent).textContent = c.level === null ? '전투 수치' : `전투 수치 · Lv. ${bigText(c.level)} 상대`;
  const grid = element('adv-combat', parent);
  const cell = (key: string, value: string, sub: (string | [string, string])[] = [], paren: string[] = [], short = false) => {
    const el = element(`adv-cb${short ? ' short' : ''}`, grid);
    element('adv-cb-key', el, 'span').textContent = key;
    element('adv-cb-val', el, 'b').textContent = value;
    if (sub.length) line('adv-cb-sub', el, sub, 'span');
    if (paren.length) element('adv-cb-paren', el, 'span').textContent = `(${paren.join(' · ')})`;
  };
  // 괄호 몫: 0인 것은 쓰지 않는다. 장신구 몫 = 합 − 칭호 몫
  const some = (v: number) => v > 1e-9;
  const titleExp = fx.titleExp ?? 0;
  const titleGold = fx.titleGold ?? 0;
  const expParts = [some(fx.exp - titleExp) ? `장신구 +${pct(fx.exp - titleExp)}` : '', some(titleExp) ? `칭호 +${pct(titleExp)}` : ''].filter(Boolean);
  const goldParts =
    c.goldLuc === null
      ? []
      : [`LUC ${times(c.goldLuc)}`, some(fx.gold - titleGold) ? `장신구 +${pct(fx.gold - titleGold)}` : '', some(titleGold) ? `칭호 +${pct(titleGold)}` : ''].filter(Boolean);
  const guard = fx.guard ?? 0;
  cell('크리티컬', crit, ['· ', ['피해 ', 'adv-cb-wide'], critMul]);
  cell('연속 공격', combo, [`· 상한 ${comboMax}`]);
  cell('받는 피해', taken, [], c.taken !== null && some(guard) ? [`막기 −${pct(guard)}`] : []);
  cell('판 경험치', exp, [], expParts);
  cell('판 금화', gold, [], goldParts);
  cell('무기 드랍', drop);
  if (leech) cell('흡혈', leech, [], [], true);
  if (endure) cell('버팀', endure, [], [], true);
  if (hunt) cell('보스 피해', hunt, [], [], true);
  if (first) cell('첫 턴 피해', first, [], [], true);
}

/**
 * 나누기 [고치기] 창(기획 8-5, modal.ts): 이름 칸, HP·ATK·DEF·AGI·LUC 숫자 칸(0~10), [저장] [닫기].
 * 저장하면 서버(adventure_save_preset)가 범위를 다시 보고 view를 돌려준다. 못 저장하면 창에 까닭을 쓰고 닫지 않는다.
 */
function editPreset(from: HTMLElement, adventure: Adventure, slot: number, preset: AdvPreset) {
  const root = from.closest<HTMLElement>('#hud') ?? document.body;
  const modal = new Modal(root, 'adv-preset-modal', preset.name);
  const form = element('adv-preset-form', modal.box);
  const nameField = element('adv-preset-field name', form, 'label');
  element('adv-preset-label', nameField, 'span').textContent = '이름';
  const name = element('adv-preset-input', nameField, 'input') as HTMLInputElement;
  name.type = 'text';
  name.autocomplete = 'off';
  name.maxLength = 8;
  name.value = preset.name;
  const nums = element('adv-preset-nums', form);
  const inputs = ADV_STATS.map((k) => {
    const field = element('adv-preset-field', nums, 'label');
    element('adv-preset-label', field, 'span').textContent = STAT_NAME[k];
    const input = element('adv-preset-input', field, 'input') as HTMLInputElement;
    input.type = 'number';
    input.min = '0';
    input.max = '10';
    input.step = '1';
    input.inputMode = 'numeric';
    input.value = String(preset[k]);
    return input;
  });
  const error = element('modal-error', modal.box);
  const save = modal.button(
    '저장',
    async () => {
      const label = name.value.trim();
      const values = inputs.map((input) => Number(input.value));
      const fail =
        label.length < 1 || [...label].length > 8
          ? 'bad preset name'
          : values.some((v) => !Number.isInteger(v) || v < 0 || v > 10) || values.reduce((a, b) => a + b, 0) < 1
            ? 'bad preset'
            : null;
      const view = fail ?? (await adventureSavePreset(slot, { name: label, ...(Object.fromEntries(ADV_STATS.map((k, i) => [k, values[i]])) as AdvStats) }));
      if (typeof view === 'string') {
        sound.play('deny');
        error.textContent = failText(view);
        return false;
      }
      adventure.set(view);
      return undefined;
    },
    true,
  );
  modal.button('닫기', () => undefined);
  for (const input of [name, ...inputs])
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save.click();
    });
  window.setTimeout(() => name.select(), 0);
}

/**
 * 귀환 확인 창(디자인 세션 시안 adventure-ui.md 13절). [귀환]을 누르면 onYes.
 */
export function confirmReturn(root: HTMLElement, onYes: () => void) {
  const modal = new Modal(root, 'adv-confirm', '귀환할까요?');
  element('adv-confirm-text', modal.box).textContent = '귀환하면 이번 모험이 끝납니다. 얻은 경험치와 금화를 마을로 가져갑니다.';
  modal.button('계속하기', () => undefined);
  modal.button('귀환', () => onYes(), true);
  return modal;
}

/** [들어가기] 탭 게임 소개 네 줄(문장은 PM 전달 그대로, 디자인 adventure-ui.md 21-2절) */
const INTRO = [
  '모험은 판마다 새로 시작합니다.',
  '몬스터와 싸워 레벨을 올리고, 지역 보스를 넘어 더 깊은 곳으로 나아갑니다.',
  'BP를 다 쓰거나 귀환하면 판이 끝나고, 경험치와 금화 일부를 마을로 가져갑니다.',
  '모은 무기는 컬렉션에 남아 다음 판에도 힘이 됩니다.',
].join('\n');

export interface AdventureWindowActions {
  /** 판을 열고(판 중이면 이어 하기) 그 판이 있는 모험 맵 입구로 간다. zone은 바로 시작할 깬 지역(없으면 첫 지역부터) */
  enter(zone?: string): void;
  /** 지금 맵 id(상점이 되는지, 필드인지 보려고) */
  mapId(): string;
}

export class AdventureWindow {
  private readonly root: HTMLElement;
  private readonly status: HTMLElement;
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly message: HTMLElement;
  private readonly body: HTMLElement;
  private tab: Tab = 'enter';
  /** 들어가기 탭의 최고 레벨 순위(탭을 열 때 한 번 읽음, 실시간 구독 없음) */
  private ranking: AdvRanking | null = null;
  private rankingVersion = 0;
  /** 바로 시작할 수 있는 깬 지역(들어가기 탭을 열 때 한 번 읽음)과 고른 지역(null이면 첫 지역부터) */
  private startZones: AdvStartZone[] = [];
  private startZone: string | null = null;
  /** 컬렉션 탭에서 누른 무기 */
  private chosenWeapon: string | null = null;
  private shownKey = '';
  /** 다시 쓴 횟수(성능 확인용) */
  renders = 0;

  constructor(
    parent: HTMLElement,
    private readonly adventure: Adventure,
    private readonly actions: AdventureWindowActions,
  ) {
    this.root = element('office adv-window', parent);
    this.root.hidden = true;
    element('office-title', this.root).textContent = '모험';
    // 콘텐츠 설명 ?(2026-12-05): 지금 고른 탭의 글
    helpButton(this.root, () => TAB_HELP[this.tab]);
    this.status = element('adv-status', this.root);
    const bar = element('adv-tabs', this.root);
    for (const [id, label] of TABS) this.tabs.set(id, button('adv-tab', bar, label, () => this.show(id)));
    this.message = element('adv-message', this.root);
    this.body = element('', this.root);
    button('office-close', this.root, '나가기 (Esc)', () => this.close());
    // 모험 맵 꾸밈 그림 출처(디자인 세션 adventure-maps.md 2절)
    element('adv-credit', this.root).textContent = '모험 맵 그림 일부: Infernus by PVGames (Pioneer Valley Games)';
    adventure.onChange(() => {
      if (!this.root.hidden) this.render();
    });
  }

  get isOpen() {
    return !this.root.hidden;
  }

  private get inField() {
    return this.actions.mapId().startsWith('adv_');
  }

  /** 창을 연다. 서버에서 다시 읽고, 끝난 판의 결과가 있으면 결과 화면을 먼저 띄운다. */
  async open(tab: Tab = this.inField ? 'stats' : 'enter') {
    this.tab = tab;
    this.startZone = null;
    if (tab === 'enter') this.loadEnter();
    this.message.textContent = '';
    if (this.root.hidden) sound.play('ui_open');
    this.root.hidden = false;
    this.shownKey = '';
    this.render();
    if (!adventureArt) void loadAdventureArt().then(() => this.rerender());
    const result = await this.adventure.refresh();
    if (typeof result === 'string') this.say(failText(result));
    else if (result) showAdventureResult(this.root.parentElement!, result, this.adventure);
  }

  close() {
    if (!this.root.hidden) sound.play('ui_close');
    this.root.hidden = true;
  }

  private show(tab: Tab) {
    if (tab === 'enter' && this.tab !== 'enter') this.loadEnter();
    this.tab = tab;
    this.message.textContent = '';
    this.rerender();
  }

  private loadEnter() {
    void this.loadRanking();
    void this.loadStartZones();
  }

  /** 바로 시작할 수 있는 지역을 읽는다. 못 읽으면 줄 없이 첫 지역부터만 된다. */
  private async loadStartZones() {
    const zones = await adventureStartZones();
    const next = typeof zones === 'string' ? [] : zones;
    if (JSON.stringify(next) === JSON.stringify(this.startZones)) return;
    this.startZones = next;
    if (!next.some((z) => z.zone === this.startZone)) this.startZone = null;
    this.rerender();
  }

  /** 최고 레벨 순위를 한 번 읽는다(들어가기 탭을 열 때). */
  private async loadRanking() {
    const r = await adventureRanking();
    if (typeof r === 'string') return;
    this.ranking = r;
    this.rankingVersion++;
    this.rerender();
  }

  private rerender() {
    this.shownKey = '';
    if (!this.root.hidden) this.render();
  }

  /** 다시 그릴지 가르는 값(서버 값, 순위, 탭, 고른 무기, 그림, 맵, 무기 목록) */
  private renderKey() {
    return `${this.adventure.version}|${this.rankingVersion}|${this.tab}|${this.chosenWeapon}|${adventureArt ? 1 : 0}|${this.actions.mapId()}|${this.adventure.weapons.length}`;
  }

  private say = (text: string) => {
    this.message.textContent = text;
  };

  private render() {
    const view = this.adventure.view;
    for (const [id, b] of this.tabs) {
      b.classList.toggle('chosen', id === this.tab);
      b.querySelector('.adv-badge')?.remove();
    }
    if (!view) {
      this.status.textContent = '불러오는 중입니다.';
      this.body.replaceChildren();
      return;
    }
    const key = this.renderKey();
    if (key === this.shownKey) return;
    this.shownKey = key;
    this.renders++;
    if (view.points !== '0') element('adv-badge', this.tabs.get('stats')!, 'span').textContent = bigText(view.points);
    this.renderStatus(view);
    this.body.replaceChildren();
    if (this.tab === 'enter') this.renderEnter(view);
    else if (this.tab === 'stats') this.renderStats(view);
    else if (this.tab === 'shop') this.renderShop(view);
    else if (this.tab === 'gear') this.renderGear(view);
    else this.renderCollection(view);
  }

  /**
   * 상태 칸(두 칸 격자, 휴대폰도 두 칸): [BP | 금화] [모험 줄 또는 베이스 레벨 | 마을 골드] [베이스 레벨(모험 중)].
   * 베이스 레벨 줄에 오르는 조건 글은 쓰지 않는다(2026-11-18 PM, 안내 문구 규칙).
   */
  private renderStatus(view: AdvView) {
    const s = this.status;
    s.replaceChildren();
    bpDots(s, view.inRun ? view.bp : BP_RUN);
    line('adv-status-right', s, ['금화 ', [bigText(view.runGold), 'adv-coin']]);
    const baseText = `베이스 레벨 ${baseLevel(Number(view.townLevel))} (모험 스텟 ×${view.power.mul})`;
    if (view.inRun) line('', s, ['모험 ', [`Lv. ${bigText(view.level)}`, 'b'], ' · 남은 포인트 ', [bigText(view.points), 'adv-gold']]);
    else element('adv-status-dim', s).textContent = baseText;
    line('adv-status-right', s, [[goldText(BigInt(view.townGold)), 'adv-gold']]);
    if (view.inRun) element('adv-status-dim', s).textContent = baseText;
    // 음식(2026-12-27 요리): 판 중에는 이 판에 붙은 것, 아니면 먹어 둔 것. 이름과 +%만
    const meal = view.inRun ? view.power.food : cookBook.meal;
    if (meal) element('adv-status-dim adv-food', s).textContent = `${meal.name} ${buffText(meal.stat, meal.pct)}`;
  }

  private renderEnter(view: AdvView) {
    const label = this.inField ? '모험 중입니다' : view.inRun ? `이어 하기 (BP ${view.bp})` : '들어가기';
    if (!this.inField && !view.inRun) this.renderStartZones(view);
    button('adv-go', this.body, label, () => this.actions.enter(view.inRun ? undefined : (this.startZone ?? undefined)), this.inField);
    // 게임 소개(2026-11-18 사용자 "모험하기에서 첫번째 패널에 들어가기 인 곳에 게임에 대한 간단한 설명이 있으면 좋겠다.",
    // "처음 열었을때, 게임 소개도 네모난 칸 안에 들어가도록 한다." 사용자가 직접 원한 안내라 안내 문구 규칙의 예외, 이 탭에만).
    element('adv-intro', this.body).textContent = INTRO;
    this.renderRanking();
  }

  /**
   * 시작 지역 고르기(2026-12-24 사용자 "깬 지역부터 시작"): 첫 지역과 깬 지역의 이름, 판 레벨, BP만 보인다. 깬 지역이 없으면 줄이 없다.
   * 고르면 표시만 바꾼다(창을 다시 그리지 않아 스크롤이 남는다).
   */
  private renderStartZones(view: AdvView) {
    const first = view.zones[0];
    if (!this.startZones.length || !first) return;
    const list = element('adv-start', this.body);
    list.setAttribute('role', 'radiogroup');
    list.setAttribute('aria-label', '시작 지역');
    const rows: [string | null, HTMLButtonElement][] = [];
    const paint = () => {
      for (const [zone, b] of rows) {
        b.classList.toggle('chosen', zone === this.startZone);
        b.setAttribute('aria-checked', String(zone === this.startZone));
      }
    };
    const add = (zone: string | null, name: string, level: string, bp: number) => {
      const b = button('adv-start-row', list, '', () => {
        this.startZone = zone;
        paint();
      });
      b.setAttribute('role', 'radio');
      element('adv-start-name', b, 'span').textContent = name;
      element('adv-start-lv', b, 'span').textContent = `Lv. ${bigText(level)}`;
      element('adv-start-bp', b, 'span').textContent = `BP ${bp}`;
      rows.push([zone, b]);
    };
    add(null, first.name, '1', BP_RUN);
    for (const z of this.startZones) add(z.zone, z.name, z.level, z.bp);
    paint();
  }

  /**
   * 최고 레벨 순위(디자인 adventure-ui.md 14절, 시안 rank-board.png): 위 10명(순위, 닉네임, "Lv 41.7만"), 1·2·3위 순위 숫자 색.
   * 내가 10위 안이면 그 줄을 칠하고, 밖이면 "⋯" 뒤에 내 줄, 기록이 없으면 "- 이름 -"을 흐리게. 설명 글은 넣지 않는다.
   */
  private renderRanking() {
    const r = this.ranking;
    if (!r) return;
    element('adv-section', this.body).textContent = '최고 레벨';
    const list = element('adv-rank', this.body);
    const row = (rank: string, name: string, level: string, cls = '') => {
      const el = element(`adv-rank-row${cls}`, list);
      const top = rank === '1' || rank === '2' || rank === '3' ? ` top${rank}` : '';
      element(`adv-rank-n${top}`, el, 'span').textContent = rank;
      element('adv-rank-name', el, 'span').textContent = name;
      element('adv-rank-lv', el, 'span').textContent = level;
    };
    for (const t of r.top) row(String(t.rank), t.name, `Lv. ${bigText(t.level)}`, t.me ? ' me' : '');
    if (r.top.some((t) => t.me)) return;
    element('adv-rank-gap', list).textContent = '⋯';
    if (r.me) row(String(r.me.rank), r.me.name, `Lv. ${bigText(r.me.level)}`, ' me');
    else row('-', r.name ?? '', '-', ' me none');
  }

  private renderStats(view: AdvView) {
    statRows(this.body, this.adventure, view, false, this.say);
    const b = view.power.bonus;
    const t = view.power.townBonus;
    const town = t ? ` + 마을 HP +${pct(t.hp)} · ATK +${pct(t.atk)} · DEF +${pct(t.def)} · AGI +${pct(t.agi)} · LUC +${pct(t.luc)}` : '';
    element('adv-bonus', this.body).textContent =
      `전투 스텟 = (처음 값 + (나눈 포인트 + 마을 스텟 × ${TOWN_X} + 무기·보석 고정 포인트) × 1포인트 효과) × (1 + 컬렉션 HP +${pct(b.hp)} · ATK +${pct(b.atk)} · DEF +${pct(b.def)} · AGI +${pct(b.agi)} · LUC +${pct(b.luc)}${town}) × 베이스 ×${view.power.mul}`;
  }

  /** 상점과 장신구 끼기·팔기가 되는지: 시작마을이고 판 중이 아닐 때(서버도 막음, 기획 3장). 안 되면 버튼만 누를 수 없다(까닭은 쓰지 않음). */
  private gateNote(view: AdvView) {
    return this.actions.mapId() === 'plains' && !view.inRun;
  }

  private renderShop(view: AdvView) {
    const atGate = this.gateNote(view);
    const bosses = view.bosses.length;
    const cap = slotCap(bosses);
    const price = slotPrice(view.slots);
    const slots = element('adv-slots-line', this.body);
    if (price === null) line('', slots, ['장신구 칸 ', [String(view.slots), 'b'], ` / ${MAX_SLOTS} · 모두 열렸습니다`]);
    else line('', slots, ['장신구 칸 ', [String(view.slots), 'b'], ` / ${MAX_SLOTS} · 다음 칸(${view.slots + 1}번째) `, [goldText(price), 'adv-gold']]);
    const lockedSlot = view.slots >= cap;
    button('adv-btn', slots, '칸 늘리기', () => void adventureCall(this.adventure, adventureBuySlot, this.say, '칸을 늘렸습니다.', 'buy'), price === null || lockedSlot || !atGate);

    const ownCount = (id: string) => view.owned.filter((o) => o.item === id).length;
    // 상점에는 shop이 false가 아닌 것만(보석 5·6단계, 4단계 장신구, 균형의 보석 1~6단계는 보스 드랍 전용, 2026-12-01)
    const sold = view.shop.filter((i) => i.shop !== false);
    element('adv-section', this.body).textContent = '보석 · 그 스텟 고정 수치 (여러 개 껴도 됨)';
    const gems = sold.filter((i) => i.kind === 'gem');
    const tiers = [...new Set(gems.map((g) => g.tier))].sort((a, b) => a - b);
    for (const tier of tiers) {
      const row = gems.filter((g) => g.tier === tier);
      const first = row.find((g) => g.stat !== 'all') ?? row[0];
      const locked = first.opens > bosses;
      // 가격은 카드마다 아래에 적는다(2026-12-01 사용자 "보석도 해당 보석 밑에 금액이 나오도록"). 줄 머리는 단계만.
      element('adv-zone-line', this.body).textContent = `${tier}단계`;
      const cards = element('adv-gems', this.body);
      for (const gem of row) {
        const owned = ownCount(gem.id);
        const card = element(`adv-gem${locked ? ' locked' : owned ? ' owned' : ''}`, cards);
        // 균형의 보석은 카드가 좁아 "모든 스텟 +n"(포인트)만 적고, 다섯 스텟 값은 마우스를 올리면 보인다(2026-12-01)
        const all = gem.stat === 'all';
        card.title = all ? `${gem.name} · ${itemEffect(gem)}` : gem.name;
        card.appendChild(itemIcon(gem));
        element('adv-gem-stat', card).textContent = all ? `모든 스텟 +${formatNumber(gem.value)}` : itemEffect(gem);
        element('adv-gem-own', card).textContent = owned ? `가짐 ${owned}` : gem.name.replace('의 보석', '');
        // 휴대폰 좁은 칸에서는 쉼표 뒤에서 줄을 바꾼다(폭 0 공백)
        element('adv-gem-price adv-gold', card).textContent = goldText(BigInt(gem.price)).replaceAll(',', ',​');
        if (!locked) button('', card, '사기', () => void this.buy(gem), !atGate);
      }
    }
    element('adv-section', this.body).textContent = '그 밖의 장신구 · 한 종류에 하나만 낌';
    const items = element('adv-items', this.body);
    for (const item of sold.filter((i) => i.kind !== 'gem')) {
      const locked = item.opens > bosses;
      itemCard(items, item, `${item.name} ${item.tier}단계`, locked ? 'locked' : ownCount(item.id) ? 'owned' : '', (foot) => {
        if (!locked) {
          line('', foot, [[goldText(BigInt(item.price)), 'adv-gold']], 'span');
          button('adv-btn gold', foot, '사기', () => void this.buy(item), !atGate);
        }
      });
    }
  }

  private buy(item: AdvItem) {
    return adventureCall(this.adventure, () => adventureBuy(item.id), this.say, `${item.name} ${item.tier}단계를 샀습니다.`, 'buy');
  }

  private renderGear(view: AdvView) {
    const atGate = this.gateNote(view);
    // 끼기·빼기는 판 중 그 판의 필드에서도 된다(2026-12-01 사용자 "A 전투 사이 무료"). 팔기는 마을만.
    const canSwap = canSwapTrinkets(view, this.actions.mapId());
    const itemOf = (id: string) => view.shop.find((i) => i.id === id);
    element('adv-section', this.body).textContent = `낀 장신구 (칸 ${view.slots} / ${MAX_SLOTS})`;
    const gear = element('adv-gear', this.body);
    for (let s = 1; s <= MAX_SLOTS; s++) {
      if (s > view.slots) {
        element('adv-gear-slot locked', gear);
        continue;
      }
      const worn = view.owned.find((o) => o.slot === s);
      const item = worn && itemOf(worn.item);
      const slot = element(`adv-gear-slot${item ? '' : ' empty'}`, gear);
      if (item) {
        slot.title = `${item.name} ${item.tier}단계 · ${itemEffect(item)}`;
        slot.appendChild(itemIcon(item));
      }
    }
    element('adv-section', this.body).textContent = '가진 장신구';
    const items = element('adv-items', this.body);
    for (const o of view.owned) {
      const item = itemOf(o.item);
      if (!item) continue;
      itemCard(items, item, `${item.name} ${item.tier}단계`, o.slot ? 'owned' : '', (foot) => {
        if (o.slot) {
          element('', foot, 'span').textContent = `${o.slot}번 칸에 낌`;
          button('adv-btn', foot, '빼기', () => void adventureCall(this.adventure, () => adventureEquip(o.slot!, null), this.say, '', 'equip', EQUIP_FAIL), !canSwap);
        } else {
          button('adv-btn gold', foot, '끼기', () => {
            const used = new Set(view.owned.map((x) => x.slot));
            let free = 0;
            for (let s = 1; s <= view.slots && !free; s++) if (!used.has(s)) free = s;
            if (!free) this.say('빈 칸이 없습니다. 먼저 하나를 빼 주세요.');
            else void adventureCall(this.adventure, () => adventureEquip(free, o.id), this.say, '', 'equip', EQUIP_FAIL);
          }, !canSwap);
        }
        // 드랍으로 얻은 것(paid 0)은 [팔기 0G] 대신 [버리기](같은 adventureSell, 2026-12-01)
        const free = BigInt(o.paid) === 0n;
        button('adv-btn', foot, free ? '버리기' : `팔기 ${goldText(BigInt(o.paid) / 2n)}`,
          () => void adventureCall(this.adventure, () => adventureSell(o.id), this.say, free ? '버렸습니다.' : '팔았습니다.'), !atGate);
      });
    }
  }

  /**
   * 컬렉션 탭(디자인 adventure-ui.md 17절 2번): 지역마다 "평원 무기 22 / 27"과 격자(가진 것 밝게, 없는 것 그림자, 낀 무기 금빛 테와 E).
   * 가진 무기를 누르면 고르고, 아래 고정 칸에 그 무기 카드와 [장착]을 보인다. 같은 칸을 다시 누르면 고르기를 푼다. 고른 것이 없으면 낀 무기 카드와 [빼기].
   * 마우스를 올리면 가진 무기 카드를 띄운다(2026-11-21 사용자 "무기도 띄워", 디자인 23절 2번: 장비창과 같게. 고른 무기에는 띄우지 않음).
   */
  private renderCollection(view: AdvView) {
    const adv = this.adventure;
    if (!adv.weapons.length) {
      element('adv-note', this.body).textContent = '무기 목록을 불러오는 중입니다.';
      return;
    }
    const wrap = element('adv-coll-wrap', this.body);
    const foot = element('adv-coll-foot', this.body);
    const tip = floatTip(wrap, adv);
    // 창에 보이는 칸의 아래 절반이면 카드를 칸 위에 띄운다(아래 고정 칸에 가리지 않게)
    const above = (cell: HTMLElement) => cell.getBoundingClientRect().top - this.root.getBoundingClientRect().top > this.root.clientHeight / 2;
    // 누른 칸의 테와 아래 고정 칸만 바꾼다(창 전체를 다시 그리지 않음, 216칸이라 약 80ms 들던 것)
    let chosenCell: HTMLElement | null = null;
    const showFoot = () => {
      foot.replaceChildren();
      const show = adv.weapon(this.chosenWeapon ?? view.mainWeapon);
      foot.hidden = !show || !adv.copies(show.id);
      if (!show || foot.hidden) return;
      const on = show.id === view.mainWeapon;
      weaponCard(foot, adv, show, on ? 'equipped' : 'pick', () => {
        void adventureCall(adv, () => adventureEquipWeapon(on ? null : show.id), this.say, '', 'equip').then((ok) => {
          if (!ok) return;
          this.chosenWeapon = null;
          this.rerender();
        });
      });
    };
    for (const zone of view.zones) {
      const list = adv.weapons
        .filter((w) => w.zone === zone.id)
        .sort((a, b) => Number(a.boss) - Number(b.boss) || a.star - b.star || Number(a.art) - Number(b.art));
      const have = list.filter((w) => adv.copies(w.id) > 0).length;
      element('adv-section', wrap).textContent = `${zone.open ? zone.name : '???'} 무기 ${have} / ${list.length}`;
      const grid = element('adv-collection', wrap);
      for (const w of list) {
        const copies = adv.copies(w.id);
        const slot = weaponSlot(grid, w, { unknown: copies === 0, plus: copies > 1 ? copies - 1 : 0, chosen: w.id === this.chosenWeapon, equipped: w.id === view.mainWeapon });
        if (w.id === this.chosenWeapon) chosenCell = slot;
        if (!copies) continue;
        slot.style.cursor = 'pointer';
        slot.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'mouse' && w.id !== this.chosenWeapon) tip.show(w, slot, above(slot));
        });
        slot.addEventListener('pointerleave', (e) => {
          if (e.pointerType === 'mouse') tip.hide();
        });
        slot.addEventListener('click', () => {
          tip.hide();
          chosenCell?.classList.remove('chosen');
          if (this.chosenWeapon === w.id) {
            chosenCell = null;
            this.chosenWeapon = null;
          } else {
            slot.classList.add('chosen');
            chosenCell = slot;
            this.chosenWeapon = w.id;
          }
          this.shownKey = this.renderKey();
          showFoot();
        });
      }
    }
    // 아래 고정 칸은 격자 뒤에 둔다(sticky라 창 아래에 붙어 보임)
    this.body.append(foot);
    showFoot();
  }
}

/** 소수 한 자리까지(26.25 → 26.3, 40 → 40) */
const oneDecimal = (n: number) => String(Math.round(n * 10) / 10);
const FX_TEXT: Record<AdvEquipFx, (v: number) => string> = {
  crit: (v) => `크리티컬 피해 +${Math.round(v * 100) / 100}`,
  combo: (v) => `콤보 +${oneDecimal(v * 100)}%p`,
  leech: (v) => `흡혈 ${oneDecimal(v * 100)}%`,
  guard: (v) => `받는 피해 −${oneDecimal(v * 100)}%`,
  drop: (v) => `드랍 +${oneDecimal(v * 100)}%`,
};

/**
 * 장착 효과 글(숫자만, 기획 19장 '모험 숫자 다시 맞추기'): "ATK +8,000 · +20% · 크리티컬 피해 +0.25"(고정 수치, %, ★4 이상 특수 효과).
 * 고정 수치는 장착 몫 고정 포인트 × 1포인트 효과(HP × 5, DEF × 3)이고, 무기 지역 보스 레벨로 센다(서버 adventure_power와 같음).
 * 스텟 몫은 무기 행의 equipPct × (1 + 0.25 × 단계).
 */
export function equipEffects(adv: Adventure, w: AdvWeapon, copies: number) {
  const bossLevel = adv.view?.zones.find((z) => z.id === w.zone)?.bossLevel ?? 0;
  const flat = equipFlat(w.equipPct, copies, bossLevel) * PER_POINT[w.stat];
  const out = [`${STAT_NAME[w.stat]} +${formatNumber(flat)}`, `+${oneDecimal(equipPct(w.equipPct, copies) * 100)}%`];
  if (w.equipFx && w.equipFxValue) out.push(FX_TEXT[w.equipFx](w.equipFxValue));
  return out.join(' · ');
}

/** 무기 그림 캔버스(adv-weapons.png 한 칸)를 size px로 */
export function weaponCanvas(art: string, size: number) {
  const c = weaponIcon(art);
  c.style.width = `${size}px`;
  c.style.height = `${size}px`;
  return c;
}

/**
 * 무기 카드(디자인 17절, 대장간 상점 무기 카드와 같은 바탕·테두리): 그림 48px, 이름, 별 + 단계 + 보스/중간 보스, 효과 숫자.
 * state: equipped(장착 표 + [빼기]), pick([장착]). act는 버튼을 누를 때.
 */
/** 버튼 없는 무기 카드(전투 결과 창 얻은 무기에 마우스를 올릴 때, 2026-11-19). copies는 얻은 뒤 가진 수 */
export function weaponInfoCard(parent: HTMLElement, adv: Adventure, w: AdvWeapon, copies: number) {
  return weaponCard(parent, adv, w, 'view', undefined, copies);
}

export function weaponCard(parent: HTMLElement, adv: Adventure, w: AdvWeapon, state: 'equipped' | 'pick' | 'view', act?: () => void, copiesShown?: number) {
  const card = element(`adv-wcard${state === 'equipped' ? ' on' : ''}${state === 'view' ? ' view' : ''}`, parent);
  const copies = copiesShown ?? adv.copies(w.id);
  element('adv-wcard-icon', card).appendChild(weaponCanvas(w.art, 48));
  const body = element('adv-wcard-body', card);
  // 이름 줄은 뺐다(2026-11-19 사용자 "몬스터 이름, 장비이름 굳이 없어도 된다."). 장착 표만 있으면 그 줄을 둔다.
  if (state === 'equipped') element('adv-wcard-tag', element('adv-wcard-head', body), 'span').textContent = '장착';
  const meta = element('adv-wcard-meta', body);
  element('adv-wcard-star', meta, 'span').textContent = '★'.repeat(w.star);
  if (copies > 1) element('adv-wcard-plus', meta, 'span').textContent = ` +${copies - 1}`;
  if (w.boss) element('adv-wcard-kind', meta, 'span').textContent = ' 보스';
  else if (w.mini) element('adv-wcard-kind', meta, 'span').textContent = ' 중간 보스';
  const fx = element('adv-wcard-fx', body);
  fx.textContent = equipEffects(adv, w, copies);
  if (state === 'view') return card;
  const btns = element('adv-wcard-btns', card);
  button(state === 'equipped' ? 'adv-btn' : 'adv-btn gold', btns, state === 'equipped' ? '빼기' : '장착', () => act?.());
  return card;
}

/**
 * 마우스 올림 무기 카드 하나(2026-11-21 사용자 "무기도 띄워", 디자인 adventure-ui.md 23절 2번). 장비창과 컬렉션 탭이 같이 쓴다.
 * 모양은 전투 결과 창 얻은 무기 카드(weaponInfoCard, 버튼 없음)와 같다. host(position: relative) 안에 하나를 두고,
 * 다른 무기로 옮길 때만 카드를 다시 만든다. 칸 아래(above면 위)에 띄우고 왼쪽·오른쪽은 host 폭 안으로 맞춘다.
 */
export function floatTip(host: HTMLElement, adv: Adventure) {
  const tip = element('adv-wtip', host);
  tip.hidden = true;
  let shown: string | null = null;
  return {
    show(w: AdvWeapon, cell: HTMLElement, above: boolean) {
      if (shown !== w.id) {
        tip.replaceChildren();
        weaponCard(tip, adv, w, 'view');
        shown = w.id;
      }
      tip.hidden = false;
      // host가 스크롤되거나 칸이 다른 스크롤 상자 안에 있어도 맞게 화면 좌표로 잰다(칸을 넘을 때 한 번).
      const h = host.getBoundingClientRect();
      const c = cell.getBoundingClientRect();
      const x = c.left - h.left - host.clientLeft + host.scrollLeft + c.width / 2 - tip.offsetWidth / 2;
      const y = c.top - h.top - host.clientTop + host.scrollTop;
      tip.style.left = `${Math.max(0, Math.min(host.clientWidth - tip.offsetWidth, x))}px`;
      tip.style.top = `${above ? y - tip.offsetHeight - 6 : y + c.height + 6}px`;
    },
    hide() {
      tip.hidden = true;
    },
    get open() {
      return !tip.hidden;
    },
  };
}

/** 무기 칸 하나(36px): 별 수, 단계, 낀 무기면 금빛 테와 E(디자인 17절) */
export function weaponSlot(parent: HTMLElement, w: AdvWeapon, opts: { isNew?: boolean; unknown?: boolean; chosen?: boolean; plus?: number; equipped?: boolean }) {
  const box = element(`adv-weapon${opts.isNew ? ' new' : ''}${opts.unknown ? ' unknown' : ''}${opts.chosen ? ' chosen' : ''}${opts.equipped ? ' equipped' : ''}`, parent);
  box.appendChild(weaponIcon(w.art));
  if (!opts.unknown) element('adv-weapon-star', box).textContent = `${w.star}★`;
  if (opts.plus) element('adv-weapon-plus', box).textContent = `+${opts.plus}`;
  if (opts.equipped) element('adv-weapon-on', box).textContent = 'E';
  return box;
}

function itemCard(parent: HTMLElement, item: AdvItem, name: string, cls: string, fillFoot: (foot: HTMLElement) => void) {
  const card = element(`adv-item${cls ? ` ${cls}` : ''}`, parent);
  element('adv-item-icon', card).appendChild(itemIcon(item));
  element('adv-item-name', card).textContent = name;
  element('adv-item-effect', card).textContent = itemEffect(item);
  fillFoot(element('adv-item-foot', card));
}

/**
 * 판이 끝났을 때의 결과 화면(기획 3장 5번, 시안 adventure-ui.md 3장·13절). BP가 0이 되어 끝난 판은 "당신은 죽었습니다.",
 * 귀환한 판은 "마을로 돌아왔습니다."다. 가져가는 양은 둘이 같다. onVillage가 있으면 [마을로], 없으면 [확인] 버튼을 단다.
 */
export function showAdventureResult(root: HTMLElement, result: AdvResult, adventure: Adventure, onVillage?: () => void) {
  const modal = new Modal(root, 'adv-end', '');
  modal.box.parentElement?.classList.add('adv-end-veil');
  modal.box.querySelector('.modal-title')?.remove();
  const art = adventureArt;
  const c = element('', modal.box, 'canvas') as HTMLCanvasElement;
  c.width = 160;
  c.height = 60;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#1c1014';
  g.fillRect(0, 0, 160, 60);
  for (let y = 40; y < 60; y++)
    for (let x = 0; x < 160; x++) {
      const d = Math.hypot((x - 80) / 70, (y - 46) / 14);
      if (d >= 1) continue;
      g.fillStyle = (x + y) & 1 && d > 0.7 ? '#2a1a1e' : '#3a2428';
      g.fillRect(x, y, 1, 1);
    }
  const m = HERO_ART;
  // 죽었으면 쓰러진 모습(bt-down), 귀환했으면 선 모습(bt-idle0). 내 전투 그림이다(2026-12-06, 예전에는 누구든 3번 그림).
  const pose = result.reason === 'bp' ? 4 : 0;
  const hero = myBattleSheet();
  if (hero) g.drawImage(hero, pose * m.cell.w, 0, m.cell.w, m.cell.h, 80 - m.foot.x, 50 - m.foot.y, m.cell.w, m.cell.h);
  else if (art) g.drawImage(art.heroes, pose * m.cell.w, 0, m.cell.w, m.cell.h, 80 - m.foot.x, 50 - m.foot.y, m.cell.w, m.cell.h);
  element('adv-end-title', modal.box).textContent = result.reason === 'bp' ? '당신은 죽었습니다.' : '마을로 돌아왔습니다.';
  sound.play(result.reason === 'bp' ? 'run_dead' : 'run_home');
  const rows = element('adv-end-rows', modal.box);
  const row = (k: string, fill: (v: HTMLElement) => void) => {
    element('adv-end-key', rows).textContent = k;
    fill(element('adv-end-val', rows));
  };
  row('이번 모험', (v) => (v.textContent = `최고 Lv. ${bigText(result.level)} · 이긴 전투 ${result.wins}번 · 진 전투 ${result.losses}번`));
  const counters: Counter[] = [];
  row('경험치', (v) => {
    const to = bigOf(result.townExp);
    const fmt = (n: bigint) => `마을 경험치 +${bigText(n.toString())}`;
    counters.push({ el: element('adv-end-take', v, 'span'), from: 0n, to, fmt });
    element('adv-end-from', v, 'span').textContent = `이긴 전투 ${result.wins}번 × ${TOWN_EXP_PER_WIN.toLocaleString()} · 모험 경험치 ${bigText(result.exp)}`;
  });
  row('골드', (v) => {
    const to = bigOf(result.townGold);
    const fmt = (n: bigint) => `마을 골드 +${goldText(n)}`;
    counters.push({ el: element('adv-end-take adv-gold', v, 'span'), from: 0n, to, fmt });
    line('adv-end-from', v, ['금화 ', [bigText(result.gold), 'adv-coin']], 'span');
  });
  // 얻은 무기가 없으면 무기 줄을 두지 않는다("없음"을 쓰지 않음).
  const drops = result.drops.map((id) => adventure.weapon(id)).filter((w): w is AdvWeapon => !!w);
  if (drops.length) row('무기', (v) => {
    // 새로 얻은 무기는 금테, 이미 있던 무기는 단계(+n)
    const list = element('adv-weapons', v);
    const seen = new Map<string, number>();
    for (const id of result.drops) seen.set(id, (seen.get(id) ?? 0) + 1);
    for (const w of new Map(drops.map((d) => [d.id, d])).values()) {
      const copies = adventure.copies(w.id);
      weaponSlot(list, w, { isNew: copies === (seen.get(w.id) ?? 0), plus: copies > 1 ? copies - 1 : 0 });
    }
  });
  // 이 판에 보스·중간 보스에게서 얻은 장신구·보석(2026-12-01). 없으면 줄을 두지 않는다.
  const shop = adventure.view?.shop ?? [];
  const gotItems = (result.items ?? []).map((id) => shop.find((i) => i.id === id)).filter((i): i is AdvItem => !!i);
  if (gotItems.length) row('장신구', (v) => {
    const list = element('adv-end-items', v);
    for (const item of gotItems) {
      const cell = element('adv-end-item', list);
      cell.appendChild(itemIcon(item));
      element('', cell, 'span').textContent = `${item.name} ${item.tier}단계`;
    }
  });
  modal.button(onVillage ? '마을로' : '확인', () => onVillage?.(), true);
  // 가져가는 경험치·골드가 화면이 뜰 때 0부터 600ms 동안 함께 오르고 튄다(디자인 adventure-ui.md 16절). 창을 닫으면 멈춘다.
  countUp(counters, COUNT.village, { lockWidth: true, pop: true });
  return modal;
}
