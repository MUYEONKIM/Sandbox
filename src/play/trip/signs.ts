/**
 * 싸움에서 적과 우리 곁의 표시를 누르면 보이는 이름과 하는 일 한 줄(2026-12-31).
 * 열쇠는 kit.ts의 GLYPH와 같고, 두 번째 칸은 표시 곁에 적힌 수를 받는다. 수가 없는 표시는 빈 글이 온다.
 */
const each = (n: string) => (n.includes('×') ? `${n.split('×')[0]}씩 ${n.split('×')[1]}번` : `${n}만큼`);
const all = (n: string) => `모두를 때립니다. 많게는 ${each(n)} 다칩니다.`;
const SIGNS: Record<string, readonly [string, (n: string) => string]> = {
  // 우리와 적에게 걸린 것
  guard: ['방패', (n) => `피해를 ${n}만큼 먼저 막습니다. 다음 차례에 사라집니다.`],
  mark: ['틈', () => '다음 공격에 더 아프게 맞습니다.'],
  burn: ['불', (n) => `차례 끝마다 ${n}만큼 탑니다. 조금씩 줄어듭니다.`],
  weak: ['힘 빠짐', () => '이 적의 피해가 줄어듭니다.'],
  up: ['오른 힘', (n) => `이 적의 공격이 ${n}만큼 세졌습니다.`],
  thorn: ['가시', (n) => `한 명씩 때리는 기술로 때리면 ${n}만큼 되받습니다.`],
  harden: ['돌 껍질', (n) => `맞을 때마다 피해가 ${n}만큼 깎입니다. 센 한 방에 깨집니다.`],
  wet: ['젖음', () => '번개의 피해가 늘어납니다. 불은 붙지 않습니다.'],
  boost: ['모은 힘', (n) => `다음 공격이 ${n.replace('+', '')}만큼 세집니다.`],
  sap: ['빠진 힘', (n) => `다음 공격 한 번이 ${n.replace('−', '')}만큼 약해집니다.`],
  poison: ['독', (n) => `차례 끝마다 ${n}만큼 닳습니다. 조금씩 줄어듭니다.`],
  cover: ['앞에 서기', () => '적의 공격을 대신 맞습니다.'],
  taunt: ['눈길 끌기', () => '적이 이 사람을 노립니다.'],
  counter: ['받아치기', (n) => `맞으면 ${n}만큼 되받아칩니다.`],
  summon: ['부른 것', (n) => `두 차례 동안 차례 끝에 적을 ${n}만큼 때립니다.`],
  bind: ['묶임', () => '기술의 기력이 1 더 듭니다. 기술을 한 번 쓰거나 체력을 회복하면 풀립니다.'],
  in: ['받을 피해', (n) => `이대로 차례를 마치면 체력이 ${n.replace('−', '')}만큼 닳습니다.`],
  // 적이 이번에 할 일
  hit: ['공격', (n) => `한 사람을 ${each(n)} 때립니다.`],
  big: ['큰 공격', (n) => `한 사람을 ${each(n)} 때립니다.`],
  all: ['모두 공격', all],
  brk: ['주황 눈금', () => '때릴 때마다 하나씩 지워집니다. 모두 없애면 휘청하고, 하려던 일이 멈춥니다.'],
  fly: ['날기', () => '피해가 덜 들어갑니다. 깃털만큼 맞히면 떨어집니다.'],
  broken: ['휘청', () => '이번 차례에는 움직이지 못하고, 더 아프게 맞습니다.'],
  delay: ['늦추기', () => '이번에 하려던 일을 다음 차례로 미룹니다.'],
  doGuard: ['방패 들기', (n) => `피해를 ${n}만큼 막을 방패를 듭니다.`],
  doUp: ['힘 모으기', (n) => `자기 공격이 ${n.replace('+', '')}만큼 세집니다.`],
  cheer: ['북돋기', (n) => `다른 적들의 공격이 ${n.replace('+', '')}만큼 세집니다.`],
  mend: ['회복', (n) => `체력을 ${n.replace('+', '')}만큼 되찾습니다.`],
  doThorn: ['가시 세우기', (n) => `가시를 세웁니다. 한 명씩 때리면 ${n}만큼 되받습니다.`],
  doHarden: ['껍질 두르기', (n) => `맞을 때마다 피해를 ${n}만큼 깎는 껍질을 두릅니다.`],
  dive: ['잠기기', () => '물에 잠깁니다. 한 명씩 때리는 기술이 닿지 않습니다.'],
  call: ['깨우기', () => '쓰러진 부하를 다시 일으킵니다.'],
  gale: ['맞바람 부르기', () => '다음 차례에 맞바람이 붑니다.'],
  veil: ['장막', () => '장막을 두릅니다. 피해가 절반만 들어갑니다.'],
  still: ['쉬기', () => '이번 차례에는 아무것도 하지 않습니다.'],
  echo: ['되풀이', (n) => `앞 차례의 공격을 다시 합니다. ${each(n)} 때립니다.`],
  verdict: ['판결', (n) => `낙인 찍힌 사람을 ${each(n)} 때립니다.`],
  drink: ['들이켜기', (n) => `${each(n)} 때리고, 닳은 체력의 두 배를 되찾습니다.`],
  stoke: ['불 돋우기', (n) => `열기를 ${n.replace('+', '')}칸 올립니다.`],
  coil: ['몸 말기', () => '다음 차례에는 비늘이 벌어지지 않습니다.'],
  bury: ['파묻기', () => '이 사람은 다음 차례에 발이 빠집니다.'],
  deepen: ['더 깊게', () => '다음 차례의 수압을 더 올립니다.'],
  discharge: ['방전', all],
  comet: ['별 부르기', (n) => `별이 떨어지면 모두가 많게는 ${each(n)} 다칩니다.`],
  rewind: ['되감기', () => '체력을 차례가 시작될 때로 되돌립니다.'],
  rain: ['비', () => '비를 맞은 사람이 젖습니다.'],
  drum: ['북', (n) => `번개가 ${n.replace('+', '')}만큼 세집니다.`],
  volt: ['번개 칸', () => '맞을 때마다 하나씩 찹니다. 다 차면 모두에게 방전합니다.'],
  lights: ['겹빛', () => '서 있는 사람 모두의 빛이 모이면 흰빛이 터집니다.'],
  lamp: ['빛', () => '이 사람이 때린 적에게 남는 빛입니다. 서 있는 사람 모두의 빛이 한 적에게 모이면 흰빛이 터집니다.'],
  winds: ['바람', () => '순풍에는 우리의 피해가, 맞바람에는 적의 피해가 늘어납니다. 뒤의 것이 다음 차례의 바람입니다.'],
};
/** 같은 그림이 걸린 것과 하려는 일에서 뜻이 다르다 */
const DOES: Record<string, string> = { guard: 'doGuard', up: 'doUp', thorn: 'doThorn', harden: 'doHarden' };
export interface Sign {
  key: string;
  /** 표시 곁의 수 */
  n: string;
}
/** 스스로 흘러가는 싸움에는 차례 마치기가 없다 */
const FLOW: Record<string, (n: string) => string> = {
  in: (n) => `이대로면 적의 차례에 체력이 ${n.replace('−', '')}만큼 닳습니다.`,
  big: (n) => `적의 차례에 한 사람을 ${each(n)} 때립니다.`,
};
const line = (s: Sign, flow = false) => {
  const it = SIGNS[s.key];
  return it && ([it[0], ((flow && FLOW[s.key]) || it[1])(s.n)] as const);
};
/** 누른 곳에 있는 표시. plan(적의 번호)은 그 적이 이번에 할 일의 갈래, flow는 스스로 흘러가는 싸움인지 */
export function signAt(at: Element, plan: (foe: number) => string | null, flow = false) {
  const tag = at.closest<HTMLElement>('.tags [data-sign]');
  const text = (e: Element) => e.textContent!.replace(/→.*/, '').trim();
  if (tag) return line({ key: tag.dataset.sign!, n: text(tag) });
  if (at.closest('.winds')) return line({ key: 'winds', n: '' });
  if (at.closest('.lamp')) return line({ key: 'lamp', n: '' });
  const inn = at.closest('.in:not(.prick)');
  if (inn && flow && inn.classList.contains('fatal')) return [SIGNS.in[0], '이대로면 적의 차례에 쓰러집니다.'] as const;
  if (inn) return line({ key: 'in', n: text(inn) }, flow);
  const box = at.closest('.plan');
  if (box) {
    const ail = at.closest('.ail');
    const part = at.closest('.pips.wing') ? 'fly' : at.closest('.pips') ? 'brk' : at.closest('.volts') ? 'volt' : at.closest('.lights') ? 'lights' : '';
    if (ail) {
      const key = ['poison', 'sap', 'bind', 'wet', 'volt'].find((k) => ail.classList.contains(`w-${k}`)) ?? '';
      const [name, what] = AILS[key] ?? [];
      return name ? ([name, what!] as const) : undefined;
    }
    if (part) return line({ key: part, n: '' });
    const foe = box.closest<HTMLElement>('.foe')?.dataset.foe;
    const kind = plan(foe === undefined ? -1 : +foe);
    const num = [...box.querySelectorAll('b')].map(text).find((t) => /^[+−]?\d/.test(t)) ?? '';
    if (kind === 'echo' && box.querySelector('.every')) return ['되풀이', all(num)] as const;
    const it = kind ? line({ key: DOES[kind] ?? kind, n: num }, flow) : undefined;
    // 끊을 눈금이 있는 큰 공격에는 멈추는 길도
    return it && flow && kind === 'big' && box.querySelector('.pips:not(.wing)') ? ([it[0], `${it[1]} 주황 눈금을 모두 없애면 멈춥니다.`] as const) : it;
  }
  if (at.closest('.snare') || (at.closest('.mate.bound') && !at.closest('.nm, .hp'))) return line({ key: 'bind', n: '' });
  return undefined;
}
/** 공격에 딸린 것: 방패로 다 막으면 걸리지 않는다 */
const AILS: Record<string, readonly [string, string]> = {
  poison: ['독 묻은 공격', '다 막지 못하면 독이 쌓입니다.'],
  sap: ['힘을 빼는 공격', '다 막지 못하면 다음 공격이 약해집니다.'],
  bind: ['묶는 공격', '다 막지 못하면 묶입니다.'],
  wet: ['젖는 공격', '다 막지 못하면 젖습니다.'],
  volt: ['번개를 담은 공격', '젖은 사람은 더 아프게 맞습니다.'],
};
