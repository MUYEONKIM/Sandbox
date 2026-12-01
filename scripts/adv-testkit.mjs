#!/usr/bin/env node
// 로컬 전용 모험 시험 도구. 로컬 Supabase DB 컨테이너(supabase_db_iso-sandbox)에만 쓴다.
// 운영 DB에는 닿지 않는다: 연결은 `docker exec` 하나뿐이고, 컨테이너 표식이 로컬 스택이 아니면 멈춘다.
// 사용법은 scripts/adv-testkit/README.md.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CONTAINER = 'supabase_db_iso-sandbox';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.join(HERE, 'adv-testkit');
const BACKUP = path.join(KIT, '.backup');

// 운영 값(2026-11-30 Original, docs/agent/status.md '사용자가 실제 DB에서 직접 바꾼 값')과 흡혈 4단계.
// 저장소 마이그레이션에는 없는 값이라 로컬 DB에는 예전 숫자가 들어 있다.
export const PROD = {
  zones: {
    adv_1: [1, 5.76], adv_6: [6.38, 10.19], adv_7: [12.4875, 18.208125], adv_8: [13.753125, 22.055625],
    adv_9: [15.406875, 26.02125], adv_10: [18.444375, 27.658125], adv_11: [20.9925, 32.63625],
    adv_12: [24.249375, 36.18], adv_13: [28.4175, 46.3725], adv_14: [32.754375, 49.595625],
  },
  minis: {
    adv_6: [10.08, 9.74, 9.97, 10.3], adv_9: [25.498125, 26.29125], adv_10: [28.839375, 27.961875],
    adv_11: [31.303125, 30.9825], adv_12: [36.18, 35.80875], adv_13: [46.3725, 47.21625], adv_14: [51.013125, 50.068125],
  },
  items: { leech_4: 0.2 },
};

// ---------- DB ----------
/** 멈출 까닭. 명령줄은 '멈춤:'과 함께 찍고 끝내고, 개발 서버 조작판(scripts/adv-testkit/devpanel.mjs)은 그 글을 화면에 보인다. */
export class KitError extends Error {}
function die(msg) {
  throw new KitError(msg);
}
/** 출력 줄. 명령줄은 console.log, 조작판은 모아서 돌려준다. */
let out = (...a) => console.log(...a);
export function withOutput(sink, fn) {
  const prev = out;
  out = sink;
  try {
    return fn();
  } finally {
    out = prev;
  }
}

export function checkLocal() {
  const r = spawnSync('docker', ['inspect', CONTAINER, '--format', '{{json .Config.Labels}}|{{.State.Running}}|{{json .HostConfig.PortBindings}}'], { encoding: 'utf8' });
  if (r.status !== 0) die(`로컬 DB 컨테이너 ${CONTAINER}가 없습니다. 먼저 npx supabase start`);
  const [labels, running, ports] = r.stdout.trim().split('|');
  const l = JSON.parse(labels);
  if (l['com.supabase.cli.project'] !== 'iso-sandbox') die('컨테이너가 로컬 개발 스택(iso-sandbox)이 아닙니다.');
  if (running !== 'true') die(`${CONTAINER}가 꺼져 있습니다. 먼저 npx supabase start`);
  if (!ports.includes('"54322"')) die('컨테이너 포트가 로컬 개발 포트(54322)가 아닙니다.');
}

export function psql(sql) {
  const r = spawnSync('docker', ['exec', '-i', CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-q', '-tA', '-v', 'ON_ERROR_STOP=1'], {
    input: sql, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0) die(`SQL 오류\n${r.stderr.trim()}`);
  return r.stdout.trim();
}
export const json = (sql) => JSON.parse(psql(`select coalesce((${sql})::text, 'null');`) || 'null');
export const rows = (sql) => json(`select coalesce(json_agg(t), '[]') from (${sql}) as t`);
// 되돌리기 기록용: DB가 낸 JSON 글자 그대로(숫자 자릿수·큰 수를 JS 숫자로 바꾸지 않음)
const rawRows = (sql) => psql(`select coalesce(json_agg(t), '[]')::text from (${sql}) as t;`);
export const lit = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
export const num = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) die(`숫자가 아닙니다: ${v}`);
  return String(n);
};

