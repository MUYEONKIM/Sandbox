-- 접속하면 가끔 NPC가 먼저 말을 건다(2026-12-29 사용자 "가끔식 접속하면 npc가 먼저 말 건 화면이 나오도록한다").
-- 서버가 누가 무슨 말을 할지 정한다. 만난 적 있는 사람만, 그 사람이 있을 수 있는 맵에서. 내 방과 농장에는 안면이 트인 사람이 들른다.
-- 두 번 실행해도 같다. 플레이어의 것은 건드리지 않는다.
begin;

create table if not exists public.content_hello_lines (
  id text primary key,
  tone text,
  npc text,
  slot text not null check (slot in ('any', 'morning', 'day', 'evening', 'night', 'winter', 'away', 'visit')),
  min_stage integer not null default 0,
  romance boolean not null default false,
  text text not null,
  more text,
  weight integer not null default 1 check (weight > 0),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  check ((tone is null) <> (npc is null))
);
create table if not exists public.player_hellos (
  player uuid primary key references public.profiles (id) on delete cascade,
  npc text not null,
  map text not null,
  at timestamptz not null default now(),
  said text[] not null default '{}'
);
alter table public.content_hello_lines enable row level security;
alter table public.player_hellos enable row level security;
revoke all on public.content_hello_lines, public.player_hellos from anon, authenticated;

insert into public.content_settings (key, value, min_value, max_value, note) values
  ('hello.on', 1, 0, 1, '접속하면 가끔 NPC가 먼저 말을 건다(1 켬, 0 끔)'),
  ('hello.rate', 35, 0, 100, '접속했을 때 말을 걸 가능성(%). 아직 한 번도 없던 사람은 늘'),
  ('hello.gap_hours', 6, 0, 720, '한 번 말을 건 뒤 다시 걸기까지(시간)'),
  ('hello.stay_min', 20, 1, 240, '내 방과 농장에 들른 사람과 이야기할 수 있는 시간(분)')
on conflict (key) do nothing;

