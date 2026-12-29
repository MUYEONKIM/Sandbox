import { sound } from '../../sound/engine';

export function rolling() {
  let source: AudioBufferSourceNode | undefined;
  let wind: BiquadFilterNode, gain: GainNode;
  let timer = 0;
  function dispose() {
    source?.stop();
    source?.disconnect();
    source = undefined;
    wind?.disconnect();
    gain?.disconnect();
  }
  return {
    update(speed:number, lift:boolean, dt:number) {
      const bus = sound.synth();
      if (!bus) { if(source) dispose(); return; }
      const {ctx,tone} = bus;
      if (!source) {
        source=ctx.createBufferSource();
        source.buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const samples=source.buffer.getChannelData(0);
        for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
        source.loop=true;
        wind=ctx.createBiquadFilter();
        gain=ctx.createGain();
        gain.gain.value=0;
        source.connect(wind).connect(gain).connect(tone);
        source.start();
      }
      const now=ctx.currentTime;
      wind.frequency.setTargetAtTime(140+speed*80,now,.08);
      gain.gain.setTargetAtTime(speed*.036,now,.08);
      timer-=dt;
      if(timer>0) return;
      timer=lift?.18:1.3/speed;
      const tick=ctx.createOscillator(), env=ctx.createGain();
      tick.type=lift?'triangle':'sine';
      tick.frequency.value=lift?780:115;
      tick.frequency.exponentialRampToValueAtTime(lift?230:43,now+.045);
      env.gain.value=lift?.055:.031;
      env.gain.exponentialRampToValueAtTime(.0001,now+.075);
      tick.connect(env).connect(tone);
      tick.start(); tick.stop(now+.08);
    }, dispose,
  };
}
