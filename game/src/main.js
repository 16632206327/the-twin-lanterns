'use strict';
/* The Twin Lanterns — game logic (round-two edition).
   Four scenes, 8/9/9/10 differences. Click either picture; markers ring
   the spot on both. New this round: combo streaks (consecutive finds
   without a miss earn growing bonuses), a Blitz countdown mode, sparkle
   bursts on every find, and a progress trail under the pictures. */
const $ = (id) => document.getElementById(id);
const canvases = [$('left'), $('right')];
const ctxs = canvases.map((cv) => cv.getContext('2d'));
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const state = {
  scene: 0, found: new Set(), misses: 0, hints: 3, score: 0,
  seconds: 0, running: false, hintIdx: -1, hintUntil: 0,
  missMark: null, cross: { panel: 0, x: 280, y: 210, show: false },
  completed: SCENES.map(() => false), sceneScore: SCENES.map(() => 0), totalTime: 0,
  mode: 'relaxed', combo: 0, bestCombo: 0, timeLeft: 0, particles: [], timedOut: false,
};
let timer = null, raf = null;

function fmt(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function scene() { return SCENES[state.scene]; }

function buildLevelNav() {
  const nav = $('levels'); nav.innerHTML = '';
  SCENES.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = i === state.scene ? 'active' : '';
    b.innerHTML = (i + 1) + ' · ' + s.name + ' (' + s.diffs.length + ')' +
      (state.completed[i] ? ' <span class="done">✓</span>' : '');
    b.onclick = () => loadScene(i);
    nav.appendChild(b);
  });
}

function updateHud() {
  const total = scene().diffs.length;
  $('remaining').textContent = total - state.found.size;
  $('found').textContent = state.found.size + ' / ' + total;
  $('time').textContent = fmt(state.seconds);
  $('score').textContent = state.score;
  $('misses').textContent = state.misses;
  $('combo').textContent = state.combo > 1 ? '×' + state.combo : '—';
  $('comboStat').classList.toggle('hot', state.combo >= 3);
  if (state.mode === 'blitz') {
    $('time').textContent = fmt(Math.max(0, state.timeLeft));
    $('timeStat').classList.toggle('danger', state.timeLeft <= 30 && !state.timedOut);
  } else {
    $('timeStat').classList.remove('danger');
  }
  const trail = $('trail'); trail.innerHTML = '';
  for (let i = 0; i < total; i++) {
    const dot = document.createElement('span');
    dot.className = state.found.has(i) ? 'dot on' : 'dot';
    trail.appendChild(dot);
  }
  $('hintsLeft').textContent = '(' + state.hints + ')';
  $('hint').disabled = state.hints <= 0 || state.found.size >= total;
}
function say(msg) { $('message').textContent = msg; }