/** 장신구 칸 수 범위(DB 제약 adventure_players_slots_check에서 읽음. 가지마다 2~8, 2~6처럼 다르다) */
export const SLOT_CHECK_SQL = `select pg_get_constraintdef(oid) from pg_constraint where conname = 'adventure_players_slots_check'`;
export function parseSlotRange(def) {
  const m = String(def ?? '').match(/slots >= (\d+)\).*slots <= (\d+)\)/);
  return m ? [Number(m[1]), Number(m[2])] : [2, 8];
}
export const slotRange = () => parseSlotRange(psql(`${SLOT_CHECK_SQL};`));

// ---------- 계정 ----------
/** 닉네임 또는 { id }로 계정을 찾는다(조작판은 로그인한 계정의 id로 찾음). */
export function findPlayer(nick) {
  if (nick && typeof nick === 'object') {
    const r = rows(`select p.id, p.nickname, u.email from public.profiles as p left join auth.users as u on u.id = p.id where p.id::text = ${lit(nick.id)}`);
    if (r.length !== 1) die('로그인한 계정이 로컬 DB에 없습니다.');
    return r[0];
  }
  if (!nick) die('닉네임을 적어 주세요.');
  const r = rows(`select p.id, p.nickname, u.email from public.profiles as p left join auth.users as u on u.id = p.id where p.nickname = ${lit(nick)}`);
  if (r.length === 0) die(`닉네임 '${nick}' 계정이 로컬 DB에 없습니다. 로컬 게임에서 먼저 가입하세요.`);
  if (r.length > 1) die(`닉네임 '${nick}' 계정이 둘 이상입니다.`);
  return r[0];
}

// ---------- 설정 읽기 ----------
export function loadConfig(name) {
  let file = name;
  if (!fs.existsSync(file)) file = path.join(KIT, name.endsWith('.json') ? name : `${name}.json`);
  if (!fs.existsSync(file)) die(`설정 '${name}'이 없습니다. list로 이름을 보세요.`);
  return { file, cfg: JSON.parse(fs.readFileSync(file, 'utf8')) };
}

function sortRange(rule) {
  if (rule.zone !== undefined) return [Number(rule.zone), Number(rule.zone)];
  if (rule.zones === undefined || rule.zones === 'all') return [1, 99];
  const m = String(rule.zones).match(/^(\d+)(?:-(\d+))?$/);
  if (!m) die(`zones 꼴이 틀렸습니다: ${rule.zones} (예: "1-8", "3", "all")`);
  return [Number(m[1]), Number(m[2] ?? m[1])];
}

/** 무기 규칙을 차례로 적용해 { 무기 id: 가진 수 }를 만든다. 뒤 규칙이 앞 규칙을 덮는다. copies 0은 뺀다. */
function resolveWeapons(rules, weapons) {
  const coll = new Map();
  for (const rule of rules ?? []) {
    const copies = Number(rule.copies ?? 1);
    if (!(Number.isInteger(copies) && copies >= 0 && copies <= 5)) die(`copies는 0~5입니다: ${JSON.stringify(rule)}`);
    let list;
    if (rule.id) {
      const ids = Array.isArray(rule.id) ? rule.id : [rule.id];
      list = ids.map((id) => weapons.find((w) => w.id === id) ?? die(`없는 무기 id: ${id}`));
    } else {
      const [lo, hi] = sortRange(rule);
      list = weapons.filter((w) => w.sort >= lo && w.sort <= hi);
      if (rule.only === 'normal') list = list.filter((w) => !w.boss);
      else if (rule.only === 'boss') list = list.filter((w) => w.boss);
      else if (rule.only !== undefined) die(`only는 "normal" 또는 "boss"입니다: ${rule.only}`);
      if (rule.star !== undefined) {
        const stars = Array.isArray(rule.star) ? rule.star.map(Number) : [Number(rule.star)];
        list = list.filter((w) => stars.includes(w.star));
      }
      if (rule.frac !== undefined) {
        // 지역마다 id 차례로 앞에서 frac 몫(반올림)
        const byZone = new Map();
        for (const w of list) byZone.set(w.zone, [...(byZone.get(w.zone) ?? []), w]);
        list = [];
        for (const ws of byZone.values()) {
          ws.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
          list.push(...ws.slice(0, Math.round(ws.length * Number(rule.frac))));
        }
      }
    }
    for (const w of list) {
      if (copies === 0) coll.delete(w.id);
      else coll.set(w.id, copies);
    }
  }
  return coll;
}

