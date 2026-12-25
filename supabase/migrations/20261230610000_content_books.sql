-- 도서실의 책(2026-12-25, 도시에서 해 보는 것): 서가 넷에 다섯 편씩, 이 세계의 짧은 이야기 스무 편.
-- 하는 일
--   1. 새 표 content_books: 책 이름(id), 서가(0~3), 차례, 제목, 글, 켜고 끄기. 관리 화면에서 고친다.
--      로그인한 사람은 읽기만 한다(다른 content_ 표와 같은 정책). 쓰기는 열지 않는다.
--   2. 첫 판 스무 줄. 이미 있는 줄은 그대로 두므로 관리 화면에서 고친 글이 되돌아가지 않는다.
-- 플레이어의 재화, 물건, 기록은 건드리지 않는다. 어디까지 읽었는지는 서버에 남기지 않는다(기기에만).
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 화면은 이 표가 없으면 빈 서가를 보여 준다. 미리 실행해도 지금 화면에서 달라지는 것이 없다.
-- ⚠ 다시 실행해도 된다. 전체가 한 트랜잭션이다.
-- ⚠ 되돌리기: 따로 둔 content-books-rollback.sql(표를 지운다. 플레이어의 것은 없다).
-- 확인: 실행하면 맨 아래 쿼리가 결과 한 줄(결과, 확인한_칸, 통과_못_한_칸)을 보여 준다.

begin;
set local lock_timeout = '5s';

