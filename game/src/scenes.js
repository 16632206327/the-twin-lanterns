// The Twin Lanterns — six scenes, painted entirely in code.
//
// No image assets anywhere: every sky, roof, lantern and snowdrift is a
// canvas path. Each scene draws itself twice, once per twin; the `side`
// argument (0 = left, 1 = right) flips exactly the listed differences and
// nothing else, so the two pictures disagree only where `diffs` says.
//
// Coordinate space is 560 x 420 for every scene. A diff is {x, y, r, label}:
// the centre of the change and the click tolerance around it.

(function () {
  'use strict';

  const W = 560;
  const H = 420;

  // ---------------------------------------------------------- tiny helpers

  // Deterministic pseudo-randomness: both twins must sparkle identically,
  // so stars and snowflakes come from a seeded generator, never Math.random.
  function seeded(seed) {
    let state = seed >>> 0;
    return function next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function circle(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function ellipse(ctx, x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function rect(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }

  function roundRect(ctx, x, y, w, h, r, fill) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function poly(ctx, points, fill) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(ctx, x1, y1, x2, y2, stroke, width) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width || 2;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  function skyGradient(ctx, stops) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    for (const [offset, color] of stops) grad.addColorStop(offset, color);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  function stars(ctx, seed, count, maxY, alpha) {
    const rand = seeded(seed);
    for (let i = 0; i < count; i += 1) {
      const x = rand() * W;
      const y = rand() * maxY;
      const r = 0.7 + rand() * 1.5;
      ctx.globalAlpha = alpha * (0.35 + rand() * 0.65);
      circle(ctx, x, y, r, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  // The house motif: a ribbed paper lantern with a warm halo and tassel.
  function lantern(ctx, x, y, scale, body, glow) {
    const s = scale || 1;
    if (glow !== false) {
      const halo = ctx.createRadialGradient(x, y, 2, x, y, 34 * s);
      halo.addColorStop(0, 'rgba(255,190,90,0.55)');
      halo.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x - 36 * s, y - 36 * s, 72 * s, 72 * s);
    }
    line(ctx, x, y - 30 * s, x, y - 13 * s, 'rgba(20,16,40,0.8)', 1.6);
    ellipse(ctx, x, y, 13 * s, 15 * s, body || '#ffb84d');
    ctx.strokeStyle = 'rgba(146,64,14,0.55)';
    ctx.lineWidth = 1.2;
    for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) {
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(2, 13 * s * Math.cos(k)), 15 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    rect(ctx, x - 5 * s, y - 17 * s, 10 * s, 4 * s, '#7c3f12');
    rect(ctx, x - 5 * s, y + 13 * s, 10 * s, 4 * s, '#7c3f12');
    line(ctx, x, y + 17 * s, x, y + 27 * s, '#e63950', 2.4);
  }

  // A string of small bulbs sagging between two points. `skip` drops one
  // bulb, `recolor` paints bulb number `recolorAt` a different colour;
  // both are how scenes hide a difference in the string.
  function bulbString(ctx, x1, y1, x2, y2, sag, count, opts) {
    const o = opts || {};
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag * 2, x2, y2);
    ctx.strokeStyle = 'rgba(10,10,26,0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    for (let i = 0; i < count; i += 1) {
      if (o.skip === i) continue;
      const t = count === 1 ? 0.5 : i / (count - 1);
      const mx = (x1 + x2) / 2;
      const my = Math.max(y1, y2) + sag * 2;
      const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
      const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2;
      const color = o.recolorAt === i ? o.recolor : o.color || '#ffd98a';
      const halo = ctx.createRadialGradient(x, y + 6, 1, x, y + 6, 15);
      halo.addColorStop(0, 'rgba(255,205,110,0.5)');
      halo.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x - 16, y - 10, 32, 32);
      line(ctx, x, y, x, y + 4, 'rgba(10,10,26,0.8)', 1.4);
      circle(ctx, x, y + 8, 4.2, color);
    }
  }

  function pine(ctx, x, baseY, height, dark, light) {
    rect(ctx, x - 3, baseY - height * 0.14, 6, height * 0.14, '#4a2f1d');
    const tiers = 3;
    for (let i = 0; i < tiers; i += 1) {
      const w = height * (0.52 - i * 0.13);
      const yBase = baseY - height * 0.1 - i * height * 0.27;
      const yTip = yBase - height * 0.42;
      poly(ctx, [[x - w / 2, yBase], [x + w / 2, yBase], [x, yTip]], i % 2 ? light : dark);
    }
  }

  function gull(ctx, x, y, s, color) {
    ctx.beginPath();
    ctx.moveTo(x - 13 * s, y);
    ctx.quadraticCurveTo(x - 5 * s, y - 8 * s, x, y - 1 * s);
    ctx.quadraticCurveTo(x + 5 * s, y - 8 * s, x + 13 * s, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2 * s;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  function cloud(ctx, x, y, s, fill) {
    ellipse(ctx, x, y, 34 * s, 13 * s, fill);
    ellipse(ctx, x - 22 * s, y + 4 * s, 22 * s, 10 * s, fill);
    ellipse(ctx, x + 24 * s, y + 4 * s, 24 * s, 11 * s, fill);
    ellipse(ctx, x + 2 * s, y - 9 * s, 22 * s, 12 * s, fill);
  }

  // ------------------------------------------------------- scene 1: harbor

  function drawHarbor(ctx, side) {
    skyGradient(ctx, [[0, '#2b3a7d'], [0.42, '#7d5aa8'], [0.68, '#e88ca0'], [0.8, '#ffc98a']]);
    stars(ctx, 1101, 46, 150, 0.75);

    // Diff 1: the sun sits higher and larger in the right twin.
    const sunY = side ? 62 : 92;
    const sunR = side ? 34 : 27;
    const sunGlow = ctx.createRadialGradient(452, sunY, 4, 452, sunY, 92);
    sunGlow.addColorStop(0, 'rgba(255,214,140,0.85)');
    sunGlow.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(350, sunY - 96, 210, 192);
    circle(ctx, 452, sunY, sunR, '#ffe3a3');

    cloud(ctx, 120, 66, 1, 'rgba(255,205,190,0.8)');
    cloud(ctx, 300, 44, 0.75, 'rgba(240,190,210,0.7)');

    // Diff 2: an extra gull crosses the right sky.
    gull(ctx, 176, 118, 1, '#2c2a4a');
    gull(ctx, 226, 96, 0.8, '#2c2a4a');
    if (side) gull(ctx, 300, 128, 0.95, '#2c2a4a');

    // Distant headland and the sea.
    poly(ctx, [[0, 252], [120, 214], [250, 246], [330, 262], [0, 262]], '#3d4470');
    const sea = ctx.createLinearGradient(0, 258, 0, H);
    sea.addColorStop(0, '#e8a37c');
    sea.addColorStop(0.25, '#7d6aa8');
    sea.addColorStop(1, '#232c5c');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 258, W, H - 258);

    // Sun glitter path and wavelets, identical in both twins.
    const rand = seeded(77);
    for (let i = 0; i < 42; i += 1) {
      const x = 392 + rand() * 130;
      const y = 266 + rand() * 140;
      const w = 8 + rand() * 26;
      ctx.globalAlpha = 0.16 + rand() * 0.3;
      rect(ctx, x - w / 2, y, w, 2.4, '#ffd98a');
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 30; i += 1) {
      const x = rand() * W;
      const y = 268 + rand() * 138;
      ctx.globalAlpha = 0.14 + rand() * 0.2;
      rect(ctx, x, y, 12 + rand() * 22, 2, '#cfd8ff');
    }
    ctx.globalAlpha = 1;

    // Lighthouse on its rock, far right.
    poly(ctx, [[478, 300], [560, 300], [560, 262], [512, 250], [486, 268]], '#2a2f52');
    poly(ctx, [[506, 258], [534, 258], [530, 176], [510, 176]], '#f2ead8');
    poly(ctx, [[508, 232], [532, 232], [531, 210], [509, 210]], '#d94f5c');
    poly(ctx, [[509, 196], [531, 196], [530, 176], [510, 176]], '#d94f5c');
    rect(ctx, 505, 162, 30, 16, '#2c2a4a');
    // Diff 3: the lamp is lit only in the right twin.
    circle(ctx, 520, 170, 6, side ? '#ffe98a' : '#8a90b8');
    if (side) {
      const beam = ctx.createRadialGradient(520, 170, 2, 520, 170, 58);
      beam.addColorStop(0, 'rgba(255,233,138,0.75)');
      beam.addColorStop(1, 'rgba(255,233,138,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(458, 108, 124, 124);
      poly(ctx, [[520, 170], [392, 138], [398, 196]], 'rgba(255,233,138,0.18)');
    }
    poly(ctx, [[502, 162], [538, 162], [520, 142]], '#2c2a4a');

    // Harbour houses along the quay.
    const houses = [
      { x: 318, w: 58, h: 64, wall: '#4a3a63', roof: '#2c2447' },
      { x: 382, w: 52, h: 52, wall: '#5a4066', roof: '#33254d' },
      { x: 266, w: 46, h: 48, wall: '#42355e', roof: '#2c2447' },
    ];
    for (const house of houses) {
      const top = 300 - house.h;
      rect(ctx, house.x, top, house.w, house.h, house.wall);
      poly(ctx, [[house.x - 5, top], [house.x + house.w + 5, top], [house.x + house.w / 2, top - 22]], house.roof);
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < 2; c += 1) {
          rect(ctx, house.x + 9 + c * (house.w - 26), top + 12 + r * 24, 11, 14, '#ffd98a');
        }
      }
    }
    // Diff 4: one window of the middle house goes dark in the right twin.
    rect(ctx, 391, 260, 11, 14, side ? '#241d3d' : '#ffd98a');

    // The big fishing boat, centre left.
    poly(ctx, [[96, 330], [252, 330], [228, 360], [118, 360]], '#5a3428');
    rect(ctx, 96, 322, 156, 10, '#7a4a34');
    line(ctx, 176, 322, 176, 196, '#3a2a20', 4);
    line(ctx, 176, 206, 112, 322, 'rgba(30,24,40,0.65)', 1.6);
    line(ctx, 176, 206, 240, 322, 'rgba(30,24,40,0.65)', 1.6);
    // Diff 5: the sail's stripe changes colour.
    poly(ctx, [[182, 210], [182, 314], [238, 314]], '#f6ecd9');
    poly(ctx, [[182, 262], [182, 288], [216, 288], [202, 262]], side ? '#3d8fa8' : '#d94f5c');
    poly(ctx, [[170, 216], [170, 308], [122, 308]], '#e9dcc2');
    // Diff 6: the mast flag changes colour.
    poly(ctx, [[176, 196], [204, 203], [176, 212]], side ? '#3ddc97' : '#ffb84d');
    lantern(ctx, 132, 300, 0.8);
    lantern(ctx, 222, 300, 0.8, '#ff8a7a');

    // Small rowing boat with a lantern, foreground left.
    poly(ctx, [[18, 382], [128, 382], [108, 404], [38, 404]], '#46304e');
    rect(ctx, 18, 376, 110, 8, '#5f4166');
    line(ctx, 44, 376, 44, 330, '#3a2a20', 3);
    // Diff 7: this lantern is missing in the right twin.
    if (!side) lantern(ctx, 44, 344, 0.9);

    // Diff 8: the mooring buoy changes colour.
    circle(ctx, 300, 378, 11, side ? '#ffd166' : '#e63950');
    rect(ctx, 292, 372, 16, 5, '#f6ecd9');
    ellipse(ctx, 300, 392, 20, 4, 'rgba(207,216,255,0.35)');

    bulbString(ctx, 262, 238, 452, 232, 16, 9, {});
  }

  // ------------------------------------------------------ scene 2: market

  function drawMarket(ctx, side) {
    skyGradient(ctx, [[0, '#0a1030'], [0.55, '#1b2450'], [1, '#33204d']]);
    stars(ctx, 2202, 90, 210, 0.9);

    // Diff 1: full moon on the left, crescent on the right.
    circle(ctx, 502, 56, 24, '#f6ecd9');
    if (side) circle(ctx, 514, 48, 21, '#141c42');
    const moonGlow = ctx.createRadialGradient(502, 56, 6, 502, 56, 70);
    moonGlow.addColorStop(0, 'rgba(246,236,217,0.35)');
    moonGlow.addColorStop(1, 'rgba(246,236,217,0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(428, -16, 148, 148);

    // Rooftop skyline behind the stalls.
    const roofs = [
      { x: -10, w: 130, top: 150 }, { x: 118, w: 110, top: 128 },
      { x: 226, w: 120, top: 146 }, { x: 344, w: 104, top: 122 },
      { x: 446, w: 124, top: 142 },
    ];
    for (const roof of roofs) {
      rect(ctx, roof.x, roof.top, roof.w, 190, '#131a3d');
      poly(ctx, [[roof.x - 6, roof.top], [roof.x + roof.w + 6, roof.top],
        [roof.x + roof.w / 2, roof.top - 30]], '#0d1330');
      const rand = seeded(roof.x + 500);
      for (let i = 0; i < 7; i += 1) {
        const wx = roof.x + 10 + rand() * (roof.w - 26);
        const wy = roof.top + 16 + rand() * 90;
        ctx.globalAlpha = 0.55 + rand() * 0.45;
        rect(ctx, wx, wy, 10, 13, '#ffca7a');
      }
      ctx.globalAlpha = 1;
    }

    // Diff 2: a cat sits on the right-hand roof only in the left twin.
    if (!side) {
      ellipse(ctx, 470, 128, 15, 10, '#0a0e26');
      circle(ctx, 458, 118, 8, '#0a0e26');
      poly(ctx, [[452, 114], [454, 104], [458, 112]], '#0a0e26');
      poly(ctx, [[460, 112], [465, 104], [466, 114]], '#0a0e26');
      ctx.beginPath();
      ctx.moveTo(484, 130);
      ctx.quadraticCurveTo(500, 118, 496, 102);
      ctx.strokeStyle = '#0a0e26';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();
      circle(ctx, 455, 118, 1.6, '#ffd166');
      circle(ctx, 461, 118, 1.6, '#ffd166');
    }

    // Hanging lanterns across the street.
    lantern(ctx, 86, 96, 1.15, '#ff6b5e');
    // Diff 3: the middle lantern changes colour.
    lantern(ctx, 252, 82, 1.3, side ? '#3ddc97' : '#ffb84d');
    lantern(ctx, 412, 96, 1.15, '#ff8ac2');
    bulbString(ctx, 0, 58, 250, 44, 20, 11, {});
    // Diff 4: one bulb in the right string burns blue instead of warm.
    bulbString(ctx, 308, 44, 560, 62, 20, 11,
      side ? { recolorAt: 3, recolor: '#5ec8ff' } : {});

    // Ground: cobbled street catching the light.
    rect(ctx, 0, 336, W, H - 336, '#1c1a3d');
    const rand = seeded(99);
    for (let i = 0; i < 70; i += 1) {
      const x = rand() * W;
      const y = 342 + rand() * 70;
      ctx.globalAlpha = 0.1 + rand() * 0.22;
      ellipse(ctx, x, y, 12 + rand() * 18, 3.4, '#8a94c8');
    }
    ctx.globalAlpha = 1;

    // Three market stalls.
    const stalls = [
      { x: 26, awning: '#d94f5c', goods: '#ffb84d' },
      { x: 206, awning: '#2e8f86', goods: '#ff8ac2' },
      { x: 386, awning: '#e07b39', goods: '#a8e063' },
    ];
    stalls.forEach((stall, index) => {
      const x = stall.x;
      rect(ctx, x + 6, 252, 7, 92, '#4a2f1d');
      rect(ctx, x + 135, 252, 7, 92, '#4a2f1d');
      rect(ctx, x, 306, 148, 14, '#6b4630');
      rect(ctx, x + 4, 320, 140, 26, '#54382a');
      // Goods piled on the counter.
      const goodsRand = seeded(400 + index * 37);
      for (let i = 0; i < 16; i += 1) {
        const gx = x + 14 + goodsRand() * 118;
        const gy = 292 + goodsRand() * 14;
        circle(ctx, gx, gy, 6.5, i % 3 ? stall.goods : '#f6ecd9');
      }
      // Striped awning; diff 5 recolours the first stall's stripes.
      for (let s = 0; s < 6; s += 1) {
        const stripe = s % 2 === 0;
        let color = stripe ? stall.awning : '#f6ecd9';
        if (index === 0 && stripe && side) color = '#3d8fa8';
        poly(ctx, [
          [x - 8 + s * 27, 252], [x + 19 + s * 27, 252],
          [x + 8 + s * 24, 214], [x - 16 + s * 24, 214],
        ], color);
      }
      rect(ctx, x - 16, 208, 180, 7, '#3a2a20');
    });

    // Diff 6: the middle stall's sign board changes colour.
    roundRect(ctx, 248, 158, 92, 40, 6, side ? '#7d3c98' : '#b03a2e');
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('夜市', 294, 188);

    // Diff 7: steam curls from the left stall's pot only in the left twin.
    ellipse(ctx, 96, 292, 26, 9, '#2c2a4a');
    rect(ctx, 72, 292, 48, 20, '#3d4470');
    if (!side) {
      ctx.strokeStyle = 'rgba(238,241,255,0.75)';
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      for (const dx of [-12, 0, 12]) {
        ctx.beginPath();
        ctx.moveTo(96 + dx, 284);
        ctx.bezierCurveTo(88 + dx, 268, 104 + dx, 258, 96 + dx, 240);
        ctx.stroke();
      }
    }

    // Diff 8: the balloon tied to the right stall changes colour.
    line(ctx, 512, 306, 528, 238, 'rgba(238,241,255,0.7)', 1.6);
    ellipse(ctx, 530, 214, 17, 21, side ? '#5ec8ff' : '#ff5d73');
    ellipse(ctx, 524, 206, 6, 9, 'rgba(255,255,255,0.5)');
    poly(ctx, [[526, 234], [534, 234], [530, 242]], side ? '#5ec8ff' : '#ff5d73');

    // Diff 9: fruit in the foreground crate changes colour.
    rect(ctx, 416, 368, 84, 40, '#6b4630');
    rect(ctx, 416, 368, 84, 9, '#7f563c');
    for (let i = 0; i < 5; i += 1) {
      circle(ctx, 432 + i * 15, 364, 9, side ? '#a8e063' : '#ff8a3d');
      line(ctx, 432 + i * 15, 356, 436 + i * 15, 348, '#3f7d3a', 2.2);
    }

    lantern(ctx, 168, 286, 0.75, '#ffd166');
    lantern(ctx, 368, 286, 0.75, '#ff6b5e');
  }

  // ------------------------------------------------------ scene 3: garden

  function drawGarden(ctx, side) {
    skyGradient(ctx, [[0, '#7ec8e8'], [0.5, '#bfe6f2'], [0.78, '#fdf3d8']]);
    // Diff 1: a cloud covers the sun in the right twin.
    const sunGlow = ctx.createRadialGradient(88, 70, 4, 88, 70, 78);
    sunGlow.addColorStop(0, 'rgba(255,226,140,0.9)');
    sunGlow.addColorStop(1, 'rgba(255,226,140,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(4, -12, 168, 168);
    circle(ctx, 88, 70, 27, '#ffe98a');
    if (side) cloud(ctx, 92, 72, 1.15, 'rgba(255,255,255,0.96)');
    cloud(ctx, 330, 56, 0.9, 'rgba(255,255,255,0.9)');
    cloud(ctx, 478, 96, 0.7, 'rgba(255,255,255,0.85)');

    // Diff 2: a bird crosses the sky only in the right twin.
    gull(ctx, 238, 92, 0.9, '#3a5a78');
    if (side) gull(ctx, 420, 116, 1, '#3a5a78');

    // Alpine peaks. Diff 3: the middle peak loses its snowcap.
    poly(ctx, [[-30, 300], [120, 108], [270, 300]], '#6a86a8');
    poly(ctx, [[120, 108], [88, 152], [106, 146], [122, 162], [138, 144], [154, 154]],
      '#ffffff');
    poly(ctx, [[150, 300], [300, 84], [450, 300]], '#5a7898');
    if (!side) {
      poly(ctx, [[300, 84], [262, 138], [284, 130], [302, 150], [320, 128], [340, 140]],
        '#ffffff');
    }
    poly(ctx, [[360, 300], [486, 140], [590, 300]], '#7492b4');
    poly(ctx, [[486, 140], [460, 176], [478, 170], [490, 184], [502, 168], [514, 178]],
      '#ffffff');

    // Rolling meadow.
    const meadow = ctx.createLinearGradient(0, 272, 0, H);
    meadow.addColorStop(0, '#8fd07a');
    meadow.addColorStop(1, '#4e9a52');
    ctx.fillStyle = meadow;
    ctx.beginPath();
    ctx.moveTo(0, 300);
    ctx.quadraticCurveTo(150, 268, 300, 292);
    ctx.quadraticCurveTo(440, 314, 560, 288);
    ctx.lineTo(560, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();

    // A winding path to the cottage.
    poly(ctx, [[252, 420], [292, 420], [300, 348], [286, 316], [272, 348]], '#e8d9ae');

    // Cottage with a lantern by the door.
    rect(ctx, 330, 262, 104, 66, '#fdf6e3');
    poly(ctx, [[320, 264], [444, 264], [382, 218]], '#b03a2e');
    rect(ctx, 372, 288, 24, 40, '#6b4630');
    circle(ctx, 390, 310, 2.6, '#ffd166');
    rect(ctx, 342, 280, 20, 20, '#bfe6f2');
    rect(ctx, 402, 280, 20, 20, '#bfe6f2');
    line(ctx, 352, 280, 352, 300, '#fdf6e3', 3);
    line(ctx, 412, 280, 412, 300, '#fdf6e3', 3);
    rect(ctx, 408, 226, 14, 26, '#8a6a52');
    lantern(ctx, 362, 282, 0.62);
    lantern(ctx, 406, 282, 0.62, '#ff8a7a');

    // Pines framing the meadow. Diff 4: an extra pine on the right.
    pine(ctx, 52, 330, 128, '#2e6b46', '#3a8560');
    pine(ctx, 112, 316, 92, '#357a50', '#43936a');
    pine(ctx, 512, 326, 118, '#2e6b46', '#3a8560');
    if (side) pine(ctx, 458, 318, 84, '#357a50', '#43936a');

    // Flower beds. Diff 5: the left bed blooms purple instead of red.
    const beds = [
      { x: 66, y: 362, color: side ? '#9b59d0' : '#e63950' },
      { x: 196, y: 384, color: '#ffb84d' },
      { x: 448, y: 376, color: '#ff8ac2' },
    ];
    for (const bed of beds) {
      ellipse(ctx, bed.x, bed.y + 12, 58, 15, '#3f8a4c');
      const rand = seeded(bed.x * 3 + 11);
      for (let i = 0; i < 22; i += 1) {
        const fx = bed.x - 48 + rand() * 96;
        const fy = bed.y - 4 + rand() * 22;
        line(ctx, fx, fy + 8, fx, fy, '#2e6b46', 1.8);
        for (let p = 0; p < 5; p += 1) {
          const angle = (p / 5) * Math.PI * 2;
          circle(ctx, fx + Math.cos(angle) * 4, fy + Math.sin(angle) * 4, 3.6, bed.color);
        }
        circle(ctx, fx, fy, 2.6, '#fff3b0');
      }
    }

    // Diff 6: a butterfly visits only the left twin.
    if (!side) {
      ellipse(ctx, 292, 186, 13, 8, '#ff8ac2');
      ellipse(ctx, 316, 186, 13, 8, '#ff8ac2');
      ellipse(ctx, 294, 200, 10, 7, '#e56bb1');
      ellipse(ctx, 314, 200, 10, 7, '#e56bb1');
      ellipse(ctx, 304, 194, 3.4, 11, '#3a2a4a');
      line(ctx, 302, 184, 294, 172, '#3a2a4a', 1.8);
      line(ctx, 306, 184, 314, 172, '#3a2a4a', 1.8);
    }

    // Picket fence. Diff 7: one plank is missing in the right twin.
    for (let i = 0; i < 7; i += 1) {
      if (side && i === 4) continue;
      const fx = 128 + i * 26;
      poly(ctx, [[fx, 330], [fx + 14, 330], [fx + 14, 300], [fx + 7, 292], [fx, 300]],
        '#fdf6e3');
    }
    rect(ctx, 124, 308, 176, 6, '#e8dcc0');
    rect(ctx, 124, 322, 176, 6, '#e8dcc0');

    // Diff 8: the watering can changes colour.
    const canColor = side ? '#e63950' : '#3d8fa8';
    roundRect(ctx, 66, 300, 34, 26, 5, canColor);
    poly(ctx, [[66, 306], [44, 292], [40, 300], [66, 318]], canColor);
    ctx.beginPath();
    ctx.arc(104, 306, 11, -1.2, 1.2);
    ctx.strokeStyle = canColor;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Diff 9: a toadstool sprouts in the right twin.
    if (side) {
      rect(ctx, 234, 368, 12, 20, '#fdf6e3');
      ctx.beginPath();
      ctx.arc(240, 368, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#d94f5c';
      ctx.fill();
      circle(ctx, 230, 356, 4, '#ffffff');
      circle(ctx, 248, 350, 3.2, '#ffffff');
      circle(ctx, 242, 362, 2.6, '#ffffff');
    }
  }

  // ----------------------------------------------------- scene 4: station

  function drawStation(ctx, side) {
    skyGradient(ctx, [[0, '#060a24'], [0.5, '#101a42'], [1, '#1d2a5c']]);
    stars(ctx, 3303, 110, 240, 0.95);

    // Aurora ribbons over the rooftops.
    const ribbons = [
      { y: 52, color: 'rgba(61,220,151,0.30)', amp: 20 },
      { y: 84, color: 'rgba(94,200,255,0.22)', amp: 26 },
      { y: 30, color: 'rgba(155,89,208,0.20)', amp: 15 },
    ];
    for (const ribbon of ribbons) {
      ctx.beginPath();
      ctx.moveTo(-10, ribbon.y);
      for (let x = 0; x <= W + 10; x += 28) {
        ctx.lineTo(x, ribbon.y + Math.sin(x / 92) * ribbon.amp);
      }
      for (let x = W + 10; x >= -10; x -= 28) {
        ctx.lineTo(x, ribbon.y + 30 + Math.sin(x / 92 + 0.7) * ribbon.amp);
      }
      ctx.closePath();
      ctx.fillStyle = ribbon.color;
      ctx.fill();
    }
    circle(ctx, 66, 58, 19, '#f6ecd9');
    circle(ctx, 76, 52, 16, '#0a1130');

    // Snowy hills and pines.
    poly(ctx, [[0, 250], [140, 196], [300, 238], [430, 206], [560, 244], [560, 420], [0, 420]],
      '#26356b');
    pine(ctx, 36, 268, 96, '#16264d', '#1f3464');
    pine(ctx, 528, 262, 104, '#16264d', '#1f3464');
    pine(ctx, 486, 252, 70, '#1a2c56', '#243a6e');

    // Station building with a snow-loaded roof.
    rect(ctx, 168, 168, 224, 118, '#3d2f52');
    poly(ctx, [[154, 172], [406, 172], [362, 120], [198, 120]], '#2a2142');
    poly(ctx, [[154, 172], [406, 172], [394, 158], [166, 158]], '#eef3ff');
    rect(ctx, 188, 140, 184, 10, '#eef3ff');
    for (const wx of [188, 332]) {
      rect(ctx, wx, 196, 34, 42, '#ffca7a');
      line(ctx, wx + 17, 196, wx + 17, 238, '#3d2f52', 3);
      line(ctx, wx, 217, wx + 34, 217, '#3d2f52', 3);
    }
    rect(ctx, 262, 212, 36, 74, '#241a38');
    circle(ctx, 291, 252, 3, '#ffd166');
    lantern(ctx, 248, 196, 0.8);
    lantern(ctx, 312, 196, 0.8, '#ff8a7a');

    // Diff 1: the station clock tells a different time.
    circle(ctx, 280, 150, 21, '#fdf6e3');
    ctx.beginPath();
    ctx.arc(280, 150, 21, 0, Math.PI * 2);
    ctx.strokeStyle = '#241a38';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      line(ctx, 280 + Math.sin(a) * 16, 150 - Math.cos(a) * 16,
        280 + Math.sin(a) * 19, 150 - Math.cos(a) * 19, '#241a38', 2);
    }
    const hourAngle = side ? (9.2 / 12) * Math.PI * 2 : (7.05 / 12) * Math.PI * 2;
    const minuteAngle = side ? (0.2) * Math.PI * 2 : (0.9) * Math.PI * 2;
    line(ctx, 280, 150, 280 + Math.sin(hourAngle) * 10, 150 - Math.cos(hourAngle) * 10,
      '#241a38', 3.6);
    line(ctx, 280, 150, 280 + Math.sin(minuteAngle) * 15, 150 - Math.cos(minuteAngle) * 15,
      '#b03a2e', 2.6);
    circle(ctx, 280, 150, 2.6, '#241a38');

    // Diff 2: the destination board flips NORTH / SOUTH.
    roundRect(ctx, 52, 150, 104, 38, 6, '#16264d');
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 154, 96, 30);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(side ? 'SOUTH' : 'NORTH', 104, 176);
    rect(ctx, 98, 188, 10, 62, '#2a2142');

    // Platform and tracks.
    rect(ctx, 0, 286, W, 30, '#4a5484');
    rect(ctx, 0, 286, W, 6, '#eef3ff');
    rect(ctx, 0, 316, W, 104, '#dfe8fb');
    for (let x = 8; x < W; x += 34) rect(ctx, x, 356, 20, 7, '#5a4a3d');
    rect(ctx, 0, 350, W, 5, '#8a94b8');
    rect(ctx, 0, 364, W, 5, '#8a94b8');

    // The train: locomotive right, one carriage left of it.
    rect(ctx, 120, 282, 196, 62, '#2e4a7d');
    // Diff 3: the carriage stripe changes colour.
    rect(ctx, 120, 318, 196, 10, side ? '#3ddc97' : '#ffb84d');
    for (let i = 0; i < 4; i += 1) {
      const wx = 136 + i * 46;
      // Diff 4: the third carriage window goes dark in the right twin.
      const lit = !(side && i === 2);
      rect(ctx, wx, 292, 32, 22, lit ? '#ffca7a' : '#16264d');
    }
    rect(ctx, 112, 272, 212, 12, '#22355c');
    rect(ctx, 112, 266, 212, 7, '#eef3ff');

    rect(ctx, 330, 262, 150, 82, '#27406e');
    rect(ctx, 330, 318, 150, 10, '#ffb84d');
    rect(ctx, 428, 222, 52, 46, '#22355c');
    rect(ctx, 438, 230, 30, 24, '#ffca7a');
    rect(ctx, 352, 232, 22, 34, '#16264d');
    rect(ctx, 346, 224, 34, 10, '#0f1836');
    circle(ctx, 486, 306, 9, '#ffe98a');
    const headGlow = ctx.createRadialGradient(486, 306, 2, 486, 306, 44);
    headGlow.addColorStop(0, 'rgba(255,233,138,0.65)');
    headGlow.addColorStop(1, 'rgba(255,233,138,0)');
    ctx.fillStyle = headGlow;
    ctx.fillRect(440, 260, 92, 92);

    // Diff 5: steam billows from the chimney only in the left twin.
    if (!side) {
      const puffs = [[362, 204, 15], [348, 182, 20], [330, 156, 26], [306, 132, 32]];
      for (const [px, py, pr] of puffs) {
        ctx.globalAlpha = 0.82;
        circle(ctx, px, py, pr, '#eef3ff');
      }
      ctx.globalAlpha = 1;
    }

    for (const wheelX of [150, 196, 262, 300, 362, 430]) {
      circle(ctx, wheelX, 352, 14, '#16264d');
      circle(ctx, wheelX, 352, 6, '#8a94b8');
    }

    // Diff 6: the signal shows green in the right twin, red in the left.
    rect(ctx, 514, 252, 7, 64, '#2a2142');
    roundRect(ctx, 503, 216, 29, 44, 6, '#10162e');
    circle(ctx, 517, 229, 7.5, side ? '#3a2a2a' : '#ff5d5d');
    circle(ctx, 517, 248, 7.5, side ? '#3ddc97' : '#233d2e');

    // Snowman on the platform. Diff 7: his scarf changes colour.
    circle(ctx, 72, 330, 21, '#f4f8ff');
    circle(ctx, 72, 302, 14, '#f4f8ff');
    circle(ctx, 67, 299, 2, '#16264d');
    circle(ctx, 77, 299, 2, '#16264d');
    poly(ctx, [[72, 303], [88, 306], [72, 308]], '#ff8a3d');
    rect(ctx, 56, 312, 32, 8, side ? '#3d8fa8' : '#e63950');
    rect(ctx, 80, 318, 9, 20, side ? '#3d8fa8' : '#e63950');
    line(ctx, 54, 328, 34, 312, '#4a2f1d', 3.4);
    line(ctx, 90, 328, 110, 314, '#4a2f1d', 3.4);

    // Diff 8: the suitcase on the platform changes colour.
    roundRect(ctx, 440, 372, 52, 34, 6, side ? '#7d3c98' : '#b03a2e');
    rect(ctx, 440, 386, 52, 5, 'rgba(0,0,0,0.28)');
    ctx.beginPath();
    ctx.arc(466, 372, 11, Math.PI, 0);
    ctx.strokeStyle = '#2a2142';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Diff 9: footprints cross the snow only in the right twin.
    if (side) {
      const steps = [[128, 396], [152, 388], [176, 396], [200, 388], [224, 396]];
      for (const [fx, fy] of steps) ellipse(ctx, fx, fy, 9, 4.4, '#b9c8e8');
    }

    // Diff 10: one bulb is missing from the platform string.
    bulbString(ctx, 150, 96, 420, 88, 22, 10, side ? { skip: 4 } : {});

    // Falling snow, identical flakes in both twins.
    const rand = seeded(4242);
    for (let i = 0; i < 130; i += 1) {
      const x = rand() * W;
      const y = rand() * H;
      ctx.globalAlpha = 0.35 + rand() * 0.6;
      circle(ctx, x, y, 1 + rand() * 2.1, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  // ----------------------------------------------------- scene 5: temple fair

  function drawTemple(ctx, side) {
    skyGradient(ctx, [[0, '#1a1440'], [0.55, '#3a2560'], [1, '#6b3460']]);
    stars(ctx, 5505, 70, 170, 0.85);
    // Diff 1: a firework bursts only in the right twin.
    if (side) {
      const cx = 470; const cy = 78;
      for (let i = 0; i < 18; i += 1) {
        const a = (i / 18) * Math.PI * 2;
        line(ctx, cx + Math.cos(a) * 10, cy + Math.sin(a) * 10,
          cx + Math.cos(a) * 42, cy + Math.sin(a) * 42,
          i % 2 ? '#ffd166' : '#ff8ac2', 2.6);
        circle(ctx, cx + Math.cos(a) * 48, cy + Math.sin(a) * 48, 2.6, '#fff3b0');
      }
      circle(ctx, cx, cy, 5, '#ffffff');
    } else {
      circle(ctx, 470, 78, 17, '#f6ecd9');
      circle(ctx, 480, 72, 14, '#241a4e');
    }
    // Temple hall with double eaves.
    rect(ctx, 150, 218, 260, 118, '#5a2e35');
    poly(ctx, [[128, 222], [432, 222], [392, 178], [168, 178]], '#2e2148');
    poly(ctx, [[128, 222], [432, 222], [420, 210], [140, 210]], '#8a5a2e');
    poly(ctx, [[176, 180], [384, 180], [352, 142], [208, 142]], '#241a3e');
    // Diff 2: the roof ridge ornament changes colour.
    circle(ctx, 280, 136, 10, side ? '#3ddc97' : '#ffd166');
    line(ctx, 280, 146, 280, 128, '#ffd166', 3);
    // Pillars and doors.
    for (const px of [168, 216, 330, 378]) rect(ctx, px, 222, 14, 114, '#8a3a34');
    rect(ctx, 252, 252, 56, 84, '#3a1e28');
    circle(ctx, 274, 296, 4, '#ffd166');
    circle(ctx, 286, 296, 4, '#ffd166');
    for (const wx of [188, 344]) {
      // Diff 3: the right window goes dark in the right twin.
      const lit = !(side && wx === 344);
      rect(ctx, wx, 246, 30, 40, lit ? '#ffca7a' : '#241428');
      line(ctx, wx + 15, 246, wx + 15, 286, '#5a2e35', 3);
    }
    // Diff 4: the hanging plaque changes its character colour.
    roundRect(ctx, 238, 196, 84, 34, 5, '#241428');
    ctx.fillStyle = side ? '#5ec8ff' : '#ffe9b0';
    ctx.font = 'bold 23px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('庙 会', 280, 221);
    lantern(ctx, 140, 252, 1.05, '#ff6b5e');
    lantern(ctx, 420, 252, 1.05, '#ff6b5e');
    // Diff 5: the middle lantern is missing in the right twin.
    if (!side) lantern(ctx, 280, 258, 0.9, '#ffb84d');
    bulbString(ctx, 0, 120, 200, 104, 18, 10, {});
    // Diff 6: one bulb on the right string is green.
    bulbString(ctx, 360, 104, 560, 124, 18, 10,
      side ? { recolorAt: 6, recolor: '#3ddc97' } : {});
    // Stone lions. Diff 7: the left lion holds a red ball only on the left.
    for (const lx of [104, 440]) {
      ellipse(ctx, lx, 352, 26, 20, '#8a94b8');
      circle(ctx, lx, 322, 17, '#9aa4c4');
      circle(ctx, lx - 6, 318, 2.6, '#241a3e');
      circle(ctx, lx + 6, 318, 2.6, '#241a3e');
      rect(ctx, lx - 28, 368, 56, 12, '#6a7498');
    }
    if (!side) circle(ctx, 128, 362, 10, '#e63950');
    // Fair stalls with candy and toys.
    rect(ctx, 0, 336, W, H - 336, '#2a1e44');
    const rand = seeded(606);
    for (let i = 0; i < 46; i += 1) {
      ctx.globalAlpha = 0.1 + rand() * 0.2;
      ellipse(ctx, rand() * W, 344 + rand() * 66, 14 + rand() * 16, 3.2, '#c8a8e8');
    }
    ctx.globalAlpha = 1;
    // Diff 8: the candy floss changes colour.
    line(ctx, 196, 402, 196, 368, '#e8dcc0', 3);
    ellipse(ctx, 196, 350, 20, 24, side ? '#5ec8ff' : '#ff8ac2');
    ellipse(ctx, 188, 340, 9, 12, 'rgba(255,255,255,0.45)');
    // Diff 9: a drum appears in the right twin.
    if (side) {
      ellipse(ctx, 356, 388, 30, 12, '#e8dcc0');
      rect(ctx, 326, 388, 60, 22, '#b03a2e');
      ellipse(ctx, 356, 410, 30, 8, '#8a2a22');
      line(ctx, 338, 372, 352, 386, '#e8dcc0', 3.4);
      line(ctx, 374, 372, 360, 386, '#e8dcc0', 3.4);
    }
    // Diff 10: the pinwheel loses a blade colour swap.
    line(ctx, 478, 408, 478, 366, '#e8dcc0', 3);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      poly(ctx, [[478, 352],
        [478 + Math.cos(a) * 24, 352 + Math.sin(a) * 24],
        [478 + Math.cos(a + 0.9) * 15, 352 + Math.sin(a + 0.9) * 15]],
        i === 0 && side ? '#3ddc97' : ['#ff5d73', '#ffd166', '#5ec8ff', '#ff8ac2'][i]);
    }
    circle(ctx, 478, 352, 4.4, '#fdf6e3');
    lantern(ctx, 66, 300, 0.8, '#ffd166');
    lantern(ctx, 500, 300, 0.8, '#ffd166');
  }

  // ----------------------------------------------------- scene 6: lantern river

  function drawRiver(ctx, side) {
    skyGradient(ctx, [[0, '#0a1a3a'], [0.5, '#14305c'], [1, '#1d4a6b']]);
    stars(ctx, 6606, 80, 190, 0.9);
    // Diff 1: the moon reflection doubles in the right twin.
    circle(ctx, 96, 64, 22, '#f6ecd9');
    circle(ctx, 107, 58, 18, '#0e2247');
    poly(ctx, [[0, 238], [130, 186], [270, 226], [410, 192], [560, 232], [560, 420], [0, 420]],
      '#16324e');
    pine(ctx, 44, 258, 104, '#0e2c3a', '#16404e');
    pine(ctx, 516, 252, 112, '#0e2c3a', '#16404e');
    // Arched bridge.
    ctx.beginPath();
    ctx.arc(280, 352, 190, Math.PI * 1.08, Math.PI * 1.92);
    ctx.strokeStyle = '#7a4a34';
    ctx.lineWidth = 17;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(280, 352, 190, Math.PI * 1.08, Math.PI * 1.92);
    ctx.strokeStyle = '#96603f';
    ctx.lineWidth = 5;
    ctx.stroke();
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * (1.1 + i * 0.08);
      const x = 280 + Math.cos(a) * 190;
      const y = 352 + Math.sin(a) * 190;
      rect(ctx, x - 3, y - 30, 6, 30, '#5a3428');
    }
    // Diff 2: a lantern on the bridge peak changes colour.
    lantern(ctx, 280, 128, 0.95, side ? '#5ec8ff' : '#ff6b5e');
    lantern(ctx, 168, 168, 0.8, '#ffb84d');
    lantern(ctx, 392, 168, 0.8, '#ffb84d');
    // River.
    const water = ctx.createLinearGradient(0, 300, 0, H);
    water.addColorStop(0, '#1d5a7d');
    water.addColorStop(1, '#0a2a4a');
    ctx.fillStyle = water;
    ctx.fillRect(0, 302, W, H - 302);
    const rand = seeded(707);
    for (let i = 0; i < 54; i += 1) {
      ctx.globalAlpha = 0.12 + rand() * 0.26;
      rect(ctx, rand() * W, 310 + rand() * 100, 10 + rand() * 26, 2.2, '#bfe6f2');
    }
    ctx.globalAlpha = 1;
    if (side) {
      for (let i = 0; i < 7; i += 1) {
        ctx.globalAlpha = 0.3 - i * 0.035;
        rect(ctx, 66 + (i % 2) * 22, 314 + i * 14, 44 - i * 3, 3, '#f6ecd9');
      }
      ctx.globalAlpha = 1;
    }
    // Floating lanterns. Diff 3: one extra drifts in on the right.
    const floats = [[120, 356], [238, 384], [368, 352], [472, 388]];
    if (side) floats.push([302, 402]);
    for (const [fx, fy] of floats) {
      ellipse(ctx, fx, fy + 12, 24, 5, 'rgba(255,190,90,0.35)');
      poly(ctx, [[fx - 15, fy + 8], [fx + 15, fy + 8], [fx + 9, fy - 8], [fx - 9, fy - 8]],
        '#ff8a5e');
      circle(ctx, fx, fy - 2, 4.6, '#ffe98a');
    }
    // Ferry boat centre. Diff 4: its canopy stripe changes colour.
    poly(ctx, [[196, 330], [364, 330], [336, 356], [224, 356]], '#4a2f3d');
    rect(ctx, 196, 322, 168, 9, '#6b4630');
    poly(ctx, [[222, 322], [338, 322], [318, 288], [242, 288]],
      side ? '#2e8f86' : '#b03a2e');
    poly(ctx, [[242, 288], [318, 288], [306, 276], [254, 276]], '#8a5a2e');
    lantern(ctx, 280, 306, 0.72, '#ffd166');
    // Diff 5: the ferryman's hat appears only in the left twin.
    circle(ctx, 352, 300, 9, '#e8b88a');
    rect(ctx, 344, 308, 16, 22, '#2e4a7d');
    if (!side) poly(ctx, [[338, 296], [366, 296], [352, 282]], '#e8d9ae');
    line(ctx, 360, 316, 392, 348, '#6b4630', 4);
    // Diff 6: a heron stands in the shallows only in the right twin.
    if (side) {
      ellipse(ctx, 66, 384, 17, 10, '#dfe8fb');
      line(ctx, 78, 378, 92, 352, '#dfe8fb', 5);
      circle(ctx, 94, 350, 6, '#dfe8fb');
      poly(ctx, [[99, 350], [116, 354], [99, 356]], '#ffb84d');
      line(ctx, 62, 392, 62, 410, '#8a94b8', 2.6);
      line(ctx, 72, 392, 74, 410, '#8a94b8', 2.6);
    }
    // Reeds. Diff 7: one reed head turns gold.
    for (let i = 0; i < 9; i += 1) {
      const rx = 452 + i * 12;
      line(ctx, rx, 420, rx + (i % 3 - 1) * 7, 356 + (i % 4) * 9, '#2e7d5b', 3);
      ellipse(ctx, rx + (i % 3 - 1) * 7, 350 + (i % 4) * 9, 4.6, 10,
        i === 4 && side ? '#ffd166' : '#7a4a2e');
    }
    // Diff 8: fireflies gather only in the left twin.
    if (!side) {
      const flies = seeded(808);
      for (let i = 0; i < 16; i += 1) {
        const fx = 30 + flies() * 180;
        const fy = 210 + flies() * 90;
        ctx.globalAlpha = 0.5 + flies() * 0.5;
        circle(ctx, fx, fy, 2.6, '#ffe98a');
      }
      ctx.globalAlpha = 1;
    }
    // Diff 9: the distant pagoda window lights up on the right.
    poly(ctx, [[452, 238], [512, 238], [482, 196]], '#12283e');
    rect(ctx, 462, 238, 40, 44, '#16324e');
    poly(ctx, [[456, 240], [508, 240], [482, 216]], '#0e2247');
    rect(ctx, 474, 250, 16, 20, side ? '#ffca7a' : '#0a1a3a');
    // Diff 10: a kite crosses the sky only in the right twin.
    if (side) {
      poly(ctx, [[404, 62], [428, 88], [404, 118], [380, 88]], '#ff5d73');
      poly(ctx, [[404, 62], [428, 88], [404, 88]], '#ffd166');
      ctx.beginPath();
      ctx.moveTo(404, 118);
      ctx.quadraticCurveTo(388, 146, 404, 172);
      ctx.strokeStyle = 'rgba(238,241,255,0.8)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else {
      gull(ctx, 404, 88, 1, '#bfe6f2');
      gull(ctx, 448, 112, 0.8, '#bfe6f2');
    }
  }

  // ------------------------------------------------------------ the roster

  const SCENES = [
    {
      id: 'harbor',
      name: 'Harbor at Dawn',
      par: 150,
      draw: drawHarbor,
      diffs: [
        { x: 452, y: 76, r: 40, label: 'the sun climbed higher' },
        { x: 300, y: 128, r: 30, label: 'an extra gull' },
        { x: 520, y: 170, r: 32, label: 'the lighthouse lamp lit up' },
        { x: 396, y: 267, r: 26, label: 'a harbour window went dark' },
        { x: 198, y: 275, r: 34, label: 'the sail stripe changed colour' },
        { x: 190, y: 203, r: 28, label: 'the mast flag changed colour' },
        { x: 44, y: 344, r: 32, label: 'a boat lantern vanished' },
        { x: 300, y: 378, r: 28, label: 'the buoy changed colour' },
      ],
    },
    {
      id: 'market',
      name: 'Night Market',
      par: 170,
      draw: drawMarket,
      diffs: [
        { x: 502, y: 56, r: 34, label: 'the moon became a crescent' },
        { x: 470, y: 118, r: 36, label: 'the rooftop cat slipped away' },
        { x: 252, y: 82, r: 36, label: 'a lantern changed colour' },
        { x: 404, y: 78, r: 32, label: 'one bulb burns blue' },
        { x: 74, y: 232, r: 44, label: 'the awning stripes changed colour' },
        { x: 294, y: 178, r: 40, label: 'the sign board changed colour' },
        { x: 96, y: 262, r: 40, label: 'the steam stopped rising' },
        { x: 530, y: 214, r: 34, label: 'the balloon changed colour' },
        { x: 458, y: 364, r: 38, label: 'the crate fruit changed colour' },
      ],
    },
    {
      id: 'garden',
      name: 'Alpine Garden',
      par: 170,
      draw: drawGarden,
      diffs: [
        { x: 88, y: 70, r: 42, label: 'a cloud covered the sun' },
        { x: 420, y: 116, r: 30, label: 'an extra bird' },
        { x: 300, y: 112, r: 44, label: 'the peak lost its snowcap' },
        { x: 458, y: 282, r: 42, label: 'an extra pine tree' },
        { x: 66, y: 362, r: 46, label: 'the flower bed changed colour' },
        { x: 304, y: 192, r: 34, label: 'the butterfly flew away' },
        { x: 239, y: 314, r: 32, label: 'a fence plank is missing' },
        { x: 76, y: 308, r: 36, label: 'the watering can changed colour' },
        { x: 240, y: 362, r: 34, label: 'a toadstool sprouted' },
      ],
    },
    {
      id: 'station',
      name: 'Snowy Station',
      par: 190,
      draw: drawStation,
      diffs: [
        { x: 280, y: 150, r: 34, label: 'the clock tells another time' },
        { x: 104, y: 169, r: 44, label: 'the board flips NORTH to SOUTH' },
        { x: 218, y: 323, r: 40, label: 'the carriage stripe changed colour' },
        { x: 244, y: 303, r: 30, label: 'a carriage window went dark' },
        { x: 338, y: 168, r: 52, label: 'the steam vanished' },
        { x: 517, y: 238, r: 32, label: 'the signal turned green' },
        { x: 72, y: 318, r: 38, label: 'the snowman scarf changed colour' },
        { x: 466, y: 389, r: 38, label: 'the suitcase changed colour' },
        { x: 176, y: 392, r: 44, label: 'footprints cross the snow' },
        { x: 286, y: 116, r: 34, label: 'a string bulb is missing' },
      ],
    },
    {
      id: 'temple',
      name: 'Temple Fair',
      par: 190,
      draw: drawTemple,
      diffs: [
        { x: 470, y: 78, r: 48, label: 'a firework replaced the moon' },
        { x: 280, y: 136, r: 28, label: 'the roof ornament changed colour' },
        { x: 359, y: 266, r: 30, label: 'a temple window went dark' },
        { x: 280, y: 213, r: 40, label: 'the plaque characters changed colour' },
        { x: 280, y: 258, r: 34, label: 'the middle lantern vanished' },
        { x: 468, y: 132, r: 34, label: 'one bulb burns green' },
        { x: 128, y: 362, r: 30, label: 'the stone lion dropped its ball' },
        { x: 196, y: 350, r: 36, label: 'the candy floss changed colour' },
        { x: 356, y: 392, r: 42, label: 'a festival drum appeared' },
        { x: 478, y: 352, r: 36, label: 'a pinwheel blade changed colour' },
      ],
    },
    {
      id: 'river',
      name: 'Lantern River',
      par: 200,
      draw: drawRiver,
      diffs: [
        { x: 88, y: 356, r: 48, label: 'the moon doubled in the water' },
        { x: 280, y: 128, r: 36, label: 'the bridge lantern changed colour' },
        { x: 302, y: 402, r: 34, label: 'an extra lantern drifts by' },
        { x: 280, y: 305, r: 48, label: 'the ferry canopy changed colour' },
        { x: 352, y: 292, r: 30, label: 'the ferryman lost his hat' },
        { x: 80, y: 372, r: 44, label: 'a heron landed in the shallows' },
        { x: 500, y: 356, r: 34, label: 'a reed head turned gold' },
        { x: 110, y: 252, r: 52, label: 'the fireflies scattered' },
        { x: 482, y: 260, r: 32, label: 'the pagoda window lit up' },
        { x: 404, y: 92, r: 44, label: 'a kite replaced the gulls' },
      ],
    },
  ];

  window.TwinLanternScenes = { W, H, SCENES };
})();
