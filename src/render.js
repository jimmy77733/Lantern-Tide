// Lantern Tide's harbor, painted fresh every frame on one canvas.
// Art direction (cartoon route of the threejs-game-art-quality skill,
// translated to 2D): a warm-vs-cool color script — amber lantern light
// against a teal dusk sea — layered silhouettes with a lit town and a
// lighthouse landmark, foreground framing lanterns, elongated light
// reflections shimmering on the water, procedural wood/water/sky
// texture, second- and third-level detail on every prop, and stacked
// feedback (splash + ring + flash + sparkles) on every event.
import { VIEW, SPOTS, LURES, GEAR, RARITY_COLOR } from './config.js';
import { spot, dayFraction, clockLabel, phaseLabel, creelCap, creelValue } from './world.js';
import { drawFish, fishPixels } from './fish.js';

export const buttons = []; // {id, x, y, w, h} rebuilt each frame for input.js

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const CREAM = '#fdf3d8';
const INK = '#2c2114';

function parseColor(c) {
  if (c.startsWith('#')) return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return c.match(/\d+/g).slice(0, 3).map(Number);
}
function mix(a, b, t) {
  const pa = parseColor(a);
  const pb = parseColor(b);
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}
// Deterministic hash noise so texture detail is stable frame to frame.
const hash = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Sky palettes keyed by day fraction: dawn, morning, midday, gold, dusk.
// Saturated on purpose — no flat dark wash even at lantern-light.
const SKY = [
  [0.00, '#46589e', '#f08a5e', '#ffd98a'],
  [0.16, '#6fb6e8', '#cdeeda', '#f7e7ae'],
  [0.45, '#4fa8e0', '#b8e6ee', '#f2f0bc'],
  [0.72, '#5d84c4', '#f2b06a', '#ffd98a'],
  [0.90, '#333f78', '#c65f74', '#ffb066'],
  [1.00, '#232c5c', '#7c4a78', '#f08a5e'],
];
function skyAt(f) {
  for (let i = 1; i < SKY.length; i++) {
    if (f <= SKY[i][0]) {
      const t = (f - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]);
      return [1, 2, 3].map((c) => mix(SKY[i - 1][c], SKY[i][c], t));
    }
  }
  return SKY.at(-1).slice(1);
}
const sunPos = (f) => ({
  x: 170 + f * 940,
  y: VIEW.waterY - 30 - Math.sin(Math.min(1, f * 1.05) * Math.PI) * 212,
});
const duskAmt = (f) => clamp01((f - 0.58) / 0.32); // lanterns take over

export function render(g, w, now) {
  buttons.length = 0;
  const f = dayFraction(w);
  g.save();
  if (w.shake > 0) g.translate((Math.random() - 0.5) * 8 * w.shake, (Math.random() - 0.5) * 6 * w.shake);
  drawSky(g, w, f, now);
  drawFarShore(g, w, f, now);
  drawWater(g, w, f, now);
  drawUnderwater(g, w, f, now);
  drawPierAndAngler(g, w, f, now);
  drawLineAndBobber(g, w, now);
  drawParticles(g, w);
  drawForegroundFrame(g, w, f, now);
  g.restore();

  if (w.flash > 0) {
    g.fillStyle = `rgba(255,240,200,${w.flash * 0.32})`;
    g.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  // Gentle vignette to seat the scene.
  const vg = g.createRadialGradient(640, 350, 420, 640, 360, 860);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(6,14,28,0.34)');
  g.fillStyle = vg;
  g.fillRect(0, 0, VIEW.w, VIEW.h);

  drawHud(g, w, now);
  if (w.state === 'title') drawTitle(g, w, now);
  if (w.state === 'caught') drawCatchCard(g, w, now);
  if (w.state === 'ledger') drawLedger(g, w, now);
  if (w.state === 'dayend') drawDayEnd(g, w, now);
  if (w.paused) drawPaused(g);
}

// ---- sky ------------------------------------------------------------------

function drawSky(g, w, f, now) {
  const [top, mid, horizon] = skyAt(f);
  const grad = g.createLinearGradient(0, 0, 0, VIEW.waterY);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(0.86, horizon);
  grad.addColorStop(1, mix(horizon, '#fff0c0', 0.45));
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW.w, VIEW.waterY + 2);

  // Early stars pricking through as the light goes.
  const starAmt = clamp01((f - 0.8) / 0.2);
  if (starAmt > 0) {
    for (let i = 0; i < 90; i++) {
      const x = hash(i * 3 + 1) * VIEW.w;
      const y = hash(i * 3 + 2) * 190;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(now * (1 + hash(i) * 2) + i));
      g.fillStyle = `rgba(255,250,225,${starAmt * tw * (1 - y / 260)})`;
      g.beginPath(); g.arc(x, y, 0.8 + hash(i * 7) * 1.5, 0, 7); g.fill();
    }
  }

  // Sun: big soft halo, warm core, rim. Low at dawn/dusk = huge and amber.
  const sun = sunPos(f);
  const low = 1 - Math.sin(Math.min(1, f * 1.05) * Math.PI);
  const halo = g.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190 + low * 90);
  halo.addColorStop(0, 'rgba(255,240,190,0.95)');
  halo.addColorStop(0.22, `rgba(255,196,110,${0.5 + low * 0.3})`);
  halo.addColorStop(0.6, 'rgba(255,160,90,0.16)');
  halo.addColorStop(1, 'rgba(255,160,90,0)');
  g.fillStyle = halo;
  g.fillRect(sun.x - 300, sun.y - 300, 600, 600);
  const disc = g.createRadialGradient(sun.x - 8, sun.y - 9, 2, sun.x, sun.y, 30 + low * 9);
  disc.addColorStop(0, '#fffbe8');
  disc.addColorStop(0.75, '#ffe9a8');
  disc.addColorStop(1, '#ffb066');
  g.fillStyle = disc;
  g.beginPath(); g.arc(sun.x, sun.y, 28 + low * 9, 0, 7); g.fill();

  // Crescent moon fading in opposite the sun at dusk.
  if (f > 0.78) {
    const mx = 1090, my = 92;
    g.fillStyle = `rgba(250,246,225,${clamp01((f - 0.78) / 0.16)})`;
    g.beginPath(); g.arc(mx, my, 21, 0, 7); g.fill();
    g.fillStyle = top;
    g.beginPath(); g.arc(mx + 11, my - 6, 18, 0, 7); g.fill();
  }

  // Puffy clouds: shaded bellies, lit tops, warm undersides near the sun.
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 241 + now * (3.5 + i * 0.9)) % 1520) - 120;
    const cy = 40 + (i % 3) * 46 + hash(i * 11) * 16;
    const s = 0.75 + hash(i * 13) * 0.7;
    drawCloud(g, cx, cy, s, f, sun);
  }

  // Gulls with bodies, banking on the breeze.
  for (let i = 0; i < 6; i++) {
    const gx = ((i * 293 + now * (15 + i * 2)) % 1440) - 80;
    const gy = 72 + (i % 3) * 38 + Math.sin(now * 1.2 + i * 2) * 7;
    drawGull(g, gx, gy, 0.8 + hash(i * 5) * 0.5, now * 6 + i * 2.2);
  }

  if (w.weather === 'shower') {
    g.strokeStyle = 'rgba(220,238,250,0.5)';
    g.lineWidth = 1.6; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 110; i++) {
      const x = (i * 149 + now * 270) % 1320;
      const y = (i * 97 + now * 540) % 330;
      g.moveTo(x, y); g.lineTo(x - 5, y + 16);
    }
    g.stroke();
  }
}

function drawCloud(g, cx, cy, s, f, sun) {
  const puffs = [[0, 0, 36], [38, 7, 27], [-40, 9, 25], [10, -14, 26], [-16, -9, 22], [58, 13, 18]];
  // Shaded belly first, offset down.
  g.fillStyle = `rgba(110,118,165,${0.20 + duskAmt(f) * 0.16})`;
  for (const [dx, dy, r] of puffs) {
    g.beginPath(); g.ellipse(cx + dx * s, cy + (dy + 9) * s, r * 1.75 * s, r * 0.55 * s, 0, 0, 7); g.fill();
  }
  // Lit body.
  const warm = clamp01(1 - Math.abs(cx - sun.x) / 700);
  g.fillStyle = mix('#f4f7fa', '#ffd9a8', warm * 0.75);
  g.globalAlpha = 0.88;
  for (const [dx, dy, r] of puffs) {
    g.beginPath(); g.ellipse(cx + dx * s, cy + dy * s, r * 1.75 * s, r * 0.55 * s, 0, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  // Bright top rim.
  g.fillStyle = 'rgba(255,255,248,0.75)';
  for (const [dx, dy, r] of puffs.slice(0, 4)) {
    g.beginPath(); g.ellipse(cx + dx * s, cy + (dy - r * 0.34) * s, r * 1.25 * s, r * 0.30 * s, 0, 0, 7); g.fill();
  }
}

function drawGull(g, x, y, s, flapPhase) {
  const flap = Math.sin(flapPhase) * 6 * s;
  g.strokeStyle = 'rgba(34,50,66,0.8)';
  g.lineWidth = 2.4 * s; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - 15 * s, y + flap);
  g.quadraticCurveTo(x - 5 * s, y - 6 * s, x, y);
  g.quadraticCurveTo(x + 5 * s, y - 6 * s, x + 15 * s, y + flap);
  g.stroke();
  g.fillStyle = 'rgba(250,250,246,0.95)';
  g.beginPath(); g.ellipse(x, y + 1.5 * s, 6.5 * s, 3 * s, 0, 0, 7); g.fill();
  g.beginPath(); g.arc(x + 6 * s, y - 1 * s, 2.6 * s, 0, 7); g.fill();
  g.fillStyle = '#e8a33c';
  g.beginPath();
  g.moveTo(x + 8 * s, y - 1 * s); g.lineTo(x + 12 * s, y); g.lineTo(x + 8 * s, y + 1.4 * s);
  g.fill();
}

// ---- far shore: ridges, lit town, lighthouse, boats ------------------------

function ridge(g, points, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-10, VIEW.waterY + 2);
  for (const [x, y] of points) g.lineTo(x, y);
  g.lineTo(VIEW.w + 10, VIEW.waterY + 2);
  g.closePath(); g.fill();
}

function drawFarShore(g, w, f, now) {
  const s = spot(w);
  const dk = duskAmt(f);
  // Three ridge layers, aerial perspective doing the depth work.
  ridge(g, [[0, 252], [150, 196], [330, 168], [520, 214], [700, 246], [900, 200], [1080, 176], [1280, 222]],
    mix(s.far, '#8fa8c8', 0.35 - dk * 0.2));
  // Pine silhouettes sprinkled on the far ridge.
  g.fillStyle = mix(s.far, '#3c5a72', 0.45);
  for (let i = 0; i < 46; i++) {
    const x = hash(i * 17 + 3) * VIEW.w;
    const y = 196 + Math.sin(x / 210) * 26 + hash(i * 19) * 22;
    const hgt = 13 + hash(i * 23) * 15;
    g.beginPath();
    g.moveTo(x - 5, y); g.lineTo(x, y - hgt); g.lineTo(x + 5, y);
    g.closePath(); g.fill();
  }
  ridge(g, [[0, 282], [210, 232], [430, 252], [640, 284], [860, 240], [1070, 226], [1280, 262]],
    mix(s.far, '#2c4a66', 0.42 + dk * 0.25));
  // Harbor town on the middle shore: gabled houses, lit windows at dusk.
  drawTown(g, f, now);
  ridge(g, [[520, 300], [720, 268], [940, 282], [1120, 262], [1280, 284]],
    mix(s.far, '#18324a', 0.62 + dk * 0.22));

  drawLighthouse(g, f, now);
  // Moored boats with rigging, lanterns and reflections.
  drawBoat(g, 688, 1.05, '#9a4a34', '#f7ecd2', f, now, 0);
  drawBoat(g, 972, 0.82, '#3c6482', '#e8f0ee', f, now, 2.1);
  drawBoat(g, 512, 0.6, '#7a5c34', '#f2e2bc', f, now, 4.2);
  // Channel buoys, blinking.
  for (const [bx, phase] of [[820, 0], [1108, 2.4]]) {
    const bob = Math.sin(now * 1.6 + phase) * 2.6;
    g.fillStyle = '#c94a38';
    g.beginPath();
    g.moveTo(bx - 11, VIEW.waterY + 3 + bob); g.lineTo(bx + 11, VIEW.waterY + 3 + bob);
    g.lineTo(bx + 6, VIEW.waterY - 13 + bob); g.lineTo(bx - 6, VIEW.waterY - 13 + bob);
    g.closePath(); g.fill();
    g.fillStyle = '#f4ead2';
    g.fillRect(bx - 9, VIEW.waterY - 6 + bob, 18, 4);
    const blink = (Math.sin(now * 2.2 + phase) > 0.55) ? 1 : 0.15;
    g.fillStyle = `rgba(255,220,130,${blink})`;
    g.beginPath(); g.arc(bx, VIEW.waterY - 17 + bob, 3.4, 0, 7); g.fill();
    if (blink > 0.5) reflectionStreak(g, bx, VIEW.waterY + 6, 26, '255,205,110', 0.5, now, phase);
  }
}

