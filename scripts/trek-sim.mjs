// node scripts/trek-sim.mjs [조합마다 판 수=20] [조각 번호=1] [계정:봇,...]
// 로컬 표에서만 읽는다. 수치 비교용 환경 변수는 아래의 tune을 참조.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { registerHooks } from 'node:module';
import { tripNew, tripPlay, tripSkill } from '../src/game/tripRules.ts';
const hooks = registerHooks({ resolve(id, ctx, next) { return next(id === './tripRules' ? './tripRules.ts' : id, ctx); } });
const { botTurn, botNext, botActs } = await import('../src/game/tripBot.ts');
hooks.deregister();

if (process.argv[2] === 'report') {
  const result = {};
  function merge(a,b) {
    for(const [k,v] of Object.entries(b)){
      if(Array.isArray(v)){
        if(['fight','elite','boss','stars','plainTurns','forestTurns','gear'].includes(k)) (a[k]??=[]).push(...v);
        else { const c=a[k]??=[0,0]; c[0]+=v[0]; c[1]+=v[1]; }
      }else if(typeof v==='object')merge(a[k]??={},v);
      else a[k]=(a[k]??0)+v;
    }
  }
  for(const path of process.argv.slice(3))merge(result,JSON.parse(readFileSync(path,'utf8')));
  report(result);
  process.exit();
}
const count = Number(process.argv[2] ?? 20);
const chunk = Number(process.argv[3] ?? 1);
const filter = process.argv[4]?.split(',');
const tune = JSON.parse(process.env.TREK ?? '{}');
const sql = `
begin read only;
select jsonb_build_object(
 'settings',(select jsonb_object_agg(substr(key,6),value) from content_settings where enabled and key like 'trek.%'),
 'stops',(select jsonb_agg(x order by land desc,stop) from content_trek_stops x),
 'packs',(select jsonb_agg(x order by sort) from content_run_packs x where enabled and region in ('plain','forest')),
 'floors',(select jsonb_agg(x) from content_hero_floors x where region in ('plain','forest')),
 'events',(select jsonb_agg(x order by sort) from content_trip_events x where enabled and region in ('plain','forest')),
 'items',plain_items());
-- 장비는 첫 지역의 SR 무기와 옷 한 벌. 배운 기술 중 처음 갖춘 넷.
with accounts as (
 select * from (values (0,100,100,0,0),(1,331,307,0,1),(2,499,499,3,6)) a(idx,atk,hp,grade,lands)
), people as (
 select a.*,m.hero,jsonb_strip_nulls(jsonb_build_object('level',a.grade,'hearts',0,'gauge',g.gauge,
   'skills',jsonb_agg(m.id order by array_position(array[1,2,4,3],m.pos)) filter(where m.pos<=4),
   'traits',jsonb_agg(m.id order by m.pos) filter(where m.act='trait'),
   'special',max(m.id) filter(where m.act='special'),
   'gear',case when a.idx=2 then (select jsonb_build_object('power',jsonb_build_object('atk',l.power,'hp',l.power),
     'effects',jsonb_object_agg(c.effects->>0,jsonb_build_object('id',c.id,'wide',false,'level',1,'strength',l.strength)))
     from content_gear_levels l,content_run_gear c where l.level=1 and c.id in (
       'plain_weapon'||(1+length(m.hero)%2), 'plain_coat'||(1+ascii(m.hero)%2)) group by l.power)
     else '{"power":{},"effects":{}}'::jsonb end)) h
 from accounts a join content_hero_moves m on m.grade<=a.grade join content_hero_ranks g on g.grade=a.grade
 where m.hero in ('me','smith','doctor','explorer','chef','barista','stargazer')
  or m.hero in (select h.hero from content_hero_people h join content_plain_regions r on r.id=h.region where r.sort<=a.lands)
 group by a.idx,a.atk,a.hp,a.grade,a.lands,m.hero,g.gauge
), stats as (
 select idx,gear_pow(trek_power(atk,hp,jsonb_object_agg(hero,h))) pow from people group by idx,atk,hp
), cases as (
 select idx,land,tier,jsonb_populate_record(null::player_treks,jsonb_build_object(
  'pow0',pow,'land',land,'front','[]'::jsonb,'team',(select jsonb_agg(jsonb_build_object('id',k,'tier',tier))
   from jsonb_object_keys(pow->'loadout') k))) p from stats,unnest(trek_lands()) land,generate_series(1,3) tier
)
select jsonb_build_object('idx',idx,'land',land,'tier',tier,
 'pow',trek_pow(p,array(select jsonb_object_keys((p).pow0->'loadout')))-'loadout',
 'mean',(select avg((((p).pow0->k->>'atk')::int+((p).pow0->k->>'hp')::int)/2)::int from jsonb_object_keys((p).pow0->'loadout') k),
 'r',trek_rules(p,jsonb_build_object('kind','fight','floor',1,'foes','[]'::jsonb,'part',100)))
 from cases order by idx,land desc,tier;
rollback;`;
const [data, ...rows] = execFileSync('docker', ['exec','-i','supabase_db_iso-sandbox','psql','-U','postgres','-XqAt','-v','ON_ERROR_STOP=1'],
  {input:sql,encoding:'utf8',maxBuffer:16<<20}).trim().split('\n').map(x=>JSON.parse(x));
