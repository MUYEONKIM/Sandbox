import { affinityStage } from './affinityScale';
import { CITY_MAPS } from './cityRoam';
import type { NpcLine, NpcWords } from './npcLines';
import { SNOW, XMAS } from './season';

/**
 * 신규 주민·행인 대사(2026-12-11, 사용자 "npc들이 전부다 말을 안녕하세요. 밖에 안하는데?", "계속 npc들이 혼잣말이든지 하고 있도록").
 * 대본은 본 checkout docs/balance/ITS_NPC_DESIGN의 03_RESIDENT_PROFILES_DIALOGUE_v2.md(주민 '일반 1~8')와
 * 07_DIALOGUE_EXPANSION_v2.md('행인 및 공통 환경 대사')를 그대로 옮겼다. 대사 끝 [태그]는 대본 표기 그대로이고 화면에는 나오지 않는다.
 * 새 대사(ChatGPT 답)는 같은 꼴로 RESIDENT_LINES·PASSER_LINES에 줄을 더하면 된다. 조건 태그는 TAG_TESTS에 있는 것만 쓰이고,
 * 표에 없는 태그가 붙은 줄은 조건을 확인할 수 없어 쓰지 않는다(03_v2 '해당 만남·대화 결과를 확정할 수 없으면 해당 줄 제외').
 *
 * 2026-12-11 ChatGPT 답(본 checkout docs/balance/ITS_NPC_DESIGN/CHATGPT_REPLY_1211.md)의 주민 첫 인사 13·혼잣말 104·행인 12줄을 더했다.
 * 조건 칸은 같은 [태그] 꼴로 옮겼고, PM 결정으로 '광장·실제 앉음'은 실제로 앉아 있으면 어디서든([실제 앉음]), '마을 길'은 시작마을 야외 어디서든이다.
 *
 * 2026-12-11 대사 손질(본 checkout CHATGPT_REPLY_1211b.md): 주민 인사 1줄과 '따뜻한' 대사 대부분을 바꿨다(안미숙·한지우 겨울은 그대로).
 * PM 결정으로 '광장·낮'과 '마을 길'은 [마을 야외](시작마을 야외)로 넓혔다. 때와 [걷기] 조건은 그대로다.
 *
 * 채널(07_v2 '채널 및 조건'): [대화창 전용]은 말풍선에 넣지 않는다. 먼저 하는 말(혼잣말)은 물음표가 없는 줄,
 * 물음표 줄은 [혼잣말 허용]이고 24자 이내일 때만 쓴다(직업 NPC 1단계와 같은 규칙). 주민에게 말을 걸면 그 마을 방문에서 첫 번은 그 주민 첫 인사이고
 * 그다음부터 '일반 1~8' 가운데 하나(맞는 줄이 없으면 혼잣말 줄, 바로 앞 3줄은 피함). 행인은 첫 번 '안녕하세요.', 그다음은 행인 줄 가운데 하나.
 *
 * 대본에 없던 때 태그 셋은 제가 붙인 것이다(그 시간에만 어울리는 줄): 소연 일반 8 [밤], 재혁 일반 8 [해 지기 전], 병철 일반 8 [새벽].
 */

export const GREETING = '안녕하세요.';

/** 주민 첫 인사(맵에서 처음 말을 걸 때, ChatGPT 답 1-3). 주민끼리 만나 인사를 주고받을 때도 쓴다. */
export const RESIDENT_GREETINGS: Readonly<Record<string, string>> = {
  resident_01: '반갑네.',
  resident_02: '어머, 안녕하세요.',
  resident_03: '안녕하세요. 만나서 반가워요.',
  resident_04: '반갑습니다.',
  resident_05: '안녕하세요! 반가워요.',
  resident_06: '아, 안녕하세요.',
  resident_07: '안녕하십니까. 반갑습니다.',
  resident_08: '안녕하세요.',
  resident_09: '아, 반가워요!',
  resident_10: '안녕하십니까!',
  resident_11: '어머, 반가워요.',
  resident_12: '오셨군요. 반갑습니다.',
  resident_13: '아, 안녕하세요!',
};

