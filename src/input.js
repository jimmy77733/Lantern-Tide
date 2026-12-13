// Keyboard and mouse: hold to charge and reel, release to cast and ease
// off, click to strike. Buttons drawn by render.js are hit-tested here.
import { buttons } from './render.js';
import { LURES } from './config.js';
import {
  beginCharge, releaseCast, strike, setSpot, sellCreel, buyItem, startDay,
} from './world.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

export function createInput(world, canvas, toLogical) {
  const input = { held: false };

  const press = () => {
    ensureAudio();
    if (input.held) return;
    input.held = true;
    if (world.state === 'title') { startDay(world); return; }
    if (world.state === 'dayend') { world.day += 1; startDay(world); return; }
    if (world.state === 'caught') { world.state = 'idle'; return; }
    if (world.state === 'idle') beginCharge(world);
    else if (world.state === 'waiting' || world.state === 'bite') strike(world);
    // fighting: holding is read directly by world.update
  };
  const release = () => {
    input.held = false;
    if (world.state === 'charging') releaseCast(world);
  };

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    const p = toLogical(event);
    const hit = [...buttons].reverse().find(
      (b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h,
    );
    if (hit) { activate(world, hit.id); return; }
    if (world.state === 'ledger') return;
    press();
  });
  window.addEventListener('pointerup', release);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      if (world.state !== 'ledger') press();
    } else if (key === '1' || key === '2' || key === '3') {
      setSpot(world, Number(key) - 1);
    } else if (key === 'q') {
      cycleLure(world);
    } else if (key === 'b' || key === 'tab') {
      event.preventDefault();
      toggleLedger(world);
    } else if (key === 'escape') {
      if (world.state === 'ledger') world.state = 'idle';
    } else if (key === 'p') {
      world.paused = !world.paused;
    } else if (key === 'm') {
      ensureAudio();
      toggleMute();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Enter') release();
  });

  return input;
}

function cycleLure(world) {
  const owned = LURES.filter((l) => world.ownedLures.includes(l.id));
  const index = owned.findIndex((l) => l.id === world.lure);
  world.lure = owned[(index + 1) % owned.length].id;
  sfx.ui();
}

function toggleLedger(world) {
  if (world.state === 'ledger') { world.state = 'idle'; sfx.ui(); return; }
  if (['idle', 'caught', 'dayend'].includes(world.state)) {
    world.state = 'ledger';
    sfx.ui();
  }
}

function activate(world, id) {
  if (id.startsWith('spot:')) setSpot(world, Number(id.slice(5)));
  else if (id === 'lure-cycle') cycleLure(world);
  else if (id === 'tab:catch') { world.ledgerTab = 'catch'; sfx.ui(); }
  else if (id === 'tab:shop') { world.ledgerTab = 'shop'; sfx.ui(); }
  else if (id === 'ledger-close') { world.state = 'idle'; sfx.ui(); }
  else if (id === 'sell') sellCreel(world);
  else if (id.startsWith('buy:')) {
    const [, kind, itemId] = id.split(':');
    buyItem(world, kind, itemId);
  }
}
