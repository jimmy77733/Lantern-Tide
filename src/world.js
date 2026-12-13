// Lantern Tide's rules: one harbor day, three spots, and the loop of
// cast -> wait -> read the bite -> fight the fish -> fill the creel ->
// sell the day's worth at the ledger and buy better gear.
// States: title, idle, charging, casting, waiting, bite, fighting,
// caught, ledger, dayend. render.js only reads this state.
import { SPOTS, SPECIES, LURES, GEAR, DAY_SECONDS, CREEL_BASE, VIEW } from './config.js';
import { makeRng } from './rng.js';
import { sfx } from './audio.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    rng, seed,
    state: 'title',
    time: 0,            // seconds into the day
    day: 1,
    spotIndex: 0,
    coins: 25,
    creel: [],          // {species, weight, value, hour}
    caughtTotal: 0,
    bestToday: null,
    lure: 'worm',
    ownedLures: ['worm'],
    gear: [],
    power: 0,           // cast charge 0..1
    powerDir: 1,
    bobber: null,       // {x, y, vx, vy, landed, dip}
    line: null,         // fight state
    shadows: [],        // ambient fish under the surface
    ripples: [],
    particles: [],
    message: '',
    messageUntil: 0,
    lastCatch: null,
    biteAt: 0,
    nibbleAt: 0,
    hookedSpecies: null,
    weather: 'calm',    // calm | breeze | shower
    weatherUntil: 40,
    paused: false,
    ledgerTab: 'catch',
    flash: 0,
    shake: 0,
  };
  seedShadows(world);
  return world;
}

export const spot = (w) => SPOTS[w.spotIndex];
export const dayFraction = (w) => Math.min(1, w.time / DAY_SECONDS);
export const creelCap = (w) => CREEL_BASE + (w.gear.includes('creel2') ? 6 : 0);
export const rodLevel = (w) => (w.gear.includes('rod3') ? 3 : w.gear.includes('rod2') ? 2 : 1);
export const creelValue = (w) => w.creel.reduce((sum, c) => sum + c.value, 0);