/** 주민 혼잣말(ChatGPT 답 2절, 주민마다 공통 4 + 조건 4). 내가 말을 걸 때는 '일반 1~8'에 맞는 줄이 없을 때만 쓴다. */
export const RESIDENT_ASIDES: Readonly<Record<string, readonly string[]>> = {
  resident_01: [
    '서두를 일은 없지.',
    '천천히 지내는 게 좋다네.',
    '예전 생각이 나는구먼.',
    '잠시 쉬어도 괜찮겠지.',
    '아침 공기가 참 좋구먼. [마을 야외] [아침]',
    '이 자리가 편하군. [실제 앉음]',
    '눈 오는 날엔 천천히 걸어야지. [야외] [눈]',
    '겨울엔 해가 참 짧구먼. [겨울]',
  ],
  resident_02: [
    '장 볼 게 아직 남았지.',
    '물건은 오래 쓰는 게 좋아.',
    '오늘은 서두르지 말아야지.',
    '저녁 반찬을 생각해 둬야겠어.',
    '살 게 뭐였더라. [상점]',
    '씨앗도 종류가 참 많네. [농협]',
    '이제 해가 저무네. [광장] [노을]',
    '따뜻한 국을 끓여야겠어. [겨울]',
  ],
  resident_03: [
    '꽃 색을 생각하고 있었어요.',
    '식물은 참 저마다 달라요.',
    '작은 화분도 정이 가요.',
    '다음에 심을 꽃을 골라야지.',
    '씨앗을 보는 건 재미있어요. [농협]',
    '오늘은 밖에 조금 더 있고 싶어요. [마을 야외] [낮]',
    '눈 밑의 풀은 잘 견디겠지요. [야외] [눈]',
    '봄에 피울 꽃을 생각 중이에요. [겨울]',
  ],
  resident_04: [
    '낚시는 기다림이 긴 일이죠.',
    '다음엔 다른 자리를 골라야지.',
    '낚싯줄을 정리해 둬야겠군.',
    '작은 물고기도 반갑지요.',
    '이쪽 물가가 마음에 듭니다. [낚시터]',
    '낚시하기엔 이른 시간이 좋죠. [광장] [새벽]',
    '밤낚시도 제법 좋아합니다. [마을 야외] [밤]',
    '겨울 낚시는 손이 시리지요. [겨울]',
  ],
  resident_05: [
    '오늘은 좀 더 둘러보고 싶어요.',
    '새로운 곳을 구경하는 게 좋아요.',
    '천천히 걸어도 재미있네요.',
    '오늘은 계획 없이 지내야지.',
    '달콤한 게 먹고 싶네요. [카페]',
    '밤의 광장도 보기 좋아요. [광장] [밤]',
    '눈 구경을 조금 더 해야겠어요. [야외] [눈]',
    '겨울 풍경은 색다른 매력이 있어요. [겨울]',
  ],
  resident_06: [
    '조용한 시간이 좋아요.',
    '읽고 싶은 책이 또 생겼어요.',
    '책은 천천히 읽는 편이에요.',
    '잠시 생각을 정리해야겠어요.',
    '여기 앉아 있으니 편안해요. [실제 앉음]',
    '이곳의 밤 풍경이 좋아요. [캠프파이어]',
    '눈 내리는 모습을 보고 싶어요. [야외] [눈]',
    '겨울에는 책이 더 손에 가요. [겨울]',
  ],
  resident_07: [
    '물건 만드는 일은 흥미롭죠.',
    '도구마다 쓰임이 다르군요.',
    '생각할 거리가 또 생겼습니다.',
    '단순한 구조도 재미있습니다.',
    '모루의 구조가 흥미롭군요. [대장간]',
    '물건 구경은 언제나 재미있죠. [상점]',
    '밤에는 생각이 차분해지죠. [마을 야외] [밤]',
    '손이 차면 작은 작업이 어렵죠. [겨울]',
  ],
  resident_08: [
    '오늘은 천천히 걷고 싶어요.',
    '조용한 곳이 마음에 들어요.',
    '딱히 서두를 이유는 없네요.',
    '혼자 걷는 시간도 좋아요.',
    '밤길은 걸을수록 익숙해져요. [마을 야외] [밤] [걷기]',
    '여기서 조금 쉬어 가야겠어요. [캠프파이어]',
    '눈 내리는 밤은 조용하네요. [야외] [눈]',
    '목도리를 챙겨야 할 계절이네요. [겨울]',
  ],
  resident_09: [
    '색을 고르는 건 즐거워요.',
    '풍경을 그려 보고 싶어요.',
    '선을 조금씩 다듬고 싶어요.',
    '다음 그림의 구도를 생각 중이에요.',
    '마을에는 그릴 풍경이 많아요. [마을 야외] [낮]',
    '저녁빛은 색이 참 예뻐요. [광장] [노을]',
    '눈의 색을 잘 표현하고 싶어요. [야외] [눈]',
    '겨울 풍경도 그려 보고 싶어요. [겨울]',
  ],
  resident_10: [
    '꾸준히 움직이는 게 중요하지요.',
    '오늘은 조금 더 걸어야겠군요.',
    '가끔은 쉬는 날도 필요하지요.',
    '무리하지 않고 움직여야지요.',
    '아침에 걸으니 몸이 가볍군요. [마을 야외] [아침] [걷기]',
    '이곳에서 잠시 숨을 돌려야지. [마을 야외] [낮]',
    '눈이 오니 걸음을 늦춰야겠군. [야외] [눈]',
    '겨울에도 운동은 계속해야지요. [겨울]',
  ],
  resident_11: [
    '이야기를 듣는 건 즐거워요.',
    '사람마다 생각이 참 다르네요.',
    '모르는 일은 늘 궁금해요.',
    '별일 없는 하루도 좋지요.',
    '여기서 잠시 쉬고 싶네요. [카페]',
    '이 시간의 광장도 좋네요. [광장] [밤]',
    '눈 구경을 더 하고 싶어요. [야외] [눈]',
    '겨울엔 사람들 옷차림도 제각각이네요. [겨울]',
  ],
  resident_12: [
    '잠시 쉬어 가겠습니다.',
    '서두를 이유는 없습니다.',
    '조용한 곳이 좋습니다.',
    '조금 더 걷고 싶군요.',
    '밤에 걷는 게 편합니다. [마을 야외] [밤] [걷기]',
    '여기서 좀 쉬어야겠습니다. [실제 앉음]',
    '벌써 새벽이군요. [야외] [새벽]',
    '겨울 공기는 차갑군요. [겨울]',
  ],
  resident_13: [
    '오늘은 천천히 움직이려고요.',
    '조금 쉬었다가 생각해야겠어요.',
    '내일 할 일을 정해 둬야지.',
    '여유 있는 하루가 좋아요.',
    '조금만 더 앉아 있을래요. [실제 앉음]',
    '여기서 느긋하게 쉬고 싶어요. [카페]',
    '밤에는 한결 여유롭네요. [마을 야외] [밤]',
    '따뜻한 이불이 생각나요. [겨울]',
  ],
};

