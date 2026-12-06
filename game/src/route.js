// Route planning: the fuel range rings, the plotted course to the selected
// body, and the leg arithmetic the target panel shows. This module is what
// turns "where next" into a decision the player can read off the screen.

import { CONFIG } from './config.js';
import { fuelForDistance } from './ship.js';

// How far the tank reaches one way, and how far it reaches and still gets
// home. Both are drawn as rings around the ship.
export function reachRadii(fuel) {
  const oneWay = fuel / CONFIG.fuelPerPixel;
  return { oneWay, roundTrip: oneWay / 2 };
}

// Everything the target panel needs about a leg from the ship to a body.
export function planLeg(ship, body, fuel) {
  const out = Math.hypot(body.x - ship.x, body.y - ship.y);
  const home = Math.hypot(body.x, body.y);
  const outCost = fuelForDistance(out);
  const homeCost = fuelForDistance(home);
  const reserve = fuel - outCost;
  const safeReturn = reserve >= homeCost;
  return {
    out,
    home,
    outCost,
    homeCost,
    reserve,
    safeReturn,
    verdict: safeReturn ? 'SAFE RETURN' : reserve > 0 ? 'ONE WAY — REFUEL THERE' : 'OUT OF RANGE',
  };
}

export function drawRangeRings(ctx, ship, fuel, bounds) {
  const { oneWay, roundTrip } = reachRadii(fuel);
  ctx.save();
  ctx.translate(ship.x, ship.y);

  // One-way reach: faint, the edge of the tank.
  ctx.setLineDash([10, 12]);
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, oneWay, 0, Math.PI * 2);
  ctx.stroke();

  // Round-trip reach: the line that matters when you want to get home.
  ctx.setLineDash([4, 8]);
  ctx.strokeStyle = 'rgba(255, 200, 110, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, roundTrip, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Each ring is labelled at the first point of it that is on screen.
  labelRing(ctx, ship, roundTrip, `SAFE RETURN ${Math.round(roundTrip)}u`, 'rgba(255, 210, 130, 0.9)', bounds);
  labelRing(ctx, ship, oneWay, `TANK REACH ${Math.round(oneWay)}u`, 'rgba(150, 210, 255, 0.8)', bounds);
}

function labelRing(ctx, ship, radius, text, color, bounds) {
  if (!bounds) return;
  const angles = [2.5, -2.5, 2.1, -2.1, 0.6, -0.6, 1.4, -1.4];
  for (const angle of angles) {
    const x = ship.x + Math.cos(angle) * radius;
    const y = ship.y + Math.sin(angle) * radius;
    if (x < bounds.minX + 80 || x > bounds.maxX - 80 || y < bounds.minY + 110 || y > bounds.maxY - 90) continue;
    ctx.font = '10px "Menlo", monospace';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y - 6);
    return;
  }
}

// The plotted course: a dashed line from the ship to the selected body with
// the fuel cost of the leg written on it.
export function drawCourse(ctx, ship, body, plan, time) {
  if (!body || !plan) return;
  ctx.save();
  ctx.setLineDash([12, 8]);
  ctx.lineDashOffset = -time * 40;
  ctx.strokeStyle = plan.safeReturn ? 'rgba(130, 255, 200, 0.8)' : 'rgba(255, 170, 90, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(body.x, body.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cost chip beside the line, clear of the target's own name plate.
  const along = 0.36;
  const nx = -(body.y - ship.y) / (Math.hypot(body.x - ship.x, body.y - ship.y) || 1);
  const ny = (body.x - ship.x) / (Math.hypot(body.x - ship.x, body.y - ship.y) || 1);
  const mx = ship.x + (body.x - ship.x) * along + nx * 26;
  const my = ship.y + (body.y - ship.y) * along + ny * 26;
  const text = `${Math.round(plan.out)}u · ~${Math.round(plan.outCost)} fuel`;
  ctx.font = '11px "Menlo", monospace';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(8, 14, 26, 0.9)';
  ctx.strokeStyle = plan.safeReturn ? 'rgba(130, 255, 200, 0.7)' : 'rgba(255, 170, 90, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mx - w / 2, my - 11, w, 20, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = plan.safeReturn ? '#a8ffd8' : '#ffc890';
  ctx.textAlign = 'center';
  ctx.fillText(text, mx, my + 3);
  ctx.restore();
}

// Name plates under every body in view: what it is, what it pays, and what
// the leg costs. This is the map's readable layer.
export function drawBodyLabel(ctx, body, ship, isSelected, time) {
  const y = body.y + body.radius + 20;
  ctx.textAlign = 'center';

  ctx.font = 'bold 13px "Menlo", monospace';
  ctx.fillStyle = body.discovered ? '#9ff0c8' : '#ffffff';
  ctx.fillText(body.name.toUpperCase(), body.x, y);

  ctx.font = '11px "Menlo", monospace';
  if (body.kind === 'beacon') {
    ctx.fillStyle = '#ffcf9a';
    ctx.fillText(body.discovered ? 'beacon · recovered' : 'lost beacon · signal', body.x, y + 15);
    return;
  }

  const info = CONFIG.classes[body.cls];
  if (body.discovered) {
    ctx.fillStyle = '#8fe0b8';
    ctx.fillText(`${info.label.toLowerCase()} · charted ✓`, body.x, y + 15);
    return;
  }

  const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
  const cost = fuelForDistance(dist);
  const affordable = cost <= 100;
  ctx.fillStyle = isSelected ? '#ffe29a' : '#b8d4ea';
  ctx.fillText(`${info.label.toLowerCase()} · ${Math.round(dist)}u · ~${Math.round(cost)} fuel`, body.x, y + 15);
  if (!affordable) {
    ctx.fillStyle = '#ff9a8a';
    ctx.fillText('beyond one tank', body.x, y + 29);
  }
}
