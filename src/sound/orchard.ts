import { sound } from './engine';

type Sound = 'leaves' | 'drop' | 'water' | 'bee' | 'cut' | 'grown';

export function orchardSound(kind: Sound) {
  const bus = sound.synth();
  if (!bus) return;
  const { ctx, tone } = bus;
  const start = ctx.currentTime;

  function voice(delay: number, duration: number, from: number, to: number, gain: number, wave?: OscillatorType) {
    const at = start + delay;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(gain, at + duration * .15);
    env.gain.exponentialRampToValueAtTime(.0001, at + duration);
    env.connect(tone);
    if (wave) {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(from, at);
      osc.frequency.exponentialRampToValueAtTime(to, at + duration);
      osc.connect(env);
      osc.start(at);
      osc.stop(at + duration);
    } else {
      const source = ctx.createBufferSource();
      const noise = ctx.createBuffer(1, Math.ceil(duration * ctx.sampleRate), ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(from, at);
      filter.frequency.exponentialRampToValueAtTime(to, at + duration);
      source.buffer = noise;
      source.connect(filter).connect(env);
      source.start(at);
    }
  }

  switch (kind) {
    case 'leaves':
      voice(0, .24, 2600, 800, .11);
      voice(.13, .26, 3800, 1100, .085);
      break;
    case 'drop':
      for (let i = 0; i < 3; i++) voice(i * .07, .105, 380 + Math.random() * 120, 90, .09, 'sine');
      break;
    case 'water':
      voice(0, .58, 1600, 3400, .09);
      for (let i = 0; i < 9; i++) voice(i * .046, .095, 400 + Math.random() * 320, 1250, .04, 'sine');
      break;
    case 'bee':
      voice(0, .48, 225, 272, .013, 'sawtooth');
      voice(.25, .38, 268, 200, .01, 'sawtooth');
      break;
    case 'grown':
      // 열매가 달리는 순간: 잎 소리 위로 맑은 음 넷이 오른다.
      voice(0, .3, 2800, 1200, .1);
      [523, 659, 784, 1047].forEach((f, i) => voice(i * .085, .5, f, f, .07, 'triangle'));
      break;
    case 'cut':
      voice(0, .18, 1100, 180, .24);
      voice(.015, .2, 300, 88, .13, 'triangle');
  }
}
