-- 지역 동료의 처음 네 기술. 두 스위치가 모두 켜진 뒤 출발한 판에만 더한다.
insert into public.content_settings(key,value,min_value,max_value,enabled,note)
values ('run.more_forks',0,0,1,true,'원정 새 판의 지역 동료 기술 갈래')
on conflict (key) do nothing;

update public.content_hero_moves m set forks=v.forks
from (values
 ('shepherd_1','[{"id":"shepherd_1_a","name":"갈고리","text":"적을 걸어 양 떼 앞으로 끌어낸다","patch":{"dmg":10,"summon":3},"fine":{"summon":5},"sign":"별"},{"id":"shepherd_1_b","name":"울타리","text":"울타리처럼 막고 서서 틈을 찌른다","patch":{"mark":1,"shield":6},"fine":{"dmg":12},"sign":"칼"}]'::jsonb),
 ('shepherd_2','[{"id":"shepherd_2_a","name":"몰이개","text":"양 떼를 몰며 덤비는 적을 문다","patch":{"counter":5,"summon":10},"fine":{"counter":9},"sign":"칼"},{"id":"shepherd_2_b","name":"양털 외투","text":"양들이 앞에 선 내 몸을 감싼다","patch":{"shield":6},"fine":{"shield":10},"sign":"방패"}]'::jsonb),
 ('shepherd_3','[{"id":"shepherd_3_a","name":"건초 더미","text":"대신 맞으며 양을 불러낸다","patch":{"summon":3,"shield":11},"fine":{"shield":17},"sign":"별"},{"id":"shepherd_3_b","name":"통나무","text":"대신 막아 일행의 다음 타격을 돕는다","patch":{"to":"allies","shield":4,"boost":1},"fine":{"shield":6},"sign":"방패"}]'::jsonb),
 ('shepherd_4','[{"id":"shepherd_4_a","name":"들이받기","text":"양 떼가 흩어져 적마다 들이받는다","patch":{"to":"foes","dmg":10,"brk":1},"fine":{"dmg":14},"sign":"바람"},{"id":"shepherd_4_b","name":"방울끈","text":"앞장서서 받은 뒤 양을 불러들인다","patch":{"summon":4,"dmg":15},"fine":{"summon":7},"sign":"별"}]'::jsonb),
 ('trapper_1','[{"id":"trapper_1_a","name":"올무","text":"올가미로 적의 손을 늦춘다","patch":{"delay":1,"dmg":9},"fine":{"dmg":13},"sign":"시계"},{"id":"trapper_1_b","name":"집게턱","text":"톱니로 물어 적의 힘을 뺀다","patch":{"weak":1,"brk":2,"dmg":6},"fine":{"dmg":10},"sign":"칼"}]'::jsonb),
 ('trapper_2','[{"id":"trapper_2_a","name":"밧줄 그물","text":"발밑 그물이 여러 적을 붙든다","patch":{"to":"foes","cost":3,"dmg":12},"fine":{"dmg":17},"sign":"시계"},{"id":"trapper_2_b","name":"쐐기못","text":"발을 붙들고 다음 일격을 벼른다","patch":{"boost":3,"dmg":11},"fine":{"dmg":17},"sign":"별"}]'::jsonb),
 ('trapper_3','[{"id":"trapper_3_a","name":"감은 끈","text":"끈을 풀어 모두의 상처를 동여맨다","patch":{"shield":2,"heal":4},"fine":{"heal":6},"sign":"하트"},{"id":"trapper_3_b","name":"낚아채기","text":"풀어낸 줄로 적을 묶고 숨을 돌린다","patch":{"to":"foe","dmg":3,"delay":1,"heal":5},"fine":{"heal":9},"sign":"시계"}]'::jsonb),
 ('trapper_4','[{"id":"trapper_4_a","name":"쇠사슬","text":"사슬을 두 번 당겨 자세를 무너뜨린다","patch":{"hits":2,"dmg":11,"brk":2},"fine":{"dmg":15},"sign":"칼"},{"id":"trapper_4_b","name":"갈퀴발","text":"적의 팔을 걸어 힘을 빼고 손을 늦춘다","patch":{"delay":1,"weak":1,"brk":0,"dmg":12},"fine":{"dmg":18},"sign":"시계"}]'::jsonb),
 ('lamplighter_1','[{"id":"lamplighter_1_a","name":"기름종이","text":"불씨를 싸서 적들 사이에 터뜨린다","patch":{"to":"foes","burn":2,"dmg":4},"fine":{"burn":4},"sign":"불"},{"id":"lamplighter_1_b","name":"부싯돌","text":"불붙은 자리에 돌을 한 번 더 친다","patch":{"hits":2,"dmg":3,"vs_burn":1},"fine":{"dmg":4},"sign":"칼"}]'::jsonb),
 ('lamplighter_2','[{"id":"lamplighter_2_a","name":"초롱 행렬","text":"한 줄로 든 불빛에 모두 힘을 얻는다","patch":{"boost":1},"fine":{"shield":8},"sign":"별"},{"id":"lamplighter_2_b","name":"기름병","text":"내 상처를 덥히고 적진에 불을 놓는다","patch":{"to":"foes","dmg":8,"burn":4},"fine":{"dmg":12},"sign":"불"}]'::jsonb),
 ('lamplighter_3','[{"id":"lamplighter_3_a","name":"화롯가","text":"불가에 모인 일행의 몸을 녹인다","patch":{"to":"allies","heal":4,"shield":3},"fine":{"heal":6},"sign":"하트"},{"id":"lamplighter_3_b","name":"손난로","text":"동료의 손을 덥혀 다음 타격을 돕는다","patch":{"boost":4,"heal":8},"fine":{"heal":13},"sign":"별"}]'::jsonb),
 ('lamplighter_4','[{"id":"lamplighter_4_a","name":"불쏘시개","text":"푸른 불이 적에게 옮겨붙는다","patch":{"burn":4,"dmg":16},"fine":{"burn":6},"sign":"불"},{"id":"lamplighter_4_b","name":"등잔 심지","text":"타는 적을 쳐 내 체온을 되찾는다","patch":{"drain":30,"vs_burn":11},"fine":{"dmg":21},"sign":"물방울"}]'::jsonb),
 ('watcher_1','[{"id":"watcher_1_a","name":"세깃살","text":"화살 셋이 한곳에 꽂힌다","patch":{"hits":3},"fine":{"dmg":5},"sign":"칼"},{"id":"watcher_1_b","name":"신호살","text":"연달아 맞은 자리에 틈을 남긴다","patch":{"mark":1,"dmg":5},"fine":{"dmg":7},"sign":"별"}]'::jsonb),
 ('watcher_2','[{"id":"watcher_2_a","name":"화살 홈","text":"여섯 발을 쉬지 않고 퍼붓는다","patch":{"hits":6,"dmg":3},"fine":{"dmg":4},"sign":"바람"},{"id":"watcher_2_b","name":"갈고리살","text":"연사로 적의 기세를 꺾는다","patch":{"weak":1,"hits":3,"dmg":6},"fine":{"dmg":8},"sign":"칼"}]'::jsonb),
 ('watcher_3','[{"id":"watcher_3_a","name":"흉벽","text":"벽에 기대어 맞자마자 되쏜다","patch":{"counter":7,"boost":4},"fine":{"shield":13},"sign":"방패"},{"id":"watcher_3_b","name":"시위 걸기","text":"난간에 시위를 걸어 기력을 아낀다","patch":{"cost":0,"shield":9},"fine":{"boost":6},"sign":"바람"}]'::jsonb),
 ('watcher_4','[{"id":"watcher_4_a","name":"쌍촉","text":"빈틈에 화살 두 발을 박는다","patch":{"hits":2,"dmg":9},"fine":{"dmg":12},"sign":"칼"},{"id":"watcher_4_b","name":"횃불 화살","text":"틈을 벌린 화살이 불씨를 남긴다","patch":{"burn":4,"brk":2},"fine":{"dmg":20},"sign":"불"}]'::jsonb),
 ('mirrorkeeper_1','[{"id":"mirrorkeeper_1_a","name":"유리 조각","text":"흩어진 빛을 모아 한 적에게 되쏜다","patch":{"to":"foe","dmg":11,"counter":9},"fine":{"dmg":16},"sign":"칼"},{"id":"mirrorkeeper_1_b","name":"눈부심","text":"번쩍이는 빛에 적들이 힘을 잃는다","patch":{"weak":1,"dmg":5},"fine":{"dmg":8},"sign":"별"}]'::jsonb),
 ('mirrorkeeper_2','[{"id":"mirrorkeeper_2_a","name":"은박","text":"비친 일격을 돌려주며 몸을 추스른다","patch":{"counter":11,"heal":4},"fine":{"counter":17},"sign":"하트"},{"id":"mirrorkeeper_2_b","name":"맞거울","text":"앞을 막아선 거울에서 일격이 튄다","patch":{"cover":1,"counter":16,"shield":8},"fine":{"shield":13},"sign":"방패"}]'::jsonb),
 ('mirrorkeeper_3','[{"id":"mirrorkeeper_3_a","name":"거울테","text":"테로 적을 두드리고 반격을 기다린다","patch":{"to":"foe","dmg":6,"shield":5},"fine":{"counter":13},"sign":"칼"},{"id":"mirrorkeeper_3_b","name":"닦는 천","text":"거울을 닦아 되칠 힘을 모은다","patch":{"boost":4,"counter":10},"fine":{"counter":16},"sign":"별"}]'::jsonb),
 ('mirrorkeeper_4','[{"id":"mirrorkeeper_4_a","name":"튀는 빛","text":"거울마다 빛이 두 번 튄다","patch":{"hits":2,"dmg":5},"fine":{"dmg":7},"sign":"바람"},{"id":"mirrorkeeper_4_b","name":"빛받이","text":"적들의 틈을 비추고 공격을 되받는다","patch":{"counter":7,"dmg":9},"fine":{"counter":12},"sign":"방패"}]'::jsonb),
 ('rosekeeper_1','[{"id":"rosekeeper_1_a","name":"줄가시","text":"가시가 스친 자리에 틈이 벌어진다","patch":{"dmg":10,"mark":1},"fine":{"dmg":15},"sign":"칼"},{"id":"rosekeeper_1_b","name":"찔레 울타리","text":"찌른 뒤 다가오는 적도 가시에 걸린다","patch":{"counter":6,"brk":1},"fine":{"counter":11},"sign":"방패"}]'::jsonb),
 ('rosekeeper_2','[{"id":"rosekeeper_2_a","name":"꽃물","text":"꽃물을 한 사람에게 먹여 힘을 돋운다","patch":{"to":"ally","heal":11,"boost":5},"fine":{"heal":16},"sign":"하트"},{"id":"rosekeeper_2_b","name":"장미 향","text":"향을 들이마신 일행이 기운을 차린다","patch":{"energy":1,"heal":5},"fine":{"heal":7},"sign":"바람"}]'::jsonb),
 ('rosekeeper_3','[{"id":"rosekeeper_3_a","name":"잎맥","text":"잎맥을 타고 동료에게 힘이 흐른다","patch":{"boost":4,"shield":9},"fine":{"shield":15},"sign":"별"},{"id":"rosekeeper_3_b","name":"가시 덩굴","text":"잎을 내밀고 대신 맞아 되찌른다","patch":{"to":"self","cover":1,"counter":6,"shield":9},"fine":{"counter":11},"sign":"방패"}]'::jsonb),
 ('rosekeeper_4','[{"id":"rosekeeper_4_a","name":"전정가위","text":"가위를 물려 적의 자세를 꺾는다","patch":{"brk":2,"dmg":18},"fine":{"dmg":25},"sign":"칼"},{"id":"rosekeeper_4_b","name":"꺾꽂이","text":"잘라 낸 가지에서 내 상처가 아문다","patch":{"heal":7,"dmg":17},"fine":{"heal":12},"sign":"하트"}]'::jsonb),
 ('ringsmith_1','[{"id":"ringsmith_1_a","name":"멈춤쇠","text":"맞물린 톱니가 적의 손을 붙든다","patch":{"delay":1,"cost":1,"dmg":6},"fine":{"dmg":10},"sign":"시계"},{"id":"ringsmith_1_b","name":"쇳조각","text":"튄 쇳조각이 적의 틈을 드러낸다","patch":{"mark":1,"brk":1},"fine":{"dmg":9},"sign":"칼"}]'::jsonb),
 ('ringsmith_2','[{"id":"ringsmith_2_a","name":"태엽","text":"감긴 태엽이 풀려 동료를 감싼다","patch":{"shield":4,"boost":4},"fine":{"shield":8},"sign":"방패"},{"id":"ringsmith_2_b","name":"맞물림","text":"일행이 차례로 다음 타격을 준비한다","patch":{"to":"allies","boost":2},"fine":{"boost":3},"sign":"별"}]'::jsonb),
 ('ringsmith_3','[{"id":"ringsmith_3_a","name":"조임쇠","text":"나사를 죄며 적을 붙잡고 몸을 가린다","patch":{"to":"foe","delay":1,"dmg":4,"shield":7},"fine":{"shield":12},"sign":"시계"},{"id":"ringsmith_3_b","name":"쇠테","text":"덧댄 쇠테가 동료의 상처를 눌러 준다","patch":{"heal":5,"shield":12},"fine":{"heal":9},"sign":"하트"}]'::jsonb),
 ('ringsmith_4','[{"id":"ringsmith_4_a","name":"겹톱니","text":"손을 늦춘 적에게 한 번 더 걸린다","patch":{"hits":2,"dmg":8},"fine":{"dmg":11},"sign":"칼"},{"id":"ringsmith_4_b","name":"걸쇠","text":"적을 붙잡은 뒤 기력을 돌려받는다","patch":{"energy":1,"dmg":14},"fine":{"dmg":20},"sign":"시계"}]'::jsonb),
 ('duneguide_1','[{"id":"duneguide_1_a","name":"사막 뱀","text":"휘어진 막대로 적의 발을 묶는다","patch":{"delay":1,"shield":4},"fine":{"dmg":11},"sign":"시계"},{"id":"duneguide_1_b","name":"이정표","text":"막대를 꽂아 동료가 칠 곳을 짚는다","patch":{"mark":1,"boost":4,"dmg":8},"fine":{"dmg":12},"sign":"별"}]'::jsonb),
 ('duneguide_2','[{"id":"duneguide_2_a","name":"바람막이","text":"천을 둘러 날아오는 공격을 받는다","patch":{"cover":1,"shield":3},"fine":{"shield":6},"sign":"방패"},{"id":"duneguide_2_b","name":"물주머니","text":"한 사람에게 물을 건네 기운을 돋운다","patch":{"to":"ally","heal":9,"energy":1},"fine":{"heal":14},"sign":"물방울"}]'::jsonb),
 ('duneguide_3','[{"id":"duneguide_3_a","name":"차양끈","text":"줄을 걸어 적을 늦추고 그늘에 숨는다","patch":{"to":"foe","dmg":4,"delay":1,"shield":5},"fine":{"heal":10},"sign":"시계"},{"id":"duneguide_3_b","name":"오아시스","text":"그늘에 모인 동료들 상처가 아문다","patch":{"to":"allies","heal":4,"shield":4},"fine":{"shield":6},"sign":"하트"}]'::jsonb),
 ('duneguide_4','[{"id":"duneguide_4_a","name":"흐르는 모래","text":"적들이 모래에 빠져 손이 늦어진다","patch":{"to":"foes","cost":3,"dmg":20},"fine":{"dmg":25},"sign":"시계"},{"id":"duneguide_4_b","name":"바람 능선","text":"발이 묶인 적의 빈틈을 드러낸다","patch":{"mark":1,"dmg":11},"fine":{"dmg":18},"sign":"별"}]'::jsonb),
 ('cavepainter_1','[{"id":"cavepainter_1_a","name":"밑그림","text":"동료가 친 자리를 숯으로 따라 긋는다","patch":{"trace":25,"dmg":7},"fine":{"dmg":11},"sign":"별"},{"id":"cavepainter_1_b","name":"손자국","text":"검댕 묻은 손으로 적들에게 틈을 남긴다","patch":{"to":"foes","dmg":4,"brk":1},"fine":{"dmg":7},"sign":"바람"}]'::jsonb),
 ('cavepainter_2','[{"id":"cavepainter_2_a","name":"돌가루","text":"앞선 동료의 자취가 불티로 번진다","patch":{"trace":45,"burn":2},"fine":{"dmg":10},"sign":"불"},{"id":"cavepainter_2_b","name":"겹선","text":"앞사람의 자취를 따라 두 번 벤다","patch":{"trace":40,"dmg":4,"hits":2},"fine":{"dmg":6},"sign":"칼"}]'::jsonb),
 ('cavepainter_3','[{"id":"cavepainter_3_a","name":"진흙벽","text":"벽을 세워 동료 대신 맞는다","patch":{"cover":1,"shield":12},"fine":{"shield":18},"sign":"방패"},{"id":"cavepainter_3_b","name":"발굽 무늬","text":"진흙에서 작은 사슴을 불러낸다","patch":{"summon":3,"boost":5},"fine":{"summon":6},"sign":"별"}]'::jsonb),
 ('cavepainter_4','[{"id":"cavepainter_4_a","name":"뿔그림","text":"벽을 박차고 사슴과 함께 들이받는다","patch":{"to":"foe","dmg":5,"summon":9},"fine":{"summon":13},"sign":"칼"},{"id":"cavepainter_4_b","name":"이끼 바위","text":"사슴을 부르며 일행의 상처를 덮는다","patch":{"to":"allies","heal":2},"fine":{"heal":4},"sign":"하트"}]'::jsonb),
 ('letterdiver_1','[{"id":"letterdiver_1_a","name":"빈 병","text":"적의 힘을 빼고 기운을 병에 담는다","patch":{"weak":1,"drain":40,"dmg":7},"fine":{"dmg":11},"sign":"물방울"},{"id":"letterdiver_1_b","name":"쪼개진 병","text":"깨진 조각 둘이 적의 기운을 실어 온다","patch":{"hits":2,"dmg":7,"drain":45},"fine":{"dmg":9},"sign":"칼"}]'::jsonb),
 ('letterdiver_2','[{"id":"letterdiver_2_a","name":"공기 방울","text":"터진 방울마다 적의 기운을 빨아들인다","patch":{"drain":35,"dmg":13},"fine":{"dmg":18},"sign":"물방울"},{"id":"letterdiver_2_b","name":"밀봉 편지","text":"마개를 뽑아 한 적의 틈을 벌린다","patch":{"to":"foe","dmg":18,"brk":2,"mark":1},"fine":{"dmg":25},"sign":"별"}]'::jsonb),
 ('letterdiver_3','[{"id":"letterdiver_3_a","name":"매듭 사다리","text":"줄을 이어 일행을 함께 끌어올린다","patch":{"to":"allies","heal":2,"shield":6},"fine":{"shield":8},"sign":"방패"},{"id":"letterdiver_3_b","name":"닻줄","text":"적을 끌어당겨 내 상처를 채운다","patch":{"to":"foe","dmg":8,"drain":55,"shield":8},"fine":{"dmg":12},"sign":"물방울"}]'::jsonb),
 ('letterdiver_4','[{"id":"letterdiver_4_a","name":"잠수종","text":"물속에서 기운을 빼앗고 힘을 비축한다","patch":{"drain":60,"boost":5,"dmg":21},"fine":{"dmg":28},"sign":"별"},{"id":"letterdiver_4_b","name":"노 젓기","text":"물살을 세 번 갈라 적의 기운을 뺏는다","patch":{"hits":3,"dmg":5,"drain":30,"brk":0},"fine":{"dmg":7},"sign":"바람"}]'::jsonb),
 ('eggkeeper_1','[{"id":"eggkeeper_1_a","name":"새끼 발톱","text":"창을 따라 새끼 용이 달려든다","patch":{"summon":3,"dmg":6},"fine":{"summon":5},"sign":"별"},{"id":"eggkeeper_1_b","name":"창대","text":"앞에 나서서 창대로 공격을 튕긴다","patch":{"taunt":1,"counter":5},"fine":{"counter":9},"sign":"방패"}]'::jsonb),
 ('eggkeeper_2','[{"id":"eggkeeper_2_a","name":"용의 이빨","text":"작은 용을 불러 벌어진 틈을 문다","patch":{"summon":4,"dmg":17},"fine":{"dmg":24},"sign":"칼"},{"id":"eggkeeper_2_b","name":"불비늘","text":"비늘 틈으로 불이 파고든다","patch":{"burn":4,"vs_burn":4},"fine":{"dmg":25},"sign":"불"}]'::jsonb),
 ('eggkeeper_3','[{"id":"eggkeeper_3_a","name":"둥지 테두리","text":"대신 맞은 자리에서 가시가 솟는다","patch":{"counter":10,"shield":13},"fine":{"shield":19},"sign":"방패"},{"id":"eggkeeper_3_b","name":"부화","text":"품에서 깨어난 용이 싸움에 뛰어든다","patch":{"summon":4,"heal":2},"fine":{"summon":7},"sign":"별"}]'::jsonb),
 ('eggkeeper_4','[{"id":"eggkeeper_4_a","name":"날갯짓","text":"용을 부르며 날개로 일행을 가린다","patch":{"to":"allies","shield":3,"summon":8},"fine":{"summon":12},"sign":"바람"},{"id":"eggkeeper_4_b","name":"용의 울음","text":"용과 나란히 서서 적을 끌어들인다","patch":{"taunt":1,"summon":10,"shield":7},"fine":{"shield":12},"sign":"방패"}]'::jsonb),
 ('glassblower_1','[{"id":"glassblower_1_a","name":"녹은 모래","text":"달라붙은 불에 적의 힘이 빠진다","patch":{"weak":1,"burn":2,"dmg":5},"fine":{"dmg":9},"sign":"불"},{"id":"glassblower_1_b","name":"유리알","text":"불붙은 적에게 구슬이 두 번 튄다","patch":{"hits":2,"vs_burn":3,"burn":4},"fine":{"dmg":8},"sign":"칼"}]'::jsonb),
 ('glassblower_2','[{"id":"glassblower_2_a","name":"불대","text":"한 적에게 뜨거운 숨을 몰아넣는다","patch":{"to":"foe","burn":8,"dmg":18},"fine":{"dmg":25},"sign":"불"},{"id":"glassblower_2_b","name":"파유리","text":"흩어진 조각이 타는 적을 깊이 벤다","patch":{"vs_burn":5,"brk":1},"fine":{"dmg":11},"sign":"칼"}]'::jsonb),
 ('glassblower_3','[{"id":"glassblower_3_a","name":"식힌 유리","text":"단단히 식은 유리로 일격을 되받는다","patch":{"counter":9,"shield":12},"fine":{"shield":16},"sign":"물방울"},{"id":"glassblower_3_b","name":"물컵","text":"찬물을 나눠 마셔 상처를 달랜다","patch":{"to":"allies","shield":4,"heal":2},"fine":{"heal":4},"sign":"하트"}]'::jsonb),
 ('glassblower_4','[{"id":"glassblower_4_a","name":"꽃술","text":"꽃 한가운데서 불꽃이 피어난다","patch":{"burn":5,"dmg":16},"fine":{"dmg":23},"sign":"불"},{"id":"glassblower_4_b","name":"가위질","text":"불붙은 꽃잎을 두 번 잘라 낸다","patch":{"hits":2,"dmg":8,"brk":1,"vs_burn":5},"fine":{"dmg":11},"sign":"칼"}]'::jsonb),
 ('gatekeeper_1','[{"id":"gatekeeper_1_a","name":"자물통","text":"적의 손을 잠가 공격을 늦춘다","patch":{"delay":1,"brk":0,"dmg":8},"fine":{"dmg":12},"sign":"시계"},{"id":"gatekeeper_1_b","name":"쇠뭉치","text":"열쇠를 휘둘러 적들 자세를 무너뜨린다","patch":{"to":"foes","dmg":5,"brk":2},"fine":{"dmg":8},"sign":"바람"}]'::jsonb),
 ('gatekeeper_2','[{"id":"gatekeeper_2_a","name":"고리쇠","text":"손을 붙든 채 적의 기운을 끌어온다","patch":{"drain":55,"weak":1,"dmg":12},"fine":{"dmg":18},"sign":"물방울"},{"id":"gatekeeper_2_b","name":"덧문","text":"문짝을 겹쳐 손을 늦추고 몸을 지킨다","patch":{"shield":8,"dmg":15},"fine":{"shield":14},"sign":"시계"}]'::jsonb),
 ('gatekeeper_3','[{"id":"gatekeeper_3_a","name":"돌쩌귀","text":"문을 밀고 나가 먼저 한 대 친다","patch":{"to":"foe","dmg":7,"counter":11},"fine":{"counter":16},"sign":"칼"},{"id":"gatekeeper_3_b","name":"문설주","text":"문설주처럼 버티고 서서 숨을 고른다","patch":{"heal":5,"shield":8},"fine":{"shield":14},"sign":"하트"}]'::jsonb),
 ('gatekeeper_4','[{"id":"gatekeeper_4_a","name":"가로대","text":"막대를 걸어 적의 손을 멈칫하게 한다","patch":{"delay":1,"brk":0,"dmg":17},"fine":{"dmg":24},"sign":"시계"},{"id":"gatekeeper_4_b","name":"쇠문","text":"내 방패를 문짝에 실어 밀친다","patch":{"convert":30,"brk":2,"dmg":16},"fine":{"dmg":23},"sign":"방패"}]'::jsonb),
 ('namekeeper_1','[{"id":"namekeeper_1_a","name":"붉은 먹","text":"적에게서 빼온 기운으로 점을 찍는다","patch":{"drain":60,"dmg":11},"fine":{"dmg":15},"sign":"물방울"},{"id":"namekeeper_1_b","name":"번진 글씨","text":"번진 먹이 적들의 빈틈을 물들인다","patch":{"to":"foes","dmg":4,"weak":1},"fine":{"dmg":7},"sign":"별"}]'::jsonb),
 ('namekeeper_2','[{"id":"namekeeper_2_a","name":"긴 명단","text":"일행을 차례로 불러 힘을 나눈다","patch":{"to":"allies","heal":3,"boost":3},"fine":{"boost":5},"sign":"바람"},{"id":"namekeeper_2_b","name":"귓속말","text":"한 사람의 이름을 불러 기력을 돌린다","patch":{"energy":1,"boost":9},"fine":{"heal":11},"sign":"하트"}]'::jsonb),
 ('namekeeper_3','[{"id":"namekeeper_3_a","name":"가죽 표지","text":"책을 품고 앞에 서서 기운을 되찾는다","patch":{"to":"self","cover":1,"heal":5},"fine":{"shield":17},"sign":"방패"},{"id":"namekeeper_3_b","name":"갈피끈","text":"동료의 다음 공격에 힘을 실어 둔다","patch":{"boost":7,"shield":14},"fine":{"boost":11},"sign":"별"}]'::jsonb),
 ('namekeeper_4','[{"id":"namekeeper_4_a","name":"굵은 획","text":"적의 기세를 꺾고 기운을 거둔다","patch":{"drain":40,"dmg":17},"fine":{"dmg":24},"sign":"물방울"},{"id":"namekeeper_4_b","name":"겹친 획","text":"거듭 그은 줄에 적의 힘이 오래 빠진다","patch":{"weak":2,"hits":2,"dmg":8},"fine":{"dmg":11},"sign":"칼"}]'::jsonb)
) v(id,forks)
where m.id=v.id and m.forks is distinct from v.forks;