/** 장착 무기 "auto": 가진 ATK 무기 가운데 장착 몫이 가장 큰 것(크리티컬 효과는 × 1.5로 셈). 밸런스 시험 계정과 같은 규칙. */
function autoEquip(coll, weapons) {
  let main = null;
  let best = -1;
  for (const w of weapons) {
    const n = coll.get(w.id);
    if (!n || w.stat !== 'atk') continue;
    const v = Number(w.equip_pct) * (1 + 0.25 * (n - 1)) * Number(w.boss_level) * (w.equip_fx === 'crit' ? 1.5 : 1);
    if (v > best) {
      best = v;
      main = w.id;
    }
  }
  return main;
}

function resolveItems(cfg, items, slots) {
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const out = [];
  let next = 1;
  for (const e of cfg.items ?? []) {
    const id = typeof e === 'string' ? e : e.id;
    const slot = typeof e === 'string' ? next : e.slot ?? next;
    if (!byId[id]) die(`없는 장신구·보석 id: ${id}`);
    if (!(slot >= 1 && slot <= slots)) die(`${id}의 칸 ${slot}이 칸 수 ${slots}를 넘습니다.`);
    if (out.some((o) => o.slot === slot)) die(`칸 ${slot}에 둘을 넣었습니다.`);
    out.push({ id, slot });
    next = Math.max(next, slot) + 1;
  }
  for (const id of cfg.bag ?? []) {
    if (!byId[id]) die(`없는 장신구·보석 id: ${id}`);
    out.push({ id, slot: null });
  }
  const kinds = new Map();
  for (const o of out) {
    const it = byId[o.id];
    if (o.slot === null || it.stack) continue;
    if (kinds.has(it.kind)) die(`같은 종류(${it.kind})를 두 칸에 낄 수 없습니다: ${kinds.get(it.kind)}, ${o.id}`);
    kinds.set(it.kind, o.id);
  }
  return out;
}

// ---------- 되돌리기 기록 ----------
export const backupFile = (id) => path.join(BACKUP, `${id}.json`);

export function snapshot(id) {
  const P = lit(id);
  return {
    at: new Date().toISOString(),
    profile: rawRows(`select level, str, def, agi, luk, max_hp, hp, gold from public.profiles where id = ${P}`),
    player: rawRows(`select * from public.adventure_players where player = ${P}`),
    collection: rawRows(`select * from public.adventure_collection where player = ${P}`),
    bosses: rawRows(`select * from public.adventure_bosses where player = ${P}`),
    minis: rawRows(`select * from public.adventure_mini_kills where player = ${P}`),
    owned: rawRows(`select * from public.adventure_owned where player = ${P}`),
  };
}

const rs = (raw, table) => `json_populate_recordset(null::public.${table}, ${lit(raw)}::json)`;

function restoreSql(id, s) {
  const P = lit(id);
  return `
update public.profiles as p set level = r.level, str = r.str, def = r.def, agi = r.agi, luk = r.luk, max_hp = r.max_hp, hp = r.hp, gold = r.gold
  from ${rs(s.profile, 'profiles')} as r where p.id = ${P};
delete from public.adventure_owned where player = ${P};
delete from public.adventure_mini_kills where player = ${P};
delete from public.adventure_bosses where player = ${P};
delete from public.adventure_collection where player = ${P};
delete from public.adventure_players where player = ${P};
insert into public.adventure_players select * from ${rs(s.player, 'adventure_players')};
insert into public.adventure_collection select * from ${rs(s.collection, 'adventure_collection')};
insert into public.adventure_bosses select * from ${rs(s.bosses, 'adventure_bosses')};
insert into public.adventure_mini_kills select * from ${rs(s.minis, 'adventure_mini_kills')};
insert into public.adventure_owned overriding system value select * from ${rs(s.owned, 'adventure_owned')};
-- 되돌린 상태가 판 밖인데 모험 맵에 서 있으면 시작마을로 옮긴다(판 없이 필드에 남지 않게)
update public.profiles as p set map = 'plains' where p.id = ${P} and p.map like 'adv\\_%'
  and not coalesce((select a.in_run from public.adventure_players as a where a.player = ${P}), false);
`;
}

