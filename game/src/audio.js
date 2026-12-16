'use strict';
/* Tiny synthesized sound effects — no audio files, no network. */
const Sound = (() => {
  let ctx = null, muted = false;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, t0, dur, type, vol) {
    const c = ensure(); if (!c || muted) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, c.currentTime + t0);
    g.gain.linearRampToValueAtTime(vol || 0.16, c.currentTime + t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.05);
  }
  return {
    get muted() { return muted; },
    toggle() { muted = !muted; if (!muted) tone(660, 0, 0.12); return muted; },
    found(n) { tone(660 + n * 40, 0, 0.16, 'triangle', 0.2); tone(990 + n * 40, 0.09, 0.22, 'triangle', 0.18); },
    miss() { tone(160, 0, 0.2, 'sawtooth', 0.07); tone(130, 0.05, 0.22, 'sawtooth', 0.06); },
    hint() { tone(1180, 0, 0.14, 'sine', 0.12); tone(1560, 0.12, 0.2, 'sine', 0.1); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.2)); },
  };
})();
