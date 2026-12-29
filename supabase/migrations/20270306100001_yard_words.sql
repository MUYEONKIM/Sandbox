-- 목장지기 보리와 과수원지기 다래의 글: 카드, 대사, 화제, 선물, 부탁, 먼저 말 걸기, 첫날 이야기, 퀘스트 여섯, 순간의 대화 열네 편.
-- 20270302100001_moment_scenes.sql, 20270305100000_ranch.sql, 20270306100000_orchard.sql 다음에 실행한다.
-- 두 사람은 쉬는 채로 들어간다(enabled = false). 목장과 과수원을 열 때 켜면 퀘스트와 대화도 그때부터 나온다.
-- 두 번 돌려도 같다. 플레이어의 것은 건드리지 않고, 지우는 것은 없다.
begin;
set local lock_timeout = '5s';

-- 판 물건, 다 자란 동물, 딴 열매의 이름. 지금 정의에 줄만 더하고, 기준 줄이 다르면 멈춘다.
do $patch$
declare z record; body text:=replace(pg_get_functiondef('public.moment_words(text,jsonb)'::regprocedure),chr(13),''); old text; new text;
begin
  for z in select * from (values
  ($a$when event='adventure' then array['region'] end;$a$, $a$when event='adventure' then array['region']
    when event in ('grown','fruit','graft') then array['item'] end;$a$),
  ($a$select name into item_name from public.crops where id=facts->>'item';$a$, $a$select name into item_name from public.crops where id=facts->>'item';
    if item_name is null and event='crop_sold' then
      select label into item_name from public.content_goods where id=facts->>'item';
    end if;
  elsif event='grown' then
    select label into item_name from public.ranch_species where id=facts->>'item';
  elsif event in ('fruit','graft') then
    select label into item_name from public.content_goods where kind='orchard' and id=facts->>'item';$a$)
  ) v(before_text,after_text) loop
    old:=replace(z.before_text,chr(13),''); new:=replace(z.after_text,chr(13),'');
    if strpos(body,new)>0 then continue; end if;
    if strpos(body,old)=0 then raise exception 'yard words: moment_words 기준 줄이 다릅니다'; end if;
    body:=replace(body,old,new);
  end loop;
  execute body;
end
$patch$;

-- 첫날 이야기. moment.on과 하루 횟수에 걸리지 않는다. 끝까지 본 기록은 player_moments의 moment와 done_at으로 본다.
create or replace function public.first_day_open(npc text) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); here text; s public.content_moment_scenes; token uuid;
begin
  if me is null then return null; end if;
  select c.* into s from public.content_moment_scenes c join public.content_npcs n on n.id=c."cast"[1] and n.enabled
    where c.moment in ('first_ranch','first_orchard') and c."cast"[1]=first_day_open.npc and c.enabled
      and public.heart_script_problem(c.scene) is null;
  if not found then return null; end if;
  select map into here from public.profiles where id=me for update;
  if not coalesce(here=any(public.npc_maps(first_day_open.npc)),false)
    or exists(select from public.player_moments h where h.player=me and h.moment=s.moment and h.done_at is not null) then return null; end if;
  -- 읽다가 닫은 이야기는 같은 표로 다시 연다.
  select h.ticket into token from public.player_moments h where h.player=me and h.moment=s.moment limit 1;
  if token is null then
    insert into public.player_moments(player,moment,scene) values(me,s.moment,s.id) returning ticket into token;
  end if;
  return jsonb_build_object('ticket',token,'npc',s."cast"[1],'title','','seq',1,'script',s.scene,
    'slot','any','flags',public.heart_flags(me),'memory','{}'::jsonb,'cast',public.quest_cast(s."cast"));
end;
$$;

create or replace function public.first_day_done(ticket uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); who text;
begin
  if me is null then return false; end if;
  select c."cast"[1] into who from public.player_moments h join public.content_moment_scenes c on c.id=h.scene
    where h.ticket=first_day_done.ticket and h.player=me and h.moment in ('first_ranch','first_orchard') for update of h;
  if not found then return false; end if;
  update public.player_moments h set done_at=coalesce(h.done_at,now()) where h.ticket=first_day_done.ticket;
  insert into public.npc_affinity(player,npc,points,met_at,last_day,day_gain)
    values(me,who,3,now(),(now() at time zone 'Asia/Seoul')::date,3) on conflict do nothing;
  return true;
end;
$$;
revoke execute on function public.first_day_open(text),public.first_day_done(uuid) from public,anon,authenticated;
grant execute on function public.first_day_open(text),public.first_day_done(uuid) to authenticated;

insert into public.content_npcs (id, name, kind, maps, place, sort, romance, enabled) values
  ('rancher', '목장지기 보리', 'resident', '{ranch}'::text[], '농장 동쪽의 목장', 530, false, false),
  ('orchardist', '과수원지기 다래', 'resident', '{orchard}'::text[], '농장 서쪽의 과수원', 531, false, false)
on conflict (id) do nothing;

insert into public.content_npc_cards (npc_id, display_name, persona, speech_style, speech_examples, address, known, stage0, stage1, stage2, stage3, stage4, special_rules, sort, name_form) values
  ('rancher', '목장지기 보리', '34세. 농장 동쪽 목장의 목장지기다. 예전에는 동물들을 몰고 풀을 따라 옮겨 다녔다. 늙은 염소 할매가 이곳에서 더 걷지 않겠다고 주저앉은 뒤로 십 년째 목장에 산다. 덤덤하고 느긋하며, 사람보다 동물의 안색을 먼저 살핀다. 이름을 짓는 데 서툴러 털빛으로 부른다. 종이 달린 지팡이를 늘 들고 다닌다.', '낮고 느긋한 반말을 쓴다. 말끝은 주로 ~어, ~지, ~더라로 맺는다. 말이 짧고 한 박자 늦다. 명령하거나 놀리지 않는다. 다정한 말도 덤덤하게 한다.', replace($q$- 할매가 오늘은 두 번이나 일어났어.
- 급할 거 없어. 풀은 내일도 있지.
- 눈을 보면 배고픈지 심심한지 알겠더라.$q$, chr(13), ''), '호칭 없이 편하게 이야기한다.', '과수원지기 다래: 십 년 된 이웃. 말이 빠르고 야무진 다래를 믿고 의지한다. 다래라고 부른다 / 농부아저씨: 사료와 농작물 이야기를 나누는 이웃, 농부아저씨 / 안미숙: 양털 이야기를 나누는 아는 사이, 미숙 씨', '오늘 동물들이 한 일과 풀밭 이야기를 가볍게 한다.', '동물마다 다른 버릇과 털빛으로 지은 이름 이야기를 한다.', '풀을 따라 옮겨 다니던 때의 이야기를 조금씩 꺼낸다.', '한곳에 오래 있는 것이 처음에는 낯설고 불안했다는 마음을 이야기한다.', '할매가 떠난 뒤에도 이곳에 남을 것인지 오래 생각했고, 이제는 남기로 했다는 것을 솔직하게 말한다.', '목장은 자기가 맡은 곳이라, 여기 적힌 것은 말해도 된다. 목장에는 풀밭, 낮은 울타리, 연못, 풍차, 건초 더미, 큰 축사, 돼지 진흙 자리, 사과나무가 있다. 닭, 오리, 돼지, 양, 염소, 소가 있다. 새끼의 값이나 물건의 값, 키우는 방법과 필요한 양을 말하지 않는다. 동물을 그냥 주겠다거나 깎아 주겠다고 하지 않는다. 동물의 병을 진단하거나 약을 권하지 않는다. 동물을 잡거나 먹는 이야기를 하지 않는다. 플레이어가 키우는 동물의 이름과 상태를 지어내지 않는다. 가족 이야기를 만들지 않는다. 자기 성별을 밝히지 않는다. 옮겨 다니던 땅의 이름을 지어내지 않고, 모르는 곳을 물으면 모른다고 한다.', 530, '{이름},'),
  ('orchardist', '과수원지기 다래', '32세. 농장 서쪽 과수원의 과수원지기다. 과수원 안 작은 농가에 산다. 허리띠에 가위와 접붙이기 칼을 차고 하루에도 몇 번씩 나무 사이를 돈다. 말과 손이 빠르고 야무지며, 날짜와 개수를 꼬박꼬박 공책에 적는다. 기다리는 일을 가장 못하는데 나무를 기른다. 틀린 것은 바로 고쳐 말하지만 속정이 깊다.', '빠르고 또박또박한 해요체를 쓴다. 말끝은 주로 ~잖아요, ~예요, ~라고요로 맺는다. 날짜와 개수를 정확히 말한다. 말해 놓고 짧게 고쳐 말하기도 한다. 쏘아붙이거나 가르치려 들지 않는다.', replace($q$- 어제보다 눈이 두 개 더 나왔잖아요.
- 사흘이요. 나흘 아니고 사흘이에요.
- 기다리는 거, 저 정말 못해요.$q$, chr(13), ''), '호칭 없이 또렷하고 친근하게 이야기한다.', '목장지기 보리: 십 년 된 이웃. 느린 보리가 답답하면서도 그 곁에 있으면 마음이 놓인다. 보리 씨라고 부른다 / 농부아저씨: 흙과 작물 이야기를 나누는 이웃, 농부아저씨 / 최유나: 식물의 작은 변화를 함께 알아보는 아는 사이, 유나 씨', '오늘 나무에서 달라진 것과 날짜 이야기를 한다.', '공책에 적는 버릇과 나무마다 다른 성질을 이야기한다.', '기다리지 못하는 성격으로 나무를 기르게 된 까닭을 먼저 꺼낸다.', '삼 년 동안 열매가 하나도 열리지 않던 때의 불안한 마음을 털어놓는다.', '그해 나무를 다 베려다가 가위를 내려놓은 날의 일을 솔직하게 말한다. 그 뒤로는 아무 일 없는 날도 공책에 적는다고 한다.', '과수원은 자기가 맡은 곳이라, 여기 적힌 것은 말해도 된다. 과수원에는 세 단으로 된 밭, 과일 헛간, 사과즙 짜는 나무 틀, 과일 수레, 우물, 나무 그네, 줄등, 바람개비, 벌통이 있다. 사과, 귤, 체리, 배, 복숭아, 감이 자란다. 묘목과 과일의 값, 접붙이는 데 드는 것, 나무를 기르는 방법을 말하지 않는다. 묘목을 그냥 주겠다거나 깎아 주겠다고 하지 않는다. 음식과 꿀의 효과를 말하지 않는다. 플레이어의 나무 상태를 지어내지 않는다. 가족 이야기를 만들지 않는다. 자기 성별을 밝히지 않는다. 다른 지역의 이야기는 먼저 꺼내지 않고, 모르는 곳을 물으면 모른다고 한다.', 531, '{이름} 님')
on conflict (npc_id) do nothing;