insert into public.content_hello_lines (id, tone, slot, min_stage, romance, text, more) values
  ('yo.any.1', 'yo', 'any', 0, false, '아, 왔네요. 멀리서 보고 맞나 했어요.', '반가워서 먼저 불렀어요.'),
  ('yo.any.2', 'yo', 'any', 0, false, '마침 잘 만났어요. 잠깐 쉬려던 참이었거든요.', '같이 서 있다 가요.'),
  ('yo.any.3', 'yo', 'any', 0, false, '저 여기 있어요. 그냥 지나칠 뻔했죠.', '얼굴 봐서 좋네요.'),
  ('yo.any.4', 'yo', 'any', 1, false, '오늘은 왠지 만날 것 같았어요.', '정말 왔네요.'),
  ('yo.any.5', 'yo', 'any', 2, false, '아까부터 할 이야기가 있었는데, 막상 보니까 다 잊어버렸어요.', '생각나면 말할게요. 옆에 좀 있어요.'),
  ('yo.any.6', 'yo', 'any', 3, false, '발소리만 듣고 알았어요.', '이제 돌아보기 전에도 알겠더라고요.'),
  ('yo.morning.1', 'yo', 'morning', 0, false, '좋은 아침이에요. 일찍 나왔네요.', '이 시간 공기가 제일 좋아요.'),
  ('yo.morning.2', 'yo', 'morning', 1, false, '아침부터 보니까 하루가 잘 풀릴 것 같아요.', null),
  ('yo.day.1', 'yo', 'day', 0, false, '점심은 챙겨 먹고 다녀요. 바쁘면 자꾸 거르게 되잖아요.', null),
  ('yo.day.2', 'yo', 'day', 1, false, '햇볕이 좋아서 나와 있었어요. 여기 서 봐요, 따뜻해요.', null),
  ('yo.evening.1', 'yo', 'evening', 0, false, '저녁이네요. 오늘 하루도 고생했어요.', null),
  ('yo.evening.2', 'yo', 'evening', 1, false, '해 지는 거 보고 있었어요. 혼자 보기 아까웠는데 마침 왔네요.', null),
  ('yo.night.1', 'yo', 'night', 0, false, '늦은 시간인데 아직 안 잤네요. 저도 그래요.', '밤에는 목소리를 좀 낮춰야겠어요.'),
  ('yo.night.2', 'yo', 'night', 2, false, '밤에 혼자 다니면 신경 쓰여요. 조금만 같이 걸어요.', null),
  ('yo.winter.1', 'yo', 'winter', 0, false, '손이 차갑죠. 이쪽으로 와요, 여기가 바람이 덜 들어요.', null),
  ('yo.winter.2', 'yo', 'winter', 1, false, '따뜻하게 입고 다녀요. 겨울이 생각보다 길어요.', null),
  ('yo.away.1', 'yo', 'away', 0, false, '오랜만이에요. 며칠 안 보여서 어디 갔나 했어요.', '별일 없어 보여서 다행이에요.'),
  ('yo.away.2', 'yo', 'away', 2, false, '왔네요. 이쪽 지날 때마다 한 번씩 찾아봤어요.', '오늘은 찾았네요.'),
  ('yo.visit.1', 'yo', 'visit', 1, false, '지나가다가 불이 켜져 있어서 들렀어요.', '금방 갈게요. 얼굴만 보려고요.'),
  ('yo.visit.2', 'yo', 'visit', 2, false, '계속 안 나오길래 제가 왔어요.', '여기 이렇게 해 놓고 지내는구나.'),
  ('yo.love.1', 'yo', 'any', 3, true, '사실 조금 전부터 기다렸어요.', '우연인 척하려고 했는데, 잘 안 되네요.'),
  ('yo.love.2', 'yo', 'evening', 3, true, '오늘 못 보는 줄 알았어요.', '이제 됐어요. 하루가 끝나기 전에 봤으니까.'),
  ('yo.love.3', 'yo', 'away', 3, true, '보고 싶었어요.', '말하고 나니까 부끄럽네요. 못 들은 걸로 해도 돼요.'),
  ('yo.love.4', 'yo', 'visit', 3, true, '핑계를 하나 만들어 오려고 했는데, 그냥 왔어요.', '보고 싶어서요.'),
  ('sida.any.1', 'sida', 'any', 0, false, '오셨습니까. 마침 이쪽을 보고 있었습니다.', null),
  ('sida.any.2', 'sida', 'any', 0, false, '바쁘지 않으시면 잠시 서 계시지요. 저도 숨을 돌리던 참입니다.', null),
  ('sida.any.3', 'sida', 'any', 1, false, '먼저 인사드리고 싶었습니다. 늘 먼저 와 주셔서.', null),
  ('sida.any.4', 'sida', 'any', 2, false, '멀리서도 알아보겠더군요. 걸음이 눈에 익었습니다.', null),
  ('sida.any.5', 'sida', 'any', 3, false, '요즘은 하루에 한 번쯤 이쪽을 돌아보게 됩니다.', '오셨나 하고 말입니다.'),
  ('sida.morning.1', 'sida', 'morning', 0, false, '좋은 아침입니다. 오늘은 저보다 이르시군요.', null),
  ('sida.day.1', 'sida', 'day', 0, false, '볕이 좋습니다. 이런 날은 서두르지 않아도 되겠습니다.', null),
  ('sida.evening.1', 'sida', 'evening', 0, false, '하루가 저물었군요. 오늘도 수고하셨습니다.', null),
  ('sida.night.1', 'sida', 'night', 0, false, '늦은 시간입니다. 너무 오래 깨어 계시지는 마십시오.', '저도 곧 들어가려 합니다.'),
  ('sida.winter.1', 'sida', 'winter', 0, false, '바람이 찹니다. 이쪽이 조금 낫습니다.', null),
  ('sida.winter.2', 'sida', 'winter', 1, false, '옷을 단단히 입으셨군요. 그러면 됐습니다.', null),
  ('sida.away.1', 'sida', 'away', 0, false, '며칠 뵙지 못했습니다. 무탈하신 듯해 마음이 놓입니다.', null),
  ('sida.away.2', 'sida', 'away', 2, false, '오랜만입니다. 자리가 빈 것처럼 느껴지더군요.', null),
  ('sida.visit.1', 'sida', 'visit', 1, false, '근처를 지나다 들렀습니다. 오래 있지는 않겠습니다.', null),
  ('sida.visit.2', 'sida', 'visit', 2, false, '한동안 안 나오시기에 와 봤습니다.', '잘 지내고 계셨군요. 그럼 됐습니다.'),
  ('sida.love.1', 'sida', 'any', 3, true, '말을 걸까 말까 하다가, 걸기로 했습니다.', '오늘은 그러고 싶었습니다.'),
  ('sida.love.2', 'sida', 'away', 3, true, '기다렸습니다. 이런 말은 익숙하지 않습니다만.', '정말입니다.'),
  ('sida.love.3', 'sida', 'visit', 3, true, '볼일은 없습니다. 뵙고 싶어서 왔습니다.', null),
  ('plain.any.1', 'plain', 'any', 0, false, '어, 왔네. 마침 심심하던 참이야.', null),
  ('plain.any.2', 'plain', 'any', 1, false, '여기야, 여기. 불러도 모르고 지나갈 뻔했잖아.', null),
  ('plain.any.3', 'plain', 'any', 2, false, '너 보이길래 하던 거 놓고 왔어. 급한 일도 아니었거든.', null),
  ('plain.morning.1', 'plain', 'morning', 0, false, '일찍 일어났네. 아침에 만나니까 좋다.', null),
  ('plain.evening.1', 'plain', 'evening', 0, false, '저녁이다. 오늘 하루 애썼어.', null),
  ('plain.night.1', 'plain', 'night', 0, false, '안 자고 뭐 해. 하긴, 나도 안 자고 있지.', null),
  ('plain.winter.1', 'plain', 'winter', 0, false, '춥지. 이리 와, 여기 서면 좀 나아.', null),
  ('plain.away.1', 'plain', 'away', 0, false, '오랜만이다. 안 보이니까 허전하더라.', null),
  ('plain.visit.1', 'plain', 'visit', 1, false, '지나가다 들렀어. 앉지는 않을게, 금방 가.', null),
  ('hage.any.1', 'hage', 'any', 0, false, '왔구먼. 저쪽에서 오는 걸 보고 있었네.', null),
  ('hage.any.2', 'hage', 'any', 1, false, '잠깐 서게. 같이 바람이나 쐬지.', null),
  ('hage.morning.1', 'hage', 'morning', 0, false, '일찍 나왔구먼. 부지런한 건 좋은 일이지.', null),
  ('hage.evening.1', 'hage', 'evening', 0, false, '하루가 다 갔네. 애썼네.', null),
  ('hage.night.1', 'hage', 'night', 0, false, '밤이 깊었네. 나야 잠이 없어서 이러고 있지만.', null),
  ('hage.winter.1', 'hage', 'winter', 0, false, '날이 차네. 목도리라도 두르고 다니게.', null),
  ('hage.away.1', 'hage', 'away', 0, false, '오랜만이구먼. 잘 지낸 얼굴이라 다행이네.', null),
  ('hage.visit.1', 'hage', 'visit', 1, false, '지나던 길에 들렀네. 문이 열려 있기에.', null)