create table if not exists public.content_books (
  id text primary key check (id ~ '^[a-z0-9-]{2,32}$'),
  shelf smallint not null check (shelf between 0 and 9),
  sort integer not null default 0,
  title text not null check (char_length(title) between 1 and 12),
  body text not null check (char_length(body) between 1 and 600),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.content_books enable row level security;
revoke all on public.content_books from public, anon, authenticated;
grant select (id, shelf, sort, title, body, enabled) on table public.content_books to authenticated;
drop policy if exists "players read content" on public.content_books;
create policy "players read content" on public.content_books for select to authenticated using (true);
create or replace trigger content_touch before update on public.content_books for each row execute function public.content_touch('id');

insert into public.content_books (id, shelf, sort, title, body) values
  ('village-morning', 0, 10, '마을의 아침', $b$마을의 아침은 빵 굽는 냄새로 시작한다. 해가 지붕 위로 올라오기 전에 가게 굴뚝에서 먼저 연기가 오른다.
우물가에는 물통을 든 사람들이 줄을 서고, 서로 밤사이 안부를 묻는다. 누구네 닭이 알을 몇 개 낳았는지, 밭의 싹이 얼마나 올라왔는지 같은 이야기다.
광장의 종이 한 번 울리면 가게 문이 차례로 열린다. 마을은 그렇게 천천히 깨어난다.$b$),
  ('village-fire', 0, 20, '광장의 모닥불', $b$저녁이 되면 광장 가운데에 불을 피운다. 처음 불을 피운 사람이 누구였는지는 아무도 모른다. 다만 불이 꺼진 날이 없었다는 것은 다들 안다.
일을 마친 사람들이 장작을 하나씩 들고 와서 불 곁에 앉는다. 말을 많이 하는 사람도 있고, 불만 바라보다 가는 사람도 있다.
장작이 타는 소리를 듣고 있으면 하루가 조용히 접힌다. 불은 다음 사람이 올 때까지 남아 있다.$b$),
  ('hill-path', 0, 30, '뒷산 오르는 길', $b$마을 뒤로 난 길을 따라가면 뒷산이 나온다. 처음에는 완만한 풀밭이고, 조금 더 가면 돌계단이 시작된다.
길가에는 누가 세웠는지 모를 작은 돌탑이 있다. 지나는 사람마다 돌을 하나씩 얹어서 해마다 조금씩 높아진다.
중턱의 쉼터에서 돌아보면 마을 지붕이 손바닥만 하게 보인다. 올라올 때는 멀었던 길이 거기서는 한 줄 실처럼 보인다.$b$),
  ('mushroom-rain', 0, 40, '버섯 숲의 비', $b$버섯 숲에는 비가 자주 온다. 비가 오면 숲은 조용해지고, 큰 버섯 갓 아래로 작은 짐승들이 모여든다.
숲을 잘 아는 사람은 비 오는 날을 골라서 들어간다. 젖은 흙에서 새 버섯이 올라오는 것을 볼 수 있기 때문이다.
비가 그치면 갓 끝에 맺힌 물방울이 한꺼번에 떨어진다. 그 소리가 꼭 숲이 숨을 내쉬는 것 같다고들 한다.$b$),
  ('hot-spring', 0, 50, '온천 가는 날', $b$날이 추워지면 마을 사람들은 온천에 갈 날을 잡는다. 수건과 삶은 달걀을 챙겨서 아침 일찍 길을 나선다.
산길을 한참 걸어 김이 오르는 곳에 닿으면 다들 말이 줄어든다. 물에 어깨까지 담그고 나면 걸어온 다리가 풀린다.
돌아오는 길은 올 때보다 느리다. 서두를 까닭이 없어서다. 달걀은 가는 길에 이미 다 먹었다.$b$),
  ('cape-lamp', 1, 10, '곶의 등불', $b$곶 끝에는 등불이 하나 있다. 해가 지면 켜지고 해가 뜨면 꺼진다. 누가 켜는지 본 사람은 드물다.
바람이 센 밤에도 불은 꺼지지 않는다. 배를 타는 사람들은 그 불을 보고 돌아올 방향을 잡는다.
어느 겨울에 불이 하루 늦게 켜진 적이 있었다고 한다. 그날 마을 사람들이 기름을 들고 곶까지 걸어갔고, 그 뒤로는 불이 늦은 적이 없다.$b$),
  ('lake-carp', 1, 20, '호수의 잉어', $b$호수에는 오래 산 잉어가 있다. 비늘 색이 바랜 구리 같아서 멀리서도 알아본다.
낚시꾼들은 그 잉어를 낚으려 하지 않는다. 미끼를 던지면 다가와서 한 바퀴 돌고는 그냥 간다. 낚이지 않으려는 것이 아니라 인사를 하는 것이라고들 한다.
물이 맑은 아침에 물가에 앉아 있으면 발밑으로 천천히 지나간다. 그런 날은 고기가 잘 잡힌다는 말이 있다.$b$),
  ('angler-morning', 1, 30, '낚시꾼의 아침', $b$낚시꾼은 새보다 먼저 일어난다. 물가에 닿으면 먼저 물빛을 보고, 바람이 어느 쪽에서 오는지 본다.
찌를 던지고 나면 할 일은 기다리는 것뿐이다. 서두르는 사람은 고기보다 먼저 지친다.
찌가 한 번 떨리면 아직 아니다. 두 번째에 쑥 들어갈 때 손목을 든다. 이것을 말로 배운 사람은 없다. 다들 놓친 고기에게 배웠다.$b$),
  ('island-letter', 1, 40, '섬에서 온 편지', $b$바다 건너 섬에 사는 사람에게서 편지가 왔다. 종이에서 소금 냄새가 났다.
섬에는 가게가 하나, 배가 세 척 있다고 했다. 아침에는 그물을 걷고 낮에는 그물을 말린다. 저녁에는 할 일이 없어서 파도를 센다고 했다.
끝에는 이렇게 적혀 있었다. 여기는 별이 물에도 뜬다. 한번 보러 오면 좋겠다. 답장은 다음 배편에 실어 보냈다.$b$),
  ('night-sea', 1, 50, '밤바다', $b$밤바다는 낮과 다른 소리를 낸다. 파도가 낮게 오고, 자갈이 구르는 소리가 길게 남는다.
물가에 등을 하나 놓고 앉으면 불빛을 보고 작은 물고기들이 모인다. 은빛 등이 물 위로 잠깐씩 올라온다.
오래 앉아 있으면 물과 하늘의 경계가 사라진다. 그때 돌아가면 된다고 어른들은 말했다. 더 있으면 바다가 집보다 편해진다고.$b$),
  ('city-stop', 2, 10, '아침 정류장', $b$도시의 아침은 정류장에서 시작한다. 첫차를 기다리는 사람들은 서로 모르는 사이지만 서 있는 자리는 날마다 같다.
빵 봉지를 든 사람, 꽃을 든 사람, 아무것도 들지 않은 사람이 있다. 차가 오면 차례로 오르고, 창가 자리부터 찬다.
차가 떠나면 정류장은 잠깐 빈다. 그러고는 다음 사람들이 와서 같은 자리에 선다.$b$),
  ('park-boat', 2, 20, '공원의 오리배', $b$공원 호수에는 오리배가 있다. 발로 저어야 나아가는데, 둘이 타면 꼭 한 사람이 더 열심히 젓는다.
호수 가운데까지 가면 물소리 말고는 들리는 것이 없다. 도시 한가운데인데도 그렇다.
돌아올 때는 다리가 조금 아프다. 그래도 내리면서 다들 다음에 또 타자고 말한다. 오리배는 그 말을 아주 많이 들었다.$b$),
  ('kitchen-soup', 2, 30, '주방의 수프', $b$주방에서 가장 먼저 불에 올라가는 것은 수프 냄비다. 뼈와 채소를 넣고 약한 불에 오래 둔다.
요리사는 수프를 젓지 않는다. 거품만 걷어 내고 기다린다. 급하게 끓인 수프는 맛이 얕다고 한다.
점심때가 되면 냄비 뚜껑을 연다. 김이 오르고 주방 전체에 냄새가 퍼진다. 그날 첫 그릇은 언제나 설거지하는 사람 몫이다.$b$),
  ('market-bread', 2, 40, '장날의 빵', $b$장이 서는 날에는 빵집 앞에 줄이 길다. 화덕에서 막 나온 빵은 껍질이 얇게 갈라져 있다.
집까지 들고 가는 동안 한쪽 끝이 없어지는 일이 많다. 누가 먹었는지는 묻지 않는 것이 예의다.
남은 빵은 다음 날 수프에 적셔 먹는다. 어떤 사람들은 그쪽이 더 맛있다고 한다. 그래서 일부러 하나를 더 사는 집도 있다.$b$),
  ('tower-light', 2, 50, '타워의 불빛', $b$해가 지면 산 위의 타워에 불이 들어온다. 도시 어디에서나 보여서, 길을 잃은 사람은 그 불빛을 보고 방향을 찾는다.
전망대에 올라가면 반대로 도시의 불빛이 발밑에 깔린다. 창마다 켜진 불이 하나씩 다 누군가의 저녁이다.
내려오는 길에는 다들 조금 말이 없어진다. 큰 것을 보고 나면 그렇게 된다.$b$),
  ('star-child', 3, 10, '별을 주운 아이', $b$옛날에 뒷산에서 별을 주운 아이가 있었다. 별은 따뜻했고 손바닥만 했다.
아이는 별을 주머니에 넣고 집으로 왔다. 그날 밤 하늘에는 별 하나만큼 어두운 자리가 생겼다.
아이는 그 자리를 오래 올려다보다가 다시 산에 올랐다. 가장 높은 바위에 별을 올려놓자 별은 천천히 떠올랐다. 그 뒤로 그 바위에서는 별이 유난히 가깝게 보인다고 한다.$b$),
  ('bridge-giant', 3, 20, '돌다리 거인', $b$강이 넓어서 건널 수 없던 때의 이야기다. 산에서 내려온 거인이 강가에 앉아 사람들이 헤매는 것을 보았다.
거인은 말없이 강에 엎드렸다. 사람들은 거인의 등을 밟고 강을 건넜다. 하루가 지나고 한 해가 지나도 거인은 일어나지 않았다.
등에 이끼가 끼고 풀이 자랐다. 지금 그 자리에 있는 돌다리가 그 거인이라고 한다. 다리를 건널 때 발소리를 죽이는 것은 그래서다.$b$),
  ('moon-angler', 3, 30, '달을 낚은 어부', $b$고기가 통 잡히지 않던 밤에 한 어부가 물에 뜬 달에 낚싯줄을 던졌다. 장난이었는데 줄이 팽팽해졌다.
끌어 올리자 하늘의 달이 조금 내려왔다. 물이 불고 바람이 멎었다. 어부는 겁이 나서 줄을 끊었다.
달은 제자리로 돌아갔지만 한쪽에 바늘 자국이 남았다. 달에 보이는 작은 얼룩이 그것이라고 한다. 그 뒤로 어부들은 달이 뜬 자리에는 줄을 던지지 않는다.$b$),
  ('winter-bird', 3, 40, '겨울을 데려온 새', $b$처음에는 겨울이 없었다고 한다. 나무는 쉬지 못했고 땅은 해마다 조금씩 말라 갔다.
흰 새 한 마리가 먼 북쪽에서 눈 한 줌을 물고 날아왔다. 새가 날개를 털자 온 땅에 눈이 내렸다.
나무는 잎을 내려놓고 잠들었고, 땅은 눈 밑에서 물을 모았다. 봄이 오자 모든 것이 전보다 푸르렀다. 첫눈이 오는 날 흰 새를 보면 그해 농사가 잘된다는 말이 여기서 나왔다.$b$),
  ('sky-isle', 3, 50, '하늘에 뜬 섬', $b$구름 위에 섬이 하나 떠 있다는 이야기가 있다. 맑은 날 뒷산 꼭대기에서 보면 그림자만 겨우 보인다.
옛날에 땅이 좁아서 다투던 두 마을이 있었는데, 다툼이 지겨워진 땅 한 조각이 스스로 떠올랐다고 한다.
섬은 바람을 따라 천천히 돈다. 그 그림자가 지나가는 밭에는 비가 알맞게 온다. 그래서 농부들은 그림자를 보면 모자를 벗는다.$b$)
on conflict (id) do nothing;

notify pgrst, 'reload schema';

commit;

-- ───────── 확인: 결과가 '통과'여야 한다(읽기만 한다) ─────────
select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) >= 20 from public.content_books) as "책_스무_편",
  (select count(distinct shelf) = 4 and min(n) >= 5 from (select shelf, count(*) as n from public.content_books where enabled group by shelf) s) as "서가_넷에_다섯씩",
  (select bool_and(char_length(body) between 150 and 400) from public.content_books) as "글_길이",
  (select c.relrowsecurity and has_table_privilege('authenticated', c.oid, 'SELECT') is not true
      and has_column_privilege('authenticated', c.oid, 'body', 'SELECT')
      and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
      and not has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
    from pg_class c where c.oid = 'public.content_books'::regclass) as "읽기만_열림",
  -- 권한 다섯 칸(docs/agent/workflow.md 3절)
  (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
    and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as "프로필_고칠_칸_넷",
  (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as "프로필_읽기만",
  not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as "프로필_밖에서_못_봄",
  not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
    and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
      or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as "열린_쓰기_없음",
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as "쓰기_정책_그대로"
  ) a, jsonb_each(to_jsonb(a)) e) v;