/** 주민 id → '일반 1~8'(대본 차례). */
export const RESIDENT_LINES: Readonly<Record<string, readonly string[]>> = {
  resident_01: [
    '이 시간에 나오니 공기가 다르군.',
    '예전에는 아침마다 한참 걸었지.',
    '볕 드는 자리가 좋다네.',
    '젊을 때는 나도 낚시를 제법 했어.',
    '모닥불은 보는 것만으로도 재미있지. [모닥불]',
    '오늘은 서두를 일이 없군.',
    '이 마을도 자꾸 달라지는구먼.',
    '저녁에는 다리가 좀 무거워져.',
  ],
  resident_02: [
    '장 볼 게 뭐였더라. 적어 왔는데 말이야.',
    '상점 주인은 물건보다 자기 열쇠부터 찾아야 해. [대화창 전용]',
    '밥은 제때 챙겨 먹고 다니는 거지? [대화창 전용]',
    '장바구니가 가벼우면 괜히 허전하더라고.',
    '오늘은 천천히 둘러볼 참이야.',
    '장바구니는 두 손에 나눠 들어야 편해.',
    '농부아저씨는 풀 이야기만 시작하면 끝이 없어.',
    '이 시간엔 따뜻한 차가 좋지.',
  ],
  resident_03: [
    '꽃을 심을 자리를 생각하고 있어요.',
    '작은 잎이 새로 나오면 기분이 좋아져요.',
    '꽃마다 필요한 햇빛이 다르더라고요.',
    '농부아저씨에게 씨앗 이야기를 물어볼 참이에요.',
    '화단을 보면 빈자리부터 눈에 들어와요. [화단]',
    '물을 너무 많이 줘도 안 된대요.',
    '가끔은 아무것도 하지 않고 꽃을 봐요.',
    '햇빛이 기울면 꽃 색도 달라 보여요.',
  ],
  resident_04: [
    '오늘은 자리를 좀 바꿔 볼 생각입니다.',
    '물고기는 제 생각대로 움직여 주지 않더군요.',
    '낚싯줄을 푸는 데에는 제법 능숙해졌어요.',
    '아무것도 안 잡혀도 시간은 잘 가더라고요.',
    '큰 물고기가 아니어도 좋겠어요. 일단 한 마리만요. [대화창 전용]',
    '찌가 움직인 줄 알았는데 바람이었어요. [낚시 결과]',
    '낚시는 기다리는 일이 반 이상인 것 같아요.',
    '저녁에는 다른 자리를 알아보려고요.',
  ],
  resident_05: [
    '오늘은 어디부터 둘러볼까요? [혼잣말 허용]',
    '새로운 물건을 보면 꼭 살펴보고 싶어요.',
    '마을을 한 바퀴 돌았는데 또 걷고 싶네요. [산책 완료]',
    '매니저님이랑 음식 이야기를 하면 끝이 없어요.',
    '수빈이는 조용한 곳을 참 잘 찾아요.',
    '약속 시간보다 먼저 오면 구경할 게 많더라고요. [대화창 전용]',
    '오늘은 딱히 계획이 없어요. 그래서 좋아요.',
    '밤에는 광장이 다르게 보이네요. [밤]',
  ],
  resident_06: [
    '조용한 자리를 찾고 있었어요.',
    '책은 같은 부분을 다시 읽어도 좋더라고요.',
    '사람이 많지 않을 때 산책하는 편이에요.',
    '한참 앉아 있어도 심심하지 않아요.',
    '소연이는 이야기 소재가 참 많아요.',
    '읽던 책의 끝이 가까워지면 아쉬워요.',
    '가끔은 책을 덮고 풍경만 봐요.',
    '저녁 공기는 차분해서 좋아요.',
  ],
  resident_07: [
    '이 물건은 어떻게 만드는 걸까요? [물건 관찰][혼잣말 허용]',
    '새로운 도구를 보면 구조부터 궁금해져요.',
    '쓸모없는 물건도 만드는 과정은 재미있더라고요. [대화창 전용]',
    '견습 대장장이에게 물어볼 게 또 생겼어요.',
    '대장간은 구경할 게 많아서 좋습니다.',
    '생각만 하다가 시간이 다 가기도 해요.',
    '고장 난 물건도 살펴보면 배울 게 있지요.',
    '늦은 밤에는 산책하면서 생각을 정리합니다.',
  ],
  resident_08: [
    '저는 해가 진 뒤에 걷는 걸 좋아해요.',
    '가로등이 켜지면 길이 달라 보이죠. [조명]',
    '오늘은 천천히 돌아다닐 생각이에요.',
    '어두워지면 오히려 생각이 정리돼요.',
    '혼자 걷는 것도 제법 재미있어요.',
    '가끔은 아무 목적 없이 걷는 편이에요.',
    '사람이 적을 때는 발소리도 잘 들려요.',
    '슬슬 들어가야 할 시간인데 한 바퀴만 더 돌려고요. [귀가 예정] [대화창 전용]',
  ],
  resident_09: [
    '저 나무를 그리려다가 한참 바라보고 있었어요. [그림][나무] [대화창 전용]',
    '같은 풍경도 시간마다 색이 달라요.',
    '어떤 색부터 쓸지 정하는 게 제일 어려워요.',
    '그림을 그리다 보면 시간이 빨리 가요.',
    '꽃잎을 자세히 보면 색이 참 많더라고요.',
    '오늘은 평소와 다른 곳에 앉아 볼래요.',
    '그림 속 길을 조금 더 길게 그려도 될까요? [그림][혼잣말 허용]',
    '해 질 때의 그림자는 참 재미있어요.',
  ],
  resident_10: [
    '아침에는 가볍게 한 바퀴부터 시작합니다.',
    '저 가로등까지 걷는 속도를 재 보고 싶군요. [가로등]',
    '오늘은 어제보다 조금 더 움직일 생각입니다.',
    '쉬는 날을 정하는 게 운동보다 어렵습니다.',
    '무리하면 내일이 힘들어지니 조절해야지요.',
    '길이 넓으면 걷기도 한결 편합니다.',
    '가끔은 천천히 걷는 것도 연습입니다.',
    '해 지기 전에 몸을 좀 풀고 싶군요. [해 지기 전]',
  ],
  resident_11: [
    '오늘은 광장 쪽을 둘러볼 생각이에요.',
    '사람마다 같은 일을 다르게 기억하더라고요.',
    '모르는 이야기가 있으면 궁금해져요.',
    '매니저님과 이야기하면 음식 얘기가 꼭 나오죠. [대화창 전용]',
    '소문은 두 사람에게 물어봐야 마음이 놓여요.',
    '별일 없이 조용한 날도 나쁘지 않아요.',
    '저는 이야기 듣는 게 재미있더라고요.',
    '밤에도 산책하는 분이 꽤 있군요. [야외 주민 관측]',
  ],
  resident_12: [
    '밤에는 걷기 좋습니다.',
    '갈 곳은 없습니다. 그냥 걷는 중입니다. [걷기]',
    '조용한 자리가 좋습니다.',
    '저녁에는 사람 말소리도 조금 줄지요.',
    '앉으셔도 됩니다. 제 자리는 아닙니다. [앉음][빈 자리]',
    '부탁이라면 들어는 보겠습니다.',
    '한 바퀴 돌고 나면 잠이 잘 옵니다.',
    '새벽 공기는 제법 차갑군요. [새벽]',
  ],
  resident_13: [
    '일찍 나오려고 했는데 벌써 이 시간이네요.',
    '오늘 할 일은 생각보다 많지 않았으면 좋겠어요. [대화창 전용]',
    '조금만 앉아 있다가 움직이려고요. [앉음]',
    '계획은 세웠어요. 실천은 아직이고요.',
    '한 번 쉬기 시작하면 시간이 빨리 가요.',
    '내일 할 일을 오늘 생각해 두긴 했어요.',
    '걷다가 마음에 드는 자리를 발견하면 앉아요.',
    '밤에는 오히려 정신이 또렷해져요.',
  ],
};

