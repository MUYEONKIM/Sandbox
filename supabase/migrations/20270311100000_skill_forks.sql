-- 처음 네 기술의 갈래. 판을 시작하기 전의 설정만 읽는다.
alter table public.content_hero_moves add column if not exists forks jsonb
 check (forks is null or (jsonb_typeof(forks)='array' and jsonb_array_length(forks)=2));

insert into public.content_settings(key,value,min_value,max_value,enabled,note)
values ('run.forks',0,0,1,true,'원정 새 판의 기술 갈래')
on conflict (key) do nothing;

update public.content_hero_moves m set forks=v.forks
from (values
 ('cut','[{"id":"cut_a","name":"가로베기","sign":"칼","text":"모든 적을 한 번에 벤다","patch":{"to":"foes","dmg":8},"fine":{"dmg":12}},{"id":"cut_b","name":"핏빛 검","sign":"하트","text":"적을 베어 내 체력을 되찾는다","patch":{"drain":30,"dmg":8},"fine":{"dmg":15,"drain":60}}]'::jsonb),
 ('flurry','[{"id":"flurry_a","name":"엇베기","sign":"별","text":"연달아 베어 틈을 낸다","patch":{"mark":1,"dmg":6},"fine":{"dmg":7,"hits":4}},{"id":"flurry_b","name":"검막","sign":"방패","text":"연달아 벤 자리에 방패를 두른다","patch":{"shield":6,"dmg":6},"fine":{"shield":9,"hits":4}}]'::jsonb),
 ('stand','[{"id":"stand_a","name":"가시벽","sign":"칼","text":"대신 맞고 칼끝을 되돌린다","patch":{"counter":7,"shield":11},"fine":{"counter":12,"shield":17}},{"id":"stand_b","name":"넓은 벽","sign":"방패","text":"앞에 나서서 모두에게 방패를 준다","patch":{"to":"allies","shield":9},"fine":{"shield":11}}]'::jsonb),
 ('parry','[{"id":"parry_a","name":"맞겨루기","sign":"칼","text":"적의 눈길을 끌어 반격한다","patch":{"taunt":1,"counter":15},"fine":{"counter":22}},{"id":"parry_b","name":"숨 돌리기","sign":"하트","text":"반격을 준비하며 상처를 돌본다","patch":{"heal":5,"counter":14},"fine":{"heal":8,"counter":20}}]'::jsonb),
 ('pour','[{"id":"pour_a","name":"물보라","sign":"물방울","text":"뜨거운 물을 모든 적에게 뿌린다","patch":{"to":"foes","dmg":4,"burn":2},"fine":{"dmg":7,"burn":4}},{"id":"pour_b","name":"물줄기","sign":"바람","text":"물줄기로 적의 자세를 흔든다","patch":{"brk":2,"dmg":7},"fine":{"dmg":12,"brk":3}}]'::jsonb),
 ('shot','[{"id":"shot_a","name":"돌림잔","sign":"별","text":"모두의 다음 공격에 힘을 싣는다","patch":{"to":"allies","boost":3},"fine":{"boost":7}},{"id":"shot_b","name":"크림 잔","sign":"방패","text":"한 명에게 힘과 방패를 준다","patch":{"boost":10,"shield":6},"fine":{"boost":14,"shield":8}}]'::jsonb),
 ('cup','[{"id":"cup_a","name":"나눔 주전자","sign":"하트","text":"따뜻한 차를 나눠 모두 회복한다","patch":{"to":"allies","heal":10},"fine":{"heal":14}},{"id":"cup_b","name":"꿀차","sign":"별","text":"한 명을 회복하고 다음 공격을 돕는다","patch":{"cost":1,"heal":18,"boost":3},"fine":{"heal":24,"boost":5}}]'::jsonb),
 ('steam','[{"id":"steam_a","name":"열풍","sign":"불","text":"뜨거운 증기로 모든 적을 친다","patch":{"to":"foes","dmg":21,"vs_burn":11,"brk":2},"fine":{"dmg":26,"vs_burn":12}},{"id":"steam_b","name":"흰 안개","sign":"시계","text":"짙은 김으로 적의 힘을 뺀다","patch":{"weak":1,"dmg":16},"fine":{"dmg":29,"weak":2}}]'::jsonb),
 ('hammer','[{"id":"hammer_a","name":"불망치","sign":"불","text":"망치로 내려쳐 불을 붙인다","patch":{"burn":3},"fine":{"burn":5,"dmg":11}},{"id":"hammer_b","name":"갈라치기","sign":"별","text":"망치로 금을 내 틈을 만든다","patch":{"mark":1,"dmg":8},"fine":{"dmg":14}}]'::jsonb),
 ('forge','[{"id":"forge_a","name":"쌍망치","sign":"칼","text":"달군 쇠로 한 적을 두 번 친다","patch":{"cost":2,"hits":2,"dmg":12,"vs_burn":6,"brk":1},"fine":{"dmg":15}},{"id":"forge_b","name":"풀무불","sign":"불","text":"달군 쇠로 때리고 불을 남긴다","patch":{"cost":2,"burn":2,"dmg":17},"fine":{"burn":4,"dmg":24}}]'::jsonb),
 ('anvil','[{"id":"anvil_a","name":"쇠울림","sign":"별","text":"모두에게 방패와 다음 공격의 힘을 준다","patch":{"boost":3,"shield":10},"fine":{"shield":14,"boost":4}},{"id":"anvil_b","name":"덧댄 철판","sign":"방패","text":"한 명에게 두꺼운 방패를 덧댄다","patch":{"to":"ally","shield":21,"cost":1},"fine":{"shield":30}}]'::jsonb),
 ('ram','[{"id":"ram_a","name":"휩쓸기","sign":"바람","text":"방패를 휘둘러 모든 적을 민다","patch":{"to":"foes","dmg":11,"convert":25},"fine":{"dmg":16,"convert":30}},{"id":"ram_b","name":"쐐기","sign":"칼","text":"방패 끝으로 적의 자세를 무너뜨린다","patch":{"brk":2,"dmg":10},"fine":{"dmg":17,"brk":3}}]'::jsonb),
 ('point','[{"id":"point_a","name":"진단표","sign":"별","text":"모든 적의 틈을 짚는다","patch":{"to":"foes","dmg":10},"fine":{"dmg":12}},{"id":"point_b","name":"맥짚기","sign":"시계","text":"틈을 내고 적의 힘도 뺀다","patch":{"cost":1,"weak":1,"dmg":4},"fine":{"dmg":10,"cost":0}}]'::jsonb),
 ('dose','[{"id":"dose_a","name":"분무","sign":"물방울","text":"약을 뿌려 모든 적의 힘을 뺀다","patch":{"to":"foes"},"fine":{"dmg":15}},{"id":"dose_b","name":"집중 투약","sign":"시계","text":"한 적의 힘을 빼고 공격을 끊는다","patch":{"brk":3,"dmg":14},"fine":{"dmg":22}}]'::jsonb),
 ('aid','[{"id":"aid_a","name":"압박 붕대","sign":"방패","text":"상처를 감싸고 방패를 남긴다","patch":{"shield":5},"fine":{"shield":9,"heal":12}},{"id":"aid_b","name":"강장제","sign":"별","text":"체력과 다음 공격의 힘을 채운다","patch":{"boost":3},"fine":{"boost":6,"heal":11}}]'::jsonb),
 ('needle','[{"id":"needle_a","name":"급소침","sign":"별","text":"침 끝으로 적의 틈을 드러낸다","patch":{"mark":1,"dmg":16},"fine":{"dmg":22}},{"id":"needle_b","name":"마취침","sign":"물방울","text":"침을 놓아 적의 힘도 뺀다","patch":{"weak":2,"dmg":12},"fine":{"dmg":19}}]'::jsonb),
 ('ray','[{"id":"ray_a","name":"별무리","sign":"별","text":"모든 적에게 별빛을 비춘다","patch":{"to":"foes","dmg":9},"fine":{"dmg":13}},{"id":"ray_b","name":"별자국","sign":"칼","text":"한 적에게 별 모양 틈을 남긴다","patch":{"mark":1,"dmg":9},"fine":{"dmg":15}}]'::jsonb),
 ('meteor','[{"id":"meteor_a","name":"한 점","sign":"칼","text":"별똥별을 한 적에게 모아 떨군다","patch":{"to":"foe"},"fine":{"hits":5}},{"id":"meteor_b","name":"별가루","sign":"방패","text":"흩어진 별가루로 내 방패를 만든다","patch":{"shield":5},"fine":{"shield":8,"hits":5}}]'::jsonb),
 ('chart','[{"id":"chart_a","name":"길잡이","sign":"별","text":"별빛으로 한 명의 다음 공격을 돕는다","patch":{"to":"ally","boost":2},"fine":{"boost":4,"shield":6}},{"id":"chart_b","name":"밤하늘","sign":"방패","text":"별자리를 펼쳐 모두를 감싼다","patch":{"to":"allies","shield":2},"fine":{"shield":4}}]'::jsonb),
 ('gather','[{"id":"gather_a","name":"별나눔","sign":"별","text":"별을 나눠 모두의 다음 공격을 돕는다","patch":{"to":"allies","boost":2,"shield":4},"fine":{"boost":4,"shield":4}},{"id":"gather_b","name":"별새","sign":"바람","text":"별빛을 모아 별새를 부른다","patch":{"summon":6},"fine":{"summon":10,"boost":6}}]'::jsonb),
 ('pick','[{"id":"pick_a","name":"얼음쐐기","sign":"칼","text":"도끼를 박아 적을 휘청이게 한다","patch":{"brk":1,"dmg":5},"fine":{"dmg":7}},{"id":"pick_b","name":"얼음벽","sign":"방패","text":"도끼질로 얼음을 쌓아 나를 지킨다","patch":{"shield":5,"dmg":5},"fine":{"shield":7,"hits":3}}]'::jsonb),
 ('rope','[{"id":"rope_a","name":"그물","sign":"바람","text":"그물을 던져 모든 적을 붙잡는다","patch":{"to":"foes","brk":2,"dmg":8},"fine":{"dmg":12,"brk":3}},{"id":"rope_b","name":"옭매듭","sign":"별","text":"꽉 조인 밧줄로 틈을 만든다","patch":{"mark":1,"dmg":8},"fine":{"dmg":15}}]'::jsonb),
 ('gale','[{"id":"gale_a","name":"칼바람","sign":"칼","text":"눈보라로 모든 적에게 틈을 낸다","patch":{"mark":1,"dmg":7},"fine":{"dmg":12}},{"id":"gale_b","name":"눈더미","sign":"방패","text":"몰아친 눈을 쌓아 나를 지킨다","patch":{"shield":7,"dmg":7},"fine":{"shield":10,"dmg":11}}]'::jsonb),
 ('hawk','[{"id":"hawk_a","name":"협공","sign":"칼","text":"매를 부르며 한 적을 친다","patch":{"to":"foe","dmg":6},"fine":{"dmg":10,"summon":13}},{"id":"hawk_b","name":"날개막","sign":"방패","text":"매의 날개로 한 명을 감싼다","patch":{"to":"ally","shield":9,"summon":11},"fine":{"shield":13,"summon":14}}]'::jsonb),
 ('pan','[{"id":"pan_a","name":"달군 팬","sign":"불","text":"달군 팬으로 쳐서 불을 붙인다","patch":{"burn":1,"dmg":7},"fine":{"burn":5,"dmg":12}},{"id":"pan_b","name":"팬 방패","sign":"방패","text":"팬으로 친 뒤 반격을 준비한다","patch":{"counter":9,"shield":5,"dmg":10},"fine":{"counter":12,"shield":7,"dmg":13}}]'::jsonb),
 ('flame','[{"id":"flame_a","name":"불기둥","sign":"불","text":"불길을 한 적에게 모아 태운다","patch":{"to":"foe","dmg":19,"burn":10},"fine":{"dmg":26,"burn":14}},{"id":"flame_b","name":"매운 연기","sign":"바람","text":"연기로 모든 적의 힘을 뺀다","patch":{"weak":1,"burn":4,"dmg":4},"fine":{"burn":6,"dmg":7}}]'::jsonb),
 ('meal','[{"id":"meal_a","name":"뜨끈한 죽","sign":"방패","text":"모두의 속을 채우고 방패를 준다","patch":{"heal":9,"shield":4},"fine":{"heal":12,"shield":6}},{"id":"meal_b","name":"힘밥","sign":"별","text":"모두를 먹이고 다음 공격을 돕는다","patch":{"heal":9,"boost":2},"fine":{"heal":12,"boost":3}}]'::jsonb),
 ('sear','[{"id":"sear_a","name":"꼬치구이","sign":"불","text":"한 적을 구워 불씨를 남긴다","patch":{"burn":3,"dmg":17},"fine":{"dmg":27,"burn":6}},{"id":"sear_b","name":"철판구이","sign":"하트","text":"모든 적을 구워 내 체력을 채운다","patch":{"to":"foes","dmg":21,"vs_burn":9},"fine":{"dmg":27,"vs_burn":10}}]'::jsonb)
) v(id,forks)
where m.id=v.id and m.forks is distinct from v.forks;

