-- 하트 이벤트(2026-12-24): 친밀도 단계와 시간대가 맞으면 그 사람만의 정해 둔 장면이 열린다. 견본은 윤다희 네 장면, 바리스타 네 장면.
--
-- ⚠ 먼저 20261225600000_vn_talk.sql이 들어가 있어야 한다(content_npcs.romance 칸을 쓴다). 없으면 첫 줄에서 멈추고 아무것도 바뀌지 않는다.
--
-- 바뀌는 것
--   1. 새 표 둘(모두 잠금, 함수로만 드나듦)
--      content_heart_scenes  장면(인물, 차례, 이름, 단계, 시간대, 배경, 대본, 결말인지, 장식품, AI 대화에 넘길 소식, 결말 뒤 말투). 관리 화면에서 고친다
--      player_heart_scenes   누가 어느 장면을 봤는지와 적어 둔 고른 말
--   2. 새 함수: heart_scenes(내가 볼 다음 장면과 본 장면, 받은 장식품), heart_scene_ready(장면 대본 받기, 본 장면은 다시 보기),
--      heart_scene_done(다 봤다고 적기). 속 함수 heart_slot, heart_need, heart_flags, heart_script_problem, heart_line_problem
--      단계(친밀도), 시간대(한국 시각), 앞 장면을 봤는지, 그 사람이 있는 맵인지는 서버가 본다. 장면을 봐도 친밀도 점수와 골드는 바뀌지 않는다.
--   3. 대본에서 "내가 한 일이 있을 때만 보이는 말"의 조건은 heart_flags 한 곳에서 정한다. 광석, 만든 음식, 주방 설비는 아직 없어 늘 거짓이다.
--   4. 연애 장면(kind = 'romance')은 content_npcs.romance가 true인 인물에게만 넣을 수 있다(표의 트리거가 막고, 함수도 다시 본다).
--   5. ai_talk_facts: 최근에 본 장면을 소식으로 더한다(2026-12-24 운영의 정의에서 이 줄만 더함).
--      ai_talk_scene: 결말을 본 사람에게는 그 인물의 태도 글 뒤에 "결말 뒤 말투"를 붙인다(2026-12-24 운영의 정의에서 이 줄만 더함).
--   6. 윤다희와 바리스타의 카드: stage4 끝에 장면에 나온 사정 한두 문장, special_rules에 함께한 일을 부정하지 않는다는 문장.
-- 바뀌지 않는 것: 친밀도 점수와 하루 상한, 선물, AI 대화의 규칙 글, 다른 인물의 카드.
--
-- 대본(script) 쓰는 법: 줄의 배열이고, 줄 하나는 아래 가운데 하나다.
--   {"글": "대사"}                      그 장면 인물의 대사. "표정": "기본|웃음|설렘|시무룩"(없으면 기본), "누가": "다른 인물의 id"(없으면 그 장면 인물)
--   {"지문": "(걷는다.)"}                이름표 없이 나오는 글
--   {"고르기": [{"글": "내 말", "답": [줄, …], "다음": "이름", "적기": "열쇠=값", "조건": "조건 이름"}, …]}   둘에서 넷. 글만 꼭 있어야 한다
--   {"여기": "이름"} 자리 이름, {"다음": "이름"} 그 자리로 건너뜀, {"배경": "그림 이름"} 배경을 바꿈
--   대사와 지문에 "조건": "조건 이름"을 붙이면 그 일을 한 사람에게만, "기억": "열쇠=값"을 붙이면 그 말을 골랐던 사람에게만 보인다.
--   {이름}은 플레이어의 닉네임으로 바뀐다. 조건 이름은 heart_flags 함수에 있는 것만 쓸 수 있다.
--
-- 두 번 실행해도 같은 결과다(표와 함수는 있으면 그대로 다시 만들고, 장면 줄은 없을 때만 넣고, 카드 글은 그 문장이 없을 때만 붙인다).
-- 되돌리기: D:\its-sandbox-notes\open-sql\rollback\20261227200000_heart_scenes_rollback.sql (플레이어가 본 장면 기록이 지워진다)

begin;
set local lock_timeout = '5s';

do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'content_npcs' and column_name = 'romance') then
    raise exception '먼저 20261225600000_vn_talk.sql을 실행해야 합니다(content_npcs.romance 칸이 없습니다).';
  end if;
end $$;

-- ───────── 1. 표 ─────────
create table if not exists public.content_heart_scenes (
  npc_id text not null references public.content_npcs (id),
  seq smallint not null check (seq between 1 and 9),
  title text not null check (char_length(title) between 1 and 20),
  kind text not null default 'romance' check (kind in ('romance', 'story')),
  stage smallint not null check (stage between 1 and 5),
  slot text not null default 'any' check (slot in ('any', 'morning', 'day', 'dusk', 'night')),
  backdrop text not null default '' check (backdrop ~ '^[a-z0-9-]{0,30}$'),
  script jsonb not null,
  ending boolean not null default false,
  decor text check (decor ~ '^[a-z0-9_]{2,40}$'),
  fact text not null default '' check (char_length(fact) <= 80),
  after_tone text not null default '' check (char_length(after_tone) <= 300),
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (npc_id, seq)
);
comment on table public.content_heart_scenes is '하트 이벤트 장면. 대본(script) 쓰는 법은 SQL 20261227200000_heart_scenes.sql 머리말에 있습니다.';
comment on column public.content_heart_scenes.kind is 'romance 연애 장면(content_npcs.romance가 true인 인물만), story 연애가 아닌 이야기';
comment on column public.content_heart_scenes.stage is '열리는 단계: 1 안면, 2 친숙, 3 친구, 4 가까운 친구, 5 가득(최대 점수)';
comment on column public.content_heart_scenes.slot is '열리는 때(한국 시각): any 늘, morning 6~10시, day 10~17시, dusk 17~20시, night 20~6시';
comment on column public.content_heart_scenes.backdrop is '처음 배경 그림 이름(public/sprites/talk-bg). 대본의 {"배경": …}으로 바꿀 수 있습니다';
comment on column public.content_heart_scenes.decor is '이 장면을 보면 인벤토리 꾸미기에 나오는 장식품(블록 id)';
comment on column public.content_heart_scenes.fact is 'AI 대화에 넘기는 소식. 앞에 "어제", "며칠 전" 같은 말이 붙습니다';
comment on column public.content_heart_scenes.after_tone is '이 장면(결말)을 본 사람과 이야기할 때 태도 글 뒤에 붙는 글';

