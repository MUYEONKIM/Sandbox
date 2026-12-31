-- 챕터 원정 2부(4~7챕터)의 줄과 레벨의 상한. 20270409100000_chapters.sql과 20270409200000_chapter_text.sql 뒤에 넣는다(docs/agent/game/chapter.md).
-- 넣기만 해서는 챕터가 열리지 않는다. 화면을 배포한 뒤 select public.chapter_part(2,true); 끌 때는 select public.chapter_part(2,false); 플레이어의 기록은 그대로다.
-- 이 파일은 몇 번 돌려도 같고, 켠 챕터를 끄지 않는다. 이 뒤로 20270409100000_chapters.sql은 다시 돌리지 않는다(챕터를 끄고 상한을 되돌린다).

-- 지금 들어갈 수 있는 가장 높은 챕터 × 10
create or replace function public.chapter_reach(uid uuid)
returns integer language sql stable set search_path='' as $$
 select coalesce(max(c.no),1)*10 from public.content_chapters c where public.chapter_opened(uid,c.no,1);
$$;
-- 상한은 모두 여기를 지난다: 등급의 상한과 지금 챕터의 권장 레벨 가운데 높은 쪽
create or replace function public.chapter_cap(grade integer, reach integer)
returns integer language sql immutable set search_path='' as $$ select greatest(public.chapter_cap(grade),reach); $$;
-- 나에게는 등급의 이름이 없어 가진 동료 가운데 가장 높은 상한을 따른다
create or replace function public.chapter_cap_of(who text, roster jsonb, reach integer)
returns integer language sql immutable set search_path='' as $$
 select public.chapter_cap(case when who='me' then (select max((v->>'level')::int) from jsonb_each(roster) x(k,v)) else (roster->who->>'level')::int end,reach);
$$;

-- 경험치를 더한 뒤의 레벨. 상한에 닿으면 남는 것은 버린다. 이미 상한을 넘은 사람(챕터를 껐을 때)의 것은 건드리지 않는다
create or replace function public.chapter_grow(lvl integer, xp integer, more integer, cap integer, out level integer, out rest integer, out used integer)
language plpgsql stable set search_path='' as $$
declare need int;
begin
 level:=lvl; rest:=xp+more; used:=more;
 if lvl>cap then rest:=xp; used:=0; return; end if;
 while level<cap loop
  select l.need into strict need from public.content_chapter_levels l where l.level=chapter_grow.level;
  exit when rest<need;
  rest:=rest-need; level:=level+1;
 end loop;
 if level>=cap then used:=greatest(0,more-rest); rest:=0; end if;
end $$;

-- 빠르기: 챕터는 trek_snapshot에서 나의 마을 힘과 짝만 쓴다. 동료마다의 힘을 셈하지 않고 그 둘만 같은 식으로 낸다
create or replace function public.chapter_town(uid uuid, roster jsonb)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('me',jsonb_build_object('atk',public.trek_town((g.v->>'atk')::int),'hp',public.trek_town((g.v->>'hp')::int)),
  'pairs',coalesce(case when public.run_setting('pairs',0)=1 then (
   select jsonb_agg(jsonb_build_object('id',z.id,'who',array[z.a,z.b],'name',z.name,'need',4,'effect',z.effect,
    'pct',100+public.run_setting('pair_heart_pct',5)*(
     greatest(0,(roster->z.a->>'hearts')::int-z.hearts)+greatest(0,(roster->z.b->>'hearts')::int-z.hearts))) order by z.id)
    from public.content_hero_pairs z
    where z.enabled and roster ? z.b and roster->z.a->'pairs' @> jsonb_build_array(jsonb_build_object('id',z.id))) end,'[]'))
 from public.profiles p cross join lateral (select public.hero_grow(p.str,p.def,p.agi,p.luk,p.max_hp,(select max(x.level)::int from public.gear x where x.player=p.id)) v) g
 where p.id=uid;