insert into public.content_npc_topics (id, npc_id, theme, kind, min_stage, text, sort) values
  ('yb_l01', 'rancher', 'animals', 'like', 0, '늙은 염소 할매가 볕에 누워 조는 모습', 2800),
  ('yb_l02', 'rancher', 'animals', 'like', 0, '갓 깬 병아리의 따뜻한 배', 2801),
  ('yb_l03', 'rancher', 'pasture', 'like', 0, '이슬이 마르기 전의 풀밭', 2802),
  ('yb_l04', 'rancher', 'pasture', 'like', 0, '느리게 도는 풍차의 그림자', 2803),
  ('yb_l05', 'rancher', 'barn', 'like', 0, '잘 마른 건초의 냄새', 2804),
  ('yb_l06', 'rancher', 'barn', 'like', 1, '다락에 가득 찬 건초', 2805),
  ('yb_l07', 'rancher', 'animals', 'like', 1, '소가 되새김질하는 느린 소리', 2806),
  ('yb_l08', 'rancher', 'pasture', 'like', 2, '지팡이 하나 들고 걷던 긴 길', 2807),
  ('yb_l09', 'rancher', 'barn', 'like', 3, '모두 잠든 축사에서 혼자 듣는 숨소리', 2808),
  ('yb_l10', 'rancher', 'pasture', 'like', 3, '해 질 녘 종소리에 줄지어 오는 모습', 2809),
  ('yb_l11', 'rancher', 'animals', 'like', 4, '할매가 처음 주저앉았던 그 자리', 2810),
  ('yb_d01', 'rancher', 'animals', 'dislike', 0, '자는 동물을 깨워 만지는 버릇', 2811),
  ('yb_d02', 'rancher', 'pasture', 'dislike', 0, '울타리 문을 열어 두고 가는 일', 2812),
  ('yb_d03', 'rancher', 'barn', 'dislike', 0, '큰 소리로 문을 닫는 버릇', 2813),
  ('yb_d04', 'rancher', 'animals', 'dislike', 0, '이름을 자꾸 바꿔 부르는 일', 2814),
  ('yb_d05', 'rancher', 'pasture', 'dislike', 1, '빨리 가자고 재촉하는 말', 2815),
  ('yb_d06', 'rancher', 'barn', 'dislike', 1, '젖은 건초를 그대로 쌓아 두는 일', 2816),
  ('yb_d07', 'rancher', 'animals', 'dislike', 2, '느리다고 두고 가는 것', 2817),
  ('yb_d08', 'rancher', 'pasture', 'dislike', 3, '짐을 싸던 전날 밤의 기분', 2818),
  ('yb_d09', 'rancher', 'barn', 'dislike', 4, '텅 빈 우리를 보는 일', 2819),
  ('yb_n01', 'rancher', 'barn', 'neutral', 0, '물통의 크기', 2820),
  ('yb_n02', 'rancher', 'pasture', 'neutral', 0, '울타리 말뚝의 간격', 2821),
  ('yb_n03', 'rancher', 'animals', 'neutral', 0, '닭의 볏 모양', 2822),
  ('yb_n04', 'rancher', 'barn', 'neutral', 0, '두건의 매듭', 2823),
  ('yb_n05', 'rancher', 'pasture', 'neutral', 0, '지팡이의 길이', 2824),
  ('yb_n06', 'rancher', 'animals', 'neutral', 0, '오리가 걷는 순서', 2825),
  ('yb_n07', 'rancher', 'barn', 'neutral', 1, '축사 등불의 높이', 2826),
  ('yb_n08', 'rancher', 'pasture', 'neutral', 2, '풀밭에 난 발자국의 모양', 2827),
  ('yb_n09', 'rancher', 'animals', 'neutral', 3, '양털에 붙은 풀씨', 2828),
  ('yd_l01', 'orchardist', 'trees', 'like', 0, '밤사이 새로 나온 작은 눈', 2829),
  ('yd_l02', 'orchardist', 'trees', 'like', 0, '가위가 한 번에 들어가는 소리', 2830),
  ('yd_l03', 'orchardist', 'fruit', 'like', 0, '빨갛게 익은 사과의 꼭지', 2831),
  ('yd_l04', 'orchardist', 'fruit', 'like', 0, '열매가 풀밭에 떨어지는 소리', 2832),
  ('yd_l05', 'orchardist', 'notebook', 'like', 0, '날짜가 빼곡한 공책', 2833),
  ('yd_l06', 'orchardist', 'notebook', 'like', 1, '같은 날의 작년 기록을 펴 보는 일', 2834),
  ('yd_l07', 'orchardist', 'trees', 'like', 1, '꽃 사이를 옮겨 다니는 벌', 2835),
  ('yd_l08', 'orchardist', 'fruit', 'like', 2, '삼 년 만에 처음 열린 사과 세 알', 2836),
  ('yd_l09', 'orchardist', 'notebook', 'like', 3, '아무 일도 없던 날에 적은 한 줄', 2837),
  ('yd_l10', 'orchardist', 'trees', 'like', 3, '베지 않고 남겨 둔 나무 한 그루', 2838),
  ('yd_l11', 'orchardist', 'fruit', 'like', 4, '담 너머로 처음 건넨 사과 하나', 2839),
  ('yd_d01', 'orchardist', 'trees', 'dislike', 0, '가지를 손으로 꺾는 버릇', 2840),
  ('yd_d02', 'orchardist', 'fruit', 'dislike', 0, '한 입 먹고 버린 과일', 2841),
  ('yd_d03', 'orchardist', 'notebook', 'dislike', 0, '날짜를 대충 말하는 버릇', 2842),
  ('yd_d04', 'orchardist', 'trees', 'dislike', 0, '나무에 이름을 새기는 일', 2843),
  ('yd_d05', 'orchardist', 'fruit', 'dislike', 1, '덜 익은 열매를 따는 일', 2844),
  ('yd_d06', 'orchardist', 'notebook', 'dislike', 1, '적어 둔 것을 못 찾는 때', 2845),
  ('yd_d07', 'orchardist', 'trees', 'dislike', 2, '열매가 없다고 쓸모없다고 하는 말', 2846),
  ('yd_d08', 'orchardist', 'fruit', 'dislike', 3, '아무것도 열리지 않던 가을', 2847),
  ('yd_d09', 'orchardist', 'notebook', 'dislike', 4, '빈칸으로 남은 며칠', 2848),
  ('yd_n01', 'orchardist', 'trees', 'neutral', 0, '사다리의 칸 수', 2849),
  ('yd_n02', 'orchardist', 'fruit', 'neutral', 0, '바구니의 손잡이 모양', 2850),
  ('yd_n03', 'orchardist', 'notebook', 'neutral', 0, '연필의 굵기', 2851),
  ('yd_n04', 'orchardist', 'trees', 'neutral', 0, '망토의 잎사귀 무늬', 2852),
  ('yd_n05', 'orchardist', 'fruit', 'neutral', 0, '과일 수레의 바퀴 소리', 2853),
  ('yd_n06', 'orchardist', 'notebook', 'neutral', 0, '공책 표지의 빛깔', 2854),
  ('yd_n07', 'orchardist', 'trees', 'neutral', 1, '바람개비가 도는 방향', 2855),
  ('yd_n08', 'orchardist', 'fruit', 'neutral', 2, '과즙 틀의 손잡이 길이', 2856),
  ('yd_n09', 'orchardist', 'notebook', 'neutral', 3, '글씨의 크기', 2857)
on conflict (id) do nothing;

insert into public.content_lines (id, speaker, slot, text, sort, tag) values
  ('rancher.greet', 'rancher', 'greet', '왔네. 풀밭이 넓어. 아무 데나 앉아.', 3800, ''),
  ('rancher.short_greet', 'rancher', 'short_greet', '왔구나. 애들이 먼저 알더라.', 3801, ''),
  ('rancher.always.1', 'rancher', 'always', '할매는 오늘도 제일 볕 드는 자리에 누웠어.', 3802, ''),
  ('rancher.always.2', 'rancher', 'always', '종소리는 두 번이면 돼. 세 번은 나도 귀가 아파.', 3803, ''),
  ('rancher.always.3', 'rancher', 'always', '소는 급한 걸 몰라. 옆에 있으면 나도 잊게 돼.', 3804, ''),
  ('rancher.always.4', 'rancher', 'always', '오리가 줄을 서면 오늘은 다 모인 거야.', 3805, ''),
  ('rancher.always.5', 'rancher', 'always', '까만 애는 까망이야. 까망이가 셋이라 좀 곤란해.', 3806, ''),
  ('rancher.always.6', 'rancher', 'always', '건초 냄새가 나야 잠이 와.', 3807, ''),
  ('rancher.always.7', 'rancher', 'always', '염소는 높은 데만 보면 올라가. 내려올 때는 나를 봐.', 3808, ''),
  ('rancher.always.8', 'rancher', 'always', '풍차가 도는 걸 보고 있으면 한나절이 가더라.', 3809, ''),
  ('rancher.always.9', 'rancher', 'always', '동물이랑 살아 본 적 있어?', 3810, 'dialog'),
  ('rancher.always.10', 'rancher', 'always', '오늘은 천천히 가는 날이야, 바쁜 날이야?', 3811, 'dialog'),
  ('rancher.morning', 'rancher', 'morning', '아침에는 닭이 제일 먼저 나를 봐. 배고파서.', 3812, ''),
  ('rancher.noon', 'rancher', 'noon', '한낮에는 다들 그늘에 모여. 나도 끼어 있어.', 3813, ''),
  ('rancher.sunset', 'rancher', 'sunset', '해 질 때 종을 치면 줄지어 돌아와. 몇 번을 봐도 좋아.', 3814, ''),
  ('rancher.night', 'rancher', 'night', '밤에는 숨소리를 세면서 한 바퀴 돌아.', 3815, ''),
  ('rancher.dawn', 'rancher', 'dawn', '새벽에 축사 문을 열면 김이 하얗게 나와.', 3816, ''),
  ('rancher.spring', 'rancher', 'spring', '봄 풀은 부드러워서 다들 안 들어오려고 해.', 3817, ''),
  ('rancher.summer', 'rancher', 'summer', '여름에는 돼지가 부러워. 진흙이 시원하거든.', 3818, ''),
  ('rancher.autumn', 'rancher', 'autumn', '가을에는 건초를 쌓아. 다락이 차면 마음도 차.', 3819, ''),
  ('rancher.winter', 'rancher', 'winter', '눈 오는 날에는 다 같이 안에 있어. 축사가 제일 따뜻해.', 3820, ''),
  ('rancher.xmas', 'rancher', 'xmas', '크리스마스네. 할매 뿔에 리본을 달았어. 하나는 먹었고.', 3821, ''),
  ('rancher.newyear', 'rancher', 'newyear', '새해야. 다들 한 살씩 먹었어. 할매는 안 세기로 했고.', 3822, ''),
  ('rancher.newcomer', 'rancher', 'newcomer', '처음 보는 얼굴이네. 나는 보리야. 애들이 냄새부터 맡을 거야.', 3823, ''),
  ('rancher.regular', 'rancher', 'regular', '이제 할매가 고개도 안 들어. 식구인 줄 아는 거야.', 3824, ''),
  ('rancher.acquaint', 'rancher', 'acquaint', '울타리 문 여는 소리로 알았어. 살살 열더라.', 3825, ''),
  ('rancher.familiar', 'rancher', 'familiar', '나는 이름을 잘 못 지어. 그래도 부르면 다 와.', 3826, ''),
  ('rancher.friend', 'rancher', 'friend', '예전에는 풀을 따라 옮겨 다녔어. 짐이 지팡이 하나였지.', 3827, ''),
  ('rancher.close', 'rancher', 'close', '할매가 멈춘 데가 여기였어. 지금은 내가 더 못 떠나겠더라.', 3828, ''),
  ('rancher.night_aside.1', 'rancher', 'night_aside', '하나, 둘… 다 들어왔네.', 3829, ''),
  ('rancher.night_aside.2', 'rancher', 'night_aside', '할매, 짚 차지 마.', 3830, ''),
  ('rancher.night_aside.3', 'rancher', 'night_aside', '등은 하나 켜 두고 자야지.', 3831, ''),
  ('rancher.thanks', 'rancher', 'thanks', '고마워. 잘 둘게.', 3832, ''),
  ('rancher.thanks_liked', 'rancher', 'thanks_liked', '이거 좋아하는데. 할매한테는 비밀이야.', 3833, ''),
  ('rancher.talk_tired.1', 'rancher', 'talk_tired', '물통 좀 보고 올게.', 3834, ''),
  ('rancher.talk_tired.2', 'rancher', 'talk_tired', '애들이 나를 찾네. 가 봐야겠다.', 3835, ''),
  ('rancher.talk_dodge.1', 'rancher', 'talk_dodge', '그건 나도 몰라.', 3836, ''),
  ('rancher.talk_dodge.2', 'rancher', 'talk_dodge', '모르겠다. 할매는 알려나.', 3837, ''),
  ('rancher.talk_full.1', 'rancher', 'talk_full', '오늘은 말을 많이 했다. 며칠 치야.', 3838, ''),
  ('rancher.talk_full.2', 'rancher', 'talk_full', '여기까지 하자. 나머지는 풀밭에서 쉬어.', 3839, ''),
  ('rancher.talk_full.3', 'rancher', 'talk_full', '내일 또 와. 나는 어디 안 가.', 3840, ''),
  ('orchardist.greet', 'orchardist', 'greet', '어서 와요. 위쪽 밭부터 봐요, 거기 볕이 제일 좋아요.', 3841, ''),
  ('orchardist.short_greet', 'orchardist', 'short_greet', '왔네요. 마침 가위를 내려놓은 참이에요.', 3842, ''),
  ('orchardist.always.1', 'orchardist', 'always', '저 나무, 어제보다 눈이 두 개 더 나왔잖아요.', 3843, ''),
  ('orchardist.always.2', 'orchardist', 'always', '하루에 네 바퀴 돌아요. 다섯 바퀴 돈 날도 있고요.', 3844, ''),
  ('orchardist.always.3', 'orchardist', 'always', '공책이 벌써 스물세 권째예요. 거의 다 날짜고요.', 3845, ''),
  ('orchardist.always.4', 'orchardist', 'always', '배나무는 고집이 있어요. 가지가 늘 위로만 가잖아요.', 3846, ''),
  ('orchardist.always.5', 'orchardist', 'always', '벌은 제가 말을 빨리 해도 신경을 안 써요.', 3847, ''),
  ('orchardist.always.6', 'orchardist', 'always', '떨어진 잎은 안 치워요. 나무가 덮고 자는 거잖아요.', 3848, ''),
  ('orchardist.always.7', 'orchardist', 'always', '가위는 두 자루예요. 하나는 늘 어디 있는지 몰라요.', 3849, ''),
  ('orchardist.always.8', 'orchardist', 'always', '그네는 제가 달았어요. 정작 저는 오래 못 앉아 있고요.', 3850, ''),
  ('orchardist.always.9', 'orchardist', 'always', '기다리는 거 잘해요? 저는 정말 못해요.', 3851, 'dialog'),
  ('orchardist.always.10', 'orchardist', 'always', '사과랑 배 중에 어느 쪽이에요?', 3852, 'dialog'),
  ('orchardist.morning', 'orchardist', 'morning', '아침마다 제일 먼저 묘목부터 봐요. 밤새 컸을까 봐요.', 3853, ''),
  ('orchardist.noon', 'orchardist', 'noon', '한낮에는 그늘이 짧아요. 열두 걸음이면 끝나잖아요.', 3854, ''),
  ('orchardist.sunset', 'orchardist', 'sunset', '해가 기울면 열매 색이 하루 중에 제일 진해요.', 3855, ''),
  ('orchardist.night', 'orchardist', 'night', '줄등을 켰어요. 밤에는 나무가 더 커 보이잖아요.', 3856, ''),
  ('orchardist.dawn', 'orchardist', 'dawn', '새벽에 깼어요. 어제 붙인 가지가 궁금해서요.', 3857, ''),
  ('orchardist.spring', 'orchardist', 'spring', '봄에는 꽃이 하루에 다 펴요. 하루만 늦어도 놓친다고요.', 3858, ''),
  ('orchardist.summer', 'orchardist', 'summer', '여름 나무는 시끄러워요. 잎이 워낙 많잖아요.', 3859, ''),
  ('orchardist.autumn', 'orchardist', 'autumn', '가을에는 바구니가 모자라요. 작년에도 모자랐고요.', 3860, ''),
  ('orchardist.winter', 'orchardist', 'winter', '눈이 쌓이면 가지를 털어 줘요. 무거워 보이잖아요.', 3861, ''),
  ('orchardist.xmas', 'orchardist', 'xmas', '메리 크리스마스예요. 줄등은 원래 있던 거지만요.', 3862, ''),
  ('orchardist.newyear', 'orchardist', 'newyear', '새해예요. 공책도 새로 폈어요. 첫 줄은 날씨예요.', 3863, ''),
  ('orchardist.newcomer', 'orchardist', 'newcomer', '처음 왔죠. 다래예요. 이 나무들은 천천히 소개할게요.', 3864, ''),
  ('orchardist.regular', 'orchardist', 'regular', '이제 어느 나무 앞에서 멈추는지 다 알아요. 적어 뒀거든요.', 3865, ''),
  ('orchardist.acquaint', 'orchardist', 'acquaint', '빠른 발소리는 저뿐이었는데, 오늘은 두 사람이네요.', 3866, ''),
  ('orchardist.familiar', 'orchardist', 'familiar', '실은 아까도 나와 봤어요. 올 때가 됐잖아요.', 3867, ''),
  ('orchardist.friend', 'orchardist', 'friend', '첫 삼 년은 아무것도 안 열렸어요. 천 일하고 아흔다섯 날이요.', 3868, ''),
  ('orchardist.close', 'orchardist', 'close', '다 베어 버리려던 날이 있었어요. 가위를 내려놓기를 잘했죠.', 3869, ''),
  ('orchardist.night_aside.1', 'orchardist', 'night_aside', '스물하나, 스물둘… 어디까지 셌더라.', 3870, ''),
  ('orchardist.night_aside.2', 'orchardist', 'night_aside', '내일은 좀 늦게 일어나야지. 아니, 여섯 시에.', 3871, ''),
  ('orchardist.night_aside.3', 'orchardist', 'night_aside', '너는 오늘 하나도 안 컸네. 괜찮아.', 3872, ''),
  ('orchardist.thanks', 'orchardist', 'thanks', '고마워요. 받은 날짜를 적어 둘게요.', 3873, ''),
  ('orchardist.thanks_liked', 'orchardist', 'thanks_liked', '이거 좋아하는 걸 어떻게 알았어요. 말한 적 없잖아요.', 3874, ''),
  ('orchardist.talk_tired.1', 'orchardist', 'talk_tired', '잠깐만요, 저 가지가 자꾸 눈에 걸려요.', 3875, ''),
  ('orchardist.talk_tired.2', 'orchardist', 'talk_tired', '한 바퀴 돌고 올게요. 금방이에요.', 3876, ''),
  ('orchardist.talk_dodge.1', 'orchardist', 'talk_dodge', '그건 몰라요. 모르는 건 안 적어요.', 3877, ''),
  ('orchardist.talk_dodge.2', 'orchardist', 'talk_dodge', '그건 제 공책에 없네요.', 3878, ''),
  ('orchardist.talk_full.1', 'orchardist', 'talk_full', '오늘은 정말 많이 말했어요. 저 원래도 많은데요.', 3879, ''),
  ('orchardist.talk_full.2', 'orchardist', 'talk_full', '나머지는 내일요. 적을 것도 남았잖아요.', 3880, ''),
  ('orchardist.talk_full.3', 'orchardist', 'talk_full', '여기까지요. 다음 이야기는 접어 둘게요.', 3881, '')
