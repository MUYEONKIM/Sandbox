// 챕터 원정 도구가 함께 쓰는 것: 로컬 DB(PGDB로 사본을 고른다)와 브라우저와 같은 규칙
import { spawn, spawnSync } from 'node:child_process';
import { registerHooks } from 'node:module';
const hooks = registerHooks({ resolve(id, ctx, next) { return next(/^\.\.?\/.*tripRules$/.test(id) ? id + '.ts' : id, ctx); } });
export const { botTurn, chapterTurn, botNext, botActs } = await import('../src/game/tripBot.ts');
export const { tripNew, tripPlay, tripSkill } = await import('../src/game/tripRules.ts');
hooks.deregister();

const args = ['exec', '-i', 'supabase_db_iso-sandbox', 'psql', '-U', process.env.PGROLE ?? 'postgres', '-d', process.env.PGDB ?? 'postgres', '-X', '-q', '-t', '-A'];
export function psql(input) {
  const out = spawnSync('docker', [...args, '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (out.status !== 0) throw new Error(out.stderr || out.error?.message);
  return out.stdout.trim();
}
/** 연결 하나를 계속 쓴다. 부를 때마다 새로 잇는 것보다 훨씬 빠르다. ask는 줄들을, 틀리면 오류 글을 던진다 */
export function session(player) {
  const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
  let text = '', wrong = '', wait = null;
  child.stdout.setEncoding('utf8').on('data', (d) => {
    text += d;
    if (!wait || !text.endsWith('__끝__\n')) return;
    const [ok, out] = [wait, text.slice(0, -'__끝__\n'.length).trim()];
    wait = null; text = '';
    // 오류 글은 다른 줄기로 오므로 한 박자 기다린다
    setTimeout(() => { const e = /ERROR:\s+(.*)/.exec(wrong)?.[1]; wrong = ''; e ? ok.no(Error(e)) : ok.yes(out); }, wrong || !out ? 15 : 0);
  });
  child.stderr.setEncoding('utf8').on('data', (d) => { wrong += d; });
  const ask = (sql) => new Promise((yes, no) => { wait = { yes, no }; child.stdin.write(`${sql}\n\\echo __끝__\n`); });
  return {
    ask, close: () => child.stdin.end(),
    login: () => ask(`select set_config('request.jwt.claims','{"sub":"${player}","role":"authenticated"}',false) \\g /dev/null\nset role authenticated;`),
  };
}
export const lit = (v) => (v === null ? 'null' : `'${String(v).replaceAll("'", "''")}'`);
export const arr = (list) => `array[${list.map(lit).join(',')}]::text[]`;

/** chapterCarry(src/net/chapter.ts)와 같다 */
export function carry(first, was, rise) {
  const s = structuredClone(first);
  for (const p of s.party) {
    const q = was.party.find((x) => x.id === p.id);
    if (!q || !q.max || p.hp <= 0) continue;
    p.hp = q.hp > 0 ? q.hp : Math.floor((q.max * rise + 50) / 100);
    if (q.poison && q.hp > 0) p.poison = q.poison;
  }
  return s;
}