create table if not exists public.player_heart_scenes (
  player uuid not null references public.profiles (id) on delete cascade,
  npc text not null references public.content_npcs (id),
  seq smallint not null,
  started_at timestamptz not null default now(),
  seen_at timestamptz,
  picks jsonb not null default '{}'::jsonb,
  primary key (player, npc, seq)
);

alter table public.content_heart_scenes enable row level security;
alter table public.player_heart_scenes enable row level security;
revoke all on public.content_heart_scenes, public.player_heart_scenes from public, anon, authenticated;

create or replace trigger content_touch before update on public.content_heart_scenes for each row execute function public.content_touch('npc_id');

-- ───────── 2. 속 함수 ─────────
-- 한국 시각의 때(낚시와 같은 구간): morning 6~10시, day 10~17시, dusk 17~20시, night 20~6시
create or replace function public.heart_slot(at timestamptz)
returns text
language sql stable set search_path = ''
as $$
  select case when h >= 6 and h < 10 then 'morning' when h >= 10 and h < 17 then 'day' when h >= 17 and h < 20 then 'dusk' else 'night' end
  from (select extract(hour from at at time zone 'Asia/Seoul')::integer as h) t;
$$;

-- 그 단계에 닿는 점수. 5는 최대 점수
create or replace function public.heart_need(st integer)
returns integer
language sql stable set search_path = ''
as $$
  select case when st >= 5 then public.npc_max_points() else (select s.min_points from public.content_affinity_stages s where s.stage = st) end;
$$;

-- 내가 한 일(대본의 "조건"). 새 놀이가 생기면 여기 한 곳만 고친다.
create or replace function public.heart_flags(who uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    '물고기를_낚은_적', exists (select 1 from public.fish_book b where b.player = who and b.caught > 0),
    '물고기를_가짐', exists (select 1 from public.fish_stock t where t.player = who and t.count > 0),
    '감자를_거둔_적', exists (select 1 from public.farm_stock f where f.player = who and f.crop = 'potato' and f.kind <> 'seed'),
    -- 아래 셋은 아직 없는 놀이라 늘 거짓이다(광산, 요리, 주방 설비)
    '주석을_캔_적', false,
    '옥수수_수프를_가짐', false,
    '구리_팬이_있음', false);
$$;

-- 대사나 지문 한 줄이 바른지. 바르면 null, 아니면 까닭
create or replace function public.heart_line_problem(item jsonb)
returns text
language plpgsql stable set search_path = ''
as $$
declare
  k text;
  body text;
begin
  if jsonb_typeof(item) <> 'object' then
    return '중괄호로 묶은 줄이 아닙니다';
  end if;
  for k in select jsonb_object_keys(item) loop
    if k <> all (array['누가', '표정', '글', '지문', '조건', '기억']) then
      return '모르는 칸: ' || k;
    end if;
  end loop;
  if (item ? '글') = (item ? '지문') then
    return '"글"과 "지문" 가운데 하나만 있어야 합니다';
  end if;
  body := coalesce(item ->> '글', item ->> '지문');
  if jsonb_typeof(coalesce(item -> '글', item -> '지문')) <> 'string' or char_length(body) not between 1 and 200 then
    return '글은 1~200자여야 합니다';
  end if;
  if item ? '지문' and (item ? '누가' or item ? '표정') then
    return '지문에는 "누가"와 "표정"을 쓰지 않습니다';
  end if;
  if item ? '표정' and (item ->> '표정') <> all (array['기본', '웃음', '설렘', '시무룩']) then
    return '표정은 기본, 웃음, 설렘, 시무룩 가운데 하나입니다';
  end if;
  if item ? '누가' and not exists (select 1 from public.content_npcs n where n.id = item ->> '누가') then
    return '"누가"에 없는 인물 id: ' || (item ->> '누가');
  end if;
  if item ? '조건' and not (public.heart_flags(null) ? (item ->> '조건')) then
    return '없는 조건 이름: ' || (item ->> '조건');
  end if;
  if item ? '기억' and (item ->> '기억') !~ '^[^=]{1,10}=[^=]{1,10}$' then
    return '"기억"은 열쇠=값 꼴입니다';
  end if;
  return null;
end;
$$;

-- 대본 전체가 바른지. 바르면 null, 아니면 몇째 줄이 왜 틀렸는지
create or replace function public.heart_script_problem(script jsonb)
returns text
language plpgsql stable set search_path = ''
as $$
declare
  item jsonb;
  opt jsonb;
  sub jsonb;
  k text;
  n integer := 0;
  labels text[];
  why text;
  always integer;
begin
  if jsonb_typeof(script) <> 'array' or jsonb_array_length(script) = 0 then
    return '대본은 줄의 배열이어야 합니다';
  end if;
  if jsonb_array_length(script) > 200 then
    return '대본이 너무 깁니다(200줄까지)';
  end if;
  select coalesce(array_agg(e ->> '여기'), '{}') into labels from jsonb_array_elements(script) e where jsonb_typeof(e) = 'object' and e ? '여기';
  for item in select e from jsonb_array_elements(script) e loop
    n := n + 1;
    if jsonb_typeof(item) <> 'object' then
      return n || '번째 줄: 중괄호로 묶은 줄이 아닙니다';
    end if;
    if item ? '고르기' then
      if item - '고르기' <> '{}'::jsonb or jsonb_typeof(item -> '고르기') <> 'array' or jsonb_array_length(item -> '고르기') not between 2 and 4 then
        return n || '번째 줄: "고르기"는 말 둘에서 넷의 배열이고 다른 칸과 함께 쓰지 않습니다';
      end if;
      always := 0;
      for opt in select e from jsonb_array_elements(item -> '고르기') e loop
        if jsonb_typeof(opt) <> 'object' or jsonb_typeof(opt -> '글') is distinct from 'string' or char_length(opt ->> '글') not between 1 and 60 then
          return n || '번째 줄: 고르는 말마다 "글"(1~60자)이 있어야 합니다';
        end if;
        for k in select jsonb_object_keys(opt) loop
          if k <> all (array['글', '답', '다음', '적기', '조건']) then
            return n || '번째 줄 고르기: 모르는 칸 ' || k;
          end if;
        end loop;
        if opt ? '다음' and not ((opt ->> '다음') = any (labels)) then
          return n || '번째 줄 고르기: 없는 자리 이름 ' || (opt ->> '다음');
        end if;
        if opt ? '적기' and (opt ->> '적기') !~ '^[^=]{1,10}=[^=]{1,10}$' then
          return n || '번째 줄 고르기: "적기"는 열쇠=값 꼴입니다';
        end if;
        if opt ? '조건' then
          if not (public.heart_flags(null) ? (opt ->> '조건')) then
            return n || '번째 줄 고르기: 없는 조건 이름 ' || (opt ->> '조건');
          end if;
        else
          always := always + 1;
        end if;
        if opt ? '답' then
          if jsonb_typeof(opt -> '답') <> 'array' then
            return n || '번째 줄 고르기: "답"은 줄의 배열입니다';
          end if;
          for sub in select e from jsonb_array_elements(opt -> '답') e loop
            why := public.heart_line_problem(sub);
            if why is not null then
              return n || '번째 줄 고르기의 답: ' || why;
            end if;
          end loop;
        end if;
      end loop;
      if always < 2 then
        return n || '번째 줄: 조건 없이 늘 보이는 말이 둘은 있어야 합니다';
      end if;
    elsif item ? '여기' or item ? '배경' then
      if (select count(*) from jsonb_object_keys(item)) <> 1 or jsonb_typeof(coalesce(item -> '여기', item -> '배경')) <> 'string'
        or coalesce(item ->> '여기', item ->> '배경') !~ '^[a-z0-9가-힣-]{1,30}$' then
        return n || '번째 줄: "여기"나 "배경"은 이름 하나만 적습니다';
      end if;
    elsif item ? '다음' then
      if item - '다음' <> '{}'::jsonb or not ((item ->> '다음') = any (labels)) then
        return n || '번째 줄: "다음"에 적은 자리 이름이 없거나 다른 칸이 함께 있습니다';
      end if;
    else
      why := public.heart_line_problem(item);
      if why is not null then
        return n || '번째 줄: ' || why;
      end if;
    end if;
  end loop;
  return null;