// ---------- 명령 ----------
export function cmdList() {
  out('미리 만든 설정(scripts/adv-testkit/*.json):');
  for (const f of fs.readdirSync(KIT).filter((f) => f.endsWith('.json')).sort()) {
    const c = JSON.parse(fs.readFileSync(path.join(KIT, f), 'utf8'));
    out(`  ${f.replace(/\.json$/, '').padEnd(10)} ${c.name ?? ''}${c.note ? ` - ${c.note}` : ''}`);
  }
}

export function cmdApply(nick, name, show = true) {
  const who = findPlayer(nick);
  const { file, cfg } = loadConfig(name ?? die('설정 이름을 적어 주세요.'));
  const weapons = rows(`select w.id, w.star, w.stat, w.zone, w.boss, w.equip_pct, w.equip_fx, z.sort, z.boss_level
    from public.adventure_weapons as w join public.adventure_zones as z on z.id = w.zone order by z.sort, w.id`);
  const zones = rows(`select id, sort from public.adventure_zones order by sort`);
  const minis = rows(`select zone, idx from public.adventure_minis`);
  const items = rows(`select id, kind, stack from public.adventure_items`);
  const adv = cfg.adventure ?? {};
  const cur = rows(`select slots, in_run, bp from public.adventure_players where player = ${lit(who.id)}`)[0];
  const [lo, hi] = slotRange();
  let slots = Number(adv.slots ?? cur?.slots ?? lo);
  if (slots > hi) {
    out(`  칸 ${slots}: 이 DB는 칸이 ${lo}~${hi}라 ${hi}로 넣음.`);
    slots = hi;
  }
  if (!(slots >= lo && slots <= hi)) die(`slots는 ${lo}~${hi}입니다.`);

  const coll = resolveWeapons(cfg.weapons, weapons);
  let main = cfg.equip ?? 'auto';
  if (main === 'auto') main = autoEquip(coll, weapons);
  else if (main !== null && !coll.has(main)) die(`장착 무기 ${main}를 가지고 있지 않습니다(weapons에 넣으세요).`);
  const owned = resolveItems(cfg, items, slots);
  const nBoss = Number(adv.bosses ?? 0);
  const bossZones = zones.filter((z) => z.sort <= nBoss).map((z) => z.id);
  const miniKills = minis.filter((m) => bossZones.includes(m.zone));

  fs.mkdirSync(BACKUP, { recursive: true });
  const bf = backupFile(who.id);
  if (!fs.existsSync(bf)) {
    fs.writeFileSync(bf, JSON.stringify({ nickname: who.nickname, ...snapshot(who.id) }, null, 1));
    out(`넣기 전 상태를 기록함: ${path.relative(process.cwd(), bf)}`);
  } else {
    out(`처음 넣기 전 기록이 이미 있어 그대로 둠(restore는 그 상태로 돌아감): ${path.relative(process.cwd(), bf)}`);
  }

  const P = lit(who.id);
  const t = cfg.town ?? {};
  const set = [];
  for (const k of ['level', 'str', 'def', 'agi', 'luk', 'max_hp', 'gold']) if (t[k] !== undefined) set.push(`${k} = ${num(t[k])}`);
  if (t.max_hp !== undefined) set.push(`hp = ${num(t.max_hp)}`);
  const vals = (arr, f) => arr.map(f).join(',\n  ');
  const sql = `begin;
${set.length ? `update public.profiles set ${set.join(', ')} where id = ${P};` : ''}
select public.adventure_prepare(${P});
delete from public.adventure_owned where player = ${P};
delete from public.adventure_mini_kills where player = ${P};
delete from public.adventure_bosses where player = ${P};
delete from public.adventure_collection where player = ${P};
${coll.size ? `insert into public.adventure_collection (player, weapon, copies) values\n  ${vals([...coll], ([id, n]) => `(${P}, ${lit(id)}, ${n})`)};` : ''}
${bossZones.length ? `insert into public.adventure_bosses (player, zone) values\n  ${vals(bossZones, (z) => `(${P}, ${lit(z)})`)};` : ''}
${miniKills.length ? `insert into public.adventure_mini_kills (player, zone, idx) values\n  ${vals(miniKills, (m) => `(${P}, ${lit(m.zone)}, ${m.idx})`)};` : ''}
${owned.length ? `insert into public.adventure_owned (player, item, paid, slot) values\n  ${vals(owned, (o) => `(${P}, ${lit(o.id)}, 0, ${o.slot ?? 'null'})`)};` : ''}
update public.adventure_players set slots = ${slots}, main_weapon = ${lit(main)}${adv.bp !== undefined && cur?.in_run ? `, bp = ${num(adv.bp)}` : ''} where player = ${P};
commit;`;
  psql(sql);
  out(`'${who.nickname}'에 '${path.basename(file)}'를 넣음.`);
  if (adv.bp !== undefined && !cur?.in_run) out('  BP: 판 밖이라 넣지 않음(판을 시작하면 20). 판 중에 bp 명령으로 바꾸세요.');
  out('  게임 화면은 새로 고침(F5)해야 바뀐 값이 보입니다.\n');
  if (show) cmdShow(nick);
}

