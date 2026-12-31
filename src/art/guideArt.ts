/** 할 일을 가리키는 작은 도트 그림 셋: 아래를 보는 금빛 화살표, 시범을 보이는 손, 바닥의 빛 */

const COLORS: Record<string, string> = { '#': '#3a2010', o: '#f6bb35', w: '#fff1a8', s: '#d48a1c', h: '#fff4e2', d: '#e3bf9c' };

function dots(rows: readonly string[]) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(...rows.map((row) => row.length));
  canvas.height = rows.length;
  const g = canvas.getContext('2d')!;
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (!COLORS[c]) return;
      g.fillStyle = COLORS[c];
      g.fillRect(x, y, 1, 1);
    }),
  );
  return canvas;
}

const ARROW = [
  '     #######     ',
  '     #wwoos#     ',
  '     #wooos#     ',
  '     #wooos#     ',
  '     #wooos#     ',
  '     #wooos#     ',
  '     #wooos#     ',
  '     #wooos#     ',
  '######wooos######',
  '#wwwwwwoooooooos#',
  ' #wwooooooooos#  ',
  '  #wooooooooos#  ',
  '   #woooooos#    ',
  '    #wooooos#    ',
  '     #wooos#     ',
  '      #wos#      ',
  '       #s#       ',
  '        #        ',
];

const HAND = [
  '    ##            ',
  '   #hh#           ',
  '   #hh#           ',
  '   #hh#           ',
  '   #hh#           ',
  '   #hh###         ',
  '   #hh#hh###      ',
  '   #hh#hh#hh##    ',
  ' ###hh#hh#hh#h#   ',
  '#hh#hhhhhhhhhh#   ',
  '#hhhhhhhhhhhhh#   ',
  ' #hhhhhhhhhhhd#   ',
  '  #hhhhhhhhhhd#   ',
  '  #hhhhhhhhhhd#   ',
  '   #hhhhhhhhd#    ',
  '    #hhhhhhd#     ',
  '    #ddddddd#     ',
  '    #########     ',
];
/** 손 그림에서 누르는 점(집게손가락 끝, 그림 안의 비율) */
export const HAND_TIP = [4 / 18, 1 / 18] as const;

let hand: HTMLCanvasElement | undefined;
let handAt = '';
export const handArt = () => (hand ??= dots(HAND));
export const handUrl = () => (handAt ||= handArt().toDataURL());

let arrow: HTMLCanvasElement | undefined;
let arrowAt = '';
export const arrowArt = () => (arrow ??= dots(ARROW));
export const arrowUrl = () => (arrowAt ||= arrowArt().toDataURL());

/** 바닥에 깔리는 금빛 고리(두 칸 넓이) */
export function glowArt() {
  const canvas = document.createElement('canvas');
  canvas.width = 72;
  canvas.height = 36;
  const g = canvas.getContext('2d')!;
  g.scale(1, 0.5);
  const light = g.createRadialGradient(36, 36, 4, 36, 36, 35);
  light.addColorStop(0, '#ffe88a8c');
  light.addColorStop(0.62, '#ffd45c66');
  light.addColorStop(0.8, '#ffe98cff');
  light.addColorStop(1, '#ffcc4400');
  g.fillStyle = light;
  g.fillRect(0, 0, 72, 72);
  return canvas;
}
