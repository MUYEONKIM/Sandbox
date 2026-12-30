-- 선택지를 먼저 보인다. ai.quick과 새 화면의 stream 요청이 모두 있어야 쓴다.
-- 기존 함수 본문은 20270113100000, 20261221200000, 20261218100000에서 이어받았다.
begin;

insert into public.content_settings (key, value, min_value, max_value, enabled, note)
values ('ai.quick', 0, 0, 1, true, 'NPC AI 대화에서 선택지 글을 먼저 보냄')
on conflict (key) do nothing;

alter table public.content_ai_texts drop constraint if exists content_ai_texts_key_check;
alter table public.content_ai_texts add constraint content_ai_texts_key_check check (key in ('world', 'rules', 'flow', 'judge', 'format', 'recall', 'memo', 'mate', 'format_quick'));

insert into public.content_ai_texts (key, text, sort)
values ('format_quick', $format$[출력 형식]
JSON 객체 하나만 출력한다. 설명, 마크다운, 코드 블록은 쓰지 않는다.

mode가 "선택지"일 때:
{"npc_line": "", "choices": [{"slot": 1, "text": "플레이어가 고를 말"}], "replies": [{"slot": 1, "reply": "그 말을 골랐을 때 NPC 대답"}]}
- npc_line: 늘 빈 글
- text: {choice_chars}자 이하. 길면 낱말을 줄인다
- reply: {reply_chars}자 이하, 두 문장까지
- memo 칸은 입력에 remember_from이 있을 때만 쓰고, 없으면 늘 빈 글이다. 이번에 쓴 choices는 플레이어가 아직 하지 않은 말이라 memo에 옮기지 않는다.
- choices에 고를 말을 모두 쓴 뒤 replies에 대답을 쓴다. 두 배열 모두 계획의 choice_count개씩, slot은 계획 번호를 그대로, 겹치지 않게 쓴다.

mode가 "직접 말하기"일 때:
{"npc_line": "player_said에 대한 NPC 대답", "choices": [{"slot": 1, "text": "neutral"}], "replies": []}
- npc_line: {say_reply_chars}자 이하, 두 문장까지. 먼저 쓴다.
- 판단은 [쓴 말의 판단]대로 하되 이 형식에 맞춰 choices에 slot과 text만 적는다. replies는 빈 배열이다.

글자 수에는 띄어쓰기와 문장부호를 넣어 센다. 줄바꿈을 쓰지 않는다. 효과, 화제, 점수, 이유, 다른 칸은 출력하지 않는다.$format$, 3)
on conflict (key) do nothing;

-- 기본 인자가 있는 함수와 예전 함수가 함께 있으면 같은 부탁에 두 함수가 맞게 된다.
drop function if exists public.ai_talk_begin(uuid, text, text[], boolean, boolean, uuid);
drop function if exists public.ai_say_begin(uuid, text, text, boolean, uuid);
drop function if exists public.ai_talk_system(public.content_npc_cards, jsonb);

CREATE OR REPLACE FUNCTION public.ai_talk_system(card content_npc_cards, cfg jsonb, quick boolean default false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'versions', string_agg(x.key || x.version, '.' order by x.sort, x.key),
    'system', jsonb_build_array(
      coalesce(string_agg(
        replace(replace(replace(replace(replace(x.text, '{npc_line_chars}', public.ai_num(cfg, 'ai.npc_line_chars', 40)::integer::text),
          '{choice_chars}', public.ai_num(cfg, 'ai.choice_chars', 16)::integer::text),
          '{reply_chars}', public.ai_num(cfg, 'ai.reply_chars', 40)::integer::text),
          '{say_reply_chars}', public.ai_num(cfg, 'ai.say_reply_chars', 50)::integer::text),
          '{memo_chars}', public.ai_num(cfg, 'ai.memo_item', 30)::integer::text),
        E'\n\n' order by x.sort, x.key), ''),
      '[성격 카드]' || E'\n이름 또는 직함: ' || (card).display_name || E'\n성격: ' || (card).persona || E'\n말투: ' || (card).speech_style
        || E'\n말투 견본:\n' || (card).speech_examples || E'\n플레이어 호칭: ' || (card).address || E'\n아는 사람: ' || (card).known
        || E'\n개별 규칙:\n' || (card).special_rules)
      || coalesce((select jsonb_build_array(j.text) from public.content_ai_texts j where j.key = 'judge' and j.enabled), '[]'::jsonb))
  from public.content_ai_texts x where x.enabled and x.key not in ('judge', 'mate')
    and x.key <> case when quick then 'format' else 'format_quick' end
    -- 기억과 소식을 끄면 그 글도 보내지 않는다(예전과 같은 글)
    and (x.key <> 'memo' or public.ai_num(cfg, 'ai.memo_on', 0) >= 1)
    and (x.key <> 'recall' or public.ai_num(cfg, 'ai.memo_on', 0) >= 1 or public.ai_num(cfg, 'ai.facts_on', 0) >= 1);
