-- NPC AI 대화를 [계속] 없이 이어지게(2026-12-20, 코드 세션 37).
-- 사용자 "npc대화하기에서 내가 계속 버튼을 눌러야, ai가 다시 질문하고 선택지 3개 나오는게 뭔가 자연스럽지 않은 느낌인데 추천하는 방법이 있어?"에 PM이 다섯 가지를 권하자 "추천대로 바꿔".
--
-- 하는 일(20261218100000_ai_talk.sql 위에 얹음. 표와 화면 권한, 하루 한도, 친밀도 점수 함수 ai_talk_pick은 그대로):
--   1. 한 이야기를 두세 턴 잇는다. 턴 계획(player_ai_turns.plan)에 thread {step 이 이야기의 몇째 턴, len 몇 턴까지, after 바로 앞에 나눈 말의 id}를 적는다.
--      - 이어지는 턴: 앞 턴 theme 그대로, 효과 구성은 지금처럼 content_ai_patterns로 서버가 정하고, 화제(topic)는 비운다(플레이어가 방금 한 말에서 이어지게.
--        NPC마다 한 theme의 화제가 적어 두세 턴을 채우면 같은 화제가 되풀이된다). 말의 꼴은 보태기·받기·묻기 가운데 하나
--        (무게는 ai.opening_daily·ai.opening_opinion·ai.opening_question. 주변 관찰은 빼 하늘빛 이야기가 끼지 않게).
--      - 이야기가 끝나면 다른 theme으로 새 화제 턴. 창을 새로 연 첫 턴도 새 화제. 직접 말한 뒤에는 이야기 길이가 찼어도 그 말에 한 번 더 잇는다.
--      - content_settings ai.thread_min(2)·ai.thread_max(3). 둘 다 1이면 예전처럼 턴마다 새 화제.
--   2. content_ai_texts에 flow 줄 하나(이어가기·화제 바꾸기 쓰는 법). world·rules·format 글은 건드리지 않는다.
--      이어지는 턴의 입력에는 지금 이야기(story)와 고르지 않은 앞 선택지(old_choices)를 따로 준다. 딴 이야기로 건너뛰거나 같은 선택지가 되풀이되지 않게.
--   3. 다음 턴을 미리 만드는 동안 플레이어가 글을 써서 보내면 글이 먼저다: 만들던 턴은 버리고(passed, fail_reason 'say', npc_line 없음) 바로 대답을 만든다.
--      버린 턴은 사람 대화 수에는 세지 않고 서버 호출 수에는 센다(화면에 나오지 않았고, Claude는 불렀으므로).
--   4. 다른 NPC의 턴을 만드는 중이어도 이 NPC와 이야기할 수 있다(창을 닫고 바로 다른 NPC에게 갔을 때 기다리지 않게). 한 사람에 함께 만드는 턴은 둘까지.
--   5. 창을 닫았다 다시 열어 미리 만든 턴이 나올 때, 바로 앞에 나눈 말(before: NPC 말, 내 말, 대답)을 함께 준다. 이미 본 글뿐이다.
-- 지금 배포된 화면과 함께 돌아도 된다: 화면이 보내는 것과 받는 모양이 같고(before는 모르면 안 씀), Edge Function ai-talk도 그대로 쓴다.
--   이 SQL을 넣고 화면을 배포하기 전에는 [계속]을 눌렀을 때 새 화제 대신 이어지는 말이 나온다.
-- 다시 실행해도 된다(값은 on conflict do nothing이라 Studio에서 고친 글과 숫자를 덮지 않음, 함수는 create or replace).
--
-- ⚠ 되돌리기: 이어 가기만 끄려면  update public.content_settings set value = 1 where key in ('ai.thread_min', 'ai.thread_max');
--   모두 되돌리려면 20261218100000_ai_talk.sql을 다시 실행하고(함수 ai_talk_plan·room·begin·ai_say_begin이 예전 것으로 돌아감)
--   drop function public.ai_talk_thread(uuid, text, integer, date, boolean, jsonb), public.ai_talk_before(public.player_ai_turns), public.ai_talk_busy(uuid, text, boolean);
--   delete from public.content_ai_texts where key = 'flow'; delete from public.content_settings where key in ('ai.thread_min', 'ai.thread_max');

-- ───────── 1. 값과 글 ─────────
insert into public.content_settings (key, value, min_value, max_value, note) values
  ('ai.thread_min', 2, 1, 10, 'NPC AI 대화 한 이야기를 잇는 선택지 턴 수의 아래. 이 수와 ai.thread_max 사이에서 이야기마다 하나를 고름. 둘 다 1이면 턴마다 새 화제'),
  ('ai.thread_max', 3, 1, 10, 'NPC AI 대화 한 이야기를 잇는 선택지 턴 수의 위')
on conflict (key) do nothing;

