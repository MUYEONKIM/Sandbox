/**
 * 박자 놀이의 곡 셋(2026-12-25). 이 게임에 쓰려고 새로 지은 가락이고, 소리는 브라우저에서 만들어 낸다(play/synth.ts).
 * 한 마디는 여덟 칸(8분음표)이다. 가락 글자: 1~9와 a(10) b(11) c(12)는 음계의 몇째 음(8이 한 옥타브 위), -는 이어 가기, .는 쉼.
 * 내려오는 음표는 가락에서 나온다(가락의 음 하나가 음표 하나). 줄은 음 높이로 정한다.
 * 음표 수가 바뀌면 서버의 곡 표(play_beat_songs.notes)도 함께 고친다. 서버는 그 수로 낼 수 있는 가장 큰 점수를 셈한다.
 */
export type SongId = 'slow' | 'mid' | 'fast';

export interface Song {
  id: SongId;
  name: string;
  bpm: number;
  /** 빠르기 표시(별 수) */
  level: 1 | 2 | 3;
  /** 음계 첫 음(MIDI)과 음계 */
  root: number;
  scale: readonly number[];
  /** 마디마다 [화음의 밑음(몇째 음), 가락 여덟 칸] */
  bars: readonly (readonly [number, string])[];
  /** 두 줄을 함께 누르는 마디(첫 칸) */
  doubles: readonly number[];
  /** 음표가 보이기 시작해 누르는 줄에 닿기까지(초) */
  fall: number;
  /** 가락 빛깔 */
  tint: string;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11] as const;
const MINOR = [0, 2, 3, 5, 7, 8, 10] as const;

const SLOW: Song = {
  id: 'slow',
  name: '아침 산책',
  bpm: 84,
  level: 1,
  root: 60,
  scale: MAJOR,
  fall: 1.7,
  tint: '#ffd27a',
  doubles: [],
  bars: [
    [1, '3-5-8-5-'], [5, '2-5-7-5-'], [6, '6-8-a-8-'], [4, '6-8-6-54'],
    [1, '3-5-8-9-'], [5, '9-7-5-7-'], [4, '8-6-4-67'], [5, '5-7-9---'],
    [6, 'a-8-6-8-'], [4, '8-6-4-6-'], [1, '5-8-a-8-'], [5, '9-7-9-c-'],
    [4, 'b-a-8-6-'], [5, '9-7-5-67'], [1, '8-5-3-5-'], [1, '8-------'],
  ],
};

const MID: Song = {
  id: 'mid',
  name: '골목 불빛',
  bpm: 112,
  level: 2,
  root: 57,
  scale: MINOR,
  fall: 1.35,
  tint: '#7fd6ff',
  doubles: [8, 12, 20],
  bars: [
    [1, '5-58-5-3'], [6, '6-68-6-8'], [3, '5-57-a-7'], [7, '4-47-9-7'],
    [1, '8-85-8-a'], [6, 'a-a8-6-8'], [3, 'c-ca-7-a'], [7, 'b-b9-7--'],
    [4, 'b-a-8a8-'], [1, '8-5-3-5-'], [6, '6-8-a-86'], [7, '7-9-b-9-'],
    [4, 'b-a-8ab-'], [1, 'c-a-8-a-'], [6, 'a-8-6-8a'], [7, '9-7-9b9-'],
    [1, '5-58-5-3'], [6, '6-68-6-8'], [3, '5-57-a-7'], [7, '4-47-9-7'],
    [1, '8-85-8-a'], [6, 'a-a8-6-8'], [7, 'b-b9-7-9'], [1, '8---8---'],
  ],
};

