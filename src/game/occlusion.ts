/**
 * 시작마을에서 사람이 서면 건물·트리·나무·가로등 그림에 몸이 가려지는 칸(2026-12-11 PM "자리·걷는 길에서 트리·건물에 가려지는 칸은 빼 주세요").
 * 게임 화면에서 네 보기 방향마다 그림 픽셀로 잰 것이다: 선 몸(22×40) 가운데 35% 넘게, 또는 머리 쪽 절반 넘게 앞 그림에 덮이는 칸(제가 정한 기준).
 * 크리스마스 꾸밈(트리 등)이 있는 때 잰 것이라 꾸밈이 없을 때는 조금 넓게 피한다. 놓은 블록은 들어 있지 않다.
 * 맵 한 변 46칸, 칸 하나가 1비트(y × 46 + x 차례), base64. 그림·건물 자리가 바뀌면 다시 재야 한다.
 */
const SIZE = 46;
const HIDDEN_BY_VIEW = [
  'B/B/BgDAB/y/BwDwA///gwP8gf//4QH+wP9/+AB/4H8ffpAf8J+DH8wH+APAB+cGAADgwI8DAAAA8N8BAAAA/P8BAAAA//cAABDA//0AAArwf34AAAf8Hz8C4Af/hz8A+MD/4T8AH/B/8B/AA/wf/AfgAP8H/gEQwP8AfwAA8ACAH8AAFADCA3AABwAAADjAQwAAAATw+cAPQAD8fPAHYAB/H/wDOMD/B/8BHPD/wP8ADvwH8H8AB/8B/D+ew38A/59P8B/A/+8P+Afg//sD/AH4//wBPgD8P38AAED+jx8AACj3wQMAABwAAAAAgB8AAAAA4AMAAAAAcAAAAAAACAAAAAAAAAAAAA==',
  'AAAAAAAAAAAAAAAAAOAPAAAAAPznAAAAgP99AAA48P8fOAAf/v8HH+DH///gB/zx/x/4gT/+nwM+8If/A4AH/O9/AOAA//8PAADA/+EBAADwfwAAAAD8HwAAAAD/BwAAIMD/ASAAGPB/AAAAD/wfAADgB/8H+AD0wP8BfwAe8D/AH8AB/AH4BzAAPwD+AQDAB+A/AATwAPgHgAMAOP8AcAAA3x8ADADA/wEAAJD/HwAAAPD/AwAAAP57AAAAwH8HAABA8P8AwAc4/B8A+AMH/wHA/+DAfwD4P37wDwD/zx/8AeD/8wc/APh//sAHAP+PP/AAwP/hBxwA+D94AAAA/gcAAACA/wAAAA==',
  'AAAAAAAAAAAAAAAAAMAfAAAAAPjPAQAAAP7/AABwgP9/cAA+4P8fPoAf+P+HH+AP/P/hB/AH/j/wAfgD/wd4+P+B/wEc/3/AfwDA/x/gAQDw/wcAAAD8fwAAAAD/HwAAAML/D4AAwPH/AwAA+Pz/AQAAP///wANAx/9/+AG44v8//gBc/P+ffwAG/v/vPwCAv//7DxDg1//9Bw7A8z/8AQdg/g/8gIGg/wN+AHD//wA/APj/AAAPAPwHAIAHAP4DAIADgf8BgM/h4P8A8Gdw+D+A/+M7/g/w//kN/wP8//6C/wD//z/AP4D//x/gD8D//wfwA+j//wH4APf/fwAA4IP/AQAA/MB/AA==',
  'AHz4/wEAgB//fwAA8P//H3AA/v//Bx7A////wQf4//8/+AH+/z8HfoD//weAD8D/BwDYAf7/AQAH4P8/AOAA/P8HAB4A/38AwAPA/w8A+MDy/wOAH3j9/wD4Az//HwD/gMf/B+Af4PD/AfwDPPw/gH+AA/8P4B9AwP8B+AMA4A8A/gAY2AEIHwAHcj4AAOAAzg8AADDA+QMAwA84/wAA/APnPwCA/6D8DwDgP4z/AwD+j+P/AMD/cfg/APx/Hv4HgP/vh/8A8P/94R8A/r9/+APA/+cPfADw//gDAAD8H34AAADvAwcAAOAFAAAAAPwAAAAAAB4AAAAAAAMAAAAAgAAAAAAAAAAAAA==',
].map((s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0)));

/**
 * 넓힌 땅(2026-12-11 마을 넓히기 5C, x 또는 y가 46~63)에서 가려지는 칸. 위와 같은 기준으로 네 방향마다 게임 화면에서 다시 쟀다
 * (같은 셈으로 잰 예전 46칸은 방향마다 2116칸 가운데 2104~2108칸이 위 지도와 같아, 예전 칸은 위 지도를 그대로 쓴다).
 * 새 땅에는 건물이 없어서 예전 땅 건물 뒤가 되는 칸만 있다. 방향마다 [y, x 처음, x 끝] 줄.
 */
const TOWN_HIDDEN_RUNS: readonly (readonly [number, number, number])[][] = [
  [],
  [[46, 16, 24], [47, 17, 23], [48, 18, 22], [49, 18, 19]],
  [
    [37, 46, 46], [38, 46, 47], [39, 46, 47], [40, 48, 48],
    [46, 22, 24], [46, 33, 40], [47, 23, 23], [47, 25, 25], [47, 34, 40], [48, 24, 24], [48, 35, 39], [49, 38, 39],
  ],
  [[26, 48, 48], [27, 46, 47], [28, 46, 47], [29, 46, 46]],
];
const TOWN_SIZE = 64;
const TOWN_HIDDEN = TOWN_HIDDEN_RUNS.map((runs) => {
  const set = new Set<number>();
  for (const [y, x0, x1] of runs) for (let x = x0; x <= x1; x++) set.add(y * TOWN_SIZE + x);
  return set;
});

/** 보기 방향 view(0이 기본)에서 칸 (x, y)에 선 사람이 가려지는지 */
export function hiddenAt(x: number, y: number, view = 0) {
  if (x < 0 || y < 0 || x >= TOWN_SIZE || y >= TOWN_SIZE) return false;
  if (x >= SIZE || y >= SIZE) return TOWN_HIDDEN[view].has(y * TOWN_SIZE + x);
  const i = y * SIZE + x;
  return (HIDDEN_BY_VIEW[view][i >> 3] & (1 << (i & 7))) !== 0;
}

/** 길 찾기 덧붙는 값: 기본 방향에서 가려지는 칸 3, 다른 방향에서 가려질 때마다 1(제가 정한 것). 그 칸을 둘러 가되 길이 없으면 지난다. */
export function hiddenCost(x: number, y: number) {
  let cost = hiddenAt(x, y, 0) ? 3 : 0;
  for (let v = 1; v < 4; v++) if (hiddenAt(x, y, v)) cost += 1;
  return cost;
}
