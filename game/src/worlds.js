// World painting: six classes, each drawn to read as a place in one frame —
// banding, continents, ice caps, lava seams, rings, moons, an atmosphere rim.
// All vector, no image assets.

const STYLE = {
  gas:      { base: '#e2b866', dark: '#7d5a26', rim: 'rgba(240, 205, 140, 0.34)', band: '#f4dda6' },
  ocean:    { base: '#3d8fdc', dark: '#143a72', rim: 'rgba(120, 195, 255, 0.38)', band: '#8fd0f4' },
  ice:      { base: '#d4ebf6', dark: '#6f9db8', rim: 'rgba(200, 235, 250, 0.32)', band: '#ffffff' },
  volcanic: { base: '#93402c', dark: '#34120d', rim: 'rgba(255, 120, 60, 0.40)', band: '#ff8a3c' },
  verdant:  { base: '#5ab86a', dark: '#1f5a34', rim: 'rgba(150, 245, 165, 0.34)', band: '#b4e8b8' },
  rocky:    { base: '#b08868', dark: '#573c2b', rim: 'rgba(210, 165, 125, 0.26)', band: '#8a6a50' },
};

export function classStyle(cls) {
  return STYLE[cls];
}

export function drawWorld(ctx, world, time, isTarget, isSelected) {
  const r = world.radius;
  const style = STYLE[world.cls];

  ctx.save();
  ctx.translate(world.x, world.y);

  // Soft outer halo so the world sits in space instead of on it.
  const halo = ctx.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 1.9);
  halo.addColorStop(0, style.rim);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  if (world.hasRing) drawRing(ctx, r, false);

  // Body lit from its own light angle.
  const lx = Math.cos(world.lightAngle) * r * 0.45;
  const ly = Math.sin(world.lightAngle) * r * 0.45;
  const body = ctx.createRadialGradient(lx, ly, r * 0.1, 0, 0, r * 1.2);
  body.addColorStop(0, style.base);
  body.addColorStop(0.6, shade(style.base, -0.18));
  body.addColorStop(1, style.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail is clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  drawSurface(ctx, world, r, style, time);
  // Terminator: the night side falls off toward the light's opposite edge.
  const night = ctx.createRadialGradient(lx, ly, r * 0.55, lx, ly, r * 1.55);
  night.addColorStop(0, 'rgba(0,0,0,0)');
  night.addColorStop(1, 'rgba(0, 4, 14, 0.62)');
  ctx.fillStyle = night;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = style.rim;
  ctx.lineWidth = Math.max(2.5, r * 0.1);
  ctx.beginPath();
  ctx.arc(0, 0, r + ctx.lineWidth * 0.3, 0, Math.PI * 2);
  ctx.stroke();

  if (world.hasRing) drawRing(ctx, r, true);
  drawMoons(ctx, world, r, time);

  if (isSelected) drawSelectionBrackets(ctx, r, time);
  if (isTarget) drawScanReticle(ctx, r, time);

  ctx.restore();
}

