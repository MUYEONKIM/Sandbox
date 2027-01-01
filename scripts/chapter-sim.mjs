// 챕터 원정의 균형을 봇으로 잰다. 로컬 DB를 읽기만 한다(사본은 PGDB=이름). 값은 content_episodes에서 읽고, TUNE=<tune.json>이면 그 파일의 것으로 덮는다.
//   node scripts/chapter-sim.mjs table [판 수=60] [챕터,...] [봇,...] [계정,...]    에피소드 × 레벨 차이(-5, 0, +5, 강적과 군주는 +2도)의 승률과 차례. 140을 넘는 칸은 빼고 14-9는 140도 잰다(cap)
//   node scripts/chapter-sim.mjs tune [판 수=120] [챕터,...] [번 수=9] [번호,...]     처음 하는 계정의 권장 레벨 승률(보통 봇과 서투른 봇)과 차례가 목표에 맞게 적의 공격과 체력을 찾는다(한 줄에 하나씩 JSON)
//   node scripts/chapter-sim.mjs mates [판 수=12] [챕터,...] [번호,...]               동료마다 한 번씩 늘 앞에 세웠을 때의 승률
//   node scripts/chapter-sim.mjs road [사람 수=6] [씨앗=1] [계정=1] [끼니=2]           하루 30분, 되풀이 서른 번으로 마지막 에피소드까지
// 봇: 0 서투름(공격만), 1 보통(챕터 자동), 2 잘함(40번). 계정: 0 처음(장비 없음, 하트 0), 1 지금, 2 오래(LIFE='{"grade":2,"hearts":3,"gear":1}'로 바꾼다). GRADE=3이면 계정 0과 1의 동료의 등급을 그것으로(UR부터 필살기), FORKS=1이면 갈래 셋을 고른 것으로
// '나'의 등급은 어느 계정이든 이긴 군주의 수로 정한다: 챕터 c를 하는 동안은 챕터의 군주만 이긴 것으로 보아 c-1명. ME=5면 그 등급으로
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { botActs, botNext, botTurn, chapterTurn, carry, psql, tripNew, tripPlay, tripSkill } from './chapter-db.mjs';
const [, , mode, ...rest] = process.argv;
const nums = (s, d) => (s ? s.split(',').map(Number) : d);
let seed = 20261231;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pct = (n, p) => Math.floor((n * p + 50) / 100);
const mix = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const kindOf = (n) => (n === 5 ? 'elite' : n === 10 ? 'boss' : 'fight');

const base = JSON.parse(psql(`select jsonb_build_object(
 'episodes',(select jsonb_agg(e order by chapter,no) from content_episodes e where enabled),
 'foes',(select jsonb_object_agg(id,jsonb_build_object('name',name,'hp',hp,'start',starts,'moves',moves)||traits) from content_trip_foes where region in (select region from content_chapters where no in (select chapter from content_episodes))),
 'need',(select jsonb_agg(need order by level) from content_chapter_levels),
 'mates',(select jsonb_object_agg(r.hero,r.initial) from content_hero_roster r where r.hero<>'me'
   and exists(select from content_hero_moves m where m.hero=r.hero and m.forks is not null)),
 'join',(select jsonb_object_agg(c.no,p.hero) from content_chapters c join content_hero_people p on p.region=c.region),
 'forks',(select jsonb_object_agg(hero,f) from (select hero,jsonb_object_agg(pos,forks->0->>'id') f from content_hero_moves where pos<=3 and forks is not null group by hero) q),
 'cost',(select jsonb_agg(cost order by grade) from content_hero_ranks),
 'wins',(select jsonb_agg(wins order by grade) from content_hero_ranks),
 'set',(select jsonb_object_agg(substr(key,9),value) from content_settings where key like 'chapter.%'));`));
const tune = process.env.TUNE ? JSON.parse(readFileSync(process.env.TUNE, 'utf8')).episodes : null;
export const episodes = base.episodes.map((e) => {
  const t = tune?.[`${e.chapter}-${e.no}`];
  return { ...e, kind: kindOf(e.no), level: (e.chapter - 1) * 10 + e.no, turns: t?.turns ?? e.turns, xp: t?.xp ?? e.xp, fights: e.fights.map((f, i) => ({ ...f, atk: t?.atk[i] ?? f.atk, hp: t?.hp[i] ?? f.hp })) };
});

