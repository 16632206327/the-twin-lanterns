'use strict';
/* The Twin Lanterns — four hand-drawn (in code) scenes.
   Each scene paints itself twice: variant 0 = original, variant 1 = twin.
   The twin quietly changes exactly the spots listed in `diffs`.
   Round-two edition: a fourth scene (Snowy Station) joins the original
   three, and main.js adds combo streaks plus a Blitz countdown mode. */
const W = 560, H = 420;

function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function ell(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
function rrect(c, x, y, w, h, r, col) {
  c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
function poly(c, pts, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
}
function line(c, x0, y0, x1, y1, col, w) {
  c.strokeStyle = col; c.lineWidth = w || 2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
}
function cloud(c, x, y, s, col) {
  ell(c, x, y, 42 * s, 15 * s, col); ell(c, x - 26 * s, y + 5 * s, 28 * s, 11 * s, col);
  ell(c, x + 28 * s, y + 5 * s, 30 * s, 12 * s, col); ell(c, x + 2 * s, y - 9 * s, 26 * s, 13 * s, col);
}
function bird(c, x, y, s, col) {
  c.strokeStyle = col; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath();
  c.moveTo(x - 11 * s, y); c.quadraticCurveTo(x - 4 * s, y - 7 * s, x, y);
  c.quadraticCurveTo(x + 4 * s, y - 7 * s, x + 11 * s, y); c.stroke();
}
function pine(c, x, y, s, dark, light) {
  rect(c, x - 3 * s, y - 14 * s, 6 * s, 16 * s, '#5b3a22');
  for (let i = 0; i < 3; i++) {
    const w = (30 - i * 7) * s, top = y - (58 - i * 16) * s;
    poly(c, [[x - w / 2, top + 26 * s], [x + w / 2, top + 26 * s], [x, top]], i % 2 ? light : dark);
  }
}
function lantern(c, x, y, r, col, glow) {
  if (glow) { const g = c.createRadialGradient(x, y, 2, x, y, r * 3.2);
    g.addColorStop(0, glow); g.addColorStop(1, 'rgba(255,180,60,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3.2, 0, 7); c.fill(); }
  ell(c, x, y, r * 0.82, r, col);
  c.strokeStyle = 'rgba(90,30,10,.45)'; c.lineWidth = 1.4;
  for (const k of [-0.45, 0, 0.45]) { c.beginPath();
    c.ellipse(x, y, Math.abs(r * 0.82 * Math.cos(k * 1.9)) + 1, r, 0, 0, 7); c.stroke(); }
  rect(c, x - r * 0.4, y - r - 3, r * 0.8, 5, '#7a2d12');
  rect(c, x - r * 0.4, y + r - 2, r * 0.8, 5, '#7a2d12');
  line(c, x, y + r + 3, x, y + r + 13, '#d94f30', 2);
}

/* ---------------- Scene 1: Harbor at Dawn ---------------- */
function drawHarbor(c, v) {
  rect(c, 0, 0, W, H, grad(c, 0, 0, 0, H, [[0, '#2e4a7a'], [0.42, '#e8906b'], [0.62, '#f7c873'], [1, '#f7c873']]));
  // sun (diff: twin's sun is smaller and paler)
  const sr = v ? 26 : 36;
  const sg = c.createRadialGradient(468, 74, 4, 468, 74, 110);
  sg.addColorStop(0, 'rgba(255,230,160,.95)'); sg.addColorStop(1, 'rgba(255,190,90,0)');
  c.fillStyle = sg; c.beginPath(); c.arc(468, 74, 110, 0, 7); c.fill();
  circ(c, 468, 74, sr, v ? '#f2d492' : '#ffe9a8');
  cloud(c, 300, 52, 0.9, 'rgba(255,214,190,.85)');
  cloud(c, 520, 130, 0.7, 'rgba(255,205,180,.7)');
  if (!v) cloud(c, 140, 58, 1.05, 'rgba(255,222,200,.92)');        // diff: cloud gone
  bird(c, 330, 96, 1, '#33415e'); bird(c, 362, 78, 0.8, '#33415e');
  if (v) bird(c, 396, 104, 0.9, '#33415e');                          // diff: extra bird
  // distant headland + lighthouse
  poly(c, [[0, 262], [120, 210], [210, 262]], '#5d4a6e');
  poly(c, [[0, 262], [90, 224], [170, 262]], '#4c3c5e');
  rect(c, 78, 128, 30, 96, '#f3ead8');
  poly(c, [[78, 150], [108, 150], [108, 168], [78, 168]], '#c94f3d');
  poly(c, [[78, 186], [108, 186], [108, 204], [78, 204]], '#c94f3d');
  rect(c, 74, 116, 38, 12, '#33415e');
  poly(c, [[70, 116], [116, 116], [93, 96]], '#26324a');
  rrect(c, 86, 132, 14, 16, 3, v ? '#33415e' : '#ffd94d');           // diff: lamp dark
  if (!v) { const g = c.createRadialGradient(93, 140, 2, 93, 140, 46);
    g.addColorStop(0, 'rgba(255,220,120,.8)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    c.fillStyle = g; c.beginPath(); c.arc(93, 140, 46, 0, 7); c.fill(); }
  // harbor houses
  const houses = [[150, 216, '#e8b07d', '#8c4a3a'], [205, 226, '#d98e6a', '#6e3b52'], [258, 218, '#eac9a0', '#7a4a3a']];
  for (const [x, y, wall, roof] of houses) {
    rect(c, x, y, 46, 46, wall);
    poly(c, [[x - 5, y], [x + 51, y], [x + 23, y - 24]], roof);
    rrect(c, x + 8, y + 12, 11, 13, 2, '#ffe9a8'); rrect(c, x + 27, y + 12, 11, 13, 2, '#5a6b8c');
    rect(c, x + 17, y + 28, 12, 18, '#5b3a22');
  }
  line(c, 228, 202, 228, 172, '#4a3220', 3);
  poly(c, [[228, 172], [252, 178], [228, 186]], v ? '#3d7ac9' : '#d94f30'); // diff: flag colour
  // sea
  rect(c, 0, 262, W, H - 262, grad(c, 0, 262, 0, H, [[0, '#e8a06b'], [0.25, '#7d7fa8'], [1, '#2e4a7a']]));
  c.fillStyle = 'rgba(255,220,150,.5)';
  for (let i = 0; i < 26; i++) {
    const y = 272 + (i * 37) % 140, x = 420 + ((i * 53) % 90) - 45, w = 14 + (i * 29) % 30;
    c.fillRect(x, y, w, 3);
  }
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2;
  for (let i = 0; i < 12; i++) { const y = 282 + i * 12, x = (i * 97) % 480;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 18, y - 5, x + 36, y); c.stroke(); }
  // big sailboat
  line(c, 318, 196, 318, 300, '#4a3220', 4);
  poly(c, [[322, 202], [322, 292], [376, 292]], '#fff4e0');
  poly(c, [[314, 214], [314, 292], [272, 292]], '#f7e3c2');
  poly(c, [[322, 238], [322, 256], [352, 256]], v ? '#3d7ac9' : '#d94f30'); // diff: sail stripe
  poly(c, [[262, 300], [388, 300], [366, 326], [284, 326]], '#7a3b2e');
  rect(c, 262, 294, 126, 8, '#a85a3a');
  circ(c, 306, 311, 6, '#ffe9a8'); circ(c, 332, 311, 6, '#ffe9a8'); circ(c, 358, 311, 6, '#ffe9a8');
  poly(c, [[318, 196], [340, 202], [318, 210]], '#ffc94d');
  // small boat
  line(c, 452, 262, 452, 318, '#4a3220', 3);
  poly(c, [[456, 268], [456, 314], [488, 314]], '#ffe9d2');
  poly(c, [[420, 320], [496, 320], [482, 338], [434, 338]], '#3d5a7a');
  // buoy (diff: stripes swap)
  poly(c, [[112, 352], [132, 352], [126, 322], [118, 322]], v ? '#f3ead8' : '#d94f30');
  rect(c, 116, 334, 12, 7, v ? '#d94f30' : '#f3ead8');
  circ(c, 122, 318, 5, '#ffd94d');
  ell(c, 122, 356, 26, 5, 'rgba(255,255,255,.35)');
  // dock + crates (diff: crate colour)
  rect(c, 392, 366, 168, 12, '#6b4a2f');
  for (let i = 0; i < 5; i++) rect(c, 402 + i * 36, 378, 8, 34, '#54381f');
  rrect(c, 452, 330, 36, 36, 3, v ? '#3d7a5c' : '#b07a3a');
  line(c, 452, 330, 488, 366, 'rgba(0,0,0,.25)', 3); line(c, 488, 330, 452, 366, 'rgba(0,0,0,.25)', 3);
  rrect(c, 496, 340, 30, 26, 3, '#8c5f30');
  lantern(c, 416, 330, 13, '#ff9a3d', 'rgba(255,170,60,.55)');
  line(c, 416, 366, 416, 344, '#4a3220', 3);
}

/* ---------------- Scene 2: Night Market ---------------- */
function drawMarket(c, v) {
  rect(c, 0, 0, W, H, grad(c, 0, 0, 0, H, [[0, '#141b3d'], [0.55, '#33204f'], [1, '#4a2750']]));
  for (let i = 0; i < 70; i++) {
    const x = (i * 83) % W, y = (i * 47) % 190;
    circ(c, x, y, i % 5 === 0 ? 2 : 1.2, 'rgba(255,246,220,.85)');
  }
  if (!v) circ(c, 206, 44, 3, '#fff6dc');                            // diff: bright star gone
  // moon (diff: crescent flips)
  circ(c, 492, 58, 27, '#f7ead0');
  circ(c, v ? 480 : 504, 50, 23, '#1b2145');
  // rooftops silhouette
  poly(c, [[0, 190], [70, 150], [150, 190], [230, 142], [320, 190], [410, 148], [490, 190], [560, 156], [560, 230], [0, 230]], '#221536');
  // string lanterns
  const cols = ['#ff9a3d', '#ff5d73', '#ffd94d', '#ff9a3d', '#7ee2a0', '#ff5d73', '#ffd94d', '#ff9a3d'];
  for (let i = 0; i < 8; i++) {
    const x = 46 + i * 67, y = 96 + Math.sin(i * 0.9) * 12;
    line(c, x - 34, y - 34, x, y - 16, 'rgba(255,230,190,.5)', 1.6);
    line(c, x, y - 16, x + 34, y - 34 + Math.sin((i + 1) * 0.9) * 12 - Math.sin(i * 0.9) * 12, 'rgba(255,230,190,.5)', 1.6);
    const col = (v && i === 4) ? '#4db2ff' : cols[i];                // diff: one lantern blue
    lantern(c, x, y, 15, col, 'rgba(255,170,60,.4)');
  }
  // ground
  rect(c, 0, 348, W, 72, grad(c, 0, 348, 0, H, [[0, '#3d2547'], [1, '#241536']]));
  ell(c, 280, 392, 250, 20, 'rgba(255,180,90,.14)');
  // left stall
  rect(c, 36, 252, 168, 100, '#5b3a4a');
  for (let i = 0; i < 6; i++) poly(c, [[26 + i * 31, 252], [57 + i * 31, 252], [48 + i * 31, 222], [35 + i * 31, 222]],
    (v && i === 2) ? '#3d7ac9' : (i % 2 ? '#f3ead8' : '#c94f3d'));    // diff: awning stripe
  rect(c, 36, 318, 168, 10, '#7a4a2f');
  const jars = ['#ffb340', '#ff5d73', '#7ee2a0', '#ffd94d', '#ff9a3d'];
  jars.forEach((col, i) => { const x = 56 + i * 32;
    rrect(c, x, 288, 22, 30, 6, (v && i === 1) ? '#4db2ff' : col);   // diff: jar colour
    rect(c, x + 3, 282, 16, 7, '#7a4a2f'); });
  // hanging sign (diff: number changes)
  line(c, 120, 222, 120, 196, '#d9c9a8', 2);
  rrect(c, 92, 164, 56, 34, 6, '#f7ead0');
  c.fillStyle = '#8c2d1f'; c.font = 'bold 24px Georgia'; c.textAlign = 'center';
  c.fillText(v ? '9' : '6', 120, 190);
  // right stall: noodle stand
  rect(c, 356, 252, 168, 100, '#4a3a5b');
  for (let i = 0; i < 6; i++) poly(c, [[346 + i * 31, 252], [377 + i * 31, 252], [368 + i * 31, 222], [355 + i * 31, 222]],
    i % 2 ? '#ffd94d' : '#7a3b6e');
  rect(c, 356, 318, 168, 10, '#7a4a2f');
  // steaming pot (diff: steam curls the other way / one puff missing)
  ell(c, 440, 306, 42, 16, '#2e2e3d'); rrect(c, 400, 292, 80, 24, 8, '#45455c');
  ell(c, 440, 292, 40, 10, '#f7c873');
  c.strokeStyle = 'rgba(255,246,220,.75)'; c.lineWidth = 3; c.lineCap = 'round';
  for (const dx of (v ? [-18, 18] : [-18, 0, 18])) { c.beginPath();
    c.moveTo(440 + dx, 278); c.bezierCurveTo(430 + dx, 262, 450 + dx, 254, 440 + dx, 238); c.stroke(); }
  // bowls
  for (let i = 0; i < 3; i++) { const x = 378 + i * 26;
    poly(c, [[x, 312], [x + 22, 312], [x + 17, 322], [x + 5, 322]], '#f3ead8');
    ell(c, x + 11, 312, 11, 3.4, '#e8906b'); }
  lantern(c, 512, 282, 14, '#ff5d73', 'rgba(255,120,140,.45)');
  // centre arch + big lantern
  rect(c, 252, 238, 10, 114, '#6b2d3a'); rect(c, 298, 238, 10, 114, '#6b2d3a');
  rrect(c, 238, 222, 84, 18, 6, '#8c2d1f');
  lantern(c, 280, 282, 26, '#ff9a3d', 'rgba(255,170,60,.6)');
  line(c, 280, 240, 280, 254, '#d9c9a8', 2);
  // cat on the left counter (diff: cat missing in twin)
  if (!v) {
    ell(c, 186, 308, 17, 11, '#2b2438'); circ(c, 172, 298, 10, '#2b2438');
    poly(c, [[165, 292], [168, 282], [173, 291]], '#2b2438');
    poly(c, [[174, 291], [179, 282], [181, 293]], '#2b2438');
    circ(c, 169, 298, 1.8, '#ffd94d'); circ(c, 176, 298, 1.8, '#ffd94d');
    c.strokeStyle = '#2b2438'; c.lineWidth = 4; c.beginPath();
    c.moveTo(201, 306); c.quadraticCurveTo(216, 296, 212, 282); c.stroke();
  }
  // window in the back wall (diff: round vs square)
  if (v) rrect(c, 262, 168, 36, 36, 3, '#ffd94d'); else circ(c, 280, 186, 19, '#ffd94d');
  line(c, 280, 168, 280, 204, '#8c2d1f', 3); line(c, 262, 186, 298, 186, '#8c2d1f', 3);
}

/* ---------------- Scene 3: Alpine Garden ---------------- */
function drawGarden(c, v) {
  rect(c, 0, 0, W, H, grad(c, 0, 0, 0, H, [[0, '#8ec9e8'], [0.5, '#cdeeda'], [1, '#eaf7d8']]));
  circ(c, 66, 56, 26, '#fff3b0');
  const sg = c.createRadialGradient(66, 56, 4, 66, 56, 90);
  sg.addColorStop(0, 'rgba(255,240,170,.9)'); sg.addColorStop(1, 'rgba(255,240,170,0)');
  c.fillStyle = sg; c.beginPath(); c.arc(66, 56, 90, 0, 7); c.fill();
  cloud(c, 220, 52, 0.95, 'rgba(255,255,255,.95)');
  cloud(c, 452, 40, 0.8, 'rgba(255,255,255,.9)');
  if (v) cloud(c, 340, 84, 0.62, 'rgba(255,255,255,.9)');            // diff: extra cloud
  // mountains (diff: snow cap smaller on the right peak)
  poly(c, [[-20, 250], [130, 92], [280, 250]], '#7a8fb0');
  poly(c, [[96, 128], [130, 92], [166, 130], [146, 142], [130, 128], [114, 144]], '#ffffff');
  poly(c, [[210, 250], [392, 70], [580, 250]], '#667fa3');
  if (v) poly(c, [[366, 98], [392, 70], [420, 100], [404, 108], [392, 96], [380, 110]], '#ffffff');
  else poly(c, [[344, 122], [392, 70], [442, 124], [418, 138], [392, 116], [366, 140]], '#ffffff');
  poly(c, [[0, 262], [180, 196], [360, 262], [560, 206], [560, 300], [0, 300]], '#5c9464');
  // meadow
  rect(c, 0, 286, W, H - 286, grad(c, 0, 286, 0, H, [[0, '#79b96a'], [1, '#4a8a4e']]));
  ell(c, 120, 330, 150, 34, 'rgba(255,255,190,.18)');
  // cabin
  rect(c, 356, 238, 118, 74, '#8c5f3a');
  for (let i = 0; i < 4; i++) rect(c, 356, 252 + i * 16, 118, 3, 'rgba(0,0,0,.18)');
  poly(c, [[344, 240], [486, 240], [415, 196]], '#6e3b2e');
  rect(c, 442, 204, 16, 30, '#9a9aa8');                              // chimney
  if (!v) { ell(c, 452, 192, 9, 7, 'rgba(255,255,255,.85)');
    ell(c, 460, 176, 12, 9, 'rgba(255,255,255,.7)'); ell(c, 472, 158, 15, 11, 'rgba(255,255,255,.5)'); }
  // diff: no chimney smoke in twin
  rrect(c, 404, 264, 24, 48, 4, '#5b3a22');
  circ(c, 422, 290, 3, '#ffd94d');
  rrect(c, 368, 256, 24, 24, 3, v ? '#5a6b8c' : '#ffe9a8');          // diff: window dark
  line(c, 380, 256, 380, 280, '#5b3a22', 3); line(c, 368, 268, 392, 268, '#5b3a22', 3);
  rrect(c, 438, 256, 24, 24, 3, '#ffe9a8');
  line(c, 450, 256, 450, 280, '#5b3a22', 3); line(c, 438, 268, 462, 268, '#5b3a22', 3);
  // pines (diff: one pine missing)
  pine(c, 52, 300, 1.25, '#2e6b46', '#3d8a5a');
  pine(c, 104, 288, 0.95, '#2e6b46', '#3d8a5a');
  if (!v) pine(c, 300, 296, 1.1, '#2e6b46', '#3d8a5a');
  pine(c, 520, 302, 1.3, '#2e6b46', '#3d8a5a');
  pine(c, 332, 282, 0.8, '#35754e', '#47965f');
  // pond (diff: duckling count)
  ell(c, 150, 366, 104, 34, '#7fc4de');
  ell(c, 150, 362, 92, 27, '#a5dcf0');
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
  for (const [x, y, w] of [[92, 356, 34], [168, 378, 44], [120, 388, 28]]) {
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 5, x + w, y); c.stroke(); }
  function duck(x, y, s) {
    ell(c, x, y, 15 * s, 9 * s, '#fff7e8'); circ(c, x + 13 * s, y - 8 * s, 7 * s, '#fff7e8');
    poly(c, [[x + 18 * s, y - 9 * s], [x + 27 * s, y - 6 * s], [x + 18 * s, y - 4 * s]], '#ff9a3d');
    circ(c, x + 15 * s, y - 10 * s, 1.6 * s, '#26324a');
    poly(c, [[x - 14 * s, y - 2 * s], [x - 22 * s, y - 10 * s], [x - 8 * s, y - 6 * s]], '#f0e2c8');
  }
  duck(128, 362, 1);
  duck(84, 378, 0.55); duck(108, 386, 0.55);
  if (!v) duck(64, 368, 0.55);                                       // diff: third duckling gone
  // fence (diff: one plank shorter / gap)
  for (let i = 0; i < 7; i++) {
    const x = 268 + i * 26, h = (v && i === 3) ? 22 : 38;
    rrect(c, x, 348 - h + 38 - 38 + (38 - h), 12, h, 3, '#a87a4a');
    poly(c, [[x, 348 - h + (38 - h)], [x + 12, 348 - h + (38 - h)], [x + 6, 340 - h + (38 - h)]], '#a87a4a');
  }
  rect(c, 264, 330, 178, 6, '#8c6238'); rect(c, 264, 344, 178, 6, '#8c6238');
  // flowers (diff: one flower colour; and a sunflower appears)
  const beds = [[36, 398], [70, 408], [236, 402], [268, 412], [470, 404], [508, 394], [300, 396]];
  beds.forEach(([x, y], i) => {
    line(c, x, y, x, y - 14, '#2e6b46', 2.4);
    const col = (v && i === 4) ? '#4db2ff' : ['#ff5d73', '#ffd94d', '#ff9a3d', '#c98ae8'][i % 4];
    for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2;
      circ(c, x + Math.cos(a) * 6, y - 18 + Math.sin(a) * 6, 5, col); }
    circ(c, x, y - 18, 4, '#fff3b0');
  });
  if (v) { line(c, 196, 318, 196, 282, '#2e6b46', 4);
    for (let p = 0; p < 10; p++) { const a = p / 10 * Math.PI * 2;
      ell(c, 196 + Math.cos(a) * 15, 272 + Math.sin(a) * 15, 8, 5, '#ffc94d'); }
    circ(c, 196, 272, 12, '#7a4a1f'); }                              // diff: sunflower appears
  // path stones
  for (const [x, y, r] of [[416, 330, 15], [404, 352, 18], [420, 378, 21], [398, 404, 24]])
    ell(c, x, y, r, r * 0.42, '#c9c2b2');
  bird(c, 150, 108, 0.9, '#3d5a7a'); bird(c, 182, 92, 0.75, '#3d5a7a');
}

/* ---------------- Scene 4: Snowy Station (new this round) ---------------- */
function drawStation(c, v) {
  // night sky, aurora ribbons and falling snow
  rect(c, 0, 0, W, H, grad(c, 0, 0, 0, H, [[0, '#101c3f'], [0.5, '#27355f'], [1, '#3d4a73']]));
  c.globalAlpha = 0.35;
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ['#57e6b8', '#4db2ff', '#9a7ee8'][i];
    c.beginPath(); c.moveTo(-20, 30 + i * 22);
    c.bezierCurveTo(150, 4 + i * 20, 330, 66 + i * 16, 580, 18 + i * 24);
    c.lineTo(580, 44 + i * 24);
    c.bezierCurveTo(330, 92 + i * 16, 150, 34 + i * 20, -20, 58 + i * 22);
    c.closePath(); c.fill();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 90; i++) {
    const x = (i * 67) % W, y = (i * 41) % 300;
    circ(c, x, y, i % 6 === 0 ? 2.2 : 1.3, 'rgba(255,255,255,.8)');
  }
  circ(c, 516, 44, 19, '#f7ead0'); circ(c, 508, 38, 16, '#16224a');
  // snowy hills and pines behind the station
  poly(c, [[0, 238], [110, 168], [230, 238]], '#5a6d99');
  poly(c, [[330, 238], [452, 158], [580, 238]], '#4d5f88');
  ell(c, 110, 196, 66, 16, 'rgba(255,255,255,.55)');
  ell(c, 452, 188, 72, 17, 'rgba(255,255,255,.5)');
  pine(c, 40, 252, 1.15, '#22443a', '#2e5c4a');
  pine(c, 96, 244, 0.85, '#22443a', '#2e5c4a');
  pine(c, 532, 250, 1.0, '#22443a', '#2e5c4a');
  // station building with clock tower
  rect(c, 176, 128, 208, 104, '#6e4a5e');
  poly(c, [[162, 130], [398, 130], [280, 88]], '#46304e');
  poly(c, [[162, 130], [398, 130], [384, 120], [176, 120]], '#eef3fb');
  rect(c, 250, 34, 60, 78, '#7d5570');
  poly(c, [[242, 38], [318, 38], [280, 8]], '#46304e');
  poly(c, [[242, 38], [318, 38], [306, 30], [254, 30]], '#eef3fb');
  // clock (diff: hands show a different time)
  circ(c, 280, 66, 25, '#f7ead0');
  c.strokeStyle = '#46304e'; c.lineWidth = 3;
  c.beginPath(); c.arc(280, 66, 25, 0, 7); c.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2;
    line(c, 280 + Math.cos(a) * 20, 66 + Math.sin(a) * 20,
            280 + Math.cos(a) * 23, 66 + Math.sin(a) * 23, '#46304e', 2); }
  const hourA = (v ? 9.2 : 6.0) / 12 * Math.PI * 2 - Math.PI / 2;
  const minA = (v ? 4 : 0) / 12 * Math.PI * 2 - Math.PI / 2;
  line(c, 280, 66, 280 + Math.cos(hourA) * 13, 66 + Math.sin(hourA) * 13, '#26324a', 4);
  line(c, 280, 66, 280 + Math.cos(minA) * 19, 66 + Math.sin(minA) * 19, '#c94f3d', 3);
  circ(c, 280, 66, 3.4, '#26324a');
  // destination sign (diff: NORTH becomes SOUTH)
  rrect(c, 212, 140, 136, 30, 6, '#f7ead0');
  c.strokeStyle = '#8c2d1f'; c.lineWidth = 2.4; c.strokeRect(216, 144, 128, 22);
  c.fillStyle = '#8c2d1f'; c.font = 'bold 19px Georgia'; c.textAlign = 'center';
  c.fillText(v ? 'SOUTH' : 'NORTH', 280, 162);
  // lit building windows
  for (const x of [196, 330]) { rrect(c, x, 186, 34, 40, 4, '#ffd94d');
    line(c, x + 17, 186, x + 17, 226, '#46304e', 3); line(c, x, 206, x + 34, 206, '#46304e', 3); }
  rrect(c, 262, 190, 36, 42, 4, '#4a3220');
  // string lights across the platform (diff: one bulb missing)
  const bulbCols = ['#ff9a3d', '#ff5d73', '#ffd94d', '#7ee2a0', '#4db2ff', '#ff9a3d', '#ff5d73', '#ffd94d'];
  c.strokeStyle = 'rgba(240,230,210,.55)'; c.lineWidth = 1.8; c.beginPath();
  c.moveTo(8, 78); c.quadraticCurveTo(280, 128, 552, 74); c.stroke();
  for (let i = 0; i < 8; i++) {
    if (v && i === 2) continue;                                      // diff: bulb gone
    const t = (i + 0.5) / 8;
    const x = 8 + t * 544, y = 78 + Math.sin(t * Math.PI) * 26 - t * 4;
    line(c, x, y, x, y + 8, 'rgba(240,230,210,.7)', 1.6);
    lantern(c, x, y + 19, 9, bulbCols[i], 'rgba(255,180,80,.4)');
  }
  // train: carriage + locomotive
  rrect(c, 150, 226, 238, 72, 10, '#33526e');
  rect(c, 150, 276, 238, 10, v ? '#c94f3d' : '#ffc94d');             // diff: stripe colour
  for (let i = 0; i < 5; i++) {
    const x = 166 + i * 44;
    const dark = v && i === 3;                                       // diff: one window dark
    rrect(c, x, 240, 30, 26, 5, dark ? '#1d2c40' : '#ffe9a8');
    if (!dark) { circ(c, x + 15, 256, 6, 'rgba(90,50,30,.75)');
      ell(c, x + 15, 266, 9, 5, 'rgba(90,50,30,.75)'); }
  }
  rrect(c, 388, 212, 104, 86, 10, '#27425c');
  rrect(c, 402, 226, 40, 34, 5, '#ffe9a8');
  rect(c, 456, 188, 18, 30, '#1d2c40');                              // chimney
  if (!v) { ell(c, 466, 172, 13, 10, 'rgba(245,248,255,.9)');
    ell(c, 480, 152, 17, 13, 'rgba(245,248,255,.75)');
    ell(c, 498, 130, 21, 15, 'rgba(245,248,255,.55)'); }             // diff: no steam
  lantern(c, 492, 262, 13, '#ffd94d', 'rgba(255,210,90,.65)');
  poly(c, [[388, 298], [506, 298], [520, 318], [388, 318]], '#1d2c40');
  for (const x of [182, 240, 320, 368, 420, 470]) {
    circ(c, x, 306, 13, '#141f30'); circ(c, x, 306, 5.5, '#8fa3bd'); }
  // tracks and snowy platform
  rect(c, 0, 316, W, 10, '#2b3550');
  for (let i = 0; i < 14; i++) rect(c, 8 + i * 40, 318, 22, 5, '#4a3a2c');
  line(c, 0, 317, W, 317, '#c7d2e4', 2.4); line(c, 0, 324, W, 324, '#c7d2e4', 2.4);
  rect(c, 0, 328, W, H - 328, grad(c, 0, 328, 0, H, [[0, '#e8eef8'], [1, '#b9c8e2']]));
  ell(c, 150, 356, 150, 17, 'rgba(255,190,110,.25)');
  ell(c, 440, 352, 130, 15, 'rgba(255,190,110,.2)');
  // footprints in the snow (diff: they appear in the twin)
  if (v) { c.fillStyle = 'rgba(110,130,170,.65)';
    for (let i = 0; i < 5; i++) {
      ell(c, 216 + i * 26, 386 - (i % 2) * 9, 8, 4.4, 'rgba(110,130,170,.65)');
    } }
  // snowman (diff: scarf colour)
  circ(c, 62, 352, 27, '#f4f8ff'); circ(c, 62, 312, 19, '#fbfdff');
  circ(c, 56, 308, 2.6, '#26324a'); circ(c, 68, 308, 2.6, '#26324a');
  poly(c, [[62, 313], [84, 317], [62, 319]], '#ff9a3d');
  ell(c, 62, 330, 20, 7, v ? '#3d7ac9' : '#c94f3d');
  rect(c, 74, 330, 10, 24, v ? '#3d7ac9' : '#c94f3d');
  circ(c, 62, 346, 3, '#26324a'); circ(c, 62, 358, 3, '#26324a');
  line(c, 42, 340, 16, 322, '#5b3a22', 3.4); line(c, 82, 340, 104, 326, '#5b3a22', 3.4);
  // bench, suitcases (diff: big suitcase colour) and a waiting cat
  rect(c, 108, 352, 84, 8, '#7a4a2f'); rect(c, 108, 336, 84, 7, '#8c5a38');
  rect(c, 114, 360, 7, 22, '#54381f'); rect(c, 178, 360, 7, 22, '#54381f');
  rrect(c, 116, 372, 40, 30, 5, v ? '#7a3b6e' : '#b07a3a');
  line(c, 128, 372, 128, 402, 'rgba(0,0,0,.3)', 3); line(c, 144, 372, 144, 402, 'rgba(0,0,0,.3)', 3);
  rrect(c, 128, 364, 16, 9, 4, '#54381f');
  rrect(c, 162, 380, 30, 22, 4, '#3d7a5c');
  ell(c, 172, 344, 13, 8, '#2b2438'); circ(c, 161, 337, 8, '#2b2438');
  poly(c, [[156, 332], [158, 324], [162, 331]], '#2b2438');
  poly(c, [[164, 331], [168, 324], [170, 333]], '#2b2438');
  circ(c, 159, 337, 1.5, '#ffd94d'); circ(c, 165, 337, 1.5, '#ffd94d');
  // platform lamps
  for (const x of [118, 452]) {
    line(c, x, 352, x, 272, '#26324a', 4);
    lantern(c, x, 262, 12, '#ffb340', 'rgba(255,180,80,.55)');
  }
  // signal (diff: red turns green)
  line(c, 524, 330, 524, 214, '#26324a', 5);
  rrect(c, 510, 186, 28, 52, 7, '#1d2c40');
  circ(c, 524, 200, 8, v ? '#3a2b2b' : '#ff4d4d');
  circ(c, 524, 224, 8, v ? '#39e07a' : '#22382b');
  if (!v) { const g = c.createRadialGradient(524, 200, 2, 524, 200, 30);
    g.addColorStop(0, 'rgba(255,80,80,.7)'); g.addColorStop(1, 'rgba(255,80,80,0)');
    c.fillStyle = g; c.beginPath(); c.arc(524, 200, 30, 0, 7); c.fill(); }
}

const SCENES = [
  { id: 'harbor', name: 'Harbor at Dawn', draw: drawHarbor, par: 150, diffs: [
    { x: 468, y: 74, r: 40, label: 'the sun shrank' },
    { x: 140, y: 58, r: 46, label: 'a cloud drifted away' },
    { x: 396, y: 104, r: 26, label: 'an extra gull arrived' },
    { x: 93, y: 140, r: 28, label: 'the lighthouse lamp went dark' },
    { x: 240, y: 179, r: 28, label: 'the flag changed colour' },
    { x: 337, y: 247, r: 30, label: 'the sail stripe turned blue' },
    { x: 122, y: 337, r: 28, label: 'the buoy swapped its stripes' },
    { x: 470, y: 348, r: 32, label: 'the crate turned green' },
  ]},
  { id: 'market', name: 'Night Market', draw: drawMarket, par: 180, diffs: [
    { x: 206, y: 44, r: 24, label: 'the brightest star went out' },
    { x: 492, y: 58, r: 36, label: 'the moon flipped' },
    { x: 314, y: 104, r: 30, label: 'one lantern turned blue' },
    { x: 120, y: 181, r: 34, label: 'the sign renumbered itself' },
    { x: 103, y: 237, r: 30, label: 'an awning stripe turned blue' },
    { x: 99, y: 300, r: 26, label: 'a jar changed colour' },
    { x: 186, y: 300, r: 34, label: 'the cat slipped away' },
    { x: 280, y: 186, r: 32, label: 'the round window squared itself' },
    { x: 440, y: 258, r: 34, label: 'a curl of steam vanished' },
  ]},
  { id: 'garden', name: 'Alpine Garden', draw: drawGarden, par: 210, diffs: [
    { x: 340, y: 84, r: 40, label: 'an extra cloud wandered in' },
    { x: 392, y: 96, r: 42, label: 'the snow cap melted back' },
    { x: 458, y: 176, r: 34, label: 'the chimney stopped smoking' },
    { x: 380, y: 268, r: 26, label: 'a cabin window went dark' },
    { x: 300, y: 262, r: 38, label: 'a pine tree vanished' },
    { x: 196, y: 272, r: 34, label: 'a sunflower appeared' },
    { x: 64, y: 368, r: 26, label: 'a duckling paddled off' },
    { x: 352, y: 334, r: 28, label: 'a fence plank shrank' },
    { x: 470, y: 386, r: 26, label: 'a flower turned blue' },
  ]},
  { id: 'station', name: 'Snowy Station', draw: drawStation, par: 240, diffs: [
    { x: 280, y: 66, r: 32, label: 'the station clock jumped ahead' },
    { x: 280, y: 155, r: 38, label: 'the sign now points SOUTH' },
    { x: 178, y: 112, r: 28, label: 'a string-light bulb went missing' },
    { x: 482, y: 150, r: 38, label: 'the steam vanished' },
    { x: 524, y: 212, r: 30, label: 'the signal turned green' },
    { x: 313, y: 253, r: 26, label: 'a carriage window went dark' },
    { x: 220, y: 281, r: 30, label: 'the carriage stripe turned red' },
    { x: 62, y: 332, r: 28, label: "the snowman's scarf turned blue" },
    { x: 136, y: 387, r: 30, label: 'the big suitcase changed colour' },
    { x: 268, y: 382, r: 34, label: 'footprints appeared in the snow' },
  ]},
];