function drawTown(g, f, now) {
  const dk = duskAmt(f);
  // A row of harbor houses along the middle ridge, left of the lighthouse.
  for (let i = 0; i < 15; i++) {
    const x = 596 + i * 34 + hash(i * 29) * 10;
    const baseY = 272 - Math.sin(i / 2.6) * 12 + hash(i * 31) * 8;
    const wdt = 24 + hash(i * 37) * 12;
    const hgt = 20 + hash(i * 41) * 20;
    g.fillStyle = mix('#5a6e86', '#2c3c56', dk * 0.7);
    g.fillRect(x, baseY - hgt, wdt, hgt);
    // Gabled roof.
    g.fillStyle = mix('#7a4a3c', '#3c2c34', dk * 0.6);
    g.beginPath();
    g.moveTo(x - 3, baseY - hgt);
    g.lineTo(x + wdt / 2, baseY - hgt - 10 - hash(i * 43) * 6);
    g.lineTo(x + wdt + 3, baseY - hgt);
    g.closePath(); g.fill();
    // Windows: pale by day, amber lanterns by dusk.
    for (let wy = 0; wy < 2; wy++) {
      for (let wx = 0; wx < 2; wx++) {
        const lit = hash(i * 47 + wy * 3 + wx) > 0.35;
        g.fillStyle = lit && dk > 0.25
          ? `rgba(255,205,110,${0.55 + dk * 0.45})`
          : 'rgba(210,228,238,0.55)';
        g.fillRect(x + 5 + wx * (wdt / 2), baseY - hgt + 6 + wy * 13, 5.5, 7);
      }
    }
    // Chimney smoke curls.
    if (i % 4 === 1) {
      g.strokeStyle = 'rgba(240,244,248,0.4)';
      g.lineWidth = 2.6; g.lineCap = 'round';
      g.beginPath();
      const sx = x + wdt - 6, sy = baseY - hgt - 12;
      g.moveTo(sx, sy);
      g.quadraticCurveTo(sx + 6 + Math.sin(now + i) * 3, sy - 12, sx + 13, sy - 24);
      g.stroke();
    }
  }
}

function drawLighthouse(g, f, now) {
  const lx = 1156, baseY = VIEW.waterY + 2, topY = 178;
  const dk = duskAmt(f);
  // Rocky point.
  g.fillStyle = '#2c4258';
  g.beginPath();
  g.moveTo(lx - 44, baseY); g.lineTo(lx - 26, baseY - 16); g.lineTo(lx + 8, baseY - 22);
  g.lineTo(lx + 40, baseY - 12); g.lineTo(lx + 48, baseY);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.20)';
  g.beginPath(); g.ellipse(lx - 30, baseY - 3, 20, 4, 0, 0, 7); g.fill();
  // Tower with shaded side and red bands.
  const tower = g.createLinearGradient(lx - 13, 0, lx + 13, 0);
  tower.addColorStop(0, '#f6efdc'); tower.addColorStop(0.55, '#e8dfc8'); tower.addColorStop(1, '#b8ac90');
  g.fillStyle = tower;
  g.beginPath();
  g.moveTo(lx - 13, baseY - 14); g.lineTo(lx - 8, topY); g.lineTo(lx + 8, topY); g.lineTo(lx + 13, baseY - 14);
  g.closePath(); g.fill();
  g.save();
  g.beginPath();
  g.moveTo(lx - 13, baseY - 14); g.lineTo(lx - 8, topY); g.lineTo(lx + 8, topY); g.lineTo(lx + 13, baseY - 14);
  g.closePath(); g.clip();
  g.fillStyle = '#c04a3a';
  for (const by of [topY + 20, topY + 52, topY + 84]) g.fillRect(lx - 14, by, 28, 15);
  g.fillStyle = 'rgba(60,50,40,0.20)';
  g.fillRect(lx + 4, topY, 10, baseY - topY);
  g.restore();
  // Gallery, lamp room, roof.
  g.fillStyle = '#33414f';
  g.fillRect(lx - 13, topY - 5, 26, 5);
  for (let i = 0; i < 6; i++) g.fillRect(lx - 12 + i * 4.6, topY - 12, 2, 7);
  const lampLit = dk > 0.3;
  g.fillStyle = lampLit ? '#ffe9a8' : '#9fc4d4';
  g.fillRect(lx - 8, topY - 24, 16, 13);
  g.strokeStyle = '#33414f'; g.lineWidth = 2;
  g.strokeRect(lx - 8, topY - 24, 16, 13);
  g.fillStyle = '#8a3a30';
  g.beginPath(); g.moveTo(lx - 12, topY - 24); g.lineTo(lx, topY - 38); g.lineTo(lx + 12, topY - 24); g.closePath(); g.fill();
  g.fillStyle = '#33414f';
  g.beginPath(); g.arc(lx, topY - 40, 2.6, 0, 7); g.fill();

  if (lampLit) {
    // Rotating beam sweeping the harbor, plus the lamp's own halo.
    const ang = Math.sin(now * 0.45) * 0.5;
    for (const dir of [-1, 1]) {
      const a = ang + (dir < 0 ? Math.PI : 0) + 0.10;
      const bx = lx + Math.cos(a) * 430, by = topY - 18 + Math.sin(a) * 430;
      const beam = g.createLinearGradient(lx, topY - 18, bx, by);
      beam.addColorStop(0, `rgba(255,240,180,${0.34 * dk})`);
      beam.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(lx, topY - 18);
      g.lineTo(bx + Math.cos(a + Math.PI / 2) * 44, by + Math.sin(a + Math.PI / 2) * 44);
      g.lineTo(bx - Math.cos(a + Math.PI / 2) * 44, by - Math.sin(a + Math.PI / 2) * 44);
      g.closePath(); g.fill();
    }
    const halo = g.createRadialGradient(lx, topY - 18, 2, lx, topY - 18, 74);
    halo.addColorStop(0, `rgba(255,244,195,${0.9 * dk})`);
    halo.addColorStop(1, 'rgba(255,244,195,0)');
    g.fillStyle = halo;
    g.fillRect(lx - 78, topY - 96, 156, 156);
    reflectionStreak(g, lx, VIEW.waterY + 4, 90, '255,225,150', 0.55 * dk, now, 7);
  }
}

function drawBoat(g, bx, scale, hull, sail, f, now, phase) {
  const bob = Math.sin(now * 1.1 + phase) * 2.6;
  const rock = Math.sin(now * 0.9 + phase) * 0.022;
  // Reflection: dark hull smear + lantern streak.
  g.fillStyle = 'rgba(10,34,50,0.35)';
  g.beginPath(); g.ellipse(bx, VIEW.waterY + 12, 44 * scale, 6 * scale, 0, 0, 7); g.fill();
  g.save();
  g.translate(bx, VIEW.waterY - 4 + bob);
  g.rotate(rock);
  g.scale(scale, scale);
  // Hull with strakes and a painted stripe.
  const hullGrad = g.createLinearGradient(0, -4, 0, 16);
  hullGrad.addColorStop(0, hull);
  hullGrad.addColorStop(1, mix(hull, '#1c1410', 0.45));
  g.fillStyle = hullGrad;
  g.beginPath();
  g.moveTo(-42, -2); g.quadraticCurveTo(0, 6, 42, -2);
  g.lineTo(30, 14); g.quadraticCurveTo(0, 20, -30, 14);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,240,210,0.65)'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(-40, 1); g.quadraticCurveTo(0, 8, 40, 1); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1.4;
  for (const yy of [6, 10]) {
    g.beginPath(); g.moveTo(-34 + yy, yy); g.quadraticCurveTo(0, yy + 5, 34 - yy, yy); g.stroke();
  }
  // Cabin, mast, boom, rigging.
  g.fillStyle = '#e6dcc2';
  g.fillRect(-16, -16, 26, 14);
  g.fillStyle = '#8a5a3a';
  g.fillRect(-18, -19, 30, 4);
  g.fillStyle = duskAmt(f) > 0.3 ? '#ffd98a' : '#7fa8bc';
  g.fillRect(-11, -12, 7, 7); g.fillRect(1, -12, 7, 7);
  g.strokeStyle = '#4a3826'; g.lineWidth = 3.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(6, -2); g.lineTo(6, -58); g.stroke();
  g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(6, -6); g.lineTo(38, -1); g.stroke();
  g.strokeStyle = 'rgba(40,34,28,0.65)'; g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(6, -58); g.lineTo(42, -2);
  g.moveTo(6, -58); g.lineTo(-40, -2);
  g.moveTo(6, -58); g.lineTo(-16, -18);
  g.stroke();
  // Sail with belly, seam lines and a warm sun side.
  const sailGrad = g.createLinearGradient(6, -58, 40, 0);
  sailGrad.addColorStop(0, sail);
  sailGrad.addColorStop(1, mix(sail, '#c8a878', 0.45));
  g.fillStyle = sailGrad;
  g.beginPath();
  g.moveTo(8, -56);
  g.quadraticCurveTo(30, -34, 37, -4);
  g.lineTo(8, -4);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(120,96,64,0.4)'; g.lineWidth = 1.1;
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(8, -56 + i * 13);
    g.quadraticCurveTo(24, -48 + i * 13, 34 - i * 2, -6 - (3 - i) * 4);
    g.stroke();
  }
  // Pennant.
  g.fillStyle = '#d64535';
  const wave = Math.sin(now * 5 + phase) * 2;
  g.beginPath();
  g.moveTo(6, -58); g.lineTo(22, -55 + wave); g.lineTo(6, -51);
  g.closePath(); g.fill();
  // Stern lantern.
  const dk = duskAmt(f);
  if (dk > 0.25) {
    const halo = g.createRadialGradient(-38, -14, 1, -38, -14, 30);
    halo.addColorStop(0, `rgba(255,220,140,${0.85 * dk})`);
    halo.addColorStop(1, 'rgba(255,220,140,0)');
    g.fillStyle = halo;
    g.fillRect(-70, -46, 64, 64);
  }
  g.fillStyle = dk > 0.25 ? '#ffdf9e' : '#d8d2bc';
  g.beginPath(); g.ellipse(-38, -14, 4.6, 5.6, 0, 0, 7); g.fill();
  g.strokeStyle = '#2e2620'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(-38, -2); g.lineTo(-38, -9); g.stroke();
  g.restore();
  if (duskAmt(f) > 0.25) {
    reflectionStreak(g, bx - 38 * scale, VIEW.waterY + 5, 34 * scale, '255,210,120', 0.5 * duskAmt(f), now, phase);
  }
}

// An elongated shimmering highlight under a light source: stacked
// dashes that narrow and fade with depth, jittered by the waves.
function reflectionStreak(g, x, y, len, rgb, alpha, now, seed) {
  for (let i = 0; i < 16; i++) {
    const t = i / 16;
    const yy = y + t * len;
    const wdt = (5 + t * 17) * (0.7 + hash(seed * 31 + i) * 0.6);
    const jitter = Math.sin(now * 2.6 + i * 1.7 + seed) * (2 + t * 6);
    g.fillStyle = `rgba(${rgb},${alpha * (1 - t) * (0.55 + hash(i + seed * 7) * 0.45)})`;
    g.beginPath();
    g.roundRect(x + jitter - wdt / 2, yy, wdt, 2.4, 1.2);
    g.fill();
  }
}

// ---- water surface + underwater -------------------------------------------