// 모두를 담은 규칙을 계정과 레벨마다 한 번 만든다(chapter_rules에 모두를 앞에 세운 것처럼 부른다)
const SIX = ['smith', 'doctor', 'explorer', 'chef', 'barista', 'stargazer'];
const town = [[100, 100], [123, 121], [140, 140]];
/** 그 레벨에 있을 법한 등급, 하트, 장비(R 0, SR 1…의 무기와 옷) */
export const gradeOf = (level, c) => +(process.env.GRADE ?? (c > 12 ? 5 : c > 9 ? 4 : c > 7 ? 3 : c > 5 ? 2 : c > 3 || level > 20 ? 1 : 0));
const life = (account, level, c, grade) => (account === 2 ? { ...(c > 7 ? { grade: c > 9 ? 5 : 4, hearts: 5, gear: 3 } : c > 3 ? { grade: 3, hearts: 5, gear: 3 } : { grade: 2, hearts: 3, gear: 1 }), ...JSON.parse(process.env.LIFE ?? '{}') }
  : { grade, hearts: c > 3 ? account * 2 : account, gear: !account ? -1 : c > 3 ? (c > 5 ? 2 : 1) : level > 20 ? 1 : level > 5 ? 0 : -1 });
/** 규칙은 계정, 레벨, 챕터(땅의 규칙), 등급마다 하나다 */
const keyOf = (account, level, c, grade = gradeOf(level, c)) => `${account}:${level}:${c}:${grade}`;
/** 군주를 그만큼 이긴 '나'의 등급(hero_list와 같은 셈) */
export const myGrade = (lords) => +(process.env.ME ?? base.wins.findLastIndex((w) => lords >= w));
/** 나의 규칙. 계정 2의 등급은 동료의 것이라 나의 것은 따로 만든다 */
const myKey = (account, level, c, grade = myGrade(c - 1)) => keyOf(account, level, c, grade) + (account === 2 ? ':me' : '');
/** 그 레벨의 다섯을 만드는 데 드는 둘 */
export const keysOf = (account, level, c) => [keyOf(account, level, c), myKey(account, level, c)];
const made = new Map();
// 규칙 하나에 1초 넘게 걸린다. CACHE=<폴더>면 파일로 남겨 다시 쓴다(에피소드의 값은 들어 있지 않다. 동료, 기술, 장비, 땅의 표를 고치면 폴더를 비운다)
const CACHE = process.env.CACHE;
if (CACHE) mkdirSync(CACHE, { recursive: true });
const kept = (k) => `${CACHE}/${[k, process.env.FORKS && 'forks', k.startsWith('2:') && process.env.LIFE].filter(Boolean).join('-').replace(/[^\w-]/g, '_')}.json`;
export function load(keys) {
  const want = [...new Set(keys)].filter((k) => {
    if (!made.has(k) && CACHE && existsSync(kept(k))) made.set(k, JSON.parse(readFileSync(kept(k), 'utf8')));
    return !made.has(k);
  });
  if (!want.length) return;
  const rows = want.map((k) => { const [account, level, c, grade] = k.split(':').map(Number), l = { ...life(account, level, c, grade), ...(k.endsWith(':me') && { grade }) }; return `('${k}',${level},${c},${l.grade},${l.hearts},${l.gear},${town[account][0]},${town[account][1]})`; });
  const out = psql(`begin read only; set local jit=off;
with a(account,lvl,ch,grade,hearts,gear,ta,th) as (values ${rows.join(',')}),
kit as materialized (select a.account,a.lvl,m.hero,jsonb_strip_nulls(jsonb_build_object('level',greatest(a.grade,r.initial),'hearts',case when m.hero='me' then 0 else a.hearts end,'gauge',g.gauge,
   'skills',jsonb_agg(m.id order by array_position(array[1,2,4,3],m.pos)) filter(where m.pos<=4),
   'traits',jsonb_agg(m.id order by m.pos) filter(where m.act='trait'),'special',max(m.id) filter(where m.act='special'),
   'gear',case when a.gear>=0 then (select jsonb_build_object('power',jsonb_build_object('atk',l.power,'hp',l.power),
     'effects',jsonb_object_agg(c.effects->>0,jsonb_build_object('id',c.id,'wide',false,'level',a.gear,'strength',l.strength)))
     from content_gear_levels l,content_run_gear c where l.level=a.gear and c.id in ('plain_weapon'||(1+length(m.hero)%2),'plain_coat'||(1+ascii(m.hero)%2)) group by l.power) else '{"power":{},"effects":{}}' end)) h
 from a cross join content_hero_moves m join content_hero_roster r on r.hero=m.hero and m.grade<=greatest(a.grade,r.initial) join content_hero_ranks g on g.grade=greatest(a.grade,r.initial)
 group by a.account,a.lvl,a.grade,a.gear,a.hearts,m.hero,r.initial,g.gauge),
boost as materialized (select a.*,jsonb_object_agg(k.hero,k.h) roster from a join kit k using(account,lvl) group by a.account,a.lvl,a.ch,a.grade,a.hearts,a.gear,a.ta,a.th),
runs as materialized (select b.account,b.lvl,jsonb_populate_record(null::player_chapter_runs,jsonb_build_object('chapter',b.ch,'no',1,'land',(select region from content_chapters where no=b.ch),'team',array(select jsonb_object_keys(roster)),
  'front',array(select k from jsonb_object_keys(roster) k where k<>'me'),'hp','{}'::jsonb,
  'pow0',jsonb_build_object('pairs','[]'::jsonb,'loadout',roster,'heroes',(select jsonb_object_agg(k,jsonb_build_object('stats',chapter_stats(k,b.lvl,z.b->k),'forks',${process.env.FORKS ? `coalesce('${JSON.stringify(base.forks)}'::jsonb->k,'{}')` : "'{}'::jsonb"})) from jsonb_object_keys(roster) k)))) p
 from boost b cross join lateral (select chapter_boost(roster,jsonb_build_object('atk',ta,'hp',th)) b) z)
select jsonb_build_object('k',account,'r',chapter_rules(p)) from runs;
rollback;`);
  for (const line of out.split('\n')) if (line.startsWith('{')) { const { k, r } = JSON.parse(line); made.set(k, r); if (CACHE) writeFileSync(kept(k), JSON.stringify(r)); }
}