/** 행인 분위기 말풍선(07_v2 '행인 및 공통 환경 대사'에서 일반 인사를 뺀 줄). 태그는 그 표의 조건 칸을 줄인 이름이다. */
export const PASSER_LINES: readonly string[] = [
  '조금 더 걸어 볼까. [걷는 중]',
  '여기서 잠깐 쉬어야겠군. [광장 도착]',
  '앉기 좋은 자리네요. [앉음 가능]',
  '어떤 물건이 있는지 살펴볼까. [상점 앞]',
  '가로등이 켜졌군요. [조명]',
  '이 시간엔 길이 조용하네요. [새벽]',
  '눈이 제법 내리네요. [눈 내림]',
  '길이 미끄럽지 않게 조심해야겠어요. [눈 쌓임]',
  '봄에는 밖에 나오고 싶어져요. [봄]',
  '더운 날에는 그늘이 좋지요. [여름]',
  '가을에는 산책하기 좋더라고요. [가을]',
  '따뜻한 곳이 생각나는 계절이네요. [겨울]',
  '즐거운 크리스마스 보내세요. [크리스마스]',
  '새해 복 많이 받으세요. [새해]',
  // ChatGPT 답 3절(2026-12-11)
  '이 길로 조금 더 가야겠군. [걷는 중]',
  '천천히 걸어도 괜찮겠지. [걷는 중]',
  '잠시 숨을 돌려야겠어. [잠깐 멈춤]',
  '이제 다시 걸어야겠군. [잠깐 멈춤]',
  '광장을 지나가야겠어. [광장]',
  '이곳에서 잠시 쉬고 싶군. [광장]',
  '밤에는 천천히 걷는 게 좋지. [야외] [밤]',
  '늦은 시간에 나오니 좋군요. [야외] [밤]',
  '눈이 제법 내리는군. [야외] [눈]',
  '조금 천천히 걸어야겠네. [야외] [눈]',
  '겨울엔 해가 일찍 지는군요. [겨울]',
  '장갑을 챙겨야 할 계절이군. [겨울]',
  // 기획 CHATGPT_REPLY_1211_LIVELY.md 5절(2026-12-11, '북적이는 마을')
  '조금 더 둘러봐야겠군. [걷는 중]',
  '이쪽 길도 걸어 봐야지. [걷는 중]',
  '아직 걸을 만하네요. [걷는 중]',
  '잠시 주변을 보고 가야지. [잠깐 멈춤]',
  '이제 다시 움직여야겠어. [잠깐 멈춤]',
  '조금 쉬었으니 됐군. [잠깐 멈춤]',
  '광장을 한 바퀴 돌아야지. [광장]',
  '이곳을 더 구경하고 싶군요. [광장]',
  '잠깐 머물기 좋네요. [광장]',
  '밤 풍경을 더 보고 싶네요. [야외] [밤]',
  '조금 더 걷다 가야겠군. [야외] [밤]',
  '가로등 불빛이 보기 좋네요. [야외] [밤] [조명]',
  '눈 내리는 길을 걸어 봐야지. [야외] [눈]',
  '하얀 풍경이 보기 좋군요. [야외] [눈]',
  '발밑을 조심해야겠네. [야외] [눈]',
  '겨울 공기가 제법 차갑네요. [겨울]',
  '목도리를 챙겨야겠군. [겨울]',
  '겨울 풍경을 더 보고 싶어요. [겨울]',
];

