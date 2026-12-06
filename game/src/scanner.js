// The deep scanner: lock range, pulse animation, discovery hand-off.
// A scan costs a little fuel and answers the map — the game's heartbeat.

import { CONFIG } from './config.js';

export function createScanner() {
  return {
    active: null,     // { target, elapsed }
    lastPulse: null,  // fading ring left behind by the last finished scan
  };
}

export function nearestScannable(ship, sector) {
  let best = null;
  let bestDist = Infinity;
  for (const body of [...sector.worlds, ...sector.beacons]) {
    if (body.discovered) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (d < CONFIG.scanRange && d < bestDist) {
      best = body;
      bestDist = d;
    }
  }
  return best;
}

export function startScan(scanner, target) {
  if (scanner.active) return false;
  scanner.active = { target, elapsed: 0 };
  return true;
}

// Returns the body whose scan just finished, or null while one is running.
export function updateScanner(scanner, dt) {
  if (scanner.lastPulse) {
    scanner.lastPulse.age += dt;
    if (scanner.lastPulse.age > 0.9) scanner.lastPulse = null;
  }
  if (!scanner.active) return null;
  scanner.active.elapsed += dt;
  if (scanner.active.elapsed >= CONFIG.scanDuration) {
    const target = scanner.active.target;
    scanner.lastPulse = { x: target.x, y: target.y, radius: target.radius, age: 0 };
    scanner.active = null;
    return target;
  }
  return null;
}

export function drawScanBeam(ctx, scanner, ship, time) {
  if (scanner.lastPulse) {
    const p = scanner.lastPulse;
    const t = p.age / 0.9;
    ctx.strokeStyle = `rgba(130, 255, 210, ${0.8 * (1 - t)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + t * 120, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (!scanner.active) return;

  const target = scanner.active.target;
  const t = scanner.active.elapsed / CONFIG.scanDuration;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);

  // A fan of pulses travelling from the nose to the body.
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ang);
  for (let i = 0; i < 4; i++) {
    const p = (t * 2 + i * 0.25) % 1;
    const r = 30 + p * (dist - 30);
    ctx.strokeStyle = `rgba(120, 255, 205, ${0.65 * (1 - p)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, -0.32, 0.32);
    ctx.stroke();
  }
  ctx.restore();

  // Progress arc closing around the body, with a live readout.
  const rr = Math.max(target.radius * 1.5, 36);
  ctx.strokeStyle = 'rgba(120, 255, 210, 0.95)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(target.x, target.y, rr, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
  ctx.stroke();

  ctx.font = 'bold 11px "Menlo", monospace';
  ctx.fillStyle = '#8affd6';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${Math.round(t * 100)}%`, target.x, target.y - rr - 12);
}

export function drawScanRange(ctx, ship, bounds) {
  ctx.save();
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = 'rgba(120, 255, 205, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, CONFIG.scanRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  if (!bounds) return;
  const x = ship.x - CONFIG.scanRange * 0.72;
  const y = ship.y + CONFIG.scanRange * 0.72;
  if (x < bounds.minX + 340 || y > bounds.maxY - 120) return;
  ctx.font = '10px "Menlo", monospace';
  ctx.fillStyle = 'rgba(140, 255, 215, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN RANGE', x, y);
}

export function drawScanHint(ctx, target, time) {
  if (!target || target.discovered) return;
  const bob = Math.sin(time * 3.2) * 4;
  ctx.font = '11px "Menlo", monospace';
  ctx.fillStyle = '#d8f0ff';
  ctx.textAlign = 'center';
  ctx.fillText('E — SCAN', target.x, target.y - target.radius - 30 + bob);
}