/** chapter_foe, chapter_rules의 적과 같은 셈 */
const early = (e, k) => Math.round(6 * e.fights[k].atk * (1.025 * 1.01) ** (e.level - 1));
const thick = (e, k) => Math.round(100 * e.fights[k].hp * 1.01 ** (1 - e.level));
export function rulesOf(account, levels, e, grades = {}) {
  // 사람마다 레벨이 다르면 그 레벨의 규칙에서 그 사람의 것만 가져온다. 땅의 규칙(바람, 겹빛, 낙뢰, 별자리)은 내 것에서 온다
  const own = (id) => made.get((id === 'me' ? myKey : keyOf)(account, levels[id], e.chapter, grades[id])), first = own('me'), { always, one_of, early: _, ...land } = first.steps[0], up = (n) => Math.floor((n * 2 * early(e, 0) + Math.floor((100 + early(e, 0)) / 2)) / (100 + early(e, 0)));
  const heroes = {}, skills = {}, gear = {};
  for (const id of Object.keys(levels)) {
    const r = own(id);
    heroes[id] = r.heroes[id];
    if (r.gear?.[id]) gear[id] = r.gear[id];
    for (const k of [...r.heroes[id].skills, r.heroes[id].special].filter(Boolean)) skills[k] = r.skills[k];
  }
  const foes = Object.fromEntries([...new Set(e.fights.flatMap((f) => f.foes))].map((id) => {
    const f = base.foes[id];
    return [id, { ...f, ...(f.burst && { burst: up(f.burst) }), moves: f.moves.map((m) => (m.poison ? { ...m, poison: up(m.poison) } : m)) }];
  }));
  return { ...first, heroes, skills, gear, foes, steps: e.fights.map((_, k) => ({ always: [k === e.fights.length - 1 ? e.kind : 'fight'], one_of: [], early: early(e, k), ...land })) };
}
function open(r, e, k, front) {
  const kind = r.steps[k].always[0];
  const one = { ...r, steps: [r.steps[k]], packs: { [kind]: [e.fights[k].foes] } };
  const s = tripNew(one, [...front].sort(), 1 + Math.floor(rand() * 2147483645), {});
  tripPlay(one, s, `w:${kind}`);
  s.road = []; s.step = k; s.items = {}; s.gifts = r.gifts.map((g) => g.id);
  for (const f of s.fight.foes) f.hp = f.max = Math.max(1, Math.floor((f.max * thick(e, k) + 5000) / 10000));
  return s;
}
function oneTurn(r, s, bot) {
  // bot이 함수면 그 규칙대로 하나씩 고른다(귀띔이 참인지 잴 때)
  const own = typeof bot === 'function', plan = bot && !own ? (bot === 1 ? chapterTurn(r, s, rand) : botTurn(r, s, 40, rand)) : [];
  for (let m = ''; s.phase === 'fight' && m !== 't'; ) {
    if (own) m = bot(r, s);
    else if (bot) m = botNext(r, s, plan);
    else {
      m = 't';
      let top = 0;
      for (const a of botActs(r, s)) { if (!a.startsWith('a:')) continue; const k = tripSkill(r, s, a.split(':')[1]); if (k.dmg * k.hits > top) [top, m] = [k.dmg * k.hits, a]; }
    }
    tripPlay(r, s, m);
  }
}
/** 에피소드 한 판. levels는 팀(나와 넷까지)의 레벨. 싸움마다 체력이 많이 남은 둘이 앞에 선다. keep은 늘 앞에 서는 사람 */
export function play(account, levels, e, bot, keep, grades) {
  const r = rulesOf(account, levels, e, grades), team = Object.keys(levels).filter((x) => x !== 'me');
  const hp = Object.fromEntries(Object.keys(levels).map((id) => [id, { hp: r.heroes[id].hp, max: r.heroes[id].hp }]));
  const out = { won: false, turns: 0, fell: false, each: [] };
  for (let k = 0; k < e.fights.length; k++) {
    const front = [...(keep ? [keep] : []), ...team.filter((x) => x !== keep).sort((a, b) => hp[b].hp / hp[b].max - hp[a].hp / hp[a].max)].slice(0, 2);
    let s = open(r, e, k, front);
    s = carry(s, { party: Object.entries(hp).map(([id, h]) => ({ id, ...h })) }, base.set.rise);
    for (let n = 0; s.phase === 'fight' && n < 60; n++) oneTurn(r, s, bot);
    out.turns += s.turns; out.each.push(s.turns);
    if (!s.won) return out;
    for (const p of s.party) { if (!p.hp) out.fell = true; hp[p.id] = { max: p.max, hp: p.hp || pct(p.max, base.set.rise), ...(p.hp && p.poison && { poison: p.poison }) }; }
  }
  out.won = true;
  return out;
}
const poolOf = (account, c) => [...SIX, ...Array.from({ length: Math.max(c - 1, account === 2 ? 2 : 0) }, (_, i) => base.join[i + 1])];
const five = (account, c) => mix(poolOf(account, c)).slice(0, 4);
const flat = (who, l) => Object.fromEntries(['me', ...who].map((x) => [x, l]));
export function many(account, e, level, bot, n, keep) {
  let won = 0, safe = 0, swift = 0; const turns = [], each = e.fights.map(() => []);
  for (let i = 0; i < n; i++) {
    let who = five(account, e.chapter);
    if (keep) who = [keep, ...who.filter((x) => x !== keep)].slice(0, 4);
    const o = play(account, flat(who, level), e, bot, keep);
    won += o.won; if (o.won) { safe += !o.fell; swift += o.turns <= e.turns; turns.push(o.turns); } o.each.forEach((t, k) => each[k].push(t));
  }
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  return { rate: won / n, safe: safe / n, swift: swift / n, turns: mean(turns), each: each.map(mean) };
}
export { base, made, rand };
const P = (x) => String(Math.round(x * 100)).padStart(3);