function drawWater(g, w, f, now) {
  const s = spot(w);
  const dk = duskAmt(f);
  const grad = g.createLinearGradient(0, VIEW.waterY, 0, VIEW.h);
  grad.addColorStop(0, mix(s.tint, '#ffb066', dk * 0.38));
  grad.addColorStop(0.16, mix(s.tint, '#7fd4d8', 0.18 - dk * 0.1));
  grad.addColorStop(0.45, s.tint);
  grad.addColorStop(1, s.deepTint);
  g.fillStyle = grad;
  g.fillRect(0, VIEW.waterY, VIEW.w, VIEW.h - VIEW.waterY);

  // Sun glitter path: dense sparkle dashes widening toward the viewer.
  const sun = sunPos(f);
  for (let i = 0; i < 110; i++) {
    const t = hash(i * 3 + 5);
    const y = VIEW.waterY + 3 + t * t * 150;
    const spread = 26 + (y - VIEW.waterY) * 1.5;
    const x = sun.x + (hash(i * 7 + 1) - 0.5) * 2 * spread
      + Math.sin(now * 2.2 + i * 1.9) * 5;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(now * 3 + i * 2.7));
    g.fillStyle = `rgba(255,238,190,${0.75 * tw * (1 - t * 0.72)})`;
    g.beginPath();
    g.roundRect(x, y, 7 + hash(i * 11) * 20 * (0.5 + t), 2.6, 1.3);
    g.fill();
  }
  // Lantern reflections from the pier posts (drawn here so the pier
  // itself paints over their tops).
  if (dk > 0.15) {
    reflectionStreak(g, 110, VIEW.waterY + 4, 120, '255,205,110', 0.62 * dk, now, 3);
    reflectionStreak(g, 354, VIEW.waterY + 4, 135, '255,205,110', 0.68 * dk, now, 5);
  }
  // Wave crest lines with foam flecks, denser near the surface.
  for (let row = 0; row < 7; row++) {
    const baseY = VIEW.waterY + 3 + row * row * 2.1 + row * 7;
    g.strokeStyle = `rgba(235,252,252,${0.42 - row * 0.045})`;
    g.lineWidth = 2.1 - row * 0.16;
    g.beginPath();
    for (let x = 0; x <= VIEW.w; x += 14) {
      const y = baseY + Math.sin(x / 52 + now * (1.5 + row * 0.24) + row * 2.1) * 2.7;
      x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
    if (row < 3) {
      g.fillStyle = 'rgba(250,255,255,0.55)';
      for (let i = 0; i < 14; i++) {
        const x = (hash(i * 13 + row * 7) * VIEW.w + now * (9 + row * 4)) % VIEW.w;
        const y = baseY + Math.sin(x / 52 + now * 1.5 + row * 2.1) * 2.7;
        g.beginPath(); g.ellipse(x, y - 1, 4 + hash(i) * 7, 1.5, 0, 0, 7); g.fill();
      }
    }
  }
  // God rays slanting into the deep, warmer as the sun drops.
  for (let i = 0; i < 6; i++) {
    const x = 420 + i * 165 + Math.sin(now * 0.35 + i * 1.4) * 26;
    const ray = g.createLinearGradient(0, VIEW.waterY, 0, VIEW.h);
    ray.addColorStop(0, `rgba(255,236,190,${0.13 - dk * 0.04})`);
    ray.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = ray;
    g.beginPath();
    g.moveTo(x, VIEW.waterY); g.lineTo(x + 58, VIEW.waterY);
    g.lineTo(x + 168, VIEW.h); g.lineTo(x + 44, VIEW.h);
    g.closePath(); g.fill();
  }
  // Caustic shimmer web just under the surface.
  g.strokeStyle = `rgba(200,245,248,${0.16 - dk * 0.06})`;
  g.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) {
    const x = 360 + hash(i * 17) * 900;
    const y = VIEW.waterY + 16 + hash(i * 19) * 120;
    const r = 12 + hash(i * 23) * 26;
    const wob = Math.sin(now * 1.8 + i * 2.3) * 4;
    g.beginPath();
    g.ellipse(x + wob, y, r, r * 0.30, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
  }
}

function drawUnderwater(g, w, f, now) {
  const s = spot(w);
  // Sandy harbor floor with ripple ridges and scattered shells.
  const floorGrad = g.createLinearGradient(0, 640, 0, VIEW.h);
  floorGrad.addColorStop(0, mix(s.deepTint, '#8a7a52', 0.42));
  floorGrad.addColorStop(1, mix(s.deepTint, '#0a1c28', 0.55));
  g.fillStyle = floorGrad;
  g.beginPath();
  g.moveTo(0, VIEW.h);
  g.lineTo(0, 672);
  for (let x = 0; x <= VIEW.w; x += 64) g.lineTo(x, 666 + Math.sin(x / 120) * 13);
  g.lineTo(VIEW.w, VIEW.h);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(240,225,180,0.20)';
  g.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    g.beginPath();
    for (let x = 340; x <= VIEW.w; x += 18) {
      const y = 684 + row * 13 + Math.sin(x / 34 + row * 2) * 3;
      x === 340 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
  }
  // Shells and a starfish.
  for (let i = 0; i < 9; i++) {
    const x = 400 + hash(i * 29) * 840;
    const y = 686 + hash(i * 31) * 26;
    g.fillStyle = i % 3 ? 'rgba(248,230,205,0.8)' : 'rgba(240,170,150,0.85)';
    g.beginPath(); g.ellipse(x, y, 6, 4, hash(i) * 2, Math.PI, 7); g.fill();
    g.strokeStyle = 'rgba(140,100,70,0.5)'; g.lineWidth = 1;
    for (let k = -2; k <= 2; k++) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * 2.6, y - 4.4); g.stroke();
    }
  }
  drawStarfish(g, 1018, 700, 15, 0.5);
  drawStarfish(g, 556, 708, 11, 1.9);

  // Rocks with lit tops and barnacle dots.
  for (const [x, y, r] of [[470, 686, 36], [762, 696, 46], [1062, 688, 40], [1242, 698, 32], [640, 702, 26]]) {
    const rock = g.createLinearGradient(x, y - r * 0.6, x, y + r * 0.5);
    rock.addColorStop(0, '#4a6a7a');
    rock.addColorStop(1, '#16283a');
    g.fillStyle = rock;
    g.beginPath();
    g.moveTo(x - r, y + 6);
    g.quadraticCurveTo(x - r * 0.7, y - r * 0.55, x - r * 0.2, y - r * 0.62);
    g.quadraticCurveTo(x + r * 0.5, y - r * 0.7, x + r * 0.85, y - r * 0.2);
    g.quadraticCurveTo(x + r, y + 4, x + r * 0.8, y + 8);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(220,240,240,0.5)';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(x - r * 0.6 + hash(i * 7 + x) * r * 1.2, y - r * 0.4 + hash(i * 11 + x) * r * 0.4, 1.8, 0, 7);
      g.fill();
    }
  }

  // Kelp and weed: layered blades with leaflets, two depths.
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 13; i++) {
      const x = 372 + i * 72 + (i % 3) * 19 + layer * 30;
      const tall = (86 + hash(i * 37 + layer) * 66) * (layer ? 1 : 0.72);
      const sway = Math.sin(now * 1.05 + i * 1.6 + layer) * 11;
      const green = s.id === 'channel'
        ? (layer ? 'rgba(52,150,140,0.92)' : 'rgba(30,100,104,0.8)')
        : (layer ? 'rgba(62,168,102,0.94)' : 'rgba(34,116,78,0.82)');
      g.strokeStyle = green;
      g.lineCap = 'round';
      g.lineWidth = layer ? 6 : 4.4;
      g.beginPath();
      g.moveTo(x, 700);
      g.quadraticCurveTo(x + sway * 0.35, 700 - tall * 0.55, x + sway, 700 - tall);
      g.stroke();
      // Leaflets along the blade.
      g.fillStyle = green;
      for (let k = 1; k <= 4; k++) {
        const t = k / 5;
        const lx = x + sway * t * t + (k % 2 ? 8 : -8);
        const ly = 700 - tall * t;
        g.save();
        g.translate(lx, ly);
        g.rotate((k % 2 ? -0.7 : 0.7) + sway * 0.012);
        g.beginPath(); g.ellipse(0, -7, 4.2, 10, 0, 0, 7); g.fill();
        g.restore();
      }
      // A second, thinner frond.
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(x + 13, 702);
      g.quadraticCurveTo(x + 13 - sway * 0.3, 700 - tall * 0.4, x + 13 - sway * 0.8, 700 - tall * 0.78);
      g.stroke();
    }
  }

  // Plankton motes and rising bubbles with highlights.
  for (let i = 0; i < 46; i++) {
    const x = 360 + hash(i * 41) * 920;
    const y = VIEW.waterY + 24 + ((hash(i * 43) * 380 + now * 5) % 380);
    g.fillStyle = `rgba(230,250,245,${0.16 + hash(i) * 0.24})`;
    g.beginPath(); g.arc(x + Math.sin(now * 0.8 + i) * 6, y, 1.3 + hash(i * 3) * 1.6, 0, 7); g.fill();
  }
  for (let i = 0; i < 20; i++) {
    const x = 410 + (i * 167) % 850;
    const y = VIEW.h - ((now * (16 + (i % 5) * 5) + i * 67) % 390);
    const r = 2 + (i % 3) * 1.3;
    g.strokeStyle = 'rgba(225,248,252,0.65)';
    g.lineWidth = 1.2;
    g.beginPath(); g.arc(x + Math.sin(now * 2.2 + i) * 4, y, r, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.arc(x + Math.sin(now * 2.2 + i) * 4 - r * 0.35, y - r * 0.35, r * 0.3, 0, 7); g.fill();
  }

  // Ambient fish shadows — the water is alive before you cast.
  for (const sh of w.shadows) {
    drawFish(g, sh.species, sh.x, sh.y + Math.sin(sh.phase * 0.7) * 5,
      sh.size, sh.dir, sh.phase, 0.85, true);
  }

  // The hooked fish, in full colour, fighting on the line.
  if (w.state === 'fighting' && w.line) {
    const line = w.line;
    const size = fishPixels(line.species, line.weight) * 1.18;
    const rare = line.species.rarity === 'legendary' || line.species.rarity === 'rare';
    if (rare) {
      const pulse = 0.42 + Math.sin(now * 4.2) * 0.14;
      const glow = g.createRadialGradient(line.fishX, line.fishY, 4, line.fishX, line.fishY, 128);
      glow.addColorStop(0, `rgba(255,238,180,${pulse})`);
      glow.addColorStop(1, 'rgba(255,238,180,0)');
      g.fillStyle = glow;
      g.fillRect(line.fishX - 132, line.fishY - 132, 264, 264);
      sparkleRing(g, line.fishX, line.fishY, 86, now, '255,232,160');
    }
    // Struggle bubbles streaming off the fish.
    g.strokeStyle = 'rgba(235,250,252,0.75)';
    for (let i = 0; i < 7; i++) {
      const t = (now * 0.9 + i / 7) % 1;
      const bx = line.fishX + Math.sin(i * 9 + now * 3) * 34;
      const by = line.fishY - 14 - t * 130;
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(bx, by, 2 + t * 3.4, 0, 7); g.stroke();
    }
    drawFish(g, line.species, line.fishX, line.fishY, size,
      line.surge > 0 ? line.fishDir : -1, line.phase, 1, false);
  }

  // A fish breaks the surface in a silver arc now and then.
  const jumpCycle = (now % 11) / 11;
  if (jumpCycle < 0.09 && w.shadows.length) {
    const t = jumpCycle / 0.09;
    const jumper = w.shadows[3 % w.shadows.length];
    const jx = 620 + ((Math.floor(now / 11) * 197) % 480);
    const jy = VIEW.waterY - Math.sin(t * Math.PI) * 78;
    g.save();
    g.translate(jx, jy);
    g.rotate((t - 0.5) * 1.5);
    drawFish(g, jumper.species, 0, 0, 78, 1, now * 9, 0.97, false);
    g.restore();
    splashRings(g, jx, t, now);
    // Droplets flung off the arc.
    g.fillStyle = 'rgba(240,252,252,0.9)';
    for (let i = 0; i < 10; i++) {
      const a = hash(i * 7 + Math.floor(now / 11)) * Math.PI;
      const d = 14 + hash(i * 11) * 34 * t;
      g.beginPath();
      g.arc(jx + Math.cos(a) * d, VIEW.waterY - Math.sin(a) * d * 0.8, 1.8, 0, 7);
      g.fill();
    }
  }

  // Ripples: double ring with a foam-bright leading edge.
  for (const r of w.ripples) {
    if (r.delay > 0) continue;
    g.strokeStyle = `rgba(240,252,252,${Math.max(0, r.alpha)})`;
    g.lineWidth = 2.6;
    g.beginPath(); g.ellipse(r.x, VIEW.waterY + 2, r.r, r.r * 0.24, 0, 0, 7); g.stroke();
    g.strokeStyle = `rgba(240,252,252,${Math.max(0, r.alpha * 0.45)})`;
    g.lineWidth = 1.8;
    g.beginPath(); g.ellipse(r.x, VIEW.waterY + 2, r.r * 0.68, r.r * 0.16, 0, 0, 7); g.stroke();
  }
}

