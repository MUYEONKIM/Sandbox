-- 목장과 과수원의 첫날과 바뀐 자리. 장면 번호와 이미 본 기록은 그대로 둔다.
begin;
set local lock_timeout='3s';
update public.content_npcs set place=case id when 'rancher' then '마을 목장' else '마을 과수원' end
 where id in ('rancher','orchardist');

update public.content_moment_scenes set scene='[
 {"지문":"보리가 살찐 암탉 한 마리를 안고 온다. 닭이 보리의 팔 위에서 발을 바꿔 딛는다."},
 {"글":"잠깐 안아 볼래? 날개 밑에 손을 넣어 봐.","누가":"rancher"},
 {"지문":"보리가 닭을 이쪽 품에 안겨 준다. 닭이 몸을 낮추고 가만히 앉는다."},
 {"고르기":[{"글":"따뜻하네요.","답":[{"글":"그치. 겨울엔 나도 한참 안고 있어.","누가":"rancher"}]},
            {"글":"제법 무거워요.","답":[{"글":"다 컸거든. 처음엔 내 손바닥에 쏙 들어왔는데.","누가":"rancher","표정":"웃음"}]}]},
 {"글":"이제 네 닭이야. 사료는 여기 챙겨 놨어.","누가":"rancher"},
 {"글":"빈 우리 중에 마음에 드는 데를 골라 봐. 내가 이름표를 달아 줄게.","누가":"rancher"}
]' where id='first_ranch';
update public.content_moment_scenes set scene='[
 {"지문":"다래가 뿌리를 천으로 감싼 어린 사과나무를 안고 온다."},
 {"글":"딱 맞춰 왔네요. 이 나무 좀 봐요. 여기 새잎이 또 났어요.","누가":"orchardist"},
 {"고르기":[{"글":"제가 심어도 돼요?","답":[{"글":"그 말을 기다렸어요. 아침부터요.","누가":"orchardist","표정":"웃음"}]},
            {"글":"나무는 처음이에요.","답":[{"글":"저는 첫 나무를 비스듬히 심었어요. 지금도 비스듬한데, 제일 많이 열려요.","누가":"orchardist"}]}]},
 {"지문":"다래가 사과나무 묘목과 거름 다섯 봉지를 건넨다. 천 사이로 젖은 흙냄새가 난다."},
 {"글":"첫 사과를 딸 때 소리가 참 좋아요. 그 소리는 제가 말로 못 옮기겠어요.","누가":"orchardist"},
 {"글":"자, 빈 땅 중에 어디가 좋아요? 직접 골라요. 저는 옆에서 잡아 줄게요.","누가":"orchardist"}
]' where id='first_orchard';
update public.content_moment_scenes set enabled=false where moment='graft';
update public.content_moment_scenes set scene=replace(replace(replace(scene::text,
 '풀밭 저쪽에서','우리 저쪽에서'),'풀밭 가장자리에','울타리 옆에'),'저는 이 며칠이 한 달 같았어요.','저는 기다리는 동안 한 달은 지난 것 같았어요.')::jsonb
 where id in ('grown_name','grown_cow','fruit_sound');

update public.content_quest_steps set
 scene=replace(replace(scene::text,'연못가를','우리 앞을'),'연못 뒤쪽을 비워 둬야겠다. 풀도 안 베고.','우리 안쪽을 비워 둬야겠다. 짚도 좀 깔고.')::jsonb,
 story=replace(story,'연못 뒤쪽에도','우리 안쪽에도')
 where quest_id='duck_boat' and seq in (1,4);
update public.content_quest_steps set
 scene=replace(replace(scene::text,'붙인 지 열흘 된 가지예요.','열흘 전에 나온 새 가지예요.'),
   '다시 붙이면 돼요. 이번에는 할매 키보다 높은 데로요.','거기서 또 자랄 거예요. 할매 키보다 높이요.')::jsonb,
 story=replace(replace(story,'접붙인 지 열흘 된 가지','열흘 전에 나온 새 가지'),
   '다래는 끊긴 가지를 다시 붙이기로 했다. 이번에는 할매의 키보다 높은 자리다.','끊긴 가지에 눈이 하나 남았다. 다래는 그 눈이 할매 키보다 높이 자라길 바란다.')
 where quest_id='gnawed_branch' and seq in (1,3);
update public.content_quest_steps set story=replace(story,'벌통의 꿀','가판대의 꿀') where quest_id='after_bloom' and seq=1;

update public.content_lines a set text=v.line from (values
 ('rancher.greet','왔네. 방금 짚을 새로 깔았어.'),
 ('rancher.acquaint','축사 문 여는 소리로 알았어. 살살 열더라.'),
 ('rancher.always.8','닭이 모이 쪼는 걸 보고 있으면 한나절이 가더라.'),
 ('rancher.spring','봄이면 문만 열어도 다들 코를 킁킁거려.'),
 ('rancher.summer','여름에는 물통을 몇 번이나 채우는지 몰라.'),
 ('rancher.talk_full.2','여기까지 하자. 나도 좀 쉬어야겠어.'),
 ('orchardist.dawn','새벽에 깼어요. 어제 심은 나무가 궁금해서요.'),
 ('orchardist.greet','어서 와요. 오늘은 이쪽 밭에 볕이 잘 들어요.')
) v(id,line) where a.id=v.id;
update public.content_npc_cards set persona=replace(persona,'농장 동쪽 목장','마을 목장'),
 stage0=replace(stage0,'풀밭 이야기','축사 이야기'),
 special_rules=replace(special_rules,'풀밭, 낮은 울타리, 연못, 풍차, 건초 더미, 큰 축사, 돼지 진흙 자리, 사과나무','큰 축사, 낮은 울타리, 건초 더미, 여물통, 물통')
 where npc_id='rancher';
update public.content_npc_cards set persona=replace(replace(persona,'농장 서쪽 과수원','마을 과수원'),'가위와 접붙이기 칼을','가위를'),
 special_rules=replace(replace(special_rules,'세 단으로 된 밭, 과일 헛간, 사과즙 짜는 나무 틀, 과일 수레, 우물, 나무 그네, 줄등, 바람개비, 벌통',
   '울타리를 두른 밭, 과일 헛간, 나무 그네, 가판대'),'접붙이는 데 드는 것, ','')
 where npc_id='orchardist';
commit;