do $upgrade$
begin
 -- 설치된 명단과 특성 계산은 보존하고 갈래를 읽는 조건만 바꾼다.
 declare
  src text := pg_get_functiondef('public.hero_rules(jsonb,jsonb,jsonb)'::regprocedure);
  was text := $before$if pow->>'forks'='1' and m.forks is not null then$before$;
  now_ text := $after$if m.forks is not null and (pow->>'forks'='2'
    or (pow->>'forks'='1' and m.hero in ('me','smith','doctor','explorer','chef','barista','stargazer'))) then$after$;
 begin
  if strpos(src,was)>0 then
   execute replace(src,was,now_);
  elsif strpos(src,now_)=0 then
   raise exception 'hero_rules: unexpected fork condition';
  end if;
 end;
end $upgrade$;

CREATE OR REPLACE FUNCTION public.hero_offer(p player_runs, n integer, fine integer, pool text)
 RETURNS text[]
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 r jsonb:=public.run_rules(p.pow,p.land,null);
 got text[]:='{}'; strong boolean; k int;
 crew text[]:=array['me']||p.party;
 candidate jsonb; owners text[]:='{}'; held jsonb:='{}';
 burn boolean; mark boolean;
begin
 select bool_or((v->>'burn')::int>0),bool_or((v->>'mark')::int>0) into burn,mark
 from jsonb_each(r->'skills') s(id,v) where v->>'who'=any(crew);
 if p.pow->>'forks' in ('1','2') then
  -- 가방은 기술마다 하나. 기존 u_/r_ 규약을 따라 run_give가 큰 강화로 바꿔 넣는다.
  select coalesce(jsonb_object_agg(x->>'skill',x),'{}') into held
   from jsonb_array_elements(r->'gifts') x where x->>'skill' is not null and x->>'id'=any(p.bag);
  foreach strong in array array[true,false] loop
   k:=case when strong then least(n,fine) else n end;
   if cardinality(got)>=k then continue; end if;
   for candidate in
    select g from jsonb_array_elements(r->'gifts') g
    where coalesce((g->>'fine')::boolean,false)=strong and g->>'id'<>all(p.bag)
     and (g->>'who' is null or g->>'who'=any(crew))
     and (g->>'skill' is not null or burn or not g->'patch' ? 'burn') and (mark or not g->'patch' ? 'mark_pct')
     and case
      when g->>'skill' is null then strong or not exists (
       select 1 from public.content_run_gifts b where b.base=g->>'id' and b.id=any(p.bag||got))
      when strong then (g->>'fork') is not distinct from (held->(g->>'skill')->>'fork')
      else not (held ? (g->>'skill'))
     end
    order by (pool='any' or (pool='skill')=(g->>'skill' is not null)) desc,random()
   loop
    if cardinality(got)=2 and owners[1]=owners[2] and owners[1]=candidate->>'who' then continue; end if;
    got:=array_append(got,candidate->>'id');
    owners:=array_append(owners,candidate->>'who');
    if strong and candidate->>'skill' is not null then
     held:=held||jsonb_build_object(candidate->>'skill',candidate);
    end if;
    exit when cardinality(got)>=k;
   end loop;
  end loop;
  return got;
 end if;
 foreach strong in array array[true,false] loop
  k:=case when strong then least(n,fine) else n-cardinality(got) end;
  got:=got||array(select g->>'id' from jsonb_array_elements(r->'gifts') g
    where coalesce((g->>'fine')::boolean,false)=strong and g->>'id'<>all(p.bag)
    and (g->>'who' is null or g->>'who'=any(crew))
    and (g->>'skill' is not null or burn or not g->'patch' ? 'burn') and (mark or not g->'patch' ? 'mark_pct')
    and (strong or not exists(select 1 from public.content_run_gifts b where b.base=g->>'id' and b.id=any(p.bag||got))
      and not (g->>'skill' is not null and 'r_'||(g->>'skill')=any(p.bag||got)))
    order by (pool='any' or (pool='skill')=(g->>'skill' is not null)) desc,random() limit greatest(0,k));
 end loop;
 return got;