$function$;

CREATE OR REPLACE FUNCTION public.ai_talk_begin(who uuid, target_npc text, shown text[], first_in_window boolean, snow boolean, request uuid, quick boolean default false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  recent jsonb;
  in_story integer;
  fixed text;
  greeted boolean;
  recall jsonb;
  memo_on boolean := public.ai_num(cfg, 'ai.memo_on', 0) >= 1;
  sys jsonb;
  body jsonb;
  -- 같이 걷는 중이면 지금 맵에서 보이는 것과 할 수 있는 것(아니면 null)
  walk jsonb := public.ai_talk_together(who, target_npc);
  -- 이 창의 첫마디로 물은 것과 플레이어가 고른 답
  opened text;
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
  -- 같이 걷기 시작했거나 맵을 옮겼으면 그 전에 만들어 둔 턴은 버린다(일 이야기나 떠난 곳 이야기가 나오지 않게)
  update public.player_ai_turns a set status = 'expired'
    where a.player = who and a.npc = target_npc and a.status = 'ready' and (a.plan ->> 'with') is distinct from (walk ->> 'map');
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

  -- 방금 보인 고정 대사: 아는 글(화면 고정 대사 md5, 그 NPC의 content_lines)만, 세 줄까지
  select string_agg(u.s, ' ' order by u.o) into fixed
  from unnest(shown[1:3]) with ordinality u(s, o)
  where char_length(u.s) between 1 and 120
    and (exists (select 1 from public.ai_fixed_lines f where f.hash = md5(u.s))
      or exists (select 1 from public.content_lines l where l.speaker = target_npc and l.text = u.s)
      or exists (select 1 from public.content_npc_asks k where k.npc_id = target_npc and (k.text = u.s or exists (select 1 from jsonb_array_elements(k.answers) e where e.value ->> 'r' = u.s)))
      or exists (select 1 from public.player_mates m where m.player = who and m.npc = target_npc and m.line = u.s));

  -- 창의 첫 턴은 화면의 인사말에 대답하는 선택지로 시작한다(NPC가 또 말하지 않게). 모르는 글이면 플레이어가 새 화제를 꺼내는 선택지
  greeted := coalesce(first_in_window, false) and fixed is not null;
  if greeted then
    select '"' || k.text || '"에 답함: ' || (k.answers -> (p.answer - 1) ->> 't') into opened
    from public.player_npc_asks p join public.content_npc_asks k on k.id = p.ask
    where p.player = who and p.npc = target_npc and p.answer is not null and p.at > now() - interval '1 hour' and k.answers -> (p.answer - 1) ->> 'r' = fixed
    order by p.at desc limit 1;
  end if;

  -- 계획
  select a.points, a.met_at into pts, met from public.npc_affinity a where a.player = who and a.npc = target_npc;
  stage := public.npc_stage(pts);
  plan := public.ai_talk_thread(who, target_npc, stage, today, first_in_window, greeted, cfg);
  if plan is null then
    return jsonb_build_object('state', 'fail');
  end if;
  -- 플레이어에 대해 물을지, 물음에 답한 말을 반길지(2026-12-27)
  plan := public.ai_talk_curious(plan, who, target_npc, stage, today, fixed, walk, cfg);
  flow := plan ->> 'flow';
  -- 이번 대답에서 이름을 부를지(부르면 적을 꼴, 아니면 없음)
  plan := plan || jsonb_strip_nulls(jsonb_build_object('call_name', public.ai_talk_name_call(who, target_npc, today, false, cfg)));
  -- 이번 대답에서 기억이나 소식을 꺼낼지. 꺼내면 모든 대답의 꼴이 '떠올리기'이고, 그 말에 이어 말할 수 있게 이야기를 한 턴은 더 잇는다
  recall := public.ai_talk_recall(who, target_npc, today, plan ? 'call_name' or plan ? 'ask' or plan ? 'answered', cfg);
  if recall is not null then
    plan := plan || jsonb_build_object('recall', recall,
      'slots', (select jsonb_agg(s.value || jsonb_build_object('reply_style', '떠올리기') order by s.ord) from jsonb_array_elements(plan -> 'slots') with ordinality s(value, ord)),
      'thread', (plan -> 'thread') || jsonb_build_object('len', greatest((plan -> 'thread' ->> 'len')::integer, (plan -> 'thread' ->> 'step')::integer + 1)));
  end if;
  -- 최근 대화에서 지금 이야기(이어지는 턴의 앞 턴들)를 따로 준다
  recent := public.ai_talk_recent(who, target_npc, public.ai_num(cfg, 'ai.recent_turns', 4)::integer);
  in_story := case when flow = '이어가기' then greatest((plan -> 'thread' ->> 'step')::integer - 1, 1) else 0 end;

  -- 시간대·계절·눈은 알려 주지 않는다(주면 거의 모든 말이 하늘빛 이야기가 됨. 인사말에 있으면 그 말로 안다)
  select * into card from public.content_npc_cards c where c.npc_id = target_npc;
  quick := coalesce(quick, false) and public.ai_num(cfg, 'ai.quick', 0) = 1;
  sys := public.ai_talk_system(card, cfg, quick);
  if walk is not null then
    sys := public.ai_talk_mate_text(sys);
  end if;
  body := jsonb_build_object('mode', '선택지') || (public.ai_talk_scene(who, card, stage, snow, false) - (case when walk is null then '' else 'location' end))
    || jsonb_strip_nulls(jsonb_build_object(
      'flow', flow,
      'call_name', coalesce(plan ->> 'call_name', '부르지 않음'),
      'first_meeting', case when first_in_window then (met at time zone 'Asia/Seoul')::date = today
        and not exists (select 1 from public.player_ai_turns a where a.player = who and a.npc = target_npc and a.status in ('answered', 'passed') and a.npc_line is not null) end,
      'fixed_line', case when greeted then fixed end,
      'opened', opened,
      'recall', recall ->> 'text',
      'ask_about', plan -> 'ask' ->> 'text',
      'together', walk - 'map',
      'memo', case when memo_on then public.ai_memo_list(who, target_npc) end,
      -- 기억할 것이 있는지 볼 말: 바로 앞에 고른 선택지(직접 쓴 말은 그때 이미 봄)
      'remember_from', case when memo_on then coalesce(opened, public.ai_memo_from(who, target_npc)) end))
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
        'theme', case when flow = '화제 바꾸기' then plan ->> 'theme' end,
        'slots', (select jsonb_agg(jsonb_build_object('slot', (s.value ->> 'slot')::integer,
            'effect', case s.value ->> 'effect' when 'like' then '좋음' when 'dislike' then '싫음' else '보통' end, 'topic', s.value ->> 'topic', 'reply_style', s.value ->> 'reply_style')
          order by (s.value ->> 'slot')::integer) from jsonb_array_elements(plan -> 'slots') s))));

  insert into public.player_ai_turns (request_id, player, npc, day, expires_at, stage, location, fixed_line, card_version, prompt_version, plan)
  values (request, who, target_npc, today, ((today + 1)::timestamp at time zone 'Asia/Seoul'), stage,
    (select p.map from public.profiles p where p.id = who), fixed, card.version, sys ->> 'versions', plan)
  returning * into t;
  perform public.ai_talk_called(today, cfg);
  return jsonb_build_object('state', 'make', 'turn', t.id, 'timeout_ms', public.ai_num(cfg, 'ai.timeout_ms', 15000)::integer,
    'system', sys -> 'system', 'user', body::text, 'memo', memo_on) || case when quick then '{"quick":true}'::jsonb else '{}'::jsonb end;
