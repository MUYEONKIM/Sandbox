import { assetUrl } from '../assetUrl';
import type { BarnActor, BarnAnimal } from '../net/barn';

/**
 * 축사의 문틈에 모이는 동물의 그림(public/view3d/barn/<이름>.webp). 한 장에 두 모습이다: 왼쪽 반은 조용한 모습, 오른쪽 반은 말하는 모습.
 * 두 모습은 깔고 앉은 짚의 가운데와 폭, 밑줄을 맞춰 두어 그대로 바꿔 끼운다. 조용한 모습의 키는 그림 높이를 256으로 볼 때 212다.
 */
export const barnArt = (name: string) => assetUrl(`${import.meta.env.BASE_URL}view3d/barn/${name}.webp`);
export const artName = ({ kind, id, color }: BarnActor) => (kind === 'guest' ? id ?? '' : kind.startsWith('sparrow') ? kind : `${kind}-${color ?? 'a'}`);
const SHEET_H = 256;
const BODY_H = 212;

/** 앉은 키(m) */
const TALL: Record<BarnAnimal | 'sparrow1' | 'sparrow2', number> = { hen: 0.62, duck: 0.6, pig: 0.98, sheep: 1.04, goat: 1.12, cow: 1.36, sparrow1: 0.52, sparrow2: 0.49 };
const GUEST_TALL: Record<string, number> = { bear: 1.42, deer: 1.46, bird: 1.14, fox: 0.94, otter: 0.94, owl: 0.92, tapir: 1.04, turtle: 1.06 };
/** 말하는 모습이 왼쪽을 보는 것. 나머지는 오른쪽을 본다 */
const LEFT = new Set(['pig', 'bird', 'turtle']);

export function figureOf(actor: BarnActor) {
  const { kind, id = '' } = actor;
  return {
    /** 그림 한 장의 높이(m) */
    high: ((kind === 'guest' ? GUEST_TALL[id] ?? 1 : TALL[kind]) * SHEET_H) / BODY_H,
    left: LEFT.has(kind === 'guest' ? id : kind),
    /** 키가 작은 동물은 건초 위에, 참새는 들보 위에 앉아 눈높이를 맞춘다 */
    perch: kind.startsWith('sparrow') ? 'beam' : kind === 'hen' || kind === 'duck' ? 'hay' : 'floor',
  } as const;
}

/** 머리 위에 나무나 뿔이 있는 손님은 얼굴이 그만큼 아래에 있다 */
const FACE_DOWN: Record<string, number> = { bear: 34, deer: 42, turtle: 88, bird: 10 };
/** 얼굴을 잘라 쓸 때의 위 끝(그림 높이를 256으로 본 px) */
export const faceTop = ({ id = '' }: BarnActor) => 40 + (FACE_DOWN[id] ?? 0);

const ready = new Map<string, HTMLImageElement>();
/** 받아서 풀어 둔 그림. 없으면 undefined */
export const barnPic = (name: string) => ready.get(name);
/** 그림들을 받는다. 못 받은 것이 있으면 false. 그것 없이도 말은 들린다 */
export async function wantBarn(names: readonly string[]) {
  const got = await Promise.all(names.map(async (name) => {
    if (ready.has(name)) return true;
    const image = new Image();
    image.src = barnArt(name);
    return image.decode().then(() => !!ready.set(name, image), () => false);
  }));
  return got.every(Boolean);
}