if (mode === 'table') {
  const n = +(rest[0] ?? 60), chapters = nums(rest[1], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]), bots = nums(rest[2], [0, 1, 2]), accounts = nums(rest[3], [1]);
  seed += chapters[0] * 1000 + bots[0] * 100 + accounts[0];
  const list = episodes.filter((e) => chapters.includes(e.chapter));
  const at = (e, d) => Math.max(1, e.level + d);
  const offsets = (e) => {
    if (e.level === 139) return [-5, 0, 1];
    return (e.kind === 'fight' ? [-5, 0, 5] : [-5, 0, 2, 5]).filter((d) => e.level + d <= 140);
  };
  load(accounts.flatMap((a) => list.flatMap((e) => offsets(e).flatMap((d) => keysOf(a, at(e, d), e.chapter)))));
  for (const a of accounts) for (const e of list) for (const b of bots) {
    const rates = new Map(offsets(e).map((d) => [d, many(a, e, at(e, d), b, n)]));
    const eq = rates.get(0);
    console.log(JSON.stringify({ e: `${e.chapter}-${e.no}`, kind: e.kind, a, b, lo: rates.get(-5).rate, eq: eq.rate, up: rates.get(2)?.rate, hi: rates.get(5)?.rate, cap: rates.get(1)?.rate, turns: +eq.turns.toFixed(1), each: eq.each.map((x) => +x.toFixed(1)), safe: eq.safe, swift: eq.swift }));
  }
} else if (mode === 'tune') {
  const n = +(rest[0] ?? 120), chapters = nums(rest[1], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]), rounds = +(rest[2] ?? 9), only = nums(rest[3], null);
  seed += chapters[0] * 1000 + (only?.[0] ?? 0);
  const list = episodes.filter((e) => chapters.includes(e.chapter) && (!only || only.includes(e.no)));
  const target = (e) => e.level === 139 ? 140 : e.level;
  load(list.flatMap((e) => keysOf(0, target(e), e.chapter)));
  // [보통 봇의 승률, 서투른 봇의 승률, 앞의 싸움의 차례, 마지막 싸움의 차례]. 두 승률이 함께 가까워지는 세기를 찾고, 뒤쪽 여러 번의 평균을 쓴다
  // 8챕터부터는 서투른 봇을 갈래를 고른 팀으로 따로 재므로(wall) 보통 봇만 본다
  const goalOf = (e) => (e.chapter > 10 ? {
    fight: e.chapter === 14 && e.no === 9 ? [0.78, null, 2.8, 3.8] : [0.95, null, 3.9, 4.3],
    elite: [0.74, null, 2.7, 6.5], boss: [e.chapter === 14 ? 0.78 : 0.74, null, 2, 9.5],
  } : e.chapter > 7 ? { fight: [0.95, null, 2.7, 3], elite: [0.68, null, 2.7, 6.5], boss: [0.68, null, 2, 9.5] } : { fight: [0.95, 0.9, 2.7, 3], elite: [0.82, 0.4, 2.7, 5], boss: [0.72, 0.4, 1.9, 7.5] })[e.kind];
  const logit = (p, g) => Math.max(-2.5, Math.min(2.5, Math.log((p + 0.02) / (1.02 - p)) - Math.log(g / (1 - g))));
  for (const e of list) {
    // 마지막 싸움이 고비다. 강적과 군주의 판은 앞의 싸움을 더 약하게
    const last = e.fights.length - 1, lead = e.kind === 'fight' ? 0.92 : 0.75, [mid, raw, short, long] = goalOf(e);
    const set = (atk, hp) => e.fights.forEach((f, k) => { f.atk = Math.max(5, Math.round(k === last ? atk : atk * lead)); f.hp = Math.max(20, Math.round(hp[k])); });
    let atk = Math.log(e.fights[last].atk), hp = e.fights.map((f) => Math.log(f.hp));
    const kept = [], seen = [];
    for (let i = 0; i < rounds; i++) {
      set(Math.exp(atk), hp.map(Math.exp));
      const eq = many(0, e, target(e), 1, n), dull = many(0, e, target(e), 0, raw === null ? 20 : n);
      const gap = raw === null ? logit(eq.rate, mid) : (logit(eq.rate, mid) + logit(dull.rate, raw)) / 2;
      if (i >= rounds / 2) { kept.push([atk, ...hp]); seen.push([eq.rate, dull.rate, ...eq.each]); }
      hp = hp.map((h, k) => { const want = k === last ? long : short, got = eq.each[k] || want; return h + Math.max(-0.4, Math.min(0.4, (0.9 / (1 + i * 0.15)) * Math.log(want / got))); });
      atk += Math.max(-0.4, Math.min(0.4, (gap * 0.18) / (1 + i * 0.2)));
    }
    const avg = (rows) => rows[0].map((_, k) => rows.reduce((x, y) => x + y[k], 0) / rows.length), [a, ...h] = avg(kept), [x, y, ...each] = avg(seen);
    set(Math.exp(a), h.map(Math.exp));
    console.log(JSON.stringify({ e: `${e.chapter}-${e.no}`, atk: e.fights.map((f) => f.atk), hp: e.fights.map((f) => f.hp), eq: +x.toFixed(2), dull: +y.toFixed(2), each: each.map((t) => +t.toFixed(1)) }));
  }
}

