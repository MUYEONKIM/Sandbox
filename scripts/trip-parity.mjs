// 동료 원정의 규칙 둘(화면 src/game/tripRules.ts, 서버 trip_new·trip_play)이 같은지 보는 시험과 이긴 비율 세기. 로컬 DB만 쓰고 아무것도 남기지 않는다.
//   node scripts/trip-parity.mjs [판 수=300] [조각 번호=1]   같은 시작값과 같은 고른 순서로 둘 다 돌려 중간 모습까지 견준다. 할 수 없는 것을 둘 다 거절하는지도 본다
//   node scripts/trip-parity.mjs rates [짝마다 판 수=10] [조각 번호=1]   생각하는 사람, 적당히 고르는 사람, 아무거나 누르는 사람의 이긴 비율
//   node scripts/trip-parity.mjs plain [판 수=300] [조각 번호=1]   평원의 전투(plain_rules, plain_fight). 힘, 자리, 챙긴 것, 남은 체력을 섞어 같은지 본다
//   PAIRS=1 REGION=plain node scripts/trip-parity.mjs plain 300   둘의 필살기와 개인 필살기, 갈래
//   FORKS=1 REGION=plain node scripts/trip-parity.mjs plain 300   원정의 갈래와 큰 강화(run_rules, run_fight)
//   FORKS=3 REGION=plain node scripts/trip-parity.mjs plain 300   랜드마크의 손님과 자리 5~8. 자료를 먼저 넣은 시험 DB에서 쓴다.
//   DEF=1이면 사람마다 방어력을 섞는다. GUESTS=7이면 FORKS=3의 손님이 뒤의 일곱이다. PGDB=<이름>이면 그 사본 DB에서 돌린다
//   node scripts/trip-parity.mjs balance [맵마다 판 수=40] [조각 번호=1] [사람 번호] [맵]   평원의 균형 표. 스텟 합마다 이긴 비율, 차례, 남은 체력. 사람 번호(0~7)를 주면 그 줄만, 맵을 주면 그 맵만 세므로 나눠 함께 돌린다
//   node scripts/trip-parity.mjs grade [자리마다 판 수=40] [조각 번호=1] [field|pass|court]   세기 갈래(plain_grade)의 경계: 내 힘 ÷ 무리 힘(백분율)마다 대충 둔 봇과 잘 둔 봇이 이긴 비율. 들판은 아이템 없이 센다
//   plain, balance, grade는 REGION=<content_plain_regions의 id>로 지역을 고른다(없으면 첫 지역). TRIP_RULES=<파일>이면 그 규칙 파일로 견준다(고치기 전의 것과 새 SQL)
//   balance는 SUMS=160,262처럼 스텟 합을 바로 줄 수 있다
//   PAIR=smith,chef이면 balance를 그 둘과만 센다(누구를 데려가도 막히지 않는지 본다)
//   PACKS='mantis@260;gazer,mantis@225'이면 balance를 자리 대신 이 무리(적@힘, 강적은 적@힘@pass)마다 센다
//   GLOW=seek이면 흰빛을 늘 노리는 봇, GLOW=avoid이면 터뜨리지 않으려는 봇으로 센다(둘 다 말이 되는지 본다)
//   아직 넣지 않은 SQL로 보려면 PLAIN_SQL=<파일>(begin·commit 없는 것). 되돌리는 트랜잭션 안에서만 쓴다
// 조각 번호가 다르면 다른 판을 돌린다. 1,000판 이상은 나눠 함께 돌린다: for i in 1 2 3 4; do node scripts/trip-parity.mjs 300 $i & done; wait
// 내용 표(content_trip_*)나 규칙을 고치면 둘 다 다시 돌린다.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Node에서 브라우저와 같은 규칙 모듈을 불러온다.
import { registerHooks } from 'node:module';
const hooks = registerHooks({ resolve(id, ctx, next) { return next(id === './tripRules' ? './tripRules.ts' : id, ctx); } });
const { botTurn, botNext } = await import('../src/game/tripBot.ts');
hooks.deregister();

const T = await import(process.env.TRIP_RULES ? pathToFileURL(process.env.TRIP_RULES).href : '../src/game/tripRules.ts');
const { tripCanItem, tripCanUse, tripFoes, tripNew, tripPlay, tripSkill, tripUp } = T;
const tripReach = T.tripReach ?? tripFoes;
const REGION = process.env.REGION ?? 'plain';
if (!/^[a-z]+$/.test(REGION)) throw new Error('REGION');

