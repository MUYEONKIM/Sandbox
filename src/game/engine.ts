import Phaser from 'phaser';
import { ensureGlowTexture, prepareGlow } from '../art/glow';
import { loadSprites, savedVillageTurn } from '../art/sprites';
import { baseTextures, villageTextures } from './baseTextures';
import { installQuickImages } from './quickImage';
import { installQuickSort } from './quickSort';
import { installQuickTextures } from './quickTexture';

/**
 * Phaser를 장면 없이 미리 켠다(2026-12-30 접속 빠르게). 로그인 창에서 글자를 치는 동안 셰이더와 공통 텍스처를 조금씩 준비해,
 * 들어갈 때 화면이 오래 멈추지 않게 한다. 장면을 얹을 때까지 캔버스는 숨기고 프레임을 돌리지 않는다.
 */

/** 휴대폰에서 한 번에 묶어 그리는 그림 수(batchOnPhone, 제가 정한 것) */
const PHONE_BATCH_TEXTURES = 8;
/** 로그인 창에서 한 번에 준비하는 시간(ms). 글자 치기가 밀리지 않을 만큼(제가 정한 것) */
const WARM_MS = 8;
/** 셰이더가 다 만들어졌는지 보는 간격(ms) */
const SHADER_CHECK_MS = 50;

let game: Phaser.Game | null = null;
let entered = false;

const nap = (ms = 0) => new Promise<void>((r) => setTimeout(r, ms));

export function prepareEngine() {
  if (game) return;
  installQuickImages();
  installQuickSort();
  installQuickTextures();
  const made = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#2c6f93',
    pixelArt: true,
    scale: { mode: Phaser.Scale.RESIZE },
    // 소리는 src/sound/engine.ts가 맡는다. Phaser가 오디오를 따로 만들지 않게 끈다.
    audio: { noAudio: true },
    // 셰이더를 기다리지 않고 만드는 확장을 켜 둔다. 게임 중에는 끈다(warmShaders).
    render: { skipUnreadyShaders: true },
  });
  game = made;
  keepRunning(made);
  made.canvas.style.visibility = 'hidden';
  made.events.once(Phaser.Core.Events.READY, () => {
    if (made.input.keyboard) made.input.keyboard.enabled = entered;
    // READY 바로 뒤에 프레임이 돌기 시작한다.
    setTimeout(() => {
      if (!entered) made.loop.sleep();
    });
    batchOnPhone(made);
    void warmUp(made);
  });
}

/** 같은 오류를 콘솔에 다시 적는 간격(ms) */
const ERROR_LOG_MS = 5000;

/**
 * 한 프레임에서 오류가 나도 다음 프레임을 그린다(2026-12-30). Phaser(dom/RequestAnimationFrame.js)는 콜백이 던지면 다음 프레임을 부르지 않아
 * 그림 하나가 늦게 온 것만으로도 게임 전체가 멈췄다. 오류는 콘솔에 그대로 남긴다.
 */
function keepRunning({ loop }: Phaser.Game) {
  const { raf } = loop;
  const start = raf.start.bind(raf);
  let last = '';
  let at = -Infinity;
  raf.start = (callback, ...rest) =>
    start((time: number) => {
      try {
        callback(time);
      } catch (error) {
        const text = String(error);
        if (text === last && time - at < ERROR_LOG_MS) return;
        last = text;
        at = time;
        reportError(error);
      }
    }, ...rest);
}

/** 준비한 엔진에 장면을 얹어 시작한다. */
export function startGame(scene: Phaser.Scene) {
  prepareEngine();
  const { loop, scene: scenes, canvas, input } = game!;
  entered = true;
  finishShaders(game!);
  if (input.keyboard) input.keyboard.enabled = true;
  canvas.style.visibility = '';
  scenes.add('game', scene, true);
  if (loop.started) loop.wake();
}