export function cmdRestore(nick, show = true) {
  const who = findPlayer(nick);
  const bf = backupFile(who.id);
  if (!fs.existsSync(bf)) die(`'${who.nickname}'의 넣기 전 기록이 없습니다.`);
  const s = JSON.parse(fs.readFileSync(bf, 'utf8'));
  psql(`begin;\n${restoreSql(who.id, s)}\ncommit;`);
  fs.unlinkSync(bf);
  out(`'${who.nickname}'를 처음 넣기 전(${s.at}) 상태로 되돌림. 기록 파일은 지움. 게임 화면은 새로 고침하세요.\n`);
  if (show) cmdShow(nick);
}

export function cmdBp(nick, n) {
  const who = findPlayer(nick);
  const cur = rows(`select in_run from public.adventure_players where player = ${lit(who.id)}`)[0];
  if (!cur?.in_run) die('판 중이 아닙니다. 판을 시작한 뒤에 쓰세요.');
  psql(`update public.adventure_players set bp = ${num(n)} where player = ${lit(who.id)};`);
  out(`'${who.nickname}' BP = ${n}. 게임 화면은 다음 전투나 새로 고침 뒤에 바뀝니다.`);
}

const fmt = (v) => Math.floor(Number(v)).toLocaleString('en-US');
const pct = (v) => `${+(Number(v) * 100).toFixed(2)}%`;