$$;
-- 싸움에서 하는 말. run_lines와 같은 글을 함께 가는 사람의 것만 모은다
create or replace function public.chapter_lines(uid uuid, land text, roster jsonb)
returns jsonb language sql stable set search_path='' as $$
 with said as materialized (
  select x.who,x.slot,x.region,jsonb_agg(x.text order by x.id) list from public.content_trip_lines x
  where x.enabled and roster ? x.who and x.who<>all((select public.guest_hidden(uid))::text[]) group by 1,2,3
 ), stage as materialized (
  select g.id,case when coalesce((select b.beaten ? g.id from public.player_plains b where b.player=uid),false) then 'boss_beat'
   else (array['boss','boss_two','boss_more'])[1+least(2,(select count(*) from public.player_runs r where r.player=uid and r.land=g.id and public.run_fought(r,true)))::int] end slot
  from public.content_plain_regions g where g.enabled or g.id=land
 ), boss as materialized (select * from said where slot like 'boss%'),
 lord as (
  select distinct on(q.who,q.id) q.who,q.id,q.list from (
   select b.who,g.id,b.list,b.slot<>g.slot other,false wide from boss b join stage g on g.id=b.region where b.slot in (g.slot,'boss')
   union all select b.who,g.id,b.list,b.slot<>g.slot,true from boss b cross join stage g where b.region is null and b.slot in (g.slot,'boss')) q
  order by q.who,q.id,q.other,q.wide
 )
 select jsonb_object_agg(q.who,q.slots) from (select p.who,jsonb_object_agg(p.slot,p.list) slots from (
  select s.who,s.slot||case when s.region='plain' then '' else '_'||s.region end slot,s.list from said s join stage g on g.id=s.region where s.slot not like 'boss%'
  union all select l.who,'boss_'||l.id,l.list from lord l) p group by p.who) q;
$$;