end $function$;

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
  -- 교대 때도 처음 열린 짝과 그때의 하트 보정을 쓴다.
  pairs jsonb := p.pow->'pairs';
  pair jsonb;
  fit jsonb := '{}';
begin
  if fresh and p.pow ? 'loadout' and not (p.pow ? 'me') and public.run_setting('pairs',0)=1 then
    select jsonb_agg(jsonb_build_object('id',z.id,'who',array[z.a,z.b],'name',z.name,'need',4,'effect',z.effect,
      'pct',100+public.run_setting('pair_heart_pct',5) * (
        greatest(0,(p.pow->'loadout'->z.a->>'hearts')::int-z.hearts)
       +greatest(0,(p.pow->'loadout'->z.b->>'hearts')::int-z.hearts))) order by z.id)
    into pairs from public.content_hero_pairs z
    where z.enabled and p.pow->'loadout' ? z.b and p.pow->'loadout'->z.a->'pairs' @> jsonb_build_array(jsonb_build_object('id',z.id));
  end if;
  if fresh then p.pow := case when p.pow ? 'loadout' then public.gear_pow(public.hero_pow(p.player,p.pow->'loadout'))
    -- 첫 계산 전에는 loadout과 도시락만 있다. 다음 방부터는 처음의 선택을 보존한다.
    || case
         when p.pow->>'forks' in ('1','2') then jsonb_build_object('forks',p.pow->'forks')
         when not (p.pow ? 'me') and public.run_setting('forks',0)=1 then
          jsonb_build_object('forks',case when public.run_setting('more_forks',0)=1 then 2 else 1 end)
         else '{}'::jsonb end
    || case when p.pow ? 'lunch' then jsonb_build_object('lunch',p.pow->'lunch') else '{}' end else public.plain_pow(p.player) end; end if;
  if pairs is not null then
    select v into pair from jsonb_array_elements(pairs) v where v->'who' @> to_jsonb(p.party);
    p.pow := (p.pow-'pair')||jsonb_build_object('pairs',pairs);
    if pair is not null then p.pow := p.pow||jsonb_build_object('pair',pair); end if;
  end if;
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