on conflict (id) do nothing;

-- 접속한 뒤 화면이 한가해졌을 때 한 번 부른다. 말을 걸 사람이 없거나 차례가 아니면 null
create or replace function public.npc_hello()
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare
  me uuid := auth.uid();
  here text;
  last public.player_hellos%rowtype;
  visit boolean;
  who record;
  l record;
  h integer := extract(hour from now() at time zone 'Asia/Seoul');
  m integer := extract(month from now() at time zone 'Asia/Seoul');
  now_slot text;
  setting jsonb;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select jsonb_object_agg(s.key, s.value) into setting from public.content_settings s where s.key like 'hello.%' and s.enabled;
  if coalesce((setting ->> 'hello.on')::numeric, 0) < 1 then
    return null;
  end if;
  select p.map into here from public.profiles p where p.id = me for update;
  select * into last from public.player_hellos x where x.player = me;
  if last.player is not null and (last.at > now() - make_interval(mins => (coalesce((setting ->> 'hello.gap_hours')::numeric, 6) * 60)::integer)
      or random() * 100 >= coalesce((setting ->> 'hello.rate')::numeric, 35)) then
    return null;
  end if;
  -- 누구와 다니는 중이면 그 사람이 곁에 있다
  if here is null or exists (select 1 from public.player_mates x where x.player = me) then
    return null;
  end if;
  visit := here = 'farm' or here ~ '^villa[0-9]+$' or here ~ '^tower([2-9]|[1-9][0-9])$';
  -- 만난 적 있는 사람 가운데서. 가까울수록 자주, 지난번 사람은 나중에. 그 맵에 있을 수 있는 사람이 먼저이고 방과 농장에는 안면이 트인 사람이 들른다
  select n.id, n.name, n.romance, t.tone, public.npc_stage(a.points) as stage, a.last_day, here = any (public.npc_maps(n.id)) as near into who
  from public.npc_affinity a join public.content_npcs n on n.id = a.npc and n.enabled join public.content_mate_people t on t.npc = n.id
  where a.player = me and (here = any (public.npc_maps(n.id)) or (visit and n.kind = 'resident' and public.npc_stage(a.points) >= 1))
  order by (n.id is not distinct from last.npc), -ln(1.0 - random()) / power(1 + public.npc_stage(a.points), 2) limit 1;
  if not found then
    return null;
  end if;
  now_slot := case when h between 5 and 10 then 'morning' when h between 11 and 16 then 'day' when h between 17 and 20 then 'evening' else 'night' end;
  select c.id, c.text, c.more into l from public.content_hello_lines c
  where c.enabled and (c.npc = who.id or c.tone = who.tone) and c.min_stage <= who.stage and (who.romance or not c.romance)
    and case when not who.near then c.slot = 'visit'
      when c.slot = 'away' then who.last_day <= (now() at time zone 'Asia/Seoul')::date - 3
      when c.slot = 'winter' then m in (12, 1, 2)
      else c.slot in ('any', now_slot) end
  order by (c.id = any (coalesce(last.said, '{}'))), -ln(1.0 - random()) / (c.weight * case when c.slot = 'away' then 6 when c.npc is not null or c.romance then 3 else 1 end * (1 + c.min_stage)) limit 1;
  if not found then
    return null;
  end if;
  insert into public.player_hellos as x (player, npc, map, said) values (me, who.id, here, array[l.id])
    on conflict (player) do update set npc = excluded.npc, map = excluded.map, at = now(), said = (array[l.id] || x.said)[1:12];
  return jsonb_build_object('npc', who.id, 'name', who.name, 'visit', not who.near, 'lines', jsonb_build_array(l.text) || case when l.more is null then '[]'::jsonb else jsonb_build_array(l.more) end);
end;
$function$;

-- 이야기할 수 있는 자리: 같이 다니는 사람, 그리고 방금 내게 들른 사람(그 맵에서, 정한 시간 동안)
create or replace function public.mate_with(who uuid, target_npc text)
returns boolean language sql stable security definer set search_path to '' as $function$
  select exists (select 1 from public.player_mates m where m.player = who and m.npc = target_npc)
    or exists (select 1 from public.player_hellos h join public.profiles p on p.id = h.player and p.map = h.map
      where h.player = who and h.npc = target_npc
        and h.at > now() - make_interval(mins => coalesce((select s.value from public.content_settings s where s.key = 'hello.stay_min' and s.enabled), 20)::integer));
$function$;

revoke all on function public.npc_hello() from public, anon;
grant execute on function public.npc_hello() to authenticated;
revoke all on function public.mate_with(uuid, text) from public, anon, authenticated;

commit;