/** 말할 때의 상황(npcWalker.ts가 말하는 사람마다 그때 만든다) */
export interface LineContext {
  /** 지금 맵(plains = 시작마을) */
  map: string;
  /** 한국 시각 */
  hour: number;
  month: number;
  day: number;
  walking: boolean;
  sitting: boolean;
  /** 둘레 2칸 안에 아무도 앉지 않은 그루터기·통나무가 있음 */
  freeSeatNear: boolean;
  /** 광장 자리에 막 닿음(30초 안) */
  arrivedPlaza: boolean;
  /** 상점 문 앞 5칸 안 */
  nearShop: boolean;
  /** 가로등·등불이 켜진 때(노을·저녁·새벽, daylight.ts) */
  lampsOn: boolean;
  /** 눈이 내리는 중(크리스마스 동안 눈 켬) */
  snowing: boolean;
  /** 화면에 보이는 다른 주민·행인 수 */
  othersSeen: number;
  /** 시작마을 광장 안(울타리 둘레, npcWalker.ts PLAZA_BOX) */
  inPlaza: boolean;
}

const OUTDOOR = new Set<string>(['plains', 'fishing', 'campfire', ...CITY_MAPS]);
const outdoors = (c: LineContext) => OUTDOOR.has(c.map);

/** 조건 태그 → 맞는지(03_v2 '장소·조건 및 대체', 07_v2 표). 여기 없는 태그가 붙은 줄은 쓰지 않는다. */
const TAG_TESTS: Readonly<Record<string, (c: LineContext) => boolean>> = {
  // 마을 화덕은 크리스마스 동안 트리로 바뀌어 없다. 캠프파이어 맵의 모닥불도 같은 줄을 쓴다(제가 정한 것).
  모닥불: (c) => (c.map === 'plains' && !XMAS) || c.map === 'campfire',
  '물건 관찰': (c) => c.map === 'mart' || c.map === 'smithy',
  조명: (c) => outdoors(c) && c.lampsOn,
  가로등: (c) => c.map === 'plains',
  '야외 주민 관측': (c) => c.map === 'plains' && (c.hour >= 19 || c.hour < 6) && c.othersSeen >= 2,
  걷기: (c) => c.walking,
  '걷는 중': (c) => c.walking,
  앉음: (c) => c.sitting,
  '빈 자리': (c) => c.freeSeatNear,
  '앉음 가능': (c) => !c.walking && !c.sitting && c.freeSeatNear,
  '광장 도착': (c) => c.arrivedPlaza,
  '상점 앞': (c) => c.map === 'plains' && c.nearShop,
  '눈 내림': (c) => outdoors(c) && c.snowing,
  '눈 쌓임': (c) => SNOW && c.map === 'plains',
  // 때(ChatGPT 답 2절, 한국 시각): 아침 06~11, 낮 11~17, 노을 17~19, 밤 19~04, 새벽 04~06
  아침: (c) => c.hour >= 6 && c.hour < 11,
  낮: (c) => c.hour >= 11 && c.hour < 17,
  노을: (c) => c.hour >= 17 && c.hour < 19,
  밤: (c) => c.hour >= 19 || c.hour < 4,
  새벽: (c) => c.hour >= 4 && c.hour < 6,
  '해 지기 전': (c) => c.hour >= 5 && c.hour < 17,
  봄: (c) => c.month >= 3 && c.month <= 5,
  여름: (c) => c.month >= 6 && c.month <= 8,
  가을: (c) => c.month >= 9 && c.month <= 11,
  겨울: (c) => c.month === 12 || c.month <= 2,
  크리스마스: (c) => c.month === 12 && (c.day === 24 || c.day === 25),
  새해: (c) => c.month === 1 && c.day === 1,
  // 곳(ChatGPT 답 2·3절)
  // 1211b: 예전 '광장·낮'과 '마을 길'을 합친 것. 시작마을 맵 어디서든(실내는 다른 맵이라 빠진다)
  '마을 야외': (c) => c.map === 'plains',
  광장: (c) => c.map === 'plains' && c.inPlaza,
  야외: outdoors,
  눈: (c) => outdoors(c) && c.snowing,
  '실제 앉음': (c) => c.sitting,
  '잠깐 멈춤': (c) => !c.walking,
  // 3단계 첫 만남 슬롯(한지우 '잠깐 쉬고 있었어요.'): 걷지 않을 때(서 있거나 앉음, 제가 정한 것)
  휴식: (c) => !c.walking,
  상점: (c) => c.map === 'mart',
  농협: (c) => c.map === 'farmcoop',
  낚시터: (c) => c.map === 'fishing',
  카페: (c) => c.map === 'tower1',
  캠프파이어: (c) => c.map === 'campfire',
  대장간: (c) => c.map === 'smithy',
};
const DIALOG = '대화창 전용';
const ASIDE = '혼잣말 허용';
const ASIDE_MAX = 24;

interface Line {
  text: string;
  tags: readonly string[];
}