function drawSurface(ctx, world, r, style, time) {
  let s = world.detailSeed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  if (world.cls === 'gas') {
    // Latitude bands, slightly tilted, with a storm oval.
    ctx.rotate(-0.22);
    for (let i = -5; i <= 5; i++) {
      const y = (i / 5) * r;
      const h = r * (0.07 + rand() * 0.07);
      ctx.globalAlpha = 0.22 + rand() * 0.2;
      ctx.fillStyle = i % 2 === 0 ? style.band : shade(style.base, -0.25);
      ctx.fillRect(-r * 1.2, y - h / 2, r * 2.4, h);
    }
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = shade(style.band, -0.1);
    ctx.beginPath();
    ctx.ellipse(r * 0.25, r * 0.28, r * 0.24, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.rotate(0.22);
    return;
  }

  if (world.cls === 'ocean' || world.cls === 'verdant') {
    // Continents: overlapping blobs in a land colour, plus polar caps.
    const land = world.cls === 'ocean' ? '#4f9a5a' : '#2f7a4a';
    ctx.fillStyle = land;
    for (let i = 0; i < 6; i++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * r * 0.7;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * (0.16 + rand() * 0.22), r * (0.12 + rand() * 0.18), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#f4fbff';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.86, r * 0.6, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, r * 0.88, r * 0.5, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloud streaks.
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse((rand() - 0.5) * r * 1.4, (rand() - 0.5) * r * 1.4, r * (0.2 + rand() * 0.25), r * 0.05, rand() * 0.6 - 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }

  if (world.cls === 'volcanic') {
    // Dark crust plates with glowing seams between them.
    ctx.fillStyle = '#2a0f0b';
    for (let i = 0; i < 7; i++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * r * 0.75;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.12 + rand() * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = style.band;
    ctx.lineWidth = Math.max(1.5, r * 0.045);
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      const a = rand() * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * r * 0.1, Math.sin(a) * r * 0.1);
      ctx.quadraticCurveTo((rand() - 0.5) * r, (rand() - 0.5) * r, (rand() - 0.5) * r * 1.5, (rand() - 0.5) * r * 1.5);
      ctx.stroke();
    }
    // Hot spots pulse slowly.
    const pulse = 0.6 + 0.4 * Math.sin(time * 2 + world.detailSeed);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd27a';
    for (let i = 0; i < 3; i++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * r * 0.6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }

  if (world.cls === 'ice') {
    // Crevasse lines across a bright shell.
    ctx.strokeStyle = shade(style.dark, -0.1);
    ctx.lineWidth = Math.max(1.2, r * 0.035);
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo((rand() - 0.5) * r * 1.8, (rand() - 0.5) * r * 1.8);
      ctx.lineTo((rand() - 0.5) * r * 1.8, (rand() - 0.5) * r * 1.8);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = style.band;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc((rand() - 0.5) * r * 1.4, (rand() - 0.5) * r * 1.4, r * (0.08 + rand() * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }

  // Rocky: craters of mixed size.
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.8;
    const cr = r * (0.06 + rand() * 0.14);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = shade(style.dark, -0.12);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = shade(style.base, 0.12);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d - cr * 0.25, Math.sin(a) * d - cr * 0.25, cr * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRing(ctx, r, frontHalf) {
  ctx.save();
  ctx.rotate(-0.42);
  const from = frontHalf ? 0 : Math.PI;
  const to = frontHalf ? Math.PI : Math.PI * 2;
  ctx.strokeStyle = 'rgba(236, 212, 168, 0.58)';
  ctx.lineWidth = r * 0.24;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.8, r * 0.56, 0, from, to);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 240, 208, 0.32)';
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 2.12, r * 0.68, 0, from, to);
  ctx.stroke();
  ctx.restore();
}

function drawMoons(ctx, world, r, time) {
  for (let i = 0; i < world.moons; i++) {
    const orbit = r * (1.55 + i * 0.38);
    const a = time * (0.25 + i * 0.08) + i * 2.1 + world.detailSeed;
    const mx = Math.cos(a) * orbit;
    const my = Math.sin(a) * orbit * 0.55;
    ctx.strokeStyle = 'rgba(160, 200, 235, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, orbit, orbit * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c9d6e4';
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(3, r * 0.11), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSelectionBrackets(ctx, r, time) {
  const g = r * 1.55 + Math.sin(time * 3) * 2;
  ctx.strokeStyle = 'rgba(255, 214, 120, 0.95)';
  ctx.lineWidth = 2;
  const c = r * 0.4;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(sx * g, sy * (g - c));
    ctx.lineTo(sx * g, sy * g);
    ctx.lineTo(sx * (g - c), sy * g);
    ctx.stroke();
  }
}

function drawScanReticle(ctx, r, time) {
  const pulse = 1 + 0.07 * Math.sin(time * 7);
  ctx.strokeStyle = 'rgba(120, 255, 205, 0.95)';
  ctx.lineWidth = 2.5;
  const g = r * 1.45 * pulse;
  for (let q = 0; q < 4; q++) {
    const start = q * Math.PI / 2 + time * 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, g, start, start + Math.PI / 4);
    ctx.stroke();
  }
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + Math.round(255 * amount)));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + Math.round(255 * amount)));
  const b = Math.max(0, Math.min(255, (n & 255) + Math.round(255 * amount)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
