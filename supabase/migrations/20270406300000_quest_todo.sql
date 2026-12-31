-- 하는 중인 부탁에 지금 단계의 할 일 한 줄(todo)을 더한다. 다른 칸과 권한은 그대로다. 함수가 예상과 다르면 멈춘다. 두 번 돌려도 같다.
do $guard$
begin
 if md5(replace(pg_get_functiondef('public.quest_book'::regproc),chr(13),'')) not in ('cbb23de4fb6d5e1b6685b560140565c0','b756c9e6699b1b255950ba193e56b189') then
  raise exception 'quest_book이 예상과 다르다';
 end if;
 execute replace($quest_book$CREATE OR REPLACE FUNCTION public.quest_book()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid:=auth.uid(); row_data record; goals jsonb; ready boolean; entry jsonb; active jsonb:='[]'; finished jsonb:='[]';
  marks jsonb:='{}'; person text; room int;
begin
  if me is null or not public.quest_enabled() then return null; end if;
  -- 새 부탁의 머리 위 표시는 오늘 더 받을 수 있는 수의 두 배까지만 둔다. 마을이 표시로 덮이지 않게.
  select 2*greatest(0,2-count(*)) into room from public.player_quests where player=me and offered_at>=date_trunc('day',now(),'Asia/Seoul');
  for row_data in
    select distinct on (p.quest_id,p.done_at is null) p as attempt,q.title,q."cast",s.who
    from public.player_quests p join public.content_quests q on q.id=p.quest_id
    left join public.content_quest_steps s on s.quest_id=p.quest_id and s.seq=p.step+1
    where p.player=me and p.step>0 and p.quit_at is null and q.enabled and public.quest_valid(q.id) and public.quest_visible(me,q."cast")
    order by p.quest_id,p.done_at is null,p.offered_at desc
  loop
    goals:=public.quest_goals(row_data.attempt);
    ready:=public.quest_ready(goals);
    entry:=jsonb_build_object('id',(row_data.attempt).quest_id,'title',row_data.title,'todo',(select nullif(t.title,'') from public.content_quest_steps t
        where t.quest_id=(row_data.attempt).quest_id and t.seq=(row_data.attempt).step and (row_data.attempt).done_at is null),'cast',public.quest_cast(row_data."cast"),
      'next',row_data.who,'ready',ready,'goals',goals,'story',(select jsonb_agg(story order by seq) from public.content_quest_steps
        where quest_id=(row_data.attempt).quest_id and seq<=(row_data.attempt).step));
    if (row_data.attempt).done_at is not null then finished:=finished||entry;
    else
      active:=active||entry;
      if ready then marks:=marks||jsonb_build_object(row_data.who,public.npc_maps(row_data.who)); end if;
    end if;
  end loop;
  for row_data in select * from public.quest_offers(me) loop
    person:=row_data.starter;
    if exists(
      select from public.player_quests a where a.player=me and a.quest_id=row_data.id
        and a.step=0 and a.ticket is not null and a.quit_at is null
        and a.offered_at>=date_trunc('day',now(),'Asia/Seoul')
    ) then marks:=marks||jsonb_build_object(person,public.npc_maps(person));
    elsif room>0 and 'talk'=any(row_data.cue) then
      marks:=marks||jsonb_build_object(person,public.npc_maps(person)); room:=room-1;
    end if;
  end loop;
  -- returns와 hello는 새로고침하기 전의 예전 화면이 읽는 칸이라 빈 값으로 남긴다.
  return jsonb_build_object('active',active,'done',finished,'marks',marks,'returns',false,'hello','[]'::jsonb);
end;
$function$
$quest_book$,chr(13),'');
end $guard$;
