// node scripts/trek-cards.mjs [판 수=200] [시작 번호=1]
// 로컬에서만. 같은 난수로 이전 뽑기를 재현하고, 매 카드를 실제로 고른 뒤 원래 선택지로 되돌린다.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { tripSkill } from '../src/game/tripRules.ts';

const count = Number(process.argv[2] ?? 200);
const first = Number(process.argv[3] ?? 1);
assert(Number.isSafeInteger(first) && first > 0 && Number.isSafeInteger(count) && count > 0);
const original = execFileSync('git', ['show', 'a8652451:supabase/migrations/20270407100000_trek.sql'], {encoding:'utf8'});
function baseline(name) {
  const start = original.indexOf('create or replace function public.trek_' + name + '(');
  assert(start >= 0);
  return original.slice(start, original.indexOf('$$;', start) + 3).replace('public.trek_' + name, 'pg_temp.old_' + name);
}

const db = spawn('docker', ['exec','-i','supabase_db_iso-sandbox','psql','-XqAt','-U','postgres','-v','ON_ERROR_STOP=1'], {stdio:['pipe','pipe','inherit']});
const lines = createInterface({input:db.stdout})[Symbol.asyncIterator]();
async function sql(statement) {
  db.stdin.write(statement + ";\n\\echo DONE\n");
  let last;
  for (;;) {
    const {value, done} = await lines.next();
    if (done) throw Error(statement.slice(0,160));
    if (value === 'DONE') return last;
    last = value;
  }
}
const json = async q => JSON.parse(await sql(q));
const totals = { runs:0, firstRoad:0, firstOffer:0, next:0, elite:0, packs:0, odd:0, forks:0, promoted:0, joined:0,
  tier2:0, tier3:0, attack:0, skill:0, item:0, oldHpError:0, oldAtkError:0 };
const tick = (n) => (n % 10000) / 10001;
const giftOf = (r,id) => r.gifts.find(g => g.id === id);
const mate = (view,id) => view.team.find(m => m.id === id);
const party = view => view.team.map(m => ({id:m.id,hp:m.hp,max:m.max,shield:0,boost:0,acted:false,bond:0}));
const state = view => ({
  gifts:[...view.bag,...view.team.filter(m=>m.fork).map(m=>(m.tier===3?'r_':'u_')+m.fork)],
  party:party(view),fight:null,step:0,
});

function checkTier(before,card,actual) {
  const {who,after} = card;
  const src = mate(before.run,who), dst = mate(actual.run,who);
  assert.equal(dst.tier,card.tier);
  assert.equal(dst.fork,card.gift.slice(2));
  for (const k of ['atk','hp']) assert.deepEqual(card[k],[src.pow[k][1],dst.pow[k][1]]);
  assert.equal(after.hp,dst.hp);
  assert.equal(after.max,dst.max);
  if (Math.round(src.max*card.hp[1]/card.hp[0]) !== dst.max) totals.oldHpError++;
  assert.deepEqual(after.hero,actual.rules.heroes[who]);
  const r = before.rules;
  const preview = {...r,heroes:{...r.heroes,[who]:after.hero},skills:{...r.skills,...after.skills},
    gifts:r.gifts.map(g=>after.gifts.find(x=>x.id===g.id)??g),gear:{...r.gear,...after.gear}};
  const predicted = state({...before.run,team:before.run.team.map(m=>m.id===who?
    {...m,hp:after.hp,max:after.max,tier:card.tier,fork:card.gift.slice(2)}:m)});
  const chosen = state(actual.run);
  for (const id of r.heroes[who].skills) {
    const shown = tripSkill(preview,predicted,id);
    const got = tripSkill(actual.rules,chosen,id);
    assert.deepEqual(shown,got);
    totals.skill++;
  }
  const hit = r.heroes[who].skills.find(id=>r.skills[id].dmg);
  if (hit) {
    const old = tripSkill(r,state(before.run),hit).dmg;
    const got = tripSkill(actual.rules,chosen,hit).dmg;
    if (Math.round(old*card.atk[1]/card.atk[0]) !== got) totals.oldAtkError++;
    assert.equal(tripSkill(preview,predicted,hit).dmg,got);
    totals.attack++;
  }
  totals['tier'+card.tier]++;
}