function draw() {
  const s = scene(), now = performance.now();
  ctxs.forEach((c, panel) => {
    c.clearRect(0, 0, W, H);
    s.draw(c, panel);
    // found markers ring both pictures
    for (const i of state.found) {
      const d = s.diffs[i];
      c.strokeStyle = '#39e07a'; c.lineWidth = 4;
      c.beginPath(); c.arc(d.x, d.y, d.r, 0, 7); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.6;
      c.beginPath(); c.arc(d.x, d.y, d.r + 4, 0, 7); c.stroke();
      c.fillStyle = '#39e07a';
      c.beginPath(); c.arc(d.x + d.r * 0.72, d.y - d.r * 0.72, 11, 0, 7); c.fill();
      c.strokeStyle = '#0c3d20'; c.lineWidth = 2.6; c.lineCap = 'round';
      const bx = d.x + d.r * 0.72, by = d.y - d.r * 0.72;
      c.beginPath(); c.moveTo(bx - 5, by); c.lineTo(bx - 1.5, by + 4); c.lineTo(bx + 5.5, by - 4.5); c.stroke();
    }
    // pulsing hint ring (twin picture only, so you still compare)
    if (panel === 1 && state.hintIdx >= 0 && now < state.hintUntil) {
      const d = s.diffs[state.hintIdx];
      const pulse = d.r + 10 + Math.sin(now / 130) * 7;
      c.strokeStyle = '#ffc94d'; c.lineWidth = 4; c.setLineDash([10, 7]);
      c.beginPath(); c.arc(d.x, d.y, pulse, 0, 7); c.stroke(); c.setLineDash([]);
    }
    // miss X
    if (state.missMark && state.missMark.panel === panel && now < state.missMark.until) {
      const m = state.missMark, a = Math.min(1, (m.until - now) / 350);
      c.strokeStyle = 'rgba(255,70,70,' + a + ')'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(m.x - 13, m.y - 13); c.lineTo(m.x + 13, m.y + 13);
      c.moveTo(m.x + 13, m.y - 13); c.lineTo(m.x - 13, m.y + 13);
      c.stroke();
    }
    // sparkle burst where a difference was just found
    for (const pt of state.particles) {
      if (pt.panel !== panel) continue;
      const age = (now - pt.born) / 700;
      if (age >= 1) continue;
      const px = pt.x + pt.vx * age * 46, py = pt.y + pt.vy * age * 46 - age * 16;
      c.globalAlpha = 1 - age;
      circ(c, px, py, 3.2 - age * 1.8, pt.col);
      c.globalAlpha = 1;
    }
    // keyboard crosshair
    if (state.cross.show && state.cross.panel === panel) {
      const { x, y } = state.cross;
      c.strokeStyle = '#ffc94d'; c.lineWidth = 2.6;
      c.beginPath(); c.arc(x, y, 20, 0, 7); c.stroke();
      c.beginPath();
      c.moveTo(x - 28, y); c.lineTo(x - 10, y); c.moveTo(x + 10, y); c.lineTo(x + 28, y);
      c.moveTo(x, y - 28); c.lineTo(x, y - 10); c.moveTo(x, y + 10); c.lineTo(x, y + 28);
      c.stroke();
      circ(c, x, y, 3, '#ffc94d');
    }
  });
  state.particles = state.particles.filter((pt) => now - pt.born < 700);
  if ((state.hintIdx >= 0 && now < state.hintUntil) ||
      state.particles.length ||
      (state.missMark && now < state.missMark.until)) {
    raf = requestAnimationFrame(draw);
  }
}

function startTimer() {
  stopTimer();
  timer = setInterval(() => {
    state.seconds++;
    if (state.mode === 'blitz') {
      state.timeLeft--;
      if (state.timeLeft <= 0) { state.timeLeft = 0; updateHud(); timeUp(); return; }
    }
    updateHud();
  }, 1000);
}
function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

function loadScene(i) {
  state.scene = i;
  state.found = new Set(); state.misses = 0; state.hints = 3;
  state.seconds = 0; state.hintIdx = -1; state.missMark = null;
  state.combo = 0; state.particles = []; state.timedOut = false;
  state.timeLeft = scene().diffs.length * 18;
  state.cross.show = false;
  state.score = state.sceneScore.reduce((a, b) => a + b, 0) - state.sceneScore[i];
  $('overlay').hidden = true;
  buildLevelNav(); updateHud(); draw();
  say(scene().name + ': ' + scene().diffs.length + ' differences hide between the twins.' +
    (state.mode === 'blitz'
      ? ' Blitz: find them all in ' + fmt(state.timeLeft) + '!'
      : ' Click either picture; chain finds for combo bonuses.'));
  if (!SHOT) startTimer();
}