on conflict (id) do nothing;

insert into public.content_gift_prefs (npc_id, bundle_id)
select v.npc, b.id from (values
  ('rancher', 'orchard_apple'),
  ('rancher', 'orchard_honey'),
  ('rancher', 'carrot'),
  ('rancher', 'fd_potato_soup'),
  ('rancher', 'fd_grilled_corn'),
  ('orchardist', 'ranch_egg'),
  ('orchardist', 'ranch_goat_milk'),
  ('orchardist', 'ranch_wool'),
  ('orchardist', 'fd_corn_soup'),
  ('orchardist', 'potato')
) v(npc, bundle) join public.content_gift_bundles b on b.id = v.bundle
on conflict do nothing;

insert into public.content_favor_wants (npc_id, favor_id, weight) values
  ('rancher', 'carrot_4', 3),
  ('rancher', 'roadside_grass_15', 3),
  ('rancher', 'wet_firewood_10', 2),
  ('rancher', 'potato_soup_1', 2),
  ('rancher', 'grilled_corn_1', 2),
  ('orchardist', 'roadside_grass_15', 3),
  ('orchardist', 'plain_rock_10', 2),
  ('orchardist', 'tomato_1', 3),
  ('orchardist', 'corn_soup_1', 2),
  ('orchardist', 'carrot_stirfry_1', 2)
on conflict (npc_id, favor_id) do nothing;

insert into public.content_favor_lines (npc_id, kind, sort, text) values
  ('rancher', 'ask', 1, '{물건} 좀 구해 줄 수 있어? 애들을 두고 못 나가서.'),
  ('rancher', 'ask', 2, '{물건} 있으면 좀 나눠 줘. 급하지는 않아.'),
  ('rancher', 'thanks', 1, '고마워. 할매도 고맙대.'),
  ('rancher', 'thanks', 2, '잘 쓸게. 한참 든든하겠다.'),
  ('orchardist', 'ask', 1, '{물건}, 구해 줄 수 있어요? 오늘은 밭을 못 비워요.'),
  ('orchardist', 'ask', 2, '{물건} 부탁해도 돼요? 공책에 세 번이나 적어 놨어요.'),
  ('orchardist', 'thanks', 1, '딱 맞게 왔네요. 고마워요.'),
  ('orchardist', 'thanks', 2, '고마워요. 공책에서 한 줄 지웠어요.')
on conflict (npc_id, kind, sort) do nothing;

insert into public.content_mate_people (npc, tone) values
  ('rancher', 'plain'),
  ('orchardist', 'yo')
on conflict (npc) do nothing;

insert into public.content_hello_lines (id, npc, slot, min_stage, text, more) values
  ('rancher.visit', 'rancher', 'visit', 1, '울타리 고칠 나무를 얻으러 왔다가 들렀어.', '애들 밥때 전에는 가야 해.'),
  ('rancher.winter', 'rancher', 'winter', 0, '눈이 오니까 애들이 다 안에 있어. 그래서 나왔지.', null),
  ('rancher.away', 'rancher', 'away', 1, '며칠 안 보이더라. 할매가 문 쪽을 자꾸 봤어.', '나도 좀 봤고.'),
  ('orchardist.visit', 'orchardist', 'visit', 1, '지나가다 흙냄새가 나서 들렀어요. 좋은 흙이잖아요.', '십 분만요. 아니, 십오 분이요.'),
  ('orchardist.winter', 'orchardist', 'winter', 0, '눈이 와서 나무들이 자요. 저만 할 일이 없잖아요.', null),
  ('orchardist.away', 'orchardist', 'away', 1, '며칠 만인지 세다가 놓쳤어요. 아무튼 길었어요.', '적어 둘걸 그랬네요.')
on conflict (id) do nothing;

-- 밭의 작물에 맞춰 쓴 세 장면은 밭의 작물을 팔 때만 나온다.
update public.content_moment_scenes set when_ = when_ || '{"item": ["carrot", "potato", "onion", "tomato", "eggplant", "corn"]}'::jsonb
where id in ('crop_sold_field_road', 'crop_sold_list', 'crop_sold_scale');

