// 화면 고정 대사(src/game/npcLines.ts, residentLines.ts)의 md5 목록 SQL을 만든다. 서버가 화면이 보낸 고정 대사를 아는 글인지 확인할 때 쓴다(ai_fixed_lines).
// 화면 대사를 고치거나 더하면 `node scripts/ai-talk-seed.mjs > 파일`로 만든 글을 새 마이그레이션에 넣는다(더하기만 함).
// 성격 카드, 화제, 프롬프트 글의 처음 값은 supabase/migrations/20261218100000_ai_talk.sql 안에 있고, 그 뒤에는 Studio에서 고친다.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');

/** 화면 고정 대사 글(따옴표 안의 한글 글, [꼬리표]를 뗀 것) */
function fixedLines() {
  const set = new Set();
  for (const f of ['src/game/npcLines.ts', 'src/game/residentLines.ts']) {
    const src = fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;
    let m;
    while ((m = re.exec(src))) {
      const s = (m[1] ?? m[2]).replace(/\\(.)/g, '$1');
      if (!/[가-힣]/.test(s)) continue;
      const t = s.replace(/\s*\[[^\]]+\]/g, '').trim();
      if (t) set.add(t);
    }
  }
  return [...set];
}

function fixedLinesSql() {
  const hashes = [...new Set(fixedLines().map((t) => crypto.createHash('md5').update(t, 'utf8').digest('hex')))].sort();
  const rows = [];
  for (let i = 0; i < hashes.length; i += 8) rows.push('  ' + hashes.slice(i, i + 8).map((h) => `('${h}')`).join(', '));
  return `insert into public.ai_fixed_lines (hash) values\n${rows.join(',\n')}\non conflict (hash) do nothing;\n`;
}

process.stdout.write(fixedLinesSql());
