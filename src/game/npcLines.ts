/**
 * 직업 NPC 대사(2026-12-10 NPC 생활 시스템 1단계, 기획 ITS_NPC_DESIGN 02_EXISTING_DIALOGUE_v2.md "적용 대사" 그대로: 유지 76, 교체 166, 의사 22슬롯).
 * 처음 대사는 2026-11-28 기획 세션 4 npc-lines-1128.md 5절(11명 × 22줄).
 * NPC마다 첫 인사 + 21줄: 늘 하는 말 8, 때 5(한국 시간), 계절 4, 날 2(크리스마스 12월 24~25일, 새해 첫날 1월 1일), 처음 온 사람 1, 단골 1.
 * 농협 직원 둘(coop, farm-coop)은 같은 사람이라 같은 대사다(npcLinesOf). 요리사(chef)는 배치되지 않아 쓰지 않는다(주방이 생길 때 붙임).
 *
 * 조건 표시(02_v2 줄 끝 태그. 글자에 넣지 않고 따로 적어 화면에는 나오지 않는다):
 * - dlg(...) = [대화창 전용]: 대화창(3단계)에서만 쓴다. 대화창이 생기기 전에는 어디에도 띄우지 않고, 첫 인사면 SAFE_GREET를 띄운다.
 * - aside(...) = [혼잣말 허용]: 물음표가 있어도 NPC가 먼저 거는 말풍선에 써도 된다.
 * - hold(...) = 보류(2026-12-10 사용자 결정 "'확인하실 수 있습니다' 셋만 빼기"): 할 수 있는 일을 알리는 말이라 어디에도 띄우지 않는다.
 *   대본에서 지우지 않고 기획(ChatGPT)이 다른 말로 바꿀 자리로 둔다(본 checkout docs/balance/ITS_NPC_DESIGN/CLAUDE_REQUEST_STEP1.md).
 *   2026-12-11 ChatGPT 답 5절(CHATGPT_REPLY_1211.md)로 보류 셋과 노동청 직원 때 밤·견습 대장장이 처음 온 사람 줄을 바꿔 지금은 보류 줄이 없다.
 * - 짧은 첫 인사(NPC_SHORT_GREET)와 밤 혼잣말(NPC_NIGHT_ASIDES)은 같은 답 1-3·4절이다(맨 아래).
 * - 물음표가 있는 그 밖의 줄은 내가 말을 걸 때만 쓴다(먼저 거는 말풍선에는 안 씀).
 * 처음 온 사람·단골 줄은 친밀도(3단계)로 고른다. 그 전에는 쓰지 않는다(02_v2 채널 규칙). 고르는 법은 npcs.ts NpcCrew.pickLine.
 */

export type TalkPhase = 'morning' | 'noon' | 'sunset' | 'night' | 'dawn';
export type TalkSeason = 'spring' | 'summer' | 'autumn' | 'winter';
export type TalkDay = 'xmas' | 'newyear';

/** 한 줄. 표시가 없는 줄은 글자만 쓴다. */
export interface TaggedLine {
  readonly text: string;
  /** [대화창 전용] */
  readonly dialog?: true;
  /** [혼잣말 허용] */
  readonly aside?: true;
  /** 보류: 바꿀 말이 올 때까지 어디에도 띄우지 않는다 */
  readonly hold?: true;
}
export type NpcLine = string | TaggedLine;

export interface NpcLines {
  greet: NpcLine;
  always: readonly NpcLine[];
  phase: Readonly<Record<TalkPhase, NpcLine>>;
  season: Readonly<Record<TalkSeason, NpcLine>>;
  day: Readonly<Record<TalkDay, NpcLine>>;
  newcomer: NpcLine;
  regular: NpcLine;
}

/** 대화창이 없을 때 띄우는 첫 인사(02_v2 채널 규칙 "24자 이내 안전 인사", 예전 첫 인사) */
export const SAFE_GREET = '어서 오세요.';

const dlg = (text: string): TaggedLine => ({ text, dialog: true });
const aside = (text: string): TaggedLine => ({ text, aside: true });