function drawStarfish(g, x, y, r, rot) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = '#e88a5a';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.48 : r;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.72;
    i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
  }
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,240,215,0.85)';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    g.beginPath(); g.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.36, 1.7, 0, 7); g.fill();
  }
  g.restore();
}

function splashRings(g, x, t, now) {
  g.strokeStyle = 'rgba(240,252,252,0.8)';
  g.lineWidth = 2.6;
  g.beginPath(); g.ellipse(x, VIEW.waterY + 2, 16 + t * 40, 4 + t * 9, 0, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(240,252,252,0.45)';
  g.beginPath(); g.ellipse(x, VIEW.waterY + 2, 9 + t * 24, 2.6 + t * 5.5, 0, 0, 7); g.stroke();
}

// Four-point sparkles orbiting a centre — rare-fish and catch magic.
function sparkleRing(g, cx, cy, radius, now, rgb) {
  for (let i = 0; i < 12; i++) {
    const a = now * 0.9 + (i / 12) * Math.PI * 2;
    const x = cx + Math.cos(a) * radius * (0.8 + hash(i * 3) * 0.35);
    const y = cy + Math.sin(a) * radius * 0.55;
    const s = 3.5 + Math.abs(Math.sin(now * 3.4 + i * 1.8)) * 6;
    g.fillStyle = `rgba(${rgb},${0.5 + Math.abs(Math.sin(now * 3.4 + i)) * 0.5})`;
    g.beginPath();
    g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y);
    g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y);
    g.quadraticCurveTo(x, y, x, y - s);
    g.fill();
  }
}

// ---- pier, angler, line -----------------------------------------------------

function rodTip(w, now) {
  const bend = w.state === 'charging' ? w.power * 48
    : w.state === 'fighting' && w.line ? 18 + w.line.tension * 60
    : w.state === 'bite' ? 28 : 8;
  return { x: VIEW.pierX + 122 - bend * 0.55, y: VIEW.waterY - 172 + bend, bend };
}

function woodPlank(g, x, y, wdt, hgt, tone, seed) {
  const grad = g.createLinearGradient(x, y, x, y + hgt);
  grad.addColorStop(0, mix(tone, '#ffffff', 0.13));
  grad.addColorStop(1, mix(tone, '#000000', 0.22));
  g.fillStyle = grad;
  g.fillRect(x, y, wdt, hgt);
  // Grain streaks and a knot or two.
  g.strokeStyle = 'rgba(60,38,18,0.35)';
  g.lineWidth = 1.1;
  for (let i = 0; i < 3; i++) {
    const gy = y + 2.5 + hash(seed * 7 + i) * (hgt - 5);
    g.beginPath();
    g.moveTo(x + 2, gy);
    g.bezierCurveTo(x + wdt * 0.3, gy + hash(seed + i) * 2 - 1,
      x + wdt * 0.7, gy + hash(seed * 3 + i) * 2 - 1, x + wdt - 2, gy);
    g.stroke();
  }
  if (hash(seed * 13) > 0.55) {
    const kx = x + wdt * (0.25 + hash(seed * 17) * 0.5);
    g.strokeStyle = 'rgba(60,38,18,0.55)';
    g.beginPath(); g.ellipse(kx, y + hgt / 2, 3.4, 2.2, 0, 0, 7); g.stroke();
    g.fillStyle = 'rgba(60,38,18,0.6)';
    g.beginPath(); g.arc(kx, y + hgt / 2, 1.2, 0, 7); g.fill();
  }
}

function paperLantern(g, x, y, r, lit, now, seed) {
  const sway = Math.sin(now * 1.6 + seed) * r * 0.14;
  const cx = x + sway;
  if (lit > 0.05) {
    const halo = g.createRadialGradient(cx, y, 2, cx, y, r * 4.6);
    halo.addColorStop(0, `rgba(255,220,140,${0.85 * lit})`);
    halo.addColorStop(0.4, `rgba(255,190,100,${0.32 * lit})`);
    halo.addColorStop(1, 'rgba(255,190,100,0)');
    g.fillStyle = halo;
    g.fillRect(cx - r * 4.8, y - r * 4.8, r * 9.6, r * 9.6);
  }
  const body = g.createRadialGradient(cx - r * 0.3, y - r * 0.35, r * 0.15, cx, y, r * 1.25);
  body.addColorStop(0, lit > 0.05 ? '#fff3cf' : '#efe8d2');
  body.addColorStop(0.7, lit > 0.05 ? '#ffdf9e' : '#ddd2b2');
  body.addColorStop(1, lit > 0.05 ? '#f0a858' : '#b8a888');
  g.fillStyle = body;
  g.beginPath(); g.ellipse(cx, y, r * 0.88, r, 0, 0, 7); g.fill();
  g.strokeStyle = lit > 0.05 ? 'rgba(165,92,32,0.65)' : 'rgba(100,86,60,0.6)';
  g.lineWidth = Math.max(1, r * 0.09);
  for (const t of [-0.62, -0.32, 0, 0.32, 0.62]) {
    g.beginPath();
    g.ellipse(cx, y, Math.max(1.6, r * 0.88 * Math.sqrt(1 - t * t)), r, 0, 0, 7);
    g.stroke();
  }
  g.fillStyle = '#33281e';
  g.fillRect(cx - r * 0.46, y - r - r * 0.22, r * 0.92, r * 0.26);
  g.fillRect(cx - r * 0.46, y + r - r * 0.04, r * 0.92, r * 0.26);
  // Tassel.
  g.strokeStyle = '#c94a38'; g.lineWidth = Math.max(1.4, r * 0.12); g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx, y + r + r * 0.22);
  g.quadraticCurveTo(cx + sway * 0.7, y + r * 1.55, cx + sway, y + r * 1.85);
  g.stroke();
  return cx;
}

function drawPierAndAngler(g, w, f, now) {
  const deckY = VIEW.waterY - 26;
  const dk = duskAmt(f);
  const lit = Math.max(dk, w.gear.includes('lantern') ? 0.85 : 0);

  // Pilings with rope wraps, cross braces, waterline algae and foam.
  for (const x of [34, 148, 262, 350]) {
    const post = g.createLinearGradient(x, 0, x + 19, 0);
    post.addColorStop(0, '#5a4230');
    post.addColorStop(0.5, '#463322');
    post.addColorStop(1, '#2c1f14');
    g.fillStyle = post;
    g.fillRect(x, deckY - 4, 19, 198);
    g.fillStyle = 'rgba(16,44,54,0.5)';
    g.fillRect(x, VIEW.waterY + 30, 19, 164);
    g.fillStyle = 'rgba(70,150,110,0.55)';
    g.fillRect(x, VIEW.waterY + 8, 19, 16);
    g.strokeStyle = '#c9b083'; g.lineWidth = 3;
    for (const wy of [deckY + 8, deckY + 15]) {
      g.beginPath(); g.moveTo(x - 1, wy); g.lineTo(x + 20, wy + 3); g.stroke();
    }
    g.strokeStyle = 'rgba(245,255,255,0.6)'; g.lineWidth = 2.2;
    g.beginPath();
    g.ellipse(x + 9, VIEW.waterY + 4 + Math.sin(now * 1.8 + x) * 1.6, 17, 3.6, 0, 0, 7);
    g.stroke();
  }
  g.strokeStyle = 'rgba(70,50,32,0.9)'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(53, deckY + 66); g.lineTo(148, deckY + 118); g.stroke();
  g.beginPath(); g.moveTo(281, deckY + 66); g.lineTo(350, deckY + 112); g.stroke();

  // Deck: individual grainy planks with gaps and nail heads.
  for (let x = 0, i = 0; x < 394; x += 36, i++) {
    woodPlank(g, x + 1, deckY, 33, 15, i % 2 ? '#7d5a36' : '#8a653c', i + 3);
    g.fillStyle = 'rgba(40,28,16,0.8)';
    g.beginPath(); g.arc(x + 7, deckY + 7, 1.5, 0, 7); g.fill();
    g.beginPath(); g.arc(x + 28, deckY + 7, 1.5, 0, 7); g.fill();
  }
  woodPlank(g, 0, deckY + 15, 394, 8, '#5f4429', 21);
  // Warm lantern light pooling on the deck boards.
  if (lit > 0.05) {
    const pool = g.createRadialGradient(210, deckY, 10, 210, deckY, 270);
    pool.addColorStop(0, `rgba(255,205,120,${0.30 * lit})`);
    pool.addColorStop(1, 'rgba(255,205,120,0)');
    g.fillStyle = pool;
    g.fillRect(0, deckY - 60, 420, 110);
  }

  // Props: stacked crates, a barrel, rope coil, bucket of the day's fish,
  // a draped net and a tackle box. Density is the point.
  drawCrate(g, 52, deckY - 42, 46, 42);
  drawCrate(g, 62, deckY - 76, 36, 34);
  drawBarrel(g, 116, deckY, 30, 44);
  g.strokeStyle = '#d3ba8a'; g.lineWidth = 4.4; g.lineCap = 'round';
  for (const [rx, ry, rr] of [[168, deckY - 4, 25], [168, deckY - 10, 18], [168, deckY - 15, 12]]) {
    g.beginPath(); g.ellipse(rx, ry, rr, rr * 0.3, 0, 0, 7); g.stroke();
  }
  // Bucket with fish tails poking out.
  g.fillStyle = '#b8503a';
  g.beginPath();
  g.moveTo(206, deckY - 30); g.lineTo(242, deckY - 30); g.lineTo(236, deckY); g.lineTo(212, deckY);
  g.closePath(); g.fill();
  g.fillStyle = '#8f3c2a'; g.fillRect(204, deckY - 34, 40, 6);
  g.strokeStyle = '#6e2c1e'; g.lineWidth = 2.4;
  g.beginPath(); g.arc(224, deckY - 34, 17, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
  for (const [tx, tilt] of [[216, -0.4], [230, 0.35]]) {
    g.save(); g.translate(tx, deckY - 32); g.rotate(tilt);
    g.fillStyle = '#7fa8bc';
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(-8, -15); g.quadraticCurveTo(0, -10, 8, -15);
    g.closePath(); g.fill();
    g.restore();
  }
  // Tackle box.
  g.fillStyle = '#3c6e5e';
  g.beginPath(); g.roundRect(252, deckY - 24, 42, 24, 4); g.fill();
  g.fillStyle = '#2c5246'; g.fillRect(252, deckY - 24, 42, 7);
  g.strokeStyle = '#c9a84c'; g.lineWidth = 2.6;
  g.beginPath(); g.arc(273, deckY - 24, 9, Math.PI, 7); g.stroke();
  g.fillStyle = '#c9a84c'; g.fillRect(268, deckY - 15, 10, 6);

  // Lantern posts with curved arms.
  for (const x of [86, 330]) {
    g.fillStyle = '#2e2620';
    g.fillRect(x - 3, deckY - 122, 7, 122);
    g.strokeStyle = '#2e2620'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, deckY - 120);
    g.quadraticCurveTo(x + 16, deckY - 130, x + 27, deckY - 124);
    g.stroke();
    g.strokeStyle = 'rgba(46,38,32,0.9)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + 27, deckY - 124); g.lineTo(x + 27, deckY - 116); g.stroke();
    paperLantern(g, x + 27, deckY - 100, 16, lit, now, x);
  }
  // Festoon string between the posts: sagging wire, small glowing bulbs.
  g.strokeStyle = 'rgba(40,32,26,0.85)'; g.lineWidth = 2;
  g.beginPath();
  g.moveTo(92, deckY - 126);
  g.quadraticCurveTo(212, deckY - 92, 336, deckY - 126);
  g.stroke();
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const bx = (1 - t) * (1 - t) * 92 + 2 * (1 - t) * t * 212 + t * t * 336;
    const by = (1 - t) * (1 - t) * (deckY - 126) + 2 * (1 - t) * t * (deckY - 92) + t * t * (deckY - 126);
    const sway = Math.sin(now * 1.9 + i * 1.3) * 2;
    g.strokeStyle = 'rgba(40,32,26,0.8)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + sway, by + 7); g.stroke();
    if (lit > 0.05) {
      const halo = g.createRadialGradient(bx + sway, by + 13, 1, bx + sway, by + 13, 26);
      halo.addColorStop(0, `rgba(255,222,150,${0.8 * lit})`);
      halo.addColorStop(1, 'rgba(255,222,150,0)');
      g.fillStyle = halo;
      g.fillRect(bx + sway - 27, by - 14, 54, 54);
    }
    g.fillStyle = lit > 0.05 ? '#ffe6ae' : '#e2dbc4';
    g.beginPath(); g.ellipse(bx + sway, by + 13, 5.4, 6.6, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(165,92,32,0.55)'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(bx + sway, by + 13, 2.8, 6.6, 0, 0, 7); g.stroke();
  }

  drawAngler(g, w, now, deckY);
}

