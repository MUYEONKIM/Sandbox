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
   * 시작마을 행인 목표. 64칸 마을(2026-12-11 5C, PM 결정 '성능이 버티면 넓이에 맞춰 올림'): 주민+행인 합을 예전 LIVELY 값의 1.9배로 하고
   * 주민 목표는 그대로라 늘어난 몫은 행인이다(제가 정한 것). 예전 값 16 16 14 14 14 16 16 20 20 22 24 24 24 24 24 24 24 26 26 26 26 24 20 20.
   */
  villagePassers: [34, 34, 28, 28, 28, 33, 33, 42, 42, 46, 51, 51, 52, 52, 53, 53, 53, 58, 58, 57, 57, 52, 43, 43] as Hourly,
  /** 마을 주민 상한 = 목표 + 이만큼(2-1 '방문 전환 때 ±2명') */
  villageResidentSlack: 2,
  /** 건물 안 등 다른 맵 하나에 동시에 있을 수 있는 고정 주민 수(나머지는 익명 방문자, 제가 정한 것) */
  roomResidentCap: 3,

  // ── 다른 맵 익명 방문자(2-2 표의 방문자 목표에서 주민 몫을 뺀 줄 수, 제가 정한 것) ──
  /** 맵마다 방문자 줄 수: [06~24시, 00~06시]. 한 줄은 칸 시간의 대부분 동안 그 맵에 있다 */
  roomVisitorLanes: {
    tower1: [5, 3],
    mart: [3, 2],
    farmcoop: [3, 2],
    smithy: [2, 1],
    labor: [2, 1],
    clinic: [2, 1],
    exchange: [2, 1],
    casino: [3, 2],
    fishing: [3, 2],
    campfire: [3, 2],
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

  // ── 행인·방문자(passers.ts) ──
  /** 행인 한 번 칸(초). 줄마다 칸 시작을 엇갈린다 */
  passerSlotS: 120,
  /** 칸 시작부터 나타나기까지(초, 0 ~ 이 값) */
  passerEnterMaxS: 20,
  /** 한 칸 걷는 시간(ms, 사람마다 이 사이). 2-3 '이동 속도' */
  passerStepMs: [220, 350] as const,
  /** 지나가며 멈추는 횟수와 시간(초). 2-3 '행인 중 경유 정지 0~2회, 3~12초' */
  passerPauses: [0, 2] as const,
  passerPauseS: [3, 12] as const,
  /** 방문자는 자리마다 이만큼(초) 서서 둘러본다(3-1 '상점 둘러보기', 6~18초마다 새 행동) */
  visitorPauseS: [6, 18] as const,
  /** 세 줄 묶음이 칸마다 같이 걷는 무리(2~3명)가 될 확률(%). 움직이는 사람 가운데 무리 몫 약 25~40%(2-3 '그룹 보행') */
  groupPct: 40,
  /** 무리 가운데 셋이 되는 비율(%), 나머지는 둘 */
  groupThreePct: 35,

  // ── 다인 대화(scenes.ts) ──
  /** 한 턴 말풍선(ms): 글자 수로 이 사이, 턴 사이 쉼. 2-3 '대화 한 장면' */
  sceneTurnMs: [2_200, 3_400] as const,
  sceneGapMs: 300,
  /** 같은 짝은 이 분 안에 다시 대화하지 않는다(2-3 '반복 제한') */
  sceneRepeatMin: 10,
} as const;

/** 한국 시각 절대 분 m의 시(0~23) */
export const hourOfMinute = (m: number) => Math.floor((((m % 1440) + 1440) % 1440) / 60);