export const NPC_LINES: Readonly<Record<string, NpcLines>> = {
  'shopkeeper': {
    greet: dlg('어서 오세요. 무엇을 찾으세요?'),
    always: [
      '천천히 보세요.',
      '필요한 게 있으면 말씀하세요.',
      '또 오셨군요. 지난번에 뭘 사셨더라.',
      dlg('물건은 전부 정리했어요. 찾는 건 또 다른 문제지만요.'),
      dlg('오늘은 어떤 물건을 가져오셨어요?'),
      '선반을 닦다가 잃어버린 연필을 찾았어요.',
      '가게에 앉아 있으면 하루가 제법 빠르답니다.',
      '계산은 여기서 해 드릴게요.',
    ],
    phase: {
      morning: '좋은 아침이에요.',
      noon: dlg('점심은 드셨어요?'),
      sunset: '해 질 무렵에는 가게가 한결 조용해져요.',
      night: '늦은 시간에도 필요한 물건은 말씀하세요.',
      dawn: '새벽에는 정리하기가 좋더군요.',
    },
    season: {
      spring: '봄에는 진열대도 조금 밝게 꾸미고 싶어요.',
      summer: '오늘도 덥네요.',
      autumn: '바람이 선선해졌어요.',
      winter: dlg('밖이 많이 춥죠?'),
    },
    day: { xmas: '메리 크리스마스예요.', newyear: '새해 복 많이 받으세요.' },
    newcomer: dlg('마을에는 처음 오셨어요?'),
    regular: '이젠 가게를 구석구석 다 아시겠군요.',
  },
  'smith': {
    greet: dlg('무기를 보러 왔습니까?'),
    always: [
      '손볼 무기가 있으면 보여 주십시오.',
      '화로는 준비되어 있습니다.',
      '망치 소리가 시끄러울 겁니다.',
      '급하게 두드리면 쇠도 말을 안 듣지요.',
      '잘 손질한 무기는 오래 갑니다.',
      '모루 앞은 뜨거우니 조심하세요.',
      dlg('쇠 냄새는 익숙해지면 그리 신경 쓰이지 않습니다.'),
      '용건을 말씀하십시오.',
    ],
    phase: {
      morning: '아침에는 먼저 연장을 점검합니다.',
      noon: '화로 앞에서는 한낮이 더 길게 느껴지는군요.',
      sunset: '저녁에는 연장부터 정리해야지요.',
      night: '밤이라고 쇠가 식는 건 아닙니다.',
      dawn: '새벽엔 모루가 유난히 차갑군요.',
    },
    season: {
      spring: '봄에는 밖에서 쉬고 싶을 때도 있습니다.',
      summer: '여름엔 화로 앞이 힘들어요.',
      autumn: '일하기 좋은 날씨예요.',
      winter: '겨울엔 여기가 제일 따뜻해요.',
    },
    day: { xmas: '크리스마스군요. 오늘도 안전하게 작업합시다.', newyear: '올해도 좋은 무기를 만들겠습니다.' },
    newcomer: dlg('대장간은 처음이세요?'),
    regular: dlg('자주 보는 얼굴이군요. 무기는 잘 관리하고 있습니까?'),
  },
  'apprentice': {
    greet: dlg('어서 오세요! 무기를 살펴보실래요?'),
    always: [
      '무기 보고 가세요.',
      '제가 닦아 둔 무기들이에요.',
      '오늘은 어제보다 좀 나아졌으면 좋겠네요.',
      '스승님은 저쪽에 계세요.',
      '언젠가는 스승님처럼 망치를 다룰 거예요.',
      dlg('마음에 드는 게 있으세요?'),
      dlg('진열을 바꾸면 같은 무기도 달라 보이더라고요.'),
      dlg('스승님 몰래 망치를 들어 봤는데 꽤 무겁더군요.'),
    ],
    phase: {
      morning: '아침엔 청소부터 합니다. 그것도 수련이래요.',
      noon: dlg('점심은 든든하게 먹어야 힘이 나는데 말이에요.'),
      sunset: '해가 지면 화로가 더 밝아 보여요.',
      night: '밤에는 칼날이 유난히 잘 보이는 것 같아요.',
      dawn: '스승님은 이 시간에도 부지런하시죠.',
    },
    season: {
      spring: '바람이 따뜻해졌어요.',
      summer: '여름엔 땀이 멈추질 않아요.',
      autumn: '가을이라 일하기 좋아요.',
      winter: '겨울에는 손이 굳지 않게 조심해야 해요.',
    },
    day: { xmas: '메리 크리스마스예요!', newyear: dlg('올해는 제 이름을 새긴 무기를 만들고 싶어요.') },
    newcomer: '아직 배우는 중인 견습생입니다.',
    regular: dlg('또 오셨군요! 제 솜씨도 조금은 늘었겠죠?'),
  },
  'labor': {
    greet: dlg('어서 오십시오. 일자리를 알아보러 오셨습니까?'),
    always: [
      '일할 곳을 찾으시는군요.',
      dlg('오늘은 어느 작업장을 살펴보실 건가요?'),
      '서류는 정리해도 정리해도 늘어나는군요.',
      '수고하셨습니다. 잠시 쉬셔도 좋습니다.',
      '필요한 일이 생기면 다시 들르십시오.',
      '일자리는 많습니다. 제 일도 그렇군요.',
      '잠깐 쉬었다 가셔도 돼요.',
      '도장이 없으면 하루가 훨씬 길어질 겁니다.',
    ],
    phase: {
      morning: '이른 시간부터 일자리를 찾으시는군요.',
      noon: '점심 뒤에는 서류부터 다시 살펴봐야겠습니다.',
      sunset: dlg('하루가 금세 지나가는군요. 서류는 그대로인데.'),
      night: '밤에도 서류는 쌓이는군요.',
      dawn: '새벽에도 창구는 열려 있어요.',
    },
    season: {
      spring: '봄에는 밖에서 일하기가 한결 낫겠군요.',
      summer: '더운데 무리하지 마세요.',
      autumn: '가을은 일하기 딱 좋아요.',
      winter: '추운 날엔 몸부터 충분히 녹이십시오.',
    },
    day: { xmas: dlg('크리스마스군요. 작업 중에는 안전에 유의하십시오.'), newyear: '새해에도 잘 부탁드립니다.' },
    newcomer: '처음 오셨으면 천천히 보세요.',
    regular: dlg('익숙한 얼굴이군요. 오늘은 어떤 일을 하실 겁니까?'),
  },
  'coop': {
    greet: dlg('어서 오세요. 씨앗을 살펴보러 오셨습니까?'),
    always: [
      dlg('씨앗 보러 오셨어요?'),
      '밭은 서두른다고 빨리 자라지 않지요.',
      '흙은 손을 대 보면 상태를 알 수 있답니다.',
      dlg('농사일을 하다 보면 쉴 때도 중요하다는 걸 배웁니다.'),
      '씨앗은 보기보다 귀한 물건입니다.',
      '한 번 심어 놓으면 매일 궁금해지지요.',
      dlg('작물은 잘 자라고 있나요?'),
      '흙 묻은 장화라면 제 것도 만만치 않습니다.',
    ],
    phase: {
      morning: '아침엔 작물 상태부터 확인하는 게 좋습니다.',
      noon: '한낮에는 잠깐 쉬어도 괜찮지요.',
      sunset: '해 질 때의 밭은 유난히 차분합니다.',
      night: dlg('밤에는 밭을 생각하지 않으려고 해도 쉽지 않네요.'),
      dawn: '일찍 일어나는 건 농사일 덕에 익숙합니다.',
    },
    season: {
      spring: dlg('봄에는 어떤 씨앗부터 심을지 고민하게 됩니다.'),
      summer: '햇볕이 뜨거워요.',
      autumn: '가을엔 수확한 작물을 보는 재미가 있지요.',
      winter: '추운데 감기 조심하세요.',
    },
    day: { xmas: '크리스마스엔 따뜻한 감자가 생각나는군요.', newyear: '올해도 농사 잘 지어 봅시다.' },
    newcomer: dlg('농장은 처음이세요?'),
    regular: '이젠 씨앗 고르는 데도 익숙하시겠군요.',
  },
  'clerk': {
    greet: dlg('어서 오십시오. 시세를 확인하시겠습니까?'),
    always: [
      '숫자는 차분히 다뤄야 하지요.',
      dlg('숫자를 오래 보면 꿈에서도 나올 것 같습니다.'),
      '천천히 보셔도 돼요.',
      '숫자가 가만히 있는 날은 없군요.',
      '거래 도와드릴게요.',
      '바쁜 날일수록 기록을 꼼꼼히 남겨야 합니다.',
      dlg('커피 한 잔이 있으면 계산하기가 좀 수월합니다.'),
      '서두르지 않으셔도 돼요.',
    ],
    phase: {
      morning: '좋은 아침입니다.',
      noon: dlg('오후가 되면 숫자가 더 많아 보이는 기분입니다.'),
      sunset: '저녁에는 기록부터 정리하고 싶군요.',
      night: '밤에는 생각을 정리하기 좋군요.',
      dawn: '새벽에는 한결 조용해서 집중하기 좋군요.',
    },
    season: {
      spring: '봄에도 숫자는 여전합니다.',
      summer: '실내라 다행입니다. 더위에는 약해서요.',
      autumn: '가을에는 산책하기 좋다더군요.',
      winter: '몸 녹이고 가세요.',
    },
    day: { xmas: '메리 크리스마스입니다.', newyear: '새해 복 많이 받으세요.' },
    newcomer: dlg('거래소는 처음이세요?'),
    regular: dlg('자주 오시는군요. 오늘도 천천히 확인하십시오.'),
  },
  'dealer-ladder': {
    greet: dlg('어서 오십시오. 사다리 게임을 보러 오셨나요?'),
    always: [
      '선을 긋는 일도 정성이 필요하지요.',
      '줄은 제가 그어 드릴게요.',
      '천천히 고르세요.',
      '익숙한 얼굴이군요.',
      '판은 준비되어 있습니다.',
      '결과를 미리 알 수는 없지요.',
      '선을 똑바로 긋는 게 생각보다 어렵답니다.',
      '구경만 하셔도 괜찮습니다.',
    ],
    phase: {
      morning: '아침에는 판을 정리하기 좋습니다.',
      noon: '한낮에는 시간이 유난히 길게 느껴지네요.',
      sunset: '저녁이 되었군요.',
      night: '밤이 깊었네요.',
      dawn: '새벽에는 조용하군요.',
    },
    season: {
      spring: '봄에는 밖으로 나가 보고 싶어집니다.',
      summer: '안쪽은 비교적 시원합니다.',
      autumn: '가을이네요. 쉬엄쉬엄 하세요.',
      winter: '밖이 춥군요. 따뜻하게 쉬어 가십시오.',
    },
    day: { xmas: '메리 크리스마스입니다.', newyear: '올해도 잘 부탁드립니다.' },
    newcomer: '처음이시면 천천히 보세요.',
    regular: '오랜만입니다. 안부나 나눠도 좋지요.',
  },
  'dealer-oddeven': {
    greet: '어서 오십시오. 홀짝판은 저쪽입니다.',
    always: [
      '구슬 수를 미리 알 수는 없습니다.',
      '마음 정하시면 말씀하세요.',
      '오늘도 오셨네요.',
      '천천히 살펴보셔도 됩니다.',
      '판은 깨끗하게 닦아 뒀어요.',
      '그릇을 닦는 데에는 누구보다 자신 있습니다.',
      '서두르지 않으셔도 돼요.',
      '판을 가지런히 두면 마음이 편합니다.',
    ],
    phase: {
      morning: '아침엔 그릇부터 닦습니다.',
      noon: '낮에는 정리할 물건이 좀 많군요.',
      sunset: '벌써 해가 지네요.',
      night: '늦었군요. 무리하실 필요는 없습니다.',
      dawn: '새벽에는 실내도 조용합니다.',
    },
    season: {
      spring: dlg('봄바람 쐬고 오셨어요?'),
      summer: '더운데 시원하게 쉬세요.',
      autumn: '선선한 날이네요.',
      winter: '손이 시리면 잠시 녹이고 가십시오.',
    },
    day: { xmas: '즐거운 크리스마스예요.', newyear: '새해 복 많이 받으세요.' },
    newcomer: dlg('홀짝은 처음이세요?'),
    regular: dlg('요즘 자주 뵙는군요. 잘 지내셨습니까?'),
  },
  'host-snail': {
    greet: dlg('어서 오세요! 달팽이 경주를 보러 오셨나요?'),
    always: [
      '달팽이 세 마리가 경주합니다.',
      '달팽이들이 준비 중이에요.',
      '달팽이에게도 식사 시간은 중요하지요.',
      '경주로는 매일 닦아요.',
      '저 녀석은 낯을 좀 가려요. 아마도요.',
      aside('달팽이들은 응원을 알아들을까요?'),
      '구경만 하셔도 좋아요.',
      '요즘은 달팽이를 구별하는 연습 중입니다.',
    ],
    phase: {
      morning: '달팽이도 아침잠이 있는 모양이에요.',
      noon: '한낮에는 그늘이 필요하겠군요.',
      sunset: dlg('해가 저물면 달팽이도 쉬고 싶겠죠?'),
      night: '이 시간에는 저도 조금 느려집니다.',
      dawn: '달팽이와 오래 지내면 시간 감각이 달라져요.',
    },
    season: {
      spring: dlg('봄에는 달팽이도 기분이 좋을까요?'),
      summer: '더위는 달팽이에게도 조심해야 할 일입니다.',
      autumn: '가을에는 낙엽이 많아지겠군요.',
      winter: '추워서 달팽이 집을 덮었어요.',
    },
    day: { xmas: dlg('달팽이에게도 크리스마스 모자가 있으면 좋겠어요.'), newyear: dlg('올해 목표는 달팽이 이름을 모두 기억하는 겁니다.') },
    newcomer: dlg('경주는 처음 보세요?'),
    regular: dlg('또 오셨군요. 저 달팽이들은 구별하실 수 있나요?'),
  },
  'barista': {
    greet: dlg('어서 오세요! 커피 드시러 오셨어요?'),
    always: [
      "ITS'room에 오신 걸 환영해요.",
      dlg('오늘은 뭘 드시고 싶으세요?'),
      '요즘 맛있는 빵을 찾는 재미에 빠졌어요.',
      dlg('혹시 괜찮은 음식점 아세요?'),
      dlg('커피랑 잘 어울리는 과자가 뭔지 고민하고 있어요.'),
      '편하신 곳에 앉으셔도 돼요.',
      dlg('점심을 먹었는데 벌써 저녁 메뉴가 고민이에요.'),
      '맛있는 곳을 알게 되면 꼭 알려 주세요.',
    ],
    phase: {
      morning: '아침에는 커피에 빵 하나면 좋더라고요.',
      noon: dlg('오늘 점심은 뭐 드셨어요?'),
      sunset: dlg('저녁 메뉴 정하셨어요? 저는 아직이에요.'),
      night: '밤에는 이상하게 매운 음식이 생각나요.',
      dawn: '새벽에는 따끈한 빵이 더 맛있을 것 같아요.',
    },
    season: {
      spring: '봄에는 밖에서 간식을 먹고 싶어져요.',
      summer: '여름에는 시원한 디저트가 최고죠.',
      autumn: '가을에는 구운 밤이 생각나요.',
      winter: '이런 날은 뜨거운 국물 요리가 좋겠어요.',
    },
    day: { xmas: dlg('크리스마스엔 역시 케이크죠! 어떤 케이크를 좋아하세요?'), newyear: '올해는 맛있는 음식을 더 많이 찾아보려고요.' },
    newcomer: dlg('처음 오셨어요? 편하게 이야기하고 가세요.'),
    regular: dlg('오늘도 오셨네요! 요즘 먹어 본 것 중에 맛있었던 거 있어요?'),
  },
  'chef': {
    greet: dlg('어서 오세요. 무엇을 만들어 볼까요?'),
    always: [
      dlg('무엇을 만들어 볼까요?'),
      '냄비 뚜껑을 너무 자주 열면 안 됩니다.',
      '주방은 정리하는 데에도 손이 많이 가요.',
      '요리는 타이밍이 중요합니다.',
      '천천히 하세요. 불 조심하고요.',
      '요리책을 읽으면 배가 고파지더군요.',
      '맛은 직접 봐야 알지요.',
      '앞치마 끈 꼭 매세요.',
    ],
    phase: {
      morning: dlg('아침은 드셨어요?'),
      noon: dlg('점심은 잘 챙기셨나요?'),
      sunset: '저녁에는 따뜻한 한 접시가 좋겠습니다.',
      night: '밤참이 생각나는 시간이에요.',
      dawn: '새벽 주방은 조용해서 좋아요.',
    },
    season: {
      spring: '봄나물 생각이 나네요.',
      summer: '여름엔 불 앞이 덥네요.',
      autumn: '가을에는 재료 고르는 재미가 있습니다.',
      winter: '따뜻한 국물이 생각나요.',
    },
    day: { xmas: '크리스마스에는 특별한 음식을 만들고 싶군요.', newyear: '새해 복 많이 받으세요.' },
    newcomer: dlg('주방은 처음이세요?'),
    regular: dlg('오늘은 어떤 요리를 만들어 보실까요?'),
  },
  'doctor': {
    // 02_v2 채널 규칙: 의사 인사는 24자를 넘고 묻는 말이라 대화창 전용, 말풍선 인사는 '어서 오세요.'(SAFE_GREET).
    greet: dlg('어서 오세요. 어떤 모습으로 바꿔 보고 싶으십니까?'),
    always: [
      '사람마다 어울리는 모습이 다르지요.',
      '서두를 일은 아닙니다.',
      '거울 앞에서는 누구나 조금 오래 고민하지요.',
      '고개를 너무 숙이지 마십시오.',
      '차분히 결정하셔도 괜찮습니다.',
      '오늘은 자세를 살피는 일이 많군요.',
      '작은 변화도 눈에 띄는 법이지요.',
      '궁금한 점이 있다면 말씀하십시오.',
    ],
    phase: {
      morning: '아침에는 집중하기가 수월합니다.',
      noon: '잠시 쉬어 가는 것도 좋습니다.',
      sunset: '하루가 길게 느껴지는 날이 있지요.',
      night: '밤에는 진료실이 한결 조용합니다.',
      dawn: '새벽에는 실내가 조용하군요.',
    },
    season: {
      spring: '봄에는 가볍게 산책하기 좋습니다.',
      summer: '더운 날에는 물을 충분히 드십시오.',
      autumn: '바람이 선선할 때는 걷기 좋지요.',
      winter: '몸을 따뜻하게 하십시오.',
    },
    day: { xmas: '즐거운 크리스마스 보내십시오.', newyear: '새해에는 건강히 지내십시오.' },
    newcomer: '처음 뵙겠습니다.',
    regular: dlg('익숙한 얼굴이군요. 오늘은 무엇을 바꿔 볼까요?'),
  },
};

