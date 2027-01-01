// 에피소드의 장면(이야기 작업자의 episodes.json)을 SQL로: node scripts/chapter-text.mjs <episodes.json> <나올 .sql> [이미 들어간 부의 episodes.json]
// 에피소드가 가리키는 장면 id(before, after, known)는 20270409100000_chapters.sql(1~3챕터)과 20270410100000_chapters_two.sql(4~7챕터), 20270411100000_chapters_three.sql(8~10챕터), 20270412100000_chapters_four.sql(11~14챕터)에 있다. 여기는 새 장면의 글만 넣는다.
// 셋째를 주면 이미 들어간 장면 가운데 그 장소의 그림(nook-, bg-)을 쓰는 것의 배경만 고치는 줄이 끝에 붙는다.
import { readFileSync, writeFileSync } from 'node:fs';
const [, , from, to, before] = process.argv;
const REGION = { 1: 'plain', 2: 'forest', 3: 'marsh', 4: 'cliff', 5: 'prism', 6: 'cloud', 7: 'star', 8: 'bone', 9: 'cave', 10: 'abyss', 11: 'dragon', 12: 'volcano', 13: 'hell', 14: 'castle' };
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const scenes = JSON.parse(readFileSync(from, 'utf8'));
const list = scenes.filter((e) => e.script);
const ids = new Set(list.map((e) => e.id));
if (ids.size !== list.length || list.some((e) => !/^e\d+\.\d+\.[ab]$/.test(e.id) || !REGION[e.chapter] || !e.title || !e.backdrop)) throw Error('꼴이 다른 장면');
const rows = list.map((e) => ` (${q(e.id)},'episode',${q(`e${e.chapter}.${e.no}`)},${e.id.endsWith('a') ? 1 : 2},${10000 + e.chapter * 100 + e.no * 2 + (e.id.endsWith('a') ? 0 : 1)},${q(REGION[e.chapter])},${q(e.when === 'before' ? 'begin' : 'won')},${q(e.title)},${q(e.slot)},${q(e.backdrop)},${q(e.fact)},${q(JSON.stringify(e.script))},false)`);
const placed = before ? JSON.parse(readFileSync(before, 'utf8')).filter((e) => e.script && !/^(land|camp)-/.test(e.backdrop)) : [];
if (placed.some((e) => ids.has(e.id))) throw Error('두 부에 같은 장면');
const fix = placed.length ? `-- 먼저 들어간 장면의 배경: 그 장소의 그림
update public.content_story_scenes s set backdrop=v.backdrop from (values
${placed.map((e) => ` (${q(e.id)},${q(e.backdrop)})`).join(',\n')}
) v(id,backdrop) where s.id=v.id and s.section='episode';
` : '';
// 11-1 뒤에서 그대로 이어 읽는 기존 두 장면. 항구가 보이는 첫 줄 뒤에 창고로 들어간다.
const harbor = scenes.some((e) => e.use?.includes('harbor.1') && e.use.includes('harbor.2')) ? `
-- 11-1 뒤. 첫 지문은 바깥, 둘째 지문부터는 난로가 있는 실내다.
update public.content_story_scenes set script=jsonb_insert(script,'{1}','{"배경":"kitchen"}')
 where id='harbor.1' and script#>>'{1,지문}' like '(안에는 난로%';
update public.content_story_scenes set backdrop='kitchen',
 script=jsonb_set(script,'{0,지문}',to_jsonb('(편지 건지는 자 해솔이 건진 편지를 다시 편다. 이번에는 끝까지 읽지 못한다.)'::text))
 where id='harbor.2' and script#>>'{0,지문}' like '(편지 건지는 자 해솔이 성에 보낸 편지를 다시%';
` : '';
writeFileSync(to, `-- 챕터 원정의 이야기(scripts/chapter-text.mjs가 만든다). enabled=false: 갈림길 원정이 고르지 않고 chapter_story만 읽는다
insert into public.content_story_scenes(id,section,series,seq,sort,region,cue,title,slot,backdrop,fact,script,enabled) values
${rows.join(',\n')}
on conflict(id) do update set section=excluded.section,series=excluded.series,seq=excluded.seq,sort=excluded.sort,region=excluded.region,cue=excluded.cue,
 title=excluded.title,slot=excluded.slot,backdrop=excluded.backdrop,fact=excluded.fact,script=excluded.script,enabled=excluded.enabled;
${fix}${harbor}`);
console.log(`장면 ${list.length}개, 배경만 ${placed.length}개`);
