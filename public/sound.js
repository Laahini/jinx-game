// All the sound, made on the spot with Web Audio, so there are no audio files.
// The tune is original: marimba over soft bass, ukulele style chords and a shaker.
{
  const BPM = 112, BEAT = 60 / BPM, BARS = 24, RATE = 32000;
  let ctx = null, out = null, tune = null, noise = null, playing = null, on = true;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const swing = (b) => (b % 1 === 0.5 ? b + 0.12 : b);
  // Tune: bar by bar, each note is [beat, note number]
  const A = [[[0, 72], [1, 69], [1.5, 72], [2, 77], [3, 72]], [[0, 74], [1, 69], [1.5, 74], [2, 77]], [[0, 74], [1, 70], [1.5, 74], [2, 79], [3, 77]], [[0, 76], [1, 79], [1.5, 72], [2, 76], [3, 74]]];
  const END = [A[0], A[1], [[0, 74], [0.5, 70], [1, 74], [2, 76], [2.5, 72], [3, 79]], [[0, 77], [1, 81], [2, 77]]];
  const B = [[[0, 77], [0.5, 74], [1, 77], [2, 82], [3, 81]], [[0, 81], [1, 77], [1.5, 72], [2, 69]], [[0, 70], [0.5, 74], [1, 79], [2, 77], [3, 74]], [[0, 76], [0.5, 74], [1, 72], [2, 79]],
    [[0, 77], [0.5, 74], [1, 77], [2, 82], [3, 86]], [[0, 84], [1, 81], [1.5, 76], [2, 72]], [[0, 82], [0.5, 79], [1, 74], [2, 72], [2.5, 76], [3, 79]], [[0, 77], [1, 72], [1.5, 77]]];
  const MELODY = [...A, ...END, ...B, ...A, ...END];
  const F = [41, 57, 60, 65], Dm = [38, 57, 62, 65], Gm = [43, 58, 62, 67], C = [36, 58, 60, 64], Bb = [46, 58, 62, 65], Am = [45, 57, 60, 64];
  const EIGHT = [F, Dm, Gm, C, F, Dm, [Gm, C], F], CHORDS = [...EIGHT, Bb, F, Gm, C, Bb, Am, [Gm, C], F, ...EIGHT];

  function tone(c, to, t, f, { type = 'sine', gain = 0.2, attack = 0.004, decay = 0.4, slide = 0 }) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + decay);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g).connect(to); o.start(t); o.stop(t + attack + decay + 0.02);
  }
  function hiss(c, to, t, { gain = 0.1, decay = 0.1, attack = 0.002, freq = 6000, kind = 'highpass', q = 0.7 }) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noise; s.loop = true; f.type = kind; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + attack + decay + 0.02);
  }
  const marimba = (c, to, t, m) => { tone(c, to, t, hz(m), { gain: 0.24, decay: 0.55 }); tone(c, to, t, hz(m) * 4, { gain: 0.05, decay: 0.12 }); };
  function makeNoise(c) { noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  // The tune is worked out one note at a time into a plain list of samples. Each different
  // note is made once and reused, a bar at a time, so it never holds up the page.
  const made = new Map();
  function note(key, secs, wave) {
    if (!made.has(key)) made.set(key, Float32Array.from({ length: Math.round(secs * RATE) }, (_, i) => wave(i / RATE)));
    return made.get(key);
  }
  const fade = (t, decay) => Math.min(1, t / 0.004) * Math.exp(-6.5 * t / decay), sine = (t, f) => Math.sin(2 * Math.PI * f * t);
  const tri = (t, f) => { const x = (t * f) % 1; return 4 * Math.abs(x - 0.5) - 1; };
  const mallet = (m) => note('m' + m, 0.75, (t) => 0.24 * sine(t, hz(m)) * fade(t, 0.55) + 0.05 * sine(t, hz(m) * 4) * fade(t, 0.12) + 0.025 * sine(t, hz(m + 12)) * fade(t, 0.7));
  const bass = (m) => note('b' + m, 0.6, (t) => 0.24 * tri(t, hz(m)) * fade(t, 0.5));
  const strum = (m) => note('s' + m, 0.22, (t) => 0.06 * tri(t, hz(m)) * fade(t, 0.17));
  const shake = () => { let was = 0; return note('shaker', 0.07, (t) => { const n = Math.random() * 2 - 1, high = (n - was) / 2; was = n; return 0.035 * high * fade(t, 0.05); }); };
  const snap = () => { let a = 0, b = 0; return note('snap', 0.12, (t) => { const w = 2 * Math.PI * 1900 / RATE, n = Math.random() * 2 - 1, v = n * 0.12 + 1.86 * Math.cos(w) * a - 0.87 * b; b = a; a = v; return 0.09 * v * fade(t, 0.08); }); };
  async function render() {
    const len = Math.round(BARS * 4 * BEAT * RATE), mix = new Float32Array(len);
    const put = (sound, beat, gain = 1, late = 0) => { let k = Math.round((swing(beat) * BEAT + late) * RATE) % len; for (let i = 0; i < sound.length; i++) { mix[k] += sound[i] * gain; if (++k === len) k = 0; } }; // the end rings into the start
    for (let bar = 0; bar < BARS; bar++) {
      const at = bar * 4, half = Array.isArray(CHORDS[bar][0]) ? CHORDS[bar] : [CHORDS[bar], CHORDS[bar]];
      for (const [b, m] of MELODY[bar]) put(mallet(m), at + b);
      half.forEach(([low, ...up], h) => {
        put(bass(low < 40 ? low + 12 : low), at + h * 2);
        for (const b of [1, 1.5]) up.forEach((m, i) => put(strum(m), at + h * 2 + b, b === 1 ? 1 : 0.6, i * 0.012));
      });
      for (let b = 0; b < 4; b += 0.5) put(shake(), at + b, b % 1 ? 1 : 0.6);
      for (const b of [1, 3]) put(snap(), at + b);
      await new Promise((r) => setTimeout(r));
    }
    const loop = new AudioBuffer({ length: len, sampleRate: RATE, numberOfChannels: 1 }); loop.copyToChannel(mix, 0); made.clear(); return loop;
  }
  let starting = false;
  async function wake() { // browsers only allow sound after a tap
    if (!on) return;
    if (starting) return;
    if (!ctx) {
      starting = true;
      const AC = self.AudioContext || self.webkitAudioContext; if (!AC) return;
      ctx = new AC(); ctx.resume(); out = ctx.createGain(); out.connect(ctx.destination); // iPhones need the resume inside the tap
      try { tune = await render(); } catch { return; }
      makeNoise(ctx); starting = false;
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    if (!playing && tune && on) {
      const g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(0.45, ctx.currentTime + 1.5);
      playing = ctx.createBufferSource(); playing.buffer = tune; playing.loop = true; playing.connect(g).connect(out); playing.start();
    }
  }
  const FX = {
    pop(t) { tone(ctx, out, t, 320, { gain: 0.25, decay: 0.09, slide: 900 }); hiss(ctx, out, t + 0.05, { gain: 0.07, decay: 0.3, freq: 5000 }); },
    plop(t) { tone(ctx, out, t, 700, { gain: 0.2, decay: 0.14, slide: 180 }); },
    fizz(t) { hiss(ctx, out, t, { gain: 0.12, attack: 0.25, decay: 1.3, freq: 4500 }); hiss(ctx, out, t + 0.1, { gain: 0.1, attack: 0.15, decay: 0.8, freq: 900, kind: 'bandpass' }); },
    crush(t) { for (let i = 0; i < 5; i++) hiss(ctx, out, t + i * 0.035, { gain: 0.2 - i * 0.03, decay: 0.06, freq: 2600 - i * 300, kind: 'bandpass', q: 3 }); tone(ctx, out, t, 180, { type: 'triangle', gain: 0.2, decay: 0.2, slide: 60 }); },
    win(t) { [72, 76, 79, 84].forEach((m, i) => marimba(ctx, out, t + i * 0.1, m)); },
  };
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : on && ctx.resume(); });
  self.JinxSound = {
    render, wake,
    get on() { return on; },
    set(v) { on = v; if (!v && ctx) ctx.suspend(); if (v) { if (ctx) ctx.resume(); wake(); } },
    fx(name) { if (on && ctx && ctx.state === 'running' && noise) FX[name](ctx.currentTime + 0.01); },
  };
}