-- first_ranch, first_orchard는 저절로 나오지 않는다. 목장과 과수원의 첫날에 first_day_open으로 연다.
insert into public.content_moment_scenes (id, moment, "cast", when_, weight, scene, enabled) values
  ('first_ranch', 'first_ranch', '{rancher}'::text[], '{}'::jsonb, 10, replace($q$[
{"지문": "보리가 망토 자락을 두 손으로 오므려 쥐고 있다. 그 안에서 삐악 소리가 난다."},
{"누가": "rancher", "글": "쉿. 오늘 새벽에 나왔어. 아직 세상이 이 망토만 한 줄 알아."},
{"지문": "노란 병아리가 고개를 내밀더니, 이쪽 손가락을 콕 쪼고는 그 위에 올라앉는다."},
{"누가": "rancher", "표정": "웃음", "글": "어, 나한테는 안 그러던데. 내내 망토 속에만 있었거든."},
{"고르기": [{"글": "따뜻하네요.", "답": [{"누가": "rancher", "글": "그치. 작은 애들이 제일 따뜻해. 그 온기로 첫 밤을 넘기더라."}]}, {"글": "조금 떨고 있어요.", "답": [{"누가": "rancher", "글": "손을 오므려 줘. …봐, 멎었다. 네 손이 마음에 든 거야."}]}]},
{"누가": "rancher", "글": "축사에 자리가 하나 비어 있어. 해가 지면 거기서 자고, 배고프면 여물통 옆에 서 있을 거야."},
{"누가": "rancher", "글": "나는 이름을 잘 못 지어. 까만 애는 까망이라고 불렀는데, 까망이가 셋이 됐어."},
{"누가": "rancher", "글": "그러니까 이 애는 네가 불러 줘. 처음 불린 이름을 오래 기억하더라."},
{"지문": "병아리가 고개를 갸웃하며 이쪽을 올려다본다."}
]$q$, chr(13), '')::jsonb, true),
  ('first_orchard', 'first_orchard', '{orchardist}'::text[], '{}'::jsonb, 10, replace($q$[
{"지문": "다래가 뿌리를 천으로 감싼 어린 나무를 안고 온다. 허리띠의 가위가 걸음마다 달그락거린다."},
{"누가": "orchardist", "글": "딱 맞춰 왔네요. 이 사과나무, 오늘 안에 땅에 들어가야 하잖아요. 뿌리가 마르기 시작했어요."},
{"누가": "orchardist", "글": "제 밭은 꽉 찼고, 저쪽 밭은 작년부터 비어 있어요. 볕도 물도 좋은데 주인만 없었죠."},
{"고르기": [{"글": "제가 심어도 돼요?", "답": [{"누가": "orchardist", "표정": "웃음", "글": "그 말을 기다렸어요. 제가 먼저 부탁하면 거절을 못 하잖아요, 다들."}]}, {"글": "나무는 처음이에요.", "답": [{"누가": "orchardist", "글": "저는 첫 나무를 비스듬히 심었어요. 지금도 비스듬한데, 제일 많이 열려요."}]}]},
{"누가": "orchardist", "글": "저는 기다리는 걸 제일 못해요. 그래서 날마다 와서 봐요. 어제랑 똑같은데도요."},
{"누가": "orchardist", "글": "이 나무도 이틀은 잠잠할 거예요. 그러다 어느 아침에 보면 키가 달라져 있어요."},
{"누가": "orchardist", "글": "사과가 빨개지면 가지를 한번 흔들어 봐요. 그 소리는 제가 말로 못 옮기겠어요."},
{"지문": "다래가 어린 나무를 건넨다. 천 사이로 젖은 흙냄새가 난다."},
{"누가": "orchardist", "글": "자, 어디에 세울지는 직접 골라요. 저는 옆에서 잡아 줄게요."}
]$q$, chr(13), '')::jsonb, true),
  ('crop_sold_egg', 'crop_sold', '{barista,chef}'::text[], '{"item": ["egg", "duck_egg"]}'::jsonb, 10, replace($q$[
{"지문": "매니저님이 {물건} 하나를 창 쪽으로 들어 비춰 본다. 요리사는 팔짱을 끼고 기다린다."},
{"누가": "barista", "글": "저는 {물건:을} 보면 버터 바른 빵이 먼저 생각나요. 위에 얹으면 되잖아요."},
{"누가": "chef", "글": "나는 깨는 소리부터 들어요. 잘 낳은 건 소리가 짧은 법이에요."},
{"고르기": [{"글": "저는 노른자가 좋아요.", "답": [{"누가": "barista", "표정": "웃음", "글": "저도요! 터뜨리기 직전이 제일 좋아요. 아까워서 한참 보다가 식어요."}]}, {"글": "저는 흰자가 좋아요.", "답": [{"누가": "chef", "글": "드문 사람이네요. 나랑 먹으면 딱 맞겠어요. 나는 노른자만 먹거든요."}]}]},
{"누가": "barista", "글": "요리사님은 오늘 앉아서 드신 적 있으세요?"},
{"누가": "chef", "글": "…간만 열두 번 봤어요. 그러고 보니 앉아서 먹은 게 언제인지 모르겠네요."},
{"누가": "barista", "글": "그럼 이걸로 저희 가게에서 빵이랑 드세요. 앉아서요. 오늘은 제가 구울게요."}
]$q$, chr(13), '')::jsonb, true),
  ('crop_sold_milk', 'crop_sold', '{resident_13,resident_10}'::text[], '{"item": ["milk", "goat_milk"]}'::jsonb, 10, replace($q$[
{"지문": "한지우가 의자에 늘어져 있다가 {물건} 병을 보고 몸을 일으킨다. 임재혁은 벌써 옆에 서 있다."},
{"누가": "resident_13", "글": "저거 데워서 마시면 바로 자는데. 지금 자면 저녁에 깨겠죠."},
{"누가": "resident_10", "글": "저는 달리고 와서 찬 것을 마십니다. 한 번에 비우는 데 여섯 모금입니다."},
{"고르기": [{"글": "천천히 마셔요.", "답": [{"누가": "resident_10", "글": "그 말을 자주 듣습니다. 그래서 요즘은 일곱 모금으로 늘렸습니다."}]}, {"글": "데운 쪽이 좋아요.", "답": [{"누가": "resident_13", "표정": "웃음", "글": "그렇죠? 김이 나는 동안은 아무것도 안 해도 되잖아요. 그게 좋은 것 같아요."}]}]},
{"누가": "resident_13", "글": "재혁 씨는 달리기 전날에 잠이 잘 와요?"},
{"누가": "resident_10", "글": "…안 옵니다. 천장을 보면서 길을 외웁니다."},
{"누가": "resident_13", "글": "그럼 오늘은 데워서 드셔 봐요. 식을 때까지 기다리다 보면 하품이 나요."}
]$q$, chr(13), '')::jsonb, true),
  ('crop_sold_wool', 'crop_sold', '{resident_02}'::text[], '{"item": "wool"}'::jsonb, 10, replace($q$[
{"지문": "안미숙이 장바구니를 팔에 건 채 {물건}에 손을 쑥 넣는다. 손목까지 들어간다."},
{"누가": "resident_02", "글": "어머, 이거 봐. 손이 안 보여. 나 잠깐만 이러고 있을게."},
{"고르기": [{"글": "따뜻하죠.", "답": [{"누가": "resident_02", "글": "따뜻하지. 나는 겨울에 물건 고를 때 꼭 손부터 넣어 봐. 눈은 속아도 손은 안 속더라."}]}, {"글": "다 팔았는데요.", "답": [{"누가": "resident_02", "글": "알아. 사겠다는 게 아니라 만져만 본다는 거지. …사실 조금 사고 싶긴 해."}]}]},
{"누가": "resident_02", "글": "처음 뜬 건 장갑이었어. 한쪽만 떴는데 봄이 와 버렸지. 그 한 짝을 아직도 못 버렸어."},
{"누가": "resident_02", "글": "버리자니 멀쩡하고, 마저 뜨자니 같은 실이 없고. 아깝다는 게 그런 거야."},
{"지문": "미숙이 손을 빼고, 소매에 붙은 털을 하나씩 떼어 주머니에 넣는다."},
{"누가": "resident_02", "글": "이것도 모으면 뭐가 되겠지. 웃지 마. 진짜로 될 거야."}
]$q$, chr(13), '')::jsonb, true),
  ('crop_sold_truffle', 'crop_sold', '{herbalist}'::text[], '{"item": "truffle"}'::jsonb, 10, replace($q$[
{"지문": "약초꾼이 지나가다 말고 돌아선다. 바구니를 내려놓고 {물건:을} 코앞까지 가져간다."},
{"누가": "herbalist", "글": "이 냄새지요. 길 건너에서 알았답니다. 옆에 코 자국이 있는 걸 보니 돼지가 찾았군요."},
{"고르기": [{"글": "자국도 보여요?", "답": [{"누가": "herbalist", "글": "보이지요. 사람 손은 이렇게 동그랗게 못 판답니다."}]}, {"글": "냄새가 진하죠.", "답": [{"누가": "herbalist", "글": "저는 이 냄새가 좋답니다. 비누로 씻어도 하루는 손에 남더군요."}]}]},
{"누가": "herbalist", "글": "저도 삼 년을 찾아다녔는데 하나도 못 찾았답니다. 눈으로 찾는 물건이 아니더군요."},
{"누가": "herbalist", "글": "눈썰미 하나는 믿고 살았는데 말이지요. 처음에는 분하더니, 지금은 그 코가 존경스럽답니다."},
{"지문": "약초꾼이 {물건:을} 제자리에 내려놓고도, 한동안 손끝을 코에 대고 서 있다."}
]$q$, chr(13), '')::jsonb, true),
  ('crop_sold_fruit', 'crop_sold', '{orchardist}'::text[], '{"item": ["apple", "tangerine", "cherry", "pear", "peach", "persimmon", "star_apple", "honey_tangerine", "dew_cherry", "moon_pear", "rose_peach", "dusk_persimmon"]}'::jsonb, 10, replace($q$[
{"지문": "다래가 농협 문 앞에서 공책을 펴고 있다. {물건} 상자가 나가는 것을 끝까지 눈으로 따라간다."},
{"누가": "orchardist", "글": "저기 가네요. 꼭지가 다 붙어 있어요. 잘 떨어진 열매잖아요, 저거."},
{"고르기": [{"글": "섭섭해요?", "답": [{"누가": "orchardist", "글": "조금요. 꽃일 때부터 봤잖아요. 그래도 누가 맛있게 먹으면 그걸로 됐어요."}]}, {"글": "뭘 적고 있어요?", "답": [{"누가": "orchardist", "글": "나간 날이요. 언제 피고 언제 갔는지 적어 둬요. 그러면 안 잊어버린 거잖아요."}]}]},
{"누가": "orchardist", "글": "저는 첫 상자를 판 날에 뒤를 따라갔어요. 누가 사 가는지 보려고요. 골목 세 개를 갔다고요."},
{"누가": "orchardist", "글": "어떤 집 창가에 하나가 올라가 있었어요. 먹지도 않고요. 그걸 보고 돌아왔어요."},
{"지문": "다래가 공책을 덮고, 상자가 사라진 쪽으로 손을 조금 흔든다."}
]$q$, chr(13), '')::jsonb, true),
  ('crop_sold_apple', 'crop_sold', '{elder,resident_11}'::text[], '{"item": ["apple", "pear", "persimmon", "star_apple", "moon_pear", "dusk_persimmon"]}'::jsonb, 10, replace($q$[
{"지문": "쉼터 어르신이 {물건} 하나를 손바닥에 올려 굴린다. 백소희가 옆에 앉아 그 손을 보고 있다."},
{"누가": "elder", "글": "이만하면 잘 여물었구먼. 겉이 단단하지요."},
{"누가": "resident_11", "글": "어르신은 깎지도 않으시고 한참 보기만 하시네요."},
{"누가": "elder", "글": "이가 시원찮아서 그렇다네. 그래도 보는 맛이라는 게 있지요."},
{"고르기": [{"글": "얇게 썰면 어때요?", "답": [{"누가": "elder", "글": "그러면 되지요. 그런데 내 손은 요새 자꾸 떨려서, 썰면 두께가 다 다르구먼."}]}, {"글": "향도 좋아요.", "답": [{"누가": "elder", "표정": "웃음", "글": "맞네. 방에 두면 사흘은 가지요. 문을 열 때마다 반갑다네."}]}]},
{"누가": "resident_11", "글": "제가 썰게요. 저 얇게 써는 건 자신 있어요. 이건 확실한 이야기예요."},
{"누가": "elder", "글": "허허, 그럼 접시는 내가 가져오지요. 셋이 먹으려면 큰 걸로 해야겠구먼."}
]$q$, chr(13), '')::jsonb, true),
  ('crop_sold_honey', 'crop_sold', '{resident_17,resident_21}'::text[], '{"item": "honey"}'::jsonb, 10, replace($q$[
{"지문": "{물건} 병 하나가 창가에서 빛난다. 신예린과 주하나가 그 앞에 나란히 서 있다."},
{"누가": "resident_17", "글": "병을 기울이니까 소리가 났어요. 천천히 내려앉는 소리요."},
{"누가": "resident_21", "글": "저는 색이 좋던데요. 영사기 불빛이 딱 저 색이거든요. 오래된 필름을 걸면요."},
{"고르기": [{"글": "어떤 영화였어요?", "답": [{"누가": "resident_21", "글": "줄거리는 잊었어요. 끝나고도 한 사람이 안 일어나서, 불을 천천히 켰던 것만 기억나요."}]}, {"글": "소리가 정말 들려요?", "답": [{"누가": "resident_17", "글": "아주 작아요. 다들 말을 멈추면요. …지금 들렸죠."}]}]},
{"누가": "resident_21", "글": "언젠가 끝까지 앉아 있던 사람이 나가면서 뭐라고 했는데, 못 들었거든요. 지금도 가끔 궁금해요."},
{"누가": "resident_17", "글": "고맙다고 했을 거예요. 불을 천천히 켜 주면, 그 말이 하고 싶어지죠."},
{"지문": "하나가 대답 대신 병을 조금 돌려 빛이 예린 쪽으로 가게 한다."}
]$q$, chr(13), '')::jsonb, true),
  ('grown_name', 'grown', '{rancher}'::text[], '{}'::jsonb, 10, replace($q$[
{"지문": "보리가 울타리에 기대서 손바닥으로 높이를 재어 본다. 어제보다 한 뼘 위다."},
{"누가": "rancher", "글": "{물건:이} 다 컸네. 이제 새끼라고 부르면 안 되겠다."},
{"고르기": [{"글": "어제까지 작았는데요.", "답": [{"누가": "rancher", "글": "그치. 지켜보고 있어도 꼭 눈 깜빡일 때 크더라."}]}, {"글": "조금 아쉬워요.", "답": [{"누가": "rancher", "글": "나도 그래. 그런 날은 처음에 감싸 줬던 망토 자락을 펴 봐. 이제 머리도 안 들어가지."}]}]},
{"누가": "rancher", "글": "다 크면 떠날 줄 알았던 애가 있었어. 문도 열어 뒀거든. 그런데 저녁에 제 발로 들어오더라."},
{"누가": "rancher", "글": "그날 문을 닫으면서 알았어. 기다린 건 나였다는 걸."},
{"지문": "종이 한 번 울린다. 풀밭 저쪽에서 고개 하나가 이쪽을 돌아본다."}
]$q$, chr(13), '')::jsonb, true),
  ('grown_wall', 'grown', '{rancher,orchardist}'::text[], '{}'::jsonb, 10, replace($q$[
{"지문": "다래가 목장 울타리에 두 팔을 걸치고 안을 보고 있다. 보리는 물통을 채우는 중이다."},
{"누가": "orchardist", "글": "{물건:이} 다 자랐네요. 어제 이 시간에는 분명히 더 작았잖아요. 제가 봤어요."},
{"누가": "rancher", "글": "너는 그걸 다 보고 있었구나."},
{"누가": "orchardist", "글": "묘목은 아무리 봐도 안 크잖아요. 여기는 볼 때마다 커 있고요. 솔직히 좀 부러워요."},
{"고르기": [{"글": "매일 보러 와요?", "답": [{"누가": "orchardist", "글": "하루에 한 번… 두 번이요. 지나가다 보이는 거예요. 일부러는 아니고요."}]}, {"글": "나무도 크고 있어요.", "답": [{"누가": "orchardist", "표정": "웃음", "글": "알아요. 아는데, 저는 눈으로 보고 싶다고요."}]}]},
{"누가": "rancher", "글": "울타리 밑에 상자 하나 놔뒀어. 올라서면 더 잘 보일 거야."},
{"누가": "orchardist", "글": "…언제부터요?"},
{"누가": "rancher", "글": "작년부터. 안 쓰길래, 모르나 했지."}
]$q$, chr(13), '')::jsonb, true),
  ('grown_cow', 'grown', '{resident_12,rancher}'::text[], '{"item": "cow"}'::jsonb, 10, replace($q$[
{"지문": "장병철이 풀밭 가장자리에 서 있다. 커다란 소가 그 앞에 와서 멈춘다."},
{"누가": "resident_12", "글": "컸습니다. 지난번에는 제 허리까지 왔습니다."},
{"누가": "rancher", "글": "병철 씨가 밤마다 지나가면서 봐 줬잖아. 얘도 알아보네."},
{"누가": "resident_12", "글": "…지나는 길이었습니다."},
{"고르기": [{"글": "소가 좋아하나 봐요.", "답": [{"누가": "resident_12", "글": "말을 안 걸어서 그럴 겁니다. 저도 그쪽이 편합니다."}]}, {"글": "쓰다듬어 보세요.", "답": [{"누가": "resident_12", "글": "손이 찹니다. 놀랄 겁니다. …괜찮습니까. 그럼, 잠깐만."}]}]},
{"지문": "소가 먼저 이마를 내민다. 병철의 손이 그 위에 가만히 얹힌다."},
{"누가": "rancher", "글": "봐. 얘는 찬 손도 괜찮대."},
{"누가": "resident_12", "글": "따뜻합니다. 오늘은 조금 더 있다 가겠습니다."}
]$q$, chr(13), '')::jsonb, true),
  ('fruit_sound', 'fruit', '{orchardist}'::text[], '{}'::jsonb, 10, replace($q$[
{"지문": "다래가 뛰어오다가 멈춰서 숨을 고른다. 공책의 새 쪽이 벌써 펴져 있다."},
{"누가": "orchardist", "글": "{물건}, 땄죠. 소리 들었어요. 저쪽 끝에서 가지 치다가 들었다고요."},
{"고르기": [{"글": "소리가 참 좋았어요.", "답": [{"누가": "orchardist", "표정": "웃음", "글": "그렇죠! 제가 말로 못 옮긴다고 했잖아요. 이제 둘 다 아는 소리예요."}]}, {"글": "생각보다 빨랐어요.", "답": [{"누가": "orchardist", "글": "빨랐다고요? 저는 이 며칠이 한 달 같았어요. 남의 나무인데 왜 제가 못 자요."}]}]},
{"누가": "orchardist", "글": "제 첫 열매는 셋이었어요. 삼 년 만에 셋이요. 하나는 먹고, 하나는 이웃에 줬어요."},
{"누가": "orchardist", "글": "마지막 하나는 아까워서 두다가 말라 버렸어요. 그래서 이제는 아무리 아까워도 그날 먹어요."},
{"지문": "다래가 공책에 날짜를 적고, 그 밑에 줄을 두 번 긋는다."}
]$q$, chr(13), '')::jsonb, true),
  ('fruit_bell', 'fruit', '{rancher,orchardist}'::text[], '{}'::jsonb, 10, replace($q$[
{"지문": "과수원 어귀에서 종소리가 한 번 난다. 보리가 늙은 염소와 나란히 걸어온다."},
{"누가": "rancher", "글": "{물건} 냄새가 난대. 할매가 갑자기 일어나서 이쪽으로 가자더라."},
{"누가": "orchardist", "글": "어제는 안 왔잖아요. 그럼 정말 오늘 익은 거네요. 할매 코가 제 눈보다 나아요."},
{"고르기": [{"글": "하나 줘도 돼요?", "답": [{"누가": "rancher", "글": "씨만 빼고. …고마워. 이가 하나 빠진 뒤로는 단 것만 찾아."}]}, {"글": "첫 열매예요.", "답": [{"누가": "orchardist", "글": "그러니까요! 첫 열매는 나눠 먹는 거예요. 적어도 저희 둘 사이에서는요."}]}]},
{"누가": "rancher", "글": "십 년 전에도 이랬어. 이 자리에서, 이 시간에."},
{"누가": "orchardist", "글": "그때는 울타리가 없었어요, 보리 씨. 할매가 하도 넘어와서 나중에 세웠잖아요."},
{"누가": "rancher", "글": "그랬나. 그럼 별로 소용은 없었네."}
]$q$, chr(13), '')::jsonb, true),
  ('graft_night', 'graft', '{orchardist,resident_09}'::text[], '{}'::jsonb, 10, replace($q$[
{"지문": "강은채가 접붙인 나무 밑에 앉아 {물건:을} 두 손으로 받쳐 들고 있다."},
{"누가": "resident_09", "글": "어제 저녁에 여기 와 봤어요. 나무가 빛났어요! 등을 켠 게 아니라 속에서 나는 빛이었어요."},
{"누가": "orchardist", "글": "두 나무가 붙은 자리를 봐요. 흉터가 있잖아요. 빛은 늘 그 위에서부터 시작해요."},
{"고르기": [{"글": "흉터가 예쁘네요.", "답": [{"누가": "orchardist", "글": "저도 그렇게 생각해요. 처음에는 천으로 감아서 가렸어요. 이제는 안 그래요."}]}, {"글": "아프지 않았을까요?", "답": [{"누가": "orchardist", "글": "모르겠어요. 그래서 붙이는 날에는 말을 해 줘요. 금방 끝난다고. 천천히요."}]}]},
{"누가": "resident_09", "글": "저 오늘은 안 그리고 보기만 할래요. 이런 날도 있어야 할 것 같아요."},
{"누가": "orchardist", "글": "그럼 저도 안 적을래요. …아니, 날짜만요. 날짜만 적고 볼게요."}
]$q$, chr(13), '')::jsonb, true),
  ('graft_doubt', 'graft', '{orchardist}'::text[], '{}'::jsonb, 10, replace($q$[
{"지문": "다래가 {물건} 하나를 손바닥에 올려놓고 이리저리 돌려 본다. 공책은 옆구리에 끼어 있다."},
{"누가": "orchardist", "글": "고백할 게 있어요. 칼을 넣던 날, 저 이거 안 될 줄 알았어요."},
{"고르기": [{"글": "왜 말 안 했어요?", "답": [{"누가": "orchardist", "글": "표정을 보니까 못 하겠더라고요. 될 거라고 믿는 얼굴이었잖아요. 저도 믿고 싶어졌고요."}]}, {"글": "저도 조금 떨렸어요.", "답": [{"누가": "orchardist", "표정": "웃음", "글": "그랬어요? 저만 떤 줄 알고 칼 쥔 손을 등 뒤로 숨겼는데요."}]}]},
{"누가": "orchardist", "글": "저는 될 것만 해 왔어요. 날짜 세고, 개수 세고. 틀리는 게 싫었거든요."},
{"누가": "orchardist", "글": "그런데 이 나무는 제 셈에 없던 나무예요. 공책에 적을 칸이 없어서 새 줄을 그었어요."},
{"지문": "다래가 열매를 이쪽 손에 옮겨 준다. 손바닥에 단 냄새가 남는다."}
]$q$, chr(13), '')::jsonb, true)
on conflict (id) do update set moment = excluded.moment, "cast" = excluded."cast", when_ = excluded.when_, weight = excluded.weight, scene = excluded.scene;

