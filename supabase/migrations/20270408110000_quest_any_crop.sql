-- 마을 부탁도 칭찬이나 비난을 받은 작물을 함께 센다. 건넬 때는 비난, 일반, 칭찬 차례로 쓴다(요리와 같음).
-- 빼는 함수 quest_crop_take는 20270408100000에 있다. 없으면 여기서 멈춘다.
select 'public.quest_crop_take(uuid,text,integer)'::regprocedure;
do $patch$
declare id regprocedure:='public.quest_goals(public.player_quests)'::regprocedure; src text; def text;
begin
 select prosrc,pg_get_functiondef(oid) into strict src,def from pg_proc where oid=id;
 if md5(src)='50e3c79547d0900f6aecb2b4111ec97d' then return; end if;
 if md5(src)<>'0d1563e9c3cb6d1943edf8a37ebf73e0' then raise exception 'unexpected body: %',id; end if;
 def:=replace(def,$old$(select count from public.farm_stock where player=p.player and crop=item_id and kind='normal')$old$,$new$(select sum(count)::int from public.farm_stock where player=p.player and crop=item_id and kind in ('blame','normal','praise'))$new$);
 execute def;
 if (select md5(prosrc) from pg_proc where oid=id)<>'50e3c79547d0900f6aecb2b4111ec97d' then raise exception 'patch failed: %',id; end if;
end $patch$;
do $patch$
declare id regprocedure:='public.quest_next(text,jsonb)'::regprocedure; src text; def text;
begin
 select prosrc,pg_get_functiondef(oid) into strict src,def from pg_proc where oid=id;
 if md5(src)='8ca1d687144c92dac225d28f89422793' then return; end if;
 if md5(src)<>'6b22c3d5d335fbad39f78b7e2b783bac' then raise exception 'unexpected body: %',id; end if;
 def:=replace(def,$old$        when 'crop','stash' then
$old$,$new$        when 'crop' then change:=public.quest_crop_take(me,item_id,amount);
        when 'stash' then
$new$);
 execute def;
 if (select md5(prosrc) from pg_proc where oid=id)<>'8ca1d687144c92dac225d28f89422793' then raise exception 'patch failed: %',id; end if;
end $patch$;