const FAST: Song = {
  id: 'fast',
  name: '밤 열차',
  bpm: 144,
  level: 3,
  root: 64,
  scale: MINOR,
  fall: 1.1,
  tint: '#ff8fb8',
  doubles: [4, 8, 12, 16, 20, 22, 24, 28, 30],
  bars: [
    [1, '8-58-5a8'], [7, '9-79-7b9'], [6, 'a-8a-8ca'], [7, 'b-9b-979'],
    [1, '8-58-5a8'], [7, '9-79-7b9'], [6, 'a8a8c-a8'], [7, '9-7-9-b-'],
    [6, 'a-a8a-c-'], [7, 'b-b9b-9-'], [1, 'c-a8a-8-'], [1, '8-5-8---'],
    [6, 'a-a8a-c-'], [7, 'b-b9b-c-'], [1, 'c-ca8-a8'], [1, 'a-8-8---'],
    [4, 'b8b8-6-8'], [7, '9797-b-9'], [3, 'a7a7-c-a'], [6, 'a8a8-6-8'],
    [4, 'b8b8-6-8'], [7, '9797-b-9'], [3, 'a7a7-c-a'], [7, '9-9-b-b-'],
    [1, '8-58-5a8'], [7, '9-79-7b9'], [6, 'a-8a-8ca'], [7, 'b-9b-979'],
    [1, '8-58-5a8'], [7, '9-79-7b9'], [6, 'a8a8c-a8'], [1, '8---8---'],
  ],
};

export const SONGS: readonly Song[] = [SLOW, MID, FAST];

/** 곡 앞의 세는 박(박 수) */
export const LEAD_BEATS = 4;
/** 마지막 마디 뒤 결과가 뜨기까지(초) */
export const TAIL = 1.4;

export const beatOf = (song: Song) => 60 / song.bpm;
export const lengthOf = (song: Song) => (LEAD_BEATS + song.bars.length * 4) * beatOf(song) + TAIL;

/** 몇째 음(1부터)을 MIDI로 */
export function degree(song: Song, d: number) {
  const i = d - 1;
  return song.root + 12 * Math.floor(i / 7) + song.scale[((i % 7) + 7) % 7];
}

const STEP = '0123456789abc';

export interface Lead {
  /** 곡이 시작한 뒤의 때(초) */
  at: number;
  dur: number;
  note: number;
  deg: number;
  bar: number;
}

/** 가락: 음마다 때와 길이 */
export function leadOf(song: Song): Lead[] {
  const eighth = beatOf(song) / 2;
  const out: Lead[] = [];
  song.bars.forEach(([, line], bar) => {
    for (let i = 0; i < 8; i++) {
      const deg = STEP.indexOf(line[i]);
      if (deg < 0) continue;
      let steps = 1;
      while (i + steps < 8 && line[i + steps] === '-') steps++;
      out.push({ at: (LEAD_BEATS * 2 + bar * 8 + i) * eighth, dur: steps * eighth, note: degree(song, deg), deg, bar });
    }
  });
  return out;
}

export interface ChartNote {
  at: number;
  lane: number;
  /** 맞췄을 때 낼 음 */
  note: number;
}

/** 내려오는 음표(때 차례). 가락의 음마다 하나, 함께 누르는 마디의 첫 음에는 하나 더 */
export function chartOf(song: Song): ChartNote[] {
  const out: ChartNote[] = [];
  let lastBar = -1;
  for (const lead of leadOf(song)) {
    const lane = lead.deg % 4;
    out.push({ at: lead.at, lane, note: lead.note });
    if (lead.bar !== lastBar && song.doubles.includes(lead.bar)) out.push({ at: lead.at, lane: (lane + 2) % 4, note: lead.note });
    lastBar = lead.bar;
  }
  return out;
}

/** 맞은 정도마다의 점수 */
export const POINTS = [100, 70, 40] as const;
/** 이어 맞춘 수만큼 더하는 점수의 위 끝 */
export const COMBO_CAP = 50;

/** 음표 n개로 낼 수 있는 가장 큰 점수(서버의 셈과 같다) */
export function maxScore(n: number) {
  let sum = 0;
  for (let i = 1; i <= n; i++) sum += POINTS[0] + Math.min(i, COMBO_CAP);
  return sum;
}
