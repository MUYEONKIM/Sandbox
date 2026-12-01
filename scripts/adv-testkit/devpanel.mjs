// 모험 시험 조작판의 개발 서버 쪽(로컬 전용). vite.config.ts가 `npm run dev`일 때만 붙인다(apply: 'serve').
// `npm run build` 결과물에는 들어가지 않는다. 쓰기는 adv-testkit.mjs와 같이 로컬 DB 컨테이너에 docker psql로만 한다.
// 막는 것: 127.0.0.1이 아닌 곳에서 온 요청, 다른 사이트에서 온 요청(Origin), 로컬이 아닌 Supabase 주소,
// 로컬 스택이 아닌 DB 컨테이너. 바꾸는 계정은 요청에 실린 로그인 토큰의 계정 하나뿐이다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KitError, withOutput, checkLocal, psql, rows, lit, num, findPlayer, backupFile,
  cmdApply, cmdRestore, cmdShow, cmdProdValues, cmdLocalValues, snapshot, slotRange, parseSlotRange, SLOT_CHECK_SQL, PROD,
} from '../adv-testkit.mjs';

export const DEV_PATH = '/__adv-dev';
const KIT = path.dirname(fileURLToPath(import.meta.url));
const PRESETS = ['late1', 'late2', 'late3', 'late4', 'empty'];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

const isLocalAddr = (a) => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
const fail = (msg) => {
  throw new KitError(msg);
};
const int = (v, lo, hi, what) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < lo || n > hi) fail(`${what}는 ${lo}~${hi} 정수로 적어 주세요.`);
  return n;
};

/** 요청의 로그인 토큰으로 로컬 Supabase에 계정을 묻는다. Supabase 주소가 로컬이 아니면 멈춘다. */
async function userOf(req, env) {
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_KEY;
  if (!url || !key) fail('.env.local에 Supabase 주소가 없습니다.');
  if (!LOCAL_HOSTS.has(new URL(url).hostname)) fail('Supabase 주소가 로컬이 아니라 멈춥니다.');
  const token = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  if (!token) fail('로그인한 뒤에 쓰세요.');
  const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, authorization: `Bearer ${token}` } });
  if (!r.ok) fail('로그인이 풀렸습니다. 다시 로그인하세요.');
  const u = await r.json();
  if (!u?.id) fail('로그인한 계정을 찾지 못했습니다.');
  return findPlayer({ id: u.id });
}

/** 조작판 숫자 칸 처음 값과 버튼 상태 */
function state(who) {
  const P = lit(who.id);
  // docker exec 한 번에 묻는다(한 번에 0.2~0.3초라 여러 번 부르면 느림). 마지막 줄이 JSON
  const outText = psql(`select public.adventure_prepare(${P});
select json_build_object(
  'p', (select row_to_json(t) from (select level, str, def, agi, luk, max_hp from public.profiles where id = ${P}) as t),
  'a', (select row_to_json(t) from (select slots from public.adventure_players where player = ${P}) as t),
  'bosses', (select coalesce(json_agg(z.sort order by z.sort), '[]') from public.adventure_bosses as b join public.adventure_zones as z on z.id = b.zone where b.player = ${P}),
  'slotDef', (${SLOT_CHECK_SQL}),
  'zones', (select json_object_agg(id, json_build_array(strength, boss_strength)) from public.adventure_zones),
  'minis', (select json_object_agg(zone || '#' || idx, strength) from public.adventure_minis),
  'items', (select json_object_agg(id, value) from public.adventure_items where id in (${Object.keys(PROD.items).map(lit).join(',')})));`);
  const { p, a, bosses, slotDef, zones, minis, items } = JSON.parse(outText.split(/\r?\n/).pop());
  // 1부터 이어진 수(빠진 지역이 있으면 거기까지)
  let upTo = 0;
  while (bosses.includes(upTo + 1)) upTo++;
  return {
    town: p,
    slots: a?.slots ?? 2,
    slotRange: parseSlotRange(slotDef),
    bosses: upTo,
    backup: fs.existsSync(backupFile(who.id)),
    // 지금 DB 값이 운영 값과 같은지(다른 worktree가 바꿨을 수도 있어 기록 파일이 아니라 값으로 본다)
    prodValues: isProd(zones, minis, items),
    // 이 worktree에서 운영 세기로 바꾼 기록이 있어 로컬 세기로 되돌릴 수 있는지
    localBackup: fs.existsSync(path.join(KIT, '.backup', 'values-local.json')),
    presets: PRESETS,
  };
}

function isProd(zones, minis, items) {
  const same = (x, y) => Number(x) === Number(y);
  for (const [id, [s, b]] of Object.entries(PROD.zones)) if (!zones?.[id] || !same(zones[id][0], s) || !same(zones[id][1], b)) return false;
  for (const [zone, list] of Object.entries(PROD.minis)) for (let i = 0; i < list.length; i++) if (minis?.[`${zone}#${i + 1}`] !== undefined && !same(minis[`${zone}#${i + 1}`], list[i])) return false;
  for (const [id, v] of Object.entries(PROD.items)) if (!same(items?.[id], v)) return false;
  return true;
}