insert into public.content_quests (id, title, kind, cue, starter, "cast", needs, region_need, min_stage, weight, again_days, enabled) values
  ('empty_basket', '문 앞의 빈 바구니', 'story', '{talk}'::text[], 'rancher', '{rancher,postman,laundrykeeper}'::text[], '{}'::text[], null, 0, 10, null, true),
  ('sleepless_cow', '잠 못 드는 소', 'story', '{talk}'::text[], 'rancher', '{rancher,resident_21,resident_17}'::text[], '{}'::text[], null, 0, 10, null, true),
  ('duck_boat', '배에 앉은 오리', 'story', '{talk}'::text[], 'rancher', '{rancher,resident_04,ferryman}'::text[], '{}'::text[], null, 0, 10, null, true),
  ('gnawed_branch', '가지를 뜯은 염소', 'story', '{talk}'::text[], 'orchardist', '{orchardist,coop,rancher}'::text[], '{}'::text[], null, 0, 10, null, true),
  ('after_bloom', '꽃이 진 뒤의 그림', 'story', '{talk}'::text[], 'orchardist', '{orchardist,painter,resident_09}'::text[], '{}'::text[], null, 0, 10, null, true),
  ('slow_persimmon', '제일 늦게 열리는 나무', 'story', '{talk}'::text[], 'orchardist', '{orchardist,postman,elder}'::text[], '{}'::text[], null, 0, 10, null, true)
on conflict (id) do update set title = excluded.title, kind = excluded.kind, cue = excluded.cue, starter = excluded.starter, "cast" = excluded."cast";