function check(panel, x, y) {
  const s = scene();
  if (state.found.size >= s.diffs.length || state.timedOut) return;
  let best = -1, bestDist = 1e9;
  s.diffs.forEach((d, i) => {
    if (state.found.has(i)) return;
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist <= d.r + 8 && dist < bestDist) { best = i; bestDist = dist; }
  });
  if (best >= 0) {
    state.found.add(best);
    if (state.hintIdx === best) state.hintIdx = -1;
    state.combo++;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const comboBonus = Math.min(state.combo - 1, 5) * 20;
    state.score += 100 + comboBonus;
    for (let panel2 = 0; panel2 < 2; panel2++) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + panel2 * 0.4;
        state.particles.push({ panel: panel2, x: s.diffs[best].x, y: s.diffs[best].y,
          vx: Math.cos(a), vy: Math.sin(a), born: performance.now(),
          col: ['#ffd94d', '#39e07a', '#fff3b0', '#ff9a3d'][i % 4] });
      }
    }
    Sound.found(state.found.size);
    const left = s.diffs.length - state.found.size;
    say('Found it — ' + s.diffs[best].label + '. ' +
      (comboBonus ? 'Combo ×' + state.combo + ' (+' + comboBonus + ')! ' : '') +
      (left ? left + ' still hiding.' : 'That was the last one!'));
    updateHud(); draw();
    if (!left) completeScene();
  } else {
    state.misses++;
    state.combo = 0;
    state.score = Math.max(0, state.score - 25);
    state.missMark = { panel, x, y, until: performance.now() + 800 };
    Sound.miss();
    say('Those two spots agree. −25 points — ' +
      (s.diffs.length - state.found.size) + ' differences remain.');
    updateHud(); draw();
  }
}

function completeScene() {
  stopTimer();
  const s = scene();
  const bonus = state.mode === 'blitz'
    ? Math.max(0, state.timeLeft) * 3
    : Math.max(0, s.par - state.seconds) * 2;
  state.score += bonus;
  state.sceneScore[state.scene] = state.score -
    state.sceneScore.reduce((a, b, i) => a + (i === state.scene ? 0 : b), 0);
  state.completed[state.scene] = true;
  state.totalTime += state.seconds;
  Sound.win();
  buildLevelNav(); updateHud();
  const stars = state.misses <= 2 && state.hints >= 2 ? '★★★'
    : state.misses <= 6 ? '★★☆' : '★☆☆';
  $('stars').textContent = stars;
  const all = state.completed.every(Boolean);
  if (all) {
    $('overlayTitle').textContent = 'Both lanterns lit 🏮';
    $('overlayText').textContent = 'All ' + SCENES.length + ' scenes solved — ' +
      SCENES.reduce((a, x) => a + x.diffs.length, 0) + ' differences found. ' +
      'Final score ' + state.score + ' · best combo ×' + Math.max(1, state.bestCombo) +
      '. The twins agree at last… until you play again.';
    $('next').textContent = 'Play again ↺';
  } else {
    $('overlayTitle').textContent = s.name + ' — complete!';
    $('overlayText').textContent = 'Every difference found in ' + fmt(state.seconds) +
      (bonus ? ', earning a +' + bonus + (state.mode === 'blitz' ? ' time bonus' : ' speed bonus') : '') +
      '. Score so far: ' + state.score + '.';
    $('next').textContent = 'Next scene →';
  }
  setTimeout(() => { $('overlay').hidden = false; }, SHOT ? 0 : 650);
}

function timeUp() {
  state.timedOut = true;
  stopTimer();
  state.combo = 0;
  Sound.miss();
  buildLevelNav(); updateHud(); draw();
  const left = scene().diffs.length - state.found.size;
  $('stars').textContent = '⏰';
  $('overlayTitle').textContent = 'Time up!';
  $('overlayText').textContent = 'The lanterns dimmed with ' + left +
    ' difference' + (left === 1 ? '' : 's') + ' still hiding in ' + scene().name +
    '. Score so far: ' + state.score + '.';
  $('next').textContent = 'Retry scene ↺';
  $('overlay').hidden = false;
}

function useHint() {
  const s = scene();
  const left = s.diffs.map((d, i) => i).filter((i) => !state.found.has(i));
  if (!left.length || state.hints <= 0) return;
  state.hints--;
  state.combo = 0;
  state.score = Math.max(0, state.score - 40);
  state.hintIdx = left[Math.floor(Math.random() * left.length)];
  state.hintUntil = performance.now() + 2400;
  Sound.hint();
  say('The golden ring circles one hiding spot on the twin. −40 points.');
  updateHud(); draw();
}

