import type Phaser from 'phaser';
import { paintJumpShadow, paintSmoke } from '../art/effects';
import { TILE_CELL } from '../art/ground';
import { firstSprites, groundPoint, sprite, villageViewFiles, type SpriteName } from '../art/sprites';
import { paintBullet } from '../art/weapons';
import { CUBE_IDS, paintBlock } from '../blocks';
import { WEAPON_IDS, WEAPONS } from '../items';
import { POSE_FRAMES } from '../roomUse';
import { wholeAlpha } from './alphaMask';
import { TEAM_H, TEAM_W } from './avatar';
import { registerFarmTextures } from './farm';
import { registerMonsterAnims } from './monsters';
import { ensureRoomTextures } from './roomArt';

export const SMOKE_FRAMES = ['Smoke0000', 'Smoke0001', 'Smoke0002'] as const;

/**
 * 어느 맵에서나 쓰는 그림을 텍스처로 올린다. 로그인 창에서 조금씩 미리 하고(engine.ts), 남은 것은 GameScene이 시작할 때 마저 한다.
 * 이미 올린 것은 건너뛴다.
 */
export function* baseTextures(scene: Phaser.Scene): Generator<void, void, void> {
  const { textures } = scene;
  const canvases: [string, () => HTMLCanvasElement][] = [
    ...CUBE_IDS.map((id): [string, () => HTMLCanvasElement] => [`block-${id}`, () => paintBlock(id)]),
    ...WEAPON_IDS.map((id): [string, () => HTMLCanvasElement] => [id, () => WEAPONS[id].art.paint()]),
    ['bullet', paintBullet],
    ['smoke', paintSmoke],
    ['jump-shadow', paintJumpShadow],
  ];
  for (const [key, paint] of canvases) {
    if (textures.exists(key)) continue;
    textures.addCanvas(key, paint());
    yield;
  }
  const sheets: [string, SpriteName, number, number][] = [
    ['team', 'team', TEAM_W, TEAM_H],
    ['team-back', 'team-back', TEAM_W, TEAM_H],
    ['tiles', 'tiles', TILE_CELL, TILE_CELL],
  ];
  for (const [key, name, frameWidth, frameHeight] of sheets) {
    if (textures.exists(key)) continue;
    textures.addSpriteSheet(key, sprite(name), { frameWidth, frameHeight });
    yield;
  }
  // 앉은·누운 자세(2026-11-27): 프레임 이름은 '스킨 번호:자세'
  if (!textures.exists('poses')) {
    const poses = textures.addImage('poses', sprite('room/poses'))!;
    POSE_FRAMES.forEach((skin, n) => {
      for (const [pose, [x, y, w, h]] of Object.entries(skin)) poses.add(`${n}:${pose}`, 0, x, y, w, h);
    });
    yield;
  }
  for (const name of SMOKE_FRAMES) if (!textures.exists(name)) textures.addImage(name, sprite(name));
  registerMonsterAnims(scene, (id) => sprite(`monsters/${id}` as SpriteName));
  yield;
  registerFarmTextures(scene);
}

/** 접속하면 거의 시작마을이라 그 건물과 소품, 벽·가구 그림도 미리 올린다. 다른 맵에서 시작해도 마을로 갈 때 쓴다. */
export function* villageTextures(scene: Phaser.Scene, turn: number): Generator<void, void, void> {
  ensureRoomTextures(scene);
  yield;
  for (const name of [...villageViewFiles(turn), ...firstSprites().filter((n) => n.startsWith('town/'))]) {
    if (scene.textures.exists(name)) continue;
    scene.textures.addImage(name, sprite(name));
    yield;
    // 맵에 들어갈 때 가리기 검사와 땅 점 찾기에 쓴다.
    wholeAlpha(sprite(name));
    groundPoint(name);
    yield;
  }
}