const cfg = {...data.settings,...tune};
const lands = ['plain','forest'];
const pct = (v,p)=>Math.floor((v*p+50)/100);
let seed;
const rand = ()=> (seed=seed*16807%2147483647)/2147483647;
const pick = list=>list[Math.floor(rand()*list.length)];
const draw = list=>list.splice(Math.floor(rand()*list.length),1)[0];
const sum = a=>a.reduce((s,v)=>s+v,0);
const avg = a=>a.length?sum(a)/a.length:null;
const stats = {};
const inc = (o,k,n=1)=>o[k]=(o[k]??0)+n;

function fight(r, team, front, absent, bag, items, enemies, early, hp, bot) {
  const {kind,foes} = enemies;
  const party = [...front,...(absent?[absent]:[])].sort();
  const step = {...r.steps[0],early,always:[kind]};
  r = {...r,steps:[step],packs:{[kind]:[foes]},foes:Object.fromEntries(Object.entries(r.foes).map(([id,f])=>[id,{...f,hp:pct(f.hp,hp)}]))};
  if(absent){
    const hidden = {...r.heroes[absent],perks:{}};
    delete hidden.special;
    r.heroes={...r.heroes,[absent]:hidden};
    if(r.gear){ r.gear={...r.gear}; delete r.gear[absent]; }
  }
  const s=tripNew(r,party,1+Math.floor(rand()*2147483645),{});
  s.gifts=[...bag];
  for(const p of s.party){
    if(p.id===absent){p.hp=0;continue;}
    const h=team[p.id];
    Object.assign(p,{hp:h.hp,max:h.max});
    if(h.poison)p.poison=h.poison;
    if(h.gift)s.gifts.push(h.gift);
  }
  tripPlay(r,s,'w:'+kind);
  s.road=[];s.items=items;
  for(let turn=1;turn<=80;turn++){
    const plan=bot?botTurn(r,s,bot===1?8:40,rand):[];
    for(;;){
      let move='t';
      if(bot)move=botNext(r,s,plan);
      else {
        let best=0;
        for(const act of botActs(r,s)){
          if(!act.startsWith('a:'))continue;
          const k=tripSkill(r,s,act.split(':')[1]);
          const dmg=k.dmg*k.hits;
          if(dmg>best){best=dmg;move=act;}
        }
      }
      tripPlay(r,s,move);
      if(s.phase==='end'){
        for(const p of s.party)if(team[p.id])Object.assign(team[p.id],{hp:p.hp,poison:p.poison});
        return {won:s.won,turn,items:s.items};
      }
      if(move==='t')break;
    }
  }
  throw Error('80 turns');
}


