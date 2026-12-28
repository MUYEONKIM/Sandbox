-- 원래 맵 말고도 말을 걸 수 있는 맵(2026-12-28 시작마을 원정대 야영지).
-- content_npcs.maps는 그대로 둔다. 오늘의 부탁(favor_today)은 maps에 plains가 있는 사람을 아직 아무도 만나지 않은 사람에게 보내므로, 야영지 동료를 maps에 넣으면
-- 찾아갈 수 없는 부탁이 생긴다. 대화 장면의 장소 이름(ai_talk_scene)도 maps를 읽는다.
-- npc_maps()를 부르는 함수(npc_talk, npc_gift, favor_give, heart_scene_ready, mate_start, ai_talk_gate, ai_talk_recall)는 고치지 않는다.
-- 사람을 더할 때는 아래 update의 목록에 id를 넣은 새 SQL 한 줄이면 된다. 두 번 실행해도 같다.

alter table public.content_npcs add column if not exists talk_maps text[] not null default '{}';
comment on column public.content_npcs.talk_maps is '원래 자리(maps) 말고 말을 걸 수 있는 맵. 부탁을 맡길 사람을 고를 때는 보지 않는다';

create or replace function public.npc_maps(npc text)
 returns text[]
 language sql
 stable
 set search_path to ''
as $function$
  select n.maps || n.talk_maps from public.content_npcs n where n.id = $1 and n.enabled;
$function$;

update public.content_npcs set talk_maps = array['plains']
  where id in ('barista', 'smith', 'doctor', 'explorer', 'stargazer', 'chef') and talk_maps <> array['plains'];
