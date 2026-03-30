export function vibrate(ms) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {}
}

export function playPremiumChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 6;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;
    compressor.connect(ctx.destination);

    const master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(compressor);

    const now = ctx.currentTime;

    const note = (freq, start, dur, vol = 1) => {
      ["sine", "triangle"].forEach((type, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type;
        o.frequency.value = freq;
        const gainPeak = i === 0 ? 0.75 * vol : 0.35 * vol;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        o.connect(g);
        g.connect(master);
        o.start(start);
        o.stop(start + dur + 0.05);
      });
    };

    note(523, now, 0.5, 1.0);
    note(659, now + 0.18, 0.5, 1.0);
    note(784, now + 0.36, 0.7, 1.0);
    note(1047, now + 0.54, 0.9, 0.85);
    note(1047, now + 0.9, 0.5, 0.3);

    setTimeout(() => ctx.close?.(), 2200);
  } catch {}
}
