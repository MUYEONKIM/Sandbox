// 챕터 원정의 처음부터 끝까지를 로컬 DB(사본: PGDB=이름)에서 한 사람으로 해 본다. 남긴 것은 지우지 않으니 사본에서만 돌린다.
//   PGDB=tmp_chapters node scripts/chapter-check.mjs <플레이어 id> [레벨=140]
//   챕터의 사람은 NEW에 적은 챕터에서 처음 만나고(NEW=1,4,6,8,10,11,12,13,14) 나머지는 이미 함께한다. 두 길을 다 보려면 NEW=1,5,7,9로 한 번 더 돌린다
//   실제 서버의 사본은 표의 주인이 달라 PGROLE=supabase_admin도 준다
import { isDeepStrictEqual } from 'node:util';
import { writeFileSync } from 'node:fs';
import { arr, botNext, botTurn, lit, psql, session, tripPlay, tripSkill } from './chapter-db.mjs';
if (!process.env.PGDB) throw Error('사본 DB의 이름을 PGDB로 준다');
const me = process.argv[2], level = +(process.argv[3] ?? 140), fresh = (process.env.NEW ?? '1,4,6,8,10,11,12,13,14').split(',').map(Number);
const db = session(me);
await db.login();
const ms = {};
const rpc = async (sql) => {
  const t = performance.now(), out = JSON.parse((await db.ask(`select ${sql};`)) || 'null'), name = sql.split('(')[0] + (/,true,/.test(sql) ? ' 되풀이' : '');
  (ms[name] ??= []).push(performance.now() - t);
  return out;
};
const fails = [];
const ok = (name, yes, more = '') => { if (!yes) fails.push(name + ' ' + more); console.log(yes ? '  맞음' : '  틀림', name, yes ? '' : more); };
const refuse = async (name, sql, want) => { let got = '받아들임'; try { await rpc(sql); } catch (e) { got = e.message; } ok(`거절 ${name}`, got === want, `${got} ≠ ${want}`); };
const sample = {};

psql(`delete from player_chapter_runs where player='${me}'; delete from player_chapters where player='${me}'; delete from player_chapter_book where player='${me}'; delete from player_chapter_boxes where player='${me}'; delete from player_hero_levels where player='${me}';
 update profiles set hp=greatest(hp,1) where id='${me}'; update content_settings set value=0 where key='chapter.on';`);
ok('꺼져 있으면 null', await rpc('chapter_open()') === null);
await refuse('꺼짐', `chapter_start(1,1,array['me','smith'])`, 'off');
psql(`select chapter_turn_on(); select chapter_part(2,true); select chapter_part(3,true); select chapter_part(4,true); update content_settings set value=1 where key in ('story.on','run.people');`);
ok('시험판이 꺼짐', psql(`select value from content_settings where key='trek.on'`) === '0' && psql(`select count(*) from player_treks where status='on'`) === '0');

let book = await rpc('chapter_open()');
sample.open = book;
ok('처음 편성 다섯', book.team.length === 5 && book.team[0] === 'me', book.team.join());
// 챕터의 사람은 아래에서 지웠다가 다시 만나므로 처음부터 있는 여섯과 간다
const team = ['me', 'barista', 'doctor', 'explorer', 'smith'];
ok('첫 에피소드', isDeepStrictEqual(book.now, { chapter: 1, no: 1 }) && book.episodes.length === 140 && book.chapters.length === 14);
ok('모두 레벨 1', Object.values(book.heroes).every((h) => h.level === 1));
const CAP = { R: 20, SR: 40, SSR: 60, UR: 80, UIR: 110, SPR: 140 };
ok('상한은 등급대로', Object.values(book.heroes).every((h) => h.id === 'me' || (h.cap === CAP[h.grade] && (!h.up || h.up.cap === CAP[h.up.grade]))));
await refuse('잠긴 곳', `chapter_start(1,2,${arr(team)})`, 'locked');
await refuse('없는 곳', `chapter_start(15,1,${arr(team)})`, 'bad episode');
await refuse('이긴 적 없는 되풀이', `chapter_start(1,1,${arr(team)},true,5)`, 'not won');
await refuse('내가 없는 편성', `chapter_start(1,1,${arr(team.slice(1))})`, 'bad party');
await refuse('같은 사람 둘', `chapter_start(1,1,${arr(['me', team[1], team[1]])})`, 'bad party');

