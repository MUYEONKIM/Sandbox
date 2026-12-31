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

-- 상한을 셈하던 네 곳을 같은 함수로. 본문이 생각한 것과 다르면 아무것도 바꾸지 않고 멈춘다
do $patch$
declare x text[]; pairs text[][]:=array[
 ['chapter_heroes',$a$ select jsonb_object_agg(r.k,public.chapter_level($a$,$a$ with e as materialized (select public.chapter_reach(uid) reach)
 select jsonb_object_agg(r.k,public.chapter_level($a$],
 ['chapter_heroes',$a$'cap',public.chapter_cap(g.grade))$a$,$a$'cap',public.chapter_cap(g.grade,e.reach))$a$],
 ['chapter_heroes',$a$ cross join lateral (select public.chapter_cap_of(r.k,roster) cap) c$a$,$a$ cross join e cross join lateral (select public.chapter_cap_of(r.k,roster,e.reach) cap) c$a$],
 ['chapter_snapshot',$a$snap#>'{bare,me}');$a$,$a$snap#>'{bare,me}'); reach int:=public.chapter_reach(uid);$a$],
 ['chapter_snapshot',$a$coalesce(l.xp,0),public.chapter_cap_of(k,roster),$a$,$a$coalesce(l.xp,0),public.chapter_cap_of(k,roster,reach),$a$],
 ['chapter_snapshot',$a$'cap',public.chapter_cap_of(k,roster),$a$,$a$'cap',public.chapter_cap_of(k,roster,reach),$a$],
 ['chapter_feed',$a$public.chapter_cap_of(who,roster)$a$,$a$public.chapter_cap_of(who,roster,public.chapter_reach(uid))$a$],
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
 ['chapter_settle',$a$select public.chapter_cap(x.grade) into cap$a$,$a$select public.chapter_cap(x.grade,reach) into cap$a$]];
 name text; was text; def text;
begin
 foreach name in array array['chapter_heroes','chapter_snapshot','chapter_feed','chapter_settle'] loop
  select replace(pg_get_functiondef(p.oid),chr(13),'') into strict def from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=name;
  continue when position('chapter_reach' in def)>0;
  foreach x slice 1 in array pairs loop
   continue when x[1]<>name;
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
 for f in select p.oid::regprocedure id from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('chapter_reach','chapter_cap','chapter_cap_of','chapter_part') loop
  execute format('revoke all on function %s from public, anon, authenticated',f.id);
 end loop;
end $$;

insert into public.content_episodes(chapter,no,title,line,fights,turns,xp,before,after,known,bg,hints) values
 (4,1,'벼랑 아래','["나루 건너의 높은 벼랑.", "쉼터 앞을 박쥐가 막는다."]','[{"foes":["bats","bats"],"atk":150,"hp":50},{"foes":["vulture","bats"],"atk":150,"hp":50}]',8,345,'{e4.1.a}','{ch2.1}',null,'land-cliff','{}'::text[]),
 (4,2,'매단 길','["벼랑에 매단 좁은 나무 길.", "끊어진 난간에 새 밧줄이 있다."]','[{"foes":["bats","vulture"],"atk":150,"hp":50},{"foes":["raider"],"atk":150,"hp":50}]',8,365,'{e4.2.a}','{e4.2.b}',null,'land-cliff','{}'::text[]),
 (4,3,'올라가는 바구니','["벼랑 위로 이어진 도르래.", "바구니에 쪽지가 붙어 있다."]','[{"foes":["raider","bats"],"atk":150,"hp":50},{"foes":["centipede"],"atk":150,"hp":50}]',8,380,'{e4.3.a}','{e4.3.b}',null,'land-cliff','{}'::text[]),
 (4,4,'이름 없는 다리','["골짜기에 놓인 돌다리.", "돌짐승이 건너지 못하게 한다."]','[{"foes":["gargoyle"],"atk":150,"hp":50},{"foes":["golem","bats"],"atk":150,"hp":50}]',8,400,'{e4.4.a}','{e4.4.b}',null,'land-cliff','{}'::text[]),
 (4,5,'하피 여왕','["바위 위의 하피 둥지.", "망루의 등을 훔쳐 갔다."]','[{"foes":["harpy","vulture"],"atk":120,"hp":50},{"foes":["harpyqueen","harpy"],"atk":120,"hp":50}]',8,420,'{e4.5.a}','{e4.5.b}',null,'land-cliff','{}'::text[]),
 (4,6,'세 번 깜빡인 불','["밤의 벼랑길.", "망루의 불이 세 번 깜빡인다."]','[{"foes":["ram"],"atk":150,"hp":50},{"foes":["windcaller","bats"],"atk":150,"hp":50}]',8,440,'{e4.6.a}','{e4.6.b}',null,'camp-cliff','{}'::text[]),
 (4,7,'바람 부르는 자','["바람이 센 오르막길.", "누가 일부러 바람을 부른다."]','[{"foes":["bats","vulture"],"atk":150,"hp":50},{"foes":["windcaller","gargoyle"],"atk":150,"hp":50},{"foes":["ram","harpy"],"atk":150,"hp":50}]',10,460,'{e4.7.a}','{e4.7.b}',null,'land-cliff','{}'::text[]),
 (4,8,'자는 사이에','["별이 보이는 바위틈.", "담요가 한 장 늘어난다."]','[{"foes":["harpy","bats"],"atk":150,"hp":50},{"foes":["centipede","raider"],"atk":150,"hp":50},{"foes":["golem","vulture"],"atk":150,"hp":50}]',10,480,'{e4.8.a}','{e4.8.b}',null,'camp-cliff','{}'::text[]),
 (4,9,'돌 파수꾼','["망루의 문 앞.", "교대할 사람만 들여보낸다."]','[{"foes":["gunner","bats"],"atk":150,"hp":50},{"foes":["gargoyle","centipede"],"atk":150,"hp":50},{"foes":["sentinel"],"atk":150,"hp":50}]',10,500,'{e4.9.a}','{e4.9.b}',null,'land-cliff','{}'::text[]),
 (4,10,'비워 둔 둥지','["벼랑 끝의 커다란 둥지.", "그리핀이 길을 막는다."]','[{"foes":["ram","gunner"],"atk":80,"hp":55},{"foes":["harpy","windcaller","bats"],"atk":80,"hp":55},{"foes":["griffin"],"atk":80,"hp":70}]',12,520,'{e4.10.a}','{watcher.1}','{e4.10.b}','land-cliff','{}'::text[]),
 (5,1,'다리가 닿는 들판','["일곱 빛 다리 건너의 들판.", "구름으로 가는 다리가 또 있다."]','[{"foes":["prismslime"],"atk":150,"hp":50},{"foes":["scorpion"],"atk":150,"hp":50}]',8,545,'{e5.1.a}','{e5.1.b}',null,'land-prism','{}'::text[]),
 (5,2,'혼자 선 거울','["풀밭에 선 거울 하나.", "모르는 얼굴이 남아 있다."]','[{"foes":["scorpion","porcupine"],"atk":150,"hp":50},{"foes":["mirrorwraith"],"atk":150,"hp":50}]',8,565,'{e5.2.a}','{e5.2.b}',null,'land-prism','{}'::text[]),
 (5,3,'등불지기의 물음','["거울까지 데려다주는 사람.", "찾는 이의 이름을 묻는다."]','[{"foes":["lampbearer","scorpion"],"atk":150,"hp":50},{"foes":["lampbearer","porcupine"],"atk":150,"hp":50}]',8,590,'{e5.3.a}','{e5.3.b}',null,'land-prism','{}'::text[]),
 (5,4,'이 빠진 웃음','["들판 가운데의 낮은 거울.", "어르신 친구의 얼굴이 있다."]','[{"foes":["mantis"],"atk":150,"hp":50},{"foes":["mirrorwraith","scorpion"],"atk":150,"hp":50}]',8,610,'{e5.4.a}','{e5.4.b}',null,'land-prism','{}'::text[]),
 (5,5,'거울 마녀','["훔친 거울이 쌓인 곳.", "마녀가 남의 얼굴을 쓴다."]','[{"foes":["mirrorwraith","mirrorwraith"],"atk":120,"hp":50},{"foes":["mirrorwitch"],"atk":120,"hp":50}]',8,635,'{e5.5.a}','{e5.5.b}',null,'land-prism','{}'::text[]),
 (5,6,'거울 뒤의 가방','["거울 뒤에 놓인 가방.", "먹을 것이 들어 있다."]','[{"foes":["porcupine"],"atk":150,"hp":50},{"foes":["gazer"],"atk":150,"hp":50}]',8,660,'{e5.6.a}','{e5.6.b}',null,'land-prism','{}'::text[]),
 (5,7,'빛 가르는 자','["짧아진 일곱 빛 다리.", "누가 다리의 빛을 잘라 간다."]','[{"foes":["prismist","scorpion"],"atk":150,"hp":50},{"foes":["prismslime","mirrorwraith"],"atk":150,"hp":50},{"foes":["mantis","prismist"],"atk":150,"hp":50}]',10,685,'{e5.7.a}','{e5.7.b}',null,'land-prism','{}'::text[]),
 (5,8,'저마다 보이는 얼굴','["큰 거울이 늘어선 길.", "동료가 거울 앞에 멈춘다."]','[{"foes":["duelist"],"atk":150,"hp":50},{"foes":["lightserpent","scorpion"],"atk":150,"hp":50},{"foes":["gazer","mirrorwraith"],"atk":150,"hp":50}]',10,710,'{e5.8.a}','{e5.8.b}',null,'land-prism','{}'::text[]),
 (5,9,'색유리 거인','["다리 앞의 색유리 문.", "그림에 빠진 얼굴이 있다."]','[{"foes":["duelist","scorpion"],"atk":150,"hp":50},{"foes":["lightserpent","prismslime"],"atk":150,"hp":50},{"foes":["colossus"],"atk":150,"hp":50}]',10,735,'{e5.9.a}','{e5.9.b}',null,'land-prism','{}'::text[]),
 (5,10,'거울 앞의 기린','["다리 앞을 막은 뿔 달린 짐승.", "거울 앞을 떠나지 않는다."]','[{"foes":["mantis","lampbearer"],"atk":80,"hp":55},{"foes":["porcupine","gazer","mirrorwraith"],"atk":80,"hp":55},{"foes":["qilin"],"atk":80,"hp":70}]',12,760,'{e5.10.a}','{mirrorkeeper.1}','{e5.10.b}','land-prism','{}'::text[]),
 (6,1,'담이 없는 문','["구름 위에 선 철문.", "담도 집도 없이 문만 있다."]','[{"foes":["skyray"],"atk":150,"hp":50},{"foes":["boltjelly"],"atk":150,"hp":50}]',8,790,'{e6.1.a}','{e6.1.b}',null,'land-cloud','{}'::text[]),
 (6,2,'잘린 돌길','["하늘에서 끊어진 돌길.", "새 판자가 놓여 있다."]','[{"foes":["cloudeel"],"atk":150,"hp":50},{"foes":["skyray","weeper"],"atk":150,"hp":50}]',8,815,'{e6.2.a}','{e6.2.b}',null,'land-cloud','{}'::text[]),
 (6,3,'우는 석상','["빗물이 흐르는 석상.", "앞에 싱싱한 꽃이 있다."]','[{"foes":["weeper","boltjelly"],"atk":150,"hp":50},{"foes":["rainpriest"],"atk":150,"hp":50}]',8,840,'{e6.3.a}','{e6.3.b}',null,'land-cloud','{}'::text[]),
 (6,4,'녹슨 정원사','["산울타리를 깎는 정원사.", "큰 집 모양으로 깎는다."]','[{"foes":["gardener"],"atk":150,"hp":50},{"foes":["topiary"],"atk":150,"hp":50}]',8,870,'{e6.4.a}','{e6.4.b}',null,'land-cloud','{}'::text[]),
 (6,5,'물을 막은 키메라','["산울타리 뒤의 마른 꽃밭.", "키메라가 물길을 막았다."]','[{"foes":["topiary"],"atk":120,"hp":50},{"foes":["chimera"],"atk":120,"hp":50}]',8,895,'{e6.5.a}','{e6.5.b}',null,'land-cloud','{}'::text[]),
 (6,6,'두 사람의 발자국','["비를 피하는 정자.", "발자국이 두 가지다."]','[{"foes":["drummer"],"atk":150,"hp":50},{"foes":["cloudeel","boltjelly"],"atk":150,"hp":50}]',8,925,'{e6.6.a}','{e6.6.b}',null,'camp-cloud','{}'::text[]),
 (6,7,'천둥북','["먹구름이 모이는 곳.", "북을 치면 비가 온다."]','[{"foes":["drummer","rainpriest"],"atk":150,"hp":50},{"foes":["stormmass"],"atk":150,"hp":50},{"foes":["skyray","drummer"],"atk":150,"hp":50}]',10,955,'{e6.7.a}','{e6.7.b}',null,'land-cloud','{}'::text[]),
 (6,8,'문만 남은 집','["정원 끝에 선 나무 문.", "문을 열면 하늘이다."]','[{"foes":["weeper","gardener"],"atk":150,"hp":50},{"foes":["lancer"],"atk":150,"hp":50},{"foes":["stormmass","boltjelly"],"atk":150,"hp":50}]',10,985,'{e6.8.a}','{e6.8.b}',null,'land-cloud','{}'::text[]),
 (6,9,'폭풍 거인','["흔들리는 정원의 가장자리.", "거인이 정원을 붙들고 있다."]','[{"foes":["lancer","rainpriest"],"atk":150,"hp":50},{"foes":["topiary","drummer"],"atk":150,"hp":50},{"foes":["stormgiant"],"atk":150,"hp":50}]',10,1010,'{e6.9.a}','{e6.9.b}',null,'land-cloud','{}'::text[]),
 (6,10,'구름 속의 물고기','["별로 올라가는 길목.", "큰 물고기가 구름을 헤엄친다."]','[{"foes":["gardener","skyray"],"atk":80,"hp":55},{"foes":["cloudeel","lancer","boltjelly"],"atk":80,"hp":55},{"foes":["leviathan"],"atk":80,"hp":70}]',12,1045,'{e6.10.a}','{rosekeeper.1}','{e6.10.b}','land-cloud','{}'::text[]),
 (7,1,'물에 비친 별','["얕은 물이 깔린 하늘.", "멀리 천문대에 불이 있다."]','[{"foes":["cometbird"],"atk":150,"hp":50},{"foes":["gnawer"],"atk":150,"hp":50}]',8,1075,'{e7.1.a}','{e7.1.b}',null,'land-star','{}'::text[]),
 (7,2,'별 갉는 벌레','["벌레가 모인 물가.", "별을 갉아 먹고 있다."]','[{"foes":["gnawer","gnawer"],"atk":150,"hp":50},{"foes":["panther"],"atk":150,"hp":50}]',8,1105,'{e7.2.a}','{e7.2.b}',null,'land-star','{}'::text[]),
 (7,3,'접힌 담요','["별을 보던 사람들의 의자.", "한 자리만 깨끗하다."]','[{"foes":["diver"],"atk":150,"hp":50},{"foes":["cometbird","ringeye"],"atk":150,"hp":50}]',8,1140,'{e7.3.a}','{e7.3.b}',null,'land-star','{}'::text[]),
 (7,4,'저울 든 자','["별의 무게를 다는 저울.", "요즘 별이 가벼워졌다."]','[{"foes":["weigher"],"atk":150,"hp":50},{"foes":["weigher","gnawer"],"atk":150,"hp":50}]',8,1170,'{e7.4.a}','{e7.4.b}',null,'land-star','{}'::text[]),
 (7,5,'쌍둥이 별','["나란히 뜬 별 두 개.", "하나가 꺼져 간다."]','[{"foes":["cometbird","weigher"],"atk":120,"hp":50},{"foes":["gemini"],"atk":120,"hp":50}]',8,1200,'{e7.5.a}','{e7.5.b}',null,'land-star','{}'::text[]),
 (7,6,'달방아','["길을 막은 커다란 방아.", "달방아꾼이 떡을 찧는다."]','[{"foes":["moonhare"],"atk":150,"hp":50},{"foes":["ringeye","gnawer"],"atk":150,"hp":50}]',8,1235,'{e7.6.a}','{e7.6.b}',null,'camp-star','{}'::text[]),
 (7,7,'눕혀 둔 모래시계','["모래시계가 가득한 물가.", "하나도 서 있지 않다."]','[{"foes":["hourkeeper","cometbird"],"atk":150,"hp":50},{"foes":["panther","gnawer"],"atk":150,"hp":50},{"foes":["diver","hourkeeper"],"atk":150,"hp":50}]',10,1270,'{e7.7.a}','{e7.7.b}',null,'land-star','{}'::text[]),
 (7,8,'별바다 잠수부','["천문대 앞의 깊은 물.", "가라앉은 별을 건진다."]','[{"foes":["diver","gnawer"],"atk":150,"hp":50},{"foes":["domecrab"],"atk":150,"hp":50},{"foes":["starcaller","ringeye"],"atk":150,"hp":50}]',10,1305,'{e7.8.a}','{e7.8.b}',null,'land-star','{}'::text[]),
 (7,9,'끝나지 않는 셈','["닫힌 천문대의 문.", "별을 다 세어야 열린다."]','[{"foes":["weigher","moonhare"],"atk":150,"hp":50},{"foes":["domecrab","starcaller"],"atk":150,"hp":50},{"foes":["armillar"],"atk":150,"hp":50}]',10,1335,'{e7.9.a}','{e7.9.b}',null,'land-star','{}'::text[]),
 (7,10,'별 쏘는 활','["천문대의 안마당.", "켄타우로스가 활을 쏜다."]','[{"foes":["panther","hourkeeper"],"atk":80,"hp":55},{"foes":["ringeye","cometbird","gnawer"],"atk":80,"hp":55},{"foes":["centaur"],"atk":80,"hp":70}]',12,1370,'{e7.10.a}','{ringsmith.1,ch2.2,starfall.1,starfall.2}','{e7.10.b,ch2.2,starfall.1,starfall.2}','land-star','{}'::text[])
on conflict(chapter,no) do update set title=excluded.title,line=excluded.line,fights=excluded.fights,turns=excluded.turns,xp=excluded.xp,
 before=excluded.before,after=excluded.after,known=excluded.known,bg=excluded.bg,hints=excluded.hints;