const psql = (input) => {
  const out = spawnSync('docker', ['exec', '-i', 'supabase_db_iso-sandbox', 'psql', '-U', 'postgres', '-d', process.env.PGDB ?? 'postgres', '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (out.status !== 0) throw new Error(out.stderr || out.error?.message);
  return out.stdout.trim();
};
// node scripts/trip-parity.mjs previews 600 11,12,13,14  장비와 특성을 바꾸며 예고와 실제 사건, 서버의 상태를 함께 본다.
const mode = ['previews', 'trek', 'rates', 'plain', 'balance', 'grade'].includes(process.argv[2]) ? process.argv[2] : '';
const setup = process.env.PLAIN_SQL ? readFileSync(process.env.PLAIN_SQL, 'utf8') : '';
/** 되돌리는 트랜잭션 안에서 묻는다 */
const ask = (sql) => psql(`begin;\nset client_min_messages = error;\n${setup}\n${sql}\nrollback;`).split('\n').filter((l) => l.startsWith('{') || l.startsWith('['));
let R = JSON.parse(psql('select public.trip_rules();'));
const rates = mode === 'rates';
let r0 = 20261226 + 7919 * +(process.argv[mode === 'previews' ? 5 : mode ? 4 : 3] ?? 1);
const rand = () => (r0 = (r0 * 16807) % 2147483647) / 2147483647;
const int = (n) => Math.floor(rand() * n);
const one = (list) => list[int(list.length)];
const copy = (s) => structuredClone(s);
const pairs = R.crew.flatMap((a, i) => R.crew.slice(i + 1).map((b) => [a, b]));

const items = (s) => (R.items ?? []).flatMap((it) => (it.heal ? s.party.filter((p) => tripCanItem(R, s, it.id, p.id)).map((p) => `i:${it.id}:${p.id}`) : tripCanItem(R, s, it.id) ? [`i:${it.id}`] : []));
const acts = (s) => [...items(s), ...skills(s)];
const skills = (s) =>
  s.party.flatMap((h) => R.pair ? R.heroes[h.id].skills.concat(R.heroes[h.id].special ?? []) : R.heroes[h.id].skills)
    .concat(R.pair ? [R.pair.id] : []).filter((id) => tripCanUse(R, s, id)).flatMap((id) => {
    const to = tripSkill(R, s, id).to;
    return to === 'foe' ? tripReach(s).map((x) => `a:${id}:${x.i}`) : to === 'ally' ? tripUp(s).map((p) => `a:${id}:${p.id}`) : [`a:${id}`];
  });
const score = (s) => {
  if (s.won === false) return -1e4;
  let v = s.phase === 'fight' ? 0 : 300;
  for (const p of s.party) v += p.hp * 1.15 - (p.hp <= 0 ? 45 : 0) - (p.poison ?? 0) * 2 - (p.bound && p.hp > 0 ? 6 : 0) + Math.min(0, p.boost);
  // 아이템은 남길수록 낫다: 회복은 찰 체력의 0.8, 기력은 하나에 한 사람 체력의 0.1
  for (const it of R.items ?? []) v += (s.items?.[it.id] ?? 0) * (it.heal ? (s.party[0].max * it.heal * 0.8) / 100 : s.party[0].max * it.energy * 0.1);
  for (const { f } of tripFoes(s)) v -= f.hp + 12 + f.up * 4 - f.burn * 2 - (f.mark ? 3 : 0) + (f.air ?? 0) * 3 + (f.crust ?? 0) - (f.fell ? 10 : 0) + (f.veil ? 8 : 0);
  return v;
};
/** 한 차례 안의 순서를 여러 번 떠올려 보고 가장 나은 것(앞으로 나올 난수는 모른다) */
const glowBot = { seek: 60, avoid: -60 }[process.env.GLOW] ?? 0;
function think(s, tries) {
  if (!glowBot && !process.env.TRIP_RULES) return botTurn(R, s, tries, rand);
  let best = [];
  let top = -Infinity;
  for (let i = 0; i < tries; i++) {
    const c = copy(s);
    c.seed = 1 + int(2147483645);
    const seq = [];
    let flashes = 0;
    while (c.phase === 'fight') {
      const list = acts(c);
      if (!list.length) break;
      const m = one(list);
      seq.push(m);
      const ev = tripPlay(R, c, m);
      if (glowBot) flashes += ev.filter((e) => e.e === 'flash').length;
    }
    if (c.phase === 'fight') tripPlay(R, c, 't');
    const v = score(c) + flashes * glowBot;
    if (v > top) [top, best] = [v, seq];
  }
  return best;
}
/** 다음에 고를 것들. how: 떠올려 보는 횟수, 0이면 아무거나 */
function choose(s, how) {
  if (s.phase === 'fight') {
    if (R.pair && tripCanUse(R, s, R.pair.id)) {
      const id = R.pair.id;
      return [R.skills[id].to === 'foe' ? `a:${id}:${one(tripReach(s)).i}` : `a:${id}`];
    }
    if (how) return [...think(s, how), 't'];
    const list = acts(s);
    return [list.length && rand() < 0.93 ? one(list) : 't'];
  }
  if (s.phase === 'gift') return [`g:${one(s.offer)}`];
  if (s.phase === 'event') return [`e:${how || rand() < 0.5 ? 'a' : 'b'}`];
  if (s.phase === 'rest') return [`c:${s.party[1 + int(2)].id}:${int(2)}`];
  const opts = s.road[s.step];
  if (!how || opts.length < 2) return [`w:${one(opts)}`];
  const well = s.party.reduce((sum, p) => sum + p.hp / p.max, 0) / 3 > 0.75;
  if (opts.includes('rest')) return [`w:${well ? 'event' : 'rest'}`];
  if (opts.includes('elite')) return [`w:${well ? 'elite' : opts.find((o) => o !== 'elite')}`];
  return [`w:${opts[1]}`];
}
function run(party, seed, how, each) {
  const s = tripNew(R, party, seed, Object.fromEntries(party.map((p) => [p, int(6)])));
  each?.(s, null);
  while (s.phase !== 'end') {
    for (let m of choose(s, how)) {
      if (s.phase === 'end') break;
      const [head, id, at] = m.split(':');
      if (head === 'a' && s.phase !== 'fight') break;
      if (m === 't' && s.phase !== 'fight') break;
      // 별똥별처럼 어디로 갈지 모르는 기술 때문에 노리던 적이 먼저 쓰러졌으면 남은 적으로
      if (head === 'a' && !tripCanUse(R, s, id)) continue;
      if (head === 'a' && tripSkill(R, s, id).to === 'foe' && (!(s.fight.foes[+at]?.hp > 0) || s.fight.foes[+at].under)) m = `a:${id}:${tripReach(s)[0].i}`;
      tripPlay(R, s, m);
      each?.(s, m);
    }
  }
  return s;
}

/** 자리에서 전투를 시작한 모습(plain_fight와 같은 셈) */
function plainStart(spot, step, party, seed, heroes, bag, left) {
  const one = { ...R, steps: [{ ...R.steps[step], always: [spot.kind], one_of: [], early: spot.power }], packs: { [spot.kind]: [spot.foes] } };
  const s = tripNew(one, party, seed, {});
  s.gifts = [...bag];
  for (const p of s.party) Object.assign(p, heroes[p.id]);
  tripPlay(one, s, `w:${spot.kind}`);
  return { ...s, road: [], step, items: { ...left } };
}
/** step은 모든 지역을 통틀은 차례다 */
const spotsSql = `select jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'foes', to_jsonb(s.foes), 'power', s.power, 'step', s.step) order by s.sort) from (select x.*, row_number() over (order by x.sort) - 1 as step from public.content_plain_spots x) s where public.plain_region(split_part(s.id, ':', 1)) = '${REGION}';`;
/** 전투가 끝날 때까지 둔다 */
function fightOut(s, how, each) {
  // 어느 쪽도 이기지 못하는 판은 60차례에서 멈추고 못 이긴 것으로 센다(stuck)
  while (s.phase === 'fight' && s.turns < 60) {
    for (let m of choose(s, how)) {
      if (s.phase !== 'fight') break;
      const [head, id, at] = m.split(':');
      if (head === 'i' && !tripCanItem(R, s, id, at)) continue;
      if (head === 'a' && !tripCanUse(R, s, id)) continue;
      if (head === 'a' && tripSkill(R, s, id).to === 'foe' && (!(s.fight.foes[+at]?.hp > 0) || s.fight.foes[+at].under)) m = `a:${id}:${tripReach(s)[0].i}`;
      tripPlay(R, s, m);
      each?.(s, m);
    }
  }
  return s;
}

/** 사람들([스텟 합, 하트, 강화])의 힘과 그 힘의 규칙을 묻는 SQL */
const peopleSql = (people) => people.map(([sum, hearts, gear]) => [Math.floor(sum / 5), hearts, gear]).map(([each, hearts, gear]) => `with g as (select public.plain_grow(${each}, ${each}, ${each}, ${each}, 100 + ${each}, ${gear}) as v), m as (select (v ->> 'atk')::integer as a, (v ->> 'hp')::integer as h from g),
  w as (select jsonb_build_object('me', (select v from g), 'might', (m.a + m.h) / 2) || (select jsonb_object_agg(c.id, jsonb_build_object('atk', 100 + (m.a - 100) * q.s / 100 + q.u, 'hp', 100 + (m.h - 100) * q.s / 100 + q.u)) from public.content_trip_heroes c, (select public.plain_setting('share', 60) as s, ${hearts} * public.plain_setting('heart', 5) as u) q where c.id <> 'me') as pow from m)
  select jsonb_build_object('pow', pow, 'weak', public.plain_setting('weak', 210), 'rules', public.plain_rules(pow, '${REGION}')) from w;`).join('\n');
/** 체력이 찬 채로 아무 둘과 한 번 싸운다. bags: 챙긴 물건의 수, items: 아이템을 가지고 있는지 */
function oneFight(spot, how, bags, items) {
  const party = process.env.PAIR ? process.env.PAIR.split(',') : one(pairs);
  const pool = R.gifts.filter((g) => !g.who || g.who === 'me' || party.includes(g.who)).map((g) => g.id);
  const bag = Array.from({ length: bags }, () => pool.splice(int(pool.length), 1)[0]);
  const more = bag.reduce((a, id) => a + (R.gifts.find((g) => g.id === id).patch.max_hp ?? 0), 0);
  const heroes = Object.fromEntries(['me', ...party].map((id) => [id, { hp: R.heroes[id].hp + more, max: R.heroes[id].hp + more, bond: 0 }]));
  return fightOut(plainStart(spot, spot.step, party, 1 + int(2147483645), heroes, bag, items ? Object.fromEntries(R.items.map((it) => [it.id, it.n])) : {}), how);
}

if (mode === 'previews') {
  // 챕터 전투에서 매 차례 마지막으로 쓴 스킬의 예고와 적 차례의 사건, 서버의 차례 뒤 상태를 모두 견준다.
  const { load, keysOf, made, episodes, rulesOf } = await import('./chapter-sim.mjs');
  const lands = (process.argv[4] ?? '11,12,13,14').split(',').map(Number);
  const n = +(process.argv[3] ?? 600);
  process.env.ME = process.env.GRADE = '5';
  load(lands.flatMap((c) => keysOf(0, c * 10, c)));
  const mates = Object.keys(made.get(keysOf(0, lands[0] * 10, lands[0])[0]).heroes).filter((id) => id !== 'me').sort();
  // 같은 장비라도 1단계, 둘째 효과가 열리는 2단계, 마지막 5단계를 바꿔 낀다. 수치는 gear_rules에서 읽는다.
  const pieces = JSON.parse(ask(`with items as (
    select c.id,c.slot,l.level,jsonb_object_agg(k.code,jsonb_build_object('id',c.id,'strength',l.strength,'level',l.level,
      'wide',l.level=5 and k.pos=1 and jsonb_array_length(c.effects)=2)) filter(where k.code is not null) effects
    from public.content_run_gear c cross join public.content_gear_levels l
    left join lateral jsonb_array_elements_text(c.effects) with ordinality k(code,pos)
      on k.pos=1 or k.pos=2 and l.level>=2 or k.pos=3 and l.level=5
    where l.level in (1,2,5) group by c.id,c.slot,l.level
  ) select jsonb_agg(jsonb_build_object('slot',slot,'id',id,'level',level,'gear',public.gear_rules('{}',
    jsonb_build_object('me',jsonb_build_object('atk',1000,'hp',1000),'loadout',jsonb_build_object('me',
      jsonb_build_object('gear',jsonb_build_object('effects',coalesce(effects,'{}'))))))#>'{gear,me}') order by id,level) from items;`)[0]);
  const slots = ['weapon', 'coat', 'accessory'].map((slot) => pieces.filter((g) => g.slot === slot));
  const checkServer = (rows) => {
    const result = ask(`create temp table replays (v jsonb) on commit drop;
copy replays from stdin;
${rows.map((x) => JSON.stringify(x).replaceAll('\\', '\\\\')).join('\n')}
\\.
select jsonb_build_array(v->'index',i) from replays cross join lateral generate_series(0,jsonb_array_length(v->'moves')-1) i
 where public.trip_play(v->'rules',v->'states'->i,array(select jsonb_array_elements_text(v->'moves'->i))) is distinct from v->'states'->(i+1);`);
    assert.deepEqual(result, [], '서버와 달라진 판·차례');
  };
  for (const c of lands) {
    const list = episodes.filter((e) => e.chapter === c);
    const worn = new Set(), seen = new Set(), counts = {};
    const rows = [];
    let turns = 0;
    for (let i = 0; i < n; i++) {
      const e = list[i % list.length], step = int(e.fights.length), f = e.fights[step];
      const ids = ['me', mates[i % mates.length], one(mates.filter((id) => id !== mates[i % mates.length]))];
      const levels = Object.fromEntries(ids.map((id) => [id, c * 10]));
      R = rulesOf(0, levels, e);
      for (const [j, id] of ids.entries()) {
        seen.add(id);
        const gear = R.gear[id] = {};
        for (const slot of slots) if (slot.length) {
          const g = slot[(3 * i + j) % slot.length];
          worn.add(g.id + ':' + g.level);
          Object.assign(gear, g.gear);
        }
      }
      const s = plainStart({ kind: R.steps[step].always[0], foes: f.foes, power: R.steps[step].early }, step, ids.slice(1), 1 + int(2147483645), {}, R.gifts.map((g) => g.id), {});
      // 적과 우리가 모두 조금 다친 판도 둔다. 체력이 가득 차면 흡혈 사건이 오지 않는다.
      for (const p of [...s.party, ...s.fight.foes]) p.hp = Math.ceil(p.hp * (0.4 + rand() * 0.6));
      const row = { index: i, rules: R, states: [copy(s)], moves: [] };
      for (let t = 0; t < 6 && s.phase === 'fight'; t++) {
        const batch = [];
        for (let j = 0; j < 3 && s.phase === 'fight'; j++) {
          const move = one(skills(s));
          if (!move || (j && rand() < 0.2)) break;
          const [, id, at] = move.split(':');
          const sip = T.tripSipsBy(R, s, id, at), heat = T.tripHeats(R, s, id, at), brand = T.tripBrands(R, s, id, at);
          const echo = T.tripEchoes(R, s, id, at), stars = T.tripLights(R, s, id);
          const links = T.tripLinks(R, s, id, at);
          const ev = tripPlay(R, s, move);
          batch.push(move);
          if (sip) assert.deepEqual(sip, T.tripSips(R, s));
          if (heat?.sure) assert.deepEqual(heat, { ...T.tripHeat(R, s), sure: true });
          if (brand?.sure && s.phase === 'fight') {
            const after = copy(s);
            tripPlay(R, after, 't');
            if (after.phase === 'fight') assert.equal(brand.who, after.fight.brand ?? null);
          }
          if (echo && tripSkill(R, s, id).to !== 'random') assert.deepEqual(echo, T.tripEcho(R, s).last);
          // 마지막 적이 먼저 쓰러지면 별을 켜지 않고 이긴다.
          if (stars && s.phase === 'fight') assert.equal(stars.at, ev.find((x) => x.e === 'star')?.at);
          if (links && tripSkill(R, s, id).to !== 'random') assert.deepEqual(links.shine, ev.filter((x) => x.e === 'shine').map((x) => ({ i: x.i, n: x.n + x.block })));
        }
        if (s.phase === 'fight') {
          const sip = T.tripSips(R, s), scale = T.tripScale(R, s), heat = T.tripHeat(R, s), brand = T.tripBrand(R, s);
          const sand = T.tripSand(R, s), press = T.tripPress(R, s), echo = T.tripEcho(R, s), sky = T.tripSky(R, s), storm = T.tripStorm(R, s);
          const hp = new Map(s.party.map((p) => [p.id, p.hp]));
          const events = tripPlay(R, s, 't');
          const next = s.phase === 'fight' ? s.fight : null;
          for (const x of events) counts[x.e] = (counts[x.e] ?? 0) + 1;
          batch.push('t');
          turns++;
          if (sip) {
            let lost = 0;
            for (const a of events) {
              if (a.e === 'hurt') {
                lost += hp.get(a.who) - a.hp;
                hp.set(a.who, a.hp);
              } else if (a.e === 'bloom' && a.bud) hp.set(a.who, hp.get(a.who) + a.n);
            }
            assert.equal(sip.reduce((sum, x) => sum + x.lost, 0), lost);
            for (const x of sip) assert.equal(x.n, events.find((a) => a.e === 'sip' && a.i === x.i)?.n ?? 0);
          }
          if (scale) assert.equal(scale.next, next?.scale ?? null);
          if (brand && next) assert.equal(brand.next, next.brand ?? null);
          if (heat) {
            assert.equal(heat.next, next?.heat ?? null);
            const at = events.findIndex((x) => x.e === 'erupt');
            assert.equal(heat.erupts, at >= 0);
            if (heat.erupts) {
              const damage = (kind) => events.slice(at).filter((x) => x.e === kind).map(({ e, ...rest }) => rest);
              assert.deepEqual(heat.party, damage('hurt'));
              assert.deepEqual(heat.foes, damage('blast'));
            }
          }
          if (sand) {
            assert.deepEqual(sand.next, next ? s.party.filter((h) => h.sunk).map((h) => h.id) : []);
            assert.deepEqual(sand.bury, events.filter((a) => a.e === 'bury').map(({ i, who }) => ({ i, who })));
          }
          if (press && next) assert.equal(press.deep, next.press);
          if (echo) {
            const ring = events.find((a) => a.e === 'echo');
            assert.deepEqual(echo.last?.foes, ring?.foes);
            assert.deepEqual(echo.last?.to, ring?.to);
          }
          const crash = events.find((x) => x.e === 'crash'), bolt = events.find((x) => x.e === 'bounce' || x.e === 'bolt');
          if (crash) assert.equal(sky.comet.n, crash.n);
          if (bolt) {
            const def = R.heroes[bolt.who].def ?? 100;
            assert.equal(storm.bolt.who, bolt.who);
            assert.equal(bolt.n + bolt.block, bolt.e === 'bounce' ? storm.bolt.back : Math.round(storm.bolt.n * 100 / def));
          }
        }
        row.states.push(copy(s));
        row.moves.push(batch);
      }
      rows.push(row);
      if (rows.length === 80 || i + 1 === n) checkServer(rows.splice(0));
    }
    console.log(c, '판', n, '차례', turns, '장비·단계', worn.size, '/', pieces.length, '사람', seen.size, '사건', JSON.stringify(counts));
    if (3 * n >= Math.max(...slots.map((slot) => slot.length))) assert.equal(worn.size, pieces.length);
  }
} else if (mode === 'trek') {
  // 가상의 장비와 필살기가 있는 빈 자리도 검증한다. 모든 변경은 마지막에 원복한다.
  const count = +(process.argv[3] ?? 60);
  const fixtures = ask(`
    update public.content_settings set value=55 where key='trek.follow';
    with crew as (
      select jsonb_object_agg(hero,v) roster from (
        select hero,jsonb_build_object('level',3,'hearts',1,'gauge',2,
          'skills',jsonb_agg(id order by pos) filter(where pos<=4),
          'traits',jsonb_agg(id order by pos) filter(where act='trait'),
          'special',max(id) filter(where act='special'),'gear',
          '{"effects":{"firstShield":{"id":"gear","strength":54,"level":1,"wide":false}},"power":{"atk":10,"hp":10}}'::jsonb) v
        from public.content_hero_moves where hero in ('me','smith','barista','doctor') and grade<=3 group by hero
      ) x
    ), teams as (
      select i,case when i%2=0 then array['smith'] else array['doctor','smith'] end front,
        case when i%4<2 then 'plain' else 'forest' end land,
        case when i%8>=4 then 'boss' else 'fight' end kind,1+(i/8)%3 tier
      from generate_series(0,23) i
    ), data as (
      select i,jsonb_populate_record(null::public.player_treks,jsonb_build_object(
        'land',land,'hp','{}'::jsonb,'front',front,'player',gen_random_uuid(),'bag',array['boots'],'items',public.plain_items(),
        'pow0',public.gear_pow(public.trek_power(331,307,roster)),
        'team',(select jsonb_agg(public.trek_mate(h)||jsonb_build_object('tier',tier,'fork',
          case when tier>1 then (select forks->0->>'id' from public.content_hero_moves where hero=h and pos=1) end)) from unnest(array['me']||front) h),
        'at',0,'road',jsonb_build_array(jsonb_build_object('kind',kind,'part',145,'hp',117,'floor',case when kind='fight' then 1 else 8 end,
          'foes',(select x.foes from public.content_run_packs x where x.region=t.land and x.kind=t.kind and x.enabled order by sort limit 1))))) p
      from teams t,crew
    ), rules as materialized (select i,p,public.trek_rules(p,(p).road->0) r from data)
    select jsonb_build_object('r',r,'s',public.trek_fight(public.trek_fit(p,r),r,77+i)) from rules order by i;`).map(JSON.parse.bind(JSON));
  if (fixtures.length !== 24) throw Error('trek fixtures');
  let checked = 0;
  let bad = 0;
  for (let i = 0; i < count; i++) {
    const { r, s } = fixtures[i % fixtures.length];
    const state = copy(s);
    state.seed = 1 + int(2147483645);
    const initial = copy(state);
    const moves = [], states = [];
    for (let j = 0; j < 80 && state.phase === 'fight'; j++) {
      const plan = botTurn(r, state, 5, rand);
      for (let m = ''; m !== 't' && state.phase === 'fight'; ) {
        m = botNext(r, state, plan);
        tripPlay(r, state, m);
        moves.push(m);
        states.push(copy(state));
      }
    }
    if (state.phase !== 'end') throw Error('unfinished');
    const literal = (x) => "'" + JSON.stringify(x).replaceAll("'", "''") + "'::jsonb";
    const result = ask(`with recursive play(i,v) as (select 0,${literal(initial)}
      union all select i+1,public.trip_play(${literal(r)},v,array[${literal(moves)}->>i]) from play where i<${moves.length})
      select jsonb_agg(v order by i) from play where i>0;`);
    const actual = JSON.parse(result[0]);
    const { isDeepStrictEqual } = await import('node:util');
    for (let j = 0; j < states.length; j++) {
      if (!isDeepStrictEqual(states[j], actual[j])) {
        if (!bad) console.error('첫 차이', i, j, moves[j]);
        bad++;
      }
      checked++;
    }
  }
  console.log(`깊은 원정 ${count}판, 견준 모습 ${checked}개, 다른 것 ${bad}개`);
  process.exitCode = bad ? 1 : 0;
} else if (mode === 'grade') {
  const N = +(process.argv[3] ?? 40);
  const at = process.argv[5] ?? 'field';
  const people = (REGION === 'prism' ? [570, 800, 940, 1100, 1300, 1500, 1700, 1900, 2500, 3500, 5000] : REGION === 'cliff' ? [399, 570, 700, 800, 940, 1100, 1375, 1568, 2000, 3000, 5000] : REGION === 'forest' ? [160, 262, 399, 570, 700, 800, 940, 1075, 1375, 1568] : [0, 30, 60, 100, 150, 200, 250, 300, 375, 475, 600, 800, 1000]).map((sum) => [sum, 0, 0]);
  const [spots, ...out] = ask(`${spotsSql}\n${peopleSql(people)}`).map((l) => JSON.parse(l));
  const bins = {};
  for (const { pow, rules } of out) {
    R = rules;
    for (const s of spots) {
      if (s.id.split(':')[1] !== at) continue;
      const bin = (bins[Math.floor((pow.might * 10) / s.power) * 10] ??= { n: 0, loose: 0, good: 0 });
      for (let i = 0; i < N; i++) {
        bin.n += 1;
        bin.loose += oneFight(s, 3, 0, at !== 'field').won;
        bin.good += oneFight(s, 60, 0, at !== 'field').won;
      }
    }
  }
  console.log(`${at}: 내 힘 ÷ 무리 힘(%) | 대충 | 잘 | 판`);
  for (const [k, b] of Object.entries(bins).sort((a, b) => a[0] - b[0])) console.log(`  ${k}: ${Math.round((b.loose / b.n) * 100)}% | ${Math.round((b.good / b.n) * 100)}% | ${b.n}`);
} else if (mode === 'balance') {
  const N = +(process.argv[3] ?? 40);
  // 스텟 합을 다섯에 고루 나눈 사람. 뒤의 둘은 하트와 무기 강화까지 있는 사람
  const people = process.env.SUMS ? process.env.SUMS.split(',').map((sum) => [+sum, 0, 0]) : REGION === 'prism' ? [800, 1100, 1500, 1900].map((sum) => [sum, 0, 0]) : REGION === 'cliff' ? [570, 800, 1100, 1375].map((sum) => [sum, 0, 0]) : REGION === 'forest' ? [399, 570, 800, 1075, 1375, 1568].map((sum) => [sum, 0, 0]) : REGION !== 'plain' ? [160, 262, 399, 570, 1075, 1271].map((sum) => [sum, 0, 0]) : [[0, 0, 0], [50, 0, 0], [150, 0, 0], [300, 0, 0], [475, 0, 0], [1000, 0, 0], [150, 2, 10], [475, 3, 20]];
  const out = ask(`${spotsSql}\n${peopleSql(people)}`).map((l) => JSON.parse(l));
  const spots = out.shift();
  const packs = process.env.PACKS?.split(';').map((p) => p.split('@'));
  if (packs) spots.splice(1, spots.length, ...packs.map(([foes, power, at = 'field'], i) => ({ id: `${foes}@${power}:${at}`, kind: 'hard', foes: foes.split(','), power: +power, step: out[0].rules.steps.length + i })));
  if (packs) for (const { rules } of out) rules.steps.push(...packs.map(([, power]) => ({ ...rules.steps[spots[0].step], early: +power })));
  if (packs) spots.shift();
  const groups = {};
  for (const s of spots) (groups[s.id.split(':').slice(0, 2).join(' ')] ??= []).push(s);
  for (const [k, [sum, hearts, gear]] of people.entries()) {
    if (process.argv[5] !== undefined && k !== +process.argv[5]) continue;
    const { pow, weak, rules } = out[k];
    R = rules;
    console.log(`\n스텟 합 ${sum}${hearts ? `, 하트 ${hearts}, 강화 ${gear}` : ''}: 피해 ${pow.me.atk}%, 체력 ${pow.me.hp}%, 동료 ${pow.smith.atk}%`);
    for (const [name, list] of Object.entries(groups)) {
      if (process.argv[6] && !name.startsWith(process.argv[6])) continue;
      const field = name.endsWith('field');
      const line = [];
      for (const [bot, how, bags] of [['잘', 60, 0], ['대충', 3, 0], ...(field ? [] : [['잘+물건 둘', 60, 2], ['대충+물건 둘', 3, 2]])]) {
        let won = 0, turns = 0, left = 0, stuck = 0;
        const n = field ? N : N * 2;
        for (let i = 0; i < n; i++) {
          const spot = list[i % list.length];
          const s = oneFight(spot, how, bags, !process.env.NO_ITEMS);
          turns += s.turns;
          stuck += s.phase === 'fight';
          if (s.won) {
            won += 1;
            left += s.party.reduce((a, p) => a + p.hp / p.max, 0) / 3;
          }
        }
        line.push(`${bot} ${Math.round((won / n) * 100)}% ${(turns / n).toFixed(1)}차례 ${won ? Math.round((left / won) * 100) : '-'}%${stuck ? ` 멈춘 판 ${stuck}` : ''}`);
      }
      const easy = field ? list.filter((s) => pow.might * 100 >= s.power * weak).length : 0;
      console.log(`  ${name}: ${line.join(' | ')}${field ? ` | 바로 이김 ${easy}/${list.length}` : ''}`);
    }
  }
} else if (mode === 'plain') {
  const N = +(process.argv[3] ?? 300);
  // FORKS=2는 지역 동료, 3은 랜드마크의 손님과 배운 기술을 섞는다.
  const third = process.env.FORKS === '3';
  const more = process.env.FORKS === '2';
  const extra = third ? (process.env.GUESTS === '7' ? [7, 8, 9, 10, 11, 12, 13] : [1, 2, 3, 4, 5, 6]).map((n) => 'visitor_' + String(n).padStart(2, '0'))
    : more ? JSON.parse(ask(`select coalesce(jsonb_agg(hero order by hero),'[]') from public.content_hero_people;`)[0]) : [];
  if (more && extra.length !== 14) throw new Error('지역 동료 명단 확인 필요');
  const ids = ['me', ...R.crew, ...extra];
  const paired = process.env.PAIRS === '1';
  const forks = paired || more || third || process.env.FORKS === '1';
  const spots = JSON.parse(ask(forks
    ? `select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'floor',low,'foes',foes,'step',0) order by sort)
       from public.content_run_packs where enabled and region='${REGION}';`
    : spotsSql)[0]);
  const duos = paired ? JSON.parse(ask(`select jsonb_agg(jsonb_build_object(
    'id',id,'name',name,'who',array[a,b],'need',4,'effect',effect,'growth',public.run_setting('pair_heart_pct',0)) order by id)
    from public.content_hero_pairs where enabled;`)[0]) : [];
  // 짧은 전투만 나오는 곳도 모든 짝이 충전할 수 있게 긴 전투를 섞는다.
  if (paired) {
    const ordinary = [...spots];
    for (let i = 0; i < duos.length; i++) spots.push({ ...ordinary[i % ordinary.length], part: 360 });
  }
  const pows = Array.from({ length: forks ? spots.length : 12 }, (_, i) => Object.fromEntries(ids.map((id) => [id, i ? { atk: 100 + int(i * 35), hp: 100 + int(i * 35) } : { atk: 100, hp: 100 }])));
  if (forks) {
    const slots = third ? "case when hero like 'visitor%' then pos<=4 else pos between 5 and 8 end" : 'pos<=4';
    const roster = JSON.parse(ask(`select jsonb_object_agg(hero,crew) from (
      select hero,jsonb_build_object('skills',jsonb_agg(id order by pos) filter(where ${slots}),
        'traits',jsonb_agg(id order by pos) filter(where act='trait'),'level',4,'gauge',2
        ${paired ? ", 'special',max(id) filter(where act='special')" : ''}) crew
      from public.content_hero_moves where hero=any(array['${ids.join("','")}']) group by hero) x;`)[0]);
    const mixed = copy(roster);
    if (third) {
      if (ids.some((id) => roster[id]?.skills?.length !== 4)) throw new Error('셋째 묶음 기술과 랜드마크의 손님 명단 확인 필요');
      // 처음 공격과 스킬 하나, 배운 방어와 스킬 하나를 같이 든 판도 견준다.
      const sets = JSON.parse(ask(`select jsonb_object_agg(hero,skills) from (
        select hero,jsonb_build_array(min(id) filter(where pos=1),min(id) filter(where pos=2),
          min(id) filter(where pos between 5 and 8 and act='skill'),min(id) filter(where pos between 5 and 8 and act='guard')) skills
        from public.content_hero_moves where hero=any(array['${['me', ...R.crew].join("','")}']) group by hero) x;`)[0]);
      for (const [id, skills] of Object.entries(sets)) {
        if (skills.some((skill) => !skill)) throw new Error(`처음 기술과 배운 기술 확인 필요 (${id})`);
        mixed[id].skills = skills;
      }
    }
    for (const [i, p] of pows.entries()) {
      Object.assign(p, { loadout: third && i % 3 === 2 ? mixed : roster, forks: third ? 3 : more ? 2 : 1 });
      if (paired) {
        const { growth, ...pair } = duos[i % duos.length];
        p.pair = { ...pair, pct: 100 + growth * (i % 7) };
        if (spots[i].part) {
          p.loadout = copy(roster);
          p.lunch = { eaten: true, stat: 'all', pct: 3 };
          for (const id of ids) {
            p[id] = { atk: 95, hp: 900 };
            const strength = id === p.pair.who[0] ? 160 : 320;
            const keys = ['charge', 'skillDmg', 'counter', 'drain', 'heal', 'shield', 'extraBoost'];
            p.loadout[id].gear = { effects: Object.fromEntries(keys.map((key) => [key, { id: key, strength, wide: true, level: 4 }])) };
          }
        }
      }
    }
  }
  const guarded = (sql) => process.env.DEF !== '1' ? `select ${sql};`
    : `select jsonb_set(q.r,'{heroes}',(select jsonb_object_agg(k,v||jsonb_build_object('def',60+(ascii(right(k,1))*37+length(k)*53)%300)) from jsonb_each(q.r->'heroes') h(k,v))) from (select ${sql} r) q;`;
  const rulesSql = (prefix = '') => pows.map((p, i) => prefix + guarded(forks
    ? `public.run_rules('${JSON.stringify(p)}','${REGION}','${JSON.stringify(spots[i])}')`
    : `public.plain_rules('${JSON.stringify(p)}','${REGION}')`)).join('\n');
  const rules = ask(rulesSql()).map((l) => JSON.parse(l));
  const usedForks = new Set();
  const usedPairs = {};
  const cases = [];
  const tries = [];
  const ends = { true: 0, false: 0 };
  const stuck = [];
  for (let i = 0; i < N; i++) {
    const w = i % pows.length;
    R = rules[w];
    const spot = forks ? { ...spots[w], power: R.steps[0].early } : spots[i % spots.length];
    const mate = (more || third) && extra[i % extra.length];
    const party = R.pair ? R.crew.filter((id) => R.pair.who.includes(id))
      : mate ? [mate, one(R.crew.filter((id) => id !== mate))] : one(pairs);
    const bag = [];
    if (forks) {
      for (const who of ['me', ...party]) {
        for (const skill of R.heroes[who].skills) {
          if (rand() < 0.6) bag.push(one(R.gifts.filter((g) => g.skill === skill && g.fork)).id);
        }
      }
      if (!bag.length) bag.push(one(R.gifts.filter((g) => g.who === 'me' && g.fork)).id);
      if (i % 2) bag.push(one(R.gifts.filter((g) => !g.skill)).id);
    } else {
      const pool = R.gifts.filter((g) => !g.who || g.who === 'me' || party.includes(g.who)).map((g) => g.id);
      bag.push(...Array.from({ length: int(5) }, () => pool.splice(int(pool.length), 1)[0]));
    }
    const heroes = Object.fromEntries(['me', ...party].map((id) => {
      const max = R.heroes[id].hp;
      const hp = paired && spot.part ? max : 1 + int(max);
      return [id, { hp, max, bond: int(2), ...(REGION !== 'plain' && rand() < 0.4 ? { poison: 1 + int(9) } : {}) }];
    }));
    if (forks) for (const h of Object.values(heroes)) h.bond = 0;
    const seed = i < 3 ? [1, 2, 2147483646][i] : 1 + int(2147483645);
    const left = i % 5 ? { salve: int(4), candy: int(3) } : {};
    const s = plainStart(spot, spot.step, party, seed, heroes, bag, left);
    // run_go는 새 방에서 방문 기록을 비운다. run_meet은 현재 무리를 끝에 붙인 뒤 run_fight를 부른다.
    const prior = {};
    if (paired) {
      const test = i % (R.pair.need + 3);
      const sameRoom = test !== R.pair.need + 1;
      const swapped = test === R.pair.need + 2;
      const meter = Math.min(test, R.pair.need);
      const before = swapped ? ['me', party[0], R.crew.find((id) => !party.includes(id))] : ['me', ...party];
      prior.used = sameRoom ? ['1', '0'] : ['0'];
      prior.fight_state = { won: true, party: before.map((id) => ({ id })), fight: { pair: meter } };
      if (sameRoom && !swapped) s.fight.pair = meter;
    }
    const c = { w, spot: forks ? spot : spot.id, party, seed, heroes, bag, left, prior, parts: [], states: [copy(s)] };
    let part = [];
    let size = 1;
    const how = paired ? 2 + i % 3 : [0, 6, 20, 30][i % 4];
    fightOut(s, how, (st, m) => {
      if (forks && m.startsWith('a:')) {
        const skill = m.split(':')[1];
        if (skill === R.pair?.id) usedPairs[skill] = (usedPairs[skill] ?? 0) + 1;
        const g = R.gifts.find((x) => x.skill === skill && x.fork && bag.includes(x.id));
        if (g) usedForks.add(g.id);
      }
      part.push(m);
      if (part.length >= size || st.phase === 'end') {
        c.parts.push(part);
        c.states.push(copy(st));
        part = [];
        size = 1 + int(10);
      }
      if (paired && st.phase === 'fight' && rand() < 0.15) {
        const after = copy(st);
        const move = 'a:' + R.pair.id + (R.skills[R.pair.id].to === 'foe' ? ':0' : '');
        let ok = true;
        try { tripPlay(R, after, move); } catch { ok = false; }
        tries.push({ w, s: copy(st), m: move, ok, after: ok ? after : null });
      }
      if (rand() < 0.1) {
        const m2 = one([...Object.keys(R.skills).map((k) => `a:${k}${one(['', ':0', ':1', ':me', `:${party[0]}`])}`), 't', 'w:boss', 'g:whet', 'e:a', `c:${party[0]}:0`, 'i', 'i:', 'i:none', 'i:salve', 'i:salve:0', 'i:salve:me', `i:salve:${party[0]}`, 'i:salve:nobody', 'i:candy', 'i:candy', 'i:candy:me', 'i:candy:me:1']);
        const after = copy(st);
        let ok = true;
        try {
          tripPlay(R, after, m2);
        } catch {
          ok = false;
        }
        tries.push({ w, s: copy(st), m: m2, ok, after: ok ? after : null });
      }
    });
    if (s.phase === 'fight') stuck.push(`${spot.id} 봇 ${how} ${s.party.map((p) => `${p.id} ${p.hp}`)} 적 ${s.fight.foes.map((f) => `${f.kind} ${f.hp} 힘 ${f.up}`)} 피해 ${pows[w].me.atk} 체력 ${pows[w].me.hp}`);
    else ends[s.won] += 1;
    cases.push(c);
  }
  const line = (v) => JSON.stringify(v).replaceAll('\\', '\\\\');
  const out = ask(`create temp table cases (id serial, c jsonb) on commit drop;
create temp table tries (id serial, c jsonb) on commit drop;
create temp table rules (id serial, r jsonb) on commit drop;
copy cases (c) from stdin;
${cases.map(line).join('\n')}
\\.
copy tries (c) from stdin;
${tries.map(line).join('\n')}
\\.
${rulesSql('insert into rules (r) ')}
create temp table bad (id integer, what text) on commit drop;
do $$
declare x record; r jsonb; s jsonb; ok boolean;
begin
  for x in select * from cases order by id loop
    select q.r into r from rules q where q.id = (x.c ->> 'w')::integer + 1;
    s := ${forks ? `public.run_fight(jsonb_populate_record(null::public.player_runs,jsonb_build_object(
      'road',jsonb_build_array(x.c->'spot'),'at',0,'party',x.c->'party','hp',x.c->'heroes','bag',x.c->'bag','items',x.c->'left') || (x.c->'prior')),
      r,(x.c->>'seed')::bigint,null)` : `public.plain_fight(r, x.c ->> 'spot', array(select jsonb_array_elements_text(x.c -> 'party')), (x.c ->> 'seed')::bigint, x.c -> 'heroes', array(select jsonb_array_elements_text(x.c -> 'bag'))) || jsonb_build_object('items', x.c -> 'left')`};
    for i in 0..jsonb_array_length(x.c -> 'parts') loop
      if i > 0 then s := public.trip_play(r, s, array(select jsonb_array_elements_text(x.c -> 'parts' -> (i - 1)))); end if;
      ${paired ? `-- 이어 하기로 받은 상태에서 다음 명령을 보낸다.
      s := public.run_row(jsonb_populate_record(null::public.player_runs,jsonb_build_object('fight_state',s)))->'state';` : ''}
      if s is distinct from x.c -> 'states' -> i then
        insert into bad values (x.id, 'part ' || i || ' ' || (select string_agg(e.key || ' ' || e.value || ' / ' || (x.c -> 'states' -> i -> e.key), ' ; ') from jsonb_each(s) e where e.value <> x.c -> 'states' -> i -> e.key));
        exit;
      end if;
    end loop;
  end loop;
  for x in select * from tries order by id loop
    select q.r into r from rules q where q.id = (x.c ->> 'w')::integer + 1;
    begin
      s := public.trip_play(r, x.c -> 's', array[x.c ->> 'm']);
      ok := true;
    exception when others then
      ok := false;
    end;
    if ok <> (x.c ->> 'ok')::boolean or (ok and s <> x.c -> 'after') then insert into bad values (-x.id, 'try ' || (x.c ->> 'm')); end if;
  end loop;
end $$;
select jsonb_build_object('bad', count(*), 'first', jsonb_agg(id || ': ' || what)) from bad;`);
  const { bad, first } = JSON.parse(out[0]);
  if (paired) console.log(JSON.stringify(usedPairs));
  if (forks) console.log(`실제로 쓴 갈래(큰 강화 포함) ${usedForks.size}종`);
  console.log(`${REGION} 전투 ${N}판(이긴 판 ${ends.true}, 진 판 ${ends.false}${stuck.length ? `, 60차례에서 멈춘 판 ${stuck.length}: ${stuck.join(', ')}` : ''}), 견준 모습 ${cases.reduce((a, c) => a + c.states.length, 0)}개, 아무거나 보내 본 것 ${tries.length}개(받은 것 ${tries.filter((t) => t.ok).length})`);
  console.log(bad === 0 ? '모두 같음' : `다른 것 ${bad}개\n${first.slice(0, 5).join('\n')}`);
  process.exitCode = bad === 0 ? 0 : 1;
} else if (rates) {
  const N = +(process.argv[3] ?? 10);
  for (const [name, how, times] of [['생각', 70, N], ['적당히', 20, N * 2], ['아무거나', 0, N * 4]]) {
    let won = 0;
    let all = 0;
    const stop = {};
    const team = {};
    const pressed = [];
    const turns = [];
    for (const p of pairs) {
      let w = 0;
      for (let i = 0; i < times; i++) {
        let n = 0;
        const s = run(p, 1 + int(2147483645), how, (_, m) => (n += m && m !== 't' ? 1 : 0));
        all += 1;
        if (s.won) {
          w += 1;
          pressed.push(n);
          turns.push(s.turns);
        } else stop[s.step + 1] = (stop[s.step + 1] ?? 0) + 1;
      }
      won += w;
      team[p.join('+')] = Math.round((w / times) * 100);
    }
    const avg = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-');
    console.log(`${name}: ${((won / all) * 100).toFixed(1)}% (${all}판) 이긴 판의 고른 수 ${avg(pressed)}, 차례 ${avg(turns)}, 가장 빠른 차례 ${Math.min(...turns)}, 멈춘 칸 ${JSON.stringify(stop)}`);
    if (how) console.log('  ', JSON.stringify(team));
  }
} else {
  const N = +(process.argv[2] ?? 300);
  const cases = [];
  const tries = [];
  const ends = { true: 0, false: 0 };
  let moves = 0;
  const things = [...Object.keys(R.skills).map((k) => `a:${k}`), ...R.gifts.map((g) => `g:${g.id}`), 't', 'e:a', 'e:b', 'e:c', 'e', 'a', 'w', '', ':', 't:', 'w:boss', 'w:rest', 'w:mid', 'w:easy', 'w:event', 'w:hard', 'a:none', 'c:me:0', 'g'];
  for (let i = 0; i < N; i++) {
    const party = pairs[i % pairs.length];
    const seed = i < 3 ? [1, 2, 2147483646][i] : 1 + int(2147483645);
    const c = { party, seed, tales: null, parts: [], states: [] };
    let part = [];
    let size = 0;
    const done = run(party, seed, [0, 6, 20, 30][i % 4], (s, m) => {
      if (m === null) {
        c.tales = copy(s.tales);
        c.states.push(copy(s));
      } else {
        part.push(m);
        moves += 1;
        if (part.length >= size || s.phase === 'end') {
          c.parts.push(part);
          c.states.push(copy(s));
          part = [];
          size = 1 + int(i % 5 ? 12 : 1);
        }
      }
      if (rand() < 0.06) {
        const at = one(['', '', ':0', ':1', ':2', ':9', ':me', `:${party[0]}`, `:${party[1]}`, ':01', ':1:1']);
        const m2 = rand() < 0.15 ? `c:${one([...R.crew, 'me'])}:${int(3)}` : one(things) + at;
        const after = copy(s);
        let ok = true;
        try {
          tripPlay(R, after, m2);
        } catch {
          ok = false;
          if (JSON.stringify(after) !== JSON.stringify(s)) throw new Error(`거절했는데 모습이 바뀜: ${m2}`);
        }
        tries.push({ s: copy(s), m: m2, ok, after: ok ? after : null });
      }
    });
    ends[done.won] += 1;
    cases.push(c);
  }
  const line = (v) => JSON.stringify(v).replaceAll('\\', '\\\\');
  const t0 = Date.now();
  const out = psql(`begin;
create temp table cases (id serial, c jsonb) on commit drop;
create temp table tries (id serial, c jsonb) on commit drop;
copy cases (c) from stdin;
${cases.map(line).join('\n')}
\\.
copy tries (c) from stdin;
${tries.map(line).join('\n')}
\\.
create temp table bad (id integer, what text) on commit drop;
do $$
declare x record; r jsonb := public.trip_rules(); s jsonb; i integer; ok boolean;
begin
  for x in select * from cases order by id loop
    s := public.trip_new(r, array(select jsonb_array_elements_text(x.c -> 'party')), (x.c ->> 'seed')::bigint, x.c -> 'tales');
    for i in 0..jsonb_array_length(x.c -> 'parts') loop
      if i > 0 then s := public.trip_play(r, s, array(select jsonb_array_elements_text(x.c -> 'parts' -> (i - 1)))); end if;
      if s <> x.c -> 'states' -> i then
        insert into bad values (x.id, 'part ' || i || ' ' || (x.c -> 'parts' -> (i - 1))::text || ' ' || (select string_agg(e.key || ' ' || e.value || ' / ' || (x.c -> 'states' -> i -> e.key), E'\\n   ') from jsonb_each(s) e where e.value <> x.c -> 'states' -> i -> e.key));
        exit;
      end if;
    end loop;
  end loop;
  for x in select * from tries order by id loop
    begin
      s := public.trip_play(r, x.c -> 's', array[x.c ->> 'm']);
      ok := true;
    exception when others then
      ok := false;
      if sqlerrm <> 'bad move' then insert into bad values (-x.id, (x.c ->> 'm') || ' ' || sqlerrm); end if;
    end;
    if ok <> (x.c ->> 'ok')::boolean or (ok and s <> x.c -> 'after') then insert into bad values (-x.id, 'try ' || (x.c ->> 'm')); end if;
  end loop;
end $$;
select count(*) from bad;
select id || ': ' || what from bad order by abs(id) limit 5;
rollback;`);
  const [n, ...rest] = out.split('\n');
  console.log(`${N}판(끝까지 ${ends.true}, 진 판 ${ends.false}), 고른 것 ${moves}개, 견준 모습 ${cases.reduce((a, c) => a + c.states.length, 0)}개, 아무거나 보내 본 것 ${tries.length}개(받은 것 ${tries.filter((t) => t.ok).length}), ${Date.now() - t0}ms`);
  console.log(n === '0' ? '모두 같음' : `다른 것 ${n}개\n${rest.join('\n')}`);
  process.exitCode = n === '0' ? 0 : 1;
}