export function cmdShow(nick) {
  const who = findPlayer(nick);
  const P = lit(who.id);
  psql(`select public.adventure_prepare(${P});`);
  const pw = json(`select public.adventure_power(${P})`);
  const p = rows(`select level, str, def, agi, luk, max_hp, hp, gold, map from public.profiles where id = ${P}`)[0];
  const a = rows(`select bp, in_run, run_map, run_level, slots, main_weapon, run_hp, run_atk, run_def, run_agi, run_luc from public.adventure_players where player = ${P}`)[0];
  const coll = rows(`select z.sort, count(*) as kinds, sum(c.copies) as copies, min(c.copies) as lo, max(c.copies) as hi,
      (select count(*) from public.adventure_weapons as w2 where w2.zone = z.id) as total
    from public.adventure_collection as c join public.adventure_weapons as w on w.id = c.weapon join public.adventure_zones as z on z.id = w.zone
    where c.player = ${P} group by z.sort, z.id order by z.sort`);
  const bosses = rows(`select z.sort from public.adventure_bosses as b join public.adventure_zones as z on z.id = b.zone where b.player = ${P} order by z.sort`).map((r) => r.sort);
  const owned = rows(`select o.item, o.slot from public.adventure_owned as o where o.player = ${P} order by o.slot nulls last, o.item`);

  out(`계정 ${who.nickname} (${who.email ?? '-'})`);
  out(`마을  Lv ${fmt(p.level)}  STR ${fmt(p.str)}  DEF ${fmt(p.def)}  AGI ${fmt(p.agi)}  LUK ${fmt(p.luk)}  최대 HP ${fmt(p.max_hp)}  골드 ${fmt(p.gold)}`);
  out(`모험  베이스 레벨 ${pw.base} (× ${pw.mul})  칸 ${a.slots}  ${a.in_run ? `판 중(${a.run_map}, Lv ${fmt(a.run_level)}, BP ${a.bp})` : '판 밖'}`);
  if (a.in_run) out(`      판 포인트 HP ${fmt(a.run_hp)} ATK ${fmt(a.run_atk)} DEF ${fmt(a.run_def)} AGI ${fmt(a.run_agi)} LUC ${fmt(a.run_luc)}`);
  out(`처음 잡은 보스  ${bosses.length ? bosses.join(',') : '없음'}`);
  out(`컬렉션(지역: 가진 종류/전체, 가진 수)  ${coll.length ? coll.map((c) => `${c.sort}: ${c.kinds}/${c.total} ×${c.lo === c.hi ? c.lo : `${c.lo}~${c.hi}`}`).join('  ') : '없음'}`);
  out(`장착 무기  ${a.main_weapon ?? '없음'}${pw.equip ? ` (${pw.equip.stat} +${pct(pw.equip.pct)}, 고정 +${fmt(pw.equip.flat)}${pw.equip.fx ? `, ${pw.equip.fx} ${pw.equip.value}` : ''})` : ''}`);
  out(`장신구·보석  ${owned.length ? owned.map((o) => `${o.item}${o.slot ? `@${o.slot}` : '(가방)'}`).join(' ') : '없음'}`);
  out('전투력(adventure_power, 지금 판 포인트 포함)');
  out(`  HP ${fmt(pw.hp)}  ATK ${fmt(pw.atk)}  DEF ${fmt(pw.def)}  AGI ${fmt(pw.agi)}  LUC ${fmt(pw.luc)}`);
  const fx = pw.fx;
  out(`  크리 배수 ×${fx.critMul}  콤보 +${pct(fx.comboAdd)} 상한 ${pct(fx.comboMax)}  흡혈 ${pct(fx.leech)}  막기 ${pct(fx.guard)}  사냥 ${pct(fx.hunt)}  선제 ${pct(fx.first)}  경험치 +${pct(fx.exp)}  금화 +${pct(fx.gold)}  드랍 +${pct(fx.drop)}  버팀 ${JSON.stringify(fx.endure)}`);
}

export function cmdProdValues() {
  const bf = path.join(BACKUP, 'values-local.json');
  const zones = rows(`select id, strength, boss_strength from public.adventure_zones where id in (${Object.keys(PROD.zones).map(lit).join(',')}) order by sort`);
  const minis = rows(`select zone, idx, strength from public.adventure_minis where zone in (${Object.keys(PROD.minis).map(lit).join(',')}) order by zone, idx`);
  const items = rows(`select id, value from public.adventure_items where id in (${Object.keys(PROD.items).map(lit).join(',')})`);
  fs.mkdirSync(BACKUP, { recursive: true });
  if (!fs.existsSync(bf)) {
    const ids = (o) => Object.keys(o).map(lit).join(',');
    fs.writeFileSync(bf, JSON.stringify({
      at: new Date().toISOString(),
      zones: rawRows(`select id, strength, boss_strength from public.adventure_zones where id in (${ids(PROD.zones)})`),
      minis: rawRows(`select zone, idx, strength from public.adventure_minis where zone in (${ids(PROD.minis)})`),
      items: rawRows(`select id, value from public.adventure_items where id in (${ids(PROD.items)})`),
    }, null, 1));
  }
  const sql = ['begin;'];
  out('로컬 DB 값을 운영 값으로 바꿈(바뀌는 줄만):');
  let n = 0;
  for (const z of zones) {
    const [s, b] = PROD.zones[z.id];
    if (Number(z.strength) !== s || Number(z.boss_strength) !== b) {
      out(`  지역 ${z.id.padEnd(6)} 세기 ${z.strength} → ${s}, 보스 세기 ${z.boss_strength} → ${b}`);
      n++;
    }
    sql.push(`update public.adventure_zones set strength = ${s}, boss_strength = ${b} where id = ${lit(z.id)};`);
  }
  for (const m of minis) {
    const v = PROD.minis[m.zone][m.idx - 1];
    if (v === undefined) continue;
    if (Number(m.strength) !== v) {
      out(`  중간 보스 ${m.zone}#${m.idx} 세기 ${m.strength} → ${v}`);
      n++;
    }
    sql.push(`update public.adventure_minis set strength = ${v} where zone = ${lit(m.zone)} and idx = ${m.idx};`);
  }
  for (const i of items) {
    const v = PROD.items[i.id];
    if (Number(i.value) !== v) {
      out(`  장신구 ${i.id} 값 ${i.value} → ${v}`);
      n++;
    }
    sql.push(`update public.adventure_items set value = ${v} where id = ${lit(i.id)};`);
  }
  sql.push('commit;');
  psql(sql.join('\n'));
  out(n ? `${n}줄 바꿈. 처음 값은 ${path.relative(process.cwd(), bf)}에 있고 local-values로 되돌립니다.` : '이미 운영 값입니다.');
}

