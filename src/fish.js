// Drawing the twelve species. Each fish is a small vector portrait built
// from its shape family (slim, deep, round, long, cat, eel), its colours
// and a swimming wiggle — so a perch never looks like a pike, even as a
// shadow under the surface.

const SHAPE = {
  slim:  { len: 1.0,  tall: 0.30, tail: 0.34 },
  deep:  { len: 0.82, tall: 0.52, tail: 0.30 },
  round: { len: 0.78, tall: 0.58, tail: 0.36 },
  long:  { len: 1.35, tall: 0.26, tail: 0.26 },
  cat:   { len: 1.05, tall: 0.40, tail: 0.30 },
  eel:   { len: 1.5,  tall: 0.18, tail: 0.16 },
};

// Draw one fish centred at (x, y), facing `dir` (+1 right, -1 left).
// size is the body length in pixels; wiggle is a phase in radians.
export function drawFish(g, species, x, y, size, dir, wiggle, alpha = 1, shadow = false) {
  const s = SHAPE[species.shape] || SHAPE.slim;
  const L = size * s.len;
  const H = size * s.tall;
  const bend = Math.sin(wiggle) * H * 0.16;
  const body = shadow ? 'rgba(8,34,48,0.55)' : species.body;
  const belly = shadow ? 'rgba(8,34,48,0.35)' : species.belly;
  const fin = shadow ? 'rgba(8,34,48,0.5)' : species.fin;

  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.scale(dir, 1);

  if (species.shape === 'eel') {
    // A ribbon body: a sine spine with a tapering stroke.
    g.strokeStyle = body; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const t0 = i / 7, t1 = (i + 1) / 7;
      g.lineWidth = H * (1 - t0 * 0.75);
      g.beginPath();
      g.moveTo(-L / 2 + L * t0, Math.sin(wiggle + t0 * 5) * H * 0.7);
      g.lineTo(-L / 2 + L * t1, Math.sin(wiggle + t1 * 5) * H * 0.7);
      g.stroke();
    }
    g.fillStyle = belly;
    g.beginPath(); g.arc(L / 2, Math.sin(wiggle + 5) * H * 0.7, H * 0.22, 0, 7); g.fill();
    g.restore();
    return;
  }

  // Tail fin, swept by the wiggle, with ray lines fanning out.
  const tailX = -L / 2, tailY = bend * 1.6;
  const tailGrad = g.createLinearGradient(tailX, 0, tailX - L * s.tail, 0);
  tailGrad.addColorStop(0, fin);
  tailGrad.addColorStop(1, shadow ? fin : 'rgba(255,255,255,0.35)');
  g.fillStyle = tailGrad;
  g.beginPath();
  g.moveTo(tailX + L * 0.06, 0);
  g.quadraticCurveTo(tailX - L * s.tail * 0.7, tailY - H * 0.66, tailX - L * s.tail, tailY - H * 0.58);
  g.quadraticCurveTo(tailX - L * s.tail * 0.5, tailY, tailX - L * s.tail, tailY + H * 0.58);
  g.quadraticCurveTo(tailX - L * s.tail * 0.7, tailY + H * 0.66, tailX + L * 0.06, 0);
  g.fill();
  if (!shadow) {
    g.strokeStyle = 'rgba(20,40,50,0.30)';
    g.lineWidth = Math.max(0.8, size * 0.011);
    for (const t of [-0.5, -0.25, 0, 0.25, 0.5]) {
      g.beginPath();
      g.moveTo(tailX + L * 0.03, 0);
      g.quadraticCurveTo(tailX - L * s.tail * 0.55, tailY + H * t * 0.9,
        tailX - L * s.tail * 0.94, tailY + H * t * 1.1);
      g.stroke();
    }
  }

  // Dorsal fin with a spiny leading edge.
  g.fillStyle = fin;
  g.beginPath();
  g.moveTo(-L * 0.20, -H * 0.40);
  g.quadraticCurveTo(-L * 0.06, -H * 1.0, L * 0.10, -H * 0.92);
  g.quadraticCurveTo(L * 0.24, -H * 0.72, L * 0.26, -H * 0.38);
  g.quadraticCurveTo(L * 0.02, -H * 0.28, -L * 0.20, -H * 0.40);
  g.fill();
  if (!shadow) {
    g.strokeStyle = 'rgba(20,40,50,0.28)';
    g.lineWidth = Math.max(0.8, size * 0.010);
    for (let i = 0; i < 5; i++) {
      const fx = -L * 0.14 + i * L * 0.09;
      g.beginPath();
      g.moveTo(fx, -H * 0.36);
      g.quadraticCurveTo(fx + L * 0.03, -H * 0.66, fx + L * 0.06, -H * (0.88 - i * 0.07));
      g.stroke();
    }
  }
  // Anal fin underneath.
  g.fillStyle = fin;
  g.beginPath();
  g.moveTo(-L * 0.24, H * 0.38);
  g.quadraticCurveTo(-L * 0.06, H * 0.78, L * 0.10, H * 0.42);
  g.quadraticCurveTo(-L * 0.08, H * 0.34, -L * 0.24, H * 0.38);
  g.fill();

  // Body: a plump teardrop, nose to the right, lit from above.
  const bodyPath = () => {
    g.beginPath();
    g.moveTo(-L / 2, bend * 0.4);
    g.bezierCurveTo(-L * 0.2, -H * 0.58, L * 0.28, -H * 0.52, L / 2, -H * 0.06);
    g.bezierCurveTo(L * 0.52, H * 0.10, L * 0.30, H * 0.46, -L * 0.05, H * 0.50);
    g.bezierCurveTo(-L * 0.30, H * 0.52, -L * 0.48, H * 0.30, -L / 2, bend * 0.4);
    g.closePath();
  };
  const grad = g.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, shadow ? body : 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.18, body);
  grad.addColorStop(0.62, body);
  grad.addColorStop(1, belly);
  g.fillStyle = grad;
  bodyPath();
  g.fill();
  // The gradient's white top stop needs the body colour under it:
  // repaint translucent body colour, then markings and scale shimmer.
  if (!shadow) {
    g.save();
    bodyPath();
    g.clip();
    g.fillStyle = body;
    g.globalAlpha = 0.55;
    g.fillRect(-L / 2, -H / 2, L, H * 0.62);
    g.globalAlpha = 1;
    // Scale rows: overlapping arcs catching the light.
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = Math.max(0.8, size * 0.012);
    const scaleR = Math.max(3.2, size * 0.055);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 9; col++) {
        const sx = -L * 0.42 + col * scaleR * 1.55 + (row % 2) * scaleR * 0.75;
        const sy = -H * 0.34 + row * scaleR * 1.25;
        g.beginPath();
        g.arc(sx, sy, scaleR, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      }
    }
    // Lateral line.
    g.strokeStyle = 'rgba(20,40,50,0.30)';
    g.lineWidth = Math.max(1, size * 0.014);
    g.beginPath();
    g.moveTo(-L * 0.46, bend * 0.3);
    g.quadraticCurveTo(0, -H * 0.06, L * 0.34, -H * 0.02);
    g.stroke();
    // Wet highlight along the back.
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = Math.max(1.4, size * 0.026);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-L * 0.30, -H * 0.40);
    g.quadraticCurveTo(L * 0.05, -H * 0.54, L * 0.34, -H * 0.30);
    g.stroke();
    g.restore();
  }

  if (!shadow) drawMarkings(g, species, L, H);

  // Pectoral fin, paddling, translucent with rays.
  g.save();
  g.translate(L * 0.16, H * 0.16);
  g.rotate(0.5 + Math.sin(wiggle * 1.4) * 0.35);
  g.globalAlpha = alpha * 0.88;
  g.fillStyle = fin;
  g.beginPath();
  g.ellipse(-L * 0.07, H * 0.15, L * 0.12, H * 0.22, 0.6, 0, 7);
  g.fill();
  if (!shadow) {
    g.strokeStyle = 'rgba(20,40,50,0.35)';
    g.lineWidth = Math.max(0.8, size * 0.010);
    for (const t of [-0.5, 0, 0.5]) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-L * 0.07 + Math.sin(t) * L * 0.09, H * 0.15 + Math.cos(t) * H * 0.19);
      g.stroke();
    }
  }
  g.restore();
  g.globalAlpha = alpha;

  // Gill curve and eye.
  g.strokeStyle = shadow ? 'rgba(8,34,48,0.4)' : 'rgba(20,40,50,0.35)';
  g.lineWidth = Math.max(1, size * 0.016);
  g.beginPath();
  g.arc(L * 0.30, 0, H * 0.34, -1.1, 1.1);
  g.stroke();
  if (!shadow) {
    // Eye: amber iris, dark pupil, twin highlights.
    const ex = L * 0.36, ey = -H * 0.13, er = Math.max(2.2, size * 0.046);
    g.fillStyle = '#f7e8c8';
    g.beginPath(); g.arc(ex, ey, er, 0, 7); g.fill();
    g.fillStyle = '#c98a2c';
    g.beginPath(); g.arc(ex, ey, er * 0.78, 0, 7); g.fill();
    g.fillStyle = '#12222e';
    g.beginPath(); g.arc(ex + er * 0.12, ey, er * 0.48, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.arc(ex - er * 0.28, ey - er * 0.32, er * 0.26, 0, 7); g.fill();
    g.beginPath(); g.arc(ex + er * 0.34, ey + er * 0.3, er * 0.14, 0, 7); g.fill();
    // Mouth, slightly open when fighting the wiggle.
    g.strokeStyle = 'rgba(20,40,50,0.6)';
    g.lineWidth = Math.max(1.1, size * 0.016);
    g.beginPath(); g.arc(L * 0.47, H * 0.05, H * 0.10, 0.4, 2.2); g.stroke();
    // Cheek blush for the round-bodied charmers.
    if (species.shape === 'round') {
      g.fillStyle = 'rgba(240,140,120,0.4)';
      g.beginPath(); g.ellipse(L * 0.30, H * 0.12, L * 0.055, H * 0.11, 0, 0, 7); g.fill();
    }
  }

  if (species.shape === 'cat' && !shadow) {
    // Whiskers, long and unhurried.
    g.strokeStyle = 'rgba(230,228,245,0.85)';
    g.lineWidth = Math.max(1, size * 0.014);
    for (const a of [-0.35, -0.05, 0.28]) {
      g.beginPath();
      g.moveTo(L * 0.44, H * 0.04);
      g.quadraticCurveTo(L * 0.72, H * (0.04 + a), L * 0.86, H * (0.10 + a * 1.7));
      g.stroke();
    }
  }
  g.restore();
}

