// Sound, synthesized live with WebAudio: a kick thump, the referee's whistle, the crowd's
// roar. No audio files, no network — everything is an oscillator or a noise buffer built
// in code. Silent until the first key or click unlocks the audio context.
export function createAudio() {
  return { ctx: null, muted: false, noise: null };
}

/** Build the context on the first user gesture; safe to call repeatedly. */
export function unlock(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    const length = audio.ctx.sampleRate * 1.2;
    const buffer = audio.ctx.createBuffer(1, length, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    audio.noise = buffer;
  } catch {
    audio.ctx = null;
  }
}

function tone(audio, freq, seconds, type, volume, when = 0, slideTo = null) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function noiseBurst(audio, seconds, volume, filterFreq) {
  if (!audio.ctx || audio.muted || !audio.noise) return;
  const t0 = audio.ctx.currentTime;
  const src = audio.ctx.createBufferSource();
  src.buffer = audio.noise;
  src.loop = true;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.ctx.destination);
  src.start(t0);
  src.stop(t0 + seconds + 0.02);
}

/** The boot meeting the ball: a low thump. */
export function playKick(audio) {
  tone(audio, 110, 0.09, 'sine', 0.5, 0, 55);
}

/** The referee: one blast for kickoff, three short blasts for full time. */
export function playWhistle(audio, fullTime = false) {
  if (fullTime) {
    tone(audio, 2350, 0.14, 'square', 0.12);
    tone(audio, 2350, 0.14, 'square', 0.12, 0.18);
    tone(audio, 2350, 0.4, 'square', 0.14, 0.36);
  } else {
    tone(audio, 2350, 0.35, 'square', 0.12);
  }
}

/** The crowd when the ball crosses the line: a rising roar with a few voices on top. */
export function playCheer(audio) {
  noiseBurst(audio, 1.6, 0.4, 900);
  tone(audio, 660, 0.5, 'sine', 0.06, 0.05, 880);
  tone(audio, 520, 0.6, 'sine', 0.05, 0.12, 700);
}

/** A soft click for menus and tackles. */
export function playClick(audio) {
  tone(audio, 440, 0.05, 'sine', 0.15, 0, 330);
}