canvases.forEach((cv, panel) => {
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect();
    check(panel, (e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H);
  });
  cv.addEventListener('focus', () => { state.cross.panel = panel; state.cross.show = true; draw(); });
  cv.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 28 : 12;
    const k = e.key;
    if (k.startsWith('Arrow')) {
      e.preventDefault(); state.cross.show = true; state.cross.panel = panel;
      if (k === 'ArrowLeft') state.cross.x = Math.max(0, state.cross.x - step);
      if (k === 'ArrowRight') state.cross.x = Math.min(W, state.cross.x + step);
      if (k === 'ArrowUp') state.cross.y = Math.max(0, state.cross.y - step);
      if (k === 'ArrowDown') state.cross.y = Math.min(H, state.cross.y + step);
      draw();
    } else if (k === 'Enter' || k === ' ') {
      e.preventDefault(); check(panel, state.cross.x, state.cross.y);
    }
  });
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') useHint();
  if (e.key === 'r' || e.key === 'R') loadScene(state.scene);
});
$('hint').onclick = useHint;
$('restart').onclick = () => loadScene(state.scene);
$('mute').onclick = () => { $('mute').textContent = Sound.toggle() ? '🔇 Sound off' : '🔊 Sound on'; };
$('next').onclick = () => {
  if (state.timedOut) {
    loadScene(state.scene);
  } else if (state.completed.every(Boolean)) {
    state.completed = SCENES.map(() => false);
    state.sceneScore = SCENES.map(() => 0); state.score = 0; state.totalTime = 0;
    state.bestCombo = 0;
    loadScene(0);
  } else {
    loadScene((state.scene + 1) % SCENES.length);
  }
};

function setMode(mode) {
  state.mode = mode;
  $('modeRelaxed').classList.toggle('active', mode === 'relaxed');
  $('modeBlitz').classList.toggle('active', mode === 'blitz');
  loadScene(state.scene);
}
$('modeRelaxed').onclick = () => setMode('relaxed');
$('modeBlitz').onclick = () => setMode('blitz');

/* Screenshot scenes (?shot=cover|market|garden|win): real game states with
   several differences found and several still hiding, as the brief asks. */
function applyShot() {
  const presets = {
    cover:  { scene: 3, found: [0, 4, 7], seconds: 68, score: 360, misses: 1, combo: 3 },
    market: { scene: 1, found: [1, 2, 5, 6], seconds: 132, score: 400, misses: 2 },
    garden: { scene: 2, found: [1, 4, 6], seconds: 96, score: 300, misses: 0, hint: 2 },
    win:    { scene: 3, found: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], seconds: 172, score: 2380, misses: 3, combo: 6, all: true },
  };
  const p = presets[SHOT]; if (!p) return false;
  state.scene = p.scene; state.found = new Set(p.found);
  state.seconds = p.seconds; state.score = p.score; state.misses = p.misses;
  state.combo = p.combo || 0; state.bestCombo = p.combo || 0;
  state.timeLeft = scene().diffs.length * 18;
  if (p.hint !== undefined) {
    state.hintIdx = p.hint; state.hintUntil = performance.now() + 60000; state.hints = 2;
  }
  if (p.all) { state.completed = SCENES.map(() => true);
    state.sceneScore = SCENES.map((_, i) => 500 + i * 40); }
  buildLevelNav(); updateHud(); draw();
  const left = scene().diffs.length - state.found.size;
  say(left ? 'Found ' + state.found.size + ' — ' + left + ' differences still hiding between the twins.'
           : 'Every difference found!');
  if (p.all) completeScene();
  document.title = 'shot:' + SHOT + ' found=' + state.found.size + '/' + scene().diffs.length;
  return true;
}

if (!applyShot()) loadScene(0);