function drawCrate(g, x, y, wdt, hgt) {
  woodPlank(g, x, y, wdt, hgt, '#97744a', x);
  g.strokeStyle = '#5f4729'; g.lineWidth = 3.4;
  g.strokeRect(x + 1.5, y + 1.5, wdt - 3, hgt - 3);
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(x + 2, y + 2); g.lineTo(x + wdt - 2, y + hgt - 2);
  g.moveTo(x + wdt - 2, y + 2); g.lineTo(x + 2, y + hgt - 2);
  g.stroke();
}

function drawBarrel(g, cx, baseY, wdt, hgt) {
  const grad = g.createLinearGradient(cx - wdt / 2, 0, cx + wdt / 2, 0);
  grad.addColorStop(0, '#6e4c2c');
  grad.addColorStop(0.45, '#96683e');
  grad.addColorStop(1, '#54381f');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(cx - wdt * 0.42, baseY);
  g.quadraticCurveTo(cx - wdt * 0.58, baseY - hgt / 2, cx - wdt * 0.42, baseY - hgt);
  g.lineTo(cx + wdt * 0.42, baseY - hgt);
  g.quadraticCurveTo(cx + wdt * 0.58, baseY - hgt / 2, cx + wdt * 0.42, baseY);
  g.closePath(); g.fill();
  g.strokeStyle = 'rgba(60,38,18,0.5)'; g.lineWidth = 1.4;
  for (const t of [-0.24, 0, 0.24]) {
    g.beginPath();
    g.moveTo(cx + wdt * t, baseY - hgt);
    g.quadraticCurveTo(cx + wdt * t * 1.5, baseY - hgt / 2, cx + wdt * t, baseY);
    g.stroke();
  }
  g.strokeStyle = '#3a3f46'; g.lineWidth = 3.4;
  for (const t of [0.16, 0.52, 0.86]) {
    const yy = baseY - hgt * t;
    const half = wdt * (0.44 + Math.sin(t * Math.PI) * 0.1);
    g.beginPath(); g.moveTo(cx - half, yy); g.quadraticCurveTo(cx, yy + 3, cx + half, yy); g.stroke();
  }
  g.fillStyle = '#a87c4c';
  g.beginPath(); g.ellipse(cx, baseY - hgt, wdt * 0.42, 4.6, 0, 0, 7); g.fill();
}

function drawAngler(g, w, now, deckY) {
  const x = VIEW.pierX - 4;
  const bob = Math.sin(now * 1.8) * 1.7;
  const lean = w.state === 'fighting' && w.line ? w.line.tension * 7
    : w.state === 'charging' ? -w.power * 5 : 0;
  const tip = rodTip(w, now);
  // Soft contact shadow on the boards.
  g.fillStyle = 'rgba(30,18,8,0.35)';
  g.beginPath(); g.ellipse(x + 4, deckY - 2, 34, 6, 0, 0, 7); g.fill();
  // Legs: trousers with cuffs, tall boots with highlights.
  g.strokeStyle = '#3a4c5e'; g.lineWidth = 12; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + lean * 0.4, deckY - 54 + bob); g.lineTo(x - 14, deckY - 12); g.stroke();
  g.beginPath(); g.moveTo(x + lean * 0.4, deckY - 54 + bob); g.lineTo(x + 18, deckY - 12); g.stroke();
  for (const bx of [x - 14, x + 18]) {
    g.fillStyle = '#26333f';
    g.beginPath(); g.roundRect(bx - 7, deckY - 22, 15, 20, 4); g.fill();
    g.fillRect(bx - 7, deckY - 7, 23, 7);
    g.fillStyle = 'rgba(255,255,255,0.20)';
    g.fillRect(bx - 5, deckY - 20, 3.4, 15);
  }
  // Coat: shaded body, collar, belt with buckle, buttons, pocket.
  const coat = g.createLinearGradient(x - 20, 0, x + 24, 0);
  coat.addColorStop(0, '#c9663f');
  coat.addColorStop(0.6, '#b85c38');
  coat.addColorStop(1, '#8f4429');
  g.fillStyle = coat;
  g.beginPath();
  g.moveTo(x - 18 + lean, deckY - 110 + bob);
  g.quadraticCurveTo(x + 4 + lean, deckY - 122 + bob, x + 21 + lean, deckY - 106 + bob);
  g.lineTo(x + 15, deckY - 44 + bob);
  g.quadraticCurveTo(x, deckY - 38 + bob, x - 15, deckY - 44 + bob);
  g.closePath(); g.fill();
  g.fillStyle = '#8f4429';
  g.beginPath();
  g.moveTo(x - 8 + lean, deckY - 112 + bob);
  g.lineTo(x + 12 + lean, deckY - 112 + bob);
  g.lineTo(x + 4 + lean, deckY - 96 + bob);
  g.closePath(); g.fill();
  g.fillStyle = '#6e3a22';
  g.fillRect(x - 16, deckY - 68 + bob, 33, 8);
  g.strokeStyle = '#e8c85a'; g.lineWidth = 2.2;
  g.strokeRect(x + 1, deckY - 67 + bob, 9, 6);
  g.fillStyle = '#5f3018';
  for (const by of [-92, -80]) {
    g.beginPath(); g.arc(x + 9 + lean * 0.7, deckY + by + bob, 2.2, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(95,48,24,0.8)'; g.lineWidth = 1.8;
  g.strokeRect(x - 13, deckY - 56 + bob, 11, 9);
  // Scarf: two fluttering tails.
  for (const [len, phase, width] of [[46, 0, 7.5], [34, 1.4, 6]]) {
    g.strokeStyle = phase ? '#d9b84a' : '#e8c85a';
    g.lineWidth = width; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + 3 + lean, deckY - 108 + bob);
    g.quadraticCurveTo(
      x - len * 0.55 + lean, deckY - 102 + Math.sin(now * 3.4 + phase) * 6,
      x - len + lean, deckY - 84 + Math.sin(now * 3.4 + phase + 1) * 8);
    g.stroke();
  }
  g.fillStyle = '#d9b84a';
  g.beginPath(); g.arc(x + 4 + lean, deckY - 107 + bob, 6.4, 0, 7); g.fill();
  // Head in profile: nose, ear, smiling eye, beard shadow.
  const hx = x + 6 + lean, hy = deckY - 124 + bob;
  g.fillStyle = '#eebd94';
  g.beginPath(); g.arc(hx, hy, 13.5, 0, 7); g.fill();
  g.beginPath();
  g.moveTo(hx + 11, hy - 2); g.lineTo(hx + 17, hy + 2); g.lineTo(hx + 11, hy + 5);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(190,120,80,0.55)';
  g.beginPath(); g.ellipse(hx + 3, hy + 8, 9, 6.5, 0.3, 0, Math.PI); g.fill();
  g.fillStyle = '#22303c';
  g.beginPath(); g.arc(hx + 7, hy - 3, 2, 0, 7); g.fill();
  g.strokeStyle = 'rgba(120,70,40,0.8)'; g.lineWidth = 1.8;
  g.beginPath(); g.arc(hx + 9, hy + 5, 4.4, 0.3, 1.7); g.stroke();
  g.fillStyle = '#e0a878';
  g.beginPath(); g.arc(hx - 4, hy + 1, 3.4, 0, 7); g.fill();
  // Wide hat with band and a feather.
  g.fillStyle = '#e8d8a4';
  g.beginPath(); g.ellipse(hx + 1, hy - 9, 29, 7.4, -0.07, 0, 7); g.fill();
  g.fillStyle = '#dcc78e';
  g.beginPath(); g.ellipse(hx - 1, hy - 16, 16, 11, 0, Math.PI, 7); g.fill();
  g.fillStyle = '#b85c38';
  g.fillRect(hx - 16, hy - 13, 31, 5.4);
  g.strokeStyle = '#4a9a86'; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(hx - 13, hy - 15);
  g.quadraticCurveTo(hx - 24, hy - 26, hx - 30, hy - 24 + Math.sin(now * 2.6) * 2);
  g.stroke();
  // Arms to the rod grip, sleeves shaded, hands on the cork.
  const gripX = x + 36 + lean, gripY = deckY - 90 + bob;
  g.strokeStyle = '#a34f30'; g.lineWidth = 11;
  g.beginPath();
  g.moveTo(x + 13 + lean, deckY - 102 + bob);
  g.quadraticCurveTo(x + 32 + lean, deckY - 97 + bob, gripX, gripY);
  g.stroke();
  g.strokeStyle = '#8f4429';
  g.beginPath();
  g.moveTo(x + 9 + lean, deckY - 93 + bob);
  g.quadraticCurveTo(x + 26 + lean, deckY - 79 + bob, gripX - 9, gripY + 10);
  g.stroke();
  // Rod: cork handle, reel with bail and handle knob, guides, tapered blank.
  g.strokeStyle = '#c9a06a'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(gripX - 20, gripY + 15); g.lineTo(gripX + 4, gripY - 3); g.stroke();
  g.fillStyle = '#33414f';
  g.beginPath(); g.arc(gripX + 5, gripY + 12, 8.4, 0, 7); g.fill();
  g.fillStyle = '#c9a84c';
  g.beginPath(); g.arc(gripX + 5, gripY + 12, 5.6, 0, 7); g.fill();
  g.strokeStyle = '#7a6224'; g.lineWidth = 2;
  g.beginPath(); g.arc(gripX + 5, gripY + 12, 8.4, -0.6, 1.9); g.stroke();
  const crank = now * (w.state === 'fighting' && w.line?.reeling ? 9 : 0.6);
  g.beginPath();
  g.moveTo(gripX + 5, gripY + 12);
  g.lineTo(gripX + 5 + Math.cos(crank) * 10, gripY + 12 + Math.sin(crank) * 10);
  g.stroke();
  g.fillStyle = '#8a5a3a';
  g.beginPath(); g.arc(gripX + 5 + Math.cos(crank) * 11, gripY + 12 + Math.sin(crank) * 11, 3, 0, 7); g.fill();
  const blank = g.createLinearGradient(gripX, gripY, tip.x, tip.y);
  blank.addColorStop(0, '#5a4230');
  blank.addColorStop(1, '#2e2620');
  g.strokeStyle = blank; g.lineWidth = 4.8; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(gripX - 4, gripY + 3);
  g.quadraticCurveTo(gripX + 66, gripY - 54, tip.x, tip.y);
  g.stroke();
  g.strokeStyle = 'rgba(255,230,190,0.5)'; g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(gripX + 30, gripY - 28);
  g.quadraticCurveTo(gripX + 80, gripY - 58, tip.x, tip.y);
  g.stroke();
  // Line guides along the blank.
  g.strokeStyle = '#c9a84c'; g.lineWidth = 1.7;
  for (const t of [0.3, 0.55, 0.8]) {
    const gx = (1 - t) * (1 - t) * (gripX - 4) + 2 * (1 - t) * t * (gripX + 66) + t * t * tip.x;
    const gy = (1 - t) * (1 - t) * (gripY + 3) + 2 * (1 - t) * t * (gripY - 54) + t * t * tip.y;
    g.beginPath(); g.arc(gx, gy + 3.4, 3 - t * 1.2, 0, 7); g.stroke();
  }
  g.fillStyle = '#eebd94';
  g.beginPath(); g.arc(gripX, gripY, 6.2, 0, 7); g.fill();
  g.beginPath(); g.arc(gripX - 9, gripY + 10, 5.6, 0, 7); g.fill();
}

