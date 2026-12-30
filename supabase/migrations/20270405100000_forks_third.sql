-- 셋째 묶음. 랜드마크의 손님 자료는 따로 넣고 확인한 뒤 켠다.
do $upgrade$
declare change record; src text;
begin
 insert into public.content_settings(key,value,min_value,max_value,enabled,note)
 values ('run.forks_third',0,0,1,true,'원정 새 판의 기술 갈래 셋째 묶음')
 on conflict (key) do nothing;
 -- 이미 설치된 함수에서 해당 조건만 바꾼다. 예상과 다른 본문은 덮어쓰지 않는다.
 for change in select * from (values
  ('public.hero_rules(jsonb,jsonb,jsonb)'::regprocedure, $old$if m.forks is not null and (pow->>'forks'='2'
    or (pow->>'forks'='1' and m.hero in ('me','smith','doctor','explorer','chef','barista','stargazer'))) then$old$, $new$if m.forks is not null and (pow->>'forks'='3'
    or (m.pos<=4 and pow->>'forks'='2' and m.hero not in ('visitor_01','visitor_02','visitor_03','visitor_04','visitor_05','visitor_06'))
    or (m.pos<=4 and pow->>'forks'='1' and m.hero in ('me','smith','doctor','explorer','chef','barista','stargazer'))) then$new$),
  ('public.hero_offer(public.player_runs,integer,integer,text)'::regprocedure, $old$p.pow->>'forks' in ('1','2')$old$, $new$p.pow->>'forks' in ('1','2','3')$new$),
  ('public.run_fit(public.player_runs,boolean)'::regprocedure, $old$p.pow->>'forks' in ('1','2')$old$, $new$p.pow->>'forks' in ('1','2','3')$new$),
  ('public.run_fit(public.player_runs,boolean)'::regprocedure, $old$case when public.run_setting('more_forks',0)=1 then 2 else 1 end$old$, $new$case when public.run_setting('more_forks',0)<>1 then 1
            when public.run_setting('forks_third',0)=1 then 3 else 2 end$new$),
  ('public.trip_play(jsonb,jsonb,text[])'::regprocedure, $old$k := m || jsonb_build_object('id', k -> 'id', 'who', k -> 'who', 'name', k -> 'name', 'cost', k -> 'cost', 'big', k -> 'big', 'echo', k -> 'echo');$old$, $new$k := m || jsonb_build_object('id', k -> 'id', 'who', k -> 'who', 'name', k -> 'name', 'cost', k -> 'cost', 'big', k -> 'big', 'echo', k -> 'echo',
          'shield', (m->>'shield')::int + (k->>'shield')::int,
          'boost', (m->>'boost')::int + (k->>'boost')::int);$new$)
 ) v(fn,was,now_) loop
  src:=replace(pg_get_functiondef(change.fn),chr(13),'');
  change.was:=replace(change.was,chr(13),'');
  change.now_:=replace(change.now_,chr(13),'');
  if strpos(src,change.was)>0 then
   execute replace(src,change.was,change.now_);
  elsif strpos(src,change.now_)=0 then
   raise exception 'Unexpected function body: %',change.fn;
  end if;
 end loop;

 -- 표시를 가르는 규칙과 기술 표가 함께 바뀌어야 하던 판에 새 갈래가 섞이지 않는다.
 update public.content_hero_moves m set forks=v.forks