end;
$$;

-- 장면 줄을 넣거나 고칠 때: 연애 장면은 romance 인물만, 대본은 바른 꼴만
create or replace function public.content_heart_scenes_check()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  why text;
begin
  if new.kind = 'romance' and not coalesce((select n.romance from public.content_npcs n where n.id = new.npc_id), false) then
    raise exception '이 인물에게는 연애 장면을 넣을 수 없습니다(content_npcs.romance가 꺼져 있음). kind를 story로 하세요.';
  end if;
  why := public.heart_script_problem(new.script);
  if why is not null then
    raise exception '대본을 확인하세요. %', why;
  end if;
  return new;
end;
$$;
create or replace trigger content_heart_scenes_check before insert or update on public.content_heart_scenes
  for each row execute function public.content_heart_scenes_check();

-- ───────── 3. 화면이 부르는 함수 ─────────
-- 내 하트 이벤트: 인물마다 다음에 볼 장면(필요한 점수와 때), 본 장면(추억), 받은 장식품
create or replace function public.heart_scenes()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with live as (
    select s.*, n.name, n.sort from public.content_heart_scenes s join public.content_npcs n on n.id = s.npc_id
    where s.enabled and n.enabled and (s.kind <> 'romance' or n.romance)
  ), seen as (
    select h.* from public.player_heart_scenes h where h.player = auth.uid() and h.seen_at is not null
  ), upcoming as (
    select distinct on (l.npc_id) l.npc_id, l.seq, l.stage, l.slot from live l
    where not exists (select 1 from seen h where h.npc = l.npc_id and h.seq = l.seq)
    order by l.npc_id, l.seq
  )
  select jsonb_build_object(
    'now', floor(extract(epoch from now()) * 1000),
    'next', coalesce((select jsonb_agg(jsonb_build_object('npc', u.npc_id, 'seq', u.seq, 'need', public.heart_need(u.stage), 'slot', u.slot) order by u.npc_id) from upcoming u), '[]'::jsonb),
    'seen', coalesce((select jsonb_agg(jsonb_build_object('npc', l.npc_id, 'name', l.name, 'seq', l.seq, 'title', l.title, 'ending', l.ending) order by l.sort, l.seq)
      from seen h join live l on l.npc_id = h.npc and l.seq = h.seq), '[]'::jsonb),
    'decor', coalesce((select jsonb_agg(l.decor order by l.sort, l.seq) from seen h join live l on l.npc_id = h.npc and l.seq = h.seq where l.decor is not null), '[]'::jsonb))
  where auth.uid() is not null;
$$;

