-- 결말 뒤 편지(2026-12-25): 하트 이벤트의 결말을 본 사람에게, 그 인물의 정해 둔 편지가 일주일에 한 통씩 우편함에 온다.
--
-- ⚠ 먼저 20261227200000_heart_scenes.sql과 20261204000000_letters.sql이 들어가 있어야 한다. 없으면 첫 줄에서 멈춘다.
--
-- 바뀌는 것
--   1. letters에 npc 칸(인물 id, 플레이어가 보낸 편지는 null). my_letters가 이 칸을 함께 준다(돌려주는 꼴이 바뀌어 지우고 다시 만든다. 앞 칸들은 그대로라 예전 화면도 그대로 읽는다).
--   2. 새 표 둘(모두 잠금): content_heart_letters(인물, 차례, 글. 관리 화면에서 고친다), player_heart_letters(누가 어느 편지를 언제 받았는지)
--   3. 새 함수 heart_letter_arrive(): 화면이 접속할 때 한 번 부른다. 올 때가 된 편지가 있으면 한 통을 우편함에 넣고 1, 없으면 0을 준다.
--      - 때는 서버가 정한다: 결말을 본 때(그다음부터는 앞 편지를 받은 때)에서 heart.letter_days일(7) 뒤.
--      - 한국 날짜로 하루에 한 통까지만 온다(여러 사람의 결말을 봐도 알림이 몰리지 않게). 가장 오래 기다린 사람부터.
--      - 그 사람의 앞 편지를 아직 읽지 않았으면 오지 않는다(오래 쉬어도 쌓이지 않음).
--      - 같은 편지는 한 번만 온다(내 줄을 잠그고, 열쇠가 (사람, 인물, 차례)). 편지를 지워도 다시 오지 않는다. 다 받으면 멈춘다.
--      - 우편함이 200통이면 넣지 않는다. 골드와 물건은 담지 않는다.
-- 바뀌지 않는 것: 플레이어끼리의 편지(보내기, 받기, 지우기), 알림이 오는 길(letters INSERT 실시간).
-- 두 번 실행해도 같은 결과다. 편지 글은 다음 파일(20270103110000)이 넣는다.
-- 되돌리기: D:\its-sandbox-notes\open-sql\rollback\20270103100000_heart_letters_rollback.sql (받은 편지는 보낸 사람 이름과 함께 우편함에 남는다)

begin;
set local lock_timeout = '5s';

do $$
begin
  if to_regclass('public.content_heart_scenes') is null or to_regclass('public.letters') is null then
    raise exception '먼저 하트 이벤트 SQL(20261227200000)과 우편함 SQL(20261204000000)을 실행해야 합니다.';
  end if;
end $$;

-- ───────── 1. 편지 표에 인물 칸 ─────────
alter table public.letters add column if not exists npc text references public.content_npcs (id);
comment on column public.letters.npc is '인물이 보낸 편지(하트 이벤트 결말 뒤)면 그 인물 id, 플레이어가 보낸 편지면 null';

do $$
begin
  if pg_get_function_result('public.my_letters()'::regprocedure) not like '%npc text%' then
    drop function public.my_letters();
  end if;
end $$;
create or replace function public.my_letters()
returns table (id bigint, sender uuid, sender_name text, body text, gold text, gifts jsonb, read_at timestamptz, claimed_at timestamptz, created_at timestamptz, npc text)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.sender, l.sender_name, l.body, l.gold::text, l.gifts, l.read_at, l.claimed_at, l.created_at, l.npc
  from public.letters l
  where l.recipient = auth.uid()
  order by l.created_at desc, l.id desc
  limit 100;
$$;

-- ───────── 2. 표 ─────────
create table if not exists public.content_heart_letters (
  npc_id text not null references public.content_npcs (id),
  seq smallint not null check (seq between 1 and 50),
  -- {이름}은 닉네임(12자까지)으로 바뀐다. 바뀐 뒤에도 편지 200자 안이어야 한다
  body text not null check (char_length(body) >= 1 and char_length(replace(body, '{이름}', '열두글자까지되는이름임다')) <= 200),
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (npc_id, seq)
);
comment on table public.content_heart_letters is '하트 이벤트 결말 뒤에 오는 편지. 차례대로 한 통씩 오고 다 오면 멈춥니다. {이름}은 받는 사람의 닉네임으로 바뀝니다.';

create table if not exists public.player_heart_letters (
  player uuid not null references public.profiles (id) on delete cascade,
  npc text not null references public.content_npcs (id),
  seq smallint not null,
  sent_at timestamptz not null default now(),
  primary key (player, npc, seq)
);

alter table public.content_heart_letters enable row level security;
alter table public.player_heart_letters enable row level security;
revoke all on public.content_heart_letters, public.player_heart_letters from public, anon, authenticated;
create or replace trigger content_touch before update on public.content_heart_letters for each row execute function public.content_touch('npc_id');

insert into public.content_settings (key, value, min_value, max_value, note) values
  ('heart.letter_days', 7, 1, 60, '하트 이벤트 결말 뒤 편지가 오는 간격(일). 결말을 본 때나 그 인물의 앞 편지를 받은 때부터 셉니다')
on conflict (key) do nothing;

-- ───────── 3. 편지 넣기 ─────────
create or replace function public.heart_letter_arrive()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  gap interval;
  got record;
begin
  -- 내 줄을 잠가 두 기기에서 동시에 불러도 차례로 본다
  select * into me from public.profiles p where p.id = auth.uid() for update;
  if not found then
    raise exception 'not signed in';
  end if;
  select make_interval(days => s.value::integer) into gap from public.content_settings s where s.key = 'heart.letter_days' and s.enabled;
  if gap is null then
    return 0;
  end if;
  if exists (select 1 from public.player_heart_letters h where h.player = me.id
      and (h.sent_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date)
    or (select count(*) from public.letters l where l.recipient = me.id) >= 200 then
    return 0;
  end if;
  select e.npc, e.name, t.seq, t.body into got
  from (
    -- 결말을 본 인물과 셈을 시작하는 때
    select c.npc_id as npc, n.name, greatest(max(h.seen_at), (select max(x.sent_at) from public.player_heart_letters x where x.player = me.id and x.npc = c.npc_id)) as since
    from public.player_heart_scenes h
    join public.content_heart_scenes c on c.npc_id = h.npc and c.seq = h.seq and c.ending and c.enabled
    join public.content_npcs n on n.id = c.npc_id and n.enabled
    where h.player = me.id and h.seen_at is not null
    group by c.npc_id, n.name
  ) e
  cross join lateral (
    select l.seq, l.body from public.content_heart_letters l
    where l.npc_id = e.npc and l.enabled
      and not exists (select 1 from public.player_heart_letters x where x.player = me.id and x.npc = l.npc_id and x.seq = l.seq)
    order by l.seq limit 1
  ) t
  where e.since + gap <= now()
    and not exists (select 1 from public.letters l where l.recipient = me.id and l.npc = e.npc and l.read_at is null)
  order by e.since, e.npc
  limit 1;
  if not found then
    return 0;
  end if;
  insert into public.player_heart_letters (player, npc, seq) values (me.id, got.npc, got.seq);
  insert into public.letters (recipient, sender, sender_name, body, npc)
  values (me.id, null, got.name, replace(got.body, '{이름}', me.nickname), got.npc);
  return 1;
end;
$$;

revoke all on function public.my_letters(), public.heart_letter_arrive() from public, anon, authenticated;
grant execute on function public.my_letters(), public.heart_letter_arrive() to authenticated;

notify pgrst, 'reload schema';

commit;
