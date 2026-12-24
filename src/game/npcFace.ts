import type Phaser from 'phaser';
import type { NpcSpec } from './npcs';
import type { NpcTalkFace } from '../ui/npcTalk';

/**
 * 대화창 왼쪽 칸 그림(2026-12-12 기획 CHATGPT_REPLY_NPC_DETAIL_1211.md B-5): 지금 캐릭터 그림에서 잘라 쓴다(새 그림 없음).
 * 2026-12-19 사용자 "얼굴만 나오니깐 빈공간이 너무 많이 남는다. 화면 되는 만큼 머리부터 아래로 나오게 해줘."로 얼굴만이 아니라 앞모습 서기 장(22×40)을
 * 머리 맨 위부터 발까지 넘긴다. 칸 높이만큼 보이는 것은 대화창이 정한다(npcTalk.ts layoutFace, 칸이 아래를 자름).
 * - 주민: 합성한 앞모습 서기 장(residents-look `<id>:f-idle0`). 직업 NPC: npcs.png 그 줄 0번 장.
 * - 자르는 칸은 그려진 픽셀의 바깥 네모다(drawnBox). 머리 판 18×20으로 자르던 때는 긴 머리·모자가 옆에서 1px씩 잘렸다(주민 대부분의 오른쪽, 안미숙·박정우의 왼쪽).
 *   언덕 맵 NPC(hillNpcs.ts)는 자기 그림 한 장의 0번 장이고 모자 챙이 넓으면 spec.wide다.
 * - headW·headH: 배율을 정하는 머리 칸. 주민과 모자 챙이 넓은 직업 NPC 셋(농협 직원 밀짚모자 4번 줄, 경주 진행자 8번 줄, 바리스타 9번 줄) 18×20, 그 밖의 직업 NPC 16×16.
 */
const JOB_SHEET = 'npcs';
const JOB_W = 22;
const JOB_H = 40;
const JOB_WIDE_ROWS: readonly number[] = [4, 8, 9];
const SMALL = { headW: 16, headH: 16 };
const WIDE = { headW: 18, headH: 20 };

type Box = { sx: number; sy: number; sw: number; sh: number };
/** 그림마다 한 번만 잰다(그림은 접속한 동안 바뀌지 않음) */
const boxes = new Map<string, Box | null>();

/** 그림의 (x, y, w, h) 장에서 그려진 픽셀의 바깥 네모(source 좌표). 빈 장이면 null */
function drawnBox(key: string, source: CanvasImageSource, x: number, y: number, w: number, h: number): Box | null {
  const known = boxes.get(key);
  if (known !== undefined) return known;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(source, x, y, w, h, 0, 0, w, h);
  const { data } = g.getImageData(0, 0, w, h);
  let [x0, x1, y0, y1] = [w, -1, h, -1];
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      if (!data[(py * w + px) * 4 + 3]) continue;
      x0 = Math.min(x0, px);
      x1 = Math.max(x1, px);
      y0 = Math.min(y0, py);
      y1 = py;
    }
  }
  const box = x1 < 0 ? null : { sx: x + x0, sy: y + y0, sw: x1 - x0 + 1, sh: y1 - y0 + 1 };
  boxes.set(key, box);
  return box;
}

export function jobNpcFace(scene: Phaser.Scene, { row, sheet = JOB_SHEET, wide }: Pick<NpcSpec, 'row' | 'sheet' | 'wide'>): NpcTalkFace | null {
  if (!scene.textures.exists(sheet)) return null;
  const source = scene.textures.get(sheet).getSourceImage() as CanvasImageSource;
  const box = drawnBox(`${sheet}:${row}`, source, 0, row * JOB_H, JOB_W, JOB_H);
  return box && { source, ...box, ...((wide ?? (sheet === JOB_SHEET && JOB_WIDE_ROWS.includes(row))) ? WIDE : SMALL) };
}

/** 주민(그림 한 장 residents-look이 아직 없으면 null) */
export function residentFace(scene: Phaser.Scene, id: string): NpcTalkFace | null {
  const atlas = 'residents-look';
  if (!scene.textures.exists(atlas)) return null;
  const texture = scene.textures.get(atlas);
  const name = `${id}:f-idle0`;
  if (!texture.has(name)) return null;
  const frame = texture.get(name);
  const source = texture.getSourceImage() as CanvasImageSource;
  const box = drawnBox(name, source, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight);
  return box && { source, ...box, ...WIDE };
}
