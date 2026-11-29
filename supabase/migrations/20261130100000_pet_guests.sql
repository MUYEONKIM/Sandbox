-- 다른 사람 펫 돌보기(2026-11-30 ③, 사용자 "다른사람의 펫에도 상호작용을 할 수 있도록한다.", "다른사람 펫도 이름이 보이도록 한다"
-- → 고른 것 "돌보기 그대로, 친밀도만 빼고", PM 공유 노트 pets-social-1129.md ③).
-- 하는 일:
--   1. 표 pet_guest_acts(펫 주인·돌본 사람·행동마다 마지막 시각): 되풀이 간격을 돌보는 사람마다 따로 센다(PM이 정함). 주인의 간격(pet_care.acts)과도 따로다.
--   2. 화면 함수 pet_guest_act(주인, 행동, 먹이): 쓰다듬기·칭찬·먹이·놀아 주기·말 걸기. 그 펫의 배부름·기운·함께함은 pet_act와 같게 바뀌고
--      (간격·막히는 까닭·효과·0 뒤 다시 셈 rearm도 같음), 친밀도(bond)·그날 오른 몫(gains)·단계·돌본 때(cared_at·decay_from)·주인 접속(seen_at)은 건드리지 않는다.
--      먹이는 돌보는 사람의 것을 쓴다(작물은 일반 → 비난 → 칭찬 차례, pet_act와 같음). 먹이 값은 그 펫의 종류로 정한다.
--      막는 것: 내 펫('own pet'), 펫이 없음('no pet'), 다른 맵이거나 주인이 15분 넘게 펫 함수를 부르지 않음('not here', 화면에 펫이 보일 때만 되게).
--   3. 펫 이름은 서버 일이 없다(화면이 이동 신호·접속 명단에 지어 준 이름을 싣는다).
--   다시 실행해도 된다(if not exists, create or replace).
--
-- ⚠ 되돌리기 어려운 것: 없다. 있는 표·함수를 바꾸지 않고 표 하나와 함수 하나를 더한다.
--   되돌리려면 drop function public.pet_guest_act(uuid, text, text); drop table public.pet_guest_acts;
--
-- 확인 쿼리(운영 DB에서 읽기만, 9칸 모두 true. 뒤 다섯 칸은 권한 규칙 docs/agent/workflow.md 3절. 2026-11-30 운영에서 읽어 보니 다섯 칸 모두 true였다):
--   select
--     to_regclass('public.pet_guest_acts') is not null
--       and coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.pet_guest_acts')), false)
--       and not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'pet_guest_acts')
--       and not has_table_privilege('anon', 'public.pet_guest_acts', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
--       and not has_table_privilege('authenticated', 'public.pet_guest_acts', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as guest_table_closed,
--     coalesce(has_function_privilege('authenticated', to_regprocedure('public.pet_guest_act(uuid,text,text)'), 'execute')
--       and not has_function_privilege('anon', to_regprocedure('public.pet_guest_act(uuid,text,text)'), 'execute'), false) as fn_grants,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.pet_guest_act(uuid,text,text)')) = '51c1a0d5c5da4a9ac42de229014ac318', false) as f_guest,
--     coalesce((select md5(string_agg(md5(replace(prosrc, E'\r', '')), ',' order by proname)) from pg_proc
--       where pronamespace = 'public'::regnamespace and proname in ('pet_act', 'pet_settle', 'pet_save', 'pet_food_value')), '') = '8996135911c7da6c610fa6aac24fb4e4' as same_pet_functions,
--     (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
--       and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as profiles_update_cols,
--     (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
--       where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as profiles_auth_select_only,
--     not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as profiles_anon_none,
--     not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
--       and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
--       and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
--         or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
--           and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as no_open_writes,
--     (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
--       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE' as same_write_policies;

-- ───────── 1. 표 ─────────
-- 펫 주인·돌본 사람마다 한 줄. acts: 행동마다 마지막 시각(초, pet_care.acts와 같은 꼴). 고치는 것은 pet_guest_act뿐이다.
create table if not exists public.pet_guest_acts (
  owner uuid not null references public.profiles (id) on delete cascade,
  guest uuid not null references public.profiles (id) on delete cascade,
  acts jsonb not null default '{}',
  primary key (owner, guest)
);
alter table public.pet_guest_acts enable row level security;
-- 운영 DB는 새 표에 anon·authenticated 전체 권한이 기본으로 붙으므로(자체 운영 기본 권한) 먼저 모두 거둔다.
revoke all on table public.pet_guest_acts from public, anon, authenticated;

-- ───────── 2. 화면이 부르는 함수 ─────────
-- 남의 펫 돌보기 하나. 막히면 ok false와 까닭(soon 간격, zero 0인 동안 놀기, tired 기운 15 아래 놀기, full 배부름 100 먹이, food 먹이 없음).
-- 돌려주는 것: ok·reason·act·food·grade·left·favorite(pet_act와 같은 뜻), 그 펫의 kind·stage·fullness·energy·company(말 고르기),
--   이 사람이 그 펫에 한 행동 시각 acts, 서버 지금 now(ms).
create or replace function public.pet_guest_act(owner uuid, act text, food text default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  here text;
  kind text;
  c public.pet_care%rowtype;
  r public.pet_rules%rowtype;
  done jsonb;
  gap integer;
  last double precision;
  t double precision := extract(epoch from now());
  ok boolean := true;
  reason text := null;
  fv jsonb;
  grade text := null;
  left_count integer := null;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if act is null or act not in ('pat', 'praise', 'feed', 'play', 'talk') then
    raise exception 'bad act';
  end if;
  if pet_guest_act.owner is null or pet_guest_act.owner = me then
    raise exception 'own pet';
  end if;
  select p.map into here from public.profiles as p where p.id = me;
  if here is null or (select p.map from public.profiles as p where p.id = pet_guest_act.owner) is distinct from here then
    raise exception 'not here';
  end if;
  c := public.pet_settle(pet_guest_act.owner);
  select p.pet into kind from public.profiles as p where p.id = pet_guest_act.owner;
  if kind is null or c.player is null then
    raise exception 'no pet';
  end if;
  if c.seen_at < now() - interval '15 minutes' then
    raise exception 'not here';
  end if;
  select * into r from public.pet_rules as x where x.id;
  insert into public.pet_guest_acts as g (owner, guest) values (pet_guest_act.owner, me) on conflict on constraint pet_guest_acts_pkey do nothing;
  select g.acts into done from public.pet_guest_acts as g where g.owner = pet_guest_act.owner and g.guest = me for update;
  gap := case act when 'pat' then 30 when 'praise' then 30 when 'play' then 120 when 'talk' then 3 else 0 end;
  last := (done ->> act)::double precision;
  if gap > 0 and last is not null and t - last < gap then
    ok := false;
    reason := 'soon';
  elsif act = 'play' and (c.fullness <= 0 or c.company <= 0) then
    ok := false;
    reason := 'zero';
  elsif act = 'play' and c.energy < 15 then
    ok := false;
    reason := 'tired';
  elsif act = 'feed' and ceil(c.fullness) >= 100 then
    ok := false;
    reason := 'full';
  end if;

  if ok and act = 'feed' then
    fv := public.pet_food_value(kind, food);
    if fv is null then
      raise exception 'bad food';
    end if;
    if food = 'treat' then
      update public.player_items as i set count = i.count - 1 where i.player = me and i.item = 'pet_treat' and i.count > 0 returning i.count into left_count;
    elsif food in ('rebel_carp', 'roadside_grass') then
      update public.stash as s set count = s.count - 1 where s.player = me and s.item = food and s.count > 1 returning s.count into left_count;
      if not found then
        delete from public.stash as s where s.player = me and s.item = food and s.count = 1;
        if found then
          left_count := 0;
        end if;
      end if;
    else
      select s.kind into grade from public.farm_stock as s
        where s.player = me and s.crop = food and s.kind in ('normal', 'blame', 'praise') and s.count > 0
        order by case s.kind when 'normal' then 0 when 'blame' then 1 else 2 end
        limit 1 for update;
      if found then
        update public.farm_stock as s set count = s.count - 1 where s.player = me and s.crop = food and s.kind = grade returning s.count into left_count;
      end if;
    end if;
    if left_count is null then
      ok := false;
      reason := 'food';
    end if;
  end if;

  if ok then
    if act = 'pat' then
      c.company := least(100, c.company + 6);
    elsif act = 'praise' then
      c.company := least(100, c.company + 4);
    elsif act = 'feed' then
      c.fullness := least(100, c.fullness + (fv ->> 'full')::integer);
    elsif act = 'play' then
      c.company := least(100, c.company + 10);
      c.energy := greatest(0, c.energy - 10);
    else
      c.company := least(100, c.company + 2);
    end if;
    done := done || jsonb_build_object(act, t);
    update public.pet_guest_acts as g set acts = done where g.owner = pet_guest_act.owner and g.guest = me;
    if not c.rearm and c.fullness >= r.rearm_at and c.company >= r.rearm_at then
      c.rearm := true;
    end if;
  end if;
  perform public.pet_save(c);
  return jsonb_build_object(
    'ok', ok, 'reason', reason, 'act', act, 'food', food, 'grade', grade, 'left', left_count,
    'favorite', coalesce((fv ->> 'favorite')::boolean, false),
    'kind', kind, 'stage', public.pet_stage(c.bond),
    'fullness', round(c.fullness::numeric, 3), 'energy', round(c.energy::numeric, 3), 'company', round(c.company::numeric, 3),
    'acts', done, 'now', floor(extract(epoch from now()) * 1000)
  );
end;
$$;

-- ───────── 3. 권한 ─────────
-- 운영 DB는 새 함수에 anon 실행 권한이 기본으로 붙으므로 anon에서도 따로 거둔다.
revoke execute on function public.pet_guest_act(uuid, text, text) from public, anon;
grant execute on function public.pet_guest_act(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