function checkItem(before,card,actual) {
  const gift = giftOf(before.rules,card.gift);
  assert(actual.run.bag.includes(card.gift));
  assert.deepEqual(giftOf(actual.rules,card.gift),gift);
  const {patch,text} = gift;
  const numbers = text.match(/\d+(?:\.\d+)?/g)?.map(Number)??[];
  const values = Object.values(patch);
  if (patch.mark_pct) {
    const mark = before.rules.cfg.mark;
    assert.deepEqual(numbers,[(mark+patch.mark_pct)/100]);
  } else assert.deepEqual(numbers.sort(),values.sort());
  for (const m of before.run.team) {
    const dst = mate(actual.run,m.id);
    assert.equal(dst.max,m.max+(patch.max_hp??0));
    assert.deepEqual(dst.pow,m.pow);
  }
  totals.item++;
}

function checkRoad(previous,current,packs,events) {
  for (const land of ['plain','forest']) {
    const then = previous.filter(x=>x.land===land), now = current.filter(x=>x.land===land);
    assert.notDeepEqual(now.find(x=>x.kind==='elite').foes,then.find(x=>x.kind==='elite').foes);
    totals.elite++;
    const used = new Set(), old = new Set(then.filter(x=>x.foes).map(x=>x.foes.join()));
    for (const n of now) {
      if (n.kind==='fight') {
        const valid = packs.filter(p=>p.region===land && p.low<=n.floor && p.high>=n.floor).map(p=>p.foes.join());
        if (valid.some(k=>!used.has(k) && !old.has(k))) {
          assert(!old.has(n.foes.join()) && !used.has(n.foes.join()));
          totals.packs++;
        }
        used.add(n.foes.join());
      }
      if (n.kind==='odd' && events.some(e=>e.region===land && !then.some(x=>x.event===e.id))) {
        assert(!then.some(x=>x.event===n.event));
        totals.odd++;
      }
    }
  }
}

// 무작위로 조합한 전투 직후의 판을 만든다. 별을 고르기 전의 물건, 부상, 장비를 섞는다.
const fixtures = `
create function pg_temp.show_cards(uid uuid, mode text, dice float8, repeat_run bool)
returns jsonb language plpgsql as $$
declare
 p public.player_treks; k text; m jsonb; h jsonb; r jsonb; fork text; start_cards jsonb;
 crew text[]; old_cards jsonb; old_road jsonb; gear jsonb; q int;
begin
 select * into strict p from player_treks where player=uid and status='on';
 start_cards:=p.offer;
 p.offer:='[]';
 if not repeat_run then
  perform setseed(dice); old_road:=pg_temp.old_road();
  perform setseed(dice); assert old_road=trek_road(null),'first road';
  perform setseed(dice); old_cards:=pg_temp.old_offer(p,'start');
  perform setseed(dice); assert old_cards=trek_offer(p,'start'),'first three';
 end if;
 perform setseed(dice);
 crew:=array['me']||array(select id from jsonb_object_keys(p.pow0->'loadout') id
  where id<>'me' order by random() limit 2+floor(random()*3)::int);
 p.front:=crew[2:3];
 p.team:='[]'; p.hp:='{}';
 foreach k in array crew loop
  m:=trek_mate(k);
  if not repeat_run and random()<0.55 then
   select b->>'id' into strict fork from content_hero_moves x,jsonb_array_elements(x.forks) b
    where x.hero=k and p.pow0->'loadout'->k->'skills' ? x.id order by random() limit 1;
   m:=m||jsonb_build_object('tier',2,'fork',fork);
  end if;
  p.team:=p.team||m;
  if random()<0.55 then
   gear:=jsonb_build_object('power',jsonb_build_object('atk',10,'hp',10),
    'effects','{"attackDamage":{"id":"plain_weapon1","level":2,"strength":63,"wide":false}}'::jsonb);
   p.pow0:=jsonb_set(p.pow0,array['loadout',k,'gear'],gear);
  end if;
 end loop;
 p.pow0:=gear_pow(p.pow0||trek_power(100+floor(random()*400)::int,100+floor(random()*400)::int,p.pow0->'loadout'));
 p.bag:=array(select id from unnest(array['heart','r_heart','r_lunch','whet','r_whet','ember','boots']) id where random()<0.45);
 p.land:=case when random()<0.5 then 'plain' else 'forest' end;
 p.stage:=case when mode='rest' then 'rest' else 'gift' end;
 p:=trek_fit(p,trek_rules(p,null));
 foreach k in array crew loop
  q:=(p.hp->k->>'max')::int;
  p.hp:=jsonb_set(p.hp,array[k,'hp'],to_jsonb(1+floor(random()*q)::int));
 end loop;
 if not repeat_run then
  perform setseed(dice); old_cards:=pg_temp.old_offer(p,mode);
 end if;
 perform setseed(dice); p.offer:=trek_offer(p,mode);
 if not repeat_run then
  assert old_cards=(select jsonb_agg(c-'after' order by i) from jsonb_array_elements(p.offer) with ordinality a(c,i)),'first cards';
 end if;
 update player_treks set team=p.team,front=p.front,hp=p.hp,pow0=p.pow0,bag=p.bag,land=p.land,
  stage=p.stage,offer=p.offer where id=p.id;
 return trek_answer(p);
end $$;`;

