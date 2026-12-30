import type { BarnActor, BarnTalk } from '../net/barn';

/**
 * 축사의 문틈 장면의 차례(2026-12-30). 3D(view3d/scenes/barn-peek.ts)와 그림을 쌓은 2D(ui/barnFlat.ts)가 같은 값을 보고 그린다.
 * shut 널문이 화면을 채움 → open 틈이 벌어짐 → talk 말 → stare 마지막에 말한 동물이 이쪽을 봄 → dark 등불이 꺼짐 → close 틈이 닫힘.
 * 답을 받지 못하면 shut에서 바로 gone(빛이 꺼짐)으로 간다.
 */
export type BarnPhase = 'shut' | 'open' | 'talk' | 'stare' | 'dark' | 'close' | 'gone';
export const BARN_MS: Record<BarnPhase, number> = { shut: 0, open: 1150, talk: 0, stare: 700, dark: 1050, close: 480, gone: 620 };

/** 한 글자가 나오는 시간(ms)과, 쉼표나 마침표 뒤에 쉬는 시간 */
const LETTER_MS = 40;
const REST_MS = 150;

export class BarnStage {
  phase: BarnPhase = 'shut';
  /** 이 차례가 시작한 때(performance.now()) */
  since = performance.now();
  talk: BarnTalk | null = null;
  line = -1;
  /** 글이 나오는 중이면 true: 말하는 동물이 입을 움직인다 */
  typing = false;
  shown = '';
  /** 지금 말을 시작한 때 */
  spoke = 0;
  private timer = 0;

  constructor(
    /** 차례나 말이 바뀌었다 */
    private readonly changed: () => void,
    /** 글자가 하나 더 나왔다 */
    private readonly wrote: () => void,
    private readonly ended: () => void,
  ) {}

  get cast(): readonly BarnActor[] { return this.talk?.cast ?? []; }
  /** 지금(또는 마지막에) 말한 동물의 자리. 아직 없으면 -1 */
  get who() { return this.talk?.lines[this.line]?.who ?? -1; }
  /** 이 차례가 얼마나 지났는지 0~1 */
  get part() { return BARN_MS[this.phase] ? Math.min(1, (performance.now() - this.since) / BARN_MS[this.phase]) : 1; }

  private go(phase: BarnPhase, then?: () => void) {
    window.clearTimeout(this.timer);
    this.phase = phase;
    this.since = performance.now();
    this.typing = false;
    this.changed();
    if (then) this.timer = window.setTimeout(then, BARN_MS[phase]);
  }

  begin(talk: BarnTalk) {
    this.talk = talk;
    this.go('open', () => {
      this.go('talk');
      this.say(0);
    });
  }

  lose() {
    this.go('gone', this.ended);
  }

  /** 누름: 글이 나오는 중이면 끝까지, 다 나왔으면 다음 말 */
  next() {
    if (this.phase !== 'talk' || !this.talk) return;
    if (this.typing) {
      this.shown = this.talk.lines[this.line].text;
      this.rest();
      this.wrote();
    } else if (this.line + 1 < this.talk.lines.length) this.say(this.line + 1);
    else this.go('stare', () => this.go('dark', () => this.go('close', this.ended)));
  }

  private rest() {
    window.clearTimeout(this.timer);
    this.typing = false;
    this.changed();
  }

  private say(line: number) {
    this.line = line;
    this.spoke = performance.now();
    this.shown = '';
    this.typing = true;
    this.changed();
    const { text } = this.talk!.lines[line];
    const letter = () => {
      this.shown = text.slice(0, this.shown.length + 1);
      this.wrote();
      if (this.shown.length >= text.length) this.rest();
      else this.timer = window.setTimeout(letter, LETTER_MS + (/[.,?!…]$/.test(this.shown) ? REST_MS : 0));
    };
    letter();
  }

  stop() {
    window.clearTimeout(this.timer);
  }
}

/**
 * 말하는 동안 말하는 모습을 보일 때. 두 모습은 앉은 자세까지 달라 빠르게 바꾸면 깜박이는 것처럼 보인다: 말하는 모습을 길게, 조용한 모습을 짧게 둔다
 */
export const gape = ({ spoke }: BarnStage) => (performance.now() - spoke) % 640 < 470;

/** 창밖의 하늘(위, 아래). 축사 그림의 뚫린 창 자리에만 보인다 */
const SKY: Readonly<Record<string, readonly [string, string]>> = {
  dawn: ['#5d6a9c', '#f0b08c'], sunset: ['#6d4d84', '#f08a55'], evening: ['#0d1230', '#263563'],
};
export const skyOf = (phase = '') => SKY[phase] ?? ['#7fb6e0', '#cfe6ee'];

/** 묶음 그림(parts.webp, 768×512)에서 조각의 자리 */
export const PARTS = { hay: [10, 10, 211, 110], hays: [265, 10, 170, 165], lamp: [521, 9, 116, 200], post: [9, 265, 68, 222], trough: [265, 265, 214, 94], straw: [521, 265, 201, 198] } as const;
/** 화면 너비에서 벌어진 틈이 차지하는 몫 */
export const gapOf = (aspect: number) => (aspect < 0.9 ? 0.84 : aspect < 1.15 ? 0.7 : 0.58);