function run(idx,bot,track) {
  const team={me:{tier:1}},bag=[];
  let items={...data.items},turns=0,gear=0;
  const sheets=rows.filter(x=>x.idx===idx);
  const crew=sheets[0].r.crew;
  const first=pick(crew); // 세 장을 동등하게 보고 한 장을 고른 분포
  team[first]={tier:1};inc(track.starts,first);
  const ids=()=>Object.keys(team);
  const health=()=>avg(ids().map(k=>team[k].hp/team[k].max));
  const heal=(k,n)=>{const h=team[k];h.hp=Math.min(h.max,h.hp+pct(h.max,n));h.poison=0;};
  for(const [area,land] of lands.entries()){
    const values=sheets.filter(x=>x.land===land);
    const set=values.map(x=>x.r);
    const base=set[0];
    let r,reroll=true;
    const packs=data.packs.filter(p=>p.region===land);
    function fit(){
      const mine=set[team.me.tier-1];
      r={...mine,heroes:{...base.heroes},skills:{...base.skills},gifts:mine.gifts.filter(g=>!g.skill),gear:base.gear?{...base.gear}:undefined};
      const add=sum(r.gifts.filter(g=>bag.includes(g.id)).map(g=>g.patch.max_hp??0));
      for(const [k,h] of Object.entries(team)){
        const source=set[h.tier-1],hero=source.heroes[k];
        r.heroes[k]=hero;
        if(r.gear)r.gear[k]=source.gear[k];
        for(const id of [...hero.skills,hero.special].filter(Boolean))r.skills[id]=source.skills[id];
        if(h.gift)r.gifts.push(source.gifts.find(g=>g.id===h.gift));
        const max=hero.hp+add;
        h.hp=Math.max(1,(h.hp??0)+max-(h.max??0));h.max=max;
      }
    }
    fit();
    function offer(kind,absent){
      const names=ids(),rest=kind==='rest',chest=kind==='chest',odd=kind==='odd';
      const skills=Object.values(r.skills).filter(k=>team[k.who]);
      const things=base.gifts.filter(g=>!g.skill&&!bag.includes(g.id)&&!!g.fine===(chest||kind==='elite')&&
        (!g.patch.burn||skills.some(k=>k.burn))&&(!g.patch.mark_pct||skills.some(k=>k.mark))).map(g=>({type:'item',id:g.id}));
      const heroes=names.length>cfg.max?[]:crew.filter(k=>!team[k]&&k!==absent).map(k=>({type:'hero',id:k}));
      const stars=names.filter(k=>team[k].tier<3).map(k=>{
        const h=team[k];
        const id=h.tier===2?'r_'+h.gift.slice(2):pick(base.gifts.filter(g=>g.who===k&&g.fork&&!g.fine)).id;
        return {type:'tier',id,k};
      });
      const pool={hero:heroes,tier:stars,item:things};
      function deal(old=[]){
        const cards=[];
        const choices=Object.fromEntries(Object.entries(pool).map(([key,list])=>[key,list.filter(c=>!old.includes(c))]));
        for(let i=0;i<3;i++){
          let type=rest?'tier':chest||odd?'item':i?null:names.length<cfg.eager?'hero':'tier';
          if(!choices[type]?.length){
            if(rest||chest||odd)break;
            const keys=Object.keys(pool).filter(k=>choices[k].length);
            if(!keys.length)break;
            let x=rand()*sum(keys.map(k=>cfg['w_'+k]));
            type=keys.find(k=>(x-=cfg['w_'+k])<0)??keys[0];
          }
          cards.push(draw(choices[type]));
        }
        return cards;
      }
      let cards=deal();
      if(!cards.length)return;
      if(rest)cards.push({type:'heal',id:'heal'});
      if(reroll&&!odd&&!rest&&!chest&&names.length>=3&&!cards.some(c=>c.k&&team[c.k].tier===2)&&rand()<0.25){
        const next=deal(cards);
        if(next.length===3){cards=next;reroll=false;}
      }
      function score(c){
        if(c.type==='heal')return 4*(1-health());
        if(c.type==='hero')return names.length<3?5:names.length===3?0.6:0.2;
        if(c.type==='tier')return (team[c.k].tier===2?1.6:0.8)+(c.k==='me'?0.18:0);
        return (/lunch|boots|heart/.test(c.id)?1:0.5)+(chest||kind==='elite'?0.25:0);
      }
      const card=odd?pick(cards):cards.map(c=>[c,score(c)+rand()*1.25]).sort((a,b)=>b[1]-a[1])[0][0];
      if(!odd&&bot===2)for(const c of cards){
        const key=c.type==='tier'?c.id.slice(0,2)+c.k:c.type==='hero'?'h_'+c.id:c.id;
        const counter=track.cards[key]??=[0,0];counter[0]++;if(c===card)counter[1]++;
        const exact=track.detail[c.id]??=[0,0];exact[0]++;if(c===card)exact[1]++;
      }
      if(card.type==='hero')team[card.id]={tier:1};
      if(card.type==='tier'){team[card.k].tier++;team[card.k].gift=card.id;}
      if(card.type==='item')bag.push(card.id);
      if(card.type==='heal')names.forEach(k=>heal(k,cfg.rest));
      fit();
    }
    if(area){ids().forEach(k=>heal(k,cfg.on_heal));offer('boss');}
    for(const stop of data.stops.filter(z=>z.land===land)){
      const kinds=[...stop.always],pool=[...stop.pool],n=2+(rand()*100<stop.three_pct);
      while(kinds.length<n&&pool.length)kinds.push(draw(pool));
      const kind=pick(kinds);
      const front=ids().slice(1).map(k=>[k,team[k].tier*0.4+team[k].hp/team[k].max+rand()*0.25]).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]);
      const absent=front.length===1?crew.filter(k=>!team[k]).sort()[0]:null;
      if(kind==='odd'){
        const event=pick(data.events.filter(e=>e.region===land));
        if(health()<0.75||rand()<0.35){
          for(const h of Object.values(team))h.hp=Math.min(h.max,h.hp+pct(event.heal,values[team.me.tier-1].pow.me.hp));
        }else{
          const id=pick(['me',...front]),h=team[id];h.hp=Math.max(1,h.hp-pct(event.hurt,values[h.tier-1].pow[id].hp));
          offer(kind,absent);
        }
        continue;
      }
      if(kind==='rest'||kind==='chest'){
        if(kind==='chest')gear+=cfg.chest_gear/100;
        offer(kind,absent);continue;
      }
      const boss=kind==='boss',elite=kind==='elite',floor=boss?8:stop.stop;
      const enemies=pick(packs.filter(p=>p.kind===kind&&(kind!=='fight'||p.low<=floor&&p.high>=floor)))??pick(data.packs.filter(x=>x.kind===kind&&x.region===land));
      if(packs.includes(enemies))packs.splice(packs.indexOf(enemies),1);
      const baseFloor=data.floors.find(x=>x.region===land&&x.floor===floor);
      const [atk,hp]=tune[land+'_'+kind]??[100,100];
      const part=pct(elite?stop.elite_part:stop.part,atk);
      const early=pct(pct(elite?baseFloor.elite_power:baseFloor.power,enemies.power),pct(part,100+Math.floor((sheets[0].mean-100)*cfg.follow/100)));
      if(boss){
        inc(track,land+'At');
        if(!area)track.stars.push(sum(Object.values(team).map(h=>h.tier-1)));
      }
      const battle=fight(r,team,front,absent,bag,items,enemies,early,pct(elite?stop.elite_hp:stop.hp,hp),bot);
      turns+=battle.turn;
      track[kind].push(battle.turn);
      const pair=front.sort().join('+');
      if(boss){
        const teamRate=track.teams[land][pair]??=[0,0];teamRate[0]++;teamRate[1]+=+battle.won;
      }
      if(!battle.won)return;
      gear+=kind==='fight'?0.2:1;
      items=battle.items;
      for(const k of ids().slice(1))if(!front.includes(k))heal(k,cfg.bench_heal);
      if(boss){
        inc(track,land);
        track[land+'Turns'].push(turns);
        if(!area)inc(track.first,first);
      }else offer(kind,absent);
    }
  }
  track.gear.push(gear);
}
for(let idx=0;idx<3;idx++)for(let bot=0;bot<3;bot++){
  const key=idx+':'+bot;
  if(filter&&!filter.includes(key))continue;
  seed=20261231+chunk*7919+idx*43+bot;
  const t=stats[key]={n:count,starts:{},first:{},cards:{},detail:{},teams:{plain:{},forest:{}},fight:[],elite:[],boss:[],stars:[],plainTurns:[],forestTurns:[],gear:[]};
  for(let i=0;i<count;i++)run(idx,bot,t);
  const percent=(x,n)=>Math.round(100*(x??0)/(n||1));
  console.error(key,count,percent(t.plainAt,count),percent(t.plain,count),percent(t.forest,t.plain),...['plainTurns','forestTurns','stars','fight','elite','boss','gear'].map(k=>avg(t[k])?.toFixed(2)));
}
if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(stats));
else report(stats);