-- 장면 대본을 받는다. seq가 없으면 다음에 볼 장면(단계, 때, 있는 맵을 봄), 이미 본 장면의 seq면 다시 보기.
create or replace function public.heart_scene_ready(npc text, seq integer default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  here text;
  want integer;
  s public.content_heart_scenes%rowtype;
  pts integer;
  again boolean := false;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select p.map into here from public.profiles p where p.id = me for update;
  if not exists (select 1 from public.content_npcs n where n.id = heart_scene_ready.npc and n.enabled) then
    raise exception 'unknown npc';
  end if;
  -- 아직 보지 않은 가장 앞 장면
  select min(c.seq) into want from public.content_heart_scenes c join public.content_npcs n on n.id = c.npc_id
    where c.npc_id = heart_scene_ready.npc and c.enabled and (c.kind <> 'romance' or n.romance)
      and not exists (select 1 from public.player_heart_scenes h where h.player = me and h.npc = c.npc_id and h.seq = c.seq and h.seen_at is not null);
  if heart_scene_ready.seq is not null and (want is null or heart_scene_ready.seq <> want) then
    again := true;
    want := heart_scene_ready.seq;
  end if;
  select c.* into s from public.content_heart_scenes c join public.content_npcs n on n.id = c.npc_id
    where c.npc_id = heart_scene_ready.npc and c.seq = want and c.enabled and (c.kind <> 'romance' or n.romance);
  if not found then
    raise exception 'not ready';
  end if;
  if again then
    if not exists (select 1 from public.player_heart_scenes h where h.player = me and h.npc = s.npc_id and h.seq = s.seq and h.seen_at is not null) then
      raise exception 'not ready';
    end if;
  else
    if here is null or not (here = any (public.npc_maps(s.npc_id))) then
      raise exception 'not here';
    end if;
    select a.points into pts from public.npc_affinity a where a.player = me and a.npc = s.npc_id;
    if pts is null or pts < public.heart_need(s.stage) or (s.slot <> 'any' and s.slot <> public.heart_slot(now())) then
      raise exception 'not ready';
    end if;
    insert into public.player_heart_scenes as h (player, npc, seq) values (me, s.npc_id, s.seq)
      on conflict on constraint player_heart_scenes_pkey do update set started_at = now();
  end if;
  return jsonb_build_object(
    'npc', s.npc_id, 'seq', s.seq, 'title', s.title, 'slot', s.slot, 'backdrop', s.backdrop, 'script', s.script, 'ending', s.ending, 'again', again,
    'flags', public.heart_flags(me),
    -- 앞 장면들에서 적어 둔 고른 말(같은 열쇠는 뒤 장면 것)
    'memory', coalesce((select jsonb_object_agg(m.key, m.value) from (
      select distinct on (e.key) e.key, e.value from public.player_heart_scenes h, jsonb_each_text(h.picks) e
      where h.player = me and h.npc = s.npc_id and h.seq < s.seq and h.seen_at is not null order by e.key, h.seq desc) m), '{}'::jsonb),
    'cast', (select jsonb_object_agg(n.id, n.name) from public.content_npcs n
      where n.id = s.npc_id or n.id in (select v #>> '{}' from jsonb_path_query(s.script, '$.**."누가"') v)));
end;
$$;

-- 장면을 끝까지 봤다. 서버가 단계와 앞 장면을 다시 보고 적는다. 이미 본 장면이면(다시 보기) 아무것도 바꾸지 않는다.
create or replace function public.heart_scene_done(npc text, seq integer, picks jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  h public.player_heart_scenes%rowtype;
  s public.content_heart_scenes%rowtype;
  pts integer;
  kept jsonb := coalesce(heart_scene_done.picks, '{}'::jsonb);
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  perform 1 from public.profiles p where p.id = me for update;
  select x.* into h from public.player_heart_scenes x where x.player = me and x.npc = heart_scene_done.npc and x.seq = heart_scene_done.seq for update;
  if not found then
    raise exception 'not started';
  end if;
  select c.* into s from public.content_heart_scenes c join public.content_npcs n on n.id = c.npc_id
    where c.npc_id = h.npc and c.seq = h.seq and c.enabled and (c.kind <> 'romance' or n.romance);
  if not found then
    raise exception 'not ready';
  end if;
  if h.seen_at is not null then
    return jsonb_build_object('seen', true, 'again', true, 'title', s.title, 'ending', s.ending);
  end if;
  if h.started_at < now() - interval '3 hours' then
    raise exception 'not started';
  end if;
  -- 앞 장면을 모두 봤는지, 단계에 닿았는지
  if exists (select 1 from public.content_heart_scenes c where c.npc_id = s.npc_id and c.seq < s.seq and c.enabled
      and not exists (select 1 from public.player_heart_scenes x where x.player = me and x.npc = c.npc_id and x.seq = c.seq and x.seen_at is not null)) then
    raise exception 'not ready';
  end if;
  select a.points into pts from public.npc_affinity a where a.player = me and a.npc = s.npc_id;
  if pts is null or pts < public.heart_need(s.stage) then
    raise exception 'not ready';
  end if;
  -- 적어 둘 말은 대본의 "적기"에 있는 것만
  if jsonb_typeof(kept) <> 'object' or (select count(*) from jsonb_object_keys(kept)) > 8
    or exists (select 1 from jsonb_each(kept) e where jsonb_typeof(e.value) <> 'string'
      or not ((e.key || '=' || (e.value #>> '{}')) in (select v #>> '{}' from jsonb_path_query(s.script, '$.**."적기"') v))) then
    raise exception 'bad picks';
  end if;
  update public.player_heart_scenes x set seen_at = now(), picks = kept where x.player = me and x.npc = s.npc_id and x.seq = s.seq;
  return jsonb_build_object('seen', true, 'again', false, 'title', s.title, 'ending', s.ending, 'decor', s.decor);
end;
$$;

revoke all on function public.heart_slot(timestamptz), public.heart_need(integer), public.heart_flags(uuid), public.heart_line_problem(jsonb),
  public.heart_script_problem(jsonb), public.content_heart_scenes_check(), public.heart_scenes(), public.heart_scene_ready(text, integer),
  public.heart_scene_done(text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.heart_scenes(), public.heart_scene_ready(text, integer), public.heart_scene_done(text, integer, jsonb) to authenticated;

-- ───────── 4. AI 대화 ─────────
-- 소식: 2026-12-24 운영의 정의에 '본 장면' 줄만 더했다
CREATE OR REPLACE FUNCTION public.ai_talk_facts(who uuid, target_npc text, today date, cfg jsonb)
 RETURNS TABLE(key text, say text, weight numeric)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with me as (
    select p.*, today - public.ai_num(cfg, 'ai.facts_days', 14)::integer as since from public.profiles p where p.id = who
  ), happened as (
    select 'map:' || v.map as key, (v.first_at at time zone 'Asia/Seoul')::date as day, v.name || '에 다녀옴' as say
    from public.player_map_visits v where v.player = who
    union all
    select 'gift:' || a.last_gift_day || ':' || a.last_gift, a.last_gift_day, '이 NPC에게 선물을 줌: ' || coalesce(
      case g.item_kind when 'stash' then (select l.name from public.loot l where l.item = g.item)
        when 'crop' then (select c.name from public.crops c where c.id = g.item)
        when 'potion' then (select o.name from public.potions o where o.id = g.item)
        when 'treat' then '펫 간식'
        when 'souvenir' then (select s.name from public.content_souvenirs s where s.id = g.item) end, '작은 물건')
    from public.npc_affinity a join public.content_gift_bundles g on g.id = a.last_gift
    where a.player = who and a.npc = target_npc and a.last_gift_day < today
    union all
    select 'forge:' || p.best_forge, (p.best_forge_at at time zone 'Asia/Seoul')::date, '무기를 +' || p.best_forge || '까지 강화함'
    from me p where p.best_forge >= 5 and p.best_forge_at is not null
    union all
    select 'boss:' || b.zone, (b.first_at at time zone 'Asia/Seoul')::date, '모험에서 보스를 이김: ' || z.name
    from public.adventure_bosses b join public.adventure_zones z on z.id = b.zone where b.player = who
    union all
    -- 하트 이벤트(2026-12-24): 이 NPC와 본 장면
    select 'heart:' || h.npc || ':' || h.seq, (h.seen_at at time zone 'Asia/Seoul')::date, s.fact
    from public.player_heart_scenes h join public.content_heart_scenes s on s.npc_id = h.npc and s.seq = h.seq
    where h.player = who and h.npc = target_npc and h.seen_at is not null and s.enabled and s.fact <> ''
  )
  select h.key, public.ai_day_word(today - h.day) || ' ' || h.say, 3
  from (select x.*, row_number() over (partition by split_part(x.key, ':', 1) order by x.day desc, x.key) as nth from happened x, me where x.day between me.since and today) h
  where h.nth <= 3
  union all
  select 'level:' || floor(p.level), '플레이어의 지금 레벨은 ' || floor(p.level), 1 from me p where p.level between 10 and 9999999
  union all
  -- 펫 이름은 플레이어가 지은 글이라 글자와 낱말을 보고, 닉네임이 들어 있으면 이름을 뺀다
  select 'pet:' || k.kind || ':' || coalesce(k.name, ''), '플레이어가 키우는 펫: ' || k.kind || coalesce(', 이름은 ' || k.name, ''), 1
  from (
    select n.kind, case when c.name <> n.kind and c.name ~ '^[가-힣A-Za-z0-9 ]+$' and public.ai_talk_bad_words(c.name, null) is null
        and strpos(lower(replace(c.name, ' ', '')), lower(replace(p.nickname, ' ', ''))) = 0
        and strpos(lower(replace(p.nickname, ' ', '')), lower(replace(c.name, ' ', ''))) = 0 then c.name end as name
    from me p
    join (values ('dog', '황토색 강아지'), ('dog_brown', '갈색 강아지'), ('cat', '고양이'), ('blackcat', '검은 고양이'),
      ('rabbit', '토끼'), ('fox', '여우'), ('panda', '판다'), ('penguin', '펭귄')) n(id, kind) on n.id = p.pet
    left join public.pet_care c on c.player = p.id
  ) k
  union all
  select 'home', '플레이어는 빌라에 방이 있음', 1 from me p where exists (select 1 from public.villa_rooms r where r.owner = p.id)
  union all
  select 'farm:' || f.crop, '플레이어가 농장에 심어 둔 것: ' || c.name, 1
  from (select l.crop from public.farm_plots l where l.owner = who and l.crop is not null order by l.planted_at desc nulls last limit 1) f
  join public.crops c on c.id = f.crop;
$function$;

-- 장면: 2026-12-24 운영의 정의에서 stage_attitude 끝에 '결말 뒤 말투'만 붙였다
CREATE OR REPLACE FUNCTION public.ai_talk_scene(who uuid, card content_npc_cards, stage integer, snow boolean, with_time boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_strip_nulls(jsonb_build_object(
    'time_band', case when not with_time then null when k.h >= 6 and k.h < 11 then '아침' when k.h >= 11 and k.h < 17 then '낮'
      when k.h >= 17 and k.h < 19 then '노을' when k.h >= 4 and k.h < 6 then '새벽' else '밤' end,
    'season', case when not with_time then null when k.m between 3 and 5 then '봄' when k.m between 6 and 8 then '여름' when k.m between 9 and 11 then '가을' else '겨울' end,
    'snow', case when with_time then coalesce(snow, false) end,
    'special_day', case when not with_time then null when k.m = 12 and k.d in (24, 25) then '크리스마스' when k.m = 1 and k.d = 1 then '새해 첫날' end,
    'location', (select case p.map when 'plains' then '시작마을' when 'tower1' then '아이티공간 1층 카페 ITS''room' when 'mart' then '상점'
      when 'smithy' then '대장간' when 'farmcoop' then '농협' when 'farm' then '농장' when 'clinic' then '성형외과' when 'casino' then '인생한방 도박장'
      when 'labor' then '노동청' when 'exchange' then '증권거래소' when 'fishing' then '낚시터' when 'campfire' then '캠프파이어'
      -- 언덕 맵처럼 위에 없는 맵: 그 맵에 서 있는 이 NPC의 장소 이름(content_npcs.place)
      else (select n.place from public.content_npcs n where n.id = (card).npc_id and p.map = any (n.maps)) end
      from public.profiles p where p.id = who),
    'stage', stage,
    'stage_attitude', case stage when 0 then (card).stage0 when 1 then (card).stage1 when 2 then (card).stage2 when 3 then (card).stage3 else (card).stage4 end
      -- 하트 이벤트(2026-12-24): 결말을 본 사람에게는 결말 뒤 말투를 붙인다
      || coalesce((select ' ' || string_agg(s.after_tone, ' ' order by s.seq) from public.player_heart_scenes h
          join public.content_heart_scenes s on s.npc_id = h.npc and s.seq = h.seq
          where h.player = who and h.npc = (card).npc_id and h.seen_at is not null and s.enabled and s.after_tone <> ''), '')))
  from (select extract(hour from n.t)::integer as h, extract(month from n.t)::integer as m, extract(day from n.t)::integer as d
        from (select now() at time zone 'Asia/Seoul' as t) n) k;
$function$;

-- ───────── 5. 카드: 장면에 나온 사정, 함께한 일을 부정하지 않기 ─────────
with v (npc_id, add4, add_rule) as (values
    ('resident_08', $q$밤 호숫가에서 가끔 낚시를 하지만 잘하지는 못한다. 마을에 올 때 가져온 작은 손등을 아껴 산책할 때 들고 다닌다.$q$,
      $q$플레이어와 함께한 일(소식에 나오는 산책, 낚시, 손등을 고친 일)은 있었던 일로 말하고, 새 약속은 만들지 않는다.$q$),
    ('barista', $q$어릴 때 집이 조용했고 밥 먹을 때만은 다 같이 앉았다. 그래서 맛 이야기를 같이 앉아 있다는 뜻으로 여긴다. 쉬는 날에는 직접 음식을 만들어 보기도 한다.$q$,
      $q$플레이어와 함께한 일(소식에 나오는 것)은 있었던 일로 말하고, 새 약속은 만들지 않는다.$q$)
)
update public.content_npc_cards c
   set stage4 = case when position(v.add4 in c.stage4) = 0 then c.stage4 || ' ' || v.add4 else c.stage4 end,
       special_rules = case when position(v.add_rule in c.special_rules) = 0 then c.special_rules || ' ' || v.add_rule else c.special_rules end
  from v where c.npc_id = v.npc_id and (position(v.add4 in c.stage4) = 0 or position(v.add_rule in c.special_rules) = 0);

-- ───────── 6. 견본 장면: 윤다희(resident_08) 넷, 바리스타 넷. 이미 있는 줄은 건드리지 않는다(관리 화면에서 고친 대본을 덮지 않음) ─────────
insert into public.content_heart_scenes (npc_id, seq, title, kind, stage, slot, backdrop, ending, decor, fact, after_tone, script) values
('resident_08', 1, '발소리', 'romance', 2, 'night', 'town-night', false, null, $q$플레이어와 밤길을 같이 걸음$q$, '', $j$[
  {"글": "이 시간에 걷는 사람이 저 말고 또 있네요."},
  {"글": "가로등이 여기까지만 켜져 있어서, 이 길은 늘 조용한 편이에요."},
  {"고르기": [
    {"글": "같이 걸어도 될까요?", "다음": "같이"},
    {"글": "저는 저쪽 길로 갈게요.", "다음": "따로"}
  ]},
  {"여기": "같이"},
  {"글": "괜찮아요. 다만 저는 말을 많이 하지 않아요."},
  {"지문": "(나란히 걷는다. 한동안 발소리만 난다.)"},
  {"글": "말없이 걷는 게 불편하지 않으세요?"},
  {"고르기": [
    {"글": "편한데요.", "답": [{"표정": "웃음", "글": "다행이에요. 어색한 걸 메우려고 말을 꺼내는 건 서로 힘드니까요."}]},
    {"글": "조금 어색하긴 해요.", "답": [{"표정": "웃음", "글": "솔직하네요. 어색하면 어색한 대로 걸어도 괜찮아요."}]}
  ]},
  {"다음": "함께"},
  {"여기": "따로"},
  {"글": "네. 각자 편한 길이 있는 거죠."},
  {"지문": "(다른 길로 걷는다. 조금 뒤, 갈림길에서 다시 마주친다.)"},
  {"표정": "웃음", "글": "길이 결국 여기서 만나네요. 이 마을은 그렇더라고요."},
  {"여기": "함께"},
  {"글": "저는 저기 다리까지만 갔다가 돌아가요."},
  {"글": "걷고 들어가면 따뜻한 걸 한 그릇 먹어요. 옥수수 수프 같은 거요. 그러면 하루가 잘 마무리되는 것 같아서요."},
  {"표정": "웃음", "글": "다음에 또 마주치면, 그때도 인사는 할게요."}
]$j$),
('resident_08', 2, '밤낚시', 'romance', 3, 'night', 'lake-night', false, null, $q$플레이어와 밤 호숫가에서 같이 낚시를 함$q$, '', $j$[
  {"글": "여기서 보네요. 밤에는 호수가 더 조용해서 가끔 와요."},
  {"글": "낚시는 잘 못해요. 찌를 보고 있으면 생각이 줄어들어서 하는 거예요."},
  {"고르기": [
    {"글": "옆에 앉아도 돼요?", "답": [{"글": "네. 그쪽이 바람이 덜 불어요."}]},
    {"글": "방해 안 하고 구경만 할게요.", "답": [{"표정": "웃음", "글": "구경할 만한 솜씨는 아닌데요. 앉으세요."}]},
    {"글": "저도 요즘 낚시를 해요.", "조건": "물고기를_낚은_적", "답": [{"표정": "웃음", "글": "그래요? 그럼 저보다 낫겠네요. 저는 아직 한 마리도 못 올렸거든요."}]}
  ]},
  {"지문": "(물이 잔잔하다. 한참 뒤, 찌가 조금 움직인다.)"},
  {"글": "어, 지금…"},
  {"고르기": [
    {"글": "지금 당겨요.", "적기": "낚시=놓침", "다음": "당김"},
    {"글": "조금만 더 기다려요.", "적기": "낚시=올림", "다음": "기다림"}
  ]},
  {"여기": "당김"},
  {"지문": "(줄이 팽팽해졌다가 힘없이 풀린다.)"},
  {"표정": "시무룩", "글": "놓쳤네요."},
  {"표정": "웃음", "글": "괜찮아요. 잡으려고 온 건 아니니까요."},
  {"다음": "함께"},
  {"여기": "기다림"},
  {"지문": "(찌가 한 번 더, 깊이 잠긴다. 다희가 천천히 줄을 올린다. 작은 피라미 한 마리.)"},
  {"표정": "웃음", "글": "처음이에요. 제 손으로 올린 건."},
  {"글": "놓아줄게요. 오늘은 이걸로 충분해요."},
  {"여기": "함께"},
  {"글": "혼자 오면 조용해서 좋아요."},
  {"표정": "설렘", "글": "누가 옆에 있으면… 조용한데 덜 춥네요. 그건 오늘 처음 알았어요."}
]$j$),
('resident_08', 3, '등', 'romance', 4, 'dusk', 'town-day', false, null, $q$플레이어와 대장간에 가서 손등의 부러진 고리를 고침$q$, '', $j$[
  {"글": "마침 잘 만났어요. 물어볼 게 있었거든요."},
  {"지문": "(다희가 작은 손등을 내민다. 손잡이 고리가 부러져 있다.)"},
  {"표정": "시무룩", "글": "산책할 때 드는 등인데 고리가 부러졌어요. 오래 쓴 거라 새로 사고 싶지는 않고요."},
  {"고르기": [
    {"글": "대장간에 같이 가 볼까요?"},
    {"글": "오늘은 제가 들고 걸을까요.", "답": [{"표정": "웃음", "글": "그것도 방법이네요. 그래도 고치긴 해야 하니까, 같이 가 주실래요?"}]},
    {"글": "광산에서 캔 주석이 있어요. 대장간에 가 봐요.", "조건": "주석을_캔_적", "답": [{"표정": "웃음", "글": "광산까지 다니세요? 그럼 부탁해도 될까요."}]}
  ]},
  {"배경": "smithy"},
  {"지문": "(대장간. 대장장이가 등을 받아 든다.)"},
  {"누가": "smith", "글": "고리만 새로 달면 되겠습니다. 잠깐 기다리십시오."},
  {"누가": "smith", "표정": "웃음", "조건": "주석을_캔_적", "글": "이 주석, 직접 캐신 겁니까. 고리 하나는 나오고도 남지요."},
  {"지문": "(망치 소리가 몇 번 난다. 등이 돌아온다.)"},
  {"글": "이 등은 이 마을에 올 때 가져온 거예요. 혼자 지내기로 하고 처음 산 물건이라, 저한테는 의미가 좀 있어요."},
  {"글": "혼자 있는 시간이 필요하다고 하면, 사람이 싫으냐고 묻는 분들이 있어요."},
  {"글": "그게 아니라, 혼자 있을 때 제가 어떤 사람인지 제일 잘 보여서요."},
  {"고르기": [
    {"글": "지금은 어떤 사람 같아요?", "답": [{"표정": "설렘", "글": "옆에 누가 있는데도 저 같은 사람이요. 그게 요즘 좀 신기해요."}]},
    {"글": "저는 그 말 이해해요.", "답": [{"표정": "웃음", "글": "설명을 안 해도 되는 사람이 있다는 게 편하네요."}]}
  ]},
  {"글": "등, 고마워요."},
  {"표정": "설렘", "글": "다음 산책은 제가 먼저 말할게요."}
]$j$),
('resident_08', 4, '나란히', 'romance', 5, 'night', 'lake-night', true, 'he_dahee_lantern', $q$플레이어와 밤 호숫가를 같이 걸으며 마음을 이야기함$q$,
  $q$플레이어와는 서로 마음을 확인한 특별한 사이다. 밤 산책에서 돌아오는 길을 같이 걷기로 했다. 전보다 편하게 말하고, 그날 있었던 일을 먼저 꺼내기도 한다.$q$, $j$[
  {"글": "와 줬네요."},
  {"표정": "설렘", "글": "제가 먼저 걷자고 한 건 처음이라, 조금 긴장했어요."},
  {"고르기": [
    {"글": "저도 조금요.", "답": [{"표정": "웃음", "글": "그럼 둘 다 긴장한 채로 걷죠."}]},
    {"글": "천천히 걸어요.", "답": [{"표정": "웃음", "글": "네. 급할 게 없으니까요."}]},
    {"글": "따뜻한 거 가져왔어요.", "조건": "옥수수_수프를_가짐", "답": [{"표정": "설렘", "글": "옥수수 수프네요. 지나가는 말이었는데, 기억해 주는 사람이 있다는 건 이런 기분이군요."}]}
  ]},
  {"지문": "(등 하나를 들고 호숫가를 걷는다.)"},
  {"글": "그날 호수에서요."},
  {"기억": "낚시=올림", "글": "제가 처음 물고기를 올린 날이요."},
  {"기억": "낚시=놓침", "글": "제가 물고기를 놓친 날이요."},
  {"글": "그때 알았어요. 조용해서 좋았던 게, 혼자여서만은 아니었다는 걸요."},
  {"글": "같이 있어도 조용할 수 있는 사람이 있더라고요."},
  {"글": "저는 여전히 혼자 걷는 밤이 필요해요. 그건 바뀌지 않을 거예요."},
  {"표정": "설렘", "글": "그런데 걷고 돌아와서, 오늘 어땠는지 제일 먼저 말하고 싶은 사람이 생겼어요."},
  {"고르기": [
    {"글": "저도 그래요.", "답": [{"표정": "설렘", "글": "다행이에요. 저만 그런 줄 알았거든요."}]},
    {"글": "그럼 돌아오는 길은 같이 걸어요.", "답": [{"표정": "웃음", "글": "가는 길은 혼자, 돌아오는 길은 같이. 좋네요, 그거."}]}
  ]},
  {"표정": "설렘", "글": "손, 잡아도 돼요? 등은 제가 들게요."},
  {"지문": "(등 하나의 불빛으로 두 사람이 다리를 건넌다.)"}
]$j$),
('barista', 1, '마감', 'romance', 2, 'dusk', 'cafe-evening', false, null, $q$마감하던 가게에서 플레이어와 좋아하는 맛 이야기를 함$q$, '', $j$[
  {"표정": "웃음", "글": "어, 손님. 마감 정리 중이에요. 그래도 잠깐 앉았다 가세요."},
  {"글": "오늘 점심을 놓쳐서 지금 먹으려던 참이거든요. 삶은 감자예요. 버터만 조금 올렸어요."},
  {"고르기": [
    {"글": "맛있겠는데요.", "답": [{"표정": "웃음", "글": "그렇죠? 감자는 뭘 안 해도 맛있어요. 저는 고소한 게 제일 좋더라고요."}]},
    {"글": "점심이 그게 다예요?", "답": [{"글": "다예요. 그런데 이게 꽤 든든해요. 복잡한 것보다 이런 게 좋더라고요."}]},
    {"글": "저도 농장에서 감자를 길러요.", "조건": "감자를_거둔_적", "답": [{"표정": "웃음", "글": "정말요? 그럼 갓 캔 감자 맛을 아시겠네요. 그건 사 먹는 거랑 달라요."}]}
  ]},
  {"글": "손님은 어떤 맛을 제일 좋아하세요?"},
  {"고르기": [
    {"글": "달콤한 거요.", "적기": "맛=달콤", "답": [{"표정": "웃음", "글": "달콤한 쪽이군요. 저한테는 고소한 맛 다음이에요. 기억해 둘게요."}]},
    {"글": "고소한 거요.", "적기": "맛=고소", "답": [{"표정": "웃음", "글": "저랑 같네요. 괜히 반갑다."}]},
    {"글": "매운 거요.", "적기": "맛=매운", "답": [{"글": "매운 걸 좋아하시는구나. 저는 잘 못 먹는데, 잘 먹는 사람 보는 건 좋아해요."}]}
  ]},
  {"글": "사람마다 좋아하는 맛이 다른 게 저는 재미있어요."},
  {"표정": "웃음", "글": "다음에 오시면 또 물어볼게요. 맛은 바뀌기도 하니까요."}
]$j$),
('barista', 2, '쉬는 날', 'romance', 3, 'day', 'kitchen', false, null, $q$쉬는 날 플레이어와 생선 감자 튀김을 같이 만들어 먹음$q$, '', $j$[
  {"표정": "웃음", "글": "손님! 여기서 만나네요. 쉬는 날에는 주방을 빌려서 이것저것 만들어 봐요."},
  {"표정": "시무룩", "글": "오늘은 생선 감자 튀김이에요. 그런데 생선 손질이 생각보다 어렵네요."},
  {"고르기": [
    {"글": "제가 감자를 썰게요.", "다음": "썰기"},
    {"글": "옆에서 보고 있을게요.", "다음": "보기"},
    {"글": "제가 낚은 게 있는데, 이걸로 해 볼래요?", "조건": "물고기를_가짐", "다음": "썰기", "답": [{"표정": "웃음", "글": "직접 낚으신 거예요? 싱싱하네요. 이건 잘해야겠다."}]}
  ]},
  {"여기": "썰기"},
  {"지문": "(나란히 서서 감자를 썬다.)"},
  {"표정": "웃음", "글": "두께가 다 다른데요. 괜찮아요, 그게 집에서 만든 맛이에요."},
  {"다음": "함께"},
  {"여기": "보기"},
  {"글": "보는 사람이 있으면 긴장되는데. 그래도 있어 주세요. 혼자 만들면 맛을 물어볼 사람이 없거든요."},
  {"여기": "함께"},
  {"지문": "(기름 소리가 잦아들고, 접시가 나온다.)"},
  {"글": "드셔 보세요. 솔직하게요."},
  {"고르기": [
    {"글": "맛있어요.", "적기": "간=맛있음", "답": [{"표정": "웃음", "글": "정말요? 얼굴 보니까 진짜네요. 다행이다."}]},
    {"글": "조금 짜요.", "적기": "간=짬", "답": [{"표정": "시무룩", "글": "그렇죠? 저도 그 생각 했어요."}, {"표정": "웃음", "글": "솔직하게 말해 줘서 좋아요. 다음에는 덜 넣을게요."}]}
  ]},
  {"글": "가게에서는 늘 정해진 일만 하잖아요. 여기서는 틀려도 되니까 좋아요."},
  {"표정": "설렘", "글": "틀린 걸 같이 먹어 줄 사람이 있으면 더 좋고요."}
]$j$),
('barista', 3, '아침 바다', 'romance', 4, 'morning', 'cape-morning', false, null, $q$플레이어와 아침 바다에서 같이 고등어를 낚음$q$, '', $j$[
  {"표정": "웃음", "글": "와, 정말 오셨네요. 아침 바다는 저도 처음이에요. 고등어가 아침에 올라온다고 해서요."},
  {"지문": "(낚싯대를 드리운다. 파도 소리.)"},
  {"글": "저, 왜 이렇게 먹는 얘기만 하는지 말한 적 없죠."},
  {"글": "어릴 때 집이 좀 조용했어요. 다들 바빠서요. 그런데 밥 먹을 때만은 다 같이 앉았거든요."},
  {"글": "맛있다, 싱겁다, 그런 말이라도 오갔어요. 그래서 저한테는 맛 얘기가 그냥 맛 얘기가 아니에요. 같이 앉아 있다는 뜻이에요."},
  {"고르기": [
    {"글": "그래서 늘 물어봤군요. 뭘 좋아하냐고.", "다음": "물음"},
    {"글": "지금도 같이 앉아 있네요.", "답": [{"표정": "설렘", "글": "그러네요. 밥상은 아니지만요."}], "다음": "함께"}
  ]},
  {"여기": "물음"},
  {"표정": "웃음", "글": "네. 좋아하는 맛을 알면 그 사람을 조금 아는 것 같아서요."},
  {"기억": "맛=달콤", "표정": "웃음", "글": "손님은 달콤한 쪽이었죠. 안 잊었어요."},
  {"기억": "맛=고소", "표정": "웃음", "글": "손님은 고소한 쪽이었죠. 안 잊었어요."},
  {"기억": "맛=매운", "표정": "웃음", "글": "손님은 매운 쪽이었죠. 안 잊었어요."},
  {"여기": "함께"},
  {"지문": "(찌가 잠긴다. 둘이 같이 줄을 올린다. 고등어 한 마리.)"},
  {"표정": "웃음", "글": "잡았다! 이건 구워야 해요. 소금만 쳐서요."},
  {"고르기": [
    {"글": "굽는 건 맡길게요.", "답": [{"표정": "웃음", "글": "맡겨 주세요. 그건 자신 있어요."}]},
    {"글": "이번에는 제가 구워 볼까요.", "답": [{"표정": "웃음", "글": "그럼 저는 간을 볼게요. 솔직하게요."}]},
    {"글": "주방에 구리 팬을 들여놨어요.", "조건": "구리_팬이_있음", "답": [{"표정": "웃음", "글": "구리 팬이요? 열이 고르게 올라서 생선이 정말 잘 구워져요. 광석을 직접 캐서요? 손님은 가끔 사람을 놀라게 해요."}]}
  ]},
  {"표정": "설렘", "글": "다음 쉬는 날에 제가 한 접시 만들게요. 와서 드세요. 이건 약속이에요."}
]$j$),
('barista', 4, '한 접시', 'romance', 5, 'dusk', 'cafe-evening', true, 'he_table_for_one', $q$가게 문을 닫고 플레이어에게 직접 만든 한 접시를 차려 줌$q$,
  $q$플레이어와는 서로 마음을 확인한 특별한 사이다. 이제 플레이어를 '손님'이라고 부르지 않고, 호칭 없이 말하거나 이름을 부른다. 전보다 편하게 말한다.$q$, $j$[
  {"글": "문은 닫았어요. 오늘은 손님 안 받아요."},
  {"표정": "웃음", "글": "대신 한 사람 자리만 차렸어요. 앉으세요."},
  {"기억": "맛=달콤", "지문": "(접시 하나. 구운 고등어와 버터를 올린 감자, 그리고 구운 옥수수.)"},
  {"기억": "맛=고소", "지문": "(접시 하나. 구운 고등어와 버터를 올린 감자, 그리고 볶은 버섯.)"},
  {"기억": "맛=매운", "지문": "(접시 하나. 구운 고등어와 버터를 올린 감자, 그리고 매콤한 토마토 조림.)"},
  {"글": "가게 메뉴 아니에요. 팔 것도 아니고요. 제가 만들고 싶어서 만든 건 이게 처음이에요."},
  {"기억": "간=맛있음", "글": "그날 맛있다고 했을 때 얼굴이 진짜였잖아요. 그 얼굴을 또 보고 싶었어요."},
  {"기억": "간=짬", "글": "그날 짜다고 해 줬잖아요. 그래서 오늘은 간을 세 번 봤어요."},
  {"고르기": [
    {"글": "잘 먹을게요.", "답": [{"표정": "웃음", "글": "네. 천천히 드세요. 저는 보는 게 좋아요."}]},
    {"글": "같이 먹어요. 혼자 말고.", "답": [{"표정": "웃음", "글": "젓가락 하나 더 가져올게요."}, {"표정": "설렘", "글": "사실 가져다 놨어요."}]}
  ]},
  {"지문": "(접시가 반쯤 비었다.)"},
  {"글": "있잖아요. 이제 '손님'이라고 부르는 게 좀 이상해요."},
  {"표정": "설렘", "글": "손님은 가게에 왔다 가는 사람인데, 저는 내일도 오면 좋겠다고 생각하거든요. 모레도요."},
  {"고르기": [
    {"글": "그럼 이름으로 불러 줘요.", "답": [{"표정": "설렘", "글": "{이름}. …어색하다. 그런데 좋네요. 한 번 더 불러 봐도 돼요?"}]},
    {"글": "저도 내일 올 생각이었어요.", "답": [{"표정": "설렘", "글": "그럼 내일도 한 사람 자리 차려 둘게요. 손님 자리 말고, {이름} 자리로요."}]}
  ]},
  {"표정": "웃음", "글": "다 먹으면 말해 줘요. 맛있었는지, 싱거웠는지. 저는 그 말이 제일 듣고 싶어요."}
]$j$)
on conflict (npc_id, seq) do nothing;

notify pgrst, 'reload schema';

commit;