/** 처음 조작 전에 되돌리기 기록을 남긴다(adv-testkit apply와 같은 파일, 이미 있으면 그대로). */
function ensureBackup(who) {
  const bf = backupFile(who.id);
  if (fs.existsSync(bf)) return;
  fs.mkdirSync(path.dirname(bf), { recursive: true });
  fs.writeFileSync(bf, JSON.stringify({ nickname: who.nickname, ...snapshot(who.id) }, null, 1));
}

const ops = {
  state: (who) => state(who),

  /** 무기 하나의 가진 수(0이면 뺌, 장착 중이면 장착도 풂) */
  weapon(who, b) {
    const n = int(b.copies, 0, 5, '가진 수');
    const w = rows(`select id from public.adventure_weapons where id = ${lit(b.id)}`)[0] ?? fail('없는 무기입니다.');
    const P = lit(who.id);
    psql(n === 0
      ? `begin; delete from public.adventure_collection where player = ${P} and weapon = ${lit(w.id)};
         update public.adventure_players set main_weapon = null where player = ${P} and main_weapon = ${lit(w.id)}; commit;`
      : `insert into public.adventure_collection (player, weapon, copies) values (${P}, ${lit(w.id)}, ${n})
         on conflict (player, weapon) do update set copies = excluded.copies;`);
    return n === 0 ? '뺐습니다.' : `가진 수 ${n}`;
  },

  /** 지역 무기 모두 얻기(가진 수 1, 이미 더 가진 것은 그대로) 또는 모두 빼기 */
  zone(who, b) {
    const z = rows(`select id, name from public.adventure_zones where id = ${lit(b.zone)}`)[0] ?? fail('없는 지역입니다.');
    const P = lit(who.id);
    if (b.give) {
      psql(`insert into public.adventure_collection (player, weapon, copies)
        select ${P}, w.id, 1 from public.adventure_weapons as w where w.zone = ${lit(z.id)}
        on conflict (player, weapon) do nothing;`);
      return `${z.name} 무기를 모두 얻었습니다.`;
    }
    psql(`begin;
      update public.adventure_players set main_weapon = null where player = ${P}
        and main_weapon in (select id from public.adventure_weapons where zone = ${lit(z.id)});
      delete from public.adventure_collection where player = ${P} and weapon in (select id from public.adventure_weapons where zone = ${lit(z.id)});
      commit;`);
    return `${z.name} 무기를 모두 뺐습니다.`;
  },

  clearWeapons(who) {
    const P = lit(who.id);
    psql(`begin; delete from public.adventure_collection where player = ${P};
      update public.adventure_players set main_weapon = null where player = ${P}; commit;`);
    return '무기를 모두 뺐습니다.';
  },

  /** 마을 레벨·스텟·최대 HP(HP도 최대로), 판 중이면 BP */
  town(who, b) {
    const t = b.town ?? {};
    const set = [];
    for (const k of ['level', 'str', 'def', 'agi', 'luk', 'max_hp']) {
      if (t[k] === undefined || t[k] === '') continue;
      const v = Number(num(t[k]));
      if (v < (k === 'level' || k === 'max_hp' ? 1 : 0) || !Number.isInteger(v)) fail(`${k} 값이 틀렸습니다.`);
      set.push(`${k} = ${v}`);
    }
    if (t.max_hp !== undefined && t.max_hp !== '') set.push(`hp = ${Number(t.max_hp)}`);
    const P = lit(who.id);
    const cur = rows(`select in_run, bp from public.adventure_players where player = ${P}`)[0];
    const sql = ['begin;'];
    if (set.length) sql.push(`update public.profiles set ${set.join(', ')} where id = ${P};`);
    let bpNote = '';
    if (b.bp !== undefined && b.bp !== '' && Number(b.bp) !== Number(cur?.bp)) {
      if (!cur?.in_run) bpNote = ' BP는 판 중에만 바뀝니다.';
      else sql.push(`update public.adventure_players set bp = ${int(b.bp, 0, 100000, 'BP')} where player = ${P};`);
    }
    sql.push('commit;');
    psql(sql.join('\n'));
    return `넣었습니다.${bpNote}`;
  },

  /** 처음 잡은 보스: 지역 1부터 n까지(그 지역 중간 보스도). adv-testkit apply의 bosses와 같음 */
  bosses(who, b) {
    const n = int(b.n, 0, 99, '보스 수');
    const P = lit(who.id);
    psql(`begin;
      delete from public.adventure_mini_kills where player = ${P};
      delete from public.adventure_bosses where player = ${P};
      insert into public.adventure_bosses (player, zone) select ${P}, z.id from public.adventure_zones as z where z.sort <= ${n};
      insert into public.adventure_mini_kills (player, zone, idx)
        select ${P}, m.zone, m.idx from public.adventure_minis as m join public.adventure_zones as z on z.id = m.zone where z.sort <= ${n};
      commit;`);
    return n ? `지역 1~${n} 보스를 잡은 것으로 했습니다.` : '처음 잡은 보스를 모두 지웠습니다.';
  },

  /** 장신구·보석 하나 얻기(가방에, 산 값 0) */
  giveItem(who, b) {
    const it = rows(`select id, name, tier from public.adventure_items where id = ${lit(b.id)}`)[0] ?? fail('없는 장신구입니다.');
    psql(`insert into public.adventure_owned (player, item, paid, slot) values (${lit(who.id)}, ${lit(it.id)}, 0, null);`);
    return `${it.name} ${it.tier}단계를 얻었습니다.`;
  },

  dropItem(who, b) {
    const id = int(b.owned, 1, Number.MAX_SAFE_INTEGER, '장신구 번호');
    psql(`delete from public.adventure_owned where player = ${lit(who.id)} and id = ${id};`);
    return '지웠습니다.';
  },

  /** 칸 수(서버 제약 범위 안, slotRange). 줄이면 넘는 칸에 낀 것은 가방으로 */
  slots(who, b) {
    const [lo, hi] = slotRange();
    const n = int(b.n, lo, hi, '칸 수');
    const P = lit(who.id);
    psql(`begin;
      update public.adventure_owned set slot = null where player = ${P} and slot > ${n};
      update public.adventure_players set slots = ${n} where player = ${P};
      commit;`);
    return `칸 ${n}`;
  },

  preset(who, b) {
    if (!PRESETS.includes(b.name)) fail('없는 프리셋입니다.');
    withOutput(() => {}, () => cmdApply(who, b.name, false));
    return `프리셋 ${b.name}을 넣었습니다.`;
  },

  restore(who) {
    if (!fs.existsSync(backupFile(who.id))) fail('되돌릴 기록이 없습니다(아직 바꾼 것이 없음).');
    withOutput(() => {}, () => cmdRestore(who, false));
    return '처음 상태로 되돌렸습니다.';
  },

  prodValues() {
    withOutput(() => {}, () => cmdProdValues());
    return '지역·중간 보스 세기와 흡혈 4단계를 운영 값으로 했습니다.';
  },

  localValues() {
    withOutput(() => {}, () => cmdLocalValues());
    return '로컬 값으로 되돌렸습니다.';
  },

  show(who) {
    const lines = [];
    withOutput((...a) => lines.push(a.join(' ')), () => cmdShow(who));
    return lines.join('\n');
  },
};