end;
$function$;

CREATE OR REPLACE FUNCTION public.ai_say_begin(who uuid, target_npc text, said text, snow boolean, request uuid, quick boolean default false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  heard text;
  pts integer;
  stage integer;
  sys jsonb;
  body jsonb;
  called text;
  recall jsonb;
  memo_on boolean := public.ai_num(cfg, 'ai.memo_on', 0) >= 1;
  walk jsonb := public.ai_talk_together(who, target_npc);
  asked boolean;
  ask jsonb;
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
  -- 이미 보인 선택지는 완료되어 하루 횟수에 들어간 뒤 넘어간다.
  if stop is null and exists (select 1 from public.player_ai_turns a
    where a.player = who and a.npc = target_npc and a.status = 'pending' and a.display_order is not null) then
    return jsonb_build_object('state', 'wait', 'ms', 300);
  end if;
  if stop is null then
    stop := public.ai_talk_room(who, target_npc, today, cfg);
  end if;
  if stop is not null then
    return stop;
  end if;

  -- 미리 만들던 다음 턴은 버린다(글이 먼저). 늦게 온 답은 ai_talk_finish가 토큰만 적고 버린다.
  update public.player_ai_turns a set status = 'passed', answered_at = now(), fail_reason = 'say'
    where a.player = who and a.npc = target_npc and a.status = 'pending'
    returning * into t;
  if t.id is null then
    -- 화면에 떠 있는 턴(고르지 않고 직접 말함). 대답이 오면 넘어간 턴(passed)이 된다. 잠가서 고르기와 겹치지 않게 한다.
    select * into t from public.player_ai_turns a where a.player = who and a.npc = target_npc and a.status = 'ready' for update;
  end if;
  -- 방금 들은 말: 첫마디나 인사말(인사말에 답할 선택지를 만드는 중이었어도). 앞 대답에 이어 말했으면 없음(recent_turns에 있음)
  heard := public.ai_talk_heard(t);
  select a.points into pts from public.npc_affinity a where a.player = who and a.npc = target_npc;
  stage := public.npc_stage(pts);
  select * into card from public.content_npc_cards c where c.npc_id = target_npc;
  quick := coalesce(quick, false) and public.ai_num(cfg, 'ai.quick', 0) = 1;
  sys := public.ai_talk_system(card, cfg, quick);
  -- 자기 이름을 묻는 말이면 꼭 부른다
  called := public.ai_talk_name_call(who, target_npc, today, words ~ '이름|닉네임|누군지|누구게|누구인지', cfg);
  -- 이번 대답에서 기억이나 소식을 꺼낼지. 잊어 달라는 말에는 꺼내지 않고, 물음에는 답만 한다(오랜만이라는 말은 함)
  recall := public.ai_talk_recall(who, target_npc, today, called is not null or words ~ '잊', cfg);
  if words ~ '[?？]' and recall ->> 'key' <> 'away' then
    recall := null;
  end if;
  -- NPC의 물음에 답한 말이면 반기고, 아니면 세 번에 한 번쯤 플레이어에 대해 묻는다(2026-12-27)
  asked := coalesce(heard ~ '\?["'']?$', not public.ai_talk_may_ask(who, target_npc, today));
  if recall is null and not asked and words !~ '[?？]' and not public.ai_talk_last_like(who, target_npc, today, cfg)
    and random() * 100 < public.ai_num(cfg, 'ai.ask_rate', 50) then
    ask := public.ai_talk_ask(who, target_npc, stage, today, walk is not null, cfg);
  end if;
  if walk is not null then
    sys := public.ai_talk_mate_text(sys);
  end if;
  body := jsonb_build_object('mode', '직접 말하기') || (public.ai_talk_scene(who, card, stage, snow, true) - (case when walk is null then '' else 'location' end))
    || jsonb_build_object('recent_turns', public.ai_talk_recent(who, target_npc, public.ai_num(cfg, 'ai.recent_turns', 4)::integer))
    || jsonb_strip_nulls(jsonb_build_object('npc_line', heard, 'player_said', words,
      'call_name', coalesce(called, '부르지 않음'),
      'recall', recall ->> 'text',
      'ask_about', ask ->> 'text',
      'together', walk - 'map',
      'memo', case when memo_on then public.ai_memo_list(who, target_npc) end,
      -- 플레이어가 묻거나 그런 일을 말할 때만 아는 소식을 모두 준다(늘 보내면 글이 길어짐)
      'about', case when public.ai_num(cfg, 'ai.facts_on', 0) >= 1 and words ~ '[?？]|기억|아시|아세|알아|알죠|알지|레벨|무기|강화|보스|모험|펫|강아지|고양이|토끼|여우|판다|펭귄|농장|농사|빌라|선물|다녀|갔다|가 봤' then (select jsonb_agg(f.say order by f.weight desc, f.key) from public.ai_talk_facts(who, target_npc, today, cfg) f) end,
      'reply_style', case when recall is not null then '떠올리기' when ask is not null then '묻기' when asked and words !~ '[?？]' then '반기기' else public.ai_talk_reply_style(false, cfg) end));

  insert into public.player_ai_says (request_id, player, npc, day, base_turn, said, recall) values (request, who, target_npc, today, case when t.status = 'ready' or heard is not null then t.id end, words, coalesce(recall ->> 'key', 'ask:' || (ask ->> 'id'))) returning * into s;
  perform public.ai_talk_called(today, cfg);
  return jsonb_build_object('state', 'make', 'turn', s.id, 'timeout_ms', public.ai_num(cfg, 'ai.timeout_ms', 15000)::integer,
    'system', sys -> 'system', 'user', body::text, 'memo', memo_on) || case when quick then '{"quick":true}'::jsonb else '{}'::jsonb end;
end;
$function$;

-- 대답은 아직 없으므로 검사할 때만 한 글자를 채운다. 계획, 자리, 길이, 이름과 금지어는 같은 함수로 본다.
create or replace function public.ai_talk_early(turn uuid, options jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  t public.player_ai_turns%rowtype;
  check_options jsonb;
  cfg jsonb := public.ai_settings();
begin
  select * into t from public.player_ai_turns a where a.id = turn for update;
  if not found or t.status <> 'pending' or t.day <> (now() at time zone 'Asia/Seoul')::date
     or t.plan -> 'npc_line' is distinct from 'false'::jsonb then
    return jsonb_build_object('state', 'fail');
  end if;
  if t.display_order is null then
    if jsonb_typeof(options) is distinct from 'array' then return jsonb_build_object('state', 'fail'); end if;
    select jsonb_agg(jsonb_build_object('slot', c -> 'slot', 'text', c -> 'text', 'reply', '.'))
      into check_options from jsonb_array_elements(options) c;
    if public.ai_talk_check(t.plan, '', check_options, cfg) is not null then return jsonb_build_object('state', 'fail'); end if;
    select jsonb_agg(c || jsonb_build_object('text', regexp_replace(btrim(normalize(c ->> 'text', nfc)), '([^.])\.$', '\1')) order by c ->> 'slot'),
           array_agg((c ->> 'slot')::smallint order by random())
      into check_options, t.display_order from jsonb_array_elements(check_options) c;
    -- 마침표를 뗀 뒤 같아지는 글도 거른다.
    if public.ai_talk_check(t.plan, '', check_options, cfg) is not null then return jsonb_build_object('state', 'fail'); end if;
    select jsonb_agg(c - 'reply' order by c ->> 'slot') into t.choices from jsonb_array_elements(check_options) c;
    update public.player_ai_turns a set choices = t.choices, display_order = t.display_order where a.id = turn;
  end if;
  -- 화면 모양을 만드는 동안만 ready로 본다. 저장한 행은 pending이라 아직 고를 수 없다.
  t.status := 'ready';
  t.npc_line := '';
  return public.ai_talk_view(t);
end;
$$;

-- finish와 fail이 행을 잠그고 호출한다. 먼저 보낸 글과 자리는 바꾸지 않고, 탈락한 대답만 보통으로 바꾼다.
create or replace function public.ai_talk_complete_early(t public.player_ai_turns, options jsonb, reason text, api_error boolean)
returns jsonb language plpgsql set search_path = ''
as $$
declare
  cfg jsonb := public.ai_settings();
  merged jsonb := '[]';
  c jsonb;
  s jsonb;
  rp text;
  mood text;
  form text;
  why text;
begin
  select k.name_form into form from public.content_npc_cards k where k.npc_id = t.npc;
  for c in select value from jsonb_array_elements(t.choices) loop
    select value into s from jsonb_array_elements(t.plan -> 'slots') where value -> 'slot' = c -> 'slot';
    mood := s ->> 'effect';
    select case when count(*) = 1 and bool_and(jsonb_typeof(x -> 'reply') = 'string')
      then public.ai_talk_name_tidy(max(x ->> 'reply'), form) end into rp
      from jsonb_array_elements(options) x where x -> 'slot' = c -> 'slot';
    why := public.ai_talk_check(jsonb_build_object('npc_line', false, 'choice_count', 1, 'slots', jsonb_build_array(s)),
      '', jsonb_build_array(c || jsonb_build_object('reply', rp)), cfg);
    if why is not null then
      reason := coalesce(reason, 'check ' || why);
      rp := coalesce(public.ai_talk_line(t.npc, 'talk_dodge'), '…');
      mood := 'neutral';
    end if;
    merged := merged || jsonb_build_object('slot', c -> 'slot', 'text', c -> 'text', 'reply', btrim(normalize(rp, nfc)),
      'topic_id', s ->> 'topic_id', 'effect', mood, 'planned_delta',
      case mood when 'like' then public.ai_num(cfg, 'ai.like_points', 1)
        when 'dislike' then public.ai_num(cfg, 'ai.dislike_points', -1) else public.ai_num(cfg, 'ai.neutral_points', 0) end);
  end loop;
  -- 문장 사이에 걸친 금지어도 종전과 같이 검사한다.
  if public.ai_talk_check(t.plan, '', merged, cfg) is not null then
    if options is not null then
      return public.ai_talk_complete_early(t, null, 'check combined', false);
    end if;
    update public.player_ai_turns a set status = 'failed', fail_reason = left(reason, 200), generated_at = now() where a.id = t.id;
    perform public.ai_talk_failed(t.player, t.npc, t.day, api_error, cfg);
    return jsonb_build_object('state', 'fail');
  end if;
  update public.player_ai_turns a set status = 'ready', generated_at = now(), npc_line = '', choices = merged,
    fail_reason = left(reason, 200) where a.id = t.id returning * into t;
  if reason is null then
    perform public.ai_talk_made(t.player, t.npc, t.day);
  else
    -- 플레이어가 고를 수 있는 턴이라 하루 횟수에는 넣되, 서버 성공 수와 잇단 실패는 건드리지 않는다.
    perform public.ai_talk_failed(t.player, t.npc, t.day, api_error, cfg);
    update public.player_ai_talk_daily d set turns = d.turns + 1, last_generated_at = now(), updated_at = now()
      where d.player = t.player and d.day = t.day and d.npc = t.npc;
    insert into public.player_ai_talk_account_daily as d (player, day, turns) values (t.player, t.day, 1)
      on conflict (player, day) do update set turns = d.turns + 1, updated_at = now();
  end if;
  return public.ai_talk_view(t);
end;
$$;
revoke execute on function public.ai_talk_complete_early(public.player_ai_turns, jsonb, text, boolean)
  from public, anon, authenticated, service_role;

create or replace function public.ai_talk_fail(turn uuid, reason text, usage jsonb, api_error boolean) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  t public.player_ai_turns%rowtype;
begin
  select * into t from public.player_ai_turns a where a.id = turn for update;
  if not found then
    raise exception 'no turn';
  end if;
  if t.input_tokens is null then perform public.ai_talk_usage(turn, usage); end if;
  if t.status = 'pending' and t.display_order is not null and t.day = (now() at time zone 'Asia/Seoul')::date then
    return public.ai_talk_complete_early(t, null, coalesce(reason, 'failed'), api_error);
  end if;
  if t.status = 'pending' then
    update public.player_ai_turns a set status = 'failed', fail_reason = left(coalesce(reason, 'failed'), 200), generated_at = now() where a.id = turn;
    perform public.ai_talk_failed(t.player, t.npc, (now() at time zone 'Asia/Seoul')::date, api_error, public.ai_settings());
  end if;
  return jsonb_build_object('state', 'fail');
end;
$$;

create or replace function public.ai_talk_finish(turn uuid, said text, options jsonb, usage jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  cfg jsonb := public.ai_settings();
  today date := (now() at time zone 'Asia/Seoul')::date;
  t public.player_ai_turns%rowtype;
  line text;
  why text;
  merged jsonb;
  ord smallint[];
begin
  select * into t from public.player_ai_turns a where a.id = turn for update;
  if not found then
    raise exception 'no turn';
  end if;
  if t.status <> 'pending' then
    if t.input_tokens is null then perform public.ai_talk_usage(turn, usage); end if;
    return jsonb_build_object('state', 'fail');
  end if;
  -- 자정 전에 부탁해 자정 뒤에 온 답은 버린다(턴 수에서 빼지 않음)
  if t.day <> today then
    perform public.ai_talk_usage(turn, usage);
    update public.player_ai_turns a set status = 'expired', generated_at = now() where a.id = turn;
    return jsonb_build_object('state', 'fail');
  end if;
  if t.display_order is not null then
    perform public.ai_talk_usage(turn, usage);
    return public.ai_talk_complete_early(t, case when jsonb_typeof(options) = 'array' then options end, null, false);
  end if;
  -- 선택지만 만드는 턴이면 NPC 말은 빈 글로 둔다(만들어 왔어도 쓰지 않음)
  line := case when t.plan -> 'npc_line' = 'false'::jsonb then '' else public.ai_talk_unrepeat(normalize(coalesce(said, ''), nfc), t.fixed_line) end;
  -- 대답의 이름 자리({이름}) 꼴을 맞춘다
  if jsonb_typeof(options) = 'array' then
    select jsonb_agg(case when jsonb_typeof(x.value -> 'reply') = 'string'
        then x.value || jsonb_build_object('reply', public.ai_talk_name_tidy(x.value ->> 'reply', k.name_form)) else x.value end order by x.ord)
      into options
    from public.content_npc_cards k, jsonb_array_elements(options) with ordinality x(value, ord) where k.npc_id = t.npc;
  end if;
  why := public.ai_talk_check(t.plan, line, options, cfg);
  if why is not null then
    return public.ai_talk_fail(turn, 'check ' || why, usage, false);
  end if;
  perform public.ai_talk_usage(turn, usage);

  -- 선택지 끝 마침표는 뗀다(있는 것과 없는 것이 섞이지 않게)
  select jsonb_agg(jsonb_build_object('slot', (s.value ->> 'slot')::integer, 'topic_id', s.value ->> 'topic_id', 'effect', s.value ->> 'effect',
      'planned_delta', case s.value ->> 'effect' when 'like' then public.ai_num(cfg, 'ai.like_points', 1)
        when 'dislike' then public.ai_num(cfg, 'ai.dislike_points', -1) else public.ai_num(cfg, 'ai.neutral_points', 0) end,
      'text', regexp_replace(btrim(normalize(c.value ->> 'text', nfc)), '([^.])\.$', '\1'), 'reply', btrim(normalize(c.value ->> 'reply', nfc)))
    order by (s.value ->> 'slot')::integer)
    into merged
  from jsonb_array_elements(t.plan -> 'slots') s
  join jsonb_array_elements(options) c on (c.value ->> 'slot')::numeric = (s.value ->> 'slot')::numeric;
  select array_agg((s.value ->> 'slot')::smallint order by random()) into ord from jsonb_array_elements(t.plan -> 'slots') s;

  update public.player_ai_turns a set status = 'ready', generated_at = now(), npc_line = line, choices = merged, display_order = ord
  where a.id = turn
  returning * into t;
  perform public.ai_talk_made(t.player, t.npc, today);
  return public.ai_talk_view(t);
end;
$$;

revoke execute on function public.ai_talk_begin(uuid, text, text[], boolean, boolean, uuid, boolean),
  public.ai_say_begin(uuid, text, text, boolean, uuid, boolean),
  public.ai_talk_system(public.content_npc_cards, jsonb, boolean),
  public.ai_talk_early(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.ai_talk_begin(uuid, text, text[], boolean, boolean, uuid, boolean),
  public.ai_say_begin(uuid, text, text, boolean, uuid, boolean),
  public.ai_talk_system(public.content_npc_cards, jsonb, boolean),
  public.ai_talk_early(uuid, jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
