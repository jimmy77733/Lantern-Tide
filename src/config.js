// Lantern Tide's catalogue: the three spots on the harbor, the twelve
// species that live in them, the lures that tempt them and the gear the
// ledger shop sells. Pure data — world.js reads it, render.js draws it.

// The waterline in logical pixels; the canvas is 1280x720.
export const VIEW = { w: 1280, h: 720, waterY: 300, pierX: 300 };

export const SPOTS = [
  {
    id: 'pier', name: 'Lantern Pier', key: '1',
    blurb: 'Shallow water under the lamps. Small, eager fish.',
    depth: [330, 520], tint: '#1d5f74', deepTint: '#0d3348',
    sky: ['#f7c873', '#f2e3b3'], far: '#7fa8a0',
  },
  {
    id: 'reeds', name: 'Reed Cove', key: '2',
    blurb: 'Weed beds and slow shadows. Patient, heavy fish.',
    depth: [360, 600], tint: '#1c6b5e', deepTint: '#0b3a38',
    sky: ['#a8d8c8', '#eef3c0'], far: '#5e937f',
  },
  {
    id: 'channel', name: 'Deep Channel', key: '3',
    blurb: 'Cold dark water past the buoys. Rare fish, hard fights.',
    depth: [420, 680], tint: '#14486e', deepTint: '#071f38',
    sky: ['#8fb6d9', '#f6d9a8'], far: '#4a6f8f',
  },
];

// shape: how fish.js draws it. depth: 0 surface .. 1 bottom of the spot.
// hours: [from, to] in day-fraction when it feeds best. lure: favourite.
export const SPECIES = [
  { id: 'sprat',    name: 'Ember Sprat',    spot: 'pier',    shape: 'slim',  body: '#e8843c', belly: '#f7d9a8', fin: '#b84e22', size: [0.10, 0.22], depth: 0.15, hours: [0.0, 0.5],  lure: 'worm',   fight: 0.25, value: 4,   rarity: 'common' },
  { id: 'perch',    name: 'Lamp Perch',     spot: 'pier',    shape: 'deep',  body: '#d9a441', belly: '#f3e2b0', fin: '#8a5a1e', size: [0.25, 0.55], depth: 0.35, hours: [0.1, 0.8],  lure: 'worm',   fight: 0.4,  value: 9,   rarity: 'common' },
  { id: 'mullet',   name: 'Silver Mullet',  spot: 'pier',    shape: 'slim',  body: '#b9c9cf', belly: '#eef4f4', fin: '#5f7d88', size: [0.4, 0.9],   depth: 0.25, hours: [0.3, 1.0],  lure: 'shrimp', fight: 0.55, value: 14,  rarity: 'common' },
  { id: 'koi',      name: 'Paper Koi',      spot: 'pier',    shape: 'round', body: '#f2ede2', belly: '#ffffff', fin: '#d96a4a', size: [0.5, 1.1],   depth: 0.3,  hours: [0.75, 1.0], lure: 'glow',   fight: 0.5,  value: 46,  rarity: 'rare' },
  { id: 'tench',    name: 'Moss Tench',     spot: 'reeds',   shape: 'round', body: '#5d7d3c', belly: '#c9d69a', fin: '#33491f', size: [0.6, 1.4],   depth: 0.7,  hours: [0.0, 0.4],  lure: 'worm',   fight: 0.6,  value: 18,  rarity: 'common' },
  { id: 'pike',     name: 'Reed Pike',      spot: 'reeds',   shape: 'long',  body: '#4a7a52', belly: '#d8e4b8', fin: '#274a30', size: [0.9, 2.4],   depth: 0.45, hours: [0.2, 0.7],  lure: 'shrimp', fight: 0.85, value: 30,  rarity: 'uncommon' },
  { id: 'catfish',  name: 'Dusk Catfish',   spot: 'reeds',   shape: 'cat',   body: '#4c4a63', belly: '#a9a4c4', fin: '#2c2a40', size: [1.2, 3.2],   depth: 0.9,  hours: [0.65, 1.0], lure: 'glow',   fight: 0.8,  value: 38,  rarity: 'uncommon' },
  { id: 'eel',      name: 'Glass Eel',      spot: 'reeds',   shape: 'eel',   body: '#9fd8c9', belly: '#e6fff4', fin: '#4a9a86', size: [0.3, 0.8],   depth: 0.8,  hours: [0.8, 1.0],  lure: 'glow',   fight: 0.65, value: 52,  rarity: 'rare' },
  { id: 'mackerel', name: 'Tide Mackerel',  spot: 'channel', shape: 'slim',  body: '#2e6f8e', belly: '#dceef2', fin: '#173f54', size: [0.5, 1.2],   depth: 0.3,  hours: [0.0, 0.6],  lure: 'shrimp', fight: 0.7,  value: 24,  rarity: 'common' },
  { id: 'cod',      name: 'Harbor Cod',     spot: 'channel', shape: 'deep',  body: '#7a6a4f', belly: '#e2d6ba', fin: '#4a3f2a', size: [1.0, 2.8],   depth: 0.75, hours: [0.15, 0.85], lure: 'worm',  fight: 0.75, value: 34,  rarity: 'uncommon' },
  { id: 'sturgeon', name: 'Old Sturgeon',   spot: 'channel', shape: 'long',  body: '#5a6672', belly: '#c4ccd2', fin: '#333d46', size: [2.5, 6.5],   depth: 0.95, hours: [0.4, 1.0],  lure: 'shrimp', fight: 1.0,  value: 85,  rarity: 'rare' },
  { id: 'moonfish', name: 'Lantern Moonfish', spot: 'channel', shape: 'round', body: '#c9b8e8', belly: '#f4ecff', fin: '#7a5fb0', size: [0.8, 1.8], depth: 0.55, hours: [0.82, 1.0], lure: 'glow',   fight: 0.9,  value: 120, rarity: 'legendary' },
];

export const LURES = [
  { id: 'worm',   name: 'Garden Worm',  price: 0,  blurb: 'Honest bait. Pier fish love it.' },
  { id: 'shrimp', name: 'Brine Shrimp', price: 60, blurb: 'Channel and pike cannot resist.' },
  { id: 'glow',   name: 'Glow Moth',    price: 140, blurb: 'Shines at dusk. Rare fish rise to it.' },
];

export const GEAR = [
  { id: 'rod2', name: 'Cedar Rod',    price: 90,  blurb: 'Longer casts, gentler tension.' },
  { id: 'rod3', name: 'Harbor Master Rod', price: 240, blurb: 'The line forgives almost anything.' },
  { id: 'creel2', name: 'Woven Creel', price: 70, blurb: 'Hold 14 fish instead of 8.' },
  { id: 'lantern', name: 'Storm Lantern', price: 110, blurb: 'Dusk lasts longer; rare fish feed.' },
];

export const RARITY_COLOR = {
  common: '#cfe3d8', uncommon: '#8fd8a8', rare: '#7fc4f0', legendary: '#ffd76a',
};

export const DAY_SECONDS = 360; // one harbor day, dawn to lantern-light
export const CREEL_BASE = 8;
