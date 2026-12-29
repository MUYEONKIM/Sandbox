begin;
set local lock_timeout='5s';
-- 원정 장비. 같은 물건도 한 점씩 보관한다. 가방 한도 없이 100점씩 읽는다.
create table if not exists public.content_run_gear (
 id text primary key,
 slot text not null check(slot in ('weapon','coat','accessory')),
 region text references public.content_plain_regions(id),
 name text not null,
 effects jsonb not null default '[]',
 travel jsonb not null default '{}',
 description text[] not null,
 unique(id,slot),
 check((slot='accessory')=(region is null))
);
create table if not exists public.content_gear_levels (
 level integer primary key check(level between 0 and 5), grade text unique not null,
 power integer not null, strength integer not null, scrap integer not null, cost integer
);
insert into public.content_gear_levels values
 (0,'R',7,45,1,3),(1,'SR',10,54,2,7),(2,'SSR',13,63,4,16),
 (3,'UR',16,72,8,34),(4,'UIR',19,81,16,72),(5,'SPR',22,90,32,null)
on conflict(level) do update set grade=excluded.grade,power=excluded.power,strength=excluded.strength,scrap=excluded.scrap,cost=excluded.cost;
create table if not exists public.player_run_gear (
 serial bigint generated always as identity primary key,
 player uuid not null references public.profiles(id) on delete cascade,
 item text not null, slot text not null,
 foreign key(item,slot) references public.content_run_gear(id,slot),
 level integer not null references public.content_gear_levels(level),
 wearer text references public.content_trip_heroes(id),
 locked boolean not null default false,
 melted boolean not null default false,
 check(not melted or (slot<>'accessory' and not locked and wearer is null)),
 source_run uuid, source_node integer, unique(source_run,source_node)
);
create unique index if not exists run_gear_worn on public.player_run_gear(player,wearer,slot) where wearer is not null;
create unique index if not exists run_gear_unique on public.player_run_gear(player,item) where slot='accessory';
create index if not exists run_gear_bag on public.player_run_gear(player,serial desc) where not melted;
create table if not exists public.player_run_scrap (
 player uuid primary key references public.profiles(id) on delete cascade,
 stock integer not null default 0 check(stock>=0)
);
alter table public.content_run_gear enable row level security;
alter table public.content_gear_levels enable row level security;
alter table public.player_run_gear enable row level security;
alter table public.player_run_scrap enable row level security;
revoke all on public.content_run_gear,public.content_gear_levels,public.player_run_gear,public.player_run_scrap from public,anon,authenticated;
revoke all on sequence public.player_run_gear_serial_seq from public,anon,authenticated;

insert into public.content_run_gear(id,slot,region,name,effects,description) values
 ('plain_weapon1','weapon','plain','보리낫','["harvest", "attackDamage"]',array['직접 쓰러뜨리면 기력 1, 차례에 한 번','공격 갈래의 타격 피해 증가','끊어도 발동']),
 ('plain_weapon2','weapon','plain','말뚝망치','["breakDmg", "weakDamage", "lead"]',array['끊기가 붙은 기술의 피해 증가','약해진 적을 때리는 피해 증가','첫 명령으로 때리면 끊기 1 추가']),
 ('plain_coat1','coat','plain','풀잎 조끼','["rescue", "firstShield"]',array['다른 한 명이 쓰러질 보통 타격을 체력 1로 버티게 함','첫 차례 방패 증가','전체 공격에도 발동']),
 ('plain_coat2','coat','plain','양치기 외투','["guardShield", "lowShield", "revenge"]',array['방어할 때 자기 방패 증가','체력 절반 이하에서 방어할 때 자기 방패 증가','직접 맞으면 다음 공격 강화, 차례에 한 번']),
 ('forest_weapon1','weapon','forest','가시 갈고리','["counter", "vsFire", "harvest"]',array['반격 피해 증가','불붙은 적에게 주는 피해 증가','직접 쓰러뜨리면 기력 1, 차례에 한 번']),
 ('forest_weapon2','weapon','forest','참나무 활','["echo", "summon"]',array['모두 움직이고 내 공격이 마지막 타격이면 맨 앞 적 추가타','부른 새의 피해 증가','내 공격이 마지막 타격이면 혼자 움직여도 발동']),
 ('forest_coat1','coat','forest','새순 웃옷','["purify", "heal"]',array['방어하면 앞의 한 명 묶임 해제와 독 절반','직접 회복량 증가','모두에게 적용']),
 ('forest_coat2','coat','forest','나무껍질 갑옷','["guardShield", "firstShield", "rescue"]',array['방어할 때 자기 방패 증가','첫 차례 방패 증가','다른 한 명이 쓰러질 보통 타격을 체력 1로 버티게 함']),
 ('marsh_weapon1','weapon','marsh','도깨비불 등불','["spread", "extraBurn"]',array['불붙은 적을 직접 쓰러뜨리면 남은 불 일부를 앞의 마른 적에게 옮김','붙이는 불 증가','불이 없어도 1을 옮김']),
 ('marsh_weapon2','weapon','marsh','갈대 창','["weakDamage", "breakDmg", "hush"]',array['약해진 적을 때리는 피해 증가','끊기가 붙은 기술의 피해 증가','약한 적을 때리면 예고한 보통 공격을 한 번 미룸']),
 ('marsh_coat1','coat','marsh','이끼 망토','["heal", "firstShield", "revenge"]',array['직접 회복량 증가','첫 차례 방패 증가','직접 맞으면 다음 공격 강화, 차례에 한 번']),
 ('marsh_coat2','coat','marsh','수련 저고리','["purify", "guardShield"]',array['방어하면 앞의 한 명 묶임 해제와 독 절반','방어할 때 자기 방패 증가','모두에게 적용']),
 ('cliff_weapon1','weapon','cliff','바람개비 창','["lead", "breakDmg"]',array['첫 명령으로 때리면 끊기 1 추가','끊기가 붙은 기술의 피해 증가','두 번째 명령까지']),
 ('cliff_weapon2','weapon','cliff','바위 쪼개기','["breakDmg", "firstBoost", "tide"]',array['끊기가 붙은 기술의 피해 증가','첫 공격 보정 증가','두 차례마다 타격 피해 증가, 두 번까지']),
 ('cliff_coat1','coat','cliff','산양 털옷','["firstShield", "guardShield", "rescue"]',array['첫 차례 방패 증가','방어할 때 자기 방패 증가','다른 한 명이 쓰러질 보통 타격을 체력 1로 버티게 함']),
 ('cliff_coat2','coat','cliff','솔개 날개옷','["dodge", "summon"]',array['첫 보통 타격을 피함','부른 새의 피해 증가','전체 공격에도 발동']),
 ('prism_weapon1','weapon','prism','무지개 칼','["trio", "single"]',array['내가 움직이고 세 갈래가 모두 나오면 다음 공격 강화','한 적을 겨눈 기술의 피해 증가','서로 다른 두 갈래부터']),
 ('prism_weapon2','weapon','prism','햇살 부채','["extraBoost", "attackDamage", "echo"]',array['쌓기와 다음 공격 보정 증가','공격 갈래의 타격 피해 증가','모두 움직이고 내 공격이 마지막 타격이면 맨 앞 적 추가타']),
 ('prism_coat1','coat','prism','빛무리 겉옷','["shield", "heal", "rod"]',array['방패를 주는 기술의 방패 증가','직접 회복량 증가','내게 모인 낙뢰를 명령할 때 붙잡음']),
 ('prism_coat2','coat','prism','꽃빛 조끼','["charge", "guardShield"]',array['필살기 한 칸을 채우고 시작','방어할 때 자기 방패 증가','첫 필살기 뒤 한 칸 더']),
 ('cloud_weapon1','weapon','cloud','번개 갈퀴','["rod", "counter"]',array['내게 모인 낙뢰를 명령할 때 붙잡음','반격 피해 증가','동료에게 모여도 발동']),
 ('cloud_weapon2','weapon','cloud','빗방울 지팡이','["delay", "extraBoost", "hush"]',array['차례를 미루는 기술의 피해 증가','쌓기와 다음 공격 보정 증가','약한 적을 때리면 예고한 보통 공격을 한 번 미룸']),
 ('cloud_coat1','coat','cloud','뇌운 갑옷','["revenge", "shield"]',array['직접 맞으면 다음 공격 강화, 차례에 한 번','방패를 주는 기술의 방패 증가','차례에 두 번까지']),
 ('cloud_coat2','coat','cloud','소나기 우비','["firstShield", "heal", "purify"]',array['첫 차례 방패 증가','직접 회복량 증가','방어하면 앞의 한 명 묶임 해제와 독 절반']),
 ('star_weapon1','weapon','star','초승달 활','["summon", "firstBoost", "trio"]',array['부른 새의 피해 증가','첫 공격 보정 증가','내가 움직이고 세 갈래가 모두 나오면 다음 공격 강화']),
 ('star_weapon2','weapon','star','북두칠성 검','["echo", "skillDmg"]',array['모두 움직이고 내 공격이 마지막 타격이면 맨 앞 적 추가타','스킬 갈래의 타격 피해 증가','내 공격이 마지막 타격이면 혼자 움직여도 발동']),
 ('star_coat1','coat','star','은하수 두루마기','["charge", "firstShield"]',array['필살기 한 칸을 채우고 시작','첫 차례 방패 증가','첫 필살기 뒤 한 칸 더']),
 ('star_coat2','coat','star','새벽별 망토','["firstBoost", "guardShield", "tide"]',array['첫 공격 보정 증가','방어할 때 자기 방패 증가','두 차례마다 타격 피해 증가, 두 번까지']),
 ('bone_weapon1','weapon','bone','신기루 단검','["dodge", "delay"]',array['첫 보통 타격을 피함','차례를 미루는 기술의 피해 증가','전체 공격에도 발동']),
 ('bone_weapon2','weapon','bone','상아 곡도','["lowDamage", "vsFire", "harvest"]',array['체력 절반 이하일 때 타격 피해 증가','불붙은 적에게 주는 피해 증가','직접 쓰러뜨리면 기력 1, 차례에 한 번']),
 ('bone_coat1','coat','bone','사막 여행복','["firstShield", "lowShield", "purify"]',array['첫 차례 방패 증가','체력 절반 이하에서 방어할 때 자기 방패 증가','방어하면 앞의 한 명 묶임 해제와 독 절반']),
 ('bone_coat2','coat','bone','등뼈 흉갑','["revenge", "counter"]',array['직접 맞으면 다음 공격 강화, 차례에 한 번','반격 피해 증가','차례에 두 번까지']),
 ('cave_weapon1','weapon','cave','울림 망치','["echo", "extraBoost"]',array['모두 움직이고 내 공격이 마지막 타격이면 맨 앞 적 추가타','쌓기와 다음 공격 보정 증가','내 공격이 마지막 타격이면 혼자 움직여도 발동']),
 ('cave_weapon2','weapon','cave','종유석 창','["single", "skillDmg", "tide"]',array['한 적을 겨눈 기술의 피해 증가','스킬 갈래의 타격 피해 증가','두 차례마다 타격 피해 증가, 두 번까지']),
 ('cave_coat1','coat','cave','동굴박쥐 망토','["purify", "guardShield"]',array['방어하면 앞의 한 명 묶임 해제와 독 절반','방어할 때 자기 방패 증가','모두에게 적용']),
 ('cave_coat2','coat','cave','수정 비늘옷','["shield", "firstShield", "rod"]',array['방패를 주는 기술의 방패 증가','첫 차례 방패 증가','내게 모인 낙뢰를 명령할 때 붙잡음']),
 ('abyss_weapon1','weapon','abyss','물살 작살','["tide", "single"]',array['두 차례마다 타격 피해 증가, 두 번까지','한 적을 겨눈 기술의 피해 증가','매 차례 증가']),
 ('abyss_weapon2','weapon','abyss','소라 나팔','["summon", "firstBoost", "trio"]',array['부른 새의 피해 증가','첫 공격 보정 증가','내가 움직이고 세 갈래가 모두 나오면 다음 공격 강화']),
 ('abyss_coat1','coat','abyss','잠수복','["rescue", "lowShield"]',array['다른 한 명이 쓰러질 보통 타격을 체력 1로 버티게 함','체력 절반 이하에서 방어할 때 자기 방패 증가','전체 공격에도 발동']),
 ('abyss_coat2','coat','abyss','파도 갑옷','["shield", "guardShield", "charge"]',array['방패를 주는 기술의 방패 증가','방어할 때 자기 방패 증가','필살기 한 칸을 채우고 시작']),
 ('dragon_weapon1','weapon','dragon','용니 대검','["harvest", "single"]',array['직접 쓰러뜨리면 기력 1, 차례에 한 번','한 적을 겨눈 기술의 피해 증가','끊어도 발동']),
 ('dragon_weapon2','weapon','dragon','서리 송곳','["weakDamage", "skillDmg", "hush"]',array['약해진 적을 때리는 피해 증가','스킬 갈래의 타격 피해 증가','약한 적을 때리면 예고한 보통 공격을 한 번 미룸']),
 ('dragon_coat1','coat','dragon','역린 갑옷','["revenge", "counter"]',array['직접 맞으면 다음 공격 강화, 차례에 한 번','반격 피해 증가','차례에 두 번까지']),
 ('dragon_coat2','coat','dragon','눈보라 외투','["guardShield", "lowShield", "dodge"]',array['방어할 때 자기 방패 증가','체력 절반 이하에서 방어할 때 자기 방패 증가','첫 보통 타격을 피함']),
 ('volcano_weapon1','weapon','volcano','용암 국자','["spread", "vsFire"]',array['불붙은 적을 직접 쓰러뜨리면 남은 불 일부를 앞의 마른 적에게 옮김','불붙은 적에게 주는 피해 증가','불이 없어도 1을 옮김']),
 ('volcano_weapon2','weapon','volcano','흑요석 칼','["vsFire", "extraBurn", "harvest"]',array['불붙은 적에게 주는 피해 증가','붙이는 불 증가','직접 쓰러뜨리면 기력 1, 차례에 한 번']),
 ('volcano_coat1','coat','volcano','잿빛 앞치마','["firstShield", "counter", "revenge"]',array['첫 차례 방패 증가','반격 피해 증가','직접 맞으면 다음 공격 강화, 차례에 한 번']),
 ('volcano_coat2','coat','volcano','화산재 두루마기','["purify", "heal"]',array['방어하면 앞의 한 명 묶임 해제와 독 절반','직접 회복량 증가','모두에게 적용']),
 ('hell_weapon1','weapon','hell','사슬 철퇴','["breakDmg", "weakDamage", "lead"]',array['끊기가 붙은 기술의 피해 증가','약해진 적을 때리는 피해 증가','첫 명령으로 때리면 끊기 1 추가']),
 ('hell_weapon2','weapon','hell','판관의 붓','["hush", "weakDamage"]',array['약한 적을 때리면 예고한 보통 공격을 한 번 미룸','약해진 적을 때리는 피해 증가','서로 다른 두 적까지']),
 ('hell_coat1','coat','hell','불꽃 장포','["tide", "vsFire"]',array['두 차례마다 타격 피해 증가, 두 번까지','불붙은 적에게 주는 피해 증가','매 차례 증가']),
 ('hell_coat2','coat','hell','쇠사슬 조끼','["lowShield", "guardShield", "dodge"]',array['체력 절반 이하에서 방어할 때 자기 방패 증가','방어할 때 자기 방패 증가','첫 보통 타격을 피함']),
 ('castle_weapon1','weapon','castle','피빛 레이피어','["drain", "lowDamage", "echo"]',array['흡수 비율 증가','체력 절반 이하일 때 타격 피해 증가','모두 움직이고 내 공격이 마지막 타격이면 맨 앞 적 추가타']),
 ('castle_weapon2','weapon','castle','가시 장미 홀','["hush", "lowDamage"]',array['약한 적을 때리면 예고한 보통 공격을 한 번 미룸','체력 절반 이하일 때 타격 피해 증가','서로 다른 두 적까지']),
 ('castle_coat1','coat','castle','성주의 예복','["heal", "shield", "purify"]',array['직접 회복량 증가','방패를 주는 기술의 방패 증가','방어하면 앞의 한 명 묶임 해제와 독 절반']),
 ('castle_coat2','coat','castle','문장 갑옷','["rescue", "shield"]',array['다른 한 명이 쓰러질 보통 타격을 체력 1로 버티게 함','방패를 주는 기술의 방패 증가','전체 공격에도 발동'])
