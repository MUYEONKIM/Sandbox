// art-source/avatar/make-avatar-code.mjs가 만든 파일(손으로 고치지 않음). 원본: art-source/avatar/palette.py
/**
 * 캐릭터 꾸미기 팔레트(2026-12-06 디자인 세션 17, 계획서 plan-avatar-1205.md 6.0절).
 * 팔레트 번호 n(1~48) = 램프 r × 3 + 단 s + 1, 0은 투명. 단 s: 0 빛, 1 기본, 2 그림자. 램프 0~1은 피부.
 * 램프마다 플레이어가 고를 수 없는 넷째 단(테두리)이 LOOK_OUTLINE에 있다.
 */
export const LOOK_RAMP_COUNT = 16;
/** 램프 이름(꾸미기 창에 쓸 수 있음) */
export const LOOK_RAMP_NAMES: readonly string[] = ["피부 밝음","피부 그을림","검정·짙은 보라","짙은 회색","회색","흰색","갈색","베이지·카키","금발","주황·겨자","빨강","분홍","초록","청바지 파랑","남색","보라"];
/** 번호 → 색(0xRRGGBB). [0]은 투명 자리라 쓰지 않는다 */
export const LOOK_COLORS: readonly number[] = [0, 0xfcd6b8, 0xf8c09c, 0xe88c70, 0xe8a878, 0xd08860, 0xa06048, 0x544a64, 0x3a324a, 0x262034, 0x68607c, 0x4c445e, 0x383048, 0xa89cb0, 0x887a94, 0x685878, 0xfcf8f0, 0xf0e8e0, 0xc4b8cc, 0xb07050, 0x885440, 0x643c38, 0xe4c898, 0xcca87c, 0xa07e64, 0xfcd880, 0xf0b858, 0xd08c30, 0xe8a438, 0xcc8024, 0x9c5824, 0xf06868, 0xd83c4c, 0xa02844, 0xfcb4c8, 0xf088a8, 0xc05c88, 0x88d068, 0x58a850, 0x347448, 0x84a4d8, 0x6080b8, 0x40548c, 0x7c7ca4, 0x5c5c88, 0x403a68, 0xa878b8, 0x805494, 0x5c3870];
/** 램프 → 넷째 단(테두리) 색 */
export const LOOK_OUTLINE: readonly number[] = [0x46263e, 0x381d36, 0x201032, 0x231336, 0x2d1b40, 0x3f2e51, 0x2c1633, 0x38233c, 0x422632, 0x371b2f, 0x381236, 0x3e1c43, 0x222136, 0x251a44, 0x25153d, 0x2a153e];
/** 피부 램프 수(램프 0 ~ 이 값 − 1) */
export const LOOK_SKIN_RAMPS = 2;
/** 누운 얼굴 고정색(지도 종류 7이 쓰는 팔레트 번호): 눈, 눈 흰 점 */
export const LOOK_EYE = 9;
export const LOOK_EYE_WHITE = 16;
/** 머리 앞 판에 머리카락·피부 칸이 없을 때 누운 머리 램프 */
export const LOOK_LIE_HAIR_DEFAULT = 2;
export const LOOK_LIE_SKIN_DEFAULT = 0;