from (values
 ('push','[{"id":"push_a","name":"칼등","text":"밀어낸 적의 옆구리에 틈이 난다","sign":"칼","patch":{"dmg":6,"mark":1},"fine":{"dmg":10}},{"id":"push_b","name":"어깨받이","text":"몸으로 밀고 앞에서 대신 맞는다","sign":"방패","patch":{"dmg":6,"shield":3,"cover":1},"fine":{"shield":7,"dmg":8}}]'::jsonb),
 ('breathe','[{"id":"breathe_a","name":"칼집","text":"칼을 거두고 반격할 틈을 노린다","sign":"칼","patch":{"counter":4,"boost":3},"fine":{"counter":8,"boost":4}},{"id":"breathe_b","name":"물통","text":"물을 돌려 마셔 다 같이 숨을 고른다","sign":"하트","patch":{"to":"allies","heal":2,"boost":0},"fine":{"heal":3,"boost":1}}]'::jsonb),
 ('bash','[{"id":"bash_a","name":"칼자루","text":"방패의 무게로 내려쳐 공격을 끊는다","sign":"칼","patch":{"dmg":18,"brk":1},"fine":{"dmg":24}},{"id":"bash_b","name":"손잡이끈","text":"베고 난 팔에 방패가 다시 걸린다","sign":"방패","patch":{"dmg":19,"shield":5},"fine":{"shield":10,"dmg":23}}]'::jsonb),
 ('clearway','[{"id":"clearway_a","name":"선두","text":"맨 앞에서 대신 맞고 되친다","sign":"방패","patch":{"shield":6,"cover":1,"counter":5},"fine":{"counter":10,"shield":8}},{"id":"clearway_b","name":"발판","text":"길을 열어 모두의 다음 공격을 돕는다","sign":"바람","patch":{"boost":1,"shield":6},"fine":{"boost":3,"shield":7}}]'::jsonb),
 ('orderup','[{"id":"orderup_a","name":"볶은 콩","text":"갓 볶은 콩이 튀어 불이 붙는다","sign":"불","patch":{"burn":2},"fine":{"burn":4}},{"id":"orderup_b","name":"계산서","text":"주문서 끝으로 적의 틈을 짚는다","sign":"칼","patch":{"mark":1,"dmg":9},"fine":{"dmg":12}}]'::jsonb),
 ('icecup','[{"id":"icecup_a","name":"각얼음","text":"깨진 얼음이 적을 두 번 때린다","sign":"칼","patch":{"hits":2,"dmg":6},"fine":{"dmg":9}},{"id":"icecup_b","name":"찬물","text":"얼음물이 적의 기세까지 식힌다","sign":"물방울","patch":{"weak":1,"dmg":11},"fine":{"dmg":16}}]'::jsonb),
 ('tray','[{"id":"tray_a","name":"받침 접시","text":"쟁반에 한 잔을 얹어 상처도 돌본다","sign":"하트","patch":{"shield":12,"heal":3},"fine":{"heal":6,"shield":15}},{"id":"tray_b","name":"은쟁반","text":"쟁반을 튕겨 다음 타격을 거든다","sign":"별","patch":{"shield":12,"boost":3},"fine":{"boost":6,"shield":15}}]'::jsonb),
 ('groupcup','[{"id":"groupcup_a","name":"보온병","text":"남은 커피로 기력을 채운다","sign":"바람","patch":{"energy":1,"boost":6},"fine":{"boost":9}},{"id":"groupcup_b","name":"우유 거품","text":"잔마다 흰 거품이 방패로 부푼다","sign":"방패","patch":{"shield":2},"fine":{"shield":4,"boost":7}}]'::jsonb),
 ('spark','[{"id":"spark_a","name":"불집게","text":"집게로 불붙은 곳을 더 깊이 찌른다","sign":"불","patch":{"vs_burn":4,"dmg":6},"fine":{"vs_burn":8}},{"id":"spark_b","name":"쇠앞치마","text":"튀어 오른 불똥이 앞을 두른다","sign":"방패","patch":{"shield":3,"burn":4},"fine":{"shield":7,"burn":5}}]'::jsonb),
 ('clang','[{"id":"clang_a","name":"대못","text":"쇳소리를 쫓아온 적을 되친다","sign":"칼","patch":{"counter":6,"shield":9},"fine":{"counter":12,"shield":11}},{"id":"clang_b","name":"모루 받침","text":"적의 눈을 끌며 동료도 감싼다","sign":"방패","patch":{"to":"allies","shield":4},"fine":{"shield":7}}]'::jsonb),
 ('temper','[{"id":"temper_a","name":"쇳물","text":"달군 쇠를 꺼내 적을 지진다","sign":"불","patch":{"to":"foe","dmg":2,"burn":2,"shield":7},"fine":{"dmg":6,"shield":9}},{"id":"temper_b","name":"숫돌","text":"반격할 날과 다음에 쓸 날을 간다","sign":"칼","patch":{"boost":4,"counter":13},"fine":{"boost":7,"counter":18}}]'::jsonb),
 ('bellows','[{"id":"bellows_a","name":"송풍관","text":"한곳에 불길을 모아 틈을 벌린다","sign":"칼","patch":{"to":"foe","mark":1,"dmg":15,"burn":5},"fine":{"dmg":23}},{"id":"bellows_b","name":"검댕","text":"불길에 실린 검댕이 적들을 약하게 한다","sign":"바람","patch":{"weak":1,"dmg":7},"fine":{"dmg":11}}]'::jsonb),
 ('sample','[{"id":"sample_a","name":"시험관","text":"피 한 방울로 약한 곳을 찾아낸다","sign":"물방울","patch":{"mark":1,"dmg":7},"fine":{"dmg":11}},{"id":"sample_b","name":"두 갈래 침","text":"두 군데서 피를 뽑아 상처를 메운다","sign":"하트","patch":{"hits":2,"dmg":5,"drain":45},"fine":{"dmg":7,"drain":50}}]'::jsonb),
 ('rounds','[{"id":"rounds_a","name":"청진기","text":"가슴에 귀를 대고 모두의 힘을 북돋운다","sign":"별","patch":{"boost":1,"heal":6},"fine":{"heal":9,"boost":2}},{"id":"rounds_b","name":"왕진 가방","text":"한 사람 곁에 앉아 두텁게 감싼다","sign":"방패","patch":{"to":"ally","shield":11,"heal":14},"fine":{"heal":21,"shield":16}}]'::jsonb),
 ('wrap','[{"id":"wrap_a","name":"부목","text":"팔을 고정해 다음 공격을 받쳐 준다","sign":"칼","patch":{"boost":3,"shield":10},"fine":{"shield":15,"boost":5}},{"id":"wrap_b","name":"거즈","text":"거즈를 나눠 모두의 상처를 덮는다","sign":"하트","patch":{"to":"allies","shield":4,"heal":1},"fine":{"shield":6,"heal":2}}]'::jsonb),
 ('care','[{"id":"care_a","name":"수액","text":"힘이 돌아오는 동안 방패가 남는다","sign":"방패","patch":{"shield":4},"fine":{"shield":8}},{"id":"care_b","name":"포도당","text":"치료를 마치고 기력을 되찾는다","sign":"바람","patch":{"energy":1,"heal":20,"boost":9},"fine":{"boost":14}}]'::jsonb),
 ('beam','[{"id":"beam_a","name":"분광기","text":"세 줄기 빛이 적들 사이를 오간다","sign":"별","patch":{"to":"random","hits":3},"fine":{"dmg":4}},{"id":"beam_b","name":"초점","text":"빛이 겹친 자리에 틈이 생긴다","sign":"칼","patch":{"mark":1,"dmg":3},"fine":{"dmg":5}}]'::jsonb),
 ('guide','[{"id":"guide_a","name":"혜성 꼬리","text":"별이 지나간 뒤 불길이 남는다","sign":"불","patch":{"burn":4,"dmg":14},"fine":{"dmg":21}},{"id":"guide_b","name":"북두칠성","text":"국자 끝으로 적의 발을 걸어 늦춘다","sign":"시계","patch":{"delay":1,"dmg":12},"fine":{"dmg":18}}]'::jsonb),
 ('halo','[{"id":"halo_a","name":"초승달","text":"가느다란 달빛이 기력을 돌려준다","sign":"바람","patch":{"energy":1,"shield":5},"fine":{"shield":8}},{"id":"halo_b","name":"보름달","text":"환한 달 아래서 다 같이 상처를 씻는다","sign":"하트","patch":{"heal":2,"shield":5},"fine":{"heal":4,"shield":6}}]'::jsonb),
 ('bird','[{"id":"bird_a","name":"부리","text":"틈을 찍어 두고 별새가 뒤따른다","sign":"칼","patch":{"to":"foe","dmg":2,"mark":1,"summon":11},"fine":{"summon":16}},{"id":"bird_b","name":"깃털 펜","text":"새가 그린 별자리로 다음 빛을 모은다","sign":"별","patch":{"boost":5,"summon":14},"fine":{"summon":18,"boost":6}}]'::jsonb),
 ('hook','[{"id":"hook_a","name":"매듭코","text":"갈고리가 걸린 자리를 매가 덮친다","sign":"별","patch":{"summon":2,"dmg":7},"fine":{"summon":4,"dmg":9}},{"id":"hook_b","name":"바위 못","text":"바위에 몸을 매고 적을 끌어당긴다","sign":"방패","patch":{"taunt":1,"shield":4,"dmg":7},"fine":{"shield":8,"dmg":10}}]'::jsonb),
 ('snare','[{"id":"snare_a","name":"고삐","text":"묶인 적이 힘을 제대로 못 쓴다","sign":"시계","patch":{"weak":1,"dmg":11},"fine":{"dmg":17}},{"id":"snare_b","name":"발고리","text":"매달린 적의 빈틈이 드러난다","sign":"칼","patch":{"mark":1,"dmg":13},"fine":{"dmg":20}}]'::jsonb),
 ('windcoat','[{"id":"windcoat_a","name":"털 안감","text":"외투를 여며 내 상처를 덥힌다","sign":"하트","patch":{"heal":3,"shield":9},"fine":{"shield":14}},{"id":"windcoat_b","name":"맞바람","text":"대신 받은 일격을 바람에 실어 되돌린다","sign":"바람","patch":{"counter":6,"shield":8},"fine":{"counter":12,"shield":10}}]'::jsonb),
 ('leap','[{"id":"leap_a","name":"빙벽화","text":"두 발로 내려찍어 적의 자세를 무너뜨린다","sign":"칼","patch":{"brk":1,"dmg":9},"fine":{"dmg":12}},{"id":"leap_b","name":"활공","text":"뛰어오르며 매를 불러 함께 덮친다","sign":"별","patch":{"summon":4,"dmg":9},"fine":{"summon":7,"dmg":11}}]'::jsonb),
 ('chop','[{"id":"chop_a","name":"다진 고추","text":"칼끝에서 튄 고추가 불을 붙인다","sign":"불","patch":{"burn":2},"fine":{"burn":3}},{"id":"chop_b","name":"포 뜨기","text":"불에 익은 곳을 더 깊이 저민다","sign":"칼","patch":{"dmg":5,"vs_burn":2},"fine":{"dmg":6,"vs_burn":3}}]'::jsonb),
 ('simmer','[{"id":"simmer_a","name":"곰국","text":"푹 곤 국물이 모두의 속을 든든히 감싼다","sign":"방패","patch":{"shield":1,"heal":4},"fine":{"heal":6}},{"id":"simmer_b","name":"달임물","text":"천천히 달인 물로 다 같이 힘을 낸다","sign":"별","patch":{"boost":1,"heal":4},"fine":{"boost":2,"heal":5}}]'::jsonb),
 ('lid','[{"id":"lid_a","name":"냄비 손잡이","text":"뚜껑을 두드려 적을 내게 부른다","sign":"방패","patch":{"taunt":1,"shield":10},"fine":{"counter":16}},{"id":"lid_b","name":"튀김 기름","text":"뚜껑을 젖혀 뜨거운 기름을 끼얹는다","sign":"불","patch":{"to":"foe","burn":2,"dmg":3},"fine":{"burn":5}}]'::jsonb),
 ('taste','[{"id":"taste_a","name":"작은술","text":"한 술 덜어 한 사람의 힘을 돋운다","sign":"하트","patch":{"to":"ally","heal":9,"boost":5},"fine":{"boost":8}},{"id":"taste_b","name":"소금꽃","text":"소금기를 더해 기운을 되찾는다","sign":"바람","patch":{"energy":1,"boost":6},"fine":{"boost":10}}]'::jsonb)
) v(id,forks)
where m.id=v.id and m.forks is distinct from v.forks;
end $upgrade$;