on conflict(id) do update set region=excluded.region,name=excluded.name,effects=excluded.effects,description=excluded.description;

-- 공개 응답에는 본인이 가진 물건만 넣는다.
create or replace function public.gear_piece(g public.player_run_gear) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('serial',g.serial::text,'id',g.item,'slot',g.slot,'name',c.name,'region',c.region,
  'grade',l.grade,'level',g.level,'wearer',g.wearer,'locked',g.locked,'description',c.description,
  'power',case when g.slot='accessory' then 0 else l.power end,
  'scrap',case when g.slot<>'accessory' then l.scrap end,'cost',case when g.slot<>'accessory' then l.cost end)
 from public.content_run_gear c join public.content_gear_levels l on l.level=g.level where c.id=g.item;
$$;

create or replace function public.gear_bag(before_serial bigint default null) returns jsonb
language sql stable security definer set search_path='' as $$
 with me as (select public.run_me() as uid),
 page as (select g.* from public.player_run_gear g,me where g.player=me.uid and not g.melted
  and (before_serial is null or g.serial<before_serial) order by g.serial desc limit 101),
 shown as (select * from page order by serial desc limit 100)
 select jsonb_build_object('scrap',coalesce((select stock from public.player_run_scrap s,me where s.player=me.uid),0),
  'worn',coalesce((select jsonb_agg(public.gear_piece(g) order by g.wearer,g.slot)
     from public.player_run_gear g,me where g.player=me.uid and g.wearer is not null),'[]'),
  'pieces',coalesce((select jsonb_agg(public.gear_piece(s::public.player_run_gear) order by s.serial desc) from shown s),'[]'),
  'next',case when (select count(*) from page)>100 then (select min(serial)::text from shown) end);
$$;