// ── 동료마다의 편차 ──
if (mode === 'mates') {
  const n = +(rest[0] ?? 12), chapters = nums(rest[1], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]), a = 1;
  seed += chapters[0] * 1000;
  const only = nums(rest[2], null), list = episodes.filter((e) => chapters.includes(e.chapter) && (!only || only.includes(e.no)));
  load(list.flatMap((e) => keysOf(a, e.level, e.chapter)));
  const row = {};
  for (const id of Object.keys(base.mates)) row[id] = list.reduce((x, e) => x + many(a, e, e.level, 1, n, id).rate, 0) / list.length;
  console.log(JSON.stringify({ chapters, only, row }));
}

// ── 처음부터 마지막 에피소드까지. 하루 30분: 한 차례 20초(TURN으로 바꾼다. 저절로 흐르는 싸움은 재어 보니 10~13초), 싸움마다 15초, 결과 25초, 처음 이긴 판의 이야기 60초, 되풀이(늘 이긴다) 다섯 번 묶음 10초 ──
if (mode === 'road') {
  const n = +(rest[0] ?? 6), account = +(rest[2] ?? 1), meal = +(rest[3] ?? 2), beat = +(process.env.TURN ?? 20), set = { ...base.set, ...JSON.parse(process.env.SET ?? '{}') };
  seed += (rest[1] ?? 1) * 7919;
  // XP=0.8이면 4챕터부터의 경험치를 그만큼으로
  for (const e of episodes) if (e.chapter > 3) e.xp = Math.round(e.xp * +(process.env.XP ?? 1));
  const cap = (id, w) => Math.max([20, 40, 60, 80, 110, 140][w.grade[id]], w.top * 10), cost = base.cost.map((c) => Math.ceil((c * (100 - 5 * (account ? 2 : 0))) / 100));
  // 규칙은 쓸 때 몇 레벨치씩 만든다
  const fight = (w, e) => {
    const key = (id, l) => (id === 'me' ? myKey : keyOf)(account, l, e.chapter, w.grade[id]);
    const miss = Object.entries(w.lv).filter(([id, l]) => !made.has(key(id, l)));
    if (miss.length) load(miss.flatMap(([id, l]) => [0, 1, 2, 3].map((d) => key(id, Math.min(140, l + d)))));
    return play(account, w.lv, e, 1, null, w.grade);
  };
  for (let who = 0; who < n; who++) {
    const four = five(1, 1), ids = ['me', ...four];
    const w = { lv: Object.fromEntries(ids.map((x) => [x, 1])), xp: Object.fromEntries(ids.map((x) => [x, 0])), shards: Object.fromEntries(four.map((x) => [x, 0])), grade: Object.fromEntries(ids.map((x) => [x, 0])), top: 1, lords: 0, stars: {}, box: {} };
    const gain = (id, x) => { let v = w.xp[id] + x; while (w.lv[id] < cap(id, w) && v >= base.need[w.lv[id] - 1]) { v -= base.need[w.lv[id] - 1]; w.lv[id]++; } w.xp[id] = w.lv[id] >= cap(id, w) ? 0 : v; };
    const rise = () => { for (const x of four) while (w.grade[x] < 5 && w.shards[x] >= cost[w.grade[x]]) w.shards[x] -= cost[w.grade[x]++]; w.grade.me = myGrade(w.lords); };
    const mean = () => ids.reduce((x, id) => x + w.lv[id], 0) / 5;
    let next = 0, day = 0, gears = 0, shards = 0, wins = 0, minutes = 0; const marks = {}, stuck = {}, need = { at: 0, until: 0 };
    while (next < episodes.length && day < 60) {
      day++;
      let left = 1800, again = set.again_day;
      for (const id of ids) gain(id, meal * 90);
      const settle = (e, won, tries, fresh, rep, o) => {
        if (fresh && e.no === 10) {
          w.lords = e.chapter;
          w.top = Math.min(e.chapter + 1, episodes.at(-1).chapter);
        }
        if (o?.won) {
          const had = (w.stars[e.chapter] ??= {});
          had[e.no] = (had[e.no] ?? 1) | 1 | (o.fell ? 0 : 2) | (o.turns <= e.turns ? 4 : 0);
          // 별 서른의 상자는 동료마다 조각
          if (!w.box[e.chapter] && Object.values(had).filter((x) => x === 7).length === 10) { w.box[e.chapter] = day; for (const id of four) { w.shards[id] += set.box_shards; shards += set.box_shards; } }
        }
        const x = Math.floor(((e.xp * won + (tries > won ? (e.xp * set.lose_xp) / 100 : 0)) * (rep ? set.again_xp : 100)) / 100);
        ids.forEach((id) => gain(id, x)); wins += won;
        if (fresh) for (const id of four) { const part = (k) => set[`${k}_${e.chapter}`] ?? set[k], k = e.kind === 'elite' ? part('shard_elite') : e.kind === 'boss' ? part('shard_boss') : 0; w.shards[id] += k; shards += k; }
        for (let i = fresh ? 1 : 0; i < won; i++) if (rand() * 100 < set.shard_again) { w.shards[four[Math.floor(rand() * 4)]]++; shards++; }
        for (let i = 0; i < won; i++) if (!rep || rand() * 100 < set.again_gear) gears++;
        rise();
      };
      while (left > 0 && next < episodes.length) {
        const e = episodes[next], old = episodes[next - 1];
        if (old && mean() < need.until) {
          // 졌으면 한 레벨 오를 때까지(모두 상한이면 바로 다시) 이긴 것을 되풀이하고, 되풀이를 다 쓰면 직접 싸운다
          if (again >= 5) { again -= 5; left -= 10; settle(old, 5, 5, false, true); continue; }
          const o = fight(w, old); left -= o.turns * beat + o.each.length * 15 + 25; settle(old, +o.won, 1, false, false, o); continue;
        }
        const o = fight(w, e); left -= o.turns * beat + o.each.length * 15 + 25 + (o.won ? 60 : 0);
        settle(e, +o.won, 1, o.won, false, o);
        if (o.won) { next++; if (e.no === 10) marks[e.chapter] = [day, +mean().toFixed(1), four.map((x) => w.grade[x]).sort().join('')]; }
        else { stuck[`${e.chapter}-${e.no}`] = (stuck[`${e.chapter}-${e.no}`] ?? 0) + 1; need.until = Math.min(mean() + 1, ids.reduce((x, id) => x + cap(id, w), 0) / 5); }
      }
      // 남은 되풀이는 하루를 마칠 때 다 쓴다
      const old = episodes[next - 1];
      while (old && again >= 5) { again -= 5; settle(old, 5, 5, false, true); }
      minutes += 30 - Math.max(0, left) / 60;
    }
    console.log(JSON.stringify({ day, marks, me: w.grade.me, stuck, lv: Object.values(w.lv).sort((a, b) => b - a), box: w.box, left: four.map((x) => w.shards[x]), shardsH: +(shards / (minutes / 60)).toFixed(1), gearsH: +(gears / (minutes / 60)).toFixed(1), winsD: Math.round(wins / day) }));
  }
}