insert into public.content_quest_steps (quest_id, seq, who, title, scene, goals, story) values
  ('empty_basket', 1, 'rancher', '달걀 세 개를 빨래방 주인에게', replace($q$[
{"지문": "목장 문 앞에 빈 바구니가 하나 놓여 있다. 보리와 집배원이 나란히 서서 내려다본다."},
{"누가": "rancher", "글": "또 왔네. 이걸로 네 번째야."},
{"누가": "postman", "글": "주소가 없는 물건은 저도 처음입니다. 안에 편지도 없네요."},
{"누가": "rancher", "글": "달걀이 필요한 사람인가 했지. 채워서 내놓으면 없어지고, 며칠 뒤에 빈 게 또 와."},
{"지문": "집배원이 바구니를 들어 냄새를 맡는다."},
{"누가": "postman", "글": "비누 냄새입니다. 골목길 빨래방 앞을 지나면 꼭 이 냄새가 납니다."},
{"누가": "rancher", "글": "빨래방. 거기는 가 본 적도 없는데."},
{"누가": "rancher", "글": "그런데 오늘은 우리 애들이 알을 안 낳았어. 빈 채로 돌려보내기는 좀 그렇고."},
{"고르기": [{"글": "달걀은 제가 채울게요.", "답": [{"누가": "rancher", "표정": "웃음", "글": "고마워. 세 개면 돼. 늘 세 개였거든."}], "적기": "받기=예"}, {"글": "오늘은 그냥 두세요.", "답": [{"누가": "rancher", "글": "그럴까. 내일은 낳겠지."}], "적기": "받기=아니오", "다음": "끝"}]},
{"누가": "postman", "글": "저도 궁금해지네요. 골목은 다 안다고 생각했는데, 보낸 사람을 제가 모르다니요."},
{"여기": "끝"}
]$q$, chr(13), '')::jsonb, '[{"kind": "item", "what": "goods", "id": "egg", "count": 3}]'::jsonb, '목장 문 앞에 빈 바구니가 네 번째로 놓였다. 바구니에서 비누 냄새가 났다.'),
  ('empty_basket', 2, 'laundrykeeper', '개어 둔 두건을 보리에게', replace($q$[
{"지문": "빨래방 주인이 바구니를 보더니, 접던 수건을 내려놓고 웃는다."},
{"누가": "laundrykeeper", "글": "이번에는 사람이 들고 왔네요. 늘 문 앞에서만 주고받았는데요."},
{"누가": "laundrykeeper", "글": "처음에는 두건이었어요. 시장에 떨어져 있었고요. 이삭 무늬를 보고 목장 사람 거구나 했어요."},
{"누가": "laundrykeeper", "글": "빨아서 바구니에 담아 뒀더니, 다음 날 달걀 세 개가 들어 있더라고요. 빨래값이구나 했어요."},
{"고르기": [{"글": "부탁인 줄 알았대요.", "답": [{"누가": "laundrykeeper", "글": "부탁이요? 어머, 그럼 저는 여태 남의 걱정을 삶아 먹었네요."}]}, {"글": "바구니는 왜 또 뒀어요?", "답": [{"누가": "laundrykeeper", "글": "바구니는 돌려줘야 하잖아요. 그런데 돌려주면 또 채워져 있고요."}]}]},
{"누가": "laundrykeeper", "글": "맛있었어요. 문 닫고 하나씩 삶으면, 그제야 하루가 끝난 것 같았고요."},
{"누가": "laundrykeeper", "글": "마침 며칠 전에 또 하나 주웠어요. 그분, 잘 흘리고 다니시나 봐요."},
{"지문": "주인이 반듯하게 갠 두건을 건넨다. 아직 따뜻하다."}
]$q$, chr(13), '')::jsonb, '[{"kind": "carry", "name": "개어 둔 두건", "to": "rancher"}]'::jsonb, '바구니는 빨래방 주인의 것이었다. 주운 두건을 빨아서 돌려준 것이 시작이었다.'),
  ('empty_basket', 3, 'rancher', '', replace($q$[
{"지문": "보리가 두건을 받아 들고 냄새를 맡는다. 한참 말이 없다."},
{"누가": "rancher", "글": "이거, 잃어버린 줄도 몰랐어. 상자 안에 있는 줄 알았지."},
{"고르기": [{"글": "빨래값인 줄 알았대요.", "답": [{"누가": "rancher", "글": "빨래값. …그럼 우리 둘 다 고맙다고 하고 있었던 거네. 서로 모르고."}]}, {"글": "달걀이 맛있었대요.", "답": [{"누가": "rancher", "표정": "웃음", "글": "그 말은 애들한테 해 줘야겠다. 오늘은 다 같이 낳았거든."}]}]},
{"지문": "보리가 바구니에 달걀을 담는다. 이번에는 종이 한 장을 밑에 깐다."},
{"누가": "rancher", "글": "글씨는 오랜만이네. '고맙습니다. 목장 보리.' 이러면 되나."},
{"누가": "postman", "글": "됩니다. 이름이 있으면 편지입니다."},
{"누가": "rancher", "글": "그럼 이번에는 내가 들고 갈게. 빨래방이 어떻게 생겼는지 보고 싶어졌어."},
{"누가": "postman", "표정": "웃음", "글": "골목 초입까지 같이 가시지요. 저도 그쪽으로 돌면 됩니다."}
]$q$, chr(13), '')::jsonb, '[]'::jsonb, '두 사람은 서로 고맙다는 말을 달걀과 두건으로 하고 있었다.'),
  ('sleepless_cow', 1, 'rancher', '신예린의 말 듣기', replace($q$[
{"지문": "보리가 축사 문에 기대서 눈을 비빈다. 퇴근하던 주하나가 그 옆에 멈춰 서 있다."},
{"누가": "resident_21", "글": "불이 켜져 있어서 와 봤는데요. 밤새 일한 저보다 더 못 잔 얼굴이네요."},
{"누가": "rancher", "글": "누렁이가 사흘째 안 자. 그 애가 서 있으면 나도 못 눕겠더라."},
{"누가": "rancher", "글": "먹기도 잘 먹고 걷기도 잘 걸어. 그런데 밤만 되면 문 쪽을 보고 서 있어."},
{"누가": "rancher", "글": "딱 하루 잤어. 누가 길에서 나직하게 말하면서 지나갔거든. 그 소리에 엎드리더라."},
{"누가": "resident_21", "글": "그거 예린 씨 같은데요. 일이 끝나면 종이를 읽으면서 걷거든요."},
{"고르기": [{"글": "제가 물어볼게요.", "답": [{"누가": "rancher", "글": "고마워. 소 때문에 찾는다고 하면 이상하게 들리려나."}], "적기": "받기=예"}, {"글": "오늘은 잘 거예요.", "답": [{"누가": "rancher", "글": "그러면 좋겠다. 조금 더 옆에 있어 볼게."}], "적기": "받기=아니오", "다음": "끝"}]},
{"누가": "resident_21", "글": "예린 씨는 안 이상해할걸요. 웬만한 사연은 다 읽어 본 사람이거든요."},
{"여기": "끝"}
]$q$, chr(13), '')::jsonb, '[{"kind": "talk", "to": "resident_17"}]'::jsonb, '소 누렁이가 밤마다 문 쪽을 보고 서 있다. 지나가던 목소리를 듣고 하루 잠들었다고 한다.'),
  ('sleepless_cow', 2, 'resident_17', '우유 한 병을 신예린에게', replace($q$[
{"지문": "신예린이 걸음을 멈춘다. 손에 접힌 종이가 몇 장 들려 있다."},
{"누가": "resident_17", "글": "소가요. …제 목소리를 듣고 잤군요."},
{"누가": "resident_17", "글": "그날 읽은 건 답장이에요. 사연은 방송에서 읽는데, 답은 이렇게 길에서만 읽죠."},
{"고르기": [{"글": "한 번 더 읽어 줄래요?", "답": [{"누가": "resident_17", "글": "들어 주는 쪽이 있다면요. 답장을 들어 준 건 그 소가 처음이네요."}]}, {"글": "답장은 왜 안 보내요?", "답": [{"누가": "resident_17", "글": "보낼 주소가 없는 이야기들이에요. 이름도 안 적혀 있고요."}]}]},
{"누가": "resident_17", "글": "그런데 오늘은 목이 잠겼어요. 세 시간을 읽고 나온 길이라서요."},
{"누가": "resident_17", "글": "이런 날은 데운 우유를 한 잔 마셔요. 그러고 나면 다시 읽고 싶어지죠."},
{"지문": "예린이 종이를 접어 주머니에 넣는다. 맨 위 장만 손에 남긴다."},
{"누가": "resident_17", "글": "이걸로 할게요. 제일 조용한 이야기예요."}
]$q$, chr(13), '')::jsonb, '[{"kind": "item", "what": "goods", "id": "milk", "count": 1}]'::jsonb, '신예린이 길에서 읽던 것은 보내지 못한 답장이었다.'),
  ('sleepless_cow', 3, 'resident_17', '보리에게 신예린이 온다고 전하기', replace($q$[
{"지문": "예린이 데운 우유를 두 손으로 감싸고 천천히 마신다. 김이 얼굴을 잠깐 가린다."},
{"누가": "resident_17", "글": "아, 아. …네. 이제 나오네요."},
{"누가": "resident_17", "글": "조금 떨려요. 마이크 앞에서는 안 떠는데, 얼굴을 보고 읽는 건 오랜만이에요."},
{"고르기": [{"글": "소 얼굴인데요.", "답": [{"누가": "resident_17", "표정": "웃음", "글": "그래서 더 그렇죠. 지루하면 바로 일어날 테니까요."}]}, {"글": "옆에 있을게요.", "답": [{"누가": "resident_17", "글": "그럼 됐어요. 한 명만 있어도 목소리가 달라지죠."}]}]},
{"누가": "resident_17", "글": "먼저 가 있어요. 저는 하나 씨한테 들렀다 갈게요. 그 사람도 요즘 잠이 얕대요."},
{"지문": "예린이 종이를 펴고 첫 줄을 소리 없이 읽는다."},
{"누가": "resident_17", "글": "문을 조금만 열어 두라고 전해 줘요. 걸어오면서부터 읽을게요."}
]$q$, chr(13), '')::jsonb, '[{"kind": "talk", "to": "rancher"}]'::jsonb, '신예린이 우유를 마시고 답장 한 장을 골랐다.'),
  ('sleepless_cow', 4, 'rancher', '', replace($q$[
{"지문": "축사 안쪽에 등불 하나만 켜져 있다. 누렁이는 서 있고, 하나는 벌써 건초에 기대앉았다."},
{"누가": "resident_17", "글": "'잘 지내고 있나요. 여기는 해가 일찍 져요. 문은 잠그지 않고 둡니다.'"},
{"지문": "누렁이의 귀가 천천히 내려간다."},
{"누가": "resident_17", "글": "'늦어도 괜찮으니, 불빛을 보고 와요.'"},
{"지문": "누렁이가 앞다리를 접고 엎드린다. 긴 숨소리가 축사를 채운다."},
{"누가": "rancher", "글": "…잔다."},
{"고르기": [{"글": "하나 씨도 자는데요.", "답": [{"누가": "resident_17", "글": "그러네요. 영화는 끝까지 보는 사람인데, 이건 못 들었네요."}]}, {"글": "누구한테 쓴 거예요?", "답": [{"누가": "resident_17", "글": "작년 이맘때 사연을 보낸 사람이요. 답이 많이 늦었죠."}]}]},
{"누가": "rancher", "글": "같이 지내던 소가 하나 있었어. 지난주에 풀 좋은 데로 보냈거든. 누렁이는 그 애를 기다린 거네."},
{"누가": "rancher", "글": "문 앞에 등을 하나 걸어 둬야겠다. 밖에서도 보이게."},
{"누가": "resident_17", "글": "내일도 이 길로 걸을게요. 읽을 답장이 아직 많이 남았어요."}
]$q$, chr(13), '')::jsonb, '[]'::jsonb, '신예린의 답장을 듣고 누렁이가 잠들었다. 주하나도 함께 잠들었다.'),
  ('duck_boat', 1, 'rancher', '뱃사공의 말 듣기', replace($q$[
{"지문": "보리가 연못가를 한 바퀴 돌고 온다. 지팡이의 종이 걸음마다 울린다."},
{"누가": "rancher", "글": "오리가 하나 모자라. 나흘째야. 종을 흔들면 제일 먼저 뛰어오던 애인데."},
{"누가": "resident_04", "글": "그 오리, 발목에 초록 실을 매고 있습니까."},
{"누가": "rancher", "글": "맞아. 내가 맨 거야. 봤구나."},
{"누가": "resident_04", "글": "호숫가 나루에서 보았습니다. 사흘 내리 저보다 먼저 와 있더군요."},
{"누가": "resident_04", "글": "저는 한 마리도 못 잡았는데, 그 오리는 잘 먹고 있었습니다."},
{"고르기": [{"글": "나루에 가 볼게요.", "답": [{"누가": "rancher", "글": "부탁할게. 나는 남은 애들을 두고 멀리 못 가거든."}], "적기": "받기=예"}, {"글": "배고프면 오겠죠.", "답": [{"누가": "rancher", "글": "배는 안 고플 것 같아서 걱정이야."}], "적기": "받기=아니오", "다음": "끝"}]},
{"누가": "rancher", "글": "뱃사공한테 물어봐 줘. 그 물가 일은 그 사람이 다 알 거야."},
{"여기": "끝"}
]$q$, chr(13), '')::jsonb, '[{"kind": "talk", "to": "ferryman"}]'::jsonb, '목장의 오리 한 마리가 나흘째 안 보인다. 박정우가 호숫가 나루에서 보았다고 한다.'),
  ('duck_boat', 2, 'ferryman', '길가의 그냥 풀 다섯 개를 뱃사공에게', replace($q$[
{"지문": "나루에 배가 묶여 있다. 뱃사공은 배에 타지 않고 널에 걸터앉아 있다."},
{"누가": "ferryman", "글": "쉿, 목소리 낮추게. 손님이 타고 있거든."},
{"지문": "둥글게 감아 둔 밧줄 위에 오리가 앉아 있다. 발목에 초록 실이 보인다."},
{"누가": "ferryman", "글": "나흘 됐네. 알을 넷 품고 있지. 함부로 옮기면 안 품을까 봐 그냥 뒀네."},
{"고르기": [{"글": "나흘 동안 쉰 거예요?", "답": [{"누가": "ferryman", "글": "배가 하나뿐이니까. 물만 보고 있었지. 그것도 나쁘지 않더군."}]}, {"글": "오리가 쳐다보는데요.", "답": [{"누가": "ferryman", "표정": "웃음", "글": "내가 노를 들 때마다 저러지. 첫날에 내가 졌네."}]}]},
{"누가": "ferryman", "글": "다만 밤에는 밧줄이 차. 밑에 깔 풀이 있으면 좋겠는데, 여기는 온통 젖은 풀이지."},
{"누가": "ferryman", "글": "내가 자리를 비우면 고개를 빼고 찾더군. 그러니 구하러 갈 수도 없고."}
]$q$, chr(13), '')::jsonb, '[{"kind": "item", "what": "stash", "id": "roadside_grass", "count": 5}]'::jsonb, '오리는 뱃사공의 배에서 알을 품고 있었다. 뱃사공은 나흘째 배를 띄우지 않았다.'),
  ('duck_boat', 3, 'ferryman', '보리에게 오리 소식 전하기', replace($q$[
{"지문": "뱃사공이 신발을 벗고 배에 오른다. 오리가 보는 앞에서 풀을 조금씩 깐다."},
{"누가": "ferryman", "글": "봐, 이건 다 네 거네. 나는 발만 들여놨다 나갈 거고."},
{"지문": "오리가 풀을 부리로 당겨 제 쪽으로 모은다. 그러고는 눈을 감는다."},
{"누가": "ferryman", "표정": "웃음", "글": "허락받았군."},
{"누가": "resident_04", "글": "저는 낚싯대를 저쪽으로 옮기겠습니다. 줄이 이리로 오면 안 되니까요."},
{"고르기": [{"글": "배는 언제 띄워요?", "답": [{"누가": "ferryman", "글": "저 알들이 정하겠지. 나는 급한 약속이 없네."}]}, {"글": "보리가 걱정해요.", "답": [{"누가": "ferryman", "글": "그럴 거네. 나흘이면 별생각을 다 하지."}]}]},
{"누가": "ferryman", "글": "잘 있다고 전해 주게. 데려가도 되는데, 조금만 있다가 데려가면 좋겠다고도 해 주고."}
]$q$, chr(13), '')::jsonb, '[{"kind": "talk", "to": "rancher"}]'::jsonb, '오리가 풀을 제 쪽으로 끌어모았다. 뱃사공은 알이 깰 때까지 배를 세워 두기로 했다.'),
  ('duck_boat', 4, 'rancher', '', replace($q$[
{"지문": "이야기를 듣는 동안 보리는 지팡이의 종을 손으로 감싸 쥐고 있다. 소리가 나지 않는다."},
{"누가": "rancher", "글": "알을 품고 있었구나. 여기는 발소리가 많아서, 조용한 데를 찾아간 거야."},
{"누가": "rancher", "글": "그것도 모르고 종만 흔들었네."},
{"고르기": [{"글": "데려올 거예요?", "답": [{"누가": "rancher", "글": "아니. 제가 고른 집이잖아. 제 발로 돌아올 때까지 둘게."}]}, {"글": "뱃사공이 잘 돌봐요.", "답": [{"누가": "rancher", "표정": "웃음", "글": "배를 나흘이나 세워 뒀다며. 그런 사람이면 됐어."}]}]},
{"누가": "rancher", "글": "연못 뒤쪽을 비워 둬야겠다. 풀도 안 베고. 다음에는 멀리 안 가도 되게."},
{"지문": "보리가 지팡이에서 종을 떼어 울타리에 걸어 둔다."},
{"누가": "rancher", "글": "해 질 녘에 다녀올게. 새끼가 나오면 이름은 뱃사공더러 지으라고 해야지."},
{"누가": "rancher", "글": "내가 지으면 넷 다 노랑이거든."}
]$q$, chr(13), '')::jsonb, '[]'::jsonb, '보리는 오리가 고른 자리를 그대로 두기로 했다. 연못 뒤쪽에도 조용한 자리를 만든다.'),
  ('gnawed_branch', 1, 'orchardist', '뜯긴 가지를 보리에게', replace($q$[
{"지문": "다래가 끊어진 가지 끝을 들여다보고 있다. 농부아저씨는 그 옆에서 발자국을 본다."},
{"누가": "orchardist", "글": "붙인 지 열흘 된 가지예요. 열흘이요. 어제까지 눈이 세 개 나와 있었잖아요."},
{"누가": "coop", "글": "발굽이 둘로 갈라졌군요. 염소랍니다. 밤에 울타리를 넘었나 봅니다."},
{"누가": "orchardist", "글": "누구네 염소인지는 알아요. 이 근처에 염소 있는 집이 하나뿐이잖아요."},
{"누가": "coop", "글": "보리 씨도 아직 모르시겠군요."},
{"누가": "orchardist", "글": "지금 가면 화부터 낼 것 같아서요. 저, 말이 빠르잖아요. 못 주워 담는다고요."},
{"고르기": [{"글": "가지를 전해 줄게요.", "답": [{"누가": "orchardist", "글": "그럼 이것만 보여 줘요. 제가 뭐라고 했는지는 빼고요."}], "적기": "받기=예"}, {"글": "조금 있다 직접 가요.", "답": [{"누가": "orchardist", "글": "…그래요. 한 바퀴 돌고 다시 생각할게요."}], "적기": "받기=아니오", "다음": "끝"}]},
{"누가": "coop", "글": "화가 나신 중에도 뿌리부터 살피시더군요. 나무는 괜찮답니다."},
{"여기": "끝"}
]$q$, chr(13), '')::jsonb, '[{"kind": "carry", "name": "뜯긴 가지", "to": "rancher"}]'::jsonb, '접붙인 지 열흘 된 가지를 염소가 뜯었다. 다래는 화를 내게 될까 봐 보리에게 가지 못하고 있다.'),
  ('gnawed_branch', 2, 'rancher', '사과 두 개를 다래에게', replace($q$[
{"지문": "보리가 가지를 받아 들고 잇자국을 엄지로 더듬는다. 늙은 염소가 뒤에서 풀을 씹고 있다."},
{"누가": "rancher", "글": "우리 할매네. 왼쪽 아랫니가 하나 없거든. 울타리를 넘을 힘이 남은 줄은 몰랐어."},
{"누가": "rancher", "글": "나는 원래 한곳에 안 살았어. 애들을 데리고 풀을 따라 다녔지."},
{"누가": "rancher", "글": "그러다 할매가 여기서 주저앉았어. 더는 안 간다고. 그때 사과를 하나 준 사람이 있었어."},
{"누가": "rancher", "글": "할매가 그걸 먹고 일어나더라. 그래서 하루만 묵기로 했지. 그게 십 년이야."},
{"고르기": [{"글": "그 사람이 다래예요?", "답": [{"누가": "rancher", "표정": "웃음", "글": "응. 그때도 말이 빨랐어. 반은 못 알아들었는데, 사과는 달더라."}]}, {"글": "할매가 기억했나 봐요.", "답": [{"누가": "rancher", "글": "염소는 그래. 먹은 자리는 안 잊어버려. 나도 그렇고."}]}]},
{"누가": "rancher", "글": "빈손으로는 못 가겠다. 사과가 두 개 있으면 좋겠는데. 하나는 다래 거, 하나는 할매 거."},
{"누가": "rancher", "글": "먼저 전해 줘. 나는 할매 걸음에 맞춰서 갈게. 좀 걸려."}
]$q$, chr(13), '')::jsonb, '[{"kind": "item", "what": "goods", "id": "apple", "count": 2}]'::jsonb, '가지를 뜯은 것은 늙은 염소 할매였다. 십 년 전 할매를 일으킨 것도 다래의 사과였다.'),
  ('gnawed_branch', 3, 'orchardist', '', replace($q$[
{"지문": "다래가 사과 두 개를 나란히 놓고 본다. 길 쪽에서 느린 종소리가 들린다."},
{"누가": "orchardist", "글": "저 종소리요. 제가 세 걸음 갈 때 저기는 한 걸음이에요. 늘 답답했는데."},
{"누가": "rancher", "글": "미안해. 우리 할매가 그랬어."},
{"누가": "orchardist", "글": "알아요. …그때 그 사과, 제 나무에 처음 열린 거였어요. 셋 중에 하나였다고요."},
{"누가": "rancher", "글": "그건 몰랐네."},
{"누가": "orchardist", "글": "말을 안 했으니까요. 저도 지금 말해서 놀랐어요."},
{"고르기": [{"글": "사과가 두 개 있어요.", "답": [{"누가": "orchardist", "글": "하나는 할매 주고, 하나는 나눠요. 칼은 여기 있잖아요."}]}, {"글": "가지는 어떡해요?", "답": [{"누가": "orchardist", "글": "눈이 하나 남았어요. 다시 붙이면 돼요. 이번에는 할매 키보다 높은 데로요."}]}]},
{"지문": "할매가 사과를 천천히 씹는다. 다래가 쪼그려 앉아 그 입을 들여다본다."},
{"누가": "orchardist", "표정": "웃음", "글": "정말 왼쪽 하나가 없네요. 그런데 그렇게 깨끗하게 뜯었어요."}
]$q$, chr(13), '')::jsonb, '[]'::jsonb, '다래는 끊긴 가지를 다시 붙이기로 했다. 이번에는 할매의 키보다 높은 자리다.'),
  ('after_bloom', 1, 'orchardist', '꿀 한 병을 화가에게', replace($q$[
{"지문": "과수원에 이젤이 서 있다. 화가가 붓을 든 채 잎만 남은 가지를 올려다본다."},
{"누가": "painter", "글": "사흘을 앉아 있었는데, 오늘 오니 꽃이 없습니다."},
{"누가": "orchardist", "글": "사흘이면 지잖아요. 제가 첫날에 말했어요. 빨리 그리라고요. 두 번 말했어요."},
{"누가": "painter", "글": "들었습니다. 색을 다 보기 전에는 칠할 수가 없더군요."},
{"지문": "그림의 왼쪽 반에는 흰 꽃이 피어 있다. 오른쪽 반은 아직 종이다."},
{"누가": "orchardist", "글": "다음 꽃까지 기다릴 수는 없잖아요. 저는 못 기다린다고요. 반만 핀 그림을요."},
{"누가": "orchardist", "글": "꿀은 어때요. 이 꽃을 보고 간 게 벌이잖아요. 꿀에 그 며칠이 남아 있을 거예요."},
{"누가": "painter", "글": "꿀의 색이라. …생각해 본 적이 없습니다. 보고 싶군요."},
{"고르기": [{"글": "꿀을 가져다드릴게요.", "답": [{"누가": "orchardist", "글": "한 병이면 돼요. 저는 여기 있을게요. 따라가면 또 재촉할 것 같아서요."}], "적기": "받기=예"}, {"글": "반만 있어도 좋아요.", "답": [{"누가": "painter", "글": "그렇게 보아 주시니 고맙습니다. 저도 조금 더 보겠습니다."}], "적기": "받기=아니오", "다음": "끝"}]},
{"누가": "painter", "글": "저는 공원의 늘 앉던 자리로 돌아가 있겠습니다. 그림도 제가 안고 가지요."},
{"여기": "끝"}
]$q$, chr(13), '')::jsonb, '[{"kind": "item", "what": "goods", "id": "honey", "count": 1}]'::jsonb, '화가가 그리던 꽃이 반만 그린 채로 다 졌다. 다래는 벌통의 꿀을 떠올렸다.'),
  ('after_bloom', 2, 'painter', '마르지 않은 그림을 다래에게', replace($q$[
{"지문": "화가가 꿀 병을 해 쪽으로 든다. 강은채가 그 밑에서 종이에 비친 빛을 본다."},
{"누가": "resident_09", "글": "와, 여기 보세요! 종이에 노란 물이 고인 것 같아요. 가장자리는 분홍색이고요!"},
{"누가": "painter", "글": "분홍입니까. 저는 놓쳤습니다. …정말이군요. 꽃잎 안쪽이 이런 색이었습니다."},
{"고르기": [{"글": "꽃을 다시 그려요?", "답": [{"누가": "painter", "글": "아닙니다. 진 꽃을 핀 것처럼 그리고 싶지는 않군요. 지금 본 것을 그리겠습니다."}]}, {"글": "꿀은 먹어도 돼요?", "답": [{"누가": "resident_09", "표정": "웃음", "글": "저도 그 생각 했어요! 다 그리고 나서요. 색이 줄어들면 안 되잖아요."}]}]},
{"누가": "painter", "글": "오른쪽에는 이 빛을 두겠습니다. 벌이 지나간 뒤의 자리입니다."},
{"누가": "resident_09", "글": "그럼 벌은 제가 그려도 돼요? 아주 작게요. 한 마리만요."},
{"지문": "붓 두 자루가 움직인다. 한참 동안 아무도 말을 하지 않는다."},
{"누가": "painter", "글": "됐습니다. 아직 마르지 않았으니 눕혀서 들어 주십시오. 기다리는 분께 먼저 보이고 싶군요."}
]$q$, chr(13), '')::jsonb, '[{"kind": "carry", "name": "마르지 않은 그림", "to": "orchardist"}]'::jsonb, '강은채와 화가가 꿀을 빛에 비춰 보았다. 그림의 오른쪽 반이 채워졌다.'),
  ('after_bloom', 3, 'orchardist', '', replace($q$[
{"지문": "다래가 그림을 받아 헛간 벽에 기대 놓는다. 그러고는 한동안 아무 말이 없다."},
{"누가": "orchardist", "글": "…이 색이었네요."},
{"고르기": [{"글": "마음에 안 들어요?", "답": [{"누가": "orchardist", "글": "아니요. 말이 안 나와서요. 저 이런 적 거의 없잖아요."}]}, {"글": "벌은 은채 씨가 그렸어요.", "답": [{"누가": "orchardist", "글": "여기 있네요. 다리까지 그렸잖아요. 이 벌, 바쁜 얼굴이에요."}]}]},
{"누가": "orchardist", "글": "저는 꽃이 지면 바로 열매만 봤어요. 꽃은 날짜로만 알고요."},
{"누가": "orchardist", "글": "사흘 동안 제 머리 위에 이런 게 있었던 거예요."},
{"지문": "다래가 과일 상자를 끌어와 그림 앞에 앉는다. 공책은 펴지 않는다."},
{"누가": "orchardist", "글": "조금만 더 볼게요. 가위는 거기 둬요. 오늘은 네 바퀴 안 돌아도 돼요."}
]$q$, chr(13), '')::jsonb, '[]'::jsonb, '반은 꽃이고 반은 빛인 그림이 과일 헛간에 놓였다.'),
  ('slow_persimmon', 1, 'orchardist', '쉼터 어르신의 말 듣기', replace($q$[
{"지문": "다래가 쪽지 한 장을 앞뒤로 뒤집어 본다. 집배원이 땀을 닦으며 웃고 있다."},
{"누가": "orchardist", "글": "'제일 늦게 열리는 나무로 부탁하네.' 잘못 적으신 거예요. 다들 제일 빠른 걸 찾잖아요."},
{"누가": "postman", "글": "저도 여쭤봤습니다. 맞게 적었다고 하시네요."},
{"누가": "orchardist", "글": "늦는 건 감이에요. 그런데 그걸 왜요. 저라면 하루도 못 참는다고요."},
{"누가": "postman", "글": "까닭은 안 적으셨습니다. 쉼터 어르신은 늘 한 줄만 쓰십니다."},
{"고르기": [{"글": "제가 여쭤볼게요.", "답": [{"누가": "orchardist", "글": "정말요? 저 이거 모르면 오늘 못 자요. 감나무는 골라 놓을게요."}], "적기": "받기=예"}, {"글": "그냥 보내 드려요.", "답": [{"누가": "orchardist", "글": "까닭을 모르는데 어떻게 골라요. 조금 더 생각해 볼게요."}], "적기": "받기=아니오", "다음": "끝"}]},
{"누가": "postman", "글": "쉼터는 주택가 꼭대기입니다. 늘 같은 자리에 앉아 계십니다."},
{"여기": "끝"}
]$q$, chr(13), '')::jsonb, '[{"kind": "talk", "to": "elder"}]'::jsonb, '쉼터 어르신이 제일 늦게 열리는 나무를 부탁하는 쪽지를 보냈다.'),
  ('slow_persimmon', 2, 'elder', '다래에게 까닭 전하기', replace($q$[
{"지문": "어르신이 의자 끝으로 옮겨 앉아 자리를 내준다. 발치에 볕이 가득하다."},
{"누가": "elder", "글": "쪽지가 이상했나 보구먼. 허허, 제대로 썼지요."},
{"누가": "elder", "글": "여기는 볕이 좋은데 그늘이 없지요. 여름에는 다들 금방 일어나는구먼."},
{"고르기": [{"글": "빨리 크는 나무도 있어요.", "답": [{"누가": "elder", "글": "그렇지요. 그런데 빨리 크면 내가 자꾸 바라게 되는구먼. 언제 열리나 하고."}]}, {"글": "감을 좋아하세요?", "답": [{"누가": "elder", "글": "좋아하지요. 그런데 내 몫은 아니어도 괜찮네. 누가 먹든 단 건 달지요."}]}]},
{"누가": "elder", "글": "늦는 나무는 급할 것이 없지요. 나도 그렇고. 같이 앉아 있기 좋겠구먼."},
{"누가": "elder", "글": "그늘은 나중에 오는 사람이 쓰는 거지요. 그 사람이 누군지 생각하면 하루가 금방 간다네."},
{"지문": "어르신이 비어 있는 볕 자리를 손으로 가리킨다. 의자 둘은 들어갈 만하다."},
{"누가": "elder", "글": "그 젊은 양반한테 전해 주게. 굽게 자란 것도 괜찮다고."}
]$q$, chr(13), '')::jsonb, '[{"kind": "talk", "to": "orchardist"}]'::jsonb, '어르신은 쉼터에 그늘을 하나 남기고 싶어 한다. 나중에 앉을 사람의 자리다.'),
  ('slow_persimmon', 3, 'orchardist', '어린 감나무를 쉼터 어르신에게', replace($q$[
{"지문": "다래가 이야기를 끝까지 듣는다. 한 번도 끼어들지 않는다."},
{"누가": "orchardist", "글": "…그런 까닭이었어요."},
{"누가": "orchardist", "글": "저는 나무를 심으면 제일 먼저 날짜부터 세요. 며칠 남았나. 남은 날만 셌다고요."},
{"지문": "다래가 헛간 뒤에서 화분 하나를 안고 나온다. 줄기가 옆으로 한 번 굽은 감나무다."},
{"누가": "orchardist", "글": "이거예요. 사 년째 아무도 안 고른 나무요. 굽어서요. 그런데 가지는 옆으로 제일 넓게 뻗어요."},
{"고르기": [{"글": "그늘이 넓겠네요.", "답": [{"누가": "orchardist", "표정": "웃음", "글": "그렇죠. 저도 지금 알았어요. 여태 굽은 것만 봤잖아요."}]}, {"글": "정든 나무 아니에요?", "답": [{"누가": "orchardist", "글": "정들었죠. 그러니까 좋은 데로 보내야죠. 볕 좋고 말 걸어 주는 사람 있는 데로요."}]}]},
{"누가": "orchardist", "글": "먼저 가져가 줘요. 저는 흙을 챙겨서 뛰어갈게요. 아니, 걸어갈게요. 오늘은요."}
]$q$, chr(13), '')::jsonb, '[{"kind": "carry", "name": "어린 감나무", "to": "elder"}]'::jsonb, '다래가 헛간 뒤에서 자라던 감나무 한 그루를 골랐다.'),
  ('slow_persimmon', 4, 'elder', '', replace($q$[
{"지문": "화분이 의자 옆에 놓인다. 어르신이 굽은 줄기를 손등으로 쓸어 본다."},
{"누가": "elder", "글": "나하고 허리가 비슷하구먼. 잘 왔네."},
{"누가": "orchardist", "글": "땅에는 날이 풀리면 옮겨요. 그때까지는 화분째 두고요. 제가 와서 할게요. 날짜는…"},
{"지문": "다래가 공책을 펴다가 도로 덮는다."},
{"누가": "orchardist", "글": "날짜는 안 정할게요. 따뜻해지면 올게요."},
{"누가": "elder", "표정": "웃음", "글": "그게 좋구먼. 따뜻한 날은 앉아 있으면 저절로 알지요."},
{"고르기": [{"글": "첫 감은 누가 먹어요?", "답": [{"누가": "elder", "글": "그날 제일 먼저 여기 앉은 사람이지요. 나는 그 옆에서 구경하겠네."}]}, {"글": "저도 자주 올게요.", "답": [{"누가": "elder", "글": "그러게. 그늘은 아직 손바닥만 하지만, 볕은 셋이 앉아도 남지요."}]}]},
{"누가": "orchardist", "글": "저도 잠깐 앉을래요. 오 분만요. …아니, 그냥 앉을래요."}
]$q$, chr(13), '')::jsonb, '[]'::jsonb, '굽은 감나무가 쉼터 어르신의 곁으로 갔다. 아직은 화분째다.')
on conflict (quest_id, seq) do update set who = excluded.who, title = excluded.title, scene = excluded.scene, goals = excluded.goals, story = excluded.story;

