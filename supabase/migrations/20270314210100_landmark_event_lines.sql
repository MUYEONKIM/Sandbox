-- 랜드마크 사건의 글은 누른 뒤에 뜬다: 푸는 법처럼 읽히던 장치 글(4번)과 무엇이 움직였는지 빠진 글을 일어난 일로 고친다.
begin;
update public.content_landmark_events c
set events=n.events
from (
  select l.place, jsonb_agg(case when w.words is null then x.e else jsonb_set(x.e,'{1}',to_jsonb(w.words)) end order by x.i) as events
  from public.content_landmark_events l
  cross join lateral jsonb_array_elements(l.events) with ordinality x(e,i)
  left join (values
    ('hill',4,'양들이 모두 건너가고 우리의 문이 열린다.'),
    ('wind',4,'두 접시가 나란해지고 곡물통이 열린다.'),
    ('tree',4,'물길이 이어지고 씨방이 터진다.'),
    ('maple',4,'잎이 그림자에 꼭 맞고 압화틀이 들린다.'),
    ('mush',4,'포자가 지나간 자리를 따라 밑동에 길이 난다.'),
    ('lake',4,'찌가 가라앉고 통발이 열린다.'),
    ('cape',4,'거울에 비친 불빛이 벽을 지나고 덧문이 열린다.'),
    ('cliff',4,'승강기가 수평을 찾고 다락문이 내려온다.'),
    ('mist',4,'성에 너머로 산 능선이 드러나고 환기창이 열린다.'),
    ('geode',4,'두 울림이 겹치고 공명함이 열린다.'),
    ('white',4,'물이 낮은 홈으로 흐르고 석문이 내려간다.'),
    ('pagoda',4,'마지막 종소리가 멎고 꼭대기 함이 열린다.'),
    ('sky',4,'별과 구멍의 그림자가 포개지고 서랍이 나온다.'),
    ('buried',4,'우물추가 내려가고 맞은편 돌뚜껑이 올라간다.'),
    ('bone',4,'바람 소리가 멎고 뼈가 갈라진다.'),
    ('old',4,'흙 아래에서 손금이 드러나고 벽감이 열린다.'),
    ('wreck',4,'물결이 빠지고 선창의 걸쇠가 풀린다.'),
    ('coral',4,'조개들이 차례로 입을 열고 진주함이 벌어진다.'),
    ('train',4,'발판이 차례로 눌리고 연결문이 열린다.'),
    ('ice',4,'따뜻해졌다 식은 결빙석에 틈이 난다.'),
    ('snow',4,'눈 위의 발자국이 모두 이어지고 짐함이 열린다.'),
    ('volcano',4,'압력계의 바늘이 멈추고 배기구가 열린다.'),
    ('tea',4,'물레가 돌고 빗장이 들린다.'),
    ('castle',4,'방패 그림자가 문장에 포개지고 벽장이 열린다.'),
    ('hill',3,'담요에서 마른 풀이 떨어진다.'),
    ('wind',2,'체 위에 껍질만 남는다.'),
    ('wind',3,'자루가 기울며 낟알이 쏟아진다.'),
    ('mush',1,'버섯갓이 통통 튄다.'),
    ('mist',14,'길 잃은 산새에게 종을 친다.'),
    ('geode',14,'깨진 결정의 짝을 찾아 준다.'),
    ('white',3,'휘장이 들리며 빛기둥이 내려온다.'),
    ('pagoda',2,'발이 걷히며 대숲이 비친다.'),
    ('buried',1,'모래가 가늘게 떨어진다.'),
    ('buried',3,'항아리에서 마른 씨앗이 나온다.'),
    ('bone',3,'턱뼈가 들렸다가 둔탁하게 닫힌다.'),
    ('old',1,'돌가루가 결을 따라 떨어진다.'),
    ('wreck',1,'해먹이 배와 엇갈려 흔들린다.'),
    ('wreck',3,'등불이 켜지고 물결이 벽에 어른거린다.'),
    ('coral',1,'창밖으로 먼 배의 깃발이 흔들린다.'),
    ('coral',14,'빨랫줄에 걸린 편지를 걷는다.'),
    ('ice',3,'입김이 닦인 자리에 비늘이 보인다.'),
    ('snow',1,'장화에서 떨어진 눈이 작은 더미로 쌓인다.'),
    ('tea',1,'물이 끓어 뚜껑이 들썩인다.'),
    ('tea',3,'물레방아가 돌면서 대통에 물을 붓는다.'),
    ('castle',5,'긴 식탁 위의 창살 그림자가 짧아진다.')
  ) w(place,event,words) on w.place=l.place and w.event=x.i-1
  group by l.place
) n
where n.place=c.place and n.events is distinct from c.events;
commit;