// Cast trail kept render-side: recent bobber positions while airborne.
const castTrail = [];
function drawLineAndBobber(g, w, now) {
  const tip = rodTip(w, now);
  if (w.bobber && ['casting', 'waiting', 'bite'].includes(w.state)) {
    const b = w.bobber;
    const by = b.landed ? VIEW.waterY + (b.dip || 0) : b.y;
    if (!b.landed) {
      castTrail.push({ x: b.x, y: by, t: now });
      while (castTrail.length && now - castTrail[0].t > 0.42) castTrail.shift();
      for (const p of castTrail) {
        const age = (now - p.t) / 0.42;
        g.fillStyle = `rgba(255,240,200,${0.5 * (1 - age)})`;
        g.beginPath(); g.arc(p.x, p.y, 3.4 * (1 - age) + 0.8, 0, 7); g.fill();
      }
    } else castTrail.length = 0;
    g.strokeStyle = 'rgba(245,250,250,0.9)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    g.quadraticCurveTo((tip.x + b.x) / 2, Math.min(tip.y, by) - (b.landed ? 30 : 10), b.x, by);
    g.stroke();
    // Bobber: glossy red-over-white with a flag, bobbing on the swell.
    const swell = b.landed ? Math.sin(now * 2.4 + b.x) * 2.2 : 0;
    g.save(); g.translate(b.x, by + swell);
    g.rotate(b.landed ? Math.sin(now * 2.4 + b.x) * 0.14 : 0.4);
    const bobGrad = g.createRadialGradient(-3, -4, 1, 0, 0, 10);
    bobGrad.addColorStop(0, '#ffffff');
    bobGrad.addColorStop(1, '#cfd8d2');
    g.fillStyle = bobGrad;
    g.beginPath(); g.arc(0, 0, 9.4, 0, 7); g.fill();
    const redGrad = g.createRadialGradient(-3, -6, 1, 0, -2, 11);
    redGrad.addColorStop(0, '#ff8a6a');
    redGrad.addColorStop(1, '#c93a2a');
    g.fillStyle = redGrad;
    g.beginPath(); g.arc(0, 0, 9.4, Math.PI, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.ellipse(-3.4, -5.4, 2.6, 1.7, -0.6, 0, 7); g.fill();
    g.strokeStyle = '#7a2a20'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(0, -23); g.stroke();
    g.fillStyle = '#ffd76a';
    const flagWave = Math.sin(now * 6) * 1.6;
    g.beginPath();
    g.moveTo(0, -23); g.lineTo(12, -19 + flagWave); g.lineTo(0, -15);
    g.closePath(); g.fill();
    g.restore();
    if (b.landed) splashRings(g, b.x, 0.35 + Math.sin(now * 2.4) * 0.08, now);
    if (w.state === 'bite') {
      // Starburst + exclamation: the strike window, unmissable.
      const pop = 1 + Math.sin(now * 16) * 0.13;
      g.save(); g.translate(b.x, by - 56); g.scale(pop, pop);
      g.fillStyle = 'rgba(255,199,95,0.92)';
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + now * 1.2;
        const r = i % 2 ? 17 : 27;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.closePath(); g.fill();
      g.fillStyle = '#7a2a10';
      g.font = `900 36px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('!', 0, 13);
      g.restore();
      splashRings(g, b.x, 0.8, now);
    }
  }
  if (w.state === 'fighting' && w.line) {
    const line = w.line;
    const taut = line.tension;
    // Line colour tells the tension story before the meter does.
    g.strokeStyle = taut > 0.82 ? 'rgba(255,110,80,0.98)'
      : taut > 0.6 ? 'rgba(255,205,130,0.95)' : 'rgba(245,250,250,0.92)';
    g.lineWidth = 1.7 + taut * 1.6;
    if (taut > 0.82) {
      g.shadowColor = 'rgba(255,90,60,0.8)';
      g.shadowBlur = 7;
    }
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    const midX = (tip.x + line.fishX) / 2;
    const sag = (1 - taut) * 96;
    const entryY = Math.min(line.fishY, VIEW.waterY + 4);
    g.quadraticCurveTo(midX, Math.min(tip.y + sag, VIEW.waterY - 4), line.fishX, entryY);
    g.stroke();
    g.shadowBlur = 0;
    splashRings(g, line.fishX, 0.45 + taut * 0.3, now);
    g.strokeStyle = 'rgba(230,248,250,0.6)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(line.fishX, entryY);
    g.quadraticCurveTo(line.fishX + 28, (VIEW.waterY + line.fishY) / 2, line.fishX + 46, line.fishY - 5);
    g.stroke();
  }
  if (w.state === 'idle' || w.state === 'charging') {
    const sway = Math.sin(now * 2.1) * 7;
    g.strokeStyle = 'rgba(245,250,250,0.85)';
    g.lineWidth = 1.7;
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    g.quadraticCurveTo(tip.x + sway * 0.4, tip.y + 32, tip.x + sway, tip.y + 54);
    g.stroke();
    // The lure itself, drawn to match what is tied on.
    g.save(); g.translate(tip.x + sway, tip.y + 60); g.rotate(sway * 0.03);
    if (w.lure === 'glow') {
      const halo = g.createRadialGradient(0, 0, 1, 0, 0, 26);
      halo.addColorStop(0, 'rgba(255,240,170,0.9)');
      halo.addColorStop(1, 'rgba(255,240,170,0)');
      g.fillStyle = halo;
      g.fillRect(-28, -28, 56, 56);
      g.fillStyle = '#ffe98a';
      g.beginPath(); g.ellipse(0, 0, 5, 8.4, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,240,0.75)';
      for (const dir of [-1, 1]) {
        g.beginPath();
        g.ellipse(dir * 8, -4 + Math.sin(now * 14) * 1.6, 7, 3, dir * 0.5, 0, 7);
        g.fill();
      }
    } else if (w.lure === 'shrimp') {
      g.strokeStyle = '#f09a7a'; g.lineWidth = 4.6; g.lineCap = 'round';
      g.beginPath(); g.arc(0, 0, 7, -0.4, 3.6); g.stroke();
      g.strokeStyle = 'rgba(190,90,60,0.8)'; g.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const a = i * 0.9;
        g.beginPath();
        g.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
        g.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
        g.stroke();
      }
    } else {
      g.strokeStyle = '#c96a7a'; g.lineWidth = 4.6; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-2, -8);
      g.quadraticCurveTo(6, -2, -2, 3);
      g.quadraticCurveTo(-8, 7, -1, 11);
      g.stroke();
    }
    g.restore();
  }
}

function drawParticles(g, w) {
  for (const p of w.particles) {
    const a = Math.min(1, p.life * 2.2);
    g.fillStyle = `rgba(238,250,252,${a * 0.92})`;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.beginPath(); g.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.38, 0, 7); g.fill();
  }
}

// Foreground framing: oversized hanging lanterns and a rope-wrapped
// post at the edges, slightly soft and dark, for depth.
function drawForegroundFrame(g, w, f, now) {
  const lit = Math.max(duskAmt(f), w.gear.includes('lantern') ? 0.85 : 0);
  // Top-left hanging lantern on a cord from out of frame.
  g.strokeStyle = 'rgba(30,24,18,0.9)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(58, -6); g.lineTo(58 + Math.sin(now * 1.3) * 4, 44); g.stroke();
  paperLantern(g, 58 + Math.sin(now * 1.3) * 4, 84, 34, lit, now, 9);
  // Top-right pair, smaller, farther.
  g.beginPath(); g.moveTo(1218, -6); g.lineTo(1218 + Math.sin(now * 1.5 + 2) * 3, 34); g.stroke();
  paperLantern(g, 1218 + Math.sin(now * 1.5 + 2) * 3, 66, 27, lit, now, 14);
  g.beginPath(); g.moveTo(1148, -6); g.lineTo(1148 + Math.sin(now * 1.4 + 4) * 3, 22); g.stroke();
  paperLantern(g, 1148 + Math.sin(now * 1.4 + 4) * 3, 48, 20, lit * 0.9, now, 19);
  // Bottom-right foreground post with rope and a gaff hook, cropped.
  g.fillStyle = '#2c2016';
  g.fillRect(1246, 470, 40, 260);
  g.fillStyle = 'rgba(255,220,170,0.14)';
  g.fillRect(1246, 470, 7, 260);
  g.strokeStyle = '#a8906044'; g.lineWidth = 5;
  for (const yy of [520, 534, 548]) {
    g.strokeStyle = 'rgba(180,152,104,0.85)';
    g.beginPath(); g.moveTo(1244, yy); g.lineTo(1288, yy + 6); g.stroke();
  }
  g.strokeStyle = '#8a929c'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(1252, 560); g.lineTo(1252, 640);
  g.quadraticCurveTo(1252, 664, 1272, 660);
  g.stroke();
  // Bottom-left cropped crate corner.
  drawCrate(g, -26, 656, 92, 76);
}

// ---- HUD and panels ---------------------------------------------------------

function glassPanel(g, x, y, wdt, hgt, alpha = 0.80) {
  g.fillStyle = `rgba(9,28,42,${alpha})`;
  g.beginPath(); g.roundRect(x, y, wdt, hgt, 15); g.fill();
  g.strokeStyle = 'rgba(255,217,138,0.55)';
  g.lineWidth = 1.7; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.13)';
  g.lineWidth = 1;
  g.beginPath(); g.roundRect(x + 3, y + 3, wdt - 6, hgt - 6, 12); g.stroke();
}

function creamPanel(g, x, y, wdt, hgt) {
  g.save();
  g.shadowColor = 'rgba(4,12,24,0.5)';
  g.shadowBlur = 26; g.shadowOffsetY = 8;
  const grad = g.createLinearGradient(x, y, x, y + hgt);
  grad.addColorStop(0, '#fff8e2');
  grad.addColorStop(1, '#f3e2b8');
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(x, y, wdt, hgt, 20); g.fill();
  g.restore();
  g.strokeStyle = '#a87c4c'; g.lineWidth = 2.4;
  g.beginPath(); g.roundRect(x + 1, y + 1, wdt - 2, hgt - 2, 19); g.stroke();
  g.strokeStyle = 'rgba(168,124,76,0.45)'; g.lineWidth = 1.3;
  g.setLineDash([6, 5]);
  g.beginPath(); g.roundRect(x + 9, y + 9, wdt - 18, hgt - 18, 14); g.stroke();
  g.setLineDash([]);
}

function coinIcon(g, x, y, r) {
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
  grad.addColorStop(0, '#ffeeb0');
  grad.addColorStop(0.7, '#f2c14e');
  grad.addColorStop(1, '#c98f26');
  g.fillStyle = grad;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = '#9a6c1a'; g.lineWidth = 1.6;
  g.beginPath(); g.arc(x, y, r - 1, 0, 7); g.stroke();
  g.fillStyle = '#9a6c1a';
  g.font = `800 ${r * 1.15}px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('c', x, y + r * 0.42);
  g.textAlign = 'left';
}

function drawHud(g, w, now) {
  if (w.state === 'title') return;
  glassPanel(g, 16, 14, 1248, 58);
  g.textAlign = 'left';
  g.fillStyle = '#ffd98a';
  g.font = `700 26px ${SERIF}`;
  g.fillText('Lantern Tide', 34, 53);
  g.fillStyle = '#eaf4f2';
  g.font = `600 21px ${FONT}`;
  g.fillText(`Day ${w.day} · ${clockLabel(w)} ${phaseLabel(w)}`, 234, 52);
  // Day arc: sun travelling to a lantern moon.
  const ax = 524, aw = 216;
  g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.arc(ax + aw / 2, 62, aw / 2, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
  const f = dayFraction(w);
  const ang = Math.PI * (1.08 + f * 0.84);
  const sx = ax + aw / 2 + Math.cos(ang) * aw / 2;
  const sy = 62 + Math.sin(ang) * aw / 2;
  const sunGrad = g.createRadialGradient(sx, sy, 1, sx, sy, 13);
  sunGrad.addColorStop(0, '#fff3cf');
  sunGrad.addColorStop(1, 'rgba(255,176,102,0)');
  g.fillStyle = sunGrad;
  g.beginPath(); g.arc(sx, sy, 13, 0, 7); g.fill();
  g.fillStyle = f > 0.86 ? '#f4ecff' : '#ffd76a';
  g.beginPath(); g.arc(sx, sy, 5.4, 0, 7); g.fill();
  g.fillStyle = '#cfe3d8';
  g.font = `600 19px ${FONT}`;
  g.fillText(w.weather === 'shower' ? '☂ Soft shower' : w.weather === 'breeze' ? '≋ Breeze' : '☀ Calm', 764, 52);
  coinIcon(g, 958, 43, 12);
  g.fillStyle = '#ffd76a';
  g.font = `800 23px ${FONT}`;
  g.fillText(`${w.coins}`, 978, 52);
  // Creel: little fish icons fill as the day's catch grows.
  const cap = creelCap(w);
  g.fillStyle = w.creel.length >= cap ? '#ff9a7a' : '#a8e6c3';
  g.font = `800 21px ${FONT}`;
  g.textAlign = 'right';
  g.fillText(`Creel ${w.creel.length}/${cap} · ${creelValue(w)}c`, 1246, 52);
  g.textAlign = 'left';
  for (let i = 0; i < Math.min(cap, 14); i++) {
    const fx = 1086 + i * 11.4;
    g.fillStyle = i < w.creel.length ? '#8fd8a8' : 'rgba(255,255,255,0.20)';
    g.beginPath(); g.ellipse(fx, 63, 4.6, 2.4, 0, 0, 7); g.fill();
    g.beginPath();
    g.moveTo(fx - 4, 63); g.lineTo(fx - 7.4, 60.4); g.lineTo(fx - 7.4, 65.6);
    g.closePath(); g.fill();
  }

  // Spot tabs.
  SPOTS.forEach((s, i) => {
    const x = 16 + i * 198, y = 82;
    const active = i === w.spotIndex;
    if (active) {
      const grad = g.createLinearGradient(x, y, x, y + 42);
      grad.addColorStop(0, '#ffd98a');
      grad.addColorStop(1, '#f0a858');
      g.fillStyle = grad;
    } else g.fillStyle = 'rgba(9,28,42,0.74)';
    g.beginPath(); g.roundRect(x, y, 188, 42, 12); g.fill();
    g.strokeStyle = 'rgba(255,217,138,0.55)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = active ? '#3a2a12' : '#eaf4f2';
    g.font = `700 18px ${FONT}`;
    g.fillText(`${s.key}  ${s.name}`, x + 15, y + 28);
    buttons.push({ id: `spot:${i}`, x, y, w: 188, h: 42 });
  });

  // Lure selector with a tiny lure glyph.
  const lure = LURES.find((l) => l.id === w.lure);
  glassPanel(g, 1006, 82, 258, 42, 0.74);
  g.fillStyle = w.lure === 'glow' ? '#ffe98a' : w.lure === 'shrimp' ? '#f09a7a' : '#e88a9a';
  g.beginPath(); g.ellipse(1030, 103, 5, 8, 0.4, 0, 7); g.fill();
  g.fillStyle = '#eaf4f2';
  g.font = `600 17px ${FONT}`;
  g.fillText(`Lure: ${lure.name}  (Q)`, 1044, 109);
  buttons.push({ id: 'lure-cycle', x: 1006, y: 82, w: 258, h: 42 });

  // Message banner.
  if (w.message && w.time < w.messageUntil && w.state !== 'ledger') {
    g.font = `700 21px ${FONT}`;
    const width = g.measureText(w.message).width + 52;
    glassPanel(g, (VIEW.w - width) / 2, 134, width, 44, 0.82);
    g.fillStyle = '#fdf6e0';
    g.textAlign = 'center';
    g.fillText(w.message, VIEW.w / 2, 163);
    g.textAlign = 'left';
  }

  // Context prompt, bottom centre.
  const prompt = {
    idle: 'Hold mouse / SPACE to charge a cast · B ledger & shop · 1-3 spots',
    charging: 'Release in the golden band for a sweet cast…',
    casting: '',
    waiting: 'Watch the bobber… strike only when it plunges!',
    bite: 'NOW! Click / SPACE to strike!',
    fighting: w.line?.surge > 0 ? 'It surges — let go of the reel!' : 'Hold to reel it in!',
    caught: 'Click / SPACE to keep fishing',
  }[w.state];
  if (prompt) {
    g.font = `700 22px ${FONT}`;
    const width = g.measureText(prompt).width + 52;
    const hot = w.state === 'bite';
    if (hot) {
      const grad = g.createLinearGradient(0, 662, 0, 708);
      grad.addColorStop(0, '#ffd98a');
      grad.addColorStop(1, '#f08a4a');
      g.fillStyle = grad;
      g.beginPath(); g.roundRect((VIEW.w - width) / 2, 662, width, 46, 14); g.fill();
      g.fillStyle = '#5a2a08';
    } else {
      glassPanel(g, (VIEW.w - width) / 2, 662, width, 46, 0.74);
      g.fillStyle = '#eaf4f2';
    }
    g.textAlign = 'center';
    g.fillText(prompt, VIEW.w / 2, 692);
    g.textAlign = 'left';
  }

  if (w.state === 'charging') drawPowerMeter(g, w);
  if (w.state === 'fighting' && w.line) drawFightMeters(g, w, now);
}

function meterTrack(g, x, y, width, height) {
  g.fillStyle = 'rgba(6,20,32,0.72)';
  g.beginPath(); g.roundRect(x, y, width, height, height / 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.20)'; g.lineWidth = 1.2; g.stroke();
}

function drawPowerMeter(g, w) {
  const x = 440, y = 598, width = 400;
  glassPanel(g, x - 18, y - 38, width + 36, 72, 0.84);
  g.fillStyle = '#ffd98a';
  g.font = `800 16px ${FONT}`;
  g.fillText('CAST POWER', x, y - 14);
  meterTrack(g, x, y, width, 19);
  g.fillStyle = 'rgba(255,199,95,0.5)';
  g.fillRect(x + width * 0.55, y + 2, width * 0.37, 15);
  g.fillStyle = '#ffe9a8';
  g.font = `800 12px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('SWEET', x + width * 0.735, y + 14);
  g.textAlign = 'left';
  const grad = g.createLinearGradient(x, 0, x + width, 0);
  grad.addColorStop(0, '#6fd8a8'); grad.addColorStop(0.7, '#ffd76a'); grad.addColorStop(1, '#e86a5a');
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(x + 2, y + 2, Math.max(15, (width - 4) * w.power), 15, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.roundRect(x + 2, y + 3, Math.max(15, (width - 4) * w.power), 5, 3); g.fill();
}

function drawFightMeters(g, w, now) {
  const line = w.line;
  const x = 388, y = 580, width = 504;
  glassPanel(g, x - 20, y - 44, width + 40, 112, 0.87);
  // Species chip with rarity dot.
  g.fillStyle = RARITY_COLOR[line.species.rarity];
  g.beginPath(); g.arc(x + 8, y - 24, 6, 0, 7); g.fill();
  g.font = `800 21px ${FONT}`;
  g.fillText(`${line.species.name} · ${line.weight.toFixed(2)} kg`, x + 22, y - 17);
  g.textAlign = 'right';
  g.fillStyle = line.surge > 0 ? '#ff9a7a' : '#a8e6c3';
  g.font = `800 18px ${FONT}`;
  g.fillText(line.surge > 0 ? '⚡ SURGING!' : 'tiring…', x + width, y - 17);
  g.textAlign = 'left';
  g.fillStyle = '#eaf4f2'; g.font = `700 15px ${FONT}`;
  g.fillText('LINE TENSION', x, y + 10);
  meterTrack(g, x, y + 16, width, 18);
  const tGrad = g.createLinearGradient(x, 0, x + width, 0);
  tGrad.addColorStop(0, '#6fd89a'); tGrad.addColorStop(0.62, '#ffd76a'); tGrad.addColorStop(0.86, '#e86a5a');
  g.fillStyle = tGrad;
  g.beginPath(); g.roundRect(x + 2, y + 18, Math.max(14, (width - 4) * Math.min(1, line.tension)), 14, 7); g.fill();
  // Snap zone hatch.
  g.strokeStyle = 'rgba(255,90,60,0.75)'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const hx = x + width * 0.86 + i * width * 0.028;
    g.beginPath(); g.moveTo(hx, y + 32); g.lineTo(hx + 7, y + 18); g.stroke();
  }
  if (line.tension > 0.82 && Math.sin(now * 16) > 0) {
    g.strokeStyle = '#ff6a4a'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(x, y + 16, width, 18, 9); g.stroke();
  }
  g.fillStyle = '#eaf4f2';
  g.fillText('DISTANCE', x, y + 56);
  meterTrack(g, x + 98, y + 42, width - 98, 14);
  const near = 1 - Math.min(1, line.distance / 700);
  const dGrad = g.createLinearGradient(x + 98, 0, x + width, 0);
  dGrad.addColorStop(0, '#4a9ad8'); dGrad.addColorStop(1, '#8fe0f0');
  g.fillStyle = dGrad;
  g.beginPath(); g.roundRect(x + 100, y + 44, Math.max(10, (width - 102) * near), 10, 5); g.fill();
  // Little pier flag at the end of the distance track.
  g.fillStyle = '#ffd76a';
  g.beginPath();
  g.moveTo(x + width - 2, y + 34); g.lineTo(x + width + 10, y + 38); g.lineTo(x + width - 2, y + 42);
  g.closePath(); g.fill();
}

function drawTitle(g, w, now) {
  g.fillStyle = 'rgba(8,20,38,0.34)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  g.textAlign = 'center';
  // Gradient gold title with a deep outline and a lantern dot on the i.
  g.font = `700 104px ${SERIF}`;
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(58,32,10,0.92)';
  g.lineWidth = 13;
  g.strokeText('Lantern Tide', VIEW.w / 2, 200);
  const titleGrad = g.createLinearGradient(0, 116, 0, 204);
  titleGrad.addColorStop(0, '#fff3cf');
  titleGrad.addColorStop(0.55, '#ffd98a');
  titleGrad.addColorStop(1, '#f0a858');
  g.fillStyle = titleGrad;
  g.fillText('Lantern Tide', VIEW.w / 2, 200);
  paperLantern(g, VIEW.w / 2 + 282, 116, 17, 1, now, 31);
  paperLantern(g, VIEW.w / 2 - 290, 126, 13, 1, now, 37);
  g.fillStyle = '#fdf6e0';
  g.font = `italic 600 27px ${SERIF}`;
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 8;
  g.fillText('one harbor day · three spots · twelve species · a creel to fill', VIEW.w / 2, 246);
  g.shadowBlur = 0;

  creamPanel(g, 330, 282, 620, 258);
  g.fillStyle = INK;
  g.font = `600 21px ${FONT}`;
  const lines = [
    'Hold mouse / SPACE — charge the cast, release to throw',
    'Watch the bobber — strike the instant it plunges',
    'Hold to reel, ease off when the fish surges',
    'Keys 1-3 change spot · Q changes lure · B opens the ledger',
    'Sell the day\'s catch, buy gear, chase the dusk rares',
  ];
  lines.forEach((line, i) => g.fillText(line, VIEW.w / 2, 334 + i * 40));
  // Divider with a fish.
  g.strokeStyle = 'rgba(168,124,76,0.6)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(420, 306); g.lineTo(596, 306); g.stroke();
  g.beginPath(); g.moveTo(684, 306); g.lineTo(860, 306); g.stroke();
  g.fillStyle = '#b85c38';
  g.beginPath(); g.ellipse(640, 306, 17, 7, 0, 0, 7); g.fill();
  g.beginPath();
  g.moveTo(624, 306); g.lineTo(612, 298); g.lineTo(612, 314);
  g.closePath(); g.fill();

  const pulse = 0.78 + Math.sin(now * 3.4) * 0.22;
  g.font = `800 31px ${FONT}`;
  g.strokeStyle = 'rgba(58,32,10,0.85)'; g.lineWidth = 6;
  g.strokeText('Click or press SPACE to start the day', VIEW.w / 2, 612);
  g.fillStyle = `rgba(255,217,138,${pulse})`;
  g.fillText('Click or press SPACE to start the day', VIEW.w / 2, 612);
  g.textAlign = 'left';
}

function drawCatchCard(g, w, now) {
  const c = w.lastCatch;
  if (!c) return;
  const x = 382, y = 156, width = 516, height = 348;
  creamPanel(g, x, y, width, height);
  g.textAlign = 'center';
  // Rarity ribbon.
  const ribbon = RARITY_COLOR[c.species.rarity];
  g.fillStyle = ribbon;
  g.beginPath(); g.roundRect(VIEW.w / 2 - 104, y + 24, 208, 34, 17); g.fill();
  g.fillStyle = '#1c2c38';
  g.font = `800 18px ${FONT}`;
  g.fillText(`★ ${c.species.rarity.toUpperCase()} CATCH ★`, VIEW.w / 2, y + 47);
  g.fillStyle = INK;
  g.font = `700 46px ${SERIF}`;
  g.fillText(c.species.name, VIEW.w / 2, y + 108);
  // Sunburst behind the leaping fish.
  g.save();
  g.translate(VIEW.w / 2, y + 196);
  g.rotate(now * 0.25);
  for (let i = 0; i < 12; i++) {
    g.rotate(Math.PI / 6);
    g.fillStyle = i % 2 ? 'rgba(255,205,110,0.30)' : 'rgba(255,205,110,0.13)';
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(118, -13); g.lineTo(118, 13);
    g.closePath(); g.fill();
  }
  g.restore();
  splashRings(g, VIEW.w / 2, 0.9, now);
  g.strokeStyle = 'rgba(90,160,180,0.75)'; g.lineWidth = 3;
  g.beginPath(); g.ellipse(VIEW.w / 2, y + 252, 132, 20, 0, 0, 7); g.stroke();
  g.beginPath(); g.ellipse(VIEW.w / 2, y + 252, 84, 13, 0, 0, 7); g.stroke();
  // The fish flops: rock and squash on a spring.
  const flop = Math.sin(now * 7.5) * 0.16 * Math.max(0.25, w.flash * 2);
  g.save();
  g.translate(VIEW.w / 2, y + 196);
  g.rotate(flop);
  g.scale(1, 1 - Math.abs(Math.sin(now * 7.5)) * 0.08);
  drawFish(g, c.species, 0, 0, fishPixels(c.species, c.weight) * 1.36, 1, now * 8, 1, false);
  g.restore();
  sparkleRing(g, VIEW.w / 2, y + 196, 128, now, '240,180,80');
  // Weight and worth, with a coin.
  g.fillStyle = INK;
  g.font = `700 27px ${FONT}`;
  const worth = `${c.weight.toFixed(2)} kg · worth ${c.value} coins`;
  g.fillText(worth, VIEW.w / 2 + 14, y + 296);
  coinIcon(g, VIEW.w / 2 - g.measureText(worth).width / 2 - 8, y + 287, 13);
  g.textAlign = 'center';
  g.fillStyle = '#3c7a54';
  g.font = `700 21px ${FONT}`;
  g.fillText(`Creel ${w.creel.length}/${creelCap(w)} · day's catch worth ${creelValue(w)} coins`, VIEW.w / 2, y + 328);
  g.textAlign = 'left';
}

function drawLedger(g, w, now) {
  g.fillStyle = 'rgba(6,16,30,0.58)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 184, y = 86, width = 912, height = 552;
  creamPanel(g, x, y, width, height);
  g.fillStyle = INK;
  g.font = `700 40px ${SERIF}`;
  g.fillText('The Day\'s Ledger', x + 38, y + 60);
  coinIcon(g, x + width - 196, y + 47, 14);
  g.textAlign = 'right';
  g.fillStyle = '#9a6c1a';
  g.font = `800 27px ${FONT}`;
  g.fillText(`${w.coins} coins`, x + width - 38, y + 57);
  g.textAlign = 'left';

  for (const [id, label, tx] of [['catch', `Today's Catch (${w.creel.length})`, x + 38], ['shop', 'Harbor Shop', x + 336]]) {
    const active = w.ledgerTab === id;
    if (active) {
      const grad = g.createLinearGradient(tx, y + 78, tx, y + 122);
      grad.addColorStop(0, '#ffd98a');
      grad.addColorStop(1, '#f0a858');
      g.fillStyle = grad;
    } else g.fillStyle = 'rgba(120,96,64,0.18)';
    g.beginPath(); g.roundRect(tx, y + 78, 278, 44, 12); g.fill();
    g.strokeStyle = 'rgba(168,124,76,0.65)'; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = active ? '#3a2a12' : '#6e5a40';
    g.font = `700 20px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(label, tx + 139, y + 107);
    g.textAlign = 'left';
    buttons.push({ id: `tab:${id}`, x: tx, y: y + 78, w: 278, h: 44 });
  }
  g.fillStyle = 'rgba(120,96,64,0.18)';
  g.beginPath(); g.roundRect(x + width - 202, y + 78, 164, 44, 12); g.fill();
  g.strokeStyle = 'rgba(168,124,76,0.65)'; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = '#6e5a40'; g.font = `700 20px ${FONT}`; g.textAlign = 'center';
  g.fillText('Back (B)', x + width - 120, y + 107);
  g.textAlign = 'left';
  buttons.push({ id: 'ledger-close', x: x + width - 202, y: y + 78, w: 164, h: 44 });

  if (w.ledgerTab === 'catch') drawLedgerCatch(g, w, x, y, width, now);
  else drawLedgerShop(g, w, x, y, width);
}

function drawLedgerCatch(g, w, x, y, width, now) {
  if (!w.creel.length) {
    g.fillStyle = '#6e5a40';
    g.font = `italic 600 25px ${SERIF}`;
    g.textAlign = 'center';
    g.fillText('The creel is empty. The harbor is waiting…', VIEW.w / 2, y + 310);
    g.textAlign = 'left';
    return;
  }
  let rowY = y + 146;
  w.creel.slice(0, 7).forEach((c, i) => {
    if (i % 2 === 0) {
      g.fillStyle = 'rgba(168,124,76,0.10)';
      g.beginPath(); g.roundRect(x + 30, rowY - 6, width - 60, 52, 10); g.fill();
    }
    // Fish portrait in a tinted medallion.
    g.fillStyle = 'rgba(127,196,216,0.30)';
    g.beginPath(); g.arc(x + 92, rowY + 20, 27, 0, 7); g.fill();
    g.strokeStyle = 'rgba(90,140,160,0.55)'; g.lineWidth = 1.6; g.stroke();
    g.save();
    g.beginPath(); g.arc(x + 92, rowY + 20, 26, 0, 7); g.clip();
    drawFish(g, c.species, x + 92, rowY + 20, 52, 1, 0.8, 1, false);
    g.restore();
    g.fillStyle = INK;
    g.font = `700 23px ${FONT}`;
    g.fillText(c.species.name, x + 140, rowY + 22);
    g.fillStyle = mix(RARITY_COLOR[c.species.rarity], '#5a4a2c', 0.45);
    g.font = `700 16px ${FONT}`;
    g.fillText(c.species.rarity.toUpperCase(), x + 140, rowY + 44);
    g.fillStyle = '#5a4a34';
    g.font = `600 21px ${FONT}`;
    g.fillText(`${c.weight.toFixed(2)} kg`, x + 528, rowY + 30);
    g.fillText(`caught ${c.hour}`, x + 652, rowY + 30);
    coinIcon(g, x + width - 108, rowY + 22, 11);
    g.textAlign = 'right';
    g.fillStyle = '#9a6c1a';
    g.font = `800 23px ${FONT}`;
    g.fillText(`${c.value}c`, x + width - 48, rowY + 30);
    g.textAlign = 'left';
    rowY += 54;
  });
  if (w.creel.length > 7) {
    g.fillStyle = '#6e5a40'; g.font = `600 19px ${FONT}`;
    g.fillText(`…and ${w.creel.length - 7} more in the creel`, x + 140, rowY + 20);
  }
  g.strokeStyle = 'rgba(168,124,76,0.55)'; g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(x + 38, y + 478); g.lineTo(x + width - 38, y + 478); g.stroke();
  g.fillStyle = INK;
  g.font = `700 27px ${SERIF}`;
  g.fillText(`What the day was worth: ${creelValue(w)} coins`, x + 38, y + 518);
  // Wax-seal stamp beside the total.
  g.save();
  g.translate(x + 512, y + 508);
  g.rotate(-0.16);
  g.strokeStyle = 'rgba(185,60,44,0.85)'; g.lineWidth = 2.6;
  g.beginPath(); g.arc(0, 0, 27, 0, 7); g.stroke();
  g.beginPath(); g.arc(0, 0, 21.5, 0, 7); g.stroke();
  g.fillStyle = 'rgba(185,60,44,0.9)';
  g.font = `800 12.5px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('DAY\'S', 0, -2);
  g.fillText('WORTH', 0, 12);
  g.restore();
  g.textAlign = 'left';
  const sellGrad = g.createLinearGradient(0, y + 486, 0, y + 536);
  sellGrad.addColorStop(0, '#8fe8ae');
  sellGrad.addColorStop(1, '#4cb87a');
  g.fillStyle = sellGrad;
  g.beginPath(); g.roundRect(x + width - 292, y + 486, 254, 50, 13); g.fill();
  g.strokeStyle = '#2c7a4c'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#10301e';
  g.font = `800 22px ${FONT}`; g.textAlign = 'center';
  g.fillText('Sell all catch', x + width - 165, y + 518);
  g.textAlign = 'left';
  buttons.push({ id: 'sell', x: x + width - 292, y: y + 486, w: 254, h: 50 });
}

function drawLedgerShop(g, w, x, y, width) {
  let rowY = y + 140;
  const section = (title) => {
    g.fillStyle = '#8a5a2c';
    g.font = `700 21px ${SERIF}`;
    g.fillText(title, x + 38, rowY + 22);
    rowY += 34;
  };
  const row = (item, kind, owned, equipped) => {
    g.fillStyle = 'rgba(168,124,76,0.12)';
    g.beginPath(); g.roundRect(x + 38, rowY, width - 76, 52, 11); g.fill();
    g.strokeStyle = 'rgba(168,124,76,0.35)'; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = INK;
    g.font = `700 21px ${FONT}`;
    g.fillText(item.name, x + 58, rowY + 33);
    g.fillStyle = '#6e5a40';
    g.font = `600 17px ${FONT}`;
    g.fillText(item.blurb, x + 336, rowY + 33);
    const label = equipped ? 'EQUIPPED' : owned ? 'Use' : `${item.price}c`;
    const btnGrad = g.createLinearGradient(0, rowY + 7, 0, rowY + 45);
    if (equipped) { btnGrad.addColorStop(0, '#ffd98a'); btnGrad.addColorStop(1, '#f0a858'); }
    else if (owned) { btnGrad.addColorStop(0, '#a8dcf0'); btnGrad.addColorStop(1, '#6fb6d8'); }
    else if (w.coins >= item.price) { btnGrad.addColorStop(0, '#8fe8ae'); btnGrad.addColorStop(1, '#4cb87a'); }
    else { btnGrad.addColorStop(0, '#d8cbb0'); btnGrad.addColorStop(1, '#b8a888'); }
    g.fillStyle = btnGrad;
    g.beginPath(); g.roundRect(x + width - 198, rowY + 7, 142, 38, 10); g.fill();
    g.strokeStyle = 'rgba(90,64,36,0.5)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#2c2114';
    g.font = `800 18px ${FONT}`; g.textAlign = 'center';
    g.fillText(label, x + width - 127, rowY + 32);
    g.textAlign = 'left';
    buttons.push({ id: `buy:${kind}:${item.id}`, x: x + width - 198, y: rowY + 7, w: 142, h: 38 });
    rowY += 60;
  };
  section('Lures — what you tie on changes what rises');
  for (const lure of LURES) row(lure, 'lure', w.ownedLures.includes(lure.id), w.lure === lure.id);
  section('Gear — cast farther, forgive more, hold more');
  for (const gear of GEAR) row(gear, 'gear', w.gear.includes(gear.id), w.gear.includes(gear.id));
}

function drawDayEnd(g, w, now) {
  g.fillStyle = 'rgba(8,16,36,0.52)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  creamPanel(g, 330, 142, 620, 436);
  g.textAlign = 'center';
  paperLantern(g, 420, 206, 20, 1, now, 41);
  paperLantern(g, 860, 206, 20, 1, now, 43);
  g.fillStyle = INK;
  g.font = `700 46px ${SERIF}`;
  g.fillText('Lanterns lit. Day done.', VIEW.w / 2, 222);
  g.fillStyle = '#5a4a34';
  g.font = `600 24px ${FONT}`;
  const best = w.bestToday;
  const lines = [
    `You landed ${w.caughtTotal} fish on day ${w.day}.`,
    best ? `Best of the day: a ${best.weight.toFixed(2)} kg ${best.species.name} (${best.value}c).` : 'The harbor kept its secrets today.',
    `Creel still holds ${w.creel.length} fish worth ${creelValue(w)} coins.`,
    `Purse: ${w.coins} coins. Gear and lures carry to tomorrow.`,
  ];
  lines.forEach((line, i) => g.fillText(line, VIEW.w / 2, 292 + i * 46));
  if (best) {
    drawFish(g, best.species, VIEW.w / 2, 486, 92, 1, now * 3, 1, false);
    sparkleRing(g, VIEW.w / 2, 486, 74, now, '240,180,80');
  }
  g.fillStyle = '#8a5a2c';
  g.font = `800 25px ${FONT}`;
  g.fillText('Press B to sell, or SPACE for a new dawn', VIEW.w / 2, 552);
  g.textAlign = 'left';
}

function drawPaused(g) {
  g.fillStyle = 'rgba(6,16,30,0.55)';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  g.fillStyle = '#fdf6e0';
  g.font = `700 52px ${SERIF}`;
  g.textAlign = 'center';
  g.fillText('Paused — the tide waits', VIEW.w / 2, 360);
  g.font = `600 22px ${FONT}`;
  g.fillText('Press P to resume · M for sound', VIEW.w / 2, 404);
  g.textAlign = 'left';
}
