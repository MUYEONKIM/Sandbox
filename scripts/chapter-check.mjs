// 챕터 원정의 처음부터 끝까지를 로컬 DB(사본: PGDB=이름)에서 한 사람으로 해 본다. 남긴 것은 지우지 않으니 사본에서만 돌린다.
//   PGDB=tmp_chapters node scripts/chapter-check.mjs <플레이어 id> [레벨=60]
//   실제 서버의 사본은 표의 주인이 달라 PGROLE=supabase_admin도 준다
import { isDeepStrictEqual } from 'node:util';
import { writeFileSync } from 'node:fs';
import { arr, botNext, botTurn, carry, lit, psql, session, tripPlay } from './chapter-db.mjs';
if (!process.env.PGDB) throw Error('사본 DB의 이름을 PGDB로 준다');
const me = process.argv[2], level = +(process.argv[3] ?? 60);
const db = session(me);
await db.login();
const ms = {};
const rpc = async (sql) => {
  const t = performance.now(), out = JSON.parse((await db.ask(`select ${sql};`)) || 'null'), name = sql.split('(')[0] + (/,true,/.test(sql) ? ' 되풀이' : sql.includes("'/'") ? ' 되풀이' : '');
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
psql(`select chapter_turn_on(); update content_settings set value=1 where key in ('story.on','run.people');`);
ok('시험판이 꺼짐', psql(`select value from content_settings where key='trek.on'`) === '0' && psql(`select count(*) from player_treks where status='on'`) === '0');

let book = await rpc('chapter_open()');
sample.open = book;
const team = book.team;
ok('처음 편성 다섯', team.length === 5 && team[0] === 'me', team.join());
ok('첫 에피소드', isDeepStrictEqual(book.now, { chapter: 1, no: 1 }) && book.episodes.length === 30 && book.chapters.length === 14);
ok('모두 레벨 1', Object.values(book.heroes).every((h) => h.level === 1));
await refuse('잠긴 곳', `chapter_start(1,2,${arr(team)})`, 'locked');
await refuse('없는 곳', `chapter_start(4,1,${arr(team)})`, 'bad episode');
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
async function episode(c, n, who = team) {
  let a = await rpc(`chapter_start(${c},${n},${arr(who)})`);
  const first = a;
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
for (let c = 1; c <= 3; c++) for (let n = 1; n <= 10; n++) {
  const { run } = await episode(c, n, n === 3 ? team.slice(0, 2) : team);
  if (!run.end.won) { ok(`${c}-${n} 이김`, false, JSON.stringify(run.end.heroes[0].was)); n--; if (fails.length > 5) process.exit(1); continue; }
  if (c === 1 && n === 1) { sample.moved = run; ok('앞 이야기는 한 번만', run.before.length === 0); ok('다음이 열림', isDeepStrictEqual(run.end.opened.episode, { chapter: 1, no: 2 })); }
  if (n === 5) ok(`${c}-5 조각`, Object.values(run.end.shards).length === 4 && Object.values(run.end.shards).every((x) => x.got >= 2), JSON.stringify(run.end.shards));
  if (n === 10) { sample['end' + c] = run.end; joined.push(run.end.joined.join()); ok(`${c}-10 뒤 이야기`, run.end.after.length > 0 && (c === 3 || run.end.opened.chapter === c + 1), JSON.stringify(run.end.after)); }
  ok(`${c}-${n} 닫기`, await rpc(`chapter_done('${run.id}')`) === null && await rpc(`chapter_done('${run.id}')`) === null);
}
console.log('합류', joined.join(' | '));
// 되풀이
let left = 30, plays = 0;
const xpAll = [];
while (left > 0) {
  const a = await rpc(`chapter_start(${1 + (plays % 3)},${1 + (plays * 3) % 10},${arr(team)},true,5)`);
  if (a.run.again !== Math.min(5, left)) ok('되풀이 수', false, `${a.run.again} ${left}`);
  const picks = [];
  out: for (const fights of a.run.firsts) {
    let was = null;
    for (const f of fights) {
      const s = was ? carry(f, was, a.run.rise) : structuredClone(f);
      while (s.phase === 'fight') { const plan = botTurn(a.rules, s, 6); for (let m = ''; s.phase === 'fight' && m !== 't'; ) { m = botNext(a.rules, s, plan); picks.push(m); tripPlay(a.rules, s, m); } }
      picks.push('/'); if (!s.won) break out; was = s;
    }
  }
  if (!plays) { await refuse('모자란 되풀이', `chapter_moves('${a.run.fight.run.id}',0,${arr(picks.slice(0, picks.indexOf('/') + 1))})`, 'bad move'); sample.again = { ...a.run, firsts: '…' }; }
  const out = await rpc(`chapter_moves('${a.run.fight.run.id}',0,${arr(picks)})`);
  if (!isDeepStrictEqual(out, await rpc(`chapter_moves('${a.run.fight.run.id}',0,${arr(picks)})`))) ok('되풀이를 다시', false);
  if (!out.run.end) { ok('되풀이의 끝', false, JSON.stringify(out).slice(0, 200)); break; }
  if (!plays) sample.againEnd = out.run.end;
  left -= out.run.end.tried; plays++; xpAll.push(`${out.run.end.wins}/${out.run.end.tried}`);
  await rpc(`chapter_done('${a.run.id}')`);
}
ok('하루 서른 번', left === 0, xpAll.join());
await refuse('오늘은 끝', `chapter_start(1,1,${arr(team)},true,1)`, 'no more today');
// 상자, 먹이기, 갈래
const box = await rpc('chapter_box(1,10)'); ok('상자', !!box.gear && box.box.got); await refuse('상자를 다시', 'chapter_box(1,10)', 'bad box');
sample.box = box;
psql(`insert into food_stock(player,food,count) values('${me}','potato_soup',5) on conflict(player,food) do update set count=5; insert into player_hero_levels(player,hero,level) values('${me}','barista',9) on conflict(player,hero) do update set level=9,xp=0,meals=0;`);
const low = 'barista';
const fed = await rpc(`chapter_feed('${low}','potato_soup',2)`); sample.fed = fed; ok('먹이기', fed.food.count === 3 && fed.gain.now.level * 1e6 + fed.gain.now.xp > fed.gain.was.level * 1e6 + fed.gain.was.xp && fed.hero.meals === 2);
await refuse('하루 세 끼', `chapter_feed('${low}','potato_soup',2)`, 'full today');
await refuse('없는 요리', `chapter_feed('${low}','st_hotteok',1)`, 'bad food');
await refuse('모자람', `chapter_feed('${low}','sea_stew',1)`, 'not enough');
const forks = JSON.parse(psql(`select jsonb_agg(jsonb_build_array(pos,forks->0->>'id')) from content_hero_moves where hero='${team[1]}' and forks is not null and pos<=4`));
const forked = await rpc(`chapter_fork('${team[1]}',${forks[0][0]},${lit(forks[0][1])})`); ok('갈래', forked.forks[forks[0][0]] === forks[0][1]);
await refuse('남의 갈래', `chapter_fork('${team[2]}',${forks[0][0]},${lit(forks[0][1])})`, 'bad fork');
const { run: last } = await episode(1, 2); ok('갈래를 넣은 전투', last.status !== 'on');
await rpc(`chapter_done('${last.id}')`);
book = await rpc('chapter_open()'); sample.after = book;
ok('다 끝낸 뒤', isDeepStrictEqual(book.now, { chapter: 3, no: 10 }) && book.again.n === 30 && book.run === null);
for (const e of book.episodes) for (const id of [...e.before, ...e.after]) { if (/^e/.test(id) && !psql(`select 1 from content_story_scenes where id=${lit(id)}`)) continue; await rpc(`chapter_story(${lit(id)})`); }
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(sample, null, 1));
console.log(`견준 부름 ${compared}, 틀린 것 ${fails.length}`); for (const f of fails) console.log('  ✗', f);
process.exitCode = fails.length ? 1 : 0;
db.close();
console.log('걸린 ms(가운데/가장 긴) ' + Object.entries(ms).map(([k, v]) => { v.sort((x, y) => x - y); return `${k} ${v[v.length >> 1].toFixed(0)}/${v.at(-1).toFixed(0)}(${v.length})`; }).join(', '));