function parse(raw: string): Line {
  const tags: string[] = [];
  const text = raw.replace(/\s*\[([^\]]+)\]/g, (_, tag: string) => {
    tags.push(tag.trim());
    return '';
  });
  return { text: text.trim(), tags };
}

const residentParsed = new Map(Object.entries(RESIDENT_LINES).map(([id, lines]) => [id, lines.map(parse)]));
const asideParsed = new Map(Object.entries(RESIDENT_ASIDES).map(([id, lines]) => [id, lines.map(parse)]));
const GREETINGS = new Set([GREETING, ...Object.values(RESIDENT_GREETINGS)]);
/** DB에서 받은 주민의 첫 인사(addResidentWords) */
const dbGreetings = new Map<string, string>();
/** 주민 첫 인사 */
export const residentGreeting = (id: string) => RESIDENT_GREETINGS[id] ?? dbGreetings.get(id) ?? GREETING;
/** 인사 줄인지(바로 앞 줄 기억에 넣지 않는다) */
export const isGreeting = (text: string) => GREETINGS.has(text);
const passerParsed = PASSER_LINES.map(parse);

/** talk: 내가 말을 걸 때(말풍선), chatter: 먼저 말할 때, dialog: 대화창(3단계, [대화창 전용]·물음표 줄도 씀) */
export type LineMode = 'talk' | 'chatter' | 'dialog';

function usable(line: Line, mode: LineMode, c: LineContext) {
  let aside = false;
  for (const tag of line.tags) {
    if (tag === DIALOG) {
      if (mode !== 'dialog') return false;
      continue;
    }
    if (tag === ASIDE) {
      aside = true;
      continue;
    }
    const test = TAG_TESTS[tag];
    if (!test || !test(c)) return false;
  }
  if (mode === 'chatter' && /[?？]/.test(line.text) && !(aside && line.text.length <= ASIDE_MAX)) return false;
  return true;
}

/**
 * 같은 낱말이 든 줄이 화면에서 잇따라 나오지 않게, 누가 했든 바로 앞 3줄을 기억한다
 * (PM 2026-12-11: 예전 대본의 '따뜻한' 줄은 두되 연달아 나오지 않게).
 */
const REPEAT_WORDS = ['따뜻한'];
const heard: string[] = [];
export function noteHeard(text: string) {
  heard.push(text);
  if (heard.length > 3) heard.shift();
}
/** 바로 앞 3줄에 같은 낱말이 있어 지금은 피할 줄인지 */
export function heardWord(text: string) {
  return REPEAT_WORDS.some((word) => text.includes(word) && heard.some((h) => h.includes(word)));
}

/** 쓸 수 있는 줄 가운데 바로 앞 줄들(recent)을 빼고 하나. 다 빠지면 바로 앞 한 줄만 뺀다. 없으면 null */
function choose(lines: readonly Line[], mode: LineMode, c: LineContext, recent: readonly string[]): string | null {
  const ok = lines.filter((line) => usable(line, mode, c)).map((line) => line.text);
  if (!ok.length) return null;
  const last = recent[recent.length - 1];
  let pool = ok.filter((text) => !recent.includes(text));
  if (!pool.length) pool = ok.filter((text) => text !== last);
  if (!pool.length) pool = ok;
  const unheard = pool.filter((text) => !heardWord(text));
  if (unheard.length) pool = unheard;
  const text = pool[Math.floor(Math.random() * pool.length)];
  noteHeard(text);
  return text;
}

/**
 * 주민 한 줄(없으면 null). recent는 그 주민이 바로 앞에 한 줄들.
 * 말을 걸 때는 '일반 1~8'에서 고르고 맞는 줄이 없으면 혼잣말 줄, 먼저 말할 때는 둘을 함께 놓고 고른다.
 */
export function residentLine(id: string, mode: LineMode, c: LineContext, recent: readonly string[]) {
  const lines = residentParsed.get(id) ?? [];
  const asides = asideParsed.get(id) ?? [];
  if (mode === 'talk') return choose(lines, mode, c, recent) ?? choose(asides, mode, c, recent);
  return choose([...lines, ...asides], mode, c, recent);
}

/** 행인 한 줄(없으면 null) */
export function passerLine(c: LineContext, recent: readonly string[], mode: LineMode = 'chatter') {
  return choose(passerParsed, mode, c, recent);
}

/**
 * 주민 친밀도 슬롯(2026-12-11 3단계, 기획 03_RESIDENT_PROFILES_DIALOGUE_v2.md 첫 만남·친숙·친구 1~2 그대로, 모두 [대화창 전용]).
 * 결과를 확인할 수 없는 줄([해당 만남 결과]·[해당 대화 결과]·[S12 완료])은 TAG_TESTS에 없어 쓰지 않는다(03_v2 '장소·조건 및 대체').
 */