/** 같은 사람으로 치는 NPC(대사를 함께 씀) */
const SAME_AS: Readonly<Record<string, string>> = { 'farm-coop': 'coop' };

/** 대사를 묶는 id */
export function talkId(npcId: string) {
  return SAME_AS[npcId] ?? npcId;
}

export function npcLinesOf(npcId: string): NpcLines | undefined {
  return NPC_LINES[talkId(npcId)] ?? dbWords.get(npcId)?.lines;
}

/** DB에서 받은 NPC(언덕 맵, net/npcContent.ts)의 대사 한 벌 */
export interface NpcWords {
  lines: NpcLines;
  shortGreet: string;
  nights: readonly string[];
  bond: NpcBondLines;
}
const dbWords = new Map<string, NpcWords>();
export function addNpcWords(npcId: string, words: NpcWords) {
  dbWords.set(npcId, words);
}
/** 짧은 첫 인사, 밤 혼잣말, 단계 대사: 화면 코드에 있는 것이 먼저, 없으면 DB에서 받은 것(id는 talkId) */
export const shortGreetOf = (id: string): string | undefined => NPC_SHORT_GREET[id] ?? dbWords.get(id)?.shortGreet;
export const nightAsidesOf = (id: string): readonly string[] | undefined => NPC_NIGHT_ASIDES[id] ?? dbWords.get(id)?.nights;
export const bondLinesOf = (id: string): NpcBondLines | undefined => NPC_BOND_LINES[id] ?? dbWords.get(id)?.bond;