/** 되돌리기 기록 없이 바꾸면 안 되는 조작(처음 조작 전에 상태를 적어 둠) */
const WRITES = new Set(['weapon', 'zone', 'clearWeapons', 'town', 'bosses', 'giveItem', 'dropItem', 'slots']);

function readBody(req) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (c) => {
      s += c;
      if (s.length > 10000) reject(new KitError('요청이 너무 깁니다.'));
    });
    req.on('end', () => resolve(s));
    req.on('error', reject);
  });
}

/** Vite 플러그인: `npm run dev`일 때만 붙는다. env는 loadEnv로 읽은 VITE_ 값. */
let checkedAt = 0;

export function advDevPanel(env) {
  return {
    name: 'adv-dev-panel',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(DEV_PATH, async (req, res) => {
        const send = (code, body) => {
          res.statusCode = code;
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(body));
        };
        try {
          if (req.method !== 'POST') return send(405, { error: 'POST만 받습니다.' });
          if (!isLocalAddr(req.socket.remoteAddress)) return send(403, { error: '이 PC(127.0.0.1)에서만 쓸 수 있습니다.' });
          const origin = req.headers.origin;
          if (origin && !LOCAL_HOSTS.has(new URL(origin).hostname)) return send(403, { error: '다른 사이트에서 온 요청입니다.' });
          const body = JSON.parse((await readBody(req)) || '{}');
          const op = ops[body.op];
          if (!op) return send(400, { error: '없는 조작입니다.' });
          // 컨테이너 확인(docker inspect)은 30초에 한 번
          if (Date.now() - checkedAt > 30000) {
            checkLocal();
            checkedAt = Date.now();
          }
          const who = await userOf(req, env);
          if (WRITES.has(body.op)) ensureBackup(who);
          const result = op(who, body);
          // 바꾼 뒤의 조작판 값도 함께 돌려준다(화면이 한 번 더 묻지 않게)
          send(200, { ok: true, result, state: body.op === 'state' ? result : state(who) });
        } catch (e) {
          if (e instanceof KitError) return send(400, { error: e.message });
          server.config.logger.error(`[adv-dev] ${e?.stack ?? e}`);
          send(500, { error: '개발 서버 오류(터미널을 보세요).' });
        }
      });
    },
  };
}