alter table public.content_ai_texts drop constraint if exists content_ai_texts_key_check;
alter table public.content_ai_texts add constraint content_ai_texts_key_check check (key in ('world', 'rules', 'flow', 'format'));
comment on table public.content_ai_texts is 'NPC AI 대화 프롬프트 글 넷(world 세계 설명, rules 쓰기 규칙, flow 이어지는 대화 쓰는 법, format 출력 형식). 켜진 줄을 sort 차례로 빈 줄 하나를 두고 이어 Claude의 첫 system 글로 보냅니다(24명 같음, 캐시됨). format의 {npc_line_chars}·{choice_chars}·{reply_chars}·{say_reply_chars}는 content_settings의 ai.npc_line_chars·ai.choice_chars·ai.reply_chars·ai.say_reply_chars로 바뀝니다. 고치면 version이 1 오르고 다음 턴부터 씁니다.';
comment on column public.player_ai_turns.plan is '서버가 고른 계획: theme, opening_style, pattern, choice_count, slots(slot·effect·topic_id·topic. 이어지는 턴은 topic이 없음), thread(step 이 이야기의 몇째 턴, len 몇 턴까지, after 바로 앞에 나눈 말의 id: turn 또는 say), flow(이어가기·화제 바꾸기, 창의 첫 턴은 없음)';
comment on column public.player_ai_turns.fixed_line is '이 턴 바로 위에 보이는 NPC 말(창의 첫 턴은 고정 대사, 이어지는 턴은 앞 턴의 대답). NPC 말에 같은 문장이 있으면 뺍니다.';

-- 같은 sort 3인 format보다 key 차례로 앞에 온다
insert into public.content_ai_texts (key, text, sort) values
  ('flow', E'[mode가 "선택지"이고 입력에 flow가 있을 때]\n대화창에는 지난 말이 그대로 남아 있다. npc_line은 바로 앞 reply를 한 NPC가 잠깐 뒤에 이어서 하는 말이고, 그 바로 아래에 붙는다. 인사하지 않는다. 아래는 위 "선택지" 규칙 1번을 대신하고, 나머지 번호는 그대로 지킨다.\n\nflow가 "이어가기"일 때:\n1. story가 지금 나누는 이야기이고, recent_turns는 그 전에 끝난 이야기다. npc_line은 story의 마지막에서 플레이어가 한 말(player_line이나 player_said)과 그 reply에 나온 소재로 말한다. recent_turns의 이야기로 돌아가거나 NPC가 늘 하는 이야기로 건너뛰지 않는다. 자리 이야기를 하던 중이면 자리 이야기를, 매운맛 이야기를 하던 중이면 매운맛 이야기를 한다.\n2. opening_style에 맞춘다.\n- "보태기": reply에 까닭, 평소 습관, 떠오른 생각 가운데 하나를 더한다.\n- "받기": 플레이어가 한 말을 두고 NPC의 생각이나 느낌을 말한다.\n- "묻기": 플레이어가 한 말에 이어 가볍게 하나만 묻는다. 까닭을 캐묻지 않는다.\n3. "묻기"가 아니면 묻지 않고, 물음표로 끝내지 않는다.\n4. reply는 화면에 그대로 있다. 같은 뜻을 말만 바꿔 다시 쓰지 않고, 아직 하지 않은 내용을 담는다. reply가 "조용한 길이 편하더라고요."라면 "조용히 걸으면 마음이 놓여요."는 같은 뜻이라 쓰지 않고, "그래서 사람이 적은 쪽으로 돌아가곤 해요."처럼 새 내용이 있게 쓴다(이 보기를 그대로 쓰지 않는다). "그나저나"처럼 이야기를 돌리는 말은 쓰지 않는다.\n5. 계획의 slots에 화제(topic)가 없다. 선택지는 이번 npc_line을 들은 플레이어가 바로 할 만한 말로, 정해진 효과에 맞게 쓴다. 좋음과 싫음은 카드의 성격과 취향으로 정한다. 플레이어가 이미 한 말을 되풀이하거나 뒤집지 않는다. old_choices는 앞 턴에 보였지만 플레이어가 고르지 않은 말이다. 플레이어가 한 말로 치지 않고, 이번 선택지에 다시 쓰지 않는다.\n\nflow가 "화제 바꾸기"일 때:\n1. 앞 이야기(recent_turns의 마지막)는 여기까지다. npc_line에서 theme의 새 이야기를 꺼낸다. 앞말을 짧게 받은 뒤 넘어가거나, 앞말에서 떠오른 듯 바로 새 이야기를 시작한다.\n2. "그나저나", "그러고 보니", "참" 같은 말로 시작하지 않는다.\n3. opening_style이 "가벼운 질문"일 때만 묻는다.', 3)
on conflict (key) do nothing;

