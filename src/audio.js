export function makeAudio() {
  let context;
  let output;
  let wind;
  let filter;
  let noise;
  let muted = false;

  function unlock() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!context) {
        context = new Audio();
        output = context.createGain();
        output.gain.value = muted ? 0 : .38;
        output.connect(context.destination);

        noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

        const air = context.createBufferSource();
        air.buffer = noise;
        air.loop = true;
        filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 360;
        wind = context.createGain();
        wind.gain.value = 0;
        air.connect(filter).connect(wind).connect(output);
        air.start();
      }
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch {
      // Audio can be unavailable while the rest of the game is playable.
    }
  }

  function cue(event) {
    if (!output || context.state !== 'running' || muted) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    const band = context.createBiquadFilter();
    const gain = context.createGain();
    const attach = event === 'attach';
    const skim = event === 'skim';
    const duration = attach ? .14 : .24;
    source.buffer = noise;
    band.type = 'bandpass';
    band.frequency.setValueAtTime(skim ? 180 : attach ? 3150 : 610, now);
    band.frequency.exponentialRampToValueAtTime(attach ? 670 : 230, now + duration);
    gain.gain.setValueAtTime(attach ? .68 : skim ? .13 : .36, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + duration);
    source.connect(band).connect(gain).connect(output);
    source.start(now);
    source.stop(now + duration);
  }

  return {
    unlock,
    cue,
    speed(speed) {
      if (!wind) return;
      wind.gain.setTargetAtTime(Math.min(.34, speed / 200), context.currentTime, .15);
      filter.frequency.setTargetAtTime(250 + speed * 15, context.currentTime, .15);
    },
    toggle() {
      muted = !muted;
      if (output) output.gain.setTargetAtTime(muted ? 0 : .38, context.currentTime, .03);
      if (!muted) unlock();
      return muted;
    },
  };
}