export function cmdLocalValues() {
  const bf = path.join(BACKUP, 'values-local.json');
  if (!fs.existsSync(bf)) die('prod-values 전 기록이 없습니다.');
  const s = JSON.parse(fs.readFileSync(bf, 'utf8'));
  psql(`begin;
update public.adventure_zones as z set strength = r.strength, boss_strength = r.boss_strength from ${rs(s.zones, 'adventure_zones')} as r where z.id = r.id;
update public.adventure_minis as m set strength = r.strength from ${rs(s.minis, 'adventure_minis')} as r where m.zone = r.zone and m.idx = r.idx;
update public.adventure_items as i set value = r.value from ${rs(s.items, 'adventure_items')} as r where i.id = r.id;
commit;`);
  fs.unlinkSync(bf);
  out(`지역·중간 보스 세기와 흡혈 4단계를 prod-values 전(${s.at}) 값으로 되돌림.`);
}

const HELP = `로컬 전용 모험 시험 도구 (로컬 DB ${CONTAINER}에만 씀)
  npm run adv:test -- list                      미리 만든 설정 보기
  npm run adv:test -- show <닉네임>             전투력과 설정 요약
  npm run adv:test -- apply <닉네임> <설정>     설정 넣기(처음 넣을 때 그 전 상태를 기록)
  npm run adv:test -- restore <닉네임>          처음 넣기 전으로 되돌리기
  npm run adv:test -- bp <닉네임> <수>          판 중 BP 바꾸기
  npm run adv:test -- prod-values               지역·중간 보스 세기, 흡혈 4단계를 운영 값으로
  npm run adv:test -- local-values              prod-values 전 값으로 되돌리기
--show, --restore처럼 앞에 --를 붙여도 됩니다.`;

function main() {
  const [cmdRaw, ...args] = process.argv.slice(2);
  const cmd = (cmdRaw ?? 'help').replace(/^--/, '');
  if (cmd === 'help' || cmd === 'h') {
    console.log(HELP);
    return;
  }
  checkLocal();
  switch (cmd) {
    case 'list': cmdList(); break;
    case 'show': cmdShow(args[0]); break;
    case 'apply': cmdApply(args[0], args[1]); break;
    case 'restore': cmdRestore(args[0]); break;
    case 'bp': cmdBp(args[0], args[1]); break;
    case 'prod-values': cmdProdValues(); break;
    case 'local-values': cmdLocalValues(); break;
    default: console.log(HELP); process.exitCode = 1;
  }
}

// 명령줄로 부를 때만 돈다(조작판은 함수만 가져다 씀)
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main();
  } catch (e) {
    if (!(e instanceof KitError)) throw e;
    console.error(`멈춤: ${e.message}`);
    process.exit(1);
  }
}