function report(all){
  const ratio=(x,y)=>y?+((x??0)*100/y).toFixed(1):'-';
  const mean=list=>list.length?+(list.reduce((a,b)=>a+b,0)/list.length).toFixed(2):'-';
  const sorted=Object.entries(all).sort();
  console.log('계정:봇 | 판 | 평원 도착 | 평원 승 | 숲 승 | 평원 차례 | 완주 차례 | 승급 | 일반 | 강적 | 군주 | 완주 장비');
  for(const [key,t] of sorted){
    console.log([key,t.n,ratio(t.plainAt,t.n),ratio(t.plain,t.n),ratio(t.forest,t.plain),
      ...['plainTurns','forestTurns','stars','fight','elite','boss','gear'].map(k=>mean(t[k]))].join(' | '));
  }
  const cards={},detail={};
  for(const [key,t] of sorted){
    if(key.endsWith(':1')){
      console.log(key,'첫 동료별 평원 승률과 판 수',Object.fromEntries(Object.entries(t.starts).map(([k,n])=>[k,[ratio(t.first[k],n),n]])));
      const ranks=Object.values(t.teams).map(pairs=>Object.entries(pairs).filter(([k,[n]])=>n>=5&&k.includes('+'))
        .sort((a,b)=>b[1][1]/b[1][0]-a[1][1]/a[1][0]||b[1][0]-a[1][0]).slice(0,5).map(x=>x[0]));
      console.log(key,'군주 앞 5판 이상 조합 중 상위',ranks,'겹침',ranks[0].filter(k=>ranks[1].includes(k)).length);
    }
    for(const [k,[n,x]] of Object.entries(t.detail??{})){
      const c=detail[k]??=[0,0];c[0]+=n;c[1]+=x;
    }
    for(const [k,[n,x]] of Object.entries(t.cards)){
      const c=cards[k]??=[0,0];c[0]+=n;c[1]+=x;
    }
  }
  const odd=Object.entries(detail).filter(([, [n,x]])=>x/n>0.9||x/n<0.05);
  console.log('개별 카드',Object.keys(detail).length,'종 중 범위 밖',odd.length,'종, 20회 이상 노출',odd.filter(([, [n]])=>n>=20));
  console.log('사람과 별 단계, 물건별 선택률과 노출 수',Object.fromEntries(Object.entries(cards).sort().map(([k,[n,x]])=>[k,[ratio(x,n),n]])));
}