/**
 * 휴대폰에서 그림을 한 번에 여덟 장까지 묶어 그린다(2026-12-26). Phaser는 휴대폰이면 한 장마다 따로 그려서(autoMobileTextures),
 * 서로 다른 집과 소품이 섞인 주택가는 한 프레임에 200번, 시작마을은 390번을 그렸다. 묶으면 30번, 40번이다. PC는 처음부터 묶어 그린다.
 */
function batchOnPhone({ device, renderer }: Phaser.Game) {
  if (device.os.desktop || !(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  renderer.renderNodes.setMaxParallelTextureUnits(PHONE_BATCH_TEXTURES);
}

async function warmUp(made: Phaser.Game) {
  const shaders = warmShaders(made);
  try {
    await Promise.all([loadSprites(), prepareGlow()]);
  } catch {
    return;
  }
  // 장면이 아직 없어 텍스처 관리자만 쓰는 Phaser의 바탕 장면을 빌린다.
  const scene = made.scene.systemScene;
  await steps(
    (function* () {
      ensureGlowTexture(scene);
      yield;
      yield* baseTextures(scene);
      yield* villageTextures(scene, savedVillageTurn());
    })(),
  );
  await shaders;
}

/** 들어갈 때까지 조금씩 이어서 한다. 남은 것은 장면이 필요할 때 한다. */
async function steps(work: Generator<void, void, void>) {
  for (let t0 = performance.now(); !entered; ) {
    if (work.next().done) return;
    if (performance.now() - t0 < WARM_MS) continue;
    await nap();
    t0 = performance.now();
  }
}

/**
 * 그림 묶음 셰이더를 미리 만든다. Phaser는 한 번에 묶어 그리는 그림 장수(1~16)마다 셰이더를 따로 만들고, 처음 쓸 때 다 될 때까지 멈춘다
 * (PC에서 모두 0.7초). 기다리지 않는 확장이 있으면 모두 걸어 두고 다 된 것부터 받는다. 없으면 하나씩 만든다.
 */
async function warmShaders({ renderer, config }: Phaser.Game) {
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const wait = config as unknown as { skipUnreadyShaders: boolean };
  // 확장이 없으면 Phaser가 켤 때 이 값을 끈다. 게임 중에는 덜 된 셰이더의 그림을 건너뛰지 않게 늘 끈다.
  const parallel = wait.skipUnreadyShaders;
  wait.skipUnreadyShaders = false;
  const quad = renderer.renderNodes.getNode('BatchHandlerQuad') as unknown as {
    maxTexturesPerBatch: number;
    finalizeTextureCount(count: number): void;
    programManager: { getCurrentProgramSuite(): unknown };
  } | null;
  if (!quad?.finalizeTextureCount) return;
  let left = Array.from({ length: quad.maxTexturesPerBatch }, (_, i) => i + 1);
  while (left.length) {
    const later: number[] = [];
    for (const count of left) {
      if (entered) return;
      // 그릴 때마다 장수를 다시 정하므로 여기서 바꿔 둔 설정은 남지 않는다.
      wait.skipUnreadyShaders = parallel;
      quad.finalizeTextureCount(count);
      if (!quad.programManager.getCurrentProgramSuite()) later.push(count);
      wait.skipUnreadyShaders = false;
      await nap();
    }
    left = later;
    if (left.length) await nap(SHADER_CHECK_MS);
  }
}

/** 걸어 두고 아직 받지 않은 셰이더를 모두 받는다(덜 됐으면 기다림). 받지 않은 셰이더로 그리는 그림은 Phaser가 건너뛴다. */
function finishShaders({ renderer }: Phaser.Game) {
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) || renderer.gl.isContextLost()) return;
  const { programs } = renderer.shaderProgramFactory as unknown as { programs: Record<string, { compiling: boolean; _completeProgram(): void }> };
  for (const program of Object.values(programs)) if (program.compiling) program._completeProgram();
}