export function clockLabel(w) {
  const minutes = 5 * 60 + 40 + dayFraction(w) * (14.2 * 60); // 05:40 -> 19:52
  const h = Math.floor(minutes / 60), m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function phaseLabel(w) {
  const f = dayFraction(w);
  if (f < 0.14) return 'Dawn';
  if (f < 0.42) return 'Morning';
  if (f < 0.62) return 'Midday';
  if (f < 0.84) return 'Afternoon';
  return 'Lantern-light';
}

function say(w, text, seconds = 2.6) {
  w.message = text;
  w.messageUntil = w.time + seconds;
}

function seedShadows(w) {
  w.shadows = [];
  const pool = SPECIES.filter((s) => s.spot === spot(w).id);
  for (let i = 0; i < 9; i++) {
    const species = w.rng.pick(pool);
    const [top, bottom] = spot(w).depth;
    w.shadows.push({
      species,
      x: 440 + i * 92 + w.rng.range(-30, 30),
      y: top + species.depth * (bottom - top) + w.rng.range(-24, 24),
      dir: w.rng.chance(0.5) ? 1 : -1,
      speed: w.rng.range(9, 26),
      size: w.rng.range(38, 86),
      phase: w.rng.range(0, 9),
    });
  }
}

export function setSpot(w, index) {
  if (index === w.spotIndex || !['idle', 'title'].includes(w.state)) return;
  w.spotIndex = index;
  seedShadows(w);
  say(w, `${spot(w).name} — ${spot(w).blurb}`);
  sfx.ui();
}

export function startDay(w) {
  w.time = 0;
  w.creel = [];
  w.caughtTotal = 0;
  w.bestToday = null;
  w.bobber = null; w.line = null; w.lastCatch = null;
  w.state = 'idle';
  w.weather = 'calm'; w.weatherUntil = 50;
  seedShadows(w);
  say(w, `Day ${w.day} on the harbor. Hold to charge a cast, release to throw.`, 4);
  sfx.bell();
}

export function beginCharge(w) {
  if (w.state !== 'idle') return;
  if (w.creel.length >= creelCap(w)) {
    say(w, 'The creel is full! Press B for the ledger and sell the day\'s catch.');
    sfx.denied();
    return;
  }
  w.state = 'charging';
  w.power = 0; w.powerDir = 1;
}

export function releaseCast(w) {
  if (w.state !== 'charging') return;
  const rod = rodLevel(w);
  const reach = 260 + w.power * (430 + rod * 70);
  const sweet = w.power > 0.55 && w.power < 0.92;
  w.bobber = {
    x: VIEW.pierX + 96, y: VIEW.waterY - 150,
    vx: reach / 1.15, vy: -(210 + w.power * 190),
    landed: false, dip: 0, sweet,
    targetX: VIEW.pierX + 96 + reach,
  };
  w.state = 'casting';
  sfx.cast();
}

// Which species takes the bait: spot pool, weighted by hour, lure, depth
// of the cast and weather. A sweet-spot cast and dusk both court rarity.
function pickSpecies(w) {
  const f = dayFraction(w);
  const pool = SPECIES.filter((s) => s.spot === spot(w).id);
  const weights = pool.map((s) => {
    let weight = s.rarity === 'common' ? 30 : s.rarity === 'uncommon' ? 16 : s.rarity === 'rare' ? 7 : 2.5;
    const inHours = f >= s.hours[0] && f <= s.hours[1];
    weight *= inHours ? 1.9 : 0.35;
    weight *= s.lure === w.lure ? 2.4 : 0.8;
    if (w.bobber?.sweet && (s.rarity === 'rare' || s.rarity === 'legendary')) weight *= 1.8;
    if (w.gear.includes('lantern') && f > 0.8 && s.rarity !== 'common') weight *= 1.7;
    if (w.weather === 'shower' && s.depth > 0.6) weight *= 1.5;
    return weight;
  });
  let roll = w.rng.next() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[0];
}

function scheduleBite(w) {
  const lureBonus = w.lure === 'worm' ? 0 : -0.7;
  w.biteAt = w.time + Math.max(1.6, w.rng.range(2.4, 6.5) + lureBonus);
  w.nibbleAt = w.time + w.rng.range(0.9, 2.0);
  w.hookedSpecies = pickSpecies(w);
}

// The player pressed during waiting / bite.
export function strike(w) {
  if (w.state === 'waiting') {
    // Too eager: the fish under the bobber bolts.
    say(w, 'Too soon — the shadow under the bobber bolted.');
    sfx.escape();
    splash(w, w.bobber.x, 10);
    w.bobber = null; w.state = 'idle';
    return;
  }
  if (w.state !== 'bite') return;
  const species = w.hookedSpecies;
  const t = Math.pow(w.rng.next(), 1.4);
  const weight = species.size[0] + t * (species.size[1] - species.size[0]);
  w.line = {
    species, weight,
    distance: Math.max(140, w.bobber.x - (VIEW.pierX + 60)),
    tension: 0.25,
    stamina: 0.55 + species.fight * 0.75 + t * 0.35,
    surge: 0, surgeAt: w.time + w.rng.range(1.2, 2.6),
    fishX: w.bobber.x, fishY: spot(w).depth[0] + species.depth * 130,
    fishDir: 1, phase: w.rng.range(0, 9),
    reeling: false, reelClickAt: 0,
  };
  w.state = 'fighting';
  say(w, `Hooked! A ${species.name} — hold to reel, ease off when it surges.`, 3);
  sfx.hook();
  splash(w, w.bobber.x, 18);
}

function landFish(w) {
  const { species, weight } = w.line;
  const sizeT = (weight - species.size[0]) / Math.max(0.01, species.size[1] - species.size[0]);
  const value = Math.round(species.value * (0.55 + sizeT * 1.15));
  const record = { species, weight, value, hour: clockLabel(w) };
  w.creel.push(record);
  w.caughtTotal += 1;
  if (!w.bestToday || value > w.bestToday.value) w.bestToday = record;
  w.lastCatch = record;
  w.line = null; w.bobber = null;
  w.state = 'caught';
  w.flash = 0.5;
  splash(w, VIEW.pierX + 130, 26);
  sfx.catchChime(species.rarity === 'rare' || species.rarity === 'legendary');
}

function loseFish(w, why) {
  say(w, why, 3);
  w.line = null; w.bobber = null;
  w.state = 'idle';
}

export function splash(w, x, count = 12) {
  w.ripples.push({ x, r: 4, alpha: 0.8 });
  w.ripples.push({ x, r: 1, alpha: 0.6, delay: 0.18 });
  for (let i = 0; i < count; i++) {
    w.particles.push({
      x: x + w.rng.range(-8, 8), y: VIEW.waterY,
      vx: w.rng.range(-70, 70), vy: w.rng.range(-190, -60),
      life: w.rng.range(0.35, 0.8), r: w.rng.range(1.4, 3.4),
    });
  }
}

export function sellCreel(w) {
  if (!w.creel.length) { sfx.denied(); return 0; }
  const total = creelValue(w);
  w.coins += total;
  w.creel = [];
  sfx.coin();
  say(w, `Sold the day's catch for ${total} coins.`);
  return total;
}

export function buyItem(w, kind, id) {
  const item = (kind === 'lure' ? LURES : GEAR).find((i) => i.id === id);
  if (!item) return false;
  const owned = kind === 'lure' ? w.ownedLures.includes(id) : w.gear.includes(id);
  if (owned) {
    if (kind === 'lure') { w.lure = id; sfx.ui(); }
    return true;
  }
  if (w.coins < item.price) { sfx.denied(); say(w, `Not enough coins for the ${item.name}.`); return false; }
  w.coins -= item.price;
  if (kind === 'lure') { w.ownedLures.push(id); w.lure = id; } else w.gear.push(id);
  sfx.buy();
  say(w, `${item.name} is yours. ${item.blurb}`);
  return true;
}

export function update(w, dt, input) {
  if (w.paused) return;
  // Ambient life always moves, even on the title screen.
  for (const s of w.shadows) {
    s.x += s.dir * s.speed * dt;
    s.phase += dt * (2 + s.speed / 14);
    if (s.x > 1270) s.dir = -1;
    if (s.x < 390) s.dir = 1;
  }
  for (const r of w.ripples) {
    if (r.delay > 0) { r.delay -= dt; continue; }
    r.r += dt * 46; r.alpha -= dt * 0.55;
  }
  w.ripples = w.ripples.filter((r) => r.alpha > 0);
  for (const p of w.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt;
  }
  w.particles = w.particles.filter((p) => p.life > 0 && p.y < VIEW.waterY + 6);
  w.flash = Math.max(0, w.flash - dt);
  w.shake = Math.max(0, w.shake - dt * 2.2);

  if (['title', 'ledger', 'dayend'].includes(w.state)) return;

  w.time += dt;
  if (w.time >= DAY_SECONDS && w.state !== 'fighting') {
    w.state = 'dayend';
    w.bobber = null; w.line = null;
    sfx.bell();
    return;
  }
  if (w.time > w.weatherUntil) {
    w.weather = w.rng.pick(['calm', 'calm', 'breeze', 'shower']);
    w.weatherUntil = w.time + w.rng.range(45, 90);
    if (w.weather === 'shower') say(w, 'A soft shower. Deep fish rise to feed.');
    if (w.weather === 'breeze') say(w, 'A breeze ruffles the harbor.');
  }

  if (w.state === 'charging') {
    w.power += w.powerDir * dt * 0.85;
    if (w.power >= 1) { w.power = 1; w.powerDir = -1; }
    if (w.power <= 0) { w.power = 0; w.powerDir = 1; }
  }

  if (w.state === 'casting' && w.bobber) {
    const b = w.bobber;
    b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 560 * dt;
    if (b.y >= VIEW.waterY && b.vy > 0) {
      b.y = VIEW.waterY; b.landed = true;
      w.state = 'waiting';
      splash(w, b.x, b.sweet ? 16 : 10);
      sfx.splash(b.sweet);
      say(w, b.sweet ? 'A sweet cast, right over the deep water…' : 'The bobber settles. Watch it…', 2);
      scheduleBite(w);
    }
  }

  if (w.state === 'waiting') {
    w.bobber.dip = Math.sin(w.time * 2.2) * 2.5;
    if (w.time >= w.nibbleAt && w.time < w.biteAt - 0.4) {
      w.nibbleAt = w.time + w.rng.range(0.7, 1.6);
      w.ripples.push({ x: w.bobber.x, r: 3, alpha: 0.55 });
      sfx.nibble();
    }
    if (w.time >= w.biteAt) {
      w.state = 'bite';
      w.biteAt = w.time + 0.85; // the window to strike
      sfx.bite();
      splash(w, w.bobber.x, 8);
    }
  }

  if (w.state === 'bite') {
    w.bobber.dip = 13 + Math.sin(w.time * 26) * 3;
    if (w.time >= w.biteAt) {
      say(w, 'It spat the hook and slipped away…');
      sfx.escape();
      w.bobber = null; w.state = 'idle';
    }
  }

  if (w.state === 'fighting' && w.line) updateFight(w, dt, input);
}

function updateFight(w, dt, input) {
  const line = w.line;
  const rod = rodLevel(w);
  line.phase += dt * 7;
  line.reeling = input.held;

  if (w.time >= line.surgeAt && line.surge <= 0) {
    line.surge = w.rng.range(0.7, 1.3);
    line.surgeAt = w.time + w.rng.range(1.6, 3.2) / (0.6 + line.species.fight);
    line.fishDir = w.rng.chance(0.5) ? 1 : -1;
    sfx.surge();
    splash(w, line.fishX, 7);
  }
  const surging = line.surge > 0;
  if (surging) line.surge -= dt;

  // Tension: reeling against a surge is how lines snap. Reading the fish
  // — easing off while it runs, winding while it rests — is the game.
  const strain = (line.reeling ? 0.42 : -0.30) + (surging ? (line.reeling ? 0.85 : 0.16) : -0.05);
  line.tension += (strain / (0.75 + rod * 0.28)) * dt * (0.7 + line.species.fight * 0.55);
  line.tension = Math.max(0, line.tension);

  if (line.reeling && !surging) {
    line.distance -= dt * (52 + rod * 16) * (1.15 - line.species.fight * 0.4);
    line.stamina -= dt * 0.16;
    if (w.time >= line.reelClickAt) { line.reelClickAt = w.time + 0.09; sfx.reelClick(); }
  } else if (surging) {
    line.distance += dt * 34 * line.species.fight;
    line.stamina -= dt * 0.05;
  } else {
    line.stamina -= dt * 0.03;
  }
  line.distance = Math.min(760, line.distance);

  const anchorX = VIEW.pierX + 60;
  line.fishX = anchorX + line.distance + Math.sin(w.time * 1.7) * 16 * line.fishDir;
  const [top, bottom] = spot(w).depth;
  const restY = top + line.species.depth * (bottom - top) * 0.72;
  line.fishY += ((surging ? restY + 46 : restY) - line.fishY) * dt * 2.4;
  if (w.rng.chance(dt * 2.2)) splash(w, line.fishX, 4);

  if (line.tension >= 1) {
    w.shake = 1;
    sfx.snap();
    loseFish(w, `The line snapped! The ${line.species.name} keeps the ${w.lure === 'worm' ? 'worm' : 'lure'}.`);
    return;
  }
  if (line.distance <= 26 || line.stamina <= 0) landFish(w);
}

// Staged scenes for the entry screenshots: real game state, posed at the
// moments the judge needs to see. Reached with ?shot=cover|fight|catch|ledger
export function stageShot(w, name) {
  w.state = 'idle';
  w.time = DAY_SECONDS * 0.86; // lantern-light
  w.coins = 164;
  const byId = (id) => SPECIES.find((s) => s.id === id);
  w.creel = [
    { species: byId('perch'), weight: 0.48, value: 13, hour: '07:12' },
    { species: byId('mullet'), weight: 0.82, value: 21, hour: '09:03' },
    { species: byId('pike'), weight: 2.1, value: 44, hour: '11:47' },
    { species: byId('cod'), weight: 2.4, value: 51, hour: '15:20' },
    { species: byId('koi'), weight: 0.94, value: 68, hour: '17:41' },
  ];
  w.caughtTotal = 5;
  w.bestToday = w.creel[4];
  w.gear = ['rod2'];
  w.ownedLures = ['worm', 'shrimp', 'glow'];
  w.lure = 'glow';

  if (name === 'cover' || name === 'fight') {
    w.spotIndex = 2;
    seedShadows(w);
    const species = byId('moonfish');
    w.state = 'fighting';
    w.bobber = { x: 905, y: VIEW.waterY, landed: true, dip: 10, sweet: true };
    w.line = {
      species, weight: 1.62, distance: 545, tension: 0.68,
      stamina: 0.42, surge: 0.8, surgeAt: w.time + 9,
      fishX: 905, fishY: 468, fishDir: -1, phase: 2.2,
      reeling: false, reelClickAt: 0,
    };
    say(w, 'It surges — ease off the reel!', 99);
  } else if (name === 'catch') {
    w.spotIndex = 0;
    seedShadows(w);
    w.lastCatch = w.creel[4];
    w.state = 'caught';
    w.flash = 0.25;
  } else if (name === 'ledger') {
    w.spotIndex = 1;
    seedShadows(w);
    w.state = 'ledger';
    w.ledgerTab = 'catch';
  } else if (name === 'title') {
    w.state = 'title';
    w.time = DAY_SECONDS * 0.05;
  }
  return w;
}