/** 싸움 하나를 봇으로. 한 차례마다 보내고 서버의 모습과 견준다 */
let compared = 0;
async function fight(a) {
  const { run } = a, id = run.fight.run.id;
  const s = structuredClone(run.fight.run.state), sent = [];
  for (let n = 0; ; n++) {
    const plan = botTurn(a.rules, s, 10), picks = [];
    for (let m = ''; s.phase === 'fight' && m !== 't'; ) { m = botNext(a.rules, s, plan); picks.push(m); tripPlay(a.rules, s, m); }
    const out = await rpc(`chapter_moves('${id}',${sent.length},${arr(picks)})`);
    sent.push(...picks); compared++;
    if (!isDeepStrictEqual(out.row.state, s)) { ok('전투가 같음', false, `${run.chapter}-${run.no} ${sent.length}`); return out.run; }
    if (n === 0) { const same = await rpc(`chapter_moves('${id}',0,${arr(sent)})`); if (!isDeepStrictEqual(same, out)) ok('같은 명령을 다시', false); }
    if (out.run) return out.run;
    if (n > 60) throw Error('끝나지 않음');
  }
}
async function episode(c, n, who = team, before) {
  let a = await rpc(`chapter_start(${c},${n},${arr(who)})`);
  const first = a;
  if (before) await before(a.run.before);
  for (;;) {
    const run = await fight(a);
    if (run.stage === 'end') return { run, first };
    const front = run.team.slice(1).sort((x, y) => y.hp / y.max - x.hp / x.max).slice(0, 2).map((x) => x.id);
    a = await rpc(`chapter_next('${run.id}',${run.step},${arr(front)})`);
    sample.break ??= run;
    if (!isDeepStrictEqual(a, await rpc(`chapter_next('${run.id}',${run.step},${arr(front)})`))) ok('다음 싸움을 다시', false);
  }
}
psql(`insert into player_hero_levels(player,hero,level) select '${me}',unnest(${arr(team)}),${level} on conflict(player,hero) do update set level=excluded.level;
 update player_heroes set grade=3 where player='${me}' and hero=any(${arr(team)});`);
const start = await rpc(`chapter_start(1,1,${arr(team)})`);
sample.start = start;
ok('시작을 다시', isDeepStrictEqual(start, await rpc(`chapter_start(1,1,${arr(team)})`)));
await refuse('하던 판', `chapter_start(1,1,${arr(team.slice(0, 3))})`, 'already on');
await refuse('싸우는 중에 닫기', `chapter_done('${start.run.id}')`, 'not now');
ok('앞 이야기', isDeepStrictEqual(start.run.before, ['ch1.1']));
const story = await rpc(`chapter_story('ch1.1')`); ok('이야기 글', story.script.length > 0 && (story.again ? !!story.companion : story.companion === team[1])); // 전에 본 장면은 그때의 동료로 나온다
await refuse('아직 못 볼 이야기', `chapter_story('e1.2.a')`, 'no story');
const quit = await rpc(`chapter_quit('${start.run.id}')`); ok('그만두기', quit.run.status === 'quit' && quit.run.end.heroes.every((h) => isDeepStrictEqual(h.was, h.now)));
await refuse('끝난 판의 명령', `chapter_moves('${start.run.fight.run.id}',0,array['t'])`, 'run over');
let joined = [];
// 나의 등급: 챕터의 군주만 이긴 사람으로 만든다(갈림길에서 이긴 땅을 비운다)
psql(`update player_plains set beaten='{}' where player='${me}'`);
const wins = JSON.parse(psql(`select jsonb_agg(wins order by grade) from content_hero_ranks`)), myGrade = () => +psql(`select hero_list('${me}')#>>'{me,level}'`), want = (n) => wins.findLastIndex((w) => n >= w);
ok('군주를 이기기 전의 나의 등급', myGrade() === 0);
// 끝낸 챕터의 사람: 처음 만나거나(레벨이 챕터 × 10), 2는 이미 25라 그대로, 나머지는 함께하지만 낮아서 오른다
const mates = JSON.parse(psql(`select jsonb_object_agg(c.no,p.hero) from content_chapters c join content_hero_people p on p.region=c.region where c.no<=14`));
const known = Array.from({ length: 14 }, (_, i) => i + 1).filter((c) => !fresh.includes(c));
psql(`delete from player_hero_levels where player='${me}' and hero=any(${arr(Object.values(mates))}); delete from player_heroes where player='${me}' and hero=any(${arr(fresh.map((c) => mates[c]))});
 select trek_join('${me}',region) from content_chapters where no in (${known}); insert into player_hero_levels(player,hero,level,xp) values('${me}','${mates[2]}',25,7) on conflict(player,hero) do update set level=25,xp=7;`);
