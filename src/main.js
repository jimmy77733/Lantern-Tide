// Lantern Tide entry point: fit the 1280x720 harbor to the window,
// run the fixed-step simulation, and pose screenshot scenes when the
// URL asks for one (?shot=cover|fight|catch|ledger&seed=N).
import { VIEW } from './config.js';
import { createWorld, update, stageShot } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { seedFromUrl } from './rng.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const g = canvas.getContext('2d');

const world = createWorld(seedFromUrl());
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(world, shot);

let scale = 1, offsetX = 0, offsetY = 0;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  offsetX = (canvas.width - VIEW.w * scale) / 2;
  offsetY = (canvas.height - VIEW.h * scale) / 2;
}
addEventListener('resize', resize);
resize();

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
}

const input = createInput(world, canvas, toLogical);

let last = performance.now();
let announced = '';
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) update(world, dt, input);
  else updateAmbientOnly(dt);

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#0a1622';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  g.beginPath(); g.rect(0, 0, VIEW.w, VIEW.h); g.clip();
  render(g, world, nowMs / 1000);

  if (world.message && world.message !== announced) {
    announced = world.message;
    status.textContent = world.message;
  }
  requestAnimationFrame(frame);
}

// Screenshot scenes hold their pose: only water, shadows and ripples move.
function updateAmbientOnly(dt) {
  for (const s of world.shadows) {
    s.x += s.dir * s.speed * dt;
    s.phase += dt * 2.4;
    if (s.x > 1270) s.dir = -1;
    if (s.x < 390) s.dir = 1;
  }
  if (world.line) world.line.phase += dt * 7;
}
requestAnimationFrame(frame);
