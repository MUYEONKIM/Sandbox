import type { BarnActor } from '../net/barn';
import { clip } from '../view3d/scenes/trip-sound';
import { sound } from './engine';
import { muffle, ranchSound } from './ranch';

/** 축사의 문틈에서 나는 소리(2026-12-30). 받는 파일 없이 그 자리에서 만들고, 안의 소리는 벽 너머로 들리게 낮은 소리만 남긴다 */

/** 손님의 낮은 목소리: 음 높이(Hz)와 떨림 */
const GUEST_HZ: Record<string, number> = { bear: 92, deer: 236, bird: 330, fox: 262, otter: 294, owl: 208, tapir: 156, turtle: 110 };

/** 말을 시작하는 소리 한 번 */
export function barnVoice({ kind, id = '' }: BarnActor) {
  if (kind !== 'guest' && !kind.startsWith('sparrow')) {
    ranchSound(kind as Parameters<typeof ranchSound>[0], true);
    return;
  }
  const bus = sound.synth();
  if (!bus) return;
  const { ctx } = bus;
  const bird = kind !== 'guest';
  const tone = bird ? muffle(bus, 2100, 0.35) : muffle(bus, 520, 0.8);
  const hz = bird ? (kind === 'sparrow1' ? 2300 : 2650) : GUEST_HZ[id] ?? 200;
  const notes = bird ? [0, 0.09, 0.2] : [0, 0.17];
  notes.forEach((delay, i) => {
    clip({ ctx, tone }, bird ? 0.07 : 0.3, (data, rate) => {
      let phase = 0;
      for (let k = 0; k < data.length; k++) {
        const t = k / data.length;
        phase += (2 * Math.PI * hz * (bird ? 1 + 0.4 * Math.sin(Math.PI * t) : 1 - 0.08 * i + 0.05 * Math.sin(Math.PI * t))) / rate;
        data[k] = (Math.sin(phase) + (bird ? 0 : 0.35 * Math.sin(phase * 2))) * Math.sin(Math.PI * t) ** 1.4;
      }
    }, 0.22, delay);
  });
}

/** 짚을 밟는 소리 */
export function rustle(level = 1) {
  const bus = sound.synth();
  if (!bus) return;
  const { ctx } = bus;
  clip({ ctx, tone: muffle(bus, 2600, 0.6) }, 0.5, (data, rate) => {
    for (let j = 0; j < 26; j++) {
      const at = Math.floor(Math.random() * rate * 0.38);
      const power = 0.2 + Math.random() * 0.5;
      for (let i = 0; i < 420 && at + i < data.length; i++) data[at + i] += (Math.random() * 2 - 1) * power * Math.exp(-i / 90);
    }
  }, 0.16 * level);
}
