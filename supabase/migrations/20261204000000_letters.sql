-- 부재 중 친구와 쪽지·선물 우편함(2026-12-04, PM 기획 plan-xmas-friends-1204.md 1·2, 코드 세션 12).
-- 사용자: "친구 캐릭터가 접속하지 않아도 마을에 남아 있게 하기", "쪽지와 선물 우편함". 선물은 가방 아이템과 금화(모험 무기·장신구·펫은 뺀다).
--
-- 하는 일:
--   1. away_friends(): 최근 30일 안에 들어온 사람(나와 순위 제외 계정은 뺌) 가운데 최근 12명의 이름·스킨·칭호·마지막 접속 시각.
--      자리(x, y)는 마지막 맵이 시작마을(plains)일 때만 준다. 다른 맵이면 null이라 어느 맵에 있었는지 드러나지 않는다.
--      profiles는 자기 줄만 읽을 수 있으므로(RLS) 이 함수가 꼭 필요한 칸만 돌려준다.
--   2. letter_people(): 쪽지를 받을 수 있는 사람(같은 조건, 이름 차례)의 id·이름. 쓰기 창의 받는 사람 고르기.
--   3. letters 표: 받는 사람, 보낸 사람(이름은 보낼 때 이름), 글(200자까지), 금화, 선물(jsonb 최대 5줄), 읽은 때, 선물 받은 때.
--      로그인한 사람은 자기가 받은 편지만 읽는다(RLS). 쓰기는 함수로만. Realtime(postgres_changes)에 넣어 새 편지를 바로 알린다.
--   4. send_letter(recipient, body, gold, gifts): 한 트랜잭션에서 보낸 사람 금화와 가방에서 빼서 편지에 담는다.
--      선물 줄 {kind, item, grade?, count}: kind는 stash(자원), seed(씨앗, item = 작물 id), crop(거둔 작물, grade normal·praise·blame),
--      potion(포션), treat(펫 간식, item = pet_treat). 작물은 뺀 개수만큼 평균 스택(farm_stock_keep_stack)을 편지에 싣는다(떨어뜨리기와 같음).
--      검사: 받는 사람이 있고 나가 아님, 글 200자, 금화는 0 이상 정수이고 가진 만큼, 선물 5줄·같은 줄 두 번 없음·개수 1 이상·가진 만큼,
--      빈 편지 아님, 2초에 한 통, 받는 사람 우편함 200통까지.
--   5. my_letters(): 내가 받은 편지 최근 100통. unread_letters(): 안 읽은 수.
--   6. read_letter(id): 읽은 때를 남긴다. claim_letter(id): 선물을 내 가방에 넣고 받은 때를 남긴다(한 번만).
--      delete_letter(id): 내 편지를 지운다. 선물을 받지 않은 편지는 지울 수 없다('not claimed').
--   다시 실행해도 된다(create table if not exists, create or replace, 정책은 지우고 다시, 발행은 없을 때만 더함).
--
-- ⚠ 배포 순서: 이 SQL을 먼저 실행한 뒤 화면을 배포한다(새 화면이 이 함수들을 부른다). SQL만 들어가고 화면이 예전 것이면 아무 일도 없다.
-- ⚠ 되돌리기 어려운 것: 받지 않은 선물이 담긴 편지를 지우면 그 물건·금화가 사라진다. 되돌리려면 먼저 받지 않은 선물을 보낸 사람에게
--   돌려줄지 정한다. 그 뒤 drop function 아홉, alter publication supabase_realtime drop table public.letters, drop table public.letters.
--
-- 확인 쿼리(운영 DB에서 읽기만, 8칸 모두 true. 뒤 세 칸은 권한 규칙 docs/agent/workflow.md 3절):
--   select
--     (select string_agg(column_name || ':' || data_type, ',' order by ordinal_position) from information_schema.columns
--       where table_schema = 'public' and table_name = 'letters')
--       = 'id:bigint,recipient:uuid,sender:uuid,sender_name:text,body:text,gold:numeric,gifts:jsonb,read_at:timestamp with time zone,claimed_at:timestamp with time zone,created_at:timestamp with time zone' as letters_columns,
--     (select relrowsecurity from pg_class where oid = 'public.letters'::regclass) as letters_rls,
--     exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'letters') as letters_realtime,
--     (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in
--       ('away_friends', 'letter_people', 'send_letter', 'my_letters', 'unread_letters', 'read_letter', 'claim_letter', 'delete_letter', 'letter_gift_take')) = 9 as functions_there,
--     coalesce(has_function_privilege('authenticated', 'public.send_letter(uuid,text,text,jsonb)', 'execute')
--       and not has_function_privilege('anon', 'public.send_letter(uuid,text,text,jsonb)', 'execute')
--       and has_function_privilege('authenticated', 'public.away_friends()', 'execute')
--       and not has_function_privilege('anon', 'public.away_friends()', 'execute')
--       and not has_function_privilege('authenticated', 'public.letter_gift_take(uuid,jsonb)', 'execute'), false) as fn_grants,
--     not has_table_privilege('authenticated', 'public.letters', 'INSERT,UPDATE,DELETE')
--       and has_table_privilege('authenticated', 'public.letters', 'SELECT')
--       and not has_table_privilege('anon', 'public.letters', 'SELECT,INSERT,UPDATE,DELETE') as letters_grants,
--     (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
--       and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as profiles_update_cols,
--     (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
--       where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as profiles_auth_select_only;

-- ───────── 1. 부재 중 친구 ─────────
create or replace function public.away_friends()
returns table (id uuid, nickname text, skin smallint, title text, seen_at timestamptz, x integer, y integer)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.nickname, p.skin, p.title, p.seen_at,
    case when p.map = 'plains' then p.x end,
    case when p.map = 'plains' then p.y end
  from public.profiles p
  where p.id <> auth.uid()
    and not coalesce(p.rank_excluded, false)
    and p.seen_at > now() - interval '30 days'
  order by p.seen_at desc
  limit 12;
$$;
revoke execute on function public.away_friends() from public, anon;
grant execute on function public.away_friends() to authenticated;

create or replace function public.letter_people()
returns table (id uuid, nickname text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.nickname
  from public.profiles p
  where p.id <> auth.uid()
    and not coalesce(p.rank_excluded, false)
    and p.seen_at > now() - interval '30 days'
  order by p.nickname
  limit 200;
$$;
revoke execute on function public.letter_people() from public, anon;
grant execute on function public.letter_people() to authenticated;

-- ───────── 2. 편지 표 ─────────
create table if not exists public.letters (
  id bigint generated always as identity primary key,
  recipient uuid not null references public.profiles (id) on delete cascade,
  sender uuid references public.profiles (id) on delete set null,
  sender_name text not null,
  body text not null default '' check (char_length(body) <= 200),
  gold numeric not null default 0 check (gold >= 0 and gold = trunc(gold)),
  gifts jsonb not null default '[]'::jsonb check (jsonb_typeof(gifts) = 'array' and jsonb_array_length(gifts) <= 5),
  read_at timestamptz,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists letters_recipient_idx on public.letters (recipient, created_at desc);
create index if not exists letters_sender_idx on public.letters (sender, created_at desc);

alter table public.letters enable row level security;
drop policy if exists "players read own letters" on public.letters;
create policy "players read own letters" on public.letters for select to authenticated using (recipient = auth.uid());
revoke all on table public.letters from public, anon, authenticated;
grant select on table public.letters to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'letters') then
    alter publication supabase_realtime add table public.letters;
  end if;
end;
$$;

-- ───────── 3. 선물 빼기(보낼 때, 안에서만 부름) ─────────
-- 한 줄을 검사하고 그 사람 가방에서 뺀다. 돌려주는 줄에는 남은 개수(left)와, 작물이면 실어 갈 스택(stack)과 남은 스택(left_stack)을 붙인다.
create or replace function public.letter_gift_take(who uuid, gift jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  g_kind text := gift ->> 'kind';
  g_item text := gift ->> 'item';
  g_grade text := gift ->> 'grade';
  amount integer;
  have integer;
  had_stack bigint;
  left_count integer;
  left_stack bigint;
begin
  if jsonb_typeof(gift -> 'count') <> 'number' then
    raise exception 'bad gift';
  end if;
  amount := (gift ->> 'count')::integer;
  if amount is null or amount < 1 or g_item is null then
    raise exception 'bad gift';
  end if;
  if g_kind = 'stash' then
    select s.count into have from public.stash s where s.player = who and s.item = g_item for update;
    if have is null or have < amount then
      raise exception 'not enough';
    end if;
    left_count := have - amount;
    -- 보유 자원 줄은 0이 될 수 없다(stash_count_check).
    if left_count = 0 then
      delete from public.stash s where s.player = who and s.item = g_item;
    else
      update public.stash s set count = left_count where s.player = who and s.item = g_item;
    end if;
    return jsonb_build_object('kind', g_kind, 'item', g_item, 'count', amount, 'left', left_count);
  elsif g_kind = 'seed' then
    update public.farm_stock s set count = s.count - amount
      where s.player = who and s.kind = 'seed' and s.crop = g_item and s.count >= amount
      returning s.count into left_count;
    if not found then
      raise exception 'not enough';
    end if;
    return jsonb_build_object('kind', g_kind, 'item', g_item, 'count', amount, 'left', left_count);
  elsif g_kind = 'crop' and g_grade in ('normal', 'praise', 'blame') then
    select s.stack into had_stack from public.farm_stock s
      where s.player = who and s.kind = g_grade and s.crop = g_item for update;
    update public.farm_stock s set count = s.count - amount
      where s.player = who and s.kind = g_grade and s.crop = g_item and s.count >= amount
      returning s.count, s.stack into left_count, left_stack;
    if not found then
      raise exception 'not enough';
    end if;
    return jsonb_build_object('kind', g_kind, 'item', g_item, 'grade', g_grade, 'count', amount, 'stack', had_stack - left_stack,
      'left', left_count, 'left_stack', left_stack);
  elsif g_kind = 'potion' then
    update public.player_potions s set count = s.count - amount
      where s.player = who and s.potion = g_item and s.count >= amount
      returning s.count into left_count;
    if not found then
      raise exception 'not enough';
    end if;
    return jsonb_build_object('kind', g_kind, 'item', g_item, 'count', amount, 'left', left_count);
  elsif g_kind = 'treat' and g_item = 'pet_treat' then
    update public.player_items s set count = s.count - amount
      where s.player = who and s.item = 'pet_treat' and s.count >= amount
      returning s.count into left_count;
    if not found then
      raise exception 'not enough';
    end if;
    return jsonb_build_object('kind', g_kind, 'item', g_item, 'count', amount, 'left', left_count);
  end if;
  raise exception 'bad gift';
end;
$$;
revoke execute on function public.letter_gift_take(uuid, jsonb) from public, anon, authenticated;

-- ───────── 4. 보내기 ─────────
create or replace function public.send_letter(recipient uuid, body text, gold text, gifts jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  amount numeric;
  gift jsonb;
  taken jsonb := '[]'::jsonb;
  done jsonb;
  stored jsonb := '[]'::jsonb;
  keys text[] := '{}';
  key text;
  letter_id bigint;
  text_body text := coalesce(send_letter.body, '');
  list jsonb := coalesce(send_letter.gifts, '[]'::jsonb);
begin
  select * into strict me from public.profiles p where p.id = auth.uid() for update;
  if send_letter.recipient is null or send_letter.recipient = me.id
    or not exists (select 1 from public.profiles p where p.id = send_letter.recipient) then
    raise exception 'no recipient';
  end if;
  if char_length(text_body) > 200 then
    raise exception 'too long';
  end if;
  if coalesce(send_letter.gold, '') !~ '^[0-9]{1,40}$' then
    raise exception 'bad gold';
  end if;
  amount := send_letter.gold::numeric;
  if amount > me.gold then
    raise exception 'not enough gold';
  end if;
  if jsonb_typeof(list) <> 'array' or jsonb_array_length(list) > 5 then
    raise exception 'bad gift';
  end if;
  if btrim(text_body) = '' and amount = 0 and jsonb_array_length(list) = 0 then
    raise exception 'empty';
  end if;
  if exists (select 1 from public.letters l where l.sender = me.id and l.created_at > now() - interval '2 seconds') then
    raise exception 'too fast';
  end if;
  if (select count(*) from public.letters l where l.recipient = send_letter.recipient) >= 200 then
    raise exception 'full';
  end if;
  for gift in select value from jsonb_array_elements(list) loop
    if jsonb_typeof(gift) <> 'object' then
      raise exception 'bad gift';
    end if;
    key := coalesce(gift ->> 'kind', '') || ':' || coalesce(gift ->> 'item', '') || ':' || coalesce(gift ->> 'grade', '');
    if key = any (keys) then
      raise exception 'bad gift';
    end if;
    keys := keys || key;
    done := public.letter_gift_take(me.id, gift);
    taken := taken || jsonb_build_array(done);
    stored := stored || jsonb_build_array(done - 'left' - 'left_stack');
  end loop;
  if amount > 0 then
    update public.profiles p set gold = p.gold - amount where p.id = me.id;
  end if;
  insert into public.letters (recipient, sender, sender_name, body, gold, gifts)
  values (send_letter.recipient, me.id, me.nickname, text_body, amount, stored)
  returning id into letter_id;
  return jsonb_build_object('id', letter_id, 'gold', (me.gold - amount)::text, 'taken', taken);
end;
$$;
revoke execute on function public.send_letter(uuid, text, text, jsonb) from public, anon;
grant execute on function public.send_letter(uuid, text, text, jsonb) to authenticated;

-- ───────── 5. 읽기 ─────────
create or replace function public.my_letters()
returns table (id bigint, sender uuid, sender_name text, body text, gold text, gifts jsonb, read_at timestamptz, claimed_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.sender, l.sender_name, l.body, l.gold::text, l.gifts, l.read_at, l.claimed_at, l.created_at
  from public.letters l
  where l.recipient = auth.uid()
  order by l.created_at desc, l.id desc
  limit 100;
$$;
revoke execute on function public.my_letters() from public, anon;
grant execute on function public.my_letters() to authenticated;

create or replace function public.unread_letters() returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.letters l where l.recipient = auth.uid() and l.read_at is null;
$$;
revoke execute on function public.unread_letters() from public, anon;
grant execute on function public.unread_letters() to authenticated;

create or replace function public.read_letter(letter bigint) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.letters l set read_at = now() where l.id = read_letter.letter and l.recipient = auth.uid() and l.read_at is null;
  return found;
end;
$$;
revoke execute on function public.read_letter(bigint) from public, anon;
grant execute on function public.read_letter(bigint) to authenticated;

-- ───────── 6. 선물 받기 ─────────
create or replace function public.claim_letter(letter bigint) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  got public.letters%rowtype;
  gift jsonb;
  g_kind text;
  g_item text;
  amount integer;
  total integer;
  total_stack bigint;
  added jsonb := '[]'::jsonb;
begin
  select * into strict me from public.profiles p where p.id = auth.uid() for update;
  select * into got from public.letters l where l.id = claim_letter.letter and l.recipient = me.id for update;
  if not found then
    raise exception 'gone';
  end if;
  if got.claimed_at is not null then
    raise exception 'claimed';
  end if;
  if got.gold = 0 and jsonb_array_length(got.gifts) = 0 then
    raise exception 'no gift';
  end if;
  for gift in select value from jsonb_array_elements(got.gifts) loop
    g_kind := gift ->> 'kind';
    g_item := gift ->> 'item';
    amount := (gift ->> 'count')::integer;
    total_stack := null;
    if g_kind = 'stash' then
      insert into public.stash as s (player, item, count) values (me.id, g_item, amount)
        on conflict on constraint stash_pkey do update set count = s.count + excluded.count
        returning s.count into total;
    elsif g_kind = 'seed' then
      insert into public.farm_stock as s (player, kind, crop, count) values (me.id, 'seed', g_item, amount)
        on conflict on constraint farm_stock_pkey do update set count = s.count + excluded.count
        returning s.count into total;
    elsif g_kind = 'crop' then
      insert into public.farm_stock as s (player, kind, crop, count, stack)
      values (me.id, gift ->> 'grade', g_item, amount, coalesce((gift ->> 'stack')::bigint, 0))
        on conflict on constraint farm_stock_pkey do update set count = s.count + excluded.count, stack = s.stack + excluded.stack
        returning s.count, s.stack into total, total_stack;
    elsif g_kind = 'potion' then
      insert into public.player_potions as s (player, potion, count) values (me.id, g_item, amount)
        on conflict on constraint player_potions_pkey do update set count = s.count + excluded.count
        returning s.count into total;
    elsif g_kind = 'treat' then
      insert into public.player_items as s (player, item, count) values (me.id, g_item, amount)
        on conflict on constraint player_items_pkey do update set count = s.count + excluded.count
        returning s.count into total;
    else
      raise exception 'bad gift';
    end if;
    added := added || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('kind', g_kind, 'item', g_item, 'grade', gift ->> 'grade',
      'count', amount, 'total', total, 'total_stack', total_stack)));
  end loop;
  if got.gold > 0 then
    update public.profiles p set gold = p.gold + got.gold where p.id = me.id;
  end if;
  update public.letters l set claimed_at = now(), read_at = coalesce(l.read_at, now()) where l.id = got.id;
  return jsonb_build_object('id', got.id, 'gold', (me.gold + got.gold)::text, 'added', added);
end;
$$;
revoke execute on function public.claim_letter(bigint) from public, anon;
grant execute on function public.claim_letter(bigint) to authenticated;

-- ───────── 7. 지우기 ─────────
create or replace function public.delete_letter(letter bigint) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  got public.letters%rowtype;
begin
  select * into got from public.letters l where l.id = delete_letter.letter and l.recipient = auth.uid() for update;
  if not found then
    return false;
  end if;
  if got.claimed_at is null and (got.gold > 0 or jsonb_array_length(got.gifts) > 0) then
    raise exception 'not claimed';
  end if;
  delete from public.letters l where l.id = got.id;
  return true;
end;
$$;
revoke execute on function public.delete_letter(bigint) from public, anon;
grant execute on function public.delete_letter(bigint) to authenticated;
