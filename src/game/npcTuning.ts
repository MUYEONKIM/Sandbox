/**
 * NPC가 움직이고 말하는 정도를 한곳에 모은 값 표(2026-12-11 사용자 "npc들이 더 움직이도록", "먼저 말 걸지 않더라도 계속 혼잣말",
 * "생기가 없이 죽어있는 정적인 마을 ... 내가 원하는건 그 정반대다").
 * 값은 기획 확정 값 본 checkout docs/balance/ITS_NPC_DESIGN/CHATGPT_REPLY_1211_LIVELY.md(2.5단계 '북적이는 마을') 2절 표를 따르고,
 * 표에 없는 세부는 제가 정한 것이다. 성능이 모자라면 그 문서 2-3·2-4의 줄이는 차례대로 이 표만 고친다.
 * 주민·행인·방문자 일정 값은 한국 시각 해시에 들어가서 모두 같은 화면을 보므로, 바꾸면 7일 검사를 다시 돌린다.
 */

/** 시(0~23)마다 값 하나 */
type Hourly = readonly number[];

export const NPC_TUNING = {
  // ── 말(화면에 보이는 직업 NPC·주민·행인, chatter.ts CrowdChatter) ──
  /** 화면 전체에서 다음 사람이 혼잣말하기까지(ms, 이 사이 무작위). 2-3 '혼잣말 발생' */
  chatterGapMs: [1_000, 3_000] as const,
  /** 동시에 떠 있는 NPC 말풍선 상한(다인 대화 포함). 2-3 '동시 NPC 말풍선' */
  chatterMaxBubbles: 6,
  /** 새 혼잣말 말풍선이 떠 있는 말풍선과 이만큼(화면 px) 떨어져야 한다: 가로로 x 이상이거나 세로로 y 이상(제가 정한 것) */
  chatterApartPx: { x: 190, y: 60 } as const,
  /** 같은 사람이 다시 혼잣말하기까지(ms, 이 사이 무작위, 최소 10초). 2-3 '같은 NPC 혼잣말 간격' */
  chatterRestMs: [12_000, 25_000] as const,
  /** 기기마다 따로 하던 만남 인사(2차). 다인 대화가 모두에게 같은 일정으로 바뀌어 끔(0) */
  meetTiles: 0,

  // ── 시작마을 인원(2-1 표, 시 0~23) ──
  /** 시작마을 고정 주민 목표 */
  villageResidents: [4, 4, 2, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7, 8, 8, 8, 9, 10, 8, 8, 7, 5, 5] as Hourly,
  /**
   * 시작마을 행인 목표. 2026-12-12 사용자 "마을에 돌아다니는 행인이 너무 많다"로 기획 CHATGPT_REPLY_NPC_DETAIL_1211.md A-1 표 그대로
   * (18시 주민 10 + 행인 36 = 46명). 그 전(5C, 64칸) 값 34 34 28 28 28 33 33 42 42 46 51 51 52 52 53 53 53 58 58 57 57 52 43 43.
   * 2026-12-12 사용자 "이름 없이 돌아다니는 NPC 들은 1/3 으로 줄인다"(PM 전달)로 시마다 1/3 반올림(그 전 값 18 18 16 16 16 18 18 24 24 26 30 30 32 32 32 32 32 36 36 34 34 30 24 24).
   */
  villagePassers: [6, 6, 5, 5, 5, 6, 6, 8, 8, 9, 10, 10, 11, 11, 11, 11, 11, 12, 12, 11, 11, 10, 8, 8] as Hourly,
  /** 마을 주민 상한 = 목표 + 이만큼(2-1 '방문 전환 때 ±2명') */
  villageResidentSlack: 2,
  /** 건물 안 등 다른 맵 하나에 동시에 있을 수 있는 고정 주민 수(나머지는 익명 방문자, 제가 정한 것) */
  roomResidentCap: 3,

  // ── 도시(주택가, 번화가, 가게 거리, 시장 골목, 공원, 학교 거리, 2026-12-26) ──
  /** 도시에 나가 있는 주민 목표(도시 맵 모두 합쳐)와 상한 = 목표 + 여유 */
  cityResidents: [2, 2, 1, 1, 1, 2, 3, 4, 5, 6, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 6, 4, 3] as Hourly,
  cityResidentSlack: 1,
  /** 나들이 한 번(분, 시작마을 길 끝까지 걷는 1분 포함) */
  residentCityStayMin: [13, 19] as const,
  /** 좋아하는 나들이를 고르는 비율(%) */
  residentCityLikePct: 70,
  /** 같은 때 한 맵을 보러 가는 주민 수 */
  cityMapCap: 2,
  /** 맵마다 행인 줄 수(가장 붐빌 때)와 시(0~23)마다 쓰는 몫. 휴대폰은 앞의 몇 줄만 그린다 */
  cityPassers: { cityhomes: 5, citydown: 5, downshops: 6, downplaza: 5, downalley: 2, citymarket: 5, citypark: 6, cityschool: 4 },
  cityPasserShare: [0.4, 0.3, 0.2, 0.2, 0.2, 0.3, 0.5, 0.8, 0.8, 0.8, 0.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.8, 0.8, 0.6, 0.5] as Hourly,
  cityPasserPhoneMax: 3,
  /** 행인 한 사람이 쓰는 칸(초) */
  cityPasserSlotS: 200,

  // ── 다른 맵 익명 방문자(2-2 표의 방문자 목표에서 주민 몫을 뺀 줄 수, 제가 정한 것) ──
  /**
   * 맵마다 방문자 줄 수: [06~24시, 00~06시]. 한 줄은 칸 시간의 대부분 동안 그 맵에 있다.
   * 2026-12-12 사용자 "이름 없이 돌아다니는 NPC 들은 1/3 으로 줄인다"로 1/3 반올림(제가 정한 것: 낮 2명 맵은 1명, 새벽 1명 맵은 0명).
   * 그 전 값 tower1 5·3, mart 3·2, farmcoop 3·2, smithy·labor·clinic·exchange 2·1, casino·fishing·campfire 3·2.
   */
  roomVisitorLanes: {
    tower1: [2, 1],
    mart: [1, 1],
    farmcoop: [1, 1],
    smithy: [1, 0],
    labor: [1, 0],
    clinic: [1, 0],
    exchange: [1, 0],
    casino: [1, 1],
    fishing: [1, 1],
    campfire: [1, 1],
  } as Readonly<Record<string, readonly [number, number]>>,
  /** 방문자 한 번 칸(초) */
  roomVisitorSlotS: 150,

  // ── 주민 움직임(residentSchedule.ts) ──
  /** 장소 방문 길이(분): 시작마을, 다른 맵(드나드는 1분씩이 있어 3분부터, 제가 정한 것). 2-3 '장소 방문 2~6분' */
  residentStayMin: [2, 6] as const,
  residentRoomStayMin: [3, 6] as const,
  /** 한 자리에서 다음 자리로 옮기는 주기(분). 그 안에서 광장·길 자리 몇 곳을 거쳐 걷고(residentWalkShare) 남는 시간에 서서 둘러본다 */
  residentHopMin: [1, 1] as const,
  /** 그루터기·통나무에 앉으면 이만큼(분) 앉았다가 다른 자리로(3-1 '잠깐 앉기 20~60초') */
  residentSeatHopMin: [1, 1] as const,
  /** 마을에서 자리를 옮길 때 떠나는 때를 사람마다 늦추는 시간(초) */
  residentHopDelayS: [0, 20] as const,
  /** 마을에서 한 조각 동안 걷는 시간의 몫(0~1). 2-3 '걷기·이동 50~65%' */
  residentWalkShare: 0.6,
  /** 한 조각에 거쳐 가는 자리 수 상한 */
  residentViaMax: 10,
  /** 다른 주민이 서 있는 자리 둘레(3칸 안)를 먼저 고르는 비율(%). 모여 서서 마주 보고 이야기한다 */
  residentGroupPct: 60,
  /** 한 칸 걷는 시간(ms, 사람마다 이 사이). 2-3 '이동 속도' */
  residentStepMs: [300, 400] as const,
  /** 서 있을 때 보는 쪽을 바꾸는 간격(ms). 2-3 '서 있는 방향 전환 5~15초' */
  residentTurnMs: [5_000, 15_000] as const,
  /** 보는 쪽을 바꿀 때 3칸 안에 선 사람이 있으면 그쪽을 볼 비율(%) */
  residentFacePct: 70,

  // ── 행인·방문자(passers.ts). 시작마을 행인은 2026-12-12 기획 CHATGPT_REPLY_NPC_DETAIL_1211.md A-2~A-6 값 ──
  /** 행인 한 번 칸(초). 줄마다 칸 시작을 엇갈린다(A-2 '행인 슬롯 300초') */
  passerSlotS: 300,
  /** 칸 시작부터 나타나기까지(초, 0 ~ 이 값) */
  passerEnterMaxS: 20,
  /** 한 칸 걷는 시간(ms, 사람마다 이 사이). A-2 '걸음 속도 350~480ms/칸' */
  passerStepMs: [350, 480] as const,
  /** 들르는 곳 수(멈추는 곳 + 지나가는 곳). A-2 '방문 지점 3~6곳' */
  passerVisits: [3, 6] as const,
  /** 멈추는 횟수. A-2 '정지 횟수 2~4회' */
  passerPauses: [2, 4] as const,
  /** 사람마다 걷는 몫 목표(0~1, 이 사이 고르게). A-2 '걷기 비율 35~45%, 중앙값 40%'(무리 평균, 사람마다 억지로 맞추지 않음) */
  passerWalkShare: [0.32, 0.48] as const,
  /**
   * 멈춤 활동(A-3): 행인 전체 멈춘 시간에서 차지하는 목표 몫(%)과 한 번 시간(초). 앉기는 혼자인 사람만, 무리 수다는 무리만 한다(제가 정한 것).
   * 그래서 고르는 몫은 혼자·무리를 나눠 맞춘다(passers.ts ACT_PICK).
   */
  passerActs: {
    sit: { share: 25, s: [50, 100] },
    rest: { share: 25, s: [30, 70] },
    look: { share: 30, s: [35, 80] },
    chat: { share: 20, s: [20, 45] },
  } as const,
  /**
   * 행인이 동시에 앉는 사람 상한과 구역별 상한(A-4). 전체 상한이 먼저다.
   * 2026-12-12 행인 1/3로 8 → 3, 구역은 2였던 곳을 1로(제가 정한 것: 그 전 plaza 2·market 1·park 2·houses 1·garden 1·square 2).
   */
  passerSitMax: 3,
  passerSitZone: { plaza: 1, market: 1, park: 1, houses: 1, garden: 1, square: 1 } as Readonly<Record<string, number>>,
  /**
   * 구역 나눔 목표(A-6, 걷는 사람 포함): 18시 46명 기준과 새벽 18명 기준. 행인이 들를 곳을 고를 때 이 무게로 구역을 고른다
   * (시마다 행인 목표로 두 표 사이를 잇는다, 제가 정한 것). path는 예전 길, plaza는 예전 광장.
   * 무게로만 쓰므로 2026-12-12 행인을 1/3로 줄일 때 그대로 두었다(구역 몫은 전과 같음, 제가 정한 것).
   */
  passerZonePeak: { plaza: 12, path: 8, market: 6, park: 6, houses: 4, garden: 4, square: 6 } as Readonly<Record<string, number>>,
  passerZoneDawn: { plaza: 4, path: 3, market: 2, park: 2, houses: 2, garden: 2, square: 3 } as Readonly<Record<string, number>>,
  /** 서 있는 행인이 보는 쪽을 바꾸는 간격(ms). A-2 '정지 중 방향 전환 15~40초' */
  passerTurnMs: [15_000, 40_000] as const,
  /** 방문자는 자리마다 이만큼(초) 서서 둘러본다(3-1 '상점 둘러보기', 6~18초마다 새 행동) */
  visitorPauseS: [6, 18] as const,
  /** 1층 카페 방문자가 원탁·대기 소파에 앉아 있는 시간(초). 2026-12-12 안 B2 '익명 방문자 착석 12~35초' */
  visitorSeatS: [12, 35] as const,
  /** 세 줄 묶음이 칸마다 같이 걷는 무리(2~3명)가 될 확률(%). A-2 '무리 형성 45%' */
  groupPct: 45,
  /** 무리 가운데 셋이 되는 비율(%), 나머지는 둘. A-2 '3명 25%' */
  groupThreePct: 25,
  /** 무리 뒷사람이 앞사람보다 늦게 걷는 시간(ms, 무리마다 이 사이). A-2 '뒤따르기 0.6~1.0초' */
  groupFollowMs: [600, 1000] as const,

  // ── 다인 대화(scenes.ts) ──
  /** 한 턴 말풍선(ms): 글자 수로 이 사이, 턴 사이 쉼. 2-3 '대화 한 장면' */
  sceneTurnMs: [2_200, 3_400] as const,
  sceneGapMs: 300,
  /** 같은 짝은 이 분 안에 다시 대화하지 않는다(2-3 '반복 제한') */
  sceneRepeatMin: 10,
} as const;

/** 한국 시각 절대 분 m의 시(0~23) */
export const hourOfMinute = (m: number) => Math.floor((((m % 1440) + 1440) % 1440) / 60);
