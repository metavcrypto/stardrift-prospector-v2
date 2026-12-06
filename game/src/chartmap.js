// The sector map: a corner minimap with a legend, and the full-screen chart
// the M key opens. Both draw the same world state at different scales.

import { CONFIG } from './config.js';
import { panel } from './logbook.js';
import { reachRadii } from './route.js';

function mapTransform(cx, cy, radius) {
  const scale = radius / CONFIG.sectorRadius;
  return (wx, wy) => [cx + wx * scale, cy + wy * scale];
}

function drawChartContents(ctx, game, cx, cy, radius, showLabels) {
  const to = mapTransform(cx, cy, radius);
  const scale = radius / CONFIG.sectorRadius;

  // Sector rim and range rings of the home star.
  ctx.strokeStyle = 'rgba(90, 180, 255, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = 'rgba(90, 180, 255, 0.22)';
  for (const ring of [0.33, 0.66]) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * ring, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Belts as arcs of dots.
  for (const belt of game.sector.belts) {
    ctx.strokeStyle = 'rgba(190, 170, 150, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, belt.dist * scale, belt.center - belt.span / 2, belt.center + belt.span / 2);
    ctx.stroke();
  }

  // Home star.
  const [hx, hy] = to(0, 0);
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  for (const world of game.sector.worlds) {
    const [px, py] = to(world.x, world.y);
    ctx.fillStyle = world.discovered ? '#7fe0b8' : 'rgba(165, 190, 215, 0.75)';
    ctx.beginPath();
    ctx.arc(px, py, world.discovered ? 3.2 : 2.4, 0, Math.PI * 2);
    ctx.fill();
    if (showLabels && world.discovered) {
      ctx.font = '10px "Menlo", monospace';
      ctx.fillStyle = 'rgba(160, 230, 200, 0.9)';
      ctx.textAlign = 'left';
      ctx.fillText(world.name, px + 7, py + 3);
    }
  }

  for (const beacon of game.sector.beacons) {
    const [bx, by] = to(beacon.x, beacon.y);
    ctx.fillStyle = beacon.discovered ? '#ffb45c' : 'rgba(255, 180, 92, 0.7)';
    ctx.beginPath();
    ctx.moveTo(bx, by - 5);
    ctx.lineTo(bx + 5, by);
    ctx.lineTo(bx, by + 5);
    ctx.lineTo(bx - 5, by);
    ctx.closePath();
    ctx.fill();
    if (showLabels) {
      const targeted = game.sector.contracts.some((c) => !c.done && c.target === beacon);
      ctx.font = '10px "Menlo", monospace';
      ctx.fillStyle = targeted ? '#ffd98a' : 'rgba(255, 205, 150, 0.9)';
      ctx.textAlign = 'left';
      ctx.fillText(`${targeted ? '★ ' : ''}${beacon.name}`, bx + 8, by + 3);
    }
  }

  // Contract targets.
  for (const contract of game.sector.contracts) {
    if (contract.done) continue;
    const [tx, ty] = to(contract.target.x, contract.target.y);
    ctx.strokeStyle = 'rgba(255, 217, 138, 0.95)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(tx, ty, 7, 0, Math.PI * 2);
    ctx.stroke();
    if (showLabels && contract.target.kind === 'world') {
      ctx.font = '10px "Menlo", monospace';
      ctx.fillStyle = '#ffd98a';
      ctx.textAlign = 'left';
      ctx.fillText(`★ ${contract.target.name}`, tx + 10, ty - 6);
    }
  }

  // Ship, its reach, and the plotted course.
  const [sx, sy] = to(game.ship.x, game.ship.y);
  const { oneWay } = reachRadii(game.fuel);
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, oneWay * scale, 0, Math.PI * 2);
  ctx.stroke();

  if (game.selected) {
    const [tx, ty] = to(game.selected.x, game.selected.y);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(130, 255, 200, 0.75)';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.cos(game.ship.angle) * 10, sy + Math.sin(game.ship.angle) * 10);
  ctx.stroke();
}

function drawLegend(ctx, x, y) {
  ctx.font = '10px "Menlo", monospace';
  ctx.textAlign = 'left';
  const items = [
    ['#7fe0b8', 'charted'],
    ['rgba(165, 190, 215, 0.9)', 'uncharted'],
    ['#ffb45c', 'beacon'],
    ['#ffd98a', 'contract'],
  ];
  let cursor = x;
  for (const [color, label] of items) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cursor + 4, y - 3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190, 215, 235, 0.9)';
    ctx.fillText(label, cursor + 11, y);
    cursor += 22 + ctx.measureText(label).width;
  }
}