-- ───────── 2. 계획 ─────────
-- 새 화제 턴의 계획(20261218100000과 같은 차례). 달라진 것: ① 최근 화제는 화제가 있는 턴만, 화면에 나온 턴만 본다(이어지는 턴과 버린 턴은 뺌)
-- ② 바로 앞 이야기의 theme은 다른 theme으로 채울 수 없을 때만 고른다.
create or replace function public.ai_talk_plan(who uuid, target_npc text, stage integer, today date, cfg jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  keep integer := greatest(public.ai_num(cfg, 'ai.recent_turns', 4), 0)::integer;
  c3 numeric := greatest(public.ai_num(cfg, 'ai.choice3_weight', 60), 0);
  c2 numeric := greatest(public.ai_num(cfg, 'ai.choice2_weight', 40), 0);
  recent text[];
  used jsonb;
  last_theme text;
  pat record;
  th text;
  effects text[];
  picked text[] := '{}';
  slots jsonb := '[]'::jsonb;
  tp record;
  opening text;
  i integer;
begin
  -- 최근 새 화제 턴에 나온 화제(새 턴부터. 고른 턴과 직접 말해 넘어간 턴)와 오늘 나온 횟수
  select coalesce(array_agg(x.topic order by x.created_at desc, x.ord), '{}') into recent
  from (
    select r.created_at, e.ord, e.value ->> 'topic_id' as topic
    from (select a.created_at, a.plan from public.player_ai_turns a
          where a.player = who and a.npc = target_npc and a.status in ('answered', 'passed') and a.npc_line is not null
            and a.plan -> 'slots' -> 0 ->> 'topic_id' is not null
          order by a.created_at desc limit keep) r,
         jsonb_array_elements(r.plan -> 'slots') with ordinality e(value, ord)
  ) x;
  select coalesce(jsonb_object_agg(u.topic, u.n), '{}'::jsonb) into used
  from (
    select e.value ->> 'topic_id' as topic, count(*) as n
    from public.player_ai_turns a, jsonb_array_elements(a.plan -> 'slots') e
    where a.player = who and a.npc = target_npc and a.day = today and a.status in ('ready', 'answered', 'passed') and a.npc_line is not null
      and e.value ->> 'topic_id' is not null
    group by 1
  ) u;
  select a.plan ->> 'theme' into last_theme from public.player_ai_turns a
    where a.player = who and a.npc = target_npc and a.day = today and a.status in ('answered', 'passed') and a.npc_line is not null
    order by a.created_at desc limit 1;

  -- 효과 구성: 선택지 수 비중 × 그 수 안의 무게로 하나. 그 구성을 채울 theme이 없으면 채울 수 있는 구성 가운데서 다시.
  with themes as (
    select c.theme,
      count(*) filter (where c.kind = 'like') as l, count(*) filter (where c.kind = 'neutral') as n, count(*) filter (where c.kind = 'dislike') as d
    from public.ai_talk_candidates(target_npc, stage, cfg) c group by c.theme
  ), pats as (
    select p.id, p.effects,
      p.weight * (case p.choice_count when 3 then c3 else c2 end) / nullif(sum(p.weight) over (partition by p.choice_count), 0) as pw,
      (select count(*) from unnest(p.effects) e where e = 'like') as nl,
      (select count(*) from unnest(p.effects) e where e = 'neutral') as nn,
      (select count(*) from unnest(p.effects) e where e = 'dislike') as nd
    from public.content_ai_patterns p where p.enabled and p.weight > 0
  ), first_pick as (
    select pats.* from pats where pats.pw > 0 order by -ln(1.0 - random()) / pats.pw limit 1
  )
  select q.id, q.effects, q.nl, q.nn, q.nd into pat
  from (
    select f.id, f.effects, f.nl, f.nn, f.nd, 0 as tier, 0::double precision as k from first_pick f
      where exists (select 1 from themes t where t.l >= f.nl and t.n >= f.nn and t.d >= f.nd)
    union all
    select p.id, p.effects, p.nl, p.nn, p.nd, 1, -ln(1.0 - random()) / greatest(p.pw, 0.000001) from pats p
      where exists (select 1 from themes t where t.l >= p.nl and t.n >= p.nn and t.d >= p.nd)
  ) q
  order by q.tier, q.k limit 1;
  if not found then
    return null;
  end if;

  -- theme: 그 구성을 채울 수 있는 것 가운데, 바로 앞 이야기가 아닌 것, 최근에 나오지 않은 화제만으로 채워지는 것을 먼저 두고 화제 무게 합으로
  select t.theme into th
  from (
    select c.theme, sum(greatest(c.w, 0.000001)) as tw,
      count(*) filter (where c.kind = 'like') as l, count(*) filter (where c.kind = 'neutral') as n, count(*) filter (where c.kind = 'dislike') as d,
      count(*) filter (where c.kind = 'like' and not (c.id = any (recent))) as fl,
      count(*) filter (where c.kind = 'neutral' and not (c.id = any (recent))) as fn,
      count(*) filter (where c.kind = 'dislike' and not (c.id = any (recent))) as fd
    from public.ai_talk_candidates(target_npc, stage, cfg) c group by c.theme
  ) t
  where t.l >= pat.nl and t.n >= pat.nn and t.d >= pat.nd
  order by (t.theme is distinct from last_theme) desc, (t.fl >= pat.nl and t.fn >= pat.nn and t.fd >= pat.nd) desc, -ln(1.0 - random()) / t.tw limit 1;

  -- 효과 차례를 섞고, 효과마다 화제 하나(한 턴 안에서 겹치지 않게)
  select array_agg(e order by random()) into effects from unnest(pat.effects) e;
  for i in 1 .. cardinality(effects) loop
    select c.id, c.text into tp
    from public.ai_talk_candidates(target_npc, stage, cfg) c
    where c.theme = th and c.kind = effects[i] and not (c.id = any (picked))
    order by coalesce(1000 - array_position(recent, c.id), 0), coalesce((used ->> c.id)::integer, 0), -ln(1.0 - random()) / greatest(c.w, 0.000001)
    limit 1;
    if not found then
      return null;
    end if;
    picked := picked || tp.id;
    slots := slots || jsonb_build_object('slot', i, 'effect', effects[i], 'topic_id', tp.id, 'topic', tp.text);
  end loop;

  select o.label into opening
  from (values ('자기 일상', public.ai_num(cfg, 'ai.opening_daily', 35)), ('자기 의견', public.ai_num(cfg, 'ai.opening_opinion', 30)),
               ('주변 관찰', public.ai_num(cfg, 'ai.opening_observe', 15)), ('가벼운 질문', public.ai_num(cfg, 'ai.opening_question', 20))) o(label, w)
  where o.w > 0 order by -ln(1.0 - random()) / o.w limit 1;

  return jsonb_build_object('choice_count', cardinality(effects), 'theme', th, 'opening_style', coalesce(opening, '자기 일상'), 'pattern', pat.id, 'slots', slots);
end;
$$;

-- 이번 턴의 계획: 앞 이야기를 잇거나(flow 이어가기) 새 화제(flow 화제 바꾸기, 창의 첫 턴은 flow 없음). thread를 함께 적는다.
create or replace function public.ai_talk_thread(who uuid, target_npc text, stage integer, today date, first_in_window boolean, cfg jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  len_min integer := greatest(public.ai_num(cfg, 'ai.thread_min', 2), 1)::integer;
  len_max integer := greatest(public.ai_num(cfg, 'ai.thread_max', 3), len_min)::integer;
  len integer := len_min + floor(random() * (len_max - len_min + 1))::integer;
  step integer := 1;
  prev_after jsonb;
  prev_said boolean;
  prev_kept boolean;
  seen jsonb;
  pat record;
  effects text[];
  opening text;
  plan jsonb;
begin
  -- 이 창에서 바로 앞에 나눈 말: 고른 턴 또는 직접 한 말. 글을 비운 말(talk_dodge로 넘긴 말)은 잇지 않는다
  if not coalesce(first_in_window, false) then
    select x.after, x.said, x.kept into prev_after, prev_said, prev_kept
    from (
      select a.answered_at as at, jsonb_build_object('turn', a.id) as after, false as said, true as kept
      from public.player_ai_turns a where a.player = who and a.npc = target_npc and a.day = today and a.status = 'answered'
      union all
      select s.answered_at, jsonb_build_object('say', s.id), true, s.said is not null
      from public.player_ai_says s where s.player = who and s.npc = target_npc and s.day = today and s.status = 'answered'
    ) x
    order by x.at desc limit 1;
  end if;
  if prev_kept and len_max > 1 then
    select a.plan into seen from public.player_ai_turns a
      where a.player = who and a.npc = target_npc and a.day = today and a.status in ('answered', 'passed') and a.npc_line is not null
      order by a.created_at desc limit 1;
    if seen -> 'thread' ->> 'step' is not null then
      step := (seen -> 'thread' ->> 'step')::integer + 1;
      len := (seen -> 'thread' ->> 'len')::integer;
    end if;
    if prev_said or (seen -> 'thread' is not null and step <= len) then
      -- 효과 구성만 고른다. 화제는 비운다. 꼴은 보태기(자기 일상 무게)·받기(자기 의견)·묻기(가벼운 질문), 주변 관찰은 없다
      select p.id, p.effects into pat
      from public.content_ai_patterns p
      where p.enabled and p.weight > 0
        and greatest(public.ai_num(cfg, case p.choice_count when 3 then 'ai.choice3_weight' else 'ai.choice2_weight' end, case p.choice_count when 3 then 60 else 40 end), 0) > 0
      order by -ln(1.0 - random()) / (p.weight
        * public.ai_num(cfg, case p.choice_count when 3 then 'ai.choice3_weight' else 'ai.choice2_weight' end, case p.choice_count when 3 then 60 else 40 end)
        / (select sum(q.weight) from public.content_ai_patterns q where q.enabled and q.choice_count = p.choice_count)) limit 1;
      if found then
        select array_agg(e order by random()) into effects from unnest(pat.effects) e;
        select o.label into opening
        from (values ('보태기', public.ai_num(cfg, 'ai.opening_daily', 35)), ('받기', public.ai_num(cfg, 'ai.opening_opinion', 30)),
                     ('묻기', public.ai_num(cfg, 'ai.opening_question', 20))) o(label, w)
        where o.w > 0 order by -ln(1.0 - random()) / o.w limit 1;
        return jsonb_build_object('choice_count', cardinality(effects), 'theme', seen ->> 'theme', 'opening_style', coalesce(opening, '보태기'), 'pattern', pat.id,
          'slots', (select jsonb_agg(jsonb_build_object('slot', u.o, 'effect', u.e) order by u.o) from unnest(effects) with ordinality u(e, o)),
          'flow', '이어가기', 'thread', jsonb_build_object('step', least(step, len), 'len', len, 'after', prev_after));
      end if;
    end if;
  end if;
  len := len_min + floor(random() * (len_max - len_min + 1))::integer;
  plan := public.ai_talk_plan(who, target_npc, stage, today, cfg);
  if plan is null then
    return null;
  end if;
  return plan || jsonb_strip_nulls(jsonb_build_object('flow', case when prev_after is not null then '화제 바꾸기' end,
    'thread', jsonb_build_object('step', 1, 'len', len, 'after', case when prev_kept then prev_after end)));
end;
$$;

-- ───────── 3. 부를 자리 ─────────
-- 지금 이 NPC에게 부탁할 수 있나(진행 중 호출). 되면 null, 아니면 기다림.
-- saying(직접 한 말)이면 이 NPC의 다음 턴을 만드는 중이어도 된다(ai_say_begin이 그 턴을 버림). 다른 NPC의 턴은 둘까지 함께 만든다.
create or replace function public.ai_talk_busy(who uuid, target_npc text, saying boolean) returns jsonb
language sql stable set search_path = ''
as $$
  select case when exists (select 1 from public.player_ai_says s where s.player = who and s.status = 'pending')
    or (not saying and exists (select 1 from public.player_ai_turns a where a.player = who and a.npc = target_npc and a.status = 'pending'))
    or (select count(*) from public.player_ai_turns a where a.player = who and a.npc <> target_npc and a.status = 'pending') >= 2
  then jsonb_build_object('state', 'wait', 'ms', 700) end;
$$;

-- Claude를 새로 부를 자리가 있나(사람 상한 둘, 실패 뒤 간격, 서버 상한과 쉼). 되면 null, 아니면 화면에 줄 상태. 진행 중 호출은 ai_talk_busy가 본다.
-- 서버 하루 줄을 잠가 여럿이 함께 불러도 서버 상한을 넘지 않는다.
create or replace function public.ai_talk_room(who uuid, target_npc text, today date, cfg jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  cooldown interval := make_interval(secs => public.ai_num(cfg, 'ai.fail_cooldown_ms', 3000)::double precision / 1000.0);
  npc_turns integer;
  acc_turns integer;
  failed_at timestamptz;
  srv public.ai_talk_server_daily%rowtype;
begin
  select d.turns, d.last_failed_at into npc_turns, failed_at from public.player_ai_talk_daily d
    where d.player = who and d.day = today and d.npc = target_npc;
  select d.turns into acc_turns from public.player_ai_talk_account_daily d where d.player = who and d.day = today;
  if coalesce(npc_turns, 0) >= public.ai_num(cfg, 'ai.daily_turns', 100) or coalesce(acc_turns, 0) >= public.ai_num(cfg, 'ai.account_daily_turns', 300) then
    return public.ai_talk_tired(target_npc);
  end if;
  if failed_at + cooldown > now() then
    return jsonb_build_object('state', 'wait', 'ms', greatest(200, ceil(extract(epoch from failed_at + cooldown - now()) * 1000)::integer));
  end if;
  perform public.ai_talk_server_row(today);
  select * into srv from public.ai_talk_server_daily s where s.day = today for update;
  if srv.calls >= public.ai_num(cfg, 'ai.server_daily_turns', 2000) or srv.paused_until > now() then
    return public.ai_talk_tired(target_npc);
  end if;
  return null;
end;
$$;

-- 미리 만든 턴 바로 앞에 나눈 말 {line NPC 말, mine 고른 말이나 쓴 말, reply 대답}. 다시 연 창에서 그 턴이 덩그러니 나오지 않게 함께 보인다. 없으면 null
create or replace function public.ai_talk_before(t public.player_ai_turns) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object('line', x.line, 'mine', x.mine, 'reply', x.reply))
  from (
    select a.npc_line as line, c.value ->> 'text' as mine, c.value ->> 'reply' as reply
    from public.player_ai_turns a
    join lateral jsonb_array_elements(a.choices) c on (c.value ->> 'slot')::integer = a.chosen_slot
    where a.id = (t.plan -> 'thread' -> 'after' ->> 'turn')::uuid and a.player = t.player and a.status = 'answered'
    union all
    select b.npc_line, s.said, s.reply
    from public.player_ai_says s
    left join public.player_ai_turns b on b.id = s.base_turn
    where s.id = (t.plan -> 'thread' -> 'after' ->> 'say')::uuid and s.player = t.player and s.said is not null and s.reply is not null
  ) x;
$$;

revoke execute on function public.ai_talk_plan(uuid, text, integer, date, jsonb), public.ai_talk_thread(uuid, text, integer, date, boolean, jsonb),
  public.ai_talk_busy(uuid, text, boolean), public.ai_talk_room(uuid, text, date, jsonb), public.ai_talk_before(public.player_ai_turns)
  from public, anon, authenticated;

-- ───────── 4. Edge Function이 부르는 함수(받는 것과 돌려주는 모양은 그대로) ─────────
create or replace function public.ai_talk_begin(who uuid, target_npc text, shown text[], first_in_window boolean, snow boolean, request uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  cfg jsonb := public.ai_settings();
  today date := (now() at time zone 'Asia/Seoul')::date;
  card public.content_npc_cards%rowtype;
  t public.player_ai_turns%rowtype;
  stop jsonb;
  pts integer;
  met timestamptz;
  stage integer;
  plan jsonb;
  flow text;
  last_turn uuid;
  recent jsonb;
  in_story integer;
  fixed text;
  sys jsonb;
  body jsonb;
begin
  if who is null or request is null or target_npc is null then
    raise exception 'bad request';
  end if;
  -- 한 사람의 부탁은 한 번에 하나씩(여러 탭·여러 NPC 창이 함께 불러도 Claude 호출이 쌓이지 않게)
  perform pg_advisory_xact_lock(hashtextextended('ai_talk:' || who::text, 0));

  -- 같은 부탁을 다시 받으면 그 턴의 지금 모양
  select * into t from public.player_ai_turns a where a.player = who and a.request_id = request;
  if found then
    return public.ai_talk_view(t);
  end if;
  stop := public.ai_talk_gate(who, target_npc, today, cfg);
  if stop is not null then
    return stop;
  end if;
  -- 오늘 이 NPC의 미완료 턴은 그대로 보인다(상한에 닿았어도). 창을 새로 열었으면 바로 앞에 나눈 말도 함께
  select * into t from public.player_ai_turns a where a.player = who and a.npc = target_npc and a.status = 'ready';
  if found then
    return public.ai_talk_view(t) || coalesce((select jsonb_build_object('before', b.j) from (select public.ai_talk_before(t) as j) b
      where coalesce(first_in_window, false) and b.j is not null), '{}'::jsonb);
  end if;
  stop := public.ai_talk_busy(who, target_npc, false);
  if stop is null then
    stop := public.ai_talk_room(who, target_npc, today, cfg);
  end if;
  if stop is not null then
    return stop;
  end if;

  -- 계획
  select a.points, a.met_at into pts, met from public.npc_affinity a where a.player = who and a.npc = target_npc;
  stage := public.npc_stage(pts);
  plan := public.ai_talk_thread(who, target_npc, stage, today, first_in_window, cfg);
  if plan is null then
    return jsonb_build_object('state', 'fail');
  end if;
  flow := plan ->> 'flow';
  -- 최근 대화에서 지금 이야기(이어지는 턴의 앞 턴들)를 따로 준다
  recent := public.ai_talk_recent(who, target_npc, public.ai_num(cfg, 'ai.recent_turns', 4)::integer);
  in_story := case when flow = '이어가기' then greatest((plan -> 'thread' ->> 'step')::integer - 1, 1) else 0 end;

  -- 방금 보인 고정 대사: 아는 글(화면 고정 대사 md5, 그 NPC의 content_lines)만, 세 줄까지
  select string_agg(u.s, ' ' order by u.o) into fixed
  from unnest(shown[1:3]) with ordinality u(s, o)
  where char_length(u.s) between 1 and 120
    and (exists (select 1 from public.ai_fixed_lines f where f.hash = md5(u.s))
      or exists (select 1 from public.content_lines l where l.speaker = target_npc and l.text = u.s));

  -- 시간대·계절·눈은 첫마디가 '주변 관찰'일 때만 알려 준다(늘 주면 거의 모든 첫마디가 하늘빛 이야기가 됨)
  select * into card from public.content_npc_cards c where c.npc_id = target_npc;
  sys := public.ai_talk_system(card, cfg);
  body := jsonb_build_object('mode', '선택지') || public.ai_talk_scene(who, card, stage, snow, plan ->> 'opening_style' = '주변 관찰')
    || jsonb_strip_nulls(jsonb_build_object(
      'flow', flow,
      'first_meeting', case when flow is null then (met at time zone 'Asia/Seoul')::date = today
        and not exists (select 1 from public.player_ai_turns a where a.player = who and a.npc = target_npc and a.status in ('answered', 'passed') and a.npc_line is not null) end,
      'first_turn_in_window', case when flow is null then coalesce(first_in_window, false) end,
      'fixed_line', fixed))
    || jsonb_strip_nulls(jsonb_build_object(
      'recent_turns', (select coalesce(jsonb_agg(r.value order by r.ord), '[]'::jsonb) from jsonb_array_elements(recent) with ordinality r(value, ord)
        where r.ord <= jsonb_array_length(recent) - in_story),
      'story', (select jsonb_agg(r.value order by r.ord) from jsonb_array_elements(recent) with ordinality r(value, ord)
        where r.ord > jsonb_array_length(recent) - in_story),
      -- 같은 이야기의 앞 두 턴에서 고르지 않은 선택지(다음 턴에 같은 선택지가 또 나오지 않게)
      'old_choices', case when in_story > 0 then (select jsonb_agg(c.value ->> 'text') from (
          select a.choices, a.chosen_slot from public.player_ai_turns a
          where a.player = who and a.npc = target_npc and a.day = today and a.status in ('answered', 'passed') and a.npc_line is not null
          order by a.created_at desc limit least(in_story, 2)) o, jsonb_array_elements(o.choices) c
        where (c.value ->> 'slot')::integer is distinct from o.chosen_slot) end))
    || jsonb_build_object('plan', jsonb_strip_nulls(jsonb_build_object(
        'choice_count', (plan ->> 'choice_count')::integer,
        'theme', case when flow is distinct from '이어가기' then plan ->> 'theme' end,
        'opening_style', plan ->> 'opening_style',
        'slots', (select jsonb_agg(jsonb_build_object('slot', (s.value ->> 'slot')::integer,
            'effect', case s.value ->> 'effect' when 'like' then '좋음' when 'dislike' then '싫음' else '보통' end, 'topic', s.value ->> 'topic')
          order by (s.value ->> 'slot')::integer) from jsonb_array_elements(plan -> 'slots') s))));

  -- 이어지는 턴은 앞 턴의 대답을 fixed_line에 둔다(ai_talk_finish가 같은 문장을 뺌). 직접 한 말의 대답은 24시간만 두는 글이라 적지 않는다
  last_turn := (plan -> 'thread' -> 'after' ->> 'turn')::uuid;
  if fixed is null and last_turn is not null then
    select c.value ->> 'reply' into fixed
    from public.player_ai_turns a, jsonb_array_elements(a.choices) c
    where a.id = last_turn and (c.value ->> 'slot')::integer = a.chosen_slot;
  end if;
  insert into public.player_ai_turns (request_id, player, npc, day, expires_at, stage, location, fixed_line, card_version, prompt_version, plan)
  values (request, who, target_npc, today, ((today + 1)::timestamp at time zone 'Asia/Seoul'), stage,
    (select p.map from public.profiles p where p.id = who), fixed, card.version, sys ->> 'versions', plan)
  returning * into t;
  perform public.ai_talk_called(today, cfg);
  return jsonb_build_object('state', 'make', 'turn', t.id, 'timeout_ms', public.ai_num(cfg, 'ai.timeout_ms', 15000)::integer,
    'system', sys -> 'system', 'user', body::text);
end;
$$;
revoke execute on function public.ai_talk_begin(uuid, text, text[], boolean, boolean, uuid) from public, anon, authenticated;
grant execute on function public.ai_talk_begin(uuid, text, text[], boolean, boolean, uuid) to service_role;

create or replace function public.ai_say_begin(who uuid, target_npc text, said text, snow boolean, request uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  cfg jsonb := public.ai_settings();
  today date := (now() at time zone 'Asia/Seoul')::date;
  -- 줄바꿈과 보이지 않는 글자는 빈칸 하나로
  words text := btrim(regexp_replace(regexp_replace(normalize(coalesce(said, ''), nfc),
    '[[:cntrl:]\u200B-\u200F\u2028-\u202E\u2060-\u2069\uFEFF]', ' ', 'g'), '\s+', ' ', 'g'));
  card public.content_npc_cards%rowtype;
  s public.player_ai_says%rowtype;
  t public.player_ai_turns%rowtype;
  stop jsonb;
  pts integer;
  stage integer;
  sys jsonb;
  body jsonb;
begin
  if who is null or request is null or target_npc is null then
    raise exception 'bad request';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('ai_talk:' || who::text, 0));
  select * into s from public.player_ai_says x where x.player = who and x.request_id = request;
  if found then
    return public.ai_say_view(s, cfg);
  end if;
  if public.ai_num(cfg, 'ai.say_on', 0) < 1 then
    return jsonb_build_object('state', 'off');
  end if;
  if words = '' or char_length(words) > public.ai_num(cfg, 'ai.say_chars', 60) then
    return jsonb_build_object('state', 'fail');
  end if;
  stop := public.ai_talk_gate(who, target_npc, today, cfg);
  if stop is null then
    stop := public.ai_talk_busy(who, target_npc, true);
  end if;
  if stop is null then
    stop := public.ai_talk_room(who, target_npc, today, cfg);
  end if;
  if stop is not null then
    return stop;
  end if;

  -- 미리 만들던 다음 턴은 버린다(글이 먼저). 늦게 온 답은 ai_talk_finish가 토큰만 적고 버린다.
  update public.player_ai_turns a set status = 'passed', answered_at = now(), fail_reason = 'say'
    where a.player = who and a.npc = target_npc and a.status = 'pending';
  -- 화면에 떠 있는 턴(고르지 않고 직접 말함). 대답이 오면 넘어간 턴(passed)이 된다. 잠가서 고르기와 겹치지 않게 한다.
  select * into t from public.player_ai_turns a where a.player = who and a.npc = target_npc and a.status = 'ready' for update;
  select a.points into pts from public.npc_affinity a where a.player = who and a.npc = target_npc;
  stage := public.npc_stage(pts);
  select * into card from public.content_npc_cards c where c.npc_id = target_npc;
  sys := public.ai_talk_system(card, cfg);
  body := jsonb_build_object('mode', '직접 말하기') || public.ai_talk_scene(who, card, stage, snow, true)
    || jsonb_build_object('recent_turns', public.ai_talk_recent(who, target_npc, public.ai_num(cfg, 'ai.recent_turns', 4)::integer))
    || jsonb_strip_nulls(jsonb_build_object('npc_line', t.npc_line, 'player_said', words));

  insert into public.player_ai_says (request_id, player, npc, day, base_turn, said) values (request, who, target_npc, today, t.id, words) returning * into s;
  perform public.ai_talk_called(today, cfg);
  return jsonb_build_object('state', 'make', 'turn', s.id, 'timeout_ms', public.ai_num(cfg, 'ai.timeout_ms', 15000)::integer,
    'system', sys -> 'system', 'user', body::text);
end;
$$;
revoke execute on function public.ai_say_begin(uuid, text, text, boolean, uuid) from public, anon, authenticated;
grant execute on function public.ai_say_begin(uuid, text, text, boolean, uuid) to service_role;

-- ───────── 확인(모두 t여야 한다) ─────────
select
  (select count(*) = 2 from public.content_settings where key in ('ai.thread_min', 'ai.thread_max')) as 값_둘,
  (select count(*) = 1 from public.content_ai_texts where key = 'flow' and enabled) as 이어가기_글,
  (select count(*) = 3 from public.content_ai_texts where key in ('world', 'rules', 'format')) as 예전_글_그대로,
  to_regprocedure('public.ai_talk_thread(uuid, text, integer, date, boolean, jsonb)') is not null
    and to_regprocedure('public.ai_talk_busy(uuid, text, boolean)') is not null
    and to_regprocedure('public.ai_talk_before(public.player_ai_turns)') is not null as 새_함수_셋,
  position('ai_talk_thread' in pg_get_functiondef('public.ai_talk_begin(uuid, text, text[], boolean, boolean, uuid)'::regprocedure)) > 0 as 턴_함수_바뀜,
  position('ai_talk_busy' in pg_get_functiondef('public.ai_say_begin(uuid, text, text, boolean, uuid)'::regprocedure)) > 0 as 말하기_함수_바뀜,
  not has_function_privilege('authenticated', 'public.ai_talk_begin(uuid, text, text[], boolean, boolean, uuid)', 'execute')
    and not has_function_privilege('authenticated', 'public.ai_say_begin(uuid, text, text, boolean, uuid)', 'execute')
    and not has_function_privilege('authenticated', 'public.ai_talk_thread(uuid, text, integer, date, boolean, jsonb)', 'execute')
    and not has_function_privilege('anon', 'public.ai_talk_before(public.player_ai_turns)', 'execute') as 사람은_못_부름,
  has_function_privilege('service_role', 'public.ai_talk_begin(uuid, text, text[], boolean, boolean, uuid)', 'execute')
    and has_function_privilege('service_role', 'public.ai_say_begin(uuid, text, text, boolean, uuid)', 'execute') as 서버는_부름;