CREATE OR REPLACE FUNCTION public.hero_rules(r jsonb, loadout jsonb, pow jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
 heroes jsonb:=r->'heroes'; moves jsonb:='{}'; acts jsonb:='{}'; gifts jsonb[]:='{}'; traits jsonb;
 -- 갈래가 있는 기술은 원래 큰 강화만 남겨 두고, 갈래 둘과 각각의 큰 강화를 더한다.
 branches jsonb[]:='{}'; branched text[]:='{}'; branch jsonb;
 m record; a int; h int; e jsonb; p jsonb; g jsonb; fine boolean; t text;
 empty_move jsonb:='{"dmg":0,"hits":1,"brk":0,"burn":0,"mark":0,"weak":0,"vs_burn":0,"heal":0,"shield":0,"boost":0,"energy":0,"cover":0,"big":0}';
begin
 -- 옛 모험의 여섯 명에 출발할 때 고정한 지역 동료만 합친다.
 select heroes||coalesce(jsonb_object_agg(t.id,jsonb_build_object('hp',(t.hp*(pow->t.id->>'hp')::int+50)/100)),'{}')
 into heroes from public.content_hero_people c join public.content_trip_heroes t on t.id=c.hero where loadout ? c.hero;
 for m in select x.*,loadout->x.hero as crew from public.content_hero_moves x where
  loadout->x.hero->'skills' ? x.id or loadout->x.hero->>'special'=x.id or loadout->x.hero->'traits' ? x.id order by x.hero,x.pos loop
  a:=(pow->m.hero->>'atk')::int; h:=(pow->m.hero->>'hp')::int;
  if m.act='trait' then
   traits:=coalesce(heroes->m.hero->'perks','{}')||public.hero_scale(m.effect,a,h);
   heroes:=jsonb_set(heroes,array[m.hero],heroes->m.hero||(m.crew-'learned'-'shards'-'cost'-'hearts')||jsonb_build_object('perks',traits));
   continue;
  end if;
  e:=case when r->'skills' ? m.id then r->'skills'->m.id else empty_move||public.hero_scale(m.effect||
    case when m.act='special' and m.crew->>'level'='5' then m.fine else '{}' end,a,h) end;
  moves:=moves||jsonb_build_object(m.id,e||jsonb_build_object('id',m.id,'who',m.hero,'name',m.name));
  acts:=acts||jsonb_build_object(m.id,case when m.act='special' then 'skill' else m.act end);
  if pow->>'forks'='1' and m.forks is not null then
   branched:=array_append(branched,m.id);
   for branch in select value from jsonb_array_elements(m.forks) loop
    foreach fine in array array[false,true] loop
     p:=branch->'patch';
     if fine then p:=p||(branch->'fine'); end if;
     branches:=array_append(branches,jsonb_build_object(
      'id',case when fine then 'r_' else 'u_' end||(branch->>'id'),
      'fork',branch->>'id','sign',branch->>'sign','who',m.hero,'skill',m.id,
      'name',branch->>'name','text',branch->>'text','fine',fine,'patch',public.hero_scale(p,a,h)));
    end loop;
   end loop;
  end if;
  if m.normal is null then continue; end if;
  foreach fine in array array[false,true] loop
   if not fine and m.id=any(branched) then continue; end if;
   p:=public.hero_scale(case when fine then m.fine else m.normal end,a,h);
   select string_agg(case key when 'counter' then '반격' when 'boost' then '다음 공격' when 'shield' then '방패'
    when 'heal' then '회복' when 'burn' then '불' when 'summon' then '부르기' else '피해' end||' '||value,', ' order by key)
    into t from jsonb_each_text(p);
   gifts:=array_append(gifts,jsonb_build_object('id',case when fine then 'r_' else 'u_' end||m.id,
    'who',m.hero,'name',m.name,'skill',m.id,'text',t,'fine',fine,'patch',p));
  end loop;
 end loop;
 select coalesce(jsonb_agg(x.v order by x.i),'[]') into g from jsonb_array_elements(r->'gifts') with ordinality x(v,i)
 where x.v->>'skill' is null or (moves ? (x.v->>'skill')
  and (x.v->>'skill'<>all(branched) or (x.v->>'fine')::boolean));
 return r||jsonb_build_object('heroes',heroes,
   'crew',(select jsonb_agg(t.id order by t.sort) from public.content_trip_heroes t where t.id<>'me' and loadout ? t.id),
   'skills',moves,'acts',acts,'gifts',g||to_jsonb(gifts)||to_jsonb(branches));
end $function$;

CREATE OR REPLACE FUNCTION public.hero_offer(p player_runs, n integer, fine integer, pool text)
 RETURNS text[]
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 r jsonb:=public.run_rules(p.pow,p.land,null);
 got text[]:='{}'; strong boolean; k int;
 crew text[]:=array['me']||p.party;
 candidate jsonb; owners text[]:='{}'; held jsonb:='{}';
 burn boolean; mark boolean;
begin
 select bool_or((v->>'burn')::int>0),bool_or((v->>'mark')::int>0) into burn,mark
 from jsonb_each(r->'skills') s(id,v) where v->>'who'=any(crew);
 if p.pow->>'forks'='1' then
  -- 가방은 기술마다 하나. 기존 u_/r_ 규약을 따라 run_give가 큰 강화로 바꿔 넣는다.
  select coalesce(jsonb_object_agg(x->>'skill',x),'{}') into held
   from jsonb_array_elements(r->'gifts') x where x->>'skill' is not null and x->>'id'=any(p.bag);
  foreach strong in array array[true,false] loop
   k:=case when strong then least(n,fine) else n end;
   if cardinality(got)>=k then continue; end if;
   for candidate in
    select g from jsonb_array_elements(r->'gifts') g
    where coalesce((g->>'fine')::boolean,false)=strong and g->>'id'<>all(p.bag)
     and (g->>'who' is null or g->>'who'=any(crew))
     and (g->>'skill' is not null or burn or not g->'patch' ? 'burn') and (mark or not g->'patch' ? 'mark_pct')
     and case
      when g->>'skill' is null then strong or not exists (
       select 1 from public.content_run_gifts b where b.base=g->>'id' and b.id=any(p.bag||got))
      when strong then (g->>'fork') is not distinct from (held->(g->>'skill')->>'fork')
      else not (held ? (g->>'skill'))
     end
    order by (pool='any' or (pool='skill')=(g->>'skill' is not null)) desc,random()
   loop
    if cardinality(got)=2 and owners[1]=owners[2] and owners[1]=candidate->>'who' then continue; end if;
    got:=array_append(got,candidate->>'id');
    owners:=array_append(owners,candidate->>'who');
    if strong and candidate->>'skill' is not null then
     held:=held||jsonb_build_object(candidate->>'skill',candidate);
    end if;
    exit when cardinality(got)>=k;
   end loop;
  end loop;
  return got;
 end if;
 foreach strong in array array[true,false] loop
  k:=case when strong then least(n,fine) else n-cardinality(got) end;
  got:=got||array(select g->>'id' from jsonb_array_elements(r->'gifts') g
    where coalesce((g->>'fine')::boolean,false)=strong and g->>'id'<>all(p.bag)
    and (g->>'who' is null or g->>'who'=any(crew))
    and (g->>'skill' is not null or burn or not g->'patch' ? 'burn') and (mark or not g->'patch' ? 'mark_pct')
    and (strong or not exists(select 1 from public.content_run_gifts b where b.base=g->>'id' and b.id=any(p.bag||got))
      and not (g->>'skill' is not null and 'r_'||(g->>'skill')=any(p.bag||got)))
    order by (pool='any' or (pool='skill')=(g->>'skill' is not null)) desc,random() limit greatest(0,k));
 end loop;
 return got;
end $function$;

CREATE OR REPLACE FUNCTION public.run_fit(p player_runs, fresh boolean)
 RETURNS player_runs
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  r jsonb;
  id text;
  top integer;
  was jsonb;
  more integer;
  fit jsonb := '{}';
begin
  if fresh then p.pow := case when p.pow ? 'loadout' then public.gear_pow(public.hero_pow(p.player,p.pow->'loadout'))
    -- 첫 계산 전에는 loadout과 도시락만 있다. 다음 방부터는 처음의 선택을 보존한다.
    || case when p.pow->>'forks'='1' or (not (p.pow ? 'me') and public.run_setting('forks',0)=1)
            then '{"forks":1}'::jsonb else '{}' end
    || case when p.pow ? 'lunch' then jsonb_build_object('lunch',p.pow->'lunch') else '{}' end else public.plain_pow(p.player) end; end if;
  r := public.run_rules(p.pow, p.land, null);
  select coalesce(sum((g -> 'patch' ->> 'max_hp')::integer), 0) into more from jsonb_array_elements(r -> 'gifts') g where g ->> 'skill' is null and g ->> 'id' = any (p.bag);
  foreach id in array array['me'] || p.party loop
    top := (r -> 'heroes' -> id ->> 'hp')::integer + more;
    was := p.hp -> id;
    fit := fit || jsonb_build_object(id, jsonb_build_object('max', top, 'hp',
      case when was is null then top else least(top, greatest(1, (was ->> 'hp')::integer + top - (was ->> 'max')::integer)) end)
      || case when (was ->> 'poison')::integer > 0 then jsonb_build_object('poison', was -> 'poison') else '{}'::jsonb end);
  end loop;
  p.hp := fit;
  return p;
end;
$function$;

-- 출발 전 기술 목록에는 판 안에서만 쓰는 갈래를 보내지 않는다.
CREATE OR REPLACE FUNCTION public.hero_open()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid:=public.run_me();
 roster jsonb;
 legacy jsonb:=public.trip_rules()->'skills';
begin
 perform public.people_sync(uid);
 roster:=public.hero_list(uid);
 return jsonb_build_object('roster',roster,
 'lands',(select jsonb_object_agg(h.region,h.might) from public.content_hero_floors h
   join public.content_plain_regions g on g.id=h.region and g.enabled and g.run where h.floor=1), 'ranks',(select jsonb_agg(g order by grade) from public.content_hero_ranks g),
 'moves',(select jsonb_object_agg(m.id,(to_jsonb(m)-'forks')||case when legacy ? m.id then jsonb_build_object('effect',legacy->m.id,
 'normal',(select patch from public.content_trip_gifts where skill=m.id),'fine',(select patch from public.content_run_gifts where skill=m.id)) else '{}' end)
 from public.content_hero_moves m where roster ? m.hero))
 || case when public.run_setting('people',0)=1 then jsonb_build_object('draw',public.people_invites(uid)) else '{}'::jsonb end;
end;
$function$;