/** 직업 NPC 짧은 첫 인사(ChatGPT 답 1-3): 첫 인사가 대화창 전용인 NPC가 맵에서 처음 말을 걸 때 띄운다. 홀짝 딜러는 원래 첫 인사 그대로. */
export const NPC_SHORT_GREET: Readonly<Record<string, string>> = {
  'shopkeeper': '어서 오세요. 반갑습니다.',
  'smith': '어서 오십시오.',
  'apprentice': '어서 오세요!',
  'labor': '안녕하십니까.',
  'coop': '어서 와요.',
  'doctor': '안녕하세요. 어서 오십시오.',
  'clerk': '반갑습니다. 어서 오십시오.',
  'dealer-ladder': '어서 오셨군요.',
  'host-snail': '반갑습니다!',
  'barista': '어서 오세요! 반가워요.',
};

/** 직업 NPC 밤(19~04시) 혼잣말(ChatGPT 답 4절, 33줄). 먼저 거는 말풍선에만 쓴다. 농협 두 배치는 같은 줄. */
export const NPC_NIGHT_ASIDES: Readonly<Record<string, readonly string[]>> = {
  'shopkeeper': ['밤에는 가게도 한결 조용하네요.', '물건 수를 다시 세어 봐야지.', '빈 선반부터 정리해야겠군요.'],
  'smith': ['밤에도 손은 움직여야지.', '연장은 늘 가까이 둬야 합니다.', '쇠를 다루는 건 인내가 필요하죠.'],
  'apprentice': ['밤에는 더 집중이 잘돼요.', '망치질을 더 연습하고 싶어요.', '칼날을 한 번 더 살펴봐야지.'],
  'labor': ['서류를 다시 정리해야겠군요.', '밤에는 시간이 더디게 가는군요.', '오늘 날짜를 다시 살펴봐야겠군.'],
  'coop': ['내일 심을 씨앗을 생각 중이네.', '밤에도 작물 생각이 나는군.', '씨앗 봉투를 정리해야겠어.'],
  'doctor': ['밤에는 한결 차분해지는군요.', '기록을 조금 더 정리해야겠군요.', '잠시 눈을 쉬게 해야겠습니다.'],
  'clerk': ['늦은 시간엔 더 집중해야겠군.', '기록을 다시 읽어 봐야겠군요.', '작은 숫자도 놓치면 안 되지요.'],
  'dealer-ladder': ['밤도 제법 깊었군요.', '선을 가지런히 긋고 싶군요.', '잠시 눈을 쉬게 해야겠군.'],
  'dealer-oddeven': ['그릇을 한 번 더 닦아야지.', '판을 정돈해 두어야겠군.', '밤에는 차분히 일하는 게 좋지요.'],
  'host-snail': ['달팽이들의 식사가 신경 쓰이네요.', '경주로를 다시 살펴봐야겠어요.', '밤이 되니 저도 조금 졸리네요.'],
  'barista': ['밤에는 만두가 먹고 싶어요.', '구운 빵에 버터를 곁들이면 좋죠.', '달콤한 디저트가 먹고 싶어요.'],
};