-- 상한을 셈하던 네 곳을 같은 함수로, 느린 두 셈을 위의 것으로. 본문이 생각한 것과 다르면 아무것도 바꾸지 않고 멈춘다
do $patch$
declare x text[]; pairs text[][]:=array[
 ['chapter_heroes',$a$ select jsonb_object_agg(r.k,public.chapter_level($a$,$a$ with e as materialized (select public.chapter_reach(uid) reach)
 select jsonb_object_agg(r.k,public.chapter_level($a$],
 ['chapter_heroes',$a$'cap',public.chapter_cap(g.grade))$a$,$a$'cap',public.chapter_cap(g.grade,e.reach))$a$],
 ['chapter_heroes',$a$ cross join lateral (select public.chapter_cap_of(r.k,roster) cap) c$a$,$a$ cross join e cross join lateral (select public.chapter_cap_of(r.k,roster,e.reach) cap) c$a$],
 ['chapter_snapshot',$a$public.trek_snapshot(uid,roster)$a$,$a$public.chapter_town(uid,roster)$a$],
 ['chapter_snapshot',$a$public.chapter_boost(roster,snap#>'{bare,me}');$a$,$a$public.chapter_boost((select jsonb_object_agg(k,roster->k) from unnest(who) k),snap->'me'); reach int:=public.chapter_reach(uid);$a$],
 ['chapter_snapshot',$a$coalesce(l.xp,0),public.chapter_cap_of(k,roster),$a$,$a$coalesce(l.xp,0),public.chapter_cap_of(k,roster,reach),$a$],
 ['chapter_snapshot',$a$'cap',public.chapter_cap_of(k,roster),$a$,$a$'cap',public.chapter_cap_of(k,roster,reach),$a$],
 ['chapter_feed',$a$public.chapter_cap_of(who,roster)$a$,$a$public.chapter_cap_of(who,roster,public.chapter_reach(uid))$a$],
 ['chapter_feed',$a$public.trek_snapshot(uid,roster)#>'{bare,me}'$a$,$a$public.chapter_town(uid,roster)->'me'$a$],
 ['chapter_fork',$a$public.trek_snapshot(uid,roster)#>'{bare,me}'$a$,$a$public.chapter_town(uid,roster)->'me'$a$],
 ['chapter_open',$a$public.trek_snapshot(uid,roster)#>'{bare,me}'$a$,$a$public.chapter_town(uid,roster)->'me'$a$],
 ['chapter_open',$a$public.run_lines(uid,coalesce(p.land,'plain'))$a$,$a$public.chapter_lines(uid,coalesce(p.land,'plain'),roster)$a$],
 ['chapter_settle',$a$cap int; kind text$a$,$a$cap int; reach int; kind text$a$],
 -- 군주를 이겨 다음 챕터가 열리면 그 판의 경험치부터 새 상한으로 센다
 ['chapter_settle',$a$ foreach k in array p.team loop
  h:=$a$,$a$ if won>0 then
  update public.player_chapters x set wins=x.wins+won,stars=x.stars|bits|1,best_turns=least(x.best_turns,best),first_at=coalesce(x.first_at,now())
   where x.player=uid and x.chapter=p.chapter and x.no=p.no;
 end if;
 reach:=public.chapter_reach(uid);
 foreach k in array p.team loop
  h:=$a$],
 ['chapter_settle',$a$ if won>0 then
  update public.player_chapters x set wins=x.wins+won,stars=x.stars|bits|1,best_turns=least(x.best_turns,best),first_at=coalesce(x.first_at,now())
   where x.player=uid and x.chapter=p.chapter and x.no=p.no;
  n:=$a$,$a$ if won>0 then
  n:=$a$],
 ['chapter_settle',$a$public.chapter_cap(max(x.grade))$a$,$a$public.chapter_cap(max(x.grade),reach)$a$],
 ['chapter_settle',$a$select public.chapter_cap(x.grade) into cap$a$,$a$select public.chapter_cap(x.grade,reach) into cap$a$],
 -- 챕터마다 첫 승리의 조각을 따로 둘 수 있다(chapter.shard_elite_6처럼). 없으면 전과 같다
 ['chapter_settle',$a$then public.chapter_setting('shard_elite',2) when$a$,$a$then public.chapter_setting('shard_elite_'||p.chapter,public.chapter_setting('shard_elite',2)) when$a$],
 ['chapter_settle',$a$then public.chapter_setting('shard_boss',3) else$a$,$a$then public.chapter_setting('shard_boss_'||p.chapter,public.chapter_setting('shard_boss',3)) else$a$],
 -- 눈금이 없는 큰 공격(떠 있는 적, 장막을 두른 적)은 때려서 끊지 못하므로 그 글을 보내지 않는다
 ['chapter_settle',$a$t.moves @> '[{"t":"big"}]')$a$,$a$t.moves @? '$[*] ? (@.t=="big" && @.brk>0)')$a$]];
 name text; was text; def text;
begin
 foreach name in array array['chapter_heroes','chapter_snapshot','chapter_feed','chapter_fork','chapter_open','chapter_settle'] loop
  select replace(pg_get_functiondef(p.oid),chr(13),'') into strict def from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=name;
  continue when def ~ 'chapter_(reach|town)';
  foreach x slice 1 in array pairs loop
   continue when x[1]<>name;
   x:=array[x[1],replace(x[2],chr(13),''),replace(x[3],chr(13),'')];  -- 파일의 줄 끝이 CRLF여도 같다
   was:=def; def:=replace(def,x[2],x[3]);
   if length(was)-length(replace(was,x[2],''))<>length(x[2]) then raise exception 'unexpected body of %: %',name,x[2]; end if;
  end loop;
  execute def;
 end loop;
end $patch$;
drop function if exists public.chapter_cap_of(text,jsonb);

-- 한 부의 챕터를 켜고 끈다. 에피소드 열이 다 있는 챕터만 켠다
create or replace function public.chapter_part(part integer, yes boolean)
returns text[] language sql set search_path='' as $$
 with x as (update public.content_chapters c set enabled=yes where c.part=chapter_part.part
   and (not yes or (select count(*) from public.content_episodes e where e.chapter=c.no and e.enabled)=10) returning c.no,c.name)
 select array_agg(no||' '||name order by no) from x;
$$;
do $$ declare f record; begin
 for f in select p.oid::regprocedure id from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('chapter_reach','chapter_cap','chapter_cap_of','chapter_part','chapter_town','chapter_lines') loop
  execute format('revoke all on function %s from public, anon, authenticated',f.id);
 end loop;
end $$;

insert into public.content_settings(key,value,min_value,max_value,note) values
 ('chapter.shard_elite_6',5,0,20,'6챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_6',6,0,20,'6챕터의 군주을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_elite_7',5,0,20,'7챕터의 강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss_7',6,0,20,'7챕터의 군주을 처음 이겼을 때 동료마다의 조각')
on conflict(key) do nothing;
insert into public.content_episodes(chapter,no,title,line,fights,turns,xp,before,after,known,bg,hints) values
 (4,1,'벼랑 아래','["나루 건너의 높은 벼랑.", "쉼터 앞을 박쥐가 막는다."]','[{"foes":["bats","bats"],"atk":225,"hp":64},{"foes":["vulture","bats"],"atk":244,"hp":54}]',7,335,'{e4.1.a}','{ch2.1}',null,'land-cliff',array['떠 있는 적은 피해를 덜 받습니다. 표시된 횟수만큼 맞히면 떨어져 그 차례를 쉬고, 큰 공격도 하지 못합니다.']::text[]),
 (4,2,'매단 길','["벼랑에 매단 좁은 나무 길.", "끊어진 난간에 새 밧줄이 있다."]','[{"foes":["bats","vulture"],"atk":237,"hp":49},{"foes":["raider"],"atk":258,"hp":51}]',7,345,'{e4.2.a}','{e4.2.b}',null,'land-cliff',array['떠 있는 적은 피해를 덜 받습니다. 표시된 횟수만큼 맞히면 떨어져 그 차례를 쉬고, 큰 공격도 하지 못합니다.']::text[]),
 (4,3,'올라가는 바구니','["벼랑 위로 이어진 도르래.", "바구니에 쪽지가 붙어 있다."]','[{"foes":["raider","bats"],"atk":145,"hp":51},{"foes":["centipede"],"atk":158,"hp":74}]',7,350,'{e4.3.a}','{e4.3.b}',null,'land-cliff','{}'::text[]),
 (4,4,'이름 없는 다리','["골짜기에 놓인 돌다리.", "돌짐승이 건너지 못하게 한다."]','[{"foes":["gargoyle"],"atk":117,"hp":110},{"foes":["golem","bats"],"atk":128,"hp":46}]',6,355,'{e4.4.a}','{e4.4.b}',null,'land-cliff','{}'::text[]),
 (4,5,'하피 여왕','["바위 위의 하피 둥지.", "망루의 등을 훔쳐 갔다."]','[{"foes":["harpy","vulture"],"atk":95,"hp":74},{"foes":["harpyqueen","harpy"],"atk":138,"hp":56}]',9,360,'{e4.5.a}','{e4.5.b}',null,'land-cliff',array['하피를 먼저 쓰러뜨리면 싸움이 훨씬 쉬워집니다.','떠 있는 적은 피해를 덜 받습니다. 표시된 횟수만큼 맞히면 떨어져 그 차례를 쉬고, 큰 공격도 하지 못합니다.']::text[]),
 (4,6,'세 번 깜빡인 불','["밤의 벼랑길.", "망루의 불이 세 번 깜빡인다."]','[{"foes":["ram"],"atk":198,"hp":75},{"foes":["windcaller","bats"],"atk":215,"hp":59}]',7,365,'{e4.6.a}','{e4.6.b}',null,'camp-cliff','{}'::text[]),
 (4,7,'바람 부르는 자','["바람이 센 오르막길.", "누가 일부러 바람을 부른다."]','[{"foes":["bats","vulture"],"atk":152,"hp":71},{"foes":["windcaller","gargoyle"],"atk":152,"hp":39},{"foes":["ram","harpy"],"atk":165,"hp":44}]',10,370,'{e4.7.a}','{e4.7.b}',null,'land-cliff',array['떠 있는 적은 피해를 덜 받습니다. 표시된 횟수만큼 맞히면 떨어져 그 차례를 쉬고, 큰 공격도 하지 못합니다.']::text[]),
 (4,8,'자는 사이에','["별이 보이는 바위틈.", "담요가 한 장 늘어난다."]','[{"foes":["harpy","bats"],"atk":112,"hp":75},{"foes":["centipede","raider"],"atk":112,"hp":47},{"foes":["golem","vulture"],"atk":122,"hp":43}]',9,375,'{e4.8.a}','{e4.8.b}',null,'camp-cliff',array['떠 있는 적은 피해를 덜 받습니다. 표시된 횟수만큼 맞히면 떨어져 그 차례를 쉬고, 큰 공격도 하지 못합니다.']::text[]),
 (4,9,'돌 파수꾼','["망루의 문 앞.", "교대할 사람만 들여보낸다."]','[{"foes":["gunner","bats"],"atk":115,"hp":93},{"foes":["gargoyle","centipede"],"atk":115,"hp":50},{"foes":["sentinel"],"atk":125,"hp":28}]',10,380,'{e4.9.a}','{e4.9.b}',null,'land-cliff','{}'::text[]),
 (4,10,'비워 둔 둥지','["벼랑 끝의 커다란 둥지.", "그리핀이 길을 막는다."]','[{"foes":["ram","gunner"],"atk":95,"hp":52},{"foes":["harpy","windcaller","bats"],"atk":95,"hp":32},{"foes":["griffin"],"atk":135,"hp":60}]',14,385,'{e4.10.a}','{watcher.1}','{e4.10.b}','land-cliff',array['그리핀이 떠 있으면 피해를 덜 받습니다. 표시된 횟수만큼 맞히면 떨어져 그 차례를 쉬고, 큰 공격도 하지 못합니다.','순풍이 부는 차례에는 우리의 피해가, 맞바람이 부는 차례에는 적의 피해가 늘어납니다.']::text[]),
 (5,1,'다리가 닿는 들판','["일곱 빛 다리 건너의 들판.", "구름으로 가는 다리가 또 있다."]','[{"foes":["prismslime"],"atk":209,"hp":51},{"foes":["scorpion"],"atk":228,"hp":66}]',7,395,'{e5.1.a}','{e5.1.b}',null,'land-prism','{}'::text[]),
 (5,2,'혼자 선 거울','["풀밭에 선 거울 하나.", "모르는 얼굴이 남아 있다."]','[{"foes":["scorpion","porcupine"],"atk":183,"hp":29},{"foes":["mirrorwraith"],"atk":199,"hp":80}]',7,410,'{e5.2.a}','{e5.2.b}',null,'land-prism','{}'::text[]),
 (5,3,'등불지기의 물음','["거울까지 데려다주는 사람.", "찾는 이의 이름을 묻는다."]','[{"foes":["lampbearer","scorpion"],"atk":146,"hp":39},{"foes":["lampbearer","porcupine"],"atk":158,"hp":43}]',7,420,'{e5.3.a}','{e5.3.b}',null,'land-prism','{}'::text[]),
 (5,4,'이 빠진 웃음','["들판 가운데의 낮은 거울.", "어르신 친구의 얼굴이 있다."]','[{"foes":["mantis"],"atk":165,"hp":94},{"foes":["mirrorwraith","scorpion"],"atk":179,"hp":33}]',7,430,'{e5.4.a}','{e5.4.b}',null,'land-prism','{}'::text[]),
 (5,5,'거울 마녀','["훔친 거울이 쌓인 곳.", "마녀가 남의 얼굴을 쓴다."]','[{"foes":["mirrorwraith","mirrorwraith"],"atk":112,"hp":48},{"foes":["mirrorwitch"],"atk":162,"hp":54}]',10,445,'{e5.5.a}','{e5.5.b}',null,'land-prism',array['장막을 두른 적은 피해를 절반만 받습니다. 세 사람이 같은 적을 때리면 흰빛이 터져 장막이 걷힙니다.','거울 마녀는 체력이 절반 아래로 내려가면 둘로 갈라집니다. 갈라져 나온 마녀는 그 차례에 움직이지 않습니다.']::text[]),
 (5,6,'거울 뒤의 가방','["거울 뒤에 놓인 가방.", "먹을 것이 들어 있다."]','[{"foes":["porcupine"],"atk":297,"hp":50},{"foes":["gazer"],"atk":322,"hp":76}]',8,455,'{e5.6.a}','{e5.6.b}',null,'land-prism','{}'::text[]),
 (5,7,'빛 가르는 자','["짧아진 일곱 빛 다리.", "누가 다리의 빛을 잘라 간다."]','[{"foes":["prismist","scorpion"],"atk":140,"hp":42},{"foes":["prismslime","mirrorwraith"],"atk":140,"hp":36},{"foes":["mantis","prismist"],"atk":152,"hp":47}]',10,470,'{e5.7.a}','{e5.7.b}',null,'land-prism','{}'::text[]),
 (5,8,'저마다 보이는 얼굴','["큰 거울이 늘어선 길.", "동료가 거울 앞에 멈춘다."]','[{"foes":["duelist"],"atk":168,"hp":71},{"foes":["lightserpent","scorpion"],"atk":168,"hp":32},{"foes":["gazer","mirrorwraith"],"atk":183,"hp":42}]',10,480,'{e5.8.a}','{e5.8.b}',null,'land-prism','{}'::text[]),
 (5,9,'색유리 거인','["다리 앞의 색유리 문.", "그림에 빠진 얼굴이 있다."]','[{"foes":["duelist","scorpion"],"atk":142,"hp":35},{"foes":["lightserpent","prismslime"],"atk":142,"hp":38},{"foes":["colossus"],"atk":154,"hp":22}]',10,495,'{e5.9.a}','{e5.9.b}',null,'land-prism',array['혼자 있는 적의 장막은 한 번 때리면 걷힙니다. 세 사람이 같은 적을 때리면 흰빛이 터져 큰 공격을 끊습니다.']::text[]),
 (5,10,'거울 앞의 기린','["다리 앞을 막은 뿔 달린 짐승.", "거울 앞을 떠나지 않는다."]','[{"foes":["mantis","lampbearer"],"atk":80,"hp":53},{"foes":["porcupine","gazer","mirrorwraith"],"atk":80,"hp":30},{"foes":["qilin"],"atk":111,"hp":54}]',13,505,'{e5.10.a}','{mirrorkeeper.1}','{e5.10.b}','land-prism',array['기린 군주의 장막은 한 번만 때려도 걷힙니다. 약한 기술로 걷은 다음 센 기술을 쓰면 싸움이 쉬워집니다.','세 사람이 모두 기린 군주를 때리면 흰빛이 터져 큰 공격을 끊습니다.']::text[]),
 (6,1,'담이 없는 문','["구름 위에 선 철문.", "담도 집도 없이 문만 있다."]','[{"foes":["skyray"],"atk":206,"hp":90},{"foes":["boltjelly"],"atk":223,"hp":79}]',7,520,'{e6.1.a}','{e6.1.b}',null,'land-cloud','{}'::text[]),
 (6,2,'잘린 돌길','["하늘에서 끊어진 돌길.", "새 판자가 놓여 있다."]','[{"foes":["cloudeel"],"atk":155,"hp":109},{"foes":["skyray","weeper"],"atk":168,"hp":44}]',6,535,'{e6.2.a}','{e6.2.b}',null,'land-cloud','{}'::text[]),
 (6,3,'우는 석상','["빗물이 흐르는 석상.", "앞에 싱싱한 꽃이 있다."]','[{"foes":["weeper","boltjelly"],"atk":126,"hp":54},{"foes":["rainpriest"],"atk":137,"hp":155}]',7,550,'{e6.3.a}','{e6.3.b}',null,'land-cloud','{}'::text[]),
 (6,4,'녹슨 정원사','["산울타리를 깎는 정원사.", "큰 집 모양으로 깎는다."]','[{"foes":["gardener"],"atk":258,"hp":48},{"foes":["topiary"],"atk":280,"hp":79}]',7,565,'{e6.4.a}','{e6.4.b}',null,'land-cloud','{}'::text[]),
 (6,5,'물을 막은 키메라','["산울타리 뒤의 마른 꽃밭.", "키메라가 물길을 막았다."]','[{"foes":["topiary"],"atk":100,"hp":120},{"foes":["chimera"],"atk":157,"hp":64}]',9,575,'{e6.5.a}','{e6.5.b}',null,'land-cloud',array['먹구름이 모인 사람에게 방패를 주면 번개가 튕겨 키메라에게 떨어집니다.','키메라는 우리를 적신 다음 번개로 공격합니다. 젖은 사람은 번개에 절반만큼 더 다칩니다.']::text[]),
 (6,6,'두 사람의 발자국','["비를 피하는 정자.", "발자국이 두 가지다."]','[{"foes":["drummer"],"atk":127,"hp":136},{"foes":["cloudeel","boltjelly"],"atk":138,"hp":58}]',6,590,'{e6.6.a}','{e6.6.b}',null,'camp-cloud','{}'::text[]),
 (6,7,'천둥북','["먹구름이 모이는 곳.", "북을 치면 비가 온다."]','[{"foes":["drummer","rainpriest"],"atk":141,"hp":68},{"foes":["stormmass"],"atk":141,"hp":102},{"foes":["skyray","drummer"],"atk":153,"hp":62}]',9,605,'{e6.7.a}','{e6.7.b}',null,'land-cloud','{}'::text[]),
 (6,8,'문만 남은 집','["정원 끝에 선 나무 문.", "문을 열면 하늘이다."]','[{"foes":["weeper","gardener"],"atk":101,"hp":54},{"foes":["lancer"],"atk":101,"hp":144},{"foes":["stormmass","boltjelly"],"atk":110,"hp":69}]',9,620,'{e6.8.a}','{e6.8.b}',null,'land-cloud','{}'::text[]),
 (6,9,'폭풍 거인','["흔들리는 정원의 가장자리.", "거인이 정원을 붙들고 있다."]','[{"foes":["lancer","rainpriest"],"atk":162,"hp":58},{"foes":["topiary","drummer"],"atk":162,"hp":53},{"foes":["stormgiant"],"atk":177,"hp":23}]',10,635,'{e6.9.a}','{e6.9.b}',null,'land-cloud','{}'::text[]),
 (6,10,'구름 속의 물고기','["별로 올라가는 길목.", "큰 물고기가 구름을 헤엄친다."]','[{"foes":["gardener","skyray"],"atk":62,"hp":62},{"foes":["cloudeel","lancer","boltjelly"],"atk":62,"hp":46},{"foes":["leviathan"],"atk":107,"hp":77}]',13,650,'{e6.10.a}','{rosekeeper.1}','{e6.10.b}','land-cloud',array['먹구름이 모인 사람에게 방패를 주면 번개가 튕겨 레비아탄 군주에게 떨어집니다.','레비아탄 군주는 맞을 때마다 번개 칸이 차고, 다 차면 모두에게 방전합니다. 방전한 다음 차례에는 움직이지 않고 더 크게 다칩니다.']::text[]),
 (7,1,'물에 비친 별','["얕은 물이 깔린 하늘.", "멀리 천문대에 불이 있다."]','[{"foes":["cometbird"],"atk":235,"hp":87},{"foes":["gnawer"],"atk":256,"hp":61}]',7,670,'{e7.1.a}','{e7.1.b}',null,'land-star','{}'::text[]),
 (7,2,'별 갉는 벌레','["벌레가 모인 물가.", "별을 갉아 먹고 있다."]','[{"foes":["gnawer","gnawer"],"atk":185,"hp":38},{"foes":["panther"],"atk":202,"hp":99}]',7,690,'{e7.2.a}','{e7.2.b}',null,'land-star','{}'::text[]),
 (7,3,'접힌 담요','["별을 보던 사람들의 의자.", "한 자리만 깨끗하다."]','[{"foes":["diver"],"atk":163,"hp":74},{"foes":["cometbird","ringeye"],"atk":177,"hp":33}]',7,710,'{e7.3.a}','{e7.3.b}',null,'land-star','{}'::text[]),
 (7,4,'저울 든 자','["별의 무게를 다는 저울.", "요즘 별이 가벼워졌다."]','[{"foes":["weigher"],"atk":153,"hp":83},{"foes":["weigher","gnawer"],"atk":166,"hp":41}]',7,730,'{e7.4.a}','{e7.4.b}',null,'land-star','{}'::text[]),
 (7,5,'쌍둥이 별','["나란히 뜬 별 두 개.", "하나가 꺼져 간다."]','[{"foes":["cometbird","weigher"],"atk":135,"hp":57},{"foes":["gemini"],"atk":240,"hp":58}]',9,750,'{e7.5.a}','{e7.5.b}',null,'land-star',array['별자리를 순서대로 다 이으면 적 모두에게 별빛이 듭니다. 떨어지던 별도 쌍둥이 별에게 떨어집니다.','떨어지는 별은 우리 모두를 칩니다. 떨어지기 전에 별자리를 다 이으면 싸움이 훨씬 쉬워집니다.']::text[]),
 (7,6,'달방아','["길을 막은 커다란 방아.", "달방아꾼이 떡을 찧는다."]','[{"foes":["moonhare"],"atk":179,"hp":92},{"foes":["ringeye","gnawer"],"atk":194,"hp":29}]',7,770,'{e7.6.a}','{e7.6.b}',null,'camp-star','{}'::text[]),
 (7,7,'눕혀 둔 모래시계','["모래시계가 가득한 물가.", "하나도 서 있지 않다."]','[{"foes":["hourkeeper","cometbird"],"atk":143,"hp":43},{"foes":["panther","gnawer"],"atk":143,"hp":55},{"foes":["diver","hourkeeper"],"atk":155,"hp":33}]',10,790,'{e7.7.a}','{e7.7.b}',null,'land-star','{}'::text[]),
 (7,8,'별바다 잠수부','["천문대 앞의 깊은 물.", "가라앉은 별을 건진다."]','[{"foes":["diver","gnawer"],"atk":149,"hp":40},{"foes":["domecrab"],"atk":149,"hp":75},{"foes":["starcaller","ringeye"],"atk":162,"hp":37}]',9,810,'{e7.8.a}','{e7.8.b}',null,'land-star','{}'::text[]),
 (7,9,'끝나지 않는 셈','["닫힌 천문대의 문.", "별을 다 세어야 열린다."]','[{"foes":["weigher","moonhare"],"atk":172,"hp":36},{"foes":["domecrab","starcaller"],"atk":172,"hp":47},{"foes":["armillar"],"atk":186,"hp":23}]',10,830,'{e7.9.a}','{e7.9.b}',null,'land-star','{}'::text[]),
 (7,10,'별 쏘는 활','["천문대의 안마당.", "켄타우로스가 활을 쏜다."]','[{"foes":["panther","hourkeeper"],"atk":78,"hp":55},{"foes":["ringeye","cometbird","gnawer"],"atk":78,"hp":33},{"foes":["centaur"],"atk":182,"hp":58}]',13,855,'{e7.10.a}','{ringsmith.1,ch2.2,starfall.1,starfall.2}','{e7.10.b,ch2.2,starfall.1,starfall.2}','land-star',array['별이 떨어지기 전에 별자리를 순서대로 다 이으면 그 별이 켄타우로스 군주에게 떨어집니다.','켄타우로스 군주는 체력을 그 차례가 시작될 때로 되감습니다. 때려서 주황 눈금을 모두 없애면 되감지 못합니다.']::text[])
on conflict(chapter,no) do update set title=excluded.title,line=excluded.line,fights=excluded.fights,turns=excluded.turns,xp=excluded.xp,
 before=excluded.before,after=excluded.after,known=excluded.known,bg=excluded.bg,hints=excluded.hints;
