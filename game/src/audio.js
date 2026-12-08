// Street Strikers — synthesized sound effects.
// One clear job: every sound is made with WebAudio, no audio files at all.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdNodes = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A low looping crowd bed: filtered noise, kept very quiet.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 480; filter.Q.value = 0.6;
      crowdGain = ctx.createGain(); crowdGain.gain.value = 0.015;
      src.connect(filter); filter.connect(crowdGain); crowdGain.connect(ctx.destination);
      src.start();
      crowdNodes = { src, filter };
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure(); if (!c || muted) return;
    const t = c.currentTime;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, freq) {
    const c = ensure(); if (!c || muted) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = 0.5;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.015; return muted; },
    isMuted() { return muted; },
    kick(power) { tone(140, 0.09, 'sine', 0.35, 60); noiseBurst(0.06, 0.12 * power, 500); },
    pass() { tone(220, 0.07, 'triangle', 0.18, 160); },
    bounce() { tone(90, 0.05, 'sine', 0.12, 50); },
    whistle(long) {
      tone(2350, long ? 0.55 : 0.22, 'square', 0.10);
      tone(2480, long ? 0.55 : 0.22, 'square', 0.07);
      if (long) setTimeout(() => tone(2350, 0.5, 'square', 0.10), 650);
    },
    goalCheer() {
      noiseBurst(1.6, 0.5, 1100);
      if (crowdGain && ctx) crowdGain.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.15);
      if (crowdGain && ctx) crowdGain.gain.linearRampToValueAtTime(0.015, ctx.currentTime + 2.2);
      tone(523, 0.5, 'triangle', 0.12); tone(659, 0.5, 'triangle', 0.12); tone(784, 0.7, 'triangle', 0.14);
    },
  };
}