async function examine(before) {
  const p=before.run;
  for(const c of p.offer) {
    if (!['tier','item'].includes(c.kind)) continue;
    // 같은 셋을 두고 하나씩 선택한다. 한 장의 결과가 다음 선택에 영향을 주지 않는다.
    assert(/^[a-z0-9_:]+$/.test(c.id));
    const next=await json(`savepoint pick; select trek_take('${p.id}',${p.step},'${c.id}'); rollback to pick; release pick`);
    if (c.kind==='tier') checkTier(before,c,next);
    else checkItem(before,c,next);
  }
}

try {
  const packs=await json("select jsonb_agg(x) from content_run_packs x where enabled and kind='fight' and region in ('plain','forest')");
  const events=await json("select jsonb_agg(x) from content_trip_events x where enabled and region in ('plain','forest')");
  await sql(`begin; set client_min_messages=error; set plpgsql.check_asserts=on;
    ${baseline('road')}
    ${baseline('offer')}
    ${fixtures}
    commit`);
  for (let i=first;i<first+count;i++) {
    const uid=crypto.randomUUID();
    const mode=['rest','fight','elite','chest'][i%4];
    const dice=tick(i*7919);
    const met=i%5===0, raised=i%5===1;
    const start=await json(`begin;
      insert into auth.users(id,email,raw_user_meta_data,aud,role) values
        ('${uid}','look-${uid}@example.test','{"nickname":"lk${uid.slice(0,6)}"}','authenticated','authenticated');
      set local request.jwt.claims='{"sub":"${uid}","role":"authenticated"}';
      ${met?"update content_settings set value=1 where key='run.people';":''}
      select setseed(${dice});select trek_start()->'run'`);
    const then=await json(`select road from player_treks where id='${start.id}'`);
    const before=await json(`select pg_temp.show_cards('${uid}','${mode}',${dice},false)`);
    totals.firstRoad++;totals.firstOffer+=2;
    await examine(before);
    // 앞 판에서 별 둘로 올린 사람은 다음 판에 다른 갈래를 받아야 한다.
    const wanted=before.run.team[1].id;
    const oldParty=before.run.team.map(x=>x.id);
    if(met)await sql(`update player_treks set joined=trek_join('${uid}','plain') where id='${start.id}'`);
    await sql(`select trek_quit('${start.id}')`);
    if(raised) await sql(`update player_heroes set shards=shards+100 where player='${uid}' and hero='${wanted}';
      select hero_promote('${wanted}',hero_list('${uid}')->'${wanted}'->>'grade')`);
    const next=await json("select trek_start()->'run'");
    const starters=next.offer.map(x=>x.who);
    assert.equal(new Set(starters).size,3);
    assert(starters.some(k=>!oldParty.includes(k)));
    assert(starters.some(k=>!start.offer.some(c=>c.who===k)));
    if(raised){assert(starters.includes(wanted));totals.promoted++;}
    if(met){assert(starters.includes('shepherd'));totals.joined++;}
    checkRoad(then,await json(`select road from player_treks where id='${next.id}'`),packs,events);
    const other=await json(`select pg_temp.show_cards('${uid}','rest',${tick(i*5393)},true)`);
    for(const c of other.run.offer.filter(x=>x.kind==='tier')) {
      const prior=mate(before.run,c.who);
      if(prior?.fork){assert.notEqual(c.gift,'u_'+prior.fork);totals.forks++;}
    }
    await examine(other);
    await sql('rollback');
    totals.next++;totals.runs++;
    if(totals.runs%20===0)console.log(totals.runs, '쌍 확인');
  }
  console.log(totals,'불일치 0');
} finally {
  db.stdin.end();
}