/**
 * 직업 NPC 친밀도 슬롯(2026-12-11 3단계, 기획 07_DIALOGUE_EXPANSION_v2.md 첫 표 안면·친숙·친구·가까운 친구 그대로, 모두 [대화창 전용]). 단계 경계는 affinityScale.ts.
 * 대화창에서만 쓴다(npcs.ts NpcCrew.dialogLine). 처음 온 사람(newcomer)·단골(regular)은 위 NPC_LINES 슬롯이다.
 * 호감과 설렘을 드러내는 직업 NPC 여덟(DB content_npcs.romance, SQL 20261225600000_vn_talk.sql)의 friend, close는 2026-12-25에 그 말투로 바꿨다(제가 정한 것).
 * 같은 표의 혼잣말 칸은 쓰지 않는다(먼저 거는 말풍선 줄은 NPC_LINES·NPC_NIGHT_ASIDES).
 */
export interface NpcBondLines {
  /** 안면 */
  acquaint: string;
  /** 친숙 */
  familiar: string;
  /** 친구 */
  friend: string;
  /** 가까운 친구 */
  close: string;
}

export const NPC_BOND_LINES: Readonly<Record<string, NpcBondLines>> = {
  'shopkeeper': {
    acquaint: '선반을 정리하면 마음이 놓여요.',
    familiar: '이제 어디에 뭐가 있는지 제법 아시겠군요.',
    friend: '오늘은 제가 열쇠를 잃어버리지 않았어요. 드문 일이지요.',
    close: '손님이 없는 시간에는 물건 이름을 다시 적어 둡니다.',
  },
  'smith': {
    acquaint: '무기 손질이 필요하면 말씀하십시오.',
    familiar: '또 뵙는군요. 무리는 하지 마십시오.',
    friend: '우리 견습생은 서두르는 버릇만 고치면 꽤 잘할 겁니다.',
    close: '좋은 쇠를 보면 아직도 망치를 들고 싶어집니다.',
  },
  'apprentice': {
    acquaint: '오늘은 칼날이 제법 반짝여요.',
    familiar: '오늘도 뵙네요! 어제보다 조금 나아졌으면 좋겠어요.',
    friend: '손님이 들르는 날은 망치질이 더 잘돼요.',
    close: '제 칼을 완성하면 손님께 가장 먼저 보여 드리고 싶어요.',
  },
  'labor': {
    acquaint: '오늘도 서류가 제법 많군요.',
    familiar: '익숙한 얼굴이군요. 오늘도 일자리를 찾으십니까?',
    friend: '찾아오시면 바쁜 가운데도 반갑습니다.',
    close: '정리가 잘 안 되는 마음도 있다는 걸 요즘 알았습니다.',
  },
  'coop': {
    acquaint: '씨앗마다 생김새가 다르지요.',
    familiar: '또 오셨군요. 밭일은 어떻습니까?',
    friend: '작물을 보면 성질이 사람마다 다른 것처럼 다 다르답니다.',
    close: '씨앗 봉투를 정리하는 일도 제법 재미있지요.',
  },
  'doctor': {
    acquaint: '천천히 결정하셔도 됩니다.',
    familiar: '또 뵙는군요. 편하게 말씀하십시오.',
    friend: '작은 습관까지 눈에 들어오는 분은 드뭅니다.',
    close: '이야기를 나누고 나면 하루가 조금 가벼워집니다.',
  },
  'clerk': {
    acquaint: '숫자는 좀처럼 가만있지 않군요.',
    familiar: '또 오셨군요. 오늘도 숫자가 바쁘네요.',
    friend: '손님과 이야기할 때는 숫자 생각이 덜 납니다.',
    close: '계산으로는 알 수 없는 마음도 있더군요.',
  },
  'dealer-ladder': {
    acquaint: '곧은 선을 긋는 것도 재주지요.',
    familiar: '자주 뵙는군요. 안부나 나눠도 좋지요.',
    friend: '손님이 오시면 반듯하던 마음이 조금 느슨해집니다.',
    close: '손님 앞에서는 선이 조금 비뚤어져도 괜찮습니다.',
  },
  'dealer-oddeven': {
    acquaint: '그릇은 반짝일 때까지 닦습니다.',
    familiar: '오랜만입니다. 잘 지내셨습니까?',
    friend: '손님이 오시는 날은 그릇을 더 공들여 닦습니다.',
    close: '손님 앞에서는 말이 조금 흐트러지더군요.',
  },
  'host-snail': {
    acquaint: '달팽이마다 걷는 버릇이 달라요.',
    familiar: '또 오셨군요. 달팽이들을 구별할 수 있으세요?',
    friend: '사람 얼굴은 잘 못 외우는데 손님은 금방 알아봐요.',
    close: '달팽이를 보다가도 손님이 오시나 자꾸 살피게 돼요.',
  },
  'barista': {
    acquaint: '어서 오세요! 어떤 음식 좋아하세요?',
    familiar: '요즘 맛있게 먹은 거 있어요?',
    friend: '맛있는 걸 보면 손님 입맛에 맞을지 먼저 생각하게 돼요.',
    close: '맛있는 이야기는 손님이랑 제일 먼저 나누고 싶어요.',
  },
};
