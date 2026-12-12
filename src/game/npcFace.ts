import type Phaser from 'phaser';
import { lookBody } from './look';
import type { NpcTalkFace } from '../ui/npcTalk';

/**
 * 대화창 얼굴(2026-12-12 기획 CHATGPT_REPLY_NPC_DETAIL_1211.md B-5): 지금 캐릭터 그림에서 잘라 쓴다(새 그림 없음).
 * 배율은 대화창이 왼쪽 얼굴 칸에 맞춰 정한다(npcTalk.ts layoutFace, 같은 날 사용자 "더 크게 왼쪽 공간 전체 차지하게").
 * - 주민: 합성한 앞모습 서기 장(residents-look `<id>:f-idle0`)의 머리 판 18×20.
 * - 직업 NPC: npcs.png 그 줄 0번 장(앞모습)에서 머리를 16×16으로 좁게.
 *   모자 챙이 16칸을 넘는 셋(농협 직원 밀짚모자 4번 줄, 딜러 둘 모자 8·9번 줄)은 18×20.
 *   자르는 칸은 11줄을 4배로 키워 대조해 정한 것(제가 정한 것): 머리가 줄마다 같은 자리(가로 4~18, 위 2~3)라 16×16은 모두 (3, 1).
 */
const JOB_SHEET = 'npcs';
const JOB_H = 40;
const JOB_WIDE_ROWS: readonly number[] = [4, 8, 9];
const SMALL = { sx: 3, sy: 1, sw: 16, sh: 16 };
const WIDE = { sx: 2, sy: 0, sw: 18, sh: 20 };

export function jobNpcFace(scene: Phaser.Scene, row: number): NpcTalkFace | null {
  if (!scene.textures.exists(JOB_SHEET)) return null;
  const source = scene.textures.get(JOB_SHEET).getSourceImage() as CanvasImageSource;
  const c = JOB_WIDE_ROWS.includes(row) ? WIDE : SMALL;
  return { source, sx: c.sx, sy: row * JOB_H + c.sy, sw: c.sw, sh: c.sh };
}

/** 주민 얼굴(그림 한 장 residents-look이 아직 없으면 null) */
export function residentFace(scene: Phaser.Scene, id: string): NpcTalkFace | null {
  const atlas = 'residents-look';
  if (!scene.textures.exists(atlas)) return null;
  const texture = scene.textures.get(atlas);
  const frame = texture.has(`${id}:f-idle0`) ? texture.get(`${id}:f-idle0`) : null;
  const head = lookBody().frames['f-idle0'].head;
  if (!frame || !head || head === 'lie') return null;
  return {
    source: texture.getSourceImage() as CanvasImageSource,
    sx: frame.cutX + head.x,
    sy: frame.cutY + head.y,
    sw: 18,
    sh: 20,
  };
}
