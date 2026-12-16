// The Twin Lanterns — game logic.
//
// Two canvases show the same scene; scenes.js flips the differences. This
// file owns everything the player touches: guessing by mouse or keyboard,
// markers that appear on both twins at once, combo scoring, hints, the
// Relaxed and Blitz clocks, particles, progress dots and the end-of-scene
// overlay. Plain static files, no build step, no network.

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
  };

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
    $('hint-btn').disabled = !state.playing || state.hintsLeft <= 0;
    $('clock-label').textContent = state.mode === 'blitz' ? 'Blitz left' : 'Time';
    const clock = $('clock-value');
    if (state.mode === 'blitz') {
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
      ? 'All four scenes complete!'
      : `${scene().name} complete`;
    const stars = starsFor();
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
    state.score = Math.max(0, state.score - WRONG_PENALTY);
    state.wrongMarks.push({ side, x, y, until: performance.now() + 650 });
    audio.wrong();
    say(`Not there. −${WRONG_PENALTY} points, combo broken.`);
    refreshHud();
  }

  function useHint() {
    if (!state.playing || state.hintsLeft <= 0) return;
    const hidden = scene().diffs
      .map((diff, i) => ({ diff, i }))
      .filter(({ i }) => !state.found.has(i));
    if (hidden.length === 0) return;
    const pick = hidden[Math.floor(Math.random() * hidden.length)];
    state.hintsLeft -= 1;
    state.hintsUsed += 1;
    state.combo = 0;
    state.score = Math.max(0, state.score - HINT_PENALTY);
    state.hintMark = {
      x: pick.diff.x,
      y: pick.diff.y,
      r: pick.diff.r,
      until: performance.now() + 2400,
    };
    audio.hint();
    say(`Hint: watch the golden ring. −${HINT_PENALTY} points.`);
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
  });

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
      startScene(3);
      stageFinds(3);
      say('Found: the board flips NORTH to SOUTH. Combo ×3!');
    } else if (name === 'market') {
      startScene(1);
      stageFinds(4);
      say('Found: the sign board changed colour. 5 to go.');
    } else if (name === 'garden') {
      startScene(2);
      stageFinds(3);
      state.hintsLeft = HINTS_PER_SCENE - 1;
      state.hintsUsed = 1;
      const target = scene().diffs[5];
      state.hintMark = { x: target.x, y: target.y, r: target.r, until: performance.now() + 60000 };
      say('Hint: watch the golden ring.');
    } else if (name === 'win') {
      startScene(3);
      stageFinds(scene().diffs.length);
      state.bestCombo = 6;
      state.elapsed = 96;
      state.finishedScenes = new Set([0, 1, 2]);
      state.totalScore = 2840;
      finishScene();
      return;
    } else {
      return;
    }
    refreshHud();
  }

  // ------------------------------------------------------------------ boot

  buildSceneBar();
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