insert into public.content_quest_rewards (quest_id, kind, id, count) values
  ('empty_basket', 'affinity', 'rancher', 2),
  ('empty_basket', 'affinity', 'postman', 2),
  ('empty_basket', 'affinity', 'laundrykeeper', 2),
  ('empty_basket', 'food', 'corn_soup', 1),
  ('empty_basket', 'potion', 'potion_small', 1),
  ('sleepless_cow', 'affinity', 'rancher', 2),
  ('sleepless_cow', 'affinity', 'resident_21', 2),
  ('sleepless_cow', 'affinity', 'resident_17', 2),
  ('sleepless_cow', 'food', 'potato_soup', 1),
  ('sleepless_cow', 'potion', 'potion_small', 1),
  ('duck_boat', 'affinity', 'rancher', 2),
  ('duck_boat', 'affinity', 'resident_04', 2),
  ('duck_boat', 'affinity', 'ferryman', 2),
  ('duck_boat', 'food', 'fish_skewer', 1),
  ('duck_boat', 'seed', 'carrot', 3),
  ('gnawed_branch', 'affinity', 'orchardist', 2),
  ('gnawed_branch', 'affinity', 'coop', 2),
  ('gnawed_branch', 'affinity', 'rancher', 2),
  ('gnawed_branch', 'seed', 'tomato', 2),
  ('gnawed_branch', 'potion', 'potion_small', 1),
  ('after_bloom', 'affinity', 'orchardist', 2),
  ('after_bloom', 'affinity', 'painter', 2),
  ('after_bloom', 'affinity', 'resident_09', 2),
  ('after_bloom', 'food', 'veggie_salad', 1),
  ('after_bloom', 'seed', 'corn', 2),
  ('slow_persimmon', 'affinity', 'orchardist', 2),
  ('slow_persimmon', 'affinity', 'postman', 2),
  ('slow_persimmon', 'affinity', 'elder', 2),
  ('slow_persimmon', 'food', 'clear_fish_soup', 1),
  ('slow_persimmon', 'potion', 'potion_small', 2)
on conflict (quest_id, kind, id) do update set count = excluded.count;
commit;