const RESIDENT_BONDS: Readonly<Record<string, { first: string; familiar: string; friends: readonly string[] }>> = {
  resident_01: {
    first: '처음 보는 얼굴이군. 여기 사는가? [대화창 전용]',
    familiar: '또 만났군. 잠깐 앉았다 가게. [앉음][빈 자리] [대화창 전용]',
    friends: ['정우 그 친구는 물고기보다 자리를 더 많이 바꾸더군. [해당 만남 결과] [대화창 전용]', '대장장이와는 말이 없어도 시간이 잘 간다네. [대화창 전용]'],
  },
  resident_02: {
    first: '처음 보는 분이네. 편하게 지내요. [대화창 전용]',
    familiar: '또 만났네. 요즘은 잘 지내? [대화창 전용]',
    friends: ['소희한테 들은 이야기가 하나 있는데, 확인부터 해 봐야겠어. [해당 대화 결과] [대화창 전용]', '바쁠 땐 장보는 것도 나눠서 하면 돼. [대화창 전용]'],
  },
  resident_03: {
    first: '안녕하세요. 꽃을 좋아하세요? [대화창 전용]',
    familiar: '또 뵙네요. 요즘은 어떤 꽃이 눈에 들어오세요? [대화창 전용]',
    friends: ['은채 씨가 꽃을 그리는 걸 보면 저도 자세히 보게 돼요. [대화창 전용]', '흙 묻는 건 괜찮은데 신발에 돌이 들어가는 건 싫어요. [대화창 전용]'],
  },
  resident_04: {
    first: '안녕하세요. 낚시 좋아하십니까? [대화창 전용]',
    familiar: '또 뵙네요. 오늘은 어디에 가실 겁니까? [대화창 전용]',
    friends: ['영수 어르신은 제 낚시 실력을 아주 잘 아세요. [대화창 전용]', '경주 진행자는 달팽이도 빠르다고 주장하더군요. [대화창 전용]'],
  },
  resident_05: {
    first: '안녕하세요! 마을 구경 중이세요? [대화창 전용]',
    familiar: '또 만났네요! 잠깐 이야기하고 갈래요? [대화창 전용]',
    friends: ['수빈이와 만나기로 한 날은 책 이야기부터 듣게 돼요. [대화창 전용]', '저는 궁금한 게 생기면 일단 물어봐요. [대화창 전용]'],
  },
  resident_06: {
    first: '안녕하세요. 여기 앉으셔도 돼요. [앉음][빈 자리] [대화창 전용]',
    familiar: '또 뵙네요. 오늘은 여유가 있으신가요? [대화창 전용]',
    friends: ['은채 씨가 그림을 그리는 동안 저는 책을 읽곤 해요. [대화창 전용]', '다희와 있으면 굳이 말을 많이 하지 않아도 돼요. [대화창 전용]'],
  },
  resident_07: {
    first: '처음 뵙겠습니다. 이곳엔 볼 게 많군요. [대화창 전용]',
    familiar: '또 뵙네요. 최근에 재미있는 물건을 보셨나요? [대화창 전용]',
    friends: ['견습 대장장이가 만든 물건이라면 과정부터 듣고 싶습니다. [대화창 전용]', '대장장이에게 너무 많이 물으면 조금 눈치가 보입니다. [대화창 전용]'],
  },
  resident_08: {
    first: '안녕하세요. 산책 중이세요? [대화창 전용]',
    familiar: '또 만났네요. 오늘은 어디까지 걸으셨어요? [대화창 전용]',
    friends: ['병철 씨는 늦은 시간에 자주 보이는 분이에요. [대화창 전용]', '수빈이와는 조용한 자리를 찾는 취향이 비슷해요. [대화창 전용]'],
  },
  resident_09: {
    first: '안녕하세요. 혹시 그림 좋아하세요? [대화창 전용]',
    familiar: '또 뵙네요. 오늘은 어떤 풍경이 좋았어요? [대화창 전용]',
    friends: ['수빈 씨와 있으면 그림에 집중하기 편해요. [대화창 전용]', '유나 씨는 제가 놓친 작은 꽃도 잘 찾아요. [대화창 전용]'],
  },
  resident_10: {
    first: '안녕하십니까. 산책 나오셨나요? [대화창 전용]',
    familiar: '또 뵙는군요. 오늘도 한 바퀴 어떠십니까? [대화창 전용]',
    friends: ['홀짝 딜러와는 사소한 기록도 비교하게 됩니다. [대화창 전용]', '지우 씨에게 아침 산책을 권했더니 오후에 보자더군요. [S12 완료] [대화창 전용]'],
  },
  resident_11: {
    first: '안녕하세요. 이곳에는 자주 오세요? [대화창 전용]',
    familiar: '또 뵙네요. 오늘은 어떤 하루였어요? [대화창 전용]',
    friends: ['미숙 언니는 상점 물건 사정을 잘 알아요. [대화창 전용]', '확실하지 않은 이야기는 그냥 넘기는 편이 낫겠어요. [대화창 전용]'],
  },
  resident_12: {
    first: '안녕하십니까. [대화창 전용]',
    familiar: '또 뵙는군요. 잘 지내셨습니까? [대화창 전용]',
    friends: ['다희 씨도 밤에 자주 걷더군요. [대화창 전용]', '대장장이와는 말을 많이 하지 않아도 됩니다. [대화창 전용]'],
  },
  resident_13: {
    first: '안녕하세요. 잠깐 쉬고 있었어요. [휴식] [대화창 전용]',
    familiar: '또 만났네요. 오늘은 어디 가세요? [대화창 전용]',
    friends: ['재혁 씨의 아침은 제 하루와 좀 다르더라고요. [대화창 전용]', '영수 어르신은 쉬기 좋은 자리를 잘 아세요. [대화창 전용]'],
  },
};

/** 가까운 친구 단계의 친구 슬롯 뒤 마무리 한 줄(07_v2 '신규 주민 추가 조합'). [이동 예정]은 TAG_TESTS에 없어 쓰지 않는다. */
const CLOSINGS = ['또 봐요.', '천천히 다녀오세요.', '저는 이만 가 볼게요. [이동 예정]'].map(parse);
/** 마무리 줄을 붙이는 몫(07_v2 '선택 가능', 제가 정한 것) */
const CLOSING_PCT = 50;