const soup = () => +psql(`select coalesce(sum(count),0) from food_stock where player='${me}' and food='potato_soup'`), soups = soup();
// 마지막 장면에서 앞의 네 선택을 다시 읽는다. 같은 사본으로 두 번 돌려도 이번 선택을 보게 한다.
const choices = { 'fog.2': { 나루: '함께 쓴 이름' }, 'starfall.2': { 별: '둠' }, 'harbor.2': { 답장: '불' }, 'darktown.2': { 부름: '없이' } };
const answers = { ...choices, 'eggkeeper.1': { 알: '새끼' }, 'glassblower.1': { 유리: '꽃' }, 'gatekeeper.1': { 문: '같이' }, 'home.2': { 이름지기: '시험' } };
const endings = {
  11: [fresh.includes(11) ? 'eggkeeper.1' : 'e11.10.b'],
  12: [fresh.includes(12) ? 'glassblower.1' : 'e12.10.b'],
  13: [fresh.includes(13) ? 'gatekeeper.1' : 'e13.10.b', 'ch4.3'],
  14: ['castle.3', fresh.includes(14) ? 'namekeeper.1' : 'e14.10.b', 'home.1', 'home.2'],
};
psql(`delete from player_story_scenes where player='${me}' and scene=any(${arr([...Object.keys(choices), 'darktown.1', 'castle.1', 'castle.2', ...Object.values(endings).flat()])})`);
const remember = async (id) => {
  const t = await rpc(`chapter_story(${lit(id)})`);
  if (['castle.2', 'namekeeper.1', 'home.2'].includes(id)) {
    ok(`${id} 앞의 선택`, Object.values(choices).every((pick) => Object.entries(pick).every(([k, v]) => t.memory[k] === v)));
  }
  const picks = answers[id] ?? {};
  await rpc(`chapter_told(${lit(id)},${lit(JSON.stringify(picks))}::jsonb)`);
  const again = await rpc(`chapter_story(${lit(id)})`);
  ok(`${id} 다시 읽기`, again.again && (id !== 'home.2' || again.memory.지은이름 === '있음'));
};
for (let c = 1; c <= 14; c++) for (let n = 1; n <= 10; n++) {
  if (c === 11 && n === 1) {
    // 갈림길에서 이긴 땅과 합쳐 세고, 같은 땅은 한 번만 센다
    const land = (c) => psql(`select region from content_chapters where no=${c}`), beat = (list) => psql(`insert into player_plains(player,beaten) values('${me}','${JSON.stringify(Object.fromEntries(list.map((x) => [x, 1])))}') on conflict(player) do update set beaten=excluded.beaten`);
    beat([land(1), land(2)]); ok('같은 땅은 한 번만', myGrade() === want(10));
    beat([11, 12, 13, 14].map(land)); ok('갈림길의 땅 넷을 더하면', myGrade() === want(14), `${myGrade()}`);
    psql(`update player_plains set beaten='{}' where player='${me}'`);
  }
  if ((c === 11 || c === 13) && n === 1) psql(`update player_heroes set grade=${c === 11 ? 4 : 5} where player='${me}' and hero=any(${arr(team)});`);
  const who = n === 3 && c <= 10 ? team.slice(0, 2) : team;
  const expectedBefore = c === 14 && n === 1 ? ['darktown.1', 'darktown.2', 'e14.1.a']
    : c === 14 && n === 10 ? ['castle.1', 'castle.2'] : c >= 11 && n === 10 ? [`e${c}.10.a`] : null;
  let { run, first } = await episode(c, n, who, async (ids) => {
    if (!expectedBefore) return;
    ok(`${c}-${n} 앞 이야기`, isDeepStrictEqual(ids, expectedBefore));
    for (const id of ids) await remember(id);
  });
  // 마지막에는 권장보다 높일 수 없어 질 수도 있다. 진 판도 서버와 견주고, 앞 장면이 다시 오지 않는지 본다.
  for (let retry = 0; c > 10 && !run.end.won && retry < 10; retry++) {
    await rpc(`chapter_done('${run.id}')`);
    ({ run, first } = await episode(c, n, who));
    ok(`${c}-${n} 다시 도전`, first.run.before.length === 0);
  }
  if (!run.end.won) throw Error(`${c}-${n} 이기지 못함`);
  for (const id of run.end.after) if (id in choices || expectedBefore) await remember(id);
  if (c >= 11 && n === 10) ok(`${c}-10 뒤 장면 순서`, isDeepStrictEqual(run.end.after, endings[c]));
  if (c === 14 && n === 10) {
    ok('마지막 장면에 쓴 이름', psql(`select given_name from player_story_scenes where player='${me}' and scene='home.2'`) === '시험');
    ok('다음 에피소드 없음', run.end.opened.episode === null && run.end.opened.chapter === null);
    ok('레벨 140 상한', psql(`select chapter_reach('${me}')`) === '140' && run.end.heroes.every((h) => h.now.level <= 140 && (h.was.level < 140 || (h.xp === 0 && h.now.xp === 0))));
  }
  if (c === 1 && n === 1) { sample.moved = run; ok('앞 이야기는 한 번만', run.before.length === 0); ok('다음이 열림', isDeepStrictEqual(run.end.opened.episode, { chapter: 1, no: 2 })); }
  ok(`${c}-${n} 요리`, isDeepStrictEqual(run.end.foods, c === 1 && n === 3 ? [{ id: 'potato_soup', name: '감자 수프', count: 3 }] : []), JSON.stringify(run.end.foods));
  if (c === 8 && n === 1) ok('8-1 뒤 이야기', isDeepStrictEqual(run.end.after, ['ch3.1']), JSON.stringify(run.end.after));
  if (c === 11 && n === 1) ok('11-1 뒤 이야기', isDeepStrictEqual(run.end.after, ['harbor.1', 'harbor.2']));
  if (c >= 11 && (n === 5 || n === 10)) {
    const amount = [[7, 7], [7, 8], [5, 6], [5, 6]][c - 11][n === 5 ? 0 : 1];
    ok(`${c}-${n} 네 동료의 조각`, team.slice(1).every((id) => run.end.shards[id]?.got === amount));
  }
  if (c <= 10 && n === 5) ok(`${c}-5 조각`, Object.values(run.end.shards).length === 4 && Object.values(run.end.shards).every((x) => x.got >= 2), JSON.stringify(run.end.shards));
  if (n === 10) { sample['end' + c] = run.end; joined.push(run.end.joined.join()); ok(`${c}-10 뒤 이야기`, run.end.after.length === ([3, 7, 14].includes(c) ? 4 : [10, 13].includes(c) ? 2 : 1) && isDeepStrictEqual(run.end.after, JSON.parse(psql(`select to_jsonb(${fresh.includes(c) ? 'after' : 'known'}) from content_episodes where chapter=${c} and no=10`))) && (c === 14 || run.end.opened.chapter === c + 1), JSON.stringify(run.end.after)); }
  if (n === 10) {
    const rise = run.end.rise;
    ok(`${c}챕터에서 오른 나의 등급`, want(c) > want(c - 1)
      ? rise?.was === want(c - 1) && rise.now === want(c) && (rise.moves.length > 0 || rise.fine)
      : !rise, JSON.stringify(rise));
    const h = JSON.parse(psql(`select jsonb_build_object('level',l.level,'xp',l.xp,'cap',chapter_cap(p.grade,chapter_reach('${me}'))) from player_hero_levels l join player_heroes p using(player,hero) where player='${me}' and hero='${mates[c]}'`)), expectedMate = c === 2 ? [25, 7] : [Math.min(h.cap, c * 10), 0];
    ok(`${c}챕터 동료의 레벨`, isDeepStrictEqual([h.level, h.xp], expectedMate) && run.end.joined.includes(mates[c]) === fresh.includes(c), `${h.level} ${h.xp}`);
  }
  if (n === 10) {
    const grade = myGrade();
    ok(`군주 ${c}명 뒤의 나의 등급`, grade === want(c) && run.end.won, `${grade} ≠ ${want(c)}`);
  }
  ok(`${c}-${n} 닫기`, await rpc(`chapter_done('${run.id}')`) === null && await rpc(`chapter_done('${run.id}')`) === null);
}
console.log('합류', joined.join(' | '));
ok('감자 수프 셋', soup() === soups + 3, `${soups} → ${soup()}`);
// 되풀이: 싸우지 않고 그 수만큼 이긴 결과가 바로 온다. 결과를 보기 전에 다시 보내면 같은 판을 돌려준다
const xpOf = (e) => JSON.parse(psql(`select xp from content_episodes where chapter=${e.chapter} and no=${e.no}`));
// 이기는 동안 상한에 닿았을 수 있어 레벨을 낮추고 센다. 끝나면 되돌린다
const levels = (n) => psql(`update player_hero_levels set level=${n},xp=0 where player='${me}' and hero=any(${arr(team)});`);
levels(60);
let left = 30, plays = 0;
while (left > 0) {
  const c = 1 + (plays % 3), n = 1 + (plays * 3) % 10, call = `chapter_start(${c},${n},${arr(team)},true,${left <= 5 ? 1 : 5})`, times = left <= 5 ? 1 : 5;
  const a = await rpc(call), { run } = a, end = run.end;
  const gain = Math.floor((xpOf(run) * times * 20) / 100), rose = end?.heroes.every((h) => h.xp === gain);
  ok(`되풀이 ${c}-${n}`, run.stage === 'end' && a.rules === null && run.again === times && end.wins === times && end.tried === times && end.won === true && end.foods.length === 0 && end.hint === null && rose, JSON.stringify({ stage: run.stage, again: run.again, wins: end?.wins, tried: end?.tried, rules: a.rules === null, xp: end?.heroes.map((h) => h.xp), gain }));
  if (!isDeepStrictEqual(a, await rpc(call))) ok('되풀이를 다시', false);
  const used = (await rpc('chapter_open()')).again.n;
  if (!plays) { sample.again = a; await refuse('되풀이의 판에 명령', `chapter_next('${run.id}',${run.step},${arr(team.slice(1, 3))})`, 'run over'); }
  left -= end.tried; plays++;
  if (used !== 30 - left) ok('쓴 되풀이', false, `${used} ${30 - left}`);
  await rpc(`chapter_done('${run.id}')`);
}
levels(level);
ok('하루 서른 번', left === 0 && plays === 10, `${left} ${plays}`);
await refuse('오늘은 끝', `chapter_start(1,1,${arr(team)},true,1)`, 'no more today');
// 상자, 먹이기, 갈래
const box = await rpc('chapter_box(1,10)'); ok('상자', !!box.gear && box.box.got); await refuse('상자를 다시', 'chapter_box(1,10)', 'bad box');
sample.box = box;
psql(`insert into food_stock(player,food,count) values('${me}','potato_soup',5) on conflict(player,food) do update set count=5; insert into player_hero_levels(player,hero,level) values('${me}','chef',9) on conflict(player,hero) do update set level=9,xp=0,meals=0;`);
const low = 'chef';
const fed = await rpc(`chapter_feed('${low}','potato_soup',2)`); sample.fed = fed; ok('먹이기', fed.food.count === 3 && fed.gain.now.level * 1e6 + fed.gain.now.xp > fed.gain.was.level * 1e6 + fed.gain.was.xp && fed.hero.meals === 2);
await refuse('하루 세 끼', `chapter_feed('${low}','potato_soup',2)`, 'full today');
await refuse('없는 요리', `chapter_feed('${low}','st_hotteok',1)`, 'bad food');
await refuse('모자람', `chapter_feed('${low}','sea_stew',1)`, 'not enough');
const forks = JSON.parse(psql(`select jsonb_agg(jsonb_build_array(pos,forks->0->>'id')) from content_hero_moves where hero='${team[1]}' and forks is not null and pos<=4`));
const forked = await rpc(`chapter_fork('${team[1]}',${forks[0][0]},${lit(forks[0][1])})`); ok('갈래', forked.forks[forks[0][0]] === forks[0][1]);
await refuse('남의 갈래', `chapter_fork('${team[2]}',${forks[0][0]},${lit(forks[0][1])})`, 'bad fork');
const card = await rpc(`chapter_forks('${team[1]}')`); sample.forks = card;
ok('갈래의 답', card.max === forked.forkMax && isDeepStrictEqual(card.picked, forked.forks) && card.skills.every((k) => k.forks.length === 2 && k.forks.every((f) => f.name && f.text && f.sign && f.patch)));
await refuse('없는 사람의 갈래', `chapter_forks('nobody')`, 'bad hero');
// 고른 갈래가 싸움의 수에 드는지: 규칙과 모습에 있고, 그 기술의 수가 갈래의 바탕 값 × mul이 된다(불은 두 번 반올림한다)
{
  const a = await rpc(`chapter_start(1,2,${arr(team)})`), k = card.skills.find((x) => x.pos === forks[0][0]), f = k.forks[0], st = a.run.fight.run.state, m = forked.mul;
  const g = a.rules.gifts.find((x) => x.fork === f.id), now = tripSkill(a.rules, st, k.id), was = tripSkill(a.rules, { ...st, gifts: [] }, k.id), up = (v, n) => Math.floor((v * n + 50) / 100);
  const want = Object.fromEntries(Object.entries(f.patch).filter(([x]) => ['dmg', 'burn', 'shield', 'heal'].includes(x)).map(([x, v]) => [x, x === 'burn' ? Math.floor((up(v, Math.floor((100 + m.atk) / 2)) * 2 * m.atk + Math.floor((100 + m.atk) / 2)) / (100 + m.atk)) : up(v, x === 'dmg' ? m.atk : m.hp)]));
  ok('갈래가 싸움에 듦', !!g && a.rules.gifts.length === 1 && st.gifts.includes(g.id) && !isDeepStrictEqual(now, was) && Object.entries(want).every(([x, v]) => g.patch[x] === v), JSON.stringify({ patch: g?.patch, want }));
  sample.forked = { skill: k.id, was, now };
  await rpc(`chapter_quit('${a.run.id}')`); await rpc(`chapter_done('${a.run.id}')`);
}
const { run: last } = await episode(1, 2); ok('갈래를 넣은 전투', last.status !== 'on' && last.end.foods.length === 0);
ok('갈래를 비움', isDeepStrictEqual((await rpc(`chapter_fork('${team[1]}',${forks[0][0]},null)`)).forks, {}));
await rpc(`chapter_done('${last.id}')`);
// 진 까닭과 가장 낮은 사람: 레벨을 낮춰 아무것도 하지 않고 진다. 싸운 셋은 나와 앞의 둘이고 뒤의 둘이 더 낮다
{
  const levels = [5, 3, 4, 1, 2], hints = JSON.parse(psql(`select to_jsonb(hints) from content_episodes where chapter=1 and no=5`));
  psql(team.map((id, i) => `update player_hero_levels set level=${levels[i]},xp=0 where player='${me}' and hero='${id}';`).join(' '));
  const lose = async (c, n) => {
    const a = await rpc(`chapter_start(${c},${n},${arr(team)})`);
    for (let i = 0; i < 60; i++) { const out = await rpc(`chapter_moves('${a.run.fight.run.id}',${i},array['t'])`); if (out.run) { await rpc(`chapter_done('${a.run.id}')`); return out.run; } }
    throw Error('지지 않음');
  };
  const lost = [await lose(1, 5), await lose(1, 5), await lose(1, 5)], plain = await lose(1, 1), was = lost[0].end.hint;
  ok('진 까닭이 번갈아 나옴', hints.length === 2 && hints.includes(was) && lost[1].end.hint === hints.find((x) => x !== was) && lost[2].end.hint === was && !lost[0].end.won, JSON.stringify(lost.map((x) => x.end.hint)));
  ok('큰 공격이 없는 보통 싸움은 까닭이 없음', plain.end.won === false && plain.end.hint === null, JSON.stringify(plain.end.hint));
  const big = await lose(1, 6);
  ok('큰 공격이 있는 보통 싸움은 끊는 법', /주황 눈금/.test(big.end.hint ?? ''), JSON.stringify(big.end.hint));
  const fly = await lose(4, 1), ram = await lose(4, 6), sand = await lose(8, 5);
  ok('8-5의 까닭', /모래/.test(sand.end.hint ?? ''), JSON.stringify(sand.end.hint));
  ok('떠 있는 적과 눈금이 있는 적', /떨어져/.test(fly.end.hint ?? '') && /주황 눈금/.test(ram.end.hint ?? ''), JSON.stringify([fly.end.hint, ram.end.hint]));
  ok('싸운 셋 가운데 가장 낮은 사람', [...lost, plain].every((x) => JSON.stringify(x.end.lowest).includes(`"${team[1]}"`)), JSON.stringify([...lost, plain].map((x) => x.end.lowest)));
  sample.lost = lost[0].end;
  psql(`update player_hero_levels set level=${level},xp=0 where player='${me}' and hero=any(${arr(team)});`);
}
book = await rpc('chapter_open()'); sample.after = book;
ok('다 끝낸 뒤', isDeepStrictEqual(book.now, { chapter: 14, no: 10 }) && book.again.n === 30 && book.run === null);
// 장면마다 말하는 사람의 이름이 온다
const talk = (v) => (Array.isArray(v) ? v.flatMap(talk) : v && typeof v === 'object' ? [...(typeof v['누가'] === 'string' ? [v['누가']] : []), ...Object.values(v).flatMap(talk)] : []);
const foes = new Set(), lastFoes = new Set();
for (const e of book.episodes) for (const id of [...e.before, ...e.after]) {
  const t = await rpc(`chapter_story(${lit(id)})`), lost = [...new Set(talk(t.script))].filter((x) => !['동료', '나'].includes(x) && !t.cast[x]);
  if (!t.script.length || lost.length) ok(`이야기 ${id}`, false, lost.join());
  if (/^e/.test(id)) for (const x of talk(t.script)) if (x in book.foes) { foes.add(x); if (e.chapter >= 11) lastFoes.add(x); }
}
ok('4부에서 말하는 적 열아홉', lastFoes.size === 19, [...lastFoes].join());
console.log('말하는 적', foes.size, [...foes].map((x) => book.foes[x]).join(', '));
// 갈래가 없는 위쪽 네 기술만 끼운 사람도 떠나고, 싸우고, 갈래를 고른다
{
  const who = mates[1], set = JSON.parse(psql(`update player_heroes set grade=5 where player='${me}' and hero='${who}'; select hero_list('${me}')#>'{${who},learned}'`).split('\n').at(-1));
  const top = JSON.parse(psql(`select jsonb_agg(id order by array_position(array[5,6,8,7],pos)) from content_hero_moves where hero='${who}' and pos between 5 and 8`));
  ok('위쪽 넷은 갈래가 없음', top.every((id) => set.includes(id)) && psql(`select count(*) from content_hero_moves where id=any(${arr(top)}) and forks is not null`) === '0');
  const kinds = JSON.parse(psql(`select jsonb_object_agg(id,act) from content_hero_moves where id=any(${arr(top)})`)), picks = [...top.filter((x) => kinds[x] === 'attack'), ...top.filter((x) => kinds[x] === 'skill'), ...top.filter((x) => kinds[x] === 'guard')];
  await rpc(`hero_equip('${who}',${arr(picks)})`);
  const seen = await rpc('chapter_open()'); ok('위쪽 넷만 끼운 동료가 목록에 있음', !!seen.heroes[who] && !!(await rpc(`trek_roster('${me}')`).catch(() => JSON.parse(psql(`select trek_roster('${me}')`))))[who]);
  const { run, first } = await episode(1, 1, ['me', who, ...team.slice(1, 4)]);
  ok('그 동료와 싸우고 결과까지', isDeepStrictEqual(first.rules.heroes[who].skills, picks) && run.end.heroes.some((h) => h.id === who), JSON.stringify(first.rules.heroes[who]?.skills));
  await rpc(`chapter_done('${run.id}')`);
  const f = await rpc(`chapter_forks('${who}')`); ok('그 동료의 갈래', f.skills.length >= 3 && f.skills.every((x) => x.forks.length));
  book = await rpc('chapter_open()');
}
// 상한: 등급이 낮아도 지금 챕터의 권장 레벨까지. 챕터를 꺼도 레벨과 경험치는 그대로다
ok('상한이 챕터를 따름', Object.values(book.heroes).every((h) => h.cap === Math.max(CAP[h.grade] ?? 0, h.id === 'me' ? h.cap : 140) && h.cap >= 140 && (!h.up || h.up.cap === Math.max(CAP[h.up.grade], 140))), JSON.stringify(Object.values(book.heroes).map((h) => [h.id, h.grade, h.cap, h.up])));
{
  const r = Object.values(book.heroes).find((h) => h.grade === 'R');
  if (r) {
    psql(`insert into player_hero_levels(player,hero,level,xp) values('${me}','${r.id}',45,7) on conflict(player,hero) do update set level=45,xp=7,meals=0; insert into food_stock(player,food,count) values('${me}','potato_soup',5) on conflict(player,food) do update set count=5;`);
    const fed = await rpc(`chapter_feed('${r.id}','potato_soup',1)`); ok('R도 45에서 먹음', fed.gain.xp > 0 && fed.hero.cap === 140);
    psql(`update player_hero_levels set level=45,xp=7 where player='${me}' and hero='${r.id}'; select chapter_part(4,false);`);
    const three = await rpc('chapter_open()');
    ok('4부만 껐을 때', three.episodes.length === 100 && three.chapters.filter((c) => c.ready).length === 10 && three.heroes[r.id].cap === 100);
    psql('select chapter_part(3,false);');
    const part = await rpc('chapter_open()'); ok('3, 4부를 껐을 때', part.episodes.length === 70 && part.chapters.filter((c) => c.ready).length === 7 && part.heroes[r.id].level === 45 && part.heroes[r.id].cap === 70, JSON.stringify(part.heroes[r.id]));
    psql(`update player_hero_levels set level=70,xp=10 where player='${me}' and hero='${r.id}';`);
    const capped = await episode(1, 1, ['me', r.id, ...team.slice(1).filter((x) => x !== r.id).slice(0, 3)]);
    const kept = capped.run.end.heroes.find((h) => h.id === r.id);
    ok('상한과 같은 레벨에서 기존 경험치 보존', kept.xp === 0 && psql(`select level||' '||xp from player_hero_levels where player='${me}' and hero='${r.id}'`) === '70 10', JSON.stringify(kept));
    await rpc(`chapter_done('${capped.run.id}')`);
    psql(`update player_hero_levels set level=45,xp=7 where player='${me}' and hero='${r.id}'; select chapter_part(2,false);`);
    const shut = await rpc('chapter_open()'); ok('껐을 때', shut.episodes.length === 30 && shut.chapters.filter((c) => c.ready).length === 3 && shut.heroes[r.id].level === 45 && shut.heroes[r.id].cap === 30, JSON.stringify(shut.heroes[r.id]));
    const { run } = await episode(1, 1, ['me', r.id, ...team.slice(1).filter((x) => x !== r.id).slice(0, 3)]); await rpc(`chapter_done('${run.id}')`);
    ok('껐을 때 싸워도 레벨과 경험치가 그대로', psql(`select level||' '||xp from player_hero_levels where player='${me}' and hero='${r.id}'`) === '45 7');
    psql('select chapter_part(2,true); select chapter_part(3,true); select chapter_part(4,true);'); ok('다시 켜면 그대로', (await rpc('chapter_open()')).chapters.filter((c) => c.stars).length === 14);
  }
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(sample, null, 1));
console.log(`견준 부름 ${compared}, 틀린 것 ${fails.length}`); for (const f of fails) console.log('  ✗', f);
process.exitCode = fails.length ? 1 : 0;
db.close();
console.log('걸린 ms(가운데/가장 긴) ' + Object.entries(ms).map(([k, v]) => { v.sort((x, y) => x - y); return `${k} ${v[v.length >> 1].toFixed(0)}/${v.at(-1).toFixed(0)}(${v.length})`; }).join(', '));