create or replace function public.gear_equip(who text, place text, piece bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.run_me();
begin
 perform 1 from public.profiles where id=uid for update;
 if not found or (public.hero_list(uid) ? who) is not true or place is null or place not in ('weapon','coat','accessory') then
  raise exception 'bad slot';
 end if;
 if piece is not null and not exists(select 1 from public.player_run_gear g
  where g.serial=piece and g.player=uid and not g.melted and g.slot=place and (g.wearer is null or g.wearer=who)) then
  raise exception 'bad piece';
 end if;
 update public.player_run_gear set wearer=null where player=uid and wearer=who and slot=place and serial is distinct from piece;
 if piece is not null then
  update public.player_run_gear set wearer=who where player=uid and serial=piece;
 end if;
 return public.gear_bag();
end $$;

create or replace function public.gear_lock(piece bigint, keep boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.run_me();
begin
 perform 1 from public.profiles where id=uid for update;
 update public.player_run_gear set locked=keep where player=uid and serial=piece and not melted and keep is not null;
 if not found then raise exception 'bad piece'; end if;
 return public.gear_bag();
end $$;

create or replace function public.gear_melt(piece bigint, current_grade text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.run_me(); amount integer;
begin
 perform 1 from public.profiles where id=uid for update;
 update public.player_run_gear g set melted=true from public.content_gear_levels l
 where g.player=uid and g.serial=piece and g.slot<>'accessory' and g.wearer is null and not g.locked
 and not g.melted and g.level=l.level and l.grade=current_grade returning l.scrap into amount;
 if amount is null then raise exception 'bad piece'; end if;
 insert into public.player_run_scrap as s(player,stock) values(uid,amount)
  on conflict(player) do update set stock=s.stock+excluded.stock;
 return public.gear_bag();
end $$;

create or replace function public.gear_upgrade(piece bigint, current_grade text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.run_me(); price integer;
begin
 perform 1 from public.profiles where id=uid for update;
 update public.player_run_gear g set level=g.level+1 from public.content_gear_levels l
 where g.player=uid and g.serial=piece and not g.melted and g.slot<>'accessory'
 and g.level=l.level and l.grade=current_grade and l.cost is not null returning l.cost into price;
 if price is null then raise exception 'bad piece'; end if;
 update public.player_run_scrap set stock=stock-price where player=uid and stock>=price;
 if not found then raise exception 'not enough scrap'; end if;
 return public.gear_bag();
end $$;

-- 서버 내부에서만 호출. 중복 지급하지 않는다.
create or replace function public.gear_found(uid uuid, code text) returns jsonb
language plpgsql set search_path='' as $$
declare g public.player_run_gear;
begin
 insert into public.player_run_gear(player,item,slot,level)
 select uid,c.id,c.slot,0 from public.content_run_gear c where c.id=code and c.slot='accessory'
 on conflict(player,item) where slot='accessory' do nothing returning * into g;
 if not found then return null; end if;
 return public.gear_piece(g);
end $$;

-- 한 칸의 보상은 run_enter/run_moves의 잠금 아래 확정한다. 재전송은 last에서 읽는다.
create or replace function public.gear_drop(p public.player_runs, action text) returns jsonb
language plpgsql set search_path='' as $$
declare
 node jsonb:=public.run_node(p);
 kind text:=node->>'kind';
 roll integer:=floor(random()*100)::int;
 rank integer;
 g public.player_run_gear;
begin
 if action='moves' and p.fight_status='won' then
  rank:=case kind
   when 'fight' then case when roll<4 then 1 when roll<20 then 0 end
   when 'elite' then case when roll<25 then 2 else 1 end
   when 'boss' then case when roll<10 then 3 else 2 end end;
 elsif kind='chest' and action='chest:'||p.used[1] and p.used[1] in (node->>'gearChest','lucky') then
  rank:=(case when roll<25 then 2 else 1 end)+case when p.used[1]='lucky' then 1 else 0 end;
 end if;
 if rank is null then return null; end if;
 insert into public.player_run_gear(player,item,slot,level,source_run,source_node)
 select p.player,c.id,c.slot,rank,p.id,p.at from public.content_run_gear c
 where c.region=p.land and c.slot in ('weapon','coat') order by random() limit 1
 on conflict(source_run,source_node) do nothing returning * into g;
 if not found then return null; end if;
 return public.gear_piece(g);
end $$;

-- 한 번 읽은 장비와 수치는 동료를 바꾸거나 다음 칸에 들어가도 다시 읽지 않는다.
create or replace function public.gear_load(uid uuid, roster jsonb) returns jsonb
language sql stable set search_path='' as $$
 with worn as (
  select g.wearer,g.slot,g.item,g.level,l.power,l.strength,c.effects,c.travel
  from public.player_run_gear g join public.content_run_gear c on c.id=g.item
  join public.content_gear_levels l on l.level=g.level where g.player=uid and g.wearer is not null
 ), keys as (
  select w.wearer,w.slot,w.item,w.level,w.strength,k.code,
    (w.level=5 and k.pos=1 and jsonb_array_length(w.effects)=2) as wide
  from worn w cross join lateral jsonb_array_elements_text(w.effects) with ordinality k(code,pos)
  where k.pos=1 or k.pos=2 and w.level>=2 or k.pos=3 and w.level=5
 ), choice as (
  select distinct on(wearer,code) * from keys order by wearer,code,wide desc,level desc,slot
 )
 select jsonb_object_agg(h.id,h.val||jsonb_build_object('gear',jsonb_build_object(
  'version',1,'power',jsonb_build_object(
    'atk',coalesce((select power from worn where wearer=h.id and slot='weapon'),0),
    'hp',coalesce((select power from worn where wearer=h.id and slot='coat'),0)),
  'slots',coalesce((select jsonb_object_agg(slot,jsonb_build_object('id',item,'level',level)) from worn where wearer=h.id),'{}'),
  'travel',coalesce((select travel from worn where wearer=h.id and slot='accessory'),'{}'),
  'effects',coalesce((select jsonb_object_agg(code,jsonb_build_object('id',item,'level',level,'strength',strength,'wide',wide))
     from choice where wearer=h.id),'{}'))))
 from jsonb_each(roster) h(id,val);
$$;

create or replace function public.gear_pow(pow jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare h text; k text; v int; rate int;
begin
 for h in select jsonb_object_keys(pow->'loadout') loop
  foreach k in array array['atk','hp'] loop
   rate:=(pow#>>array['loadout',h,'gear','power',k])::int;
   if rate>0 then
    v:=(pow->h->>k)::int;
    pow:=jsonb_set(pow,array[h,k],to_jsonb(least(1200,v+(v*(1200-v)*rate+600000)/1200000)));
   end if;
  end loop;
 end loop;
 return pow;
end $$;

create or replace function public.gear_rules(r jsonb, pow jsonb) returns jsonb
language sql immutable set search_path='' as $$
 with keys as (
  select h.id,k.code,k.v,
    (pow->h.id->>case when k.code in ('shield','guardShield','lowShield','heal','firstShield') then 'hp' else 'atk' end)::int as scale
  from jsonb_each(pow->'loadout') h(id,crew) cross join lateral jsonb_each(h.crew#>'{gear,effects}') k(code,v)
 ), active as (
  select id,jsonb_object_agg(code,jsonb_build_object('id',v->'id','wide',v->'wide','n',
   case when code in ('harvest','lead','rod','charge','dodge','hush','rescue','purify') then 1
    when code='drain' then 4+(v->>'level')::int
    else greatest(1,(scale*(v->>'strength')::int+5000)/10000) end)) as effects
   from keys group by id
 )
 select case when count(*)=0 then r else r||jsonb_build_object('gear',jsonb_object_agg(id,effects)) end from active;
$$;

create or replace function public.gear_bonus(p public.player_runs, key text) returns int
language sql immutable set search_path='' as $$
 select coalesce(max((p.pow#>>array['loadout',h,'gear','travel',key])::int),0)
 from unnest(array['me']||p.party) q(h);
$$;

create or replace function public.gear_road(road jsonb) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_agg(case when v->>'kind'='chest' then v||jsonb_build_object('gain','gear','gearChest',
   case when 'iron'=any(m.chests) then 'iron' when 'plain'=any(m.chests) then 'plain' else 'lucky' end)
   else v end order by i)
 from jsonb_array_elements(road) with ordinality n(v,i) left join public.content_run_maps m on m.id=v->>'map';
$$;

CREATE OR REPLACE FUNCTION public.trip_play(r jsonb, s jsonb, picks text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
#variable_conflict use_variable
declare
  -- 판
  seed bigint := (s ->> 'seed')::bigint;
  step integer := (s ->> 'step')::integer;
  phase text := s ->> 'phase';
  kinds text[] := array(select jsonb_array_elements_text(s -> 'kinds'));
  gifts text[] := array(select jsonb_array_elements_text(s -> 'gifts'));
  offer text[] := array(select jsonb_array_elements_text(s -> 'offer'));
  told text[] := array(select jsonb_array_elements_text(s -> 'told'));
  lefts integer := (s ->> 'left')::integer;
  ev_id text := s -> 'event' ->> 'id';
  ev_who text := s -> 'event' ->> 'who';
  turns integer := (s ->> 'turns')::integer;
  breaks integer := (s ->> 'breaks')::integer;
  best integer := (s ->> 'best')::integer;
  best_by text := s ->> 'by';
  won boolean := (s ->> 'won')::boolean;
  -- 우리 셋(1은 나)
  h_id text[]; h_hp integer[]; h_max integer[]; h_sh integer[]; h_bo integer[]; h_act boolean[]; h_bond integer[]; h_po integer[]; h_bind boolean[]; h_wet integer[];
  -- 싸움
  f_kind text := s -> 'fight' ->> 'kind';
  f_turn integer := (s -> 'fight' ->> 'turn')::integer;
  energy integer := (s -> 'fight' ->> 'energy')::integer;
  cover text := s -> 'fight' ->> 'cover';
  e_kind text[]; e_hp integer[]; e_max integer[]; e_sh integer[]; e_burn integer[]; e_mark boolean[]; e_weak integer[]; e_up integer[];
  e_turn integer[]; e_move integer[]; e_dmg integer[]; e_at text[]; e_brk integer[]; e_broken boolean[]; e_under boolean[]; e_droop integer[]; e_thorn integer[];
  e_air integer[]; e_fell boolean[]; e_crust integer[];
  e_veil boolean[]; e_whole boolean[]; e_born boolean[]; e_glow integer[];
  e_wet integer[]; e_charge integer[]; e_open boolean[]; e_was integer[]; e_did integer[];
  -- 셈에 쓰는 값
  c_mark integer := (r -> 'cfg' ->> 'mark')::integer;
  c_weak integer := (r -> 'cfg' ->> 'weak')::integer;
  c_bond integer := (r -> 'cfg' ->> 'bond')::integer;
  -- 평원의 전투(plain_rules): 이기면 바로 끝나고, 무리의 힘이 막기와 힘 모으기에도 든다
  c_plain integer := coalesce((r -> 'cfg' ->> 'plain')::integer, 0);
  -- 평원의 아이템: 남은 수와, 이번 차례에 썼는지
  items jsonb := s -> 'items';
  f_used boolean := coalesce((s -> 'fight' ->> 'used')::boolean, false);
  -- 쌓이는 독의 백분율(무리의 힘이 는 만큼의 절반만. 여정의 전투에서는 step이 바뀌지 않는다), 때리는 횟수
  c_venom integer := (100 + coalesce((r -> 'steps' -> step ->> 'early')::integer, 100)) / 2;
  swings integer;
  -- 기술의 기력(묶였으면 1 더), 맞은 적의 가시, 차례가 끝날 때 움직일 적(깨어난 부하는 다음 차례부터)
  k_cost integer; thorn integer; movers boolean[];
  -- 바람(부는 곳에만): 이번 차례, 다음 차례, 늘어나는 백분율. 날기, 떨어짐, 껍질이 깨지는 배수
  f_wind text := s -> 'fight' ->> 'wind';
  f_next text;
  c_wind integer := coalesce((r -> 'steps' -> step ->> 'wind')::integer, 0);
  c_fly integer := coalesce((r -> 'cfg' ->> 'fly')::integer, 100);
  c_fell integer := coalesce((r -> 'cfg' ->> 'fell')::integer, 100);
  c_crack integer := coalesce((r -> 'cfg' ->> 'crack')::integer, 1);
  broke boolean; shell integer;
  -- 겹빛(있는 곳에만): 흰빛의 피해. e_glow는 빛을 남긴 사람(1 나, 2 첫 동료, 4 둘째 동료의 합). 장막이 있는 적에게 들어가는 백분율
  c_glow integer := coalesce((r -> 'steps' -> step ->> 'glow')::integer, 0);
  c_veil integer := coalesce((r -> 'cfg' ->> 'veil')::integer, 100);
  alone boolean;
  -- 낙뢰(치는 곳에만): 번개의 피해, 모인 사람, 막아 두었는지, 사이, 튕긴 번개의 백분율. 젖은 쪽이 받는 번개의 백분율과 젖어 있는 차례. e_full은 이번에 방전할 적
  c_bolt integer := coalesce((r -> 'steps' -> step ->> 'bolt')::integer, 0);
  f_bolt text := s -> 'fight' ->> 'bolt';
  f_held boolean := coalesce((s -> 'fight' ->> 'held')::boolean, false);
  c_every integer := coalesce((r -> 'cfg' ->> 'every')::integer, 1);
  c_back integer := coalesce((r -> 'cfg' ->> 'back')::integer, 100);
  c_wet integer := coalesce((r -> 'cfg' ->> 'wet')::integer, 100);
  c_soak integer := coalesce((r -> 'cfg' ->> 'soak')::integer, 0);
  e_full boolean[]; blow integer;
  -- 별자리(뜨는 곳에만): 별 둘을 이은 별빛의 피해, 하나와 셋의 백분율, 셋이 뜨는 백분율, 별이 떨어지기까지의 차례, 튼 별의 백분율. 이번 별자리와 켜진 수, 떨어지는 별(부른 적은 0부터, sky_in이 0이면 없다)
  c_star integer := coalesce((r -> 'steps' -> step ->> 'star')::integer, 0);
  c_one integer := coalesce((r -> 'cfg' ->> 'one')::integer, 100);
  c_three integer := coalesce((r -> 'cfg' ->> 'three')::integer, 100);
  c_often integer := coalesce((r -> 'cfg' ->> 'often')::integer, 0);
  c_far integer := coalesce((r -> 'cfg' ->> 'far')::integer, 1);
  c_swerve integer := coalesce((r -> 'cfg' ->> 'swerve')::integer, 100);
  f_stars text[] := case when s -> 'fight' ? 'stars' then array(select jsonb_array_elements_text(s -> 'fight' -> 'stars')) end;
  f_lit integer := coalesce((s -> 'fight' ->> 'lit')::integer, 0);
  sky_by integer := (s -> 'fight' -> 'comet' ->> 'by')::integer;
  sky_n integer := (s -> 'fight' -> 'comet' ->> 'n')::integer;
  sky_in integer := coalesce((s -> 'fight' -> 'comet' ->> 'in')::integer, 0);
  names text[]; olds text[];
  -- 메아리(울리는 곳에만): 마지막 명령이 울리는 백분율, 적이 되풀이하는 공격의 백분율, 이번 차례에 마지막으로 쓴 명령, 새 차례에 두를 방패. e_did는 앞 차례에 한 공격(없으면 -1), again은 되풀이하는지
  c_echo integer := coalesce((r -> 'steps' -> step ->> 'echo')::integer, 0);
  c_again integer := coalesce((r -> 'cfg' ->> 'again')::integer, 100);
  f_last jsonb := s -> 'fight' -> 'last';
  h_ring integer[] := array[0, 0, 0];
  again boolean; did integer; struck integer;
  -- 수압(있는 곳에만): 차례마다 오르는 백분율, 끝, 이번 차례와 다음 차례의 값
  c_press integer := coalesce((r -> 'steps' -> step ->> 'press')::integer, 0);
  c_most integer := coalesce((r -> 'cfg' ->> 'most')::integer, 0);
  f_press integer := coalesce((s -> 'fight' ->> 'press')::integer, 0);
  f_deep integer := 0;
  -- 낙인(찍히는 곳에만): 이번 차례에 찍힌 사람과, 사람마다 이번 차례에 기술로 준 피해의 합(방패가 막은 몫까지)
  c_brand integer := coalesce((r -> 'steps' -> step ->> 'brand')::integer, 0);
  f_brand text := s -> 'fight' ->> 'brand';
  h_dealt integer[];
  -- 모래늪(있는 곳에만): 빠진 사람의 기술에 더 드는 기력, 사람마다 빠져 있는지와 이번 차례에 적이 파묻었는지
  c_sand integer := coalesce((r -> 'steps' -> step ->> 'sand')::integer, 0);
  h_sunk boolean[]; h_bury boolean[] := '{f,f,f}';
  -- 흡혈(있는 곳에만): 적의 공격에 실제로 닳은 체력에서 때린 적이 되찾는 백분율, 들이켜기의 백분율, 때리기 전 우리 체력의 합
  c_sip integer := coalesce((r -> 'steps' -> step ->> 'sip')::integer, 0);
  c_drink integer := coalesce((r -> 'cfg' ->> 'drink')::integer, c_sip);
  h_was integer;
  -- 역린(있는 곳에만): 벌어진 비늘에 더 드는 백분율, 성난 공격의 백분율, 벌어진 적과 마지막으로 벌어졌던 적(0부터), 적마다 성이 났는지, 이번에 누가 몸을 말았는지
  c_scale integer := coalesce((r -> 'steps' -> step ->> 'scale')::integer, 0);
  c_rage integer := coalesce((r -> 'cfg' ->> 'rage')::integer, 100);
  f_scale integer := (s -> 'fight' ->> 'scale')::integer;
  f_scaled integer := (s -> 'fight' ->> 'scaled')::integer;
  e_rage boolean[] := array(select coalesce((g.v ->> 'rage')::boolean, false) from jsonb_array_elements(case when jsonb_typeof(s -> 'fight') = 'object' then s -> 'fight' -> 'foes' else '[]' end) with ordinality as g (v, i) order by g.i);
  coiled boolean := false; k_more integer;
  -- 열기(있는 곳에만): 한 칸마다 양쪽의 피해가 커지는 백분율, 끝, 터질 때 우리와 적이 다치는 백분율, 지금 칸과 적이 돋운 뒤의 칸
  c_heat integer := coalesce((r -> 'steps' -> step ->> 'heat')::integer, 0);
  c_brim integer := coalesce((r -> 'cfg' ->> 'brim')::integer, 0);
  c_erupt integer := coalesce((r -> 'cfg' ->> 'erupt')::integer, 0);
  c_scorch integer := coalesce((r -> 'cfg' ->> 'scorch')::integer, 0);
  f_heat integer := coalesce((s -> 'fight' ->> 'heat')::integer, 0);
  f_hot integer := 0;
  perks jsonb;
  fx jsonb := s #> '{fight,fx}';
  kit jsonb := r->'gear'; equip jsonb; item_fx jsonb; branch text; turns_used int;
  ready boolean; old_breaks int; killed boolean; spread boolean; idx int; amount int; other int;
  trait jsonb; hero jsonb; effect jsonb; gauge int;
  drained int; heal_now int; overflow_hp int; taunt int; counters int[]; z int;
  pick text; w text[]; head text; a text; b text;
  k jsonb; m jsonb; me integer; early integer;
  k_dmg integer; k_hits integer; k_burn integer; k_brk integer; k_vs integer; k_weak integer; k_shield integer; k_heal integer; k_boost integer; k_to text;
  targets integer[]; live integer[]; marked integer[]; friends integer[]; pool text[];
  i integer; j integer; n integer; x integer; p integer; base integer; mark_pct integer; hits integer; block integer;
  starting text; begins boolean; moving boolean; taking text; want integer; fresh boolean := true;
begin
  select array_agg(x.v ->> 'id' order by x.n), array_agg((x.v ->> 'hp')::integer order by x.n), array_agg((x.v ->> 'max')::integer order by x.n),
      array_agg((x.v ->> 'shield')::integer order by x.n), array_agg((x.v ->> 'boost')::integer order by x.n),
      array_agg((x.v ->> 'acted')::boolean order by x.n), array_agg((x.v ->> 'bond')::integer order by x.n), array_agg(coalesce((x.v ->> 'poison')::integer, 0) order by x.n),
      array_agg(coalesce((x.v ->> 'bound')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'wet')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'dealt')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'sunk')::boolean, false) order by x.n)
    into h_id, h_hp, h_max, h_sh, h_bo, h_act, h_bond, h_po, h_bind, h_wet, h_dealt, h_sunk
    from jsonb_array_elements(s -> 'party') with ordinality as x (v, n);
  if f_kind is not null then
    select array_agg(x.v ->> 'kind' order by x.n), array_agg((x.v ->> 'hp')::integer order by x.n), array_agg((x.v ->> 'max')::integer order by x.n),
        array_agg((x.v ->> 'shield')::integer order by x.n), array_agg((x.v ->> 'burn')::integer order by x.n), array_agg((x.v ->> 'mark')::boolean order by x.n),
        array_agg((x.v ->> 'weak')::integer order by x.n), array_agg((x.v ->> 'up')::integer order by x.n), array_agg((x.v ->> 'turn')::integer order by x.n),
        array_agg((x.v ->> 'move')::integer order by x.n), array_agg((x.v ->> 'dmg')::integer order by x.n), array_agg(x.v ->> 'at' order by x.n),
        array_agg((x.v ->> 'brk')::integer order by x.n), array_agg((x.v ->> 'broken')::boolean order by x.n),
        array_agg(coalesce((x.v ->> 'under')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'droop')::integer, 0) order by x.n),
        array_agg(coalesce((x.v ->> 'thorn')::integer, 0) order by x.n),
        array_agg(coalesce((x.v ->> 'air')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'fell')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'crust')::integer, 0) order by x.n),
        array_agg(coalesce((x.v ->> 'veil')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'whole')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'born')::boolean, false) order by x.n),
        array_agg(case when x.v ? 'glow' then (x.v -> 'glow' ? h_id[1])::integer + 2 * (x.v -> 'glow' ? h_id[2])::integer + 4 * (x.v -> 'glow' ? h_id[3])::integer else 0 end order by x.n),
        array_agg(coalesce((x.v ->> 'wet')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'charge')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'open')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'was')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'did')::integer, -1) order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop, e_thorn, e_air, e_fell, e_crust, e_veil, e_whole, e_born, e_glow, e_wet, e_charge, e_open, e_was, e_did
      from jsonb_array_elements(s -> 'fight' -> 'foes') with ordinality as x (v, n);
  end if;

  foreach pick in array picks loop
    w := string_to_array(pick, ':');
    if pick is null or cardinality(w) not between 1 and 3 then
      raise exception 'bad move';
    end if;
    head := w[1]; a := w[2]; b := w[3];
    starting := null; begins := false; moving := false; taking := null; want := 0;
    if fresh then
      -- 챙긴 것들이 모두에게 주는 힘의 합
      select coalesce(jsonb_object_agg(q.key, q.v), '{}') into perks from (
        select e.key, sum((e.value #>> '{}')::integer) as v from jsonb_array_elements(r -> 'gifts') g, jsonb_each(g -> 'patch') e
          where g ->> 'skill' is null and g ->> 'id' = any (gifts) group by e.key) q;
      fresh := false;
    end if;

    if head = 'w' and phase = 'road' and a is not null and b is null and (r -> 'steps' -> step) is not null and (s -> 'road' -> step) ? a then
      kinds := kinds || a;
      if a = 'event' then
        phase := 'event';
        seed := seed * 48271 % 2147483647;
        ev_id := r -> 'events' -> (seed % jsonb_array_length(r -> 'events'))::integer ->> 'id';
        seed := seed * 48271 % 2147483647;
        ev_who := h_id[2 + seed % 2];
      elsif a = 'rest' then
        phase := 'rest';
        for p in 1..3 loop
          h_hp[p] := least(h_max[p], h_hp[p] + (h_max[p] * (r -> 'cfg' ->> 'rest')::integer + 50) / 100);
        end loop;
      else
        if a = 'boss' then
          -- 군주 앞에서 말하는 사람을 고른다(화면만 쓴다)
          seed := seed * 48271 % 2147483647;
        end if;
        starting := a;
      end if;

    elsif head = 'a' and phase = 'fight' and a is not null then
      k := r -> 'skills' -> a;
      me := array_position(h_id, k ->> 'who');
      if k is null or me is null or h_hp[me] <= 0 or h_act[me] then
        raise exception 'bad move';
      end if;
      select k || coalesce(jsonb_object_agg(e.key, e.value order by array_position(gifts, g ->> 'id')), '{}') into k
        from jsonb_array_elements(r -> 'gifts') g, jsonb_each(g -> 'patch') e where g ->> 'skill' = a and g ->> 'id' = any (gifts);
      k_cost := (k ->> 'cost')::integer + case when h_bind[me] then 1 else 0 end + case when h_sunk[me] then c_sand else 0 end;
      hero := r -> 'heroes' -> h_id[me];
      trait := hero -> 'perks';
      effect := fx -> h_id[me];
      gauge := (hero ->> 'gauge')::int;
      if k ? 'special' then
        if coalesce((effect ->> 'gauge')::int,0) < gauge then raise exception 'not charged'; end if;
        k_cost := 0;
      end if;
      if k_cost > energy then
        raise exception 'bad move';
      end if;
      k_to := k ->> 'to';
      targets := '{}';
      if k_to = 'foe' then
        if b is null or b !~ '^[0-9]$' or coalesce(e_hp[b::integer + 1], 0) <= 0 or e_under[b::integer + 1] then
          raise exception 'bad move';
        end if;
        targets := array[b::integer + 1];
      elsif k_to = 'ally' then
        if b is null or coalesce(h_hp[array_position(h_id, b)], 0) <= 0 then
          raise exception 'bad move';
        end if;
      elsif b is not null or (k_to = 'random' and not exists (select 1 from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and not e_under[g.i])) then
        raise exception 'bad move';
      end if;
      if k_to = 'foes' then
        targets := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
      end if;
      k_dmg := (k ->> 'dmg')::integer; k_hits := (k ->> 'hits')::integer; k_burn := (k ->> 'burn')::integer; k_brk := (k ->> 'brk')::integer;
      k_vs := (k ->> 'vs_burn')::integer; k_weak := (k ->> 'weak')::integer; k_shield := (k ->> 'shield')::integer; k_heal := (k ->> 'heal')::integer; k_boost := (k ->> 'boost')::integer;
      if k_dmg > 0 then k_dmg := k_dmg + coalesce((perks ->> 'dmg')::integer, 0); end if;
      if k_burn > 0 then k_burn := k_burn + coalesce((perks ->> 'burn')::integer, 0); end if;
      drained := 0;
      equip:=kit->h_id[me]; killed:=false; spread:=false; old_breaks:=breaks;
      if kit is not null then
        branch:=r->'acts'->>a;
        effect:=effect||jsonb_build_object('branch',branch);
        if k_dmg>0 then
          for idx in 1..3 loop fx:=fx#-array[h_id[idx],'lastHit']; end loop;
          effect:=effect||'{"lastHit":1}'::jsonb;
        end if;
      end if;
      if trait is not null then
        if k_dmg > 0 then
          if h_hp[me]*2 <= h_max[me] then k_dmg:=k_dmg+coalesce((trait->>'lowDamage')::int,0); end if;
          if r->'acts'->>a='attack' then k_dmg:=k_dmg+coalesce((trait->>'attackDamage')::int,0); end if;
          k_vs:=k_vs+coalesce((trait->>'vsFire')::int,0);
        end if;
        if k_burn>0 then k_burn:=k_burn+coalesce((trait->>'extraBurn')::int,0); end if;
        if k_boost>0 then k_boost:=k_boost+coalesce((trait->>'extraBoost')::int,0); end if;
        if r->'acts'->>a='guard' then k_shield:=k_shield+coalesce((trait->>'guardShield')::int,0); end if;
        if k ? 'convert' then
          k_dmg:=k_dmg+least(h_sh[me],h_max[me]*(k->>'convert')::int/100);
          h_sh[me]:=0;
        end if;
        if gauge>0 then effect:=effect||jsonb_build_object('gauge',case when k ? 'special' then 0 else least(gauge,coalesce((effect->>'gauge')::int,0)+1) end); end if;
        if k ? 'counter' then effect:=effect||jsonb_build_object('counter',k->'counter'); end if;
        if k ? 'taunt' then effect:=effect||'{"taunt":1}'::jsonb; end if;
        if k ? 'summon' then effect:=effect||jsonb_build_object('remaining',2,'summon',(k->>'summon')::int+coalesce((trait->>'extraSummon')::int,0)); end if;
        if equip is not null then
          if k ? 'special' and (equip#>>'{charge,wide}')::boolean and not effect ? 'charged'
             and not exists(select 1 from unnest(h_id) members(person_id) where fx->person_id ? 'recharged') then
            effect:=effect||'{"charged":1,"recharged":1,"gauge":1}'::jsonb;
          end if;
          if k_dmg>0 then
            if equip ? 'lead' and h_act[1]::int+h_act[2]::int+h_act[3]::int <= (equip#>>'{lead,wide}')::boolean::int then
              k_brk:=k_brk+1;
            end if;
            if equip ? 'tide' then
              turns_used:=least(2,(f_turn-1)/case when (equip#>>'{tide,wide}')::boolean then 1 else 2 end);
              k_dmg:=k_dmg+turns_used*(equip#>>'{tide,n}')::int;
            end if;
            if branch='attack' then k_dmg:=k_dmg+coalesce((equip#>>'{attackDamage,n}')::int,0); end if;
            if branch='skill' then k_dmg:=k_dmg+coalesce((equip#>>'{skillDmg,n}')::int,0); end if;
            if k_to='foe' then k_dmg:=k_dmg+coalesce((equip#>>'{single,n}')::int,0); end if;
            if k_brk>0 then k_dmg:=k_dmg+coalesce((equip#>>'{breakDmg,n}')::int,0); end if;
            if k ? 'delay' then k_dmg:=k_dmg+coalesce((equip#>>'{delay,n}')::int,0); end if;
            if h_hp[me]*2<=h_max[me] then k_dmg:=k_dmg+coalesce((equip#>>'{lowDamage,n}')::int,0); end if;
            k_vs:=k_vs+coalesce((equip#>>'{vsFire,n}')::int,0);
          end if;
          if k ? 'counter' then effect:=effect||jsonb_build_object('counter',(effect->>'counter')::int+coalesce((equip#>>'{counter,n}')::int,0)); end if;
          if k ? 'summon' then effect:=effect||jsonb_build_object('summon',(effect->>'summon')::int+coalesce((equip#>>'{summon,n}')::int,0)); end if;
          if k ? 'drain' then k:=k||jsonb_build_object('drain',(k->>'drain')::int+coalesce((equip#>>'{drain,n}')::int,0)); end if;
          if k_boost>0 then k_boost:=k_boost+coalesce((equip#>>'{extraBoost,n}')::int,0); end if;
          if k_burn>0 then k_burn:=k_burn+coalesce((equip#>>'{extraBurn,n}')::int,0); end if;
          if k_heal>0 then k_heal:=k_heal+coalesce((equip#>>'{heal,n}')::int,0); end if;
          if k_shield>0 then k_shield:=k_shield+coalesce((equip#>>'{shield,n}')::int,0); end if;
          if branch='guard' then
            k_shield:=k_shield+coalesce((equip#>>'{guardShield,n}')::int,0);
            if h_hp[me]*2<=h_max[me] then k_shield:=k_shield+coalesce((equip#>>'{lowShield,n}')::int,0); end if;
          end if;
        end if;
        fx:=jsonb_set(fx,array[h_id[me]],effect);
      end if;
      energy := energy + (k ->> 'energy')::integer - k_cost;
      h_act[me] := true;
      h_bind[me] := false;
      h_sunk[me] := false;
      base := 0; struck := 1;
      if k_dmg > 0 then
        base := greatest(1, k_dmg + h_bo[me]);
        h_bo[me] := 0;
        mark_pct := c_mark + coalesce((perks ->> 'mark_pct')::integer, 0);
        marked := '{}';
        hits := case when k_to = 'random' then k_hits else cardinality(targets) * k_hits end;
        for j in 0..hits - 1 loop
          if k_to = 'random' then
            live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and not e_under[g.i] order by g.i);
            exit when cardinality(live) = 0;
            seed := seed * 48271 % 2147483647;
            i := live[1 + seed % cardinality(live)];
          else
            i := targets[1 + j / k_hits];
          end if;
          struck := i;
          continue when e_hp[i] <= 0;
          thorn := case when k_to = 'foes' then 0 else e_thorn[i] end;
          n := base + case when e_burn[i] > 0 then k_vs else 0 end;
          if e_weak[i]>0 then n:=n+coalesce((trait->>'weakDamage')::int,0); end if;
          if e_weak[i]>0 then n:=n+coalesce((equip#>>'{weakDamage,n}')::int,0); end if;
          k_more := case when c_scale > 0 and f_scale = i - 1 then (n * c_scale + 50) / 100 else 0 end;
          if e_mark[i] then
            marked := marked || i;
            n := (n * mark_pct + 50) / 100;
          end if;
          -- 순풍, 수압, 날기나 떨어짐이나 끊김, 껍질의 차례로
          if f_wind = 'tail' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if f_press > 0 then n := (n * (100 + f_press) + 50) / 100; end if;
          if f_heat > 0 then n := (n * (100 + f_heat * c_heat) + 50) / 100; end if;
          if e_air[i] > 0 then
            n := (n * c_fly + 50) / 100;
          elsif e_fell[i] then
            n := (n * c_fell + 50) / 100;
          elsif e_broken[i] then
            n := (n * c_mark + 50) / 100;
          end if;
          -- 벌어진 비늘의 몫은 곱하지 않고 더한다
          n := n + k_more;
          if e_veil[i] then n := greatest(1, (n * c_veil + 50) / 100); end if;
          if e_crust[i] > 0 then
            if n > e_crust[i] * c_crack then e_crust[i] := 0; else n := greatest(1, n - e_crust[i]); end if;
          end if;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          if k ? 'drain' then drained:=drained+least(e_hp[i],n-block); end if;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if c_brand > 0 then h_dealt[me] := h_dealt[me] + n; end if;
          if n - block > best then
            best := n - block;
            best_by := h_id[me];
          end if;
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          if e_hp[i]<=0 then
            killed:=true;
            if equip ? 'spread' and not spread and (e_burn[i]>0 or (equip#>>'{spread,wide}')::boolean) then
              for idx in 1..cardinality(e_hp) loop
                continue when e_hp[idx]<=0 or e_wet[idx]>0;
                e_burn[idx]:=e_burn[idx]+greatest(1,least(e_burn[i],(equip#>>'{spread,n}')::int));
                spread:=true;
                exit;
              end loop;
            end if;
          end if;
          if c_scale > 0 and f_scale = i - 1 then e_rage[i] := e_hp[i] > 0; end if;
          if e_hp[i] > 0 and not e_broken[i] then
            e_charge[i] := least(e_charge[i] + 1, coalesce((r -> 'foes' -> e_kind[i] ->> 'charge')::integer, 0));
          end if;
          broke := false;
          if e_hp[i] > 0 and e_air[i] > 0 then
            e_air[i] := e_air[i] - 1;
            if e_air[i] = 0 then
              -- 떨어졌다. 힘을 모으던 중이면 끊은 것이다
              e_fell[i] := true; e_broken[i] := true; e_brk[i] := 0;
              broke := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i] ->> 't' = 'big';
            end if;
          elsif e_hp[i] > 0 and e_brk[i] > 0 then
            e_brk[i] := greatest(0, e_brk[i] - 1 - k_brk - case when e_burn[i]>0 then coalesce((trait->>'burnBreak')::int,0) else 0 end);
            if e_brk[i] = 0 then
              e_broken[i] := true;
              broke := true;
            end if;
          end if;
          if broke then
            breaks := breaks + 1;
            if r -> 'foes' -> e_kind[i] -> 'droop' is not null then e_droop[i] := 2; end if;
            energy := energy + coalesce((perks ->> 'break_energy')::integer, 0);
            for p in 1..3 loop
              if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'break_shield')::integer, 0); end if;
            end loop;
          end if;
          -- 겹빛: 때린 사람의 빛이 남고, 서 있는 사람 모두의 빛이 모이면 흰빛이 터진다(혼자면 피해 없이 장막만 걷힌다)
          if c_glow > 0 and e_hp[i] > 0 and e_glow[i] & (1 << (me - 1)) = 0 then
            e_glow[i] := e_glow[i] | (1 << (me - 1));
            x := (h_hp[1] > 0)::integer + 2 * (h_hp[2] > 0)::integer + 4 * (h_hp[3] > 0)::integer;
            if e_glow[i] & x = x then
              alone := e_glow[i] in (1, 2, 4);
              if not alone then
                block := least(e_sh[i], c_glow);
                e_sh[i] := e_sh[i] - block;
                e_hp[i] := greatest(0, e_hp[i] - (c_glow - block));
              end if;
              if e_hp[i] <= 0 then
                e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
                for p in 1..3 loop
                  if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
                end loop;
                if r -> 'foes' -> e_kind[i] ? 'root' then
                  -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                  for x in 1..cardinality(e_hp) loop
                    if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                  end loop;
                end if;
              elsif e_veil[i] or not alone then
                e_veil[i] := false;
                if not e_broken[i] and r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i] ->> 't' = 'big' then
                  e_broken[i] := true; e_brk[i] := 0;
                  breaks := breaks + 1;
                  if r -> 'foes' -> e_kind[i] -> 'droop' is not null then e_droop[i] := 2; end if;
                  energy := energy + coalesce((perks ->> 'break_energy')::integer, 0);
                  for p in 1..3 loop
                    if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'break_shield')::integer, 0); end if;
                  end loop;
                end if;
              end if;
            end if;
          end if;
          -- 가시에 되받는다. 이것으로는 쓰러지지 않는다
          if thorn > 0 then
            block := least(h_sh[me], thorn);
            h_sh[me] := h_sh[me] - block;
            h_hp[me] := h_hp[me] - least(h_hp[me] - 1, thorn - block);
          end if;
        end loop;
        foreach i in array marked loop
          e_mark[i] := false;
        end loop;
        foreach i in array targets loop
          continue when e_hp[i] <= 0;
          if e_wet[i] = 0 then e_burn[i] := e_burn[i] + k_burn; end if;
          e_mark[i] := e_mark[i] or (k ->> 'mark')::integer = 1;
          e_weak[i] := greatest(e_weak[i], k_weak);
          if equip ? 'hush' and e_weak[i]>0 and not e_broken[i] and not fx ? ((i-1)::text)
             and r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit' then
            amount:=coalesce((fx->h_id[me]->>'muted')::int,0);
            if amount<= (equip#>>'{hush,wide}')::boolean::int then
              fx:=jsonb_set(fx,array[h_id[me],'muted'],to_jsonb(amount+1))||jsonb_build_object((i-1)::text,'{"delay":1}'::jsonb);
            end if;
          end if;
          if k ? 'delay' and not e_broken[i] and not coalesce(fx->((i-1)::text) ? 'waited',false)
             and r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit' then
            fx:=fx||jsonb_build_object((i-1)::text,'{"delay":1}'::jsonb);
          end if;
        end loop;
      end if;
      friends := case k_to when 'ally' then array[array_position(h_id, b)] when 'allies' then array[1, 2, 3] else array[me] end;
      foreach p in array friends loop
        continue when h_hp[p] <= 0;
        h_sh[p] := h_sh[p] + k_shield;
        if k_shield > 0 and h_id[p] = f_bolt then f_held := true; end if;
        heal_now:=case when k ? 'drain' then drained*(k->>'drain')::int/100
          when trait ? 'diagnose' and h_hp[p]*10<h_max[p]*3 then k_heal*(trait->>'diagnose')::int/100 else k_heal end;
        overflow_hp:=h_hp[p]+heal_now-h_max[p];
        if trait ? 'overflow' and overflow_hp>0 then
          h_sh[p]:=h_sh[p]+overflow_hp;
          if h_id[p]=f_bolt then f_held:=true; end if;
        end if;
        h_hp[p] := least(h_max[p], h_hp[p] + heal_now);
        if k_heal > 0 then h_po[p] := h_po[p] / 2; h_bind[p] := false; end if;
        h_bo[p] := h_bo[p] + k_boost;
      end loop;
      if (k ->> 'cover')::integer = 1 then
        cover := h_id[me];
        if f_bolt is not null then f_held := true; end if;
      end if;
      if equip ? 'harvest' and (killed or ((equip#>>'{harvest,wide}')::boolean and breaks>old_breaks))
         and not exists(select 1 from unnest(h_id) members(person_id) where fx->person_id ? 'harvested') then
        fx:=jsonb_set(fx,array[h_id[me],'harvested'],'1'::jsonb);
        energy:=energy+1;
      end if;
      if equip ? 'rod' and f_bolt is not null and (f_bolt=h_id[me] or (equip#>>'{rod,wide}')::boolean) then f_held:=true; end if;
      if equip ? 'purify' and branch='guard' then
        for p in 1..3 loop
          continue when h_hp[p]<=0 or (h_po[p]=0 and not h_bind[p]);
          h_po[p]:=h_po[p]/2; h_bind[p]:=false;
          exit when not (equip#>>'{purify,wide}')::boolean;
        end loop;
      end if;
      if (h_act[1] or h_hp[1] <= 0) and (h_act[2] or h_hp[2] <= 0) and (h_act[3] or h_hp[3] <= 0) then
        for p in 1..3 loop
          if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'all_shield')::integer, 0); end if;
        end loop;
      end if;
      -- 메아리: 이번 차례의 마지막 명령으로 적어 둔다
      if c_echo > 0 and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
        f_last := jsonb_build_object('who', h_id[me], 'id', a, 'to', k_to, 'at', case when k_to = 'random' then (struck - 1)::text else b end, 'dmg', (base * k_hits * c_echo + 50) / 100,
          'shield', (k_shield * c_echo + 50) / 100, 'heal', (k_heal * c_echo + 50) / 100, 'boost', (k_boost * c_echo + 50) / 100);
      end if;
      -- 별자리: 다음 별과 같은 명령이면 켜진다. 다 켜지면 적마다 별빛이 들고, 떨어지던 별이 부른 적에게(쓰러졌으면 체력이 가장 많은 적에게) 간다
      if c_star > 0 and f_lit < cardinality(f_stars) and r -> 'acts' ->> a = f_stars[f_lit + 1] and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
        f_lit := f_lit + 1;
        if f_lit = cardinality(f_stars) then
          for j in 1..cardinality(e_hp) + 1 loop
            if j <= cardinality(e_hp) then
              i := j;
              n := (c_star * case f_lit when 1 then c_one when 3 then c_three else 100 end + 50) / 100;
              continue when e_hp[i] <= 0;
            else
              exit when sky_in = 0;
              i := sky_by + 1;
              if e_hp[i] <= 0 then
                select g.i into i from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 order by g.hp desc, g.i limit 1;
              end if;
              exit when i is null;
              n := (sky_n * c_swerve + 50) / 100;
              sky_in := 0;
            end if;
            block := least(e_sh[i], n);
            e_sh[i] := e_sh[i] - block;
            e_hp[i] := greatest(0, e_hp[i] - (n - block));
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end loop;
        end if;
      end if;

      -- 열기: 때리는 기술이면 한 칸 오르고 아니면 한 칸 내린다
      if c_heat > 0 and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
        f_heat := least(c_brim, greatest(0, f_heat + case when k_dmg > 0 then 1 else -1-coalesce((k->>'cool')::int,0) end));
      end if;

    elsif head = 'i' and phase = 'fight' and a is not null then
      select g.v into k from jsonb_array_elements(r -> 'items') as g (v) where g.v ->> 'id' = a;
      if k is null or f_used or coalesce((items ->> a)::integer, 0) <= 0 then
        raise exception 'bad move';
      end if;
      if (k ->> 'heal')::integer > 0 then
        p := array_position(h_id, b);
        if p is null or h_hp[p] <= 0 or (h_hp[p] >= h_max[p] and h_po[p] = 0 and not h_bind[p]) then
          raise exception 'bad move';
        end if;
        h_hp[p] := least(h_max[p], h_hp[p] + (h_max[p] * (k ->> 'heal')::integer + 50) / 100);
        h_po[p] := h_po[p] / 2;
        h_bind[p] := false;
      elsif b is not null then
        raise exception 'bad move';
      end if;
      energy := energy + (k ->> 'energy')::integer;
      items := items || jsonb_build_object(a, (items ->> a)::integer - 1);
      f_used := true;

    elsif pick = 't' and phase = 'fight' then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      f_next := case when f_wind = 'tail' then 'head' when f_wind = 'head' then 'tail' end;
      f_deep := least(c_most, f_press + c_press);
      f_hot := f_heat;
      taunt:=null;
      if kit is not null then
        select count(distinct fx->who->>'branch') into turns_used from unnest(h_id) who;
        for p in 1..3 loop
          continue when h_hp[p]<=0;
          equip:=kit->h_id[p]; effect:=fx->h_id[p];
          if equip ? 'trio' and effect ? 'branch' and turns_used>=3-(equip#>>'{trio,wide}')::boolean::int then
            h_bo[p]:=h_bo[p]+(equip#>>'{trio,n}')::int;
          end if;
          if equip ? 'echo' and effect ? 'lastHit' and ((equip#>>'{echo,wide}')::boolean or
             (h_act[1] or h_hp[1]<=0) and (h_act[2] or h_hp[2]<=0) and (h_act[3] or h_hp[3]<=0)) then
            select g.idx into i from generate_subscripts(e_hp,1) g(idx) where e_hp[g.idx]>0 and not e_under[g.idx] order by g.idx limit 1;
            continue when i is null;
            n:=(equip#>>'{echo,n}')::int;
            block := least(e_sh[i], n);
            e_sh[i] := e_sh[i] - block;
            e_hp[i] := greatest(0, e_hp[i] - (n - block));
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for z in 1..3 loop
                if h_hp[z] > 0 then h_po[z] := h_po[z] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end if;
        end loop;
      end if;
      if fx is not null then
        for p in 1..3 loop
          effect:=fx->h_id[p];
          if effect ? 'taunt' then taunt:=p; end if;
          continue when not effect ? 'remaining';
          select g.idx into i from generate_subscripts(e_hp,1) g(idx) where e_hp[g.idx]>0 and not e_under[g.idx] order by g.idx limit 1;
          if h_hp[p]>0 and i is not null then
            n:=(effect->>'summon')::int;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for z in 1..3 loop
              if h_hp[z] > 0 then h_po[z] := h_po[z] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          end if;
          fx:=jsonb_set(fx,array[h_id[p]],case when h_hp[p]=0 or effect->>'remaining'='1' then effect-'remaining'-'summon'
            else effect||'{"remaining":1}'::jsonb end);
        end loop;
      end if;
      e_glow := array_fill(0, array[cardinality(e_hp)]);
      -- 방전할 적은 적이 움직이기 전에 정해진다(북이 채운 칸은 다음 차례에)
      e_full := array(select g.hp > 0 and not e_broken[g.n] and e_charge[g.n] > 0 and e_charge[g.n] >= (r -> 'foes' -> e_kind[g.n] ->> 'charge')::integer from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      movers := array(select g.hp > 0 from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      for i in 1..cardinality(e_hp) loop
        continue when not movers[i] or e_born[i] or e_hp[i]<=0;
        m := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i];
        e_under[i] := false;
        e_thorn[i] := 0;
        -- 다시 두를 껍질(이미 있거나 두르는 차례가 아니면 0). 날개가 있으면 껍질이 없을 때 떠오른다
        shell := case when m ->> 't' = 'harden' and e_crust[i] = 0 then coalesce((r -> 'foes' -> e_kind[i] ->> 'crust')::integer, 0) else 0 end;
        if not e_broken[i] and e_air[i] = 0 and e_crust[i] = 0 and r -> 'foes' -> e_kind[i] ? 'fly' then
          e_fell[i] := false;
          if shell = 0 then e_air[i] := (r -> 'foes' -> e_kind[i] ->> 'fly')::integer; end if;
        end if;
        -- 앞 차례에 한 공격과, 다음 차례에 되풀이될 수 있는 이번의 공격
        if fx->((i-1)::text) ? 'delay' then
          fx:=fx-((i-1)::text);
          if not e_broken[i] and not coalesce(e_full[i],false) then
            fx:=fx||jsonb_build_object((i-1)::text,'{"waited":1}'::jsonb);
            e_did[i]:=-1; e_turn[i]:=e_turn[i]-1; continue;
          end if;
        end if;
        did := e_did[i]; again := false;
        e_did[i] := case when c_echo > 0 and not e_broken[i] and m ->> 't' in ('hit', 'big', 'all') then e_move[i] else -1 end;
        if e_broken[i] or (m ->> 't' = 'echo' and did < 0) then
          null;
        elsif e_full[i] then
          n := coalesce((r -> 'foes' -> e_kind[i] ->> 'shock')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          n := n + e_up[i];
          if e_weak[i] > 0 then n := (n * c_weak + 50) / 100; end if;
          if f_wind = 'head' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if f_press > 0 then n := (n * (100 + f_press) + 50) / 100; end if;
          if f_heat > 0 then n := (n * (100 + f_heat * c_heat) + 50) / 100; end if;
          n := greatest(1, n);
          for p in 1..3 loop
            continue when h_hp[p] <= 0;
            blow := case when h_wet[p] > 0 then (n * c_wet + 50) / 100 else n end;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));
            if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          e_charge[i] := 0;
          e_open[i] := true;
        elsif m ->> 't' = 'rain' then
          for p in 1..3 loop
            if h_hp[p] > 0 then h_wet[p] := c_soak + 1; end if;
          end loop;
          if (m ->> 'all')::boolean then
            for x in 1..cardinality(e_hp) loop
              if e_hp[x] > 0 then e_wet[x] := c_soak + 1; e_burn[x] := 0; end if;
            end loop;
          end if;
        elsif m ->> 't' = 'drum' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and g.i <> i);
          if cardinality(live) = 0 then e_up[i] := e_up[i] + n; end if;
          foreach x in array live loop
            e_up[x] := e_up[x] + n;
            if not e_broken[x] and not e_open[x] then
              e_charge[x] := least(e_charge[x] + coalesce((m ->> 'fill')::integer, 0), coalesce((r -> 'foes' -> e_kind[x] ->> 'charge')::integer, 0));
            end if;
          end loop;
        elsif m ->> 't' = 'guard' then
          n := coalesce((m ->> 'shield')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_sh[i] := e_sh[i] + n;
        elsif m ->> 't' = 'up' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
        elsif m ->> 't' = 'cheer' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and g.i <> i);
          if cardinality(live) = 0 then live := array[i]; end if;
          foreach x in array live loop
            e_up[x] := e_up[x] + n;
          end loop;
        elsif m ->> 't' = 'mend' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          if (m ->> 'all')::boolean then
            for x in 1..cardinality(e_hp) loop
              if e_hp[x] > 0 then e_hp[x] := least(e_max[x], e_hp[x] + n); end if;
            end loop;
          else
            e_hp[i] := least(e_max[i], e_hp[i] + n);
          end if;
        elsif m ->> 't' = 'rewind' and (not coalesce((m ->> 'ally')::boolean, false) or exists (select 1 from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 and g.i <> i)) then
          -- 되감기: 이번 차례가 시작될 때의 체력으로. ally면 자기 말고 가장 많이 닳은 제 편
          x := i;
          if (m ->> 'ally')::boolean then
            select g.i into x from unnest(e_hp, e_was) with ordinality as g (hp, was, i) where g.hp > 0 and g.i <> i order by greatest(0, g.was - g.hp) desc, g.i limit 1;
          end if;
          e_hp[x] := greatest(e_hp[x], e_was[x]);
        elsif m ->> 't' = 'rewind' or (m ->> 't' = 'comet' and sky_in > 0) then
          n := coalesce((m ->> 'up')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
        elsif m ->> 't' = 'dive' then
          e_under[i] := true;
        elsif m ->> 't' = 'thorn' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_thorn[i] := n;
        elsif shell > 0 then
          if c_plain = 1 then shell := (shell * early + 50) / 100; end if;
          e_air[i] := 0;
          e_crust[i] := shell;
        elsif m ->> 't' = 'gale' and f_next = 'tail' then
          f_next := 'head';
        elsif m ->> 't' = 'deepen' and c_press > 0 and f_deep < c_most then
          f_deep := least(c_most, f_deep + c_press);
        elsif m ->> 't' = 'stoke' then
          -- 이번 공격들은 돋우기 전의 칸으로 센다
          if c_heat > 0 then f_hot := least(c_brim, f_hot + coalesce((m ->> 'n')::integer, 0)); end if;
        elsif m ->> 't' = 'coil' then
          coiled := true;
        elsif m ->> 't' = 'bury' then
          -- 파묻기: 노린 사람이 서 있으면 새 차례에 빠진다. 앞에 선 사람이 대신하지 못한다
          x := array_position(h_id, e_at[i]);
          if h_hp[x] > 0 then h_bury[x] := true; end if;
        elsif m ->> 't' in ('gale', 'harden', 'deepen') then
          n := coalesce((m ->> 'up')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
        elsif m ->> 't' = 'veil' then
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and not e_veil[g.i] and (g.i = i or coalesce((m ->> 'all')::boolean, false)));
          if cardinality(live) = 0 then
            n := coalesce((m ->> 'up')::integer, 0);
            if c_plain = 1 then n := (n * early + 50) / 100; end if;
            e_up[i] := e_up[i] + n;
          end if;
          foreach x in array live loop
            e_veil[x] := true;
          end loop;
        elsif m ->> 't' = 'call' then
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] <= 0 and r -> 'foes' -> e_kind[g.i] ? 'kin');
          if cardinality(live) = 0 then
            n := coalesce((m ->> 'up')::integer, 0);
            if c_plain = 1 then n := (n * early + 50) / 100; end if;
            e_up[i] := e_up[i] + n;
          end if;
          foreach x in array live loop
            e_hp[x] := greatest(1, (e_max[x] * coalesce((m ->> 'n')::integer, 0) + 50) / 100);
            e_sh[x] := 0; e_burn[x] := 0; e_mark[x] := false; e_weak[x] := 0; e_up[x] := 0; e_broken[x] := false;
          end loop;
        else
          if m ->> 't' = 'echo' then
            -- 되풀이: 앞의 공격과 같은 횟수로, 피해만
            again := true;
            m := r -> 'foes' -> e_kind[i] -> 'moves' -> did;
            m := jsonb_build_object('t', m -> 't', 'hits', coalesce(m -> 'hits', '1'));
          end if;
          swings := coalesce((m ->> 'hits')::integer, 1);
          n := e_dmg[i] + e_up[i];
          if again then n := (n * c_again + 50) / 100; end if;
          if e_weak[i] > 0 then n := (n * c_weak + 50) / 100; end if;
          if e_rage[i] then n := (n * c_rage + 50) / 100; end if;
          if e_droop[i] > 0 then
            if swings = 1 then n := (n * coalesce((r -> 'foes' -> e_kind[i] ->> 'droop')::integer, 100) + 50) / 100; else swings := swings - 1; end if;
          end if;
          if f_wind = 'head' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if f_press > 0 then n := (n * (100 + f_press) + 50) / 100; end if;
          if f_heat > 0 then n := (n * (100 + f_heat * c_heat) + 50) / 100; end if;
          n := greatest(1, n);
          if m ->> 't' = 'comet' then
            -- 별을 부른다. 이번 차례의 끝에 하나 주므로 하나 더 적어 둔다
            sky_by := i - 1; sky_n := n; sky_in := c_far + 1;
            friends := '{}';
          elsif m ->> 't' = 'verdict' then
            -- 판결: 낙인 찍힌 사람만. 앞에 선 사람이 대신 맞지 못하고, 없거나 쓰러졌으면 헛친다
            x := array_position(h_id, e_at[i]);
            friends := case when h_hp[x] > 0 then array[x] else '{}'::integer[] end;
          elsif m ->> 't' = 'all' then
            friends := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
          else
            x := array_position(h_id, cover);
            if coalesce(h_hp[x],0)<=0 and h_hp[taunt]>0 then x:=taunt; end if;
            if x is null or h_hp[x] <= 0 then x := array_position(h_id, e_at[i]); end if;
            friends := array_fill(x, array[swings]);
          end if;
          h_was := h_hp[1] + h_hp[2] + h_hp[3];
          counters:='{}';
          foreach p in array friends loop
            if h_hp[p] <= 0 then
              p := case when h_hp[1] > 0 then 1 when h_hp[2] > 0 then 2 when h_hp[3] > 0 then 3 end;
              exit when p is null;
            end if;
            equip:=kit->h_id[p];
            ready:=kit is not null and not again and m->>'t' in ('hit','all')
              and not exists(select 1 from unnest(h_id) members(person_id) where fx->person_id ? 'protected');
            if ready and equip ? 'dodge' and (m->>'t'='hit' or (equip#>>'{dodge,wide}')::boolean) then
              fx:=jsonb_set(fx,array[h_id[p],'protected'],'1'::jsonb);
              continue;
            end if;
            if fx->h_id[p] ? 'counter' and p<>all(counters) then counters:=counters||p; end if;
            blow := case when h_wet[p] > 0 and (m ->> 'volt')::boolean then (n * c_wet + 50) / 100 else n end;
            if ready and blow>=h_hp[p]+h_sh[p] then
              for idx in 1..3 loop
                item_fx:=kit->h_id[idx]->'rescue';
                continue when idx=p or h_hp[idx]<=0 or item_fx is null;
                continue when m->>'t'<>'hit' and not (item_fx->>'wide')::boolean;
                fx:=jsonb_set(fx,array[h_id[idx],'protected'],'1'::jsonb);
                blow:=h_hp[p]+h_sh[p]-1;
                exit;
              end loop;
            end if;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));
            if h_hp[p] <= 0 then
              h_po[p] := 0;
              h_bind[p] := false;
              h_wet[p] := 0;
            elsif blow > block then
              if (m ->> 'bind')::boolean then h_bind[p] := true; end if;
              h_po[p] := h_po[p] + (coalesce((m ->> 'poison')::integer, 0) * c_venom + 50) / 100;
              x := coalesce((m ->> 'sap')::integer, 0);
              if c_plain = 1 then x := (x * early + 50) / 100; end if;
              if x > 0 then h_bo[p] := greatest(h_bo[p] - x, least(h_bo[p], -x)); end if;
            end if;
            if h_hp[p] > 0 and (m ->> 'wet')::boolean then h_wet[p] := c_soak + 1; end if;
            if h_hp[p]>0 and equip ? 'revenge' then
              amount:=coalesce((fx->h_id[p]->>'returned')::int,0);
              if amount<=(equip#>>'{revenge,wide}')::boolean::int then
                fx:=jsonb_set(fx,array[h_id[p],'returned'],to_jsonb(amount+1));
                h_bo[p]:=h_bo[p]+(equip#>>'{revenge,n}')::int;
              end if;
            end if;
          end loop;
          if m ->> 't' in ('hit', 'big', 'all', 'drink') then e_rage[i] := false; end if;
          if c_sip > 0 and not again and m ->> 't' in ('hit', 'big', 'all', 'drink') then
            e_hp[i] := least(e_max[i], e_hp[i] + ((h_was - h_hp[1] - h_hp[2] - h_hp[3]) * case when m ->> 't' = 'drink' then c_drink else c_sip end + 50) / 100);
          end if;
          foreach p in array counters loop
            n:=(fx->h_id[p]->>'counter')::int;
            fx:=fx#-array[h_id[p],'counter'];
            continue when h_hp[p]<=0 or e_hp[i]<=0;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for z in 1..3 loop
              if h_hp[z] > 0 then h_po[z] := h_po[z] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          end loop;
        end if;
        if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
          phase := 'end';
          won := false;
          exit;
        end if;
      end loop;
      -- 낙뢰: 적이 모두 움직인 뒤에 떨어진다. 막아 두었으면 체력이 가장 많은 적에게 튕긴다. 그 사람이 쓰러졌으면 없다
      p := array_position(h_id, f_bolt);
      if phase = 'fight' and p is not null and h_hp[p] > 0 and (not f_held or 0 < any(e_hp)) then
        n := c_bolt;
        if c_plain = 1 then n := (n * early + 50) / 100; end if;
        if f_held then
          select g.i into i from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 order by g.hp desc, g.i limit 1;
          n := (n * c_back + 50) / 100;
          if e_wet[i] > 0 then n := (n * c_wet + 50) / 100; end if;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
        else
          if h_wet[p] > 0 then n := (n * c_wet + 50) / 100; end if;
          block := least(h_sh[p], n);
          h_sh[p] := h_sh[p] - block;
          h_hp[p] := greatest(0, h_hp[p] - (n - block));
          if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false;
          end if;
        end if;
      end if;
      -- 떨어지는 별: 한 차례 가까워지고, 다 되면 서 있는 사람 모두에게 떨어진다
      if phase = 'fight' and sky_in > 0 then
        sky_in := sky_in - 1;
        if sky_in = 0 then
          for p in 1..3 loop
            continue when h_hp[p] <= 0;
            block := least(h_sh[p], sky_n);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (sky_n - block));
            if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false;
          end if;
        end if;
      end if;
      -- 열기: 적이 모두 움직인 뒤 끝까지 찼으면 터진다. 양쪽이 함께 다치고, 적이 모두 쓰러졌으면 이긴 것이다
      if phase = 'fight' and c_heat > 0 then
        f_heat := f_hot;
        if f_heat >= c_brim then
          f_heat := 0;
          for i in 1..cardinality(e_hp) loop
            continue when e_hp[i] <= 0;
            n := (e_max[i] * c_scorch + 50) / 100;
            block := least(e_sh[i], n);
            e_sh[i] := e_sh[i] - block;
            e_hp[i] := greatest(0, e_hp[i] - (n - block));
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end loop;
          for p in 1..3 loop
            continue when h_hp[p] <= 0;
            n := (h_max[p] * c_erupt + 50) / 100;
            block := least(h_sh[p], n);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (n - block));
            if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
            phase := 'end'; won := false;
          end if;
        end if;
      end if;
      if phase = 'fight' then
        for i in 1..cardinality(e_hp) loop
          continue when e_hp[i] <= 0;
          e_weak[i] := greatest(0, e_weak[i] - 1);
          if not e_broken[i] then e_droop[i] := greatest(0, e_droop[i] - 1); end if;
          e_turn[i] := e_turn[i] + 1;
          if e_burn[i] > 0 then
            e_hp[i] := greatest(0, e_hp[i] - e_burn[i]);
            e_burn[i] := e_burn[i] - 1;
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end if;
        end loop;
        begins := true;
        -- 독: 쌓인 만큼 닳고 하나 준다. 불에 적이 모두 쓰러졌으면 이긴 것이 먼저다
        if exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
          for p in 1..3 loop
            continue when h_hp[p] <= 0 or h_po[p] = 0;
            h_hp[p] := greatest(0, h_hp[p] - h_po[p]);
            h_po[p] := case when h_hp[p] > 0 then h_po[p] - 1 else 0 end;
            if h_hp[p] <= 0 then h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false; begins := false;
          end if;
        end if;
        -- 메아리: 이번 차례의 마지막 명령이 줄어든 힘으로 한 번 더 든다. 방패는 새 차례를 연 뒤에 두른다
        if begins and f_last is not null and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
          n := (f_last ->> 'dmg')::integer;
          if n > 0 then
            if f_last ->> 'to' = 'foes' then
              targets := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
            else
              x := (f_last ->> 'at')::integer + 1;
              if e_hp[x] <= 0 then select g.i into x from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 order by g.hp desc, g.i limit 1; end if;
              targets := array[x];
            end if;
            foreach i in array targets loop
              continue when e_hp[i] <= 0;
              block := least(e_sh[i], n);
              e_sh[i] := e_sh[i] - block;
              e_hp[i] := greatest(0, e_hp[i] - (n - block));
              if e_hp[i] <= 0 then
                e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
                for p in 1..3 loop
                  if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
                end loop;
                if r -> 'foes' -> e_kind[i] ? 'root' then
                  -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                  for x in 1..cardinality(e_hp) loop
                    if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                  end loop;
                end if;
              end if;
            end loop;
          end if;
          if exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
            for p in 1..3 loop
              continue when h_hp[p] <= 0 or (f_last ->> 'to' <> 'allies' and h_id[p] <> case when f_last ->> 'to' = 'ally' then f_last ->> 'at' else f_last ->> 'who' end);
              h_hp[p] := least(h_max[p], h_hp[p] + (f_last ->> 'heal')::integer);
              h_bo[p] := h_bo[p] + (f_last ->> 'boost')::integer;
              h_ring[p] := (f_last ->> 'shield')::integer;
            end loop;
          end if;
          f_last := null;
        end if;
        if begins then
          h_wet := array(select greatest(0, g.v - 1) from unnest(h_wet) with ordinality as g (v, n) order by g.n);
          e_wet := array(select greatest(0, g.v - 1) from unnest(e_wet) with ordinality as g (v, n) order by g.n);
        end if;
      end if;

    elsif head = 'g' and phase = 'gift' and a is not null and b is null and a = any (offer) then
      taking := a;
      lefts := lefts - 1;
      offer := '{}';
      if lefts > 0 then want := 3; else moving := true; end if;

    elsif head = 'e' and phase = 'event' and b is null and a in ('a', 'b') then
      select e into m from jsonb_array_elements(r -> 'events') e where e ->> 'id' = ev_id;
      if m is null then
        raise exception 'bad move';
      end if;
      if a = 'a' then
        seed := seed * 48271 % 2147483647;
        p := 1 + seed % 3;
        h_hp[p] := h_hp[p] - least((m ->> 'hurt')::integer, h_hp[p] - 1);
        want := 1;
      else
        for p in 1..3 loop
          h_hp[p] := least(h_max[p], h_hp[p] + (m ->> 'heal')::integer);
        end loop;
        moving := true;
      end if;

    elsif head = 'c' and phase = 'rest' and b in ('0', '1') and a = any (h_id[2:3]) then
      p := array_position(h_id, a);
      h_bond[p] := h_bond[p] + 1;
      if a <> all (told) then told := told || a; end if;
      moving := true;

    else
      raise exception 'bad move';
    end if;

    -- 갈라지기: 기술 하나가 끝난 뒤나 차례의 끝에 절반 아래로 남은 적. 새 적은 맨 뒤에 붙고 이번 차례에는 움직이지 않는다
    if phase = 'fight' and head in ('a', 't') and true = any (e_whole) then
      for i in 1..cardinality(e_hp) loop
        continue when not e_whole[i] or e_hp[i] < 2 or e_hp[i] * 2 >= e_max[i];
        n := e_hp[i] / 2;
        e_hp[i] := e_hp[i] - n;
        e_kind := e_kind || e_kind[i]; e_hp := e_hp || n; e_max := e_max || e_max[i]; e_sh := e_sh || 0; e_burn := e_burn || 0; e_mark := e_mark || false; e_weak := e_weak || 0; e_up := e_up || e_up[i];
        e_turn := e_turn || (e_turn[i] + 1); e_move := e_move || e_move[i]; e_dmg := e_dmg || 0; e_at := e_at || null::text; e_brk := e_brk || 0; e_broken := e_broken || false; e_under := e_under || false;
        e_droop := e_droop || 0; e_thorn := e_thorn || 0; e_air := e_air || 0; e_fell := e_fell || false; e_crust := e_crust || 0; e_veil := e_veil || e_veil[i]; e_born := e_born || true; e_glow := e_glow || 0;
        e_wet := e_wet || 0; e_charge := e_charge || 0; e_open := e_open || false; e_was := e_was || 0; e_did := e_did || -1;
        e_whole[i] := false; e_whole := e_whole || false;
        if cardinality(e_hp) >= 4 then e_whole := array_fill(false, array[cardinality(e_hp)]); end if;
      end loop;
    end if;

    -- 싸움에서 이겼다
    if phase = 'fight' and starting is null and not exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
      begins := false;
      for p in 1..3 loop
        if h_hp[p] <= 0 then h_hp[p] := (h_max[p] * (r -> 'cfg' ->> 'revive')::integer + 50) / 100; end if;
        h_hp[p] := least(h_max[p], h_hp[p] + coalesce((perks ->> 'after_heal')::integer, 0));
      end loop;
      fx:=null;
      h_sh := array[0, 0, 0]; h_bo := array[0, 0, 0]; h_act := array[false, false, false]; h_bind := h_act; h_wet := h_sh; h_dealt := h_sh; h_sunk := h_act;
      if f_kind = 'boss' or c_plain = 1 then
        phase := 'end';
        won := true;
      else
        lefts := case when f_kind = 'elite' then 2 else 1 end;
        want := 3;
      end if;
    end if;

    -- 챙기기와 셋 가운데 고르기(고른 것을 챙긴 뒤 다음 셋, 낯선 곳에서는 하나를 뽑아 바로 챙김)
    for j in 1..2 loop
      if taking is not null then
        gifts := gifts || taking;
        fresh := true;
        select coalesce((g -> 'patch' ->> 'max_hp')::integer, 0) into x from jsonb_array_elements(r -> 'gifts') g where g ->> 'id' = taking and g ->> 'skill' is null;
        for p in 1..3 loop
          h_max[p] := h_max[p] + coalesce(x, 0);
          h_hp[p] := h_hp[p] + coalesce(x, 0);
        end loop;
        taking := null;
      end if;
      if want > 0 then
        pool := array(select g.v ->> 'id' from jsonb_array_elements(r -> 'gifts') with ordinality as g (v, n)
          where g.v ->> 'id' <> all (gifts) and (g.v ->> 'who' is null or g.v ->> 'who' = any (h_id)) order by g.n);
        offer := '{}';
        while cardinality(offer) < want and cardinality(pool) > 0 loop
          seed := seed * 48271 % 2147483647;
          x := 1 + seed % cardinality(pool);
          offer := offer || pool[x];
          pool := pool[:x - 1] || pool[x + 1:];
        end loop;
        want := 0;
        if phase = 'event' then
          taking := offer[1];
          moving := true;
        elsif cardinality(offer) = 0 then
          moving := true;
        else
          phase := 'gift';
          f_kind := null;
        end if;
      end if;
    end loop;

    if starting is not null then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      seed := seed * 48271 % 2147483647;
      e_kind := array(select jsonb_array_elements_text(r -> 'packs' -> starting -> (seed % jsonb_array_length(r -> 'packs' -> starting))::integer));
      phase := 'fight'; f_kind := starting; f_turn := 0; energy := 0; cover := null;
      n := cardinality(e_kind);
      e_hp := '{}'; e_turn := '{}';
      for i in 1..n loop
        e_hp[i] := ((r -> 'foes' -> e_kind[i] ->> 'hp')::integer * early + 50) / 100;
        seed := seed * 48271 % 2147483647;
        e_turn[i] := seed % (r -> 'foes' -> e_kind[i] ->> 'start')::integer;
      end loop;
      e_max := e_hp;
      e_sh := array_fill(0, array[n]); e_burn := e_sh; e_weak := e_sh; e_up := e_sh; e_dmg := e_sh; e_brk := e_sh;
      e_mark := array_fill(false, array[n]); e_broken := e_mark; e_under := e_mark; e_droop := e_sh; e_thorn := e_sh; e_air := e_sh; e_fell := e_mark; e_crust := e_sh; e_born := e_mark; e_glow := e_sh; e_wet := e_sh; e_charge := e_sh; e_open := e_mark; e_was := e_sh; e_did := array_fill(-1, array[n]); f_last := null;
      f_stars := null; f_lit := 0; sky_in := 0; e_rage := e_mark; f_scale := null; f_scaled := null; coiled := false; f_heat := 0;
      e_veil := array(select coalesce((r -> 'foes' -> g.k ->> 'veil')::boolean, false) from unnest(e_kind) with ordinality as g (k, i) order by g.i);
      e_whole := array(select n < 4 and coalesce((r -> 'foes' -> g.k ->> 'split')::boolean, false) from unnest(e_kind) with ordinality as g (k, i) order by g.i);
      for i in 1..n loop
        x := coalesce((r -> 'foes' -> e_kind[i] ->> 'crust')::integer, 0);
        if x > 0 then e_crust[i] := case when c_plain = 1 then (x * early + 50) / 100 else x end;
        else e_air[i] := coalesce((r -> 'foes' -> e_kind[i] ->> 'fly')::integer, 0); end if;
      end loop;
      f_wind := case when (r -> 'steps' -> step ->> 'wind')::integer > 0 then 'tail' end;
      e_move := array_fill(-1, array[n]); e_at := array_fill(null::text, array[n]);
      x := coalesce((perks ->> 'start_shield')::integer, 0);
      h_bo := array[0, 0, 0];
      h_sh := array[x + (h_bond[1] + h_bond[2] + h_bond[3]) * c_bond, x + h_bond[2] * c_bond, x + h_bond[3] * c_bond];
      begins := true;
    end if;

    if begins then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      f_turn := f_turn + 1;
      if starting is null then f_wind := f_next; end if;
      f_press := case when starting is null and c_press > 0 then f_deep else 0 end;
      turns := turns + 1;
      energy := (r -> 'cfg' ->> 'energy')::integer + case when f_turn = 1 then coalesce((perks ->> 'first_energy')::integer, 0) else 0 end;
      cover := null;
      f_used := false;
      f_bolt := null; f_held := false;
      if r->'heroes'->'me' ? 'perks' then
        if f_turn=1 then fx:='{}'; end if;
        for p in 1..3 loop
          if f_turn=1 then
            trait:=r->'heroes'->h_id[p]->'perks';
            h_sh[p]:=h_sh[p]+coalesce((trait->>'firstShield')::int,0);
            h_bo[p]:=h_bo[p]+coalesce((trait->>'firstBoost')::int,0);
            energy:=energy+coalesce((trait->>'firstEnergy')::int,0);
            fx:=fx||jsonb_build_object(h_id[p],'{}'::jsonb);
            equip:=kit->h_id[p];
            if equip is not null then
              h_sh[p]:=h_sh[p]+coalesce((equip#>>'{firstShield,n}')::int,0);
              h_bo[p]:=h_bo[p]+coalesce((equip#>>'{firstBoost,n}')::int,0);
              if equip ? 'charge' and (r->'heroes'->h_id[p]->>'gauge')::int>0 then
                fx:=jsonb_set(fx,array[h_id[p],'gauge'],'1'::jsonb);
              end if;
            end if;
          else
            fx:=jsonb_set(fx,array[h_id[p]],(fx->h_id[p])-'counter'-'taunt'-'branch'-'lastHit'-'returned'-'harvested'-'recharged');
          end if;
        end loop;
      end if;
      -- 역린: 서 있는 적의 번호 차례로 하나. 하나뿐이면 두 차례에 한 번, 누가 몸을 말았으면 없다
      if c_scale > 0 then
        live := array(select g.i - 1 from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
        if coiled or cardinality(live) = 0 or (cardinality(live) = 1 and f_scale is not distinct from live[1]) then
          f_scale := null;
        else
          select coalesce(min(g.i) filter (where g.i > coalesce(f_scaled, -1)), min(g.i)) into f_scale from unnest(live) as g (i);
          f_scaled := f_scale;
        end if;
        coiled := false;
      end if;
      -- 모래늪: 앞 차례에 기술을 쓰지 않았거나 적이 파묻은 서 있는 사람. 첫 차례에는 없다
      for p in 1..3 loop
        h_sunk[p] := c_sand > 0 and f_turn > 1 and h_hp[p] > 0 and (not h_act[p] or h_bury[p]);
      end loop;
      h_bury := '{f,f,f}';
      h_act := array[false, false, false];
      if f_turn > 1 then h_sh := h_ring; end if;
      h_ring := array[0, 0, 0];
      -- 낙인: 앞 차례에 가장 큰 피해를 준 서 있는 사람(같으면 앞사람)
      f_brand := null;
      if c_brand > 0 then
        select h_id[g.p] into f_brand from unnest(h_hp, h_dealt) with ordinality as g (hp, d, p) where g.hp > 0 and g.d > 0 order by g.d desc, g.p limit 1;
      end if;
      h_dealt := array[0, 0, 0];
      live := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
      for i in 1..cardinality(e_hp) loop
        continue when e_hp[i] <= 0;
        m := r -> 'foes' -> e_kind[i] -> 'moves';
        if e_move[i] < 0 or m -> e_move[i] ->> 't' <> 'guard' or e_broken[i] or e_open[i] then e_sh[i] := 0; end if;
        e_move[i] := e_turn[i] % jsonb_array_length(m);
        -- 되풀이할 것이 있으면 그 공격의 값으로
        again := m -> e_move[i] ->> 't' = 'echo' and e_did[i] >= 0;
        m := m -> case when again then e_did[i] else e_move[i] end;
        e_dmg[i] := (coalesce((m ->> 'dmg')::integer, 0) * early + 50) / 100;
        e_brk[i] := case when not again and (m ->> 't' in ('big', 'rewind', 'drink', 'stoke') or (m ->> 't' = 'verdict' and f_brand is not null)) then coalesce((m ->> 'brk')::integer, 0) else 0 end;
        -- 방전한 다음 차례는 틈이다
        e_open[i] := e_open[i] and not e_broken[i];
        e_broken[i] := e_open[i];
        if e_open[i] then e_brk[i] := 0; end if;
        e_born[i] := false;
        -- 되풀이는 앞에서 노리던 사람을 다시 노린다
        if not again or m ->> 't' = 'all' or coalesce(h_hp[array_position(h_id, e_at[i])], 0) <= 0 then e_at[i] := null; end if;
        if m ->> 't' = 'verdict' or (m ->> 't' in ('hit', 'big') and e_at[i] is null and f_brand is not null) then
          e_at[i] := f_brand;
        elsif m ->> 't' in ('hit', 'big', 'bury', 'drink') and e_at[i] is null then
          seed := seed * 48271 % 2147483647;
          -- 젖은 사람을 노리는 공격
          targets := case when (m ->> 'seek')::boolean then array(select g.i from unnest(live) with ordinality as g (i, n) where h_wet[g.i] > 0 order by g.n) else '{}' end;
          if cardinality(targets) = 0 then targets := live; end if;
          e_at[i] := h_id[targets[1 + seed % cardinality(targets)]];
        end if;
      end loop;
      if c_bolt > 0 and f_turn > 1 and f_turn % c_every = 0 then
        seed := seed * 48271 % 2147483647;
        f_bolt := h_id[live[1 + seed % cardinality(live)]];
      end if;
      if c_star > 0 then
        e_was := e_hp;
        -- 이번 차례의 별자리: 서 있는 사람들이 받은 기력으로 순서대로 다 할 수 있는 것 가운데 하나. 바로 앞의 것과 같은 것은 그것뿐일 때만
        olds := f_stars; f_stars := null; f_lit := 0;
        n := least(2, cardinality(live));
        if cardinality(live) > 2 then
          seed := seed * 48271 % 2147483647;
          if seed % 100 < c_often then n := 3; end if;
        end if;
        while n > 0 loop
          names := public.trip_stars(r, gifts, array(select h_id[g.i] from unnest(live) as g (i)), array(select h_id[g.i] from unnest(live) as g (i) where h_bind[g.i]), energy, n);
          if olds is not null and exists (select 1 from unnest(names) as g (v) where g.v <> array_to_string(olds, ',')) then names := array_remove(names, array_to_string(olds, ',')); end if;
          if cardinality(names) > 0 then
            seed := seed * 48271 % 2147483647;
            f_stars := string_to_array(names[1 + seed % cardinality(names)], ',');
            exit;
          end if;
          n := n - 1;
        end loop;
      end if;
    end if;

    if moving then
      step := step + 1;
      phase := 'road'; f_kind := null; offer := '{}'; lefts := 0; ev_id := null; ev_who := null;
    end if;
  end loop;

  return s || jsonb_build_object('seed', seed, 'step', step, 'phase', phase, 'kinds', to_jsonb(kinds), 'gifts', to_jsonb(gifts), 'offer', to_jsonb(offer), 'left', lefts,
    'event', case when ev_id is null then null else jsonb_build_object('id', ev_id, 'who', ev_who) end, 'told', to_jsonb(told),
    'turns', turns, 'breaks', breaks, 'best', best, 'by', best_by, 'won', won,
    'party', (select jsonb_agg(jsonb_build_object('id', h_id[g.i], 'hp', h_hp[g.i], 'max', h_max[g.i], 'shield', h_sh[g.i], 'boost', h_bo[g.i], 'acted', h_act[g.i], 'bond', h_bond[g.i])
        || case when h_po[g.i] > 0 then jsonb_build_object('poison', h_po[g.i]) else '{}'::jsonb end || case when h_bind[g.i] then '{"bound": true}'::jsonb else '{}'::jsonb end || case when h_wet[g.i] > 0 then jsonb_build_object('wet', h_wet[g.i]) else '{}'::jsonb end
        || case when h_dealt[g.i] > 0 then jsonb_build_object('dealt', h_dealt[g.i]) else '{}'::jsonb end
        || case when h_sunk[g.i] then '{"sunk": true}'::jsonb else '{}'::jsonb end order by g.i)
      from generate_series(1, 3) as g (i)),
    'fight', case when f_kind is null then null else jsonb_build_object('kind', f_kind, 'turn', f_turn, 'energy', energy, 'cover', cover,
      'foes', (select jsonb_agg(jsonb_build_object('kind', e_kind[g.i], 'hp', e_hp[g.i], 'max', e_max[g.i], 'shield', e_sh[g.i], 'burn', e_burn[g.i], 'mark', e_mark[g.i],
          'weak', e_weak[g.i], 'up', e_up[g.i], 'turn', e_turn[g.i], 'move', e_move[g.i], 'dmg', e_dmg[g.i], 'at', e_at[g.i], 'brk', e_brk[g.i], 'broken', e_broken[g.i])
          || case when e_under[g.i] then '{"under": true}'::jsonb else '{}'::jsonb end || case when e_droop[g.i] > 0 then jsonb_build_object('droop', e_droop[g.i]) else '{}'::jsonb end
          || case when e_thorn[g.i] > 0 then jsonb_build_object('thorn', e_thorn[g.i]) else '{}'::jsonb end || case when e_air[g.i] > 0 then jsonb_build_object('air', e_air[g.i]) else '{}'::jsonb end
          || case when e_fell[g.i] then '{"fell": true}'::jsonb else '{}'::jsonb end || case when e_crust[g.i] > 0 then jsonb_build_object('crust', e_crust[g.i]) else '{}'::jsonb end
          || case when e_veil[g.i] then '{"veil": true}'::jsonb else '{}'::jsonb end || case when e_whole[g.i] then '{"whole": true}'::jsonb else '{}'::jsonb end || case when e_born[g.i] then '{"born": true}'::jsonb else '{}'::jsonb end
          || case when e_glow[g.i] > 0 then jsonb_build_object('glow', (select jsonb_agg(h_id[y.j] order by y.j) from generate_series(1, 3) as y (j) where e_glow[g.i] & (1 << (y.j - 1)) > 0)) else '{}'::jsonb end
          || case when e_wet[g.i] > 0 then jsonb_build_object('wet', e_wet[g.i]) else '{}'::jsonb end || case when e_charge[g.i] > 0 then jsonb_build_object('charge', e_charge[g.i]) else '{}'::jsonb end || case when e_open[g.i] then '{"open": true}'::jsonb else '{}'::jsonb end || case when e_was[g.i] > 0 then jsonb_build_object('was', e_was[g.i]) else '{}'::jsonb end || case when e_did[g.i] >= 0 and e_hp[g.i] > 0 then jsonb_build_object('did', e_did[g.i]) else '{}'::jsonb end || case when e_rage[g.i] and e_hp[g.i] > 0 then '{"rage": true}'::jsonb else '{}'::jsonb end order by g.i)
        from generate_subscripts(e_hp, 1) as g (i))) || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end
      || case when fx is not null then jsonb_build_object('fx',fx) else '{}'::jsonb end
      || case when f_wind is not null then jsonb_build_object('wind', f_wind) else '{}'::jsonb end || case when c_press > 0 then jsonb_build_object('press', f_press) else '{}'::jsonb end || case when f_brand is not null then jsonb_build_object('brand', f_brand) else '{}'::jsonb end
      || case when f_bolt is not null then jsonb_build_object('bolt', f_bolt) else '{}'::jsonb end || case when f_held then '{"held": true}'::jsonb else '{}'::jsonb end
      || case when f_stars is not null then jsonb_build_object('stars', to_jsonb(f_stars)) else '{}'::jsonb end || case when f_lit > 0 then jsonb_build_object('lit', f_lit) else '{}'::jsonb end
      || case when sky_in > 0 then jsonb_build_object('comet', jsonb_build_object('by', sky_by, 'n', sky_n, 'in', sky_in)) else '{}'::jsonb end || case when f_last is not null then jsonb_build_object('last', f_last) else '{}'::jsonb end
      || case when f_scale is not null then jsonb_build_object('scale', f_scale) else '{}'::jsonb end || case when f_scaled is not null then jsonb_build_object('scaled', f_scaled) else '{}'::jsonb end || case when c_heat > 0 then jsonb_build_object('heat', f_heat) else '{}'::jsonb end end)
    || case when items is null then '{}'::jsonb else jsonb_build_object('items', items) end;
end;
$function$;

CREATE OR REPLACE FUNCTION public.hero_pow(who uuid, loadout jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with g as (select public.hero_grow(p.str, p.def, p.agi, p.luk, p.max_hp, (select max(x.level) from public.gear x where x.player = p.id)::integer) as v from public.profiles p where p.id = who),
    m as (select (g.v ->> 'atk')::integer as atk, (g.v ->> 'hp')::integer as hp from g)
  select jsonb_build_object('loadout',loadout,'me', jsonb_build_object('atk', m.atk, 'hp', m.hp), 'might', (m.atk + m.hp) / 2)
    || (select jsonb_object_agg(h.id, jsonb_build_object('atk', ((100 + (m.atk - 100) * q.share / 100 + q.up)*q.mult+50)/100, 'hp', ((100 + (m.hp - 100) * q.share / 100 + q.up)*q.mult+50)/100))
      from public.content_trip_heroes h
      cross join lateral (select 100+4*(loadout->h.id->>'level')::int as mult,public.plain_setting('share', 60) as share, public.plain_setting('heart', 5)
        * coalesce((select public.npc_stage(a.points) from public.npc_affinity a where a.player = who and a.npc = h.npc), 0) as up) q
      where h.id <> 'me')
    from m;
$function$;

CREATE OR REPLACE FUNCTION public.run_start(companions text[], land text, heroes boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
  two text[] := public.plain_two(companions);
  dice bigint := 1 + floor(random() * 2147483645)::bigint;
begin
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  if exists (select 1 from public.profiles x where x.id = me and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  if not exists (select 1 from public.content_plain_regions g where g.id = run_start.land and g.enabled and g.run) or not public.plain_is_open(public.run_book(me, run_start.land), run_start.land) then
    raise exception 'not open';
  end if;
  insert into public.player_runs (player, land, seed, road, party, items) values (me, run_start.land, dice, public.run_road(run_start.land, dice), two, public.plain_items())
    on conflict (player) where status = 'on' do nothing returning * into p;
  if not found then
    -- 답을 못 받아 다시 부른 것이면 방금 만든 판을 준다
    select * into p from public.player_runs x where x.player = me and x.status = 'on' for update;
    if p.step is distinct from 0 or p.land <> run_start.land or p.party <> two then
      raise exception 'already on';
    end if;
  else
    -- 지난 판은 기록만 남긴다
    update public.player_runs x set road = null, seen = true, fight = null, fight_status = null, fight_state = null, fight_moves = '{}', last = null, offer = '{}' where x.player = me and x.id <> p.id and x.road is not null;
    if heroes then
      p.pow:=jsonb_build_object('loadout',public.gear_load(me,public.hero_list(me)));
      p.road:=public.gear_road(p.road);
    end if;
    p := public.run_fit(p, true);
    update public.player_runs x set hp = p.hp, pow = p.pow, road = p.road where x.id = p.id;
  end if;
  return public.run_answer(p) || jsonb_build_object('rules', public.run_rules(p.pow, p.land, null));
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_fit(p player_runs, fresh boolean)
 RETURNS player_runs
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  r jsonb;
  id text;
  top integer;
  was jsonb;
  more integer;
  fit jsonb := '{}';
begin
  if fresh then p.pow := case when p.pow ? 'loadout' then public.gear_pow(public.hero_pow(p.player,p.pow->'loadout')) else public.plain_pow(p.player) end; end if;
  r := public.run_rules(p.pow, p.land, null);
  select coalesce(sum((g -> 'patch' ->> 'max_hp')::integer), 0) into more from jsonb_array_elements(r -> 'gifts') g where g ->> 'skill' is null and g ->> 'id' = any (p.bag);
  foreach id in array array['me'] || p.party loop
    top := (r -> 'heroes' -> id ->> 'hp')::integer + more;
    was := p.hp -> id;
    fit := fit || jsonb_build_object(id, jsonb_build_object('max', top, 'hp',
      case when was is null then top else least(top, greatest(1, (was ->> 'hp')::integer + top - (was ->> 'max')::integer)) end)
      || case when (was ->> 'poison')::integer > 0 then jsonb_build_object('poison', was -> 'poison') else '{}'::jsonb end);
  end loop;
  p.hp := fit;
  return p;
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_rules(pow jsonb, land text, node jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
#variable_conflict use_variable
declare
  r jsonb := public.plain_rules(pow, land);
  gifts jsonb := '[]';
  e public.content_run_gifts%rowtype;
  f record;
  was jsonb; one jsonb; said text;
  a integer; h integer; b integer;
  power integer; base integer;
  -- 별자리가 뜨는 지역(설정 plain.star_<지역>)인지: 별 둘을 이은 별빛의 피해(내 힘을 곱하기 전)
  star integer := public.plain_setting('star_' || land, 0);
  -- 메아리가 울리는 지역(설정 plain.echo_<지역>)인지: 마지막 명령이 울리는 백분율
  echo integer := public.plain_setting('echo_' || land, 0);
  -- 수압이 있는 지역(설정 plain.press_<지역>)인지: 차례마다 오르는 백분율
  press integer := public.plain_setting('press_' || land, 0);
  -- 낙인이 찍히는 지역(설정 plain.brand_<지역>)인지
  brand integer := public.plain_setting('brand_' || land, 0);
  -- 모래늪이 있는 지역(설정 plain.sand_<지역>)의 더 드는 기력
  sand integer := public.plain_setting('sand_' || land, 0);
  -- 흡혈이 있는 지역(설정 plain.sip_<지역>)의 되찾는 백분율
  sip integer := public.plain_setting('sip_' || land, 0);
  -- 역린이 있는 지역(설정 plain.scale_<지역>)의 더 드는 백분율
  scale integer := public.plain_setting('scale_' || land, 0);
  -- 열기가 있는 지역(설정 plain.heat_<지역>)의 한 칸마다 커지는 백분율
  heat integer := public.plain_setting('heat_' || land, 0);
begin
  for e in select * from public.content_run_gifts x where x.enabled order by x.sort loop
    was := r -> 'skills' -> e.skill;
    a := (pow -> coalesce(was ->> 'who', 'me') ->> 'atk')::integer; h := (pow -> coalesce(was ->> 'who', 'me') ->> 'hp')::integer;
    one := e.patch; said := e.text;
    for f in select k.key, k.value from jsonb_each_text(e.patch) k loop
      -- plain_rules가 물건에 힘을 곱하는 것과 같다
      b := case when f.key = 'burn' then (100 + a) / 2 when f.key in ('dmg', 'vs_burn', 'boost') then a
        when f.key in ('heal', 'shield', 'after_heal', 'start_shield', 'break_shield', 'all_shield', 'max_hp') then h end;
      if b is not null then one := one || jsonb_build_object(f.key, (f.value::integer * b + 50) / 100); end if;
      said := replace(replace(said, '{' || f.key || '}', one ->> f.key), '{was.' || f.key || '}', coalesce(was ->> f.key, ''));
    end loop;
    gifts := gifts || jsonb_build_array(jsonb_build_object('id', e.id, 'who', e.who, 'name', e.name, 'text', said, 'skill', e.skill, 'patch', one, 'fine', true));
  end loop;
  if node ? 'foes' then
    if pow ? 'loadout' then
      select case when node ->> 'kind' = 'elite' then x.elite_power else x.power end, x.might
        into strict power,base from public.content_hero_floors x where x.region=land and x.floor=(node->>'floor')::int;
    else
      select case when node ->> 'kind' = 'elite' then x.elite_power else x.power end into strict power from public.content_run_floors x where x.region = land and x.floor = (node ->> 'floor')::integer;
      select g.run_might into strict base from public.content_plain_regions g where g.id = land;
    end if;
    -- 무리마다의 힘(content_run_packs의 power, 백분율)
    power := (power * coalesce((select p.power from public.content_run_packs p where p.region = land and p.kind = node ->> 'kind' and to_jsonb(p.foes) = node -> 'foes' order by p.sort limit 1), 100) + 50) / 100;
    -- 지역의 기준 힘(run_might)보다 는 비율만큼 따라 오른다. 기준이 100인 첫 지역은 전과 같은 셈이다

    power := (power * (100 + greatest(0, coalesce((pow ->> 'might')::integer, 100) - base) * public.run_setting('follow', 0) / base) + 50) / 100;
  end if;
  r := r || jsonb_build_object('gifts', (r -> 'gifts') || gifts, 'packs', '{}'::jsonb, 'events', '[]'::jsonb,
    'foes', (select jsonb_object_agg(x.key, x.value) from jsonb_each(r -> 'foes') x join public.content_trip_foes t on t.id = x.key where t.region = land),
    'steps', case when power is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('always', jsonb_build_array(node -> 'kind'), 'one_of', '[]'::jsonb, 'early', power)
      -- 그 지역의 자리에 붙는 값(바람 같은 것)
      || coalesce((select x.v - 'always' - 'one_of' - 'early' from (select r -> 'steps' -> (select count(*) from public.content_plain_spots s
        where s.sort < (select min(q.sort) from public.content_plain_spots q where public.plain_region(split_part(q.id, ':', 1)) = land))::integer as v) x), '{}')
      || case when star > 0 then jsonb_build_object('star', (star * (pow -> 'me' ->> 'atk')::integer + 50) / 100) else '{}'::jsonb end
      || case when echo > 0 then jsonb_build_object('echo', echo) else '{}'::jsonb end
      || case when press > 0 then jsonb_build_object('press', press) else '{}'::jsonb end
      || case when brand > 0 then jsonb_build_object('brand', brand) else '{}'::jsonb end
      || case when sand > 0 then jsonb_build_object('sand', sand) else '{}'::jsonb end
      || case when sip > 0 then jsonb_build_object('sip', sip) else '{}'::jsonb end
      || case when scale > 0 then jsonb_build_object('scale', scale) else '{}'::jsonb end
      || case when heat > 0 then jsonb_build_object('heat', heat) else '{}'::jsonb end) end)
    -- 별자리의 값과 기술마다의 명령은 그 지역의 판에만 보낸다
    || case when star > 0 then jsonb_build_object('acts', (select jsonb_object_agg(t.id, t.act) from public.content_trip_acts t),
      'cfg', (r -> 'cfg') || jsonb_build_object('one', public.plain_setting('star_one', 60), 'three', public.plain_setting('star_three', 170), 'often', public.plain_setting('star_often', 25),
        'far', public.plain_setting('star_far', 2), 'swerve', public.plain_setting('star_swerve', 100))) else '{}'::jsonb end
    || case when echo > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('again', public.plain_setting('echo_again', 50))) else '{}'::jsonb end
    || case when press > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('most', public.plain_setting('press_most', 100))) else '{}'::jsonb end
    || case when sip > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('drink', public.plain_setting('sip_drink', 200))) else '{}'::jsonb end
    || case when scale > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('rage', public.plain_setting('scale_rage', 150))) else '{}'::jsonb end
    || case when heat > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('brim', public.plain_setting('heat_brim', 6), 'erupt', public.plain_setting('heat_erupt', 20), 'scorch', public.plain_setting('heat_scorch', 20))) else '{}'::jsonb end;
  if pow ? 'loadout' then return public.gear_rules(public.hero_rules(r,pow->'loadout',pow),pow); end if;
  return r;
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_save(p player_runs, call text, more jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare reward jsonb;
begin
  -- 군주를 이긴 판마다 끝까지 함께한 두 사람에게 한 조각씩.
  if p.status='won' and call='moves' and p.pow ? 'loadout' then
    insert into public.player_heroes as h(player,hero,grade,shards,learned,equipped)
      select p.player,t.id,(t.v->>'level')::int,1,array(select jsonb_array_elements_text(t.v->'learned')),
        array(select jsonb_array_elements_text(t.v->'skills'))
      from jsonb_each(p.pow->'loadout') t(id,v) where t.id=any(p.party) order by t.id
      on conflict(player,hero) do update set shards=h.shards+1;
  end if;
  if p.pow#>>'{loadout,me,gear,version}'='1' and (call='moves' or call like 'chest:%') then
    reward:=public.gear_drop(p,call);
    if reward is not null then more:=coalesce(more,'{}')||jsonb_build_object('gear',reward); end if;
  end if;
  p.step := p.step + 1;
  p.last := jsonb_build_object('call', call, 'more', coalesce(more, '{}'));
  -- 두 분 넘게 손을 놓은 때는 두 분으로 센다
  p.ms := p.ms + least(120000, greatest(0, floor(extract(epoch from clock_timestamp() - p.updated_at) * 1000)))::bigint;
  p.updated_at := clock_timestamp();
  if p.status <> 'on' then p.ended_at := coalesce(p.ended_at, p.updated_at); end if;
  update public.player_runs x set status = p.status, stage = p.stage, step = p.step, at = p.at, path = p.path, party = p.party, hp = p.hp, pow = p.pow, bag = p.bag, items = p.items, offer = p.offer, used = p.used,
    fight = p.fight, fight_status = p.fight_status, fight_state = p.fight_state, fight_moves = p.fight_moves, wins = p.wins, turns = p.turns, ms = p.ms, gains = p.gains, opened = p.opened, seen = p.seen, last = p.last,
    updated_at = p.updated_at, ended_at = p.ended_at
    where x.id = p.id;
  return public.run_answer(p);
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_view(p player_runs)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object('id', p.id, 'step', p.step, 'land', p.land, 'status', p.status, 'stage', p.stage,
    'road', (select jsonb_agg(n.v - 'event' order by n.i) from jsonb_array_elements(p.road) with ordinality as n (v, i)),
    'at', p.at, 'path', to_jsonb(p.path), 'next', to_jsonb(public.run_next(p)), 'party', to_jsonb(p.party), 'hp', p.hp, 'bag', to_jsonb(p.bag), 'items', p.items, 'offer', to_jsonb(p.offer),
    'talked', to_jsonb(array(select distinct t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day() order by 1)),
    'here', public.run_here(p),
    'fight', case when p.status = 'on' and p.stage = 'fight' then jsonb_build_object('run', public.run_row(p)) end,
    'end', case when p.status <> 'on' then jsonb_build_object('ms', p.ms, 'turns', p.turns, 'wins', p.wins, 'gains', p.gains,
      'opened', (select jsonb_build_object('id', g.id, 'name', g.name) from public.content_plain_regions g where g.id = p.opened)) end) || case when p.last#>'{more,gear}' is not null then jsonb_build_object('gear',p.last#>'{more,gear}') else '{}' end;
$function$;

CREATE OR REPLACE FUNCTION public.run_next(p player_runs)
 RETURNS integer[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when p.status <> 'on' or not (p.stage = 'road' or p.stage = 'in' and public.run_node(p) ->> 'kind' in ('rest', 'chest', 'odd')) then '{}'::integer[]
    when p.at is null then array(select (n.v ->> 'id')::integer from jsonb_array_elements(p.road) as n (v) where n.v ->> 'floor' = '1' order by 1)
    when public.gear_bonus(p,'route')>0 or public.gear_bonus(p,public.run_node(p)->>'kind')>0 or 'explorer'=any(p.party) and p.pow#>'{loadout,explorer,traits}' ? 'explorer_9' then
      array(select (v->>'id')::int from jsonb_array_elements(p.road) n(v)
        where (v->>'floor')::int=(public.run_node(p)->>'floor')::int+1
        order by (public.run_node(p)->'to' @> jsonb_build_array(v->'id')) desc,1
        limit least(3,1+jsonb_array_length(public.run_node(p)->'to')))
    else array(select t.v::integer from jsonb_array_elements_text(public.run_node(p) -> 'to') as t (v) order by 1) end;
$function$;

CREATE OR REPLACE FUNCTION public.run_pack(run uuid, step integer, item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  call text := 'pack:' || coalesce(run_pack.item, '');
  p public.player_runs := public.run_enter(run_pack.run, run_pack.step, call);
begin
  if p.step <> run_pack.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['rest']);
  if 'pack' = any (p.used) then
    raise exception 'not now';
  end if;
  if not exists (select 1 from public.content_plain_items i where i.id = run_pack.item and i.enabled) then
    raise exception 'no item';
  end if;
  p.items := p.items || jsonb_build_object(run_pack.item, coalesce((p.items ->> run_pack.item)::integer, 0) +
    case when public.gear_bonus(p,'pack')>0 or public.gear_bonus(p,run_pack.item)>0 or 'barista'=any(p.party) and p.pow#>'{loadout,barista,traits}' ? 'barista_9' then 2 else 1 end);
  p.used := p.used || 'pack'::text;
  return public.run_save(p, call, null);
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_rest(run uuid, step integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  p public.player_runs := public.run_enter(run_rest.run, run_rest.step, 'rest');
  was jsonb;
begin
  if p.step <> run_rest.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['rest']);
  if 'fire' = any (p.used) then
    raise exception 'not now';
  end if;
  was := p.hp;
  -- 쉬면 독도 없어진다
  p.hp := (select jsonb_object_agg(h.key, jsonb_build_object('max', h.value -> 'max', 'hp',
    least((h.value ->> 'max')::integer, (h.value ->> 'hp')::integer + ((h.value ->> 'max')::integer * (public.run_setting('rest', 40)+public.gear_bonus(p,'camp')) + 50) / 100))) from jsonb_each(p.hp) h);
  p.used := p.used || 'fire'::text;
  return public.run_save(p, 'rest', jsonb_build_object('healed', (select jsonb_object_agg(h.key, (h.value ->> 'hp')::integer - (was -> h.key ->> 'hp')::integer) from jsonb_each(p.hp) h)));
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_fight(p player_runs, r jsonb, seed bigint, trick text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
#variable_conflict use_variable
declare
  node jsonb := public.run_node(p);
  one jsonb := r || jsonb_build_object('packs', jsonb_build_object(node ->> 'kind', jsonb_build_array(node -> 'foes')));
  talked text[] := array(select t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day());
  s jsonb := public.trip_new(one, p.party, seed, '{}'::jsonb);
  t public.content_run_tricks%rowtype;
begin
  -- 오늘 이야기한 사람은 방패를 얻고 시작한다(여정과 같다)
  s := s || jsonb_build_object('gifts', to_jsonb(p.bag), 'party', (select jsonb_agg(x.v || (p.hp -> (x.v ->> 'id')) || jsonb_build_object('bond', case when x.v ->> 'id' = any (talked) then 1 else 0 end) order by x.n)
    from jsonb_array_elements(s -> 'party') with ordinality as x (v, n)));
  s := public.trip_play(one, s, array['w:' || (node ->> 'kind')]) || jsonb_build_object('road', '[]'::jsonb, 'items', p.items);
  if trick is not null then
    select * into strict t from public.content_run_tricks x where x.id = trick;
    s := jsonb_set(jsonb_set(s, '{fight,energy}', to_jsonb((s #>> '{fight,energy}')::integer + t.energy + public.gear_bonus(p,'trick'))), '{fight,foes}',
      (select jsonb_agg(x.v || jsonb_build_object('hp', greatest(1, ((x.v ->> 'max')::integer * (t.foe_hp-public.gear_bonus(p,'trap')) + 50) / 100)) order by x.n) from jsonb_array_elements(s #> '{fight,foes}') with ordinality as x (v, n)));
  end if;
  return s;
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_odd(run uuid, step integer, pick text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  call text := 'odd:' || coalesce(run_odd.pick, '');
  p public.player_runs := public.run_enter(run_odd.run, run_odd.step, call);
  e public.content_trip_events%rowtype;
  hurt text;
  got text;
  n integer;
begin
  if p.step <> run_odd.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['odd']);
  if (run_odd.pick in ('a', 'b')) is not true then
    raise exception 'bad move';
  end if;
  select * into strict e from public.content_trip_events x where x.id = public.run_node(p) ->> 'event';
  if run_odd.pick = 'a' then
    hurt := (array['me'] || p.party)[1 + floor(random() * 3)::integer];
    n := least((greatest(0,e.hurt-public.gear_bonus(p,'cushion')) * (p.pow -> hurt ->> 'hp')::integer + 50) / 100, (p.hp -> hurt ->> 'hp')::integer - 1);
    p.hp := jsonb_set(p.hp, array[hurt, 'hp'], to_jsonb((p.hp -> hurt ->> 'hp')::integer - n));
    got := (public.run_offer(p, 1, 0, 'any'))[1];
    if got is not null then
      p := public.run_give(p, got);
    end if;
    n := -n;
  else
    n := ((e.heal+public.gear_bonus(p,'picnic')) * (p.pow -> 'me' ->> 'hp')::integer + 50) / 100;
    p.hp := (select jsonb_object_agg(h.key, h.value || jsonb_build_object('hp', least((h.value ->> 'max')::integer, (h.value ->> 'hp')::integer + n))) from jsonb_each(p.hp) h);
  end if;
  p.stage := 'road';
  return public.run_save(p, call, jsonb_build_object('odd', jsonb_build_object('who', hurt, 'n', n, 'gift', got, 'text', case when run_odd.pick = 'a' then e.got else e.passed end)));
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_talk(run uuid, step integer, who text, reply integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  call text := concat_ws(':', 'talk', run_talk.who, run_talk.reply);
  p public.player_runs := public.run_enter(run_talk.run, run_talk.step, call);
  heard text;
  gain integer := 0;
begin
  if p.step <> run_talk.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['rest']);
  if (run_talk.who = any (p.party)) is not true then
    raise exception 'bad party';
  end if;
  if (run_talk.reply in (0, 1)) is not true then
    raise exception 'bad reply';
  end if;
  if not exists (select 1 from public.player_plain_tales t where t.player = p.player and t.who = run_talk.who and t.day = public.plain_day()) then
    heard := public.plain_tale(public.run_book(p.player, p.land), run_talk.who);
    if heard is not null then
      insert into public.player_plain_tales as t (player, tale, who, reply, day) values (p.player, heard, run_talk.who, run_talk.reply, public.plain_day())
        on conflict on constraint player_plain_tales_pkey do update set times = t.times + 1, reply = excluded.reply, day = excluded.day;
      gain := public.plain_gain(p.player, run_talk.who);
      if public.gear_bonus(p,'talkHeal')>0 then
        p.items:=jsonb_set(p.items,'{salve}',to_jsonb(coalesce((p.items->>'salve')::int,0)+1));
      end if;
      if public.gear_bonus(p,'talkEnergy')>0 then
        p.items:=jsonb_set(p.items,'{candy}',to_jsonb(coalesce((p.items->>'candy')::int,0)+1));
      end if;
    end if;
  end if;
  return public.run_save(p, call, jsonb_build_object('gain', gain));
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_meet(run uuid, step integer, trick text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  rules jsonb; events jsonb;
  call text := 'meet:' || coalesce(run_meet.trick, '');
  p public.player_runs := public.run_enter(run_meet.run, run_meet.step, call);
begin
  if p.step <> run_meet.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['fight', 'elite', 'boss']);
  if exists (select 1 from public.profiles x where x.id = p.player and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  if run_meet.trick is not null and not exists (select 1 from public.content_run_maps w where w.id = public.run_node(p) ->> 'map' and w.trick = run_meet.trick) then
    raise exception 'bad trick';
  end if;
  p.fight := gen_random_uuid(); p.fight_status := 'on'; p.fight_moves := '{}'; p.stage := 'fight';
  rules:=public.run_rules(p.pow,p.land,public.run_node(p));
  p.fight_state := public.run_fight(p, rules, 1 + floor(random() * 2147483645)::bigint, run_meet.trick);
  if rules ? 'gear' then
    select jsonb_agg(jsonb_build_object('e','gear','who',h.id,'id',k.v->'id','key',k.code,'n',k.v->'n')
      order by h.i,array_position(array['firstShield','firstBoost','charge'],k.code)) into events
    from unnest(array['me']||p.party) with ordinality h(id,i)
    cross join lateral jsonb_each(rules->'gear'->h.id) k(code,v)
    where k.code in ('firstShield','firstBoost') or k.code='charge' and (rules->'heroes'->h.id->>'gauge')::int>0;
  end if;
  return public.run_save(p,call,case when events is not null then jsonb_build_object('gearEvents',events) end);
end;
$function$;

revoke all on function public.gear_bag(bigint),
 public.gear_equip(text,text,bigint),
 public.gear_lock(bigint,boolean),
 public.gear_melt(bigint,text),
 public.gear_upgrade(bigint,text),
 public.gear_piece(public.player_run_gear),
 public.gear_found(uuid,text),
 public.gear_drop(public.player_runs,text),
 public.gear_load(uuid,jsonb),
 public.gear_pow(jsonb),
 public.gear_rules(jsonb,jsonb),
 public.gear_bonus(public.player_runs,text),
 public.gear_road(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.gear_bag(bigint),
 public.gear_equip(text,text,bigint),
 public.gear_lock(bigint,boolean),
 public.gear_melt(bigint,text),
 public.gear_upgrade(bigint,text) to authenticated;
commit;