const bondParsed = new Map<string, { first: Line; acquaint?: Line; familiar: Line; friends: Line[] }>(
  Object.entries(RESIDENT_BONDS).map(([id, b]) => [id, { first: parse(b.first), familiar: parse(b.familiar), friends: b.friends.map(parse) }]),
);
/**
 * DB에 글이 있는 주민(2026-12-26에 늘린 여덟, net/npcContent.ts)의 대사를 위 표들과 같은 꼴로 넣는다.
 * 때·철·날 줄에는 그 조건 태그를 붙인다. newcomer는 첫 만남, familiar는 친숙, friend와 close는 친구 1·2, acquaint는 안면 단계의 줄이다.
 */
export function addResidentWords(id: string, words: NpcWords) {
  if (!/^resident_\d+$/.test(id) || RESIDENT_LINES[id]) return;
  const line = (raw: NpcLine, ...tags: string[]): Line[] => {
    const l = typeof raw === 'string' ? { text: raw } : raw;
    if (!l.text) return [];
    return [{ text: l.text, tags: [...tags, ...('dialog' in l && l.dialog ? [DIALOG] : []), ...('aside' in l && l.aside ? [ASIDE] : [])] }];
  };
  const { greet, always, phase, season, day, newcomer } = words.lines;
  const hello = line(greet)[0]?.text ?? GREETING;
  dbGreetings.set(id, hello);
  GREETINGS.add(hello);
  residentParsed.set(id, [
    ...always.flatMap((l) => line(l)),
    ...line(phase.morning, '아침'), ...line(phase.noon, '낮'), ...line(phase.sunset, '노을'), ...line(phase.night, '밤'), ...line(phase.dawn, '새벽'),
    ...line(season.spring, '봄'), ...line(season.summer, '여름'), ...line(season.autumn, '가을'), ...line(season.winter, '겨울'),
    ...line(day.xmas, '크리스마스'), ...line(day.newyear, '새해'),
  ]);
  asideParsed.set(id, words.nights.flatMap((text) => line(text)));
  const [first, acquaint, familiar, friend, close] = [newcomer, words.bond.acquaint, words.bond.familiar, words.bond.friend, words.bond.close].map((l) => line(l, DIALOG)[0] ?? { text: hello, tags: [DIALOG] });
  bondParsed.set(id, { first, acquaint, familiar, friends: [friend, close] });
}
/** 줄에 때·곳·행동 조건이 붙었는지(채널 표시 둘은 빼고) */
const conditioned = (line: Line) => line.tags.some((tag) => tag !== DIALOG && tag !== ASIDE);

/**
 * 주민 대화창 본문(한 줄, 가까운 친구 단계의 친구 줄이면 마무리 한 줄이 더 붙기도 함). 기획 01_SYSTEM_v2 '명시적 대화' 차례와 슬롯 단계표(F-21).
 * - 계정 첫 만남(first): 첫 만남 줄. 조건이 맞지 않으면 '안녕하세요.'(03_v2, 첫 만남 기록은 서버에 남음).
 * - 그다음 차례: 지금 단계 슬롯(친구부터 친구 1~2, 친숙은 친숙) > 아래 단계 슬롯(친구부터의 친숙) > 조건이 붙은 일반 줄(때·곳·행동) > 일반 줄 > 혼잣말 줄.
 *   앞 차례에 쓸 줄이 없으면 다음 차례. 진행 중 사건(4단계)·특별한 날 슬롯은 주민에게 아직 없다. 안면은 일반만(03_v2 안면 슬롯 없음).
 * - recent(그 주민 대화창 바로 앞 5줄과 말풍선 바로 앞 줄들)는 빼고 고른다. points가 null(모름)이면 단계 슬롯 없이 고른다.
 */
export function residentDialogLine(id: string, points: number | null, first: boolean, c: LineContext, recent: readonly string[]): string[] {
  const bond = bondParsed.get(id);
  if (first) return [bond && usable(bond.first, 'dialog', c) ? bond.first.text : GREETING];
  const stage = points === null ? 0 : affinityStage(points);
  const tiers: (readonly Line[])[] = [];
  if (bond && stage >= 3) tiers.push(bond.friends, [bond.familiar]);
  else if (bond && stage === 2) tiers.push([bond.familiar]);
  else if (bond?.acquaint && stage === 1) tiers.push([bond.acquaint]);
  const general = residentParsed.get(id) ?? [];
  tiers.push(general.filter(conditioned), general.filter((line) => !conditioned(line)), asideParsed.get(id) ?? []);
  const ok = (line: Line) => usable(line, 'dialog', c);
  let pick: Line | undefined;
  for (const tier of tiers) {
    const pool = tier.filter((line) => ok(line) && !recent.includes(line.text) && !heardWord(line.text));
    if (pool.length) {
      pick = pool[Math.floor(Math.random() * pool.length)];
      break;
    }
  }
  if (!pick) {
    const last = recent[recent.length - 1];
    const pool = [...general, ...(asideParsed.get(id) ?? [])].filter((line) => ok(line) && line.text !== last);
    pick = pool[Math.floor(Math.random() * pool.length)];
  }
  if (!pick) return [GREETING];
  noteHeard(pick.text);
  const out = [pick.text];
  if (stage === 4 && bond?.friends.includes(pick) && Math.random() * 100 < CLOSING_PCT) {
    const closings = CLOSINGS.filter(ok);
    if (closings.length) out.push(closings[Math.floor(Math.random() * closings.length)].text);
  }
  return out;
}