export function drawMinimap(ctx, game, x, y, w, h) {
  panel(ctx, x, y, w, h);
  ctx.font = 'bold 11px "Menlo", monospace';
  ctx.fillStyle = '#7fe0ff';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 10, y + 17);
  ctx.font = '10px "Menlo", monospace';
  ctx.fillStyle = 'rgba(160, 200, 230, 0.8)';
  ctx.textAlign = 'right';
  ctx.fillText('M — full chart', x + w - 10, y + 17);

  const radius = Math.min(w - 28, h - 62) / 2;
  drawChartContents(ctx, game, x + w / 2, y + 26 + radius, radius, false);
  drawLegend(ctx, x + 10, y + h - 12);
}

// The full chart: the whole sector, every world by class, contracts named,
// the ship's reach to scale, and a summary column of what is still out there.
export function drawFullChart(ctx, game, viewW, viewH, time) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.92)';
  ctx.fillRect(0, 0, viewW, viewH);

  const w = Math.min(viewW - 60, 1180);
  const h = Math.min(viewH - 60, 740);
  const x = (viewW - w) / 2;
  const y = (viewH - h) / 2;
  panel(ctx, x, y, w, h);

  ctx.textAlign = 'left';
  ctx.font = 'bold 17px "Menlo", monospace';
  ctx.fillStyle = '#7fe0ff';
  ctx.fillText(`SECTOR CHART · ${game.sectorCode}`, x + 22, y + 32);
  ctx.font = '12px "Menlo", monospace';
  ctx.fillStyle = 'rgba(190, 220, 240, 0.9)';
  ctx.fillText('the rim pays best — data and credits grow with distance from home', x + 22, y + 52);

  const columnW = 300;
  const radius = Math.min(w - columnW - 90, h - 130) / 2;
  const cx = x + 30 + radius;
  const cy = y + 70 + radius;
  drawChartContents(ctx, game, cx, cy, radius, true);
  drawLegend(ctx, x + 22, y + h - 18);

  // Summary column: what is left to find, and what it pays.
  const sx = x + w - columnW - 20;
  let sy = y + 92;
  ctx.font = 'bold 12px "Menlo", monospace';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('STILL TO CHART', sx, sy);
  sy += 20;
  ctx.font = '11px "Menlo", monospace';
  const counts = {};
  for (const world of game.sector.worlds) {
    if (world.discovered) continue;
    counts[world.cls] = (counts[world.cls] || 0) + 1;
  }
  for (const [cls, count] of Object.entries(counts)) {
    const info = CONFIG.classes[cls];
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${count} × ${info.label.toLowerCase()}`, sx, sy);
    ctx.fillStyle = 'rgba(170, 205, 235, 0.85)';
    ctx.textAlign = 'right';
    ctx.fillText(`${info.fuel}f · ${info.data}d · ${info.credits}cr`, sx + columnW - 20, sy);
    ctx.textAlign = 'left';
    sy += 17;
  }

  sy += 14;
  ctx.font = 'bold 12px "Menlo", monospace';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('OPEN CONTRACTS', sx, sy);
  sy += 20;
  ctx.font = '11px "Menlo", monospace';
  for (const contract of game.sector.contracts) {
    const target = contract.target;
    const dist = Math.round(Math.hypot(target.x - game.ship.x, target.y - game.ship.y));
    ctx.fillStyle = contract.done ? '#7fe0a8' : '#ffffff';
    ctx.fillText(`${contract.done ? '✓' : '▸'} ${target.name}`, sx, sy);
    ctx.fillStyle = contract.done ? '#7fe0a8' : '#ffe29a';
    ctx.textAlign = 'right';
    ctx.fillText(contract.done ? 'PAID' : `${dist}u · +${contract.reward}cr`, sx + columnW - 20, sy);
    ctx.textAlign = 'left';
    sy += 16;
    ctx.fillStyle = 'rgba(170, 205, 235, 0.8)';
    ctx.fillText(contract.title, sx + 14, sy);
    sy += 20;
  }

  sy += 8;
  ctx.font = 'bold 12px "Menlo", monospace';
  ctx.fillStyle = '#7fe0ff';
  ctx.fillText('YOUR REACH', sx, sy);
  sy += 20;
  ctx.font = '11px "Menlo", monospace';
  ctx.fillStyle = '#ffffff';
  const { oneWay, roundTrip } = reachRadii(game.fuel);
  ctx.fillText(`tank reaches ${Math.round(oneWay)}u one way`, sx, sy);
  sy += 16;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`safe return inside ${Math.round(roundTrip)}u`, sx, sy);

  ctx.font = '12px "Menlo", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText('M or ENTER — back to the cockpit', x + w - 22, y + h - 18);
}
