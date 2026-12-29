import { sound } from '../../sound/engine';

// Kept on the existing effects bus, including while the window is open.
export function rideSound() {
  let source: AudioBufferSourceNode | undefined;
  let filter: BiquadFilterNode, level: GainNode;
  const tones = new Set<OscillatorNode>();
  function stop() {
    if (source) {
      source.stop();
      source.disconnect();
      level.disconnect();
      filter.disconnect();
      source = undefined;
    }
    for (const tone of tones) { tone.stop(); tone.disconnect(); }
    tones.clear();
  }
  function air(amount: number, cutoff: number) {
    const bus = sound.synth();
    if (!bus) { if (source) stop(); return; }
    const { ctx, tone } = bus;
    if (!source) {
      source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const samples = source.buffer.getChannelData(0);
      for (let n = 0; n < samples.length; n++) samples[n] = Math.random() * 2 - 1;
      source.loop = true;
      filter = ctx.createBiquadFilter();
      filter.Q.value = 0.54;
      level = ctx.createGain();
      level.gain.value = 0;
      source.connect(filter).connect(level).connect(tone);
      source.start();
    }
    level.gain.setTargetAtTime(amount, ctx.currentTime, 0.11);
    filter.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.14);
  }
  function pulse(hz: number, end: number, peak: number, duration: number, delay = 0) {
    const bus = sound.synth();
    if (!bus) return;
    const { ctx, tone } = bus, start = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = duration > 0.2 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(hz, start);
    osc.frequency.exponentialRampToValueAtTime(end, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + duration * 0.11);
    gain.gain.setValueAtTime(peak * 0.82, start + duration * 0.58);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    tones.add(osc);
    osc.connect(gain).connect(tone);
    osc.onended = () => { tones.delete(osc); osc.disconnect(); gain.disconnect(); };
    osc.start(start);
    osc.stop(start + duration);
  }
  return {
    air, stop,
    clack() {
      pulse(162, 46, 0.08, 0.105);
      pulse(96, 39, 0.065, 0.14, 0.12);
    },
    horn(echo: boolean) {
      for (const [hz, volume] of [[97, 0.13], [146, 0.075], [194, 0.033]]) {
        pulse(hz, hz * 0.975, volume, 1.28);
        if (echo) pulse(hz, hz * 0.97, volume * 0.45, 1.47, 0.36);
      }
    },
  };
}
