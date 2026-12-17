// The Twin Lanterns — game logic.
//
// Two canvases show the same scene; scenes.js flips the differences. This
// file owns everything the player touches: guessing by mouse or keyboard,
// markers that appear on both twins at once, combo scoring, hints, the
// Relaxed, Blitz and Zen clocks, the magnifier and blink-compare tools,
// particles, progress dots, the persistent star atlas with achievements,
// and the end-of-scene overlay. Plain static files, no build step, no
// network. Progress lives in localStorage on the player's own machine.

(function () {
  'use strict';

  const { W, H, SCENES } = window.TwinLanternScenes;
  const audio = window.TwinLanternAudio;

  const BLITZ_SECONDS_PER_DIFF = 18;
  const FIND_POINTS = 100;
  const COMBO_STEP = 20;
  const COMBO_BONUS_CAP = 100;
  const WRONG_PENALTY = 25;
  const HINT_PENALTY = 40;
  const HINTS_PER_SCENE = 3;

  const $ = (id) => document.getElementById(id);
  const canvases = [$('canvas-left'), $('canvas-right')];
  const contexts = canvases.map((canvas) => canvas.getContext('2d'));

  const state = {
    sceneIndex: 0,
    mode: 'relaxed',
    found: new Set(),
    score: 0,
    combo: 0,
    bestCombo: 0,
    mistakes: 0,
    hintsLeft: HINTS_PER_SCENE,
    hintsUsed: 0,
    elapsed: 0,
    timeLeft: 0,
    playing: false,
    finishedScenes: new Set(),
    totalScore: 0,
    wrongMarks: [], // {side, x, y, until}
    hintMark: null, // {x, y, until}
    particles: [], // {side, x, y, vx, vy, born, life, color}
    crosshair: { side: 0, x: W / 2, y: H / 2, visible: false },
    lastTick: null,
    magnifier: false,
    blink: false,
    pointer: { side: 0, x: W / 2, y: H / 2, inside: false },
  };

  // ------------------------------------------------------- star atlas meta
  // Best stars per scene and unlocked achievements persist between visits,
  // so the six scenes form one long tour instead of six one-off puzzles.

  const ATLAS_KEY = 'twin-lanterns-atlas-v2';
  const ACHIEVEMENTS = [
    { id: 'first-light', name: 'First Light', test: (a) => a.cleared >= 1 },
    { id: 'half-tour', name: 'Half the Tour', test: (a) => a.cleared >= 3 },
    { id: 'grand-tour', name: 'Grand Tour', test: (a) => a.cleared >= SCENES.length },
    { id: 'star-collector', name: 'Star Collector', test: (a) => a.stars >= 9 },
    { id: 'constellation', name: 'Constellation', test: (a) => a.stars >= 18 },
    { id: 'combo-keeper', name: 'Combo Keeper', test: (a) => a.bestCombo >= 6 },
    { id: 'eagle-eye', name: 'Eagle Eye', test: (a) => a.perfect >= 1 },
    { id: 'blitz-runner', name: 'Blitz Runner', test: (a) => a.blitzClears >= 1 },
  ];

  function loadAtlas() {
    try {
      const raw = window.localStorage.getItem(ATLAS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (err) { /* private mode: play without persistence */ }
    return { stars: {}, bestCombo: 0, perfect: 0, blitzClears: 0, unlocked: [] };
  }

  const atlas = loadAtlas();

  function saveAtlas() {
    try {
      window.localStorage.setItem(ATLAS_KEY, JSON.stringify(atlas));
    } catch (err) { /* persistence is a bonus, never a blocker */ }
  }

  function atlasTotals() {
    const starValues = SCENES.map((item) => atlas.stars[item.id] || 0);
    return {
      stars: starValues.reduce((sum, n) => sum + n, 0),
      cleared: starValues.filter((n) => n > 0).length,
      bestCombo: atlas.bestCombo,
      perfect: atlas.perfect,
      blitzClears: atlas.blitzClears,
    };
  }

  function renderAtlas() {
    const totals = atlasTotals();
    const cells = SCENES.map((item) => {
      const earned = atlas.stars[item.id] || 0;
      const stars = [1, 2, 3]
        .map((n) => (n <= earned ? '★' : '<span class="star-off">★</span>'))
        .join('');
      return `<span class="atlas-scene">${item.name} ` +
        `<span class="atlas-stars">${stars}</span></span>`;
    }).join('');
    $('atlas').innerHTML =
      '<span class="atlas-title">Star Atlas</span>' + cells +
      `<span class="atlas-total">${totals.stars}/18 stars · ` +
      `${atlas.unlocked.length}/${ACHIEVEMENTS.length} achievements</span>`;
  }

  function recordAtlas(stars) {
    const id = scene().id;
    atlas.stars[id] = Math.max(atlas.stars[id] || 0, stars);
    atlas.bestCombo = Math.max(atlas.bestCombo, state.bestCombo);
    if (state.mistakes === 0 && state.hintsUsed === 0) atlas.perfect += 1;
    if (state.mode === 'blitz') atlas.blitzClears += 1;
    const totals = atlasTotals();
    const fresh = [];
    for (const badge of ACHIEVEMENTS) {
      if (!atlas.unlocked.includes(badge.id) && badge.test(totals)) {
        atlas.unlocked.push(badge.id);
        fresh.push(badge.name);
      }
    }
    saveAtlas();
    renderAtlas();
    return fresh;
  }

  const scene = () => SCENES[state.sceneIndex];
  const remaining = () => scene().diffs.length - state.found.size;

  // ------------------------------------------------------------------ HUD

  function formatClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function say(text) {
    $('message').textContent = text;
  }

  function refreshHud() {
    $('remaining-count').textContent = String(remaining());
    $('score-value').textContent = String(state.score);
    $('combo-value').textContent = `×${state.combo}`;
    $('combo-cell').classList.toggle('is-hot', state.combo >= 3);
    $('hint-count').textContent = String(state.hintsLeft);
    $('hint-btn').disabled = !state.playing ||
      (state.mode !== 'zen' && state.hintsLeft <= 0);
    $('clock-label').textContent = state.mode === 'blitz' ? 'Blitz left'
      : state.mode === 'zen' ? 'Zen' : 'Time';
    const clock = $('clock-value');
    if (state.mode === 'zen') {
      clock.textContent = '∞';
      clock.classList.remove('is-danger');
    } else if (state.mode === 'blitz') {
      clock.textContent = formatClock(state.timeLeft);
      clock.classList.toggle('is-danger', state.playing && state.timeLeft <= 30);
    } else {
      clock.textContent = formatClock(state.elapsed);
      clock.classList.remove('is-danger');
    }
    document.querySelectorAll('.progress-dot').forEach((dot, i) => {
      dot.classList.toggle('is-found', state.found.has(i));
    });
    document.querySelectorAll('.scene-btn').forEach((btn, i) => {
      btn.classList.toggle('is-active', i === state.sceneIndex);
      const badge = btn.querySelector('.scene-done');
      if (badge) badge.textContent = state.finishedScenes.has(i) ? '✓' : '';
    });
    $('mode-relaxed').classList.toggle('is-active', state.mode === 'relaxed');
    $('mode-blitz').classList.toggle('is-active', state.mode === 'blitz');
    $('mode-zen').classList.toggle('is-active', state.mode === 'zen');
    $('magnifier-btn').classList.toggle('is-active', state.magnifier);
    $('magnifier-btn').setAttribute('aria-pressed', String(state.magnifier));
    $('blink-btn').classList.toggle('is-active', state.blink);
    $('blink-btn').setAttribute('aria-pressed', String(state.blink));
  }

  function buildSceneBar() {
    const bar = $('scene-bar');
    bar.innerHTML = '';
    SCENES.forEach((item, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scene-btn';
      btn.innerHTML = `${item.name} · ${item.diffs.length}<span class="scene-done"></span>`;
      btn.addEventListener('click', () => {
        audio.click();
        startScene(i);
      });
      bar.appendChild(btn);
    });
  }

  function buildProgressDots() {
    const track = $('progress-track');
    track.innerHTML = '';
    scene().diffs.forEach(() => {
      const dot = document.createElement('span');
      dot.className = 'progress-dot';
      track.appendChild(dot);
    });
  }

  // -------------------------------------------------------------- lifecycle

  function startScene(index) {
    state.sceneIndex = index;
    state.found = new Set();
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.mistakes = 0;
    state.hintsLeft = HINTS_PER_SCENE;
    state.hintsUsed = 0;
    state.elapsed = 0;
    state.timeLeft = scene().diffs.length * BLITZ_SECONDS_PER_DIFF;
    state.playing = true;
    state.wrongMarks = [];
    state.hintMark = null;
    state.particles = [];
    state.crosshair = { side: 0, x: W / 2, y: H / 2, visible: false };
    $('overlay').hidden = true;
    buildProgressDots();
    say(`${scene().name}: ${scene().diffs.length} differences hide between the twins.`);
    refreshHud();
  }

  function setMode(mode) {
    if (state.mode === mode) return;
    state.mode = mode;
    audio.click();
    startScene(state.sceneIndex);
    say(mode === 'blitz'
      ? `Blitz: ${BLITZ_SECONDS_PER_DIFF} seconds per difference. Beat the clock!`
      : mode === 'zen'
        ? 'Zen: no clock, no penalties, unlimited hints. Just look.'
        : 'Relaxed: take your time, finish under par for a speed bonus.');
  }

  function starsFor() {
    const slips = state.mistakes + state.hintsUsed;
    if (slips <= 1) return 3;
    if (slips <= 4) return 2;
    return 1;
  }

  function finishScene() {
    state.playing = false;
    let bonus = 0;
    let bonusLabel = '';
    if (state.mode === 'blitz') {
      bonus = Math.floor(state.timeLeft) * 3;
      bonusLabel = 'Time bonus';
    } else if (state.mode === 'zen') {
      bonus = 0;
      bonusLabel = 'Zen bonus';
    } else {
      bonus = Math.max(0, Math.floor(scene().par - state.elapsed)) * 2;
      bonusLabel = 'Speed bonus';
    }
    state.score += bonus;
    state.finishedScenes.add(state.sceneIndex);
    state.totalScore += state.score;
    audio.win();
    refreshHud();

    const allDone = state.finishedScenes.size === SCENES.length;
    $('overlay-title').textContent = allDone
      ? 'All six scenes complete!'
      : `${scene().name} complete`;
    const stars = starsFor();
    const freshBadges = recordAtlas(stars);
    $('overlay-stars').innerHTML = [1, 2, 3]
      .map((n) => (n <= stars ? '★' : '<span class="star-off">★</span>'))
      .join('');
    const rows = [
      ['Differences found', `${scene().diffs.length} / ${scene().diffs.length}`],
      ['Best combo', `×${state.bestCombo}`],
      ['Mistakes', String(state.mistakes)],
      ['Hints used', String(state.hintsUsed)],
      [state.mode === 'blitz' ? 'Time to spare' : 'Time taken',
        formatClock(state.mode === 'blitz' ? state.timeLeft : state.elapsed)],
      [bonusLabel, `+${bonus}`],
      ['Scene score', String(state.score)],
    ];
    if (allDone) {
      const totalDiffs = SCENES.reduce((sum, item) => sum + item.diffs.length, 0);
      rows.push(['All scenes', `${totalDiffs} differences`]);
      rows.push(['Grand total', String(state.totalScore)]);
    }
    const totals = atlasTotals();
    rows.push(['Star atlas', `${totals.stars}/18 stars`]);
    if (freshBadges.length) {
      rows.push(['Achievement unlocked', freshBadges.join(', ')]);
    }
    $('overlay-stats').innerHTML = rows
      .map(([term, value]) => `<dt>${term}</dt><dd>${value}</dd>`)
      .join('');
    $('overlay-next').textContent = allDone ? 'Play the tour again' : 'Next scene';
    $('overlay').hidden = false;
    $('overlay-next').focus();
  }

  function timeUp() {
    state.playing = false;
    audio.timeUp();
    refreshHud();
    $('overlay-title').textContent = 'Out of time!';
    $('overlay-stars').innerHTML = '<span class="star-off">★ ★ ★</span>';
    $('overlay-stats').innerHTML = [
      ['Differences found', `${state.found.size} / ${scene().diffs.length}`],
      ['Still hiding', String(remaining())],
      ['Best combo', `×${state.bestCombo}`],
      ['Score', String(state.score)],
    ].map(([term, value]) => `<dt>${term}</dt><dd>${value}</dd>`).join('');
    $('overlay-next').textContent = 'Retry in Blitz';
    $('overlay').hidden = false;
    $('overlay-next').focus();
  }

  // --------------------------------------------------------------- guessing

  function burst(side, x, y) {
    const colors = ['#ffd166', '#3ddc97', '#fff3b0', '#ffb84d'];
    for (let i = 0; i < 22; i += 1) {
      const angle = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 46 + Math.random() * 92;
      state.particles.push({
        side,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 34,
        born: performance.now(),
        life: 620 + Math.random() * 380,
        color: colors[i % colors.length],
      });
    }
  }

  function guess(side, x, y) {
    if (!state.playing) return;
    const diffs = scene().diffs;
    let hit = -1;
    let bestDistance = Infinity;
    diffs.forEach((diff, i) => {
      if (state.found.has(i)) return;
      const distance = Math.hypot(x - diff.x, y - diff.y);
      if (distance <= diff.r && distance < bestDistance) {
        hit = i;
        bestDistance = distance;
      }
    });

    if (hit >= 0) {
      state.found.add(hit);
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      const bonus = Math.min((state.combo - 1) * COMBO_STEP, COMBO_BONUS_CAP);
      state.score += FIND_POINTS + bonus;
      burst(0, diffs[hit].x, diffs[hit].y);
      burst(1, diffs[hit].x, diffs[hit].y);
      audio.found(state.combo);
      say(bonus > 0
        ? `Found: ${diffs[hit].label}. Combo ×${state.combo}, +${FIND_POINTS + bonus} points!`
        : `Found: ${diffs[hit].label}. ${remaining()} to go.`);
      refreshHud();
      if (remaining() === 0) finishScene();
      return;
    }

    // Clicking an already-found difference is a shrug, not a mistake.
    const alreadyFound = diffs.some((diff, i) =>
      state.found.has(i) && Math.hypot(x - diff.x, y - diff.y) <= diff.r);
    if (alreadyFound) {
      say('That one is already found. Keep looking!');
      return;
    }

    state.mistakes += 1;
    state.combo = 0;
    if (state.mode !== 'zen') {
      state.score = Math.max(0, state.score - WRONG_PENALTY);
    }
    state.wrongMarks.push({ side, x, y, until: performance.now() + 650 });
    audio.wrong();
    say(state.mode === 'zen'
      ? 'Not there. Breathe, and look again.'
      : `Not there. −${WRONG_PENALTY} points, combo broken.`);
    refreshHud();
  }

  function useHint() {
    if (!state.playing) return;
    if (state.mode !== 'zen' && state.hintsLeft <= 0) return;
    const hidden = scene().diffs
      .map((diff, i) => ({ diff, i }))
      .filter(({ i }) => !state.found.has(i));
    if (hidden.length === 0) return;
    const pick = hidden[Math.floor(Math.random() * hidden.length)];
    if (state.mode !== 'zen') {
      state.hintsLeft -= 1;
      state.score = Math.max(0, state.score - HINT_PENALTY);
    }
    state.hintsUsed += 1;
    state.combo = 0;
    state.hintMark = {
      x: pick.diff.x,
      y: pick.diff.y,
      r: pick.diff.r,
      until: performance.now() + 2400,
    };
    audio.hint();
    say(state.mode === 'zen'
      ? 'Hint: watch the golden ring.'
      : `Hint: watch the golden ring. −${HINT_PENALTY} points.`);
    refreshHud();
  }

  // --------------------------------------------------------------- drawing

  function drawMarker(ctx, diff, now) {
    const pulse = 1 + Math.sin(now / 260) * 0.05;
    ctx.beginPath();
    ctx.arc(diff.x, diff.y, (diff.r * 0.78 + 6) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = '#3ddc97';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(diff.x, diff.y, (diff.r * 0.78 + 6) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // The tick sits at the ring's top-right, clear of the change itself.
    const tx = diff.x + diff.r * 0.55;
    const ty = diff.y - diff.r * 0.72;
    ctx.beginPath();
    ctx.arc(tx, ty, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#3ddc97';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tx - 5, ty);
    ctx.lineTo(tx - 1.4, ty + 4.2);
    ctx.lineTo(tx + 5.4, ty - 4.4);
    ctx.strokeStyle = '#06281a';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  function line2(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  function drawSide(side, now) {
    const ctx = contexts[side];
    ctx.clearRect(0, 0, W, H);
    scene().draw(ctx, side);

    for (const i of state.found) drawMarker(ctx, scene().diffs[i], now);

    if (state.hintMark && now < state.hintMark.until) {
      const { x, y, r } = state.hintMark;
      const wave = 0.72 + Math.sin(now / 150) * 0.28;
      ctx.beginPath();
      ctx.arc(x, y, r + 10 + Math.sin(now / 150) * 5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,209,102,${wave})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const mark of state.wrongMarks) {
      if (mark.side !== side || now >= mark.until) continue;
      const fade = Math.min(1, (mark.until - now) / 300);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = '#ff5d73';
      ctx.lineWidth = 4.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mark.x - 11, mark.y - 11);
      ctx.lineTo(mark.x + 11, mark.y + 11);
      ctx.moveTo(mark.x + 11, mark.y - 11);
      ctx.lineTo(mark.x - 11, mark.y + 11);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const particle of state.particles) {
      if (particle.side !== side) continue;
      const age = (now - particle.born) / 1000;
      const px = particle.x + particle.vx * age;
      const py = particle.y + particle.vy * age + 150 * age * age;
      const fade = 1 - (now - particle.born) / particle.life;
      if (fade <= 0) continue;
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.arc(px, py, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = particle.color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Blink-compare: the right twin flashes over the left twice a second,
    // so anything that changed visibly jumps while the rest sits still.
    if (state.blink && side === 0 && state.playing &&
        Math.floor(now / 450) % 2 === 1) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      scene().draw(ctx, 1);
      ctx.restore();
      ctx.fillStyle = 'rgba(7,11,29,0.78)';
      ctx.fillRect(10, 10, 148, 26);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('BLINK: right twin', 20, 28);
    }

    // Magnifier: a 2x lens that follows the pointer on either picture,
    // repainting the scene inside the lens at double scale.
    if (state.magnifier && state.pointer.inside &&
        state.pointer.side === side && state.playing) {
      const { x, y } = state.pointer;
      const lensR = 86;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, lensR, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(x, y);
      ctx.scale(2, 2);
      ctx.translate(-x, -y);
      scene().draw(ctx, side);
      for (const i of state.found) drawMarker(ctx, scene().diffs[i], now);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x, y, lensR, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, lensR + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,209,102,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      line2(ctx, x + lensR * 0.72, y + lensR * 0.72,
        x + lensR * 1.08, y + lensR * 1.08);
    }

    if (state.crosshair.visible && state.crosshair.side === side && state.playing) {
      const { x, y } = state.crosshair;
      ctx.strokeStyle = 'rgba(255,209,102,0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 23, y);
      ctx.lineTo(x - 7, y);
      ctx.moveTo(x + 7, y);
      ctx.lineTo(x + 23, y);
      ctx.moveTo(x, y - 23);
      ctx.lineTo(x, y - 7);
      ctx.moveTo(x, y + 7);
      ctx.lineTo(x, y + 23);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd166';
      ctx.fill();
    }
  }

  function frame(now) {
    if (state.lastTick === null) state.lastTick = now;
    const dt = Math.min(0.1, (now - state.lastTick) / 1000);
    state.lastTick = now;

    if (state.playing) {
      if (state.mode === 'blitz') {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          refreshHud();
          timeUp();
        }
      } else {
        state.elapsed += dt;
      }
      // The clock text only needs repainting a few times a second.
      if (Math.floor(now / 200) !== Math.floor((now - dt * 1000) / 200)) refreshHud();
    }

    state.wrongMarks = state.wrongMarks.filter((mark) => now < mark.until);
    state.particles = state.particles.filter((p) => now - p.born < p.life);
    drawSide(0, now);
    drawSide(1, now);
    requestAnimationFrame(frame);
  }

  // ----------------------------------------------------------------- input

  function canvasPoint(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  canvases.forEach((canvas, side) => {
    canvas.addEventListener('pointerdown', (event) => {
      const point = canvasPoint(canvas, event);
      state.crosshair = { side, x: point.x, y: point.y, visible: false };
      guess(side, point.x, point.y);
    });
    canvas.addEventListener('pointermove', (event) => {
      const point = canvasPoint(canvas, event);
      state.pointer = { side, x: point.x, y: point.y, inside: true };
    });
    canvas.addEventListener('pointerleave', () => {
      if (state.pointer.side === side) state.pointer.inside = false;
    });
  });

  function toggleMagnifier() {
    state.magnifier = !state.magnifier;
    audio.click();
    say(state.magnifier
      ? 'Magnifier on: hover either picture to zoom in. Clicks still guess.'
      : 'Magnifier off.');
    refreshHud();
  }

  function toggleBlink() {
    state.blink = !state.blink;
    audio.click();
    say(state.blink
      ? 'Blink compare on: changed spots jump, the rest sits still.'
      : 'Blink compare off.');
    refreshHud();
  }

  document.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === 'Tab') {
      event.preventDefault();
      state.crosshair.side = 1 - state.crosshair.side;
      state.crosshair.visible = true;
      canvases[state.crosshair.side].focus();
      return;
    }
    if (key === 'h' || key === 'H') {
      useHint();
      return;
    }
    if (key === 'r' || key === 'R') {
      startScene(state.sceneIndex);
      return;
    }
    if (key === 'm' || key === 'M') {
      toggleMagnifier();
      return;
    }
    if (key === 'b' || key === 'B') {
      toggleBlink();
      return;
    }
    const step = event.shiftKey ? 26 : 11;
    const cross = state.crosshair;
    let moved = true;
    if (key === 'ArrowLeft') cross.x = Math.max(0, cross.x - step);
    else if (key === 'ArrowRight') cross.x = Math.min(W, cross.x + step);
    else if (key === 'ArrowUp') cross.y = Math.max(0, cross.y - step);
    else if (key === 'ArrowDown') cross.y = Math.min(H, cross.y + step);
    else if (key === 'Enter') {
      cross.visible = true;
      guess(cross.side, cross.x, cross.y);
    } else moved = false;
    if (moved) {
      event.preventDefault();
      cross.visible = true;
    }
  });

  $('hint-btn').addEventListener('click', useHint);
  $('restart-btn').addEventListener('click', () => {
    audio.click();
    startScene(state.sceneIndex);
  });
  $('mode-relaxed').addEventListener('click', () => setMode('relaxed'));
  $('mode-blitz').addEventListener('click', () => setMode('blitz'));
  $('mode-zen').addEventListener('click', () => setMode('zen'));
  $('magnifier-btn').addEventListener('click', toggleMagnifier);
  $('blink-btn').addEventListener('click', toggleBlink);
  $('mute-btn').addEventListener('click', () => {
    const muted = audio.setMuted(!audio.isMuted());
    $('mute-btn').textContent = muted ? 'Sound off' : 'Sound on';
    $('mute-btn').setAttribute('aria-pressed', String(muted));
    if (!muted) audio.click();
  });
  $('overlay-again').addEventListener('click', () => startScene(state.sceneIndex));
  $('overlay-next').addEventListener('click', () => {
    if (state.finishedScenes.size === SCENES.length) {
      state.finishedScenes.clear();
      state.totalScore = 0;
      startScene(0);
      return;
    }
    if (!state.playing && remaining() > 0 && state.mode === 'blitz') {
      startScene(state.sceneIndex); // the retry button after time up
      return;
    }
    for (let step = 1; step <= SCENES.length; step += 1) {
      const next = (state.sceneIndex + step) % SCENES.length;
      if (!state.finishedScenes.has(next)) {
        startScene(next);
        return;
      }
    }
    startScene(0);
  });

  // --------------------------------------------------------- shot staging
  // ?shot=cover|market|garden|win stages a real mid-game moment so the
  // entry screenshots are honest renders of play, markers and all.

  function stageFinds(count) {
    for (let i = 0; i < count; i += 1) {
      state.found.add(i);
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      state.score += FIND_POINTS + Math.min((state.combo - 1) * COMBO_STEP, COMBO_BONUS_CAP);
    }
  }

  function applyShot(name) {
    if (name === 'cover') {
      startScene(4);
      stageFinds(4);
      state.magnifier = true;
      state.pointer = { side: 1, x: 356, y: 392, inside: true };
      say('Found: the plaque characters changed colour. Combo ×4!');
    } else if (name === 'market') {
      startScene(1);
      stageFinds(4);
      say('Found: the sign board changed colour. 5 to go.');
    } else if (name === 'garden') {
      startScene(5);
      stageFinds(3);
      state.blink = true;
      say('Blink compare on: changed spots jump, the rest sits still.');
    } else if (name === 'win') {
      startScene(5);
      stageFinds(scene().diffs.length);
      state.bestCombo = 7;
      state.elapsed = 112;
      state.finishedScenes = new Set([0, 1, 2, 3, 4]);
      state.totalScore = 5120;
      finishScene();
      return;
    } else {
      return;
    }
    refreshHud();
  }

  // ------------------------------------------------------------------ boot

  buildSceneBar();
  renderAtlas();
  startScene(0);
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (shot) applyShot(shot);
  requestAnimationFrame(frame);

  // A small handle for automated checks: read-only state, no shortcuts.
  window.__twinLanterns = {
    state,
    scenes: SCENES.map((item) => ({ id: item.id, diffs: item.diffs.length })),
    guess,
    startScene,
  };
})();
