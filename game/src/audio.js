// The Twin Lanterns — synthesized sound effects.
//
// Every sound is made with WebAudio oscillators at play time: no audio
// files, no network, nothing to license. The context is created lazily on
// the first user gesture so browsers never block us for autoplay.

(function () {
  'use strict';

  let ctx = null;
  let master = null;
  let muted = false;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  // One soft plucked note: sine partials with a fast attack and a long,
  // lantern-warm decay. `when` is seconds from now, `gain` is peak level.
  function pluck(freq, when, duration, gain) {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const env = ctx.createGain();
    const overtoneGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.value = freq;
    overtone.type = 'triangle';
    overtone.frequency.value = freq * 2;
    overtoneGain.gain.value = 0.22;

    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(env);
    overtone.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(master);

    osc.start(t0);
    overtone.start(t0);
    osc.stop(t0 + duration + 0.05);
    overtone.stop(t0 + duration + 0.05);
  }

  // A short filtered noise puff, used for the "wrong guess" thud.
  function thud(when) {
    const t0 = ctx.currentTime + when;
    const length = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t0);
    filter.frequency.exponentialRampToValueAtTime(120, t0 + 0.15);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.5, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
    source.connect(filter);
    filter.connect(env);
    env.connect(master);
    source.start(t0);
  }

  function play(notes) {
    if (muted) return;
    if (!ensureContext()) return;
    for (const note of notes) {
      pluck(note.f, note.at, note.dur || 0.5, note.g || 0.32);
    }
  }

  // Pentatonic ladder so rising combos literally climb the scale.
  const LADDER = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];

  window.TwinLanternAudio = {
    // A find: two notes, the second higher the longer the combo runs.
    found(combo) {
      const step = Math.min(Math.max(combo - 1, 0), LADDER.length - 2);
      play([
        { f: LADDER[step], at: 0, dur: 0.45 },
        { f: LADDER[step + 1], at: 0.09, dur: 0.6, g: 0.36 },
      ]);
    },

    // A miss: a low thud under a sinking minor note.
    wrong() {
      if (muted || !ensureContext()) return;
      thud(0);
      play([{ f: 196.0, at: 0.02, dur: 0.4, g: 0.3 }]);
    },

    // A hint: a gentle shimmering arpeggio, quieter than a find.
    hint() {
      play([
        { f: 1318.51, at: 0, dur: 0.5, g: 0.18 },
        { f: 1567.98, at: 0.11, dur: 0.5, g: 0.18 },
        { f: 2093.0, at: 0.22, dur: 0.7, g: 0.16 },
      ]);
    },

    // Scene complete: a small fanfare up the ladder and home.
    win() {
      play([
        { f: 523.25, at: 0, dur: 0.55 },
        { f: 659.25, at: 0.13, dur: 0.55 },
        { f: 783.99, at: 0.26, dur: 0.55 },
        { f: 1046.5, at: 0.42, dur: 0.95, g: 0.4 },
        { f: 1318.51, at: 0.58, dur: 1.0, g: 0.3 },
      ]);
    },

    // Blitz ran out: three descending notes.
    timeUp() {
      play([
        { f: 659.25, at: 0, dur: 0.4 },
        { f: 523.25, at: 0.18, dur: 0.4 },
        { f: 392.0, at: 0.36, dur: 0.8, g: 0.36 },
      ]);
    },

    // UI clicks stay almost inaudible: feedback, not decoration.
    click() {
      play([{ f: 880.0, at: 0, dur: 0.14, g: 0.1 }]);
    },

    setMuted(value) {
      muted = Boolean(value);
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },

    isMuted() {
      return muted;
    },
  };
})();