// Species markings: stripes, spots, patches, a moonfish glow.
function drawMarkings(g, species, L, H) {
  g.save();
  g.beginPath();
  g.moveTo(-L / 2, 0);
  g.bezierCurveTo(-L * 0.2, -H * 0.58, L * 0.28, -H * 0.52, L / 2, -H * 0.06);
  g.bezierCurveTo(L * 0.52, H * 0.10, L * 0.30, H * 0.46, -L * 0.05, H * 0.50);
  g.bezierCurveTo(-L * 0.30, H * 0.52, -L * 0.48, H * 0.30, -L / 2, 0);
  g.clip();

  if (species.id === 'perch' || species.id === 'mackerel') {
    g.fillStyle = 'rgba(24,48,40,0.38)';
    for (let i = 0; i < 5; i++) {
      const x = -L * 0.34 + i * L * 0.17;
      g.beginPath();
      g.moveTo(x, -H * 0.6); g.lineTo(x + L * 0.07, -H * 0.6);
      g.lineTo(x - L * 0.02, H * 0.55); g.lineTo(x - L * 0.09, H * 0.55);
      g.fill();
    }
  } else if (species.id === 'pike' || species.id === 'cod' || species.id === 'tench') {
    g.fillStyle = 'rgba(240,246,200,0.35)';
    for (let i = 0; i < 26; i++) {
      const x = -L * 0.45 + ((i * 37) % 90) / 100 * L;
      const y = -H * 0.35 + ((i * 53) % 70) / 100 * H;
      g.beginPath(); g.arc(x, y, Math.max(1.2, L * 0.018), 0, 7); g.fill();
    }
  } else if (species.id === 'koi') {
    g.fillStyle = '#d96a4a';
    for (const [fx, fy, r] of [[-0.28, -0.1, 0.16], [0.02, 0.12, 0.20], [0.30, -0.16, 0.13]]) {
      g.beginPath(); g.ellipse(L * fx, H * fy, L * r, H * r * 1.5, 0.4, 0, 7); g.fill();
    }
  } else if (species.id === 'sturgeon') {
    g.fillStyle = 'rgba(220,228,235,0.5)';
    for (let i = 0; i < 7; i++) {
      const x = -L * 0.4 + i * L * 0.13;
      g.beginPath();
      g.moveTo(x, -H * 0.30); g.lineTo(x + L * 0.05, -H * 0.05); g.lineTo(x, H * 0.08); g.lineTo(x - L * 0.05, -H * 0.05);
      g.fill();
    }
  } else if (species.id === 'moonfish') {
    const glow = g.createRadialGradient(0, 0, 2, 0, 0, L * 0.55);
    glow.addColorStop(0, 'rgba(255,240,190,0.75)');
    glow.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = glow;
    g.fillRect(-L / 2, -H / 2, L, H);
    g.fillStyle = 'rgba(122,95,176,0.55)';
    g.beginPath(); g.arc(-L * 0.05, -H * 0.05, H * 0.20, 0, 7); g.fill();
  } else if (species.id === 'sprat') {
    g.fillStyle = 'rgba(255,214,140,0.8)';
    g.fillRect(-L / 2, -H * 0.06, L, H * 0.12);
  }
  g.restore();
}

// Pixel length a species shows at a given weight, for scene and card alike.
export function fishPixels(species, weightKg) {
  const t = (weightKg - species.size[0]) / Math.max(0.01, species.size[1] - species.size[0]);
  return 46 + Math.min(1, Math.max(0, t)) * 120;
}
