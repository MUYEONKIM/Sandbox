// 에피소드의 장면(이야기 작업자의 episodes.json)을 SQL로: node scripts/chapter-text.mjs <episodes.json> <나올 .sql>
// 에피소드가 가리키는 장면 id(before, after, known)는 20270409100000_chapters.sql(1~3챕터)과 20270410100000_chapters_two.sql(4~7챕터)에 있다. 여기는 새 장면의 글만 넣는다.
import { readFileSync, writeFileSync } from 'node:fs';
const [, , from, to] = process.argv;
const REGION = { 1: 'plain', 2: 'forest', 3: 'marsh', 4: 'cliff', 5: 'prism', 6: 'cloud', 7: 'star' };
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const list = JSON.parse(readFileSync(from, 'utf8')).filter((e) => e.script);
const ids = new Set(list.map((e) => e.id));
if (ids.size !== list.length || list.some((e) => !/^e\d+\.\d+\.[ab]$/.test(e.id) || !REGION[e.chapter] || !e.title || !e.backdrop)) throw Error('꼴이 다른 장면');
const rows = list.map((e) => ` (${q(e.id)},'episode',${q(`e${e.chapter}.${e.no}`)},${e.id.endsWith('a') ? 1 : 2},${10000 + e.chapter * 100 + e.no * 2 + (e.id.endsWith('a') ? 0 : 1)},${q(REGION[e.chapter])},${q(e.when === 'before' ? 'begin' : 'won')},${q(e.title)},${q(e.slot)},${q(e.backdrop)},${q(e.fact)},${q(JSON.stringify(e.script))},false)`);
writeFileSync(to, `-- 챕터 원정의 이야기(scripts/chapter-text.mjs가 만든다). enabled=false: 갈림길 원정이 고르지 않고 chapter_story만 읽는다
insert into public.content_story_scenes(id,section,series,seq,sort,region,cue,title,slot,backdrop,fact,script,enabled) values
${rows.join(',\n')}
on conflict(id) do update set section=excluded.section,series=excluded.series,seq=excluded.seq,sort=excluded.sort,region=excluded.region,cue=excluded.cue,
 title=excluded.title,slot=excluded.slot,backdrop=excluded.backdrop,fact=excluded.fact,script=excluded.script,enabled=excluded.enabled;
`);
console.log(`장면 ${list.length}개`);
