// Survey contracts: the reason to pick one world over another. Each names a
// target, pays credits when it is charted, and is marked on the map.

import { CONFIG } from './config.js';
import { panel } from './logbook.js';

export function contractFor(contracts, body) {
  return contracts.find((c) => c.target === body && !c.done) || null;
}

// Pays out every contract whose target was just surveyed. Returns the total.
export function settleContracts(contracts, body) {
  let paid = 0;
  for (const contract of contracts) {
    if (contract.done || contract.target !== body) continue;
    contract.done = true;
    paid += contract.reward;
  }
  return paid;
}

export function drawContractPanel(ctx, contracts, x, y, w) {
  const h = 34 + contracts.length * 30 + 8;
  panel(ctx, x, y, w, h);

  ctx.textAlign = 'left';
  ctx.font = 'bold 12px "Menlo", monospace';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('SURVEY CONTRACTS', x + 12, y + 20);
  ctx.font = '10px "Menlo", monospace';
  ctx.fillStyle = 'rgba(160, 200, 230, 0.8)';
  ctx.textAlign = 'right';
  ctx.fillText('paid on completion', x + w - 12, y + 20);

  ctx.textAlign = 'left';
  contracts.forEach((contract, i) => {
    const ry = y + 42 + i * 30;
    ctx.font = '11px "Menlo", monospace';
    ctx.fillStyle = contract.done ? '#7fe0a8' : '#ffd98a';
    ctx.fillText(contract.done ? '✓' : '▸', x + 12, ry);
    ctx.fillStyle = contract.done ? 'rgba(190, 230, 210, 0.75)' : '#ffffff';
    ctx.fillText(contract.title, x + 28, ry);
    ctx.font = '10px "Menlo", monospace';
    ctx.fillStyle = 'rgba(170, 205, 235, 0.8)';
    ctx.fillText(contract.detail, x + 28, ry + 13);
    ctx.font = '11px "Menlo", monospace';
    ctx.fillStyle = contract.done ? '#7fe0a8' : '#ffe29a';
    ctx.textAlign = 'right';
    ctx.fillText(contract.done ? 'PAID' : `+${contract.reward} cr`, x + w - 12, ry);
    ctx.textAlign = 'left';
  });
  return h;
}

// Marks contract targets on the map with a small star.
export function drawContractMarks(ctx, contracts, time) {
  for (const contract of contracts) {
    if (contract.done) continue;
    const t = contract.target;
    const r = t.radius + 26 + Math.sin(time * 2.4) * 2;
    ctx.strokeStyle = 'rgba(255, 217, 138, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 10px "Menlo", monospace';
    ctx.fillStyle = '#ffd98a';
    ctx.textAlign = 'center';
    ctx.fillText('★ CONTRACT', t.x, t.y - r - 8);
  }
}

export function contractSummary(contracts) {
  const open = contracts.filter((c) => !c.done).length;
  return `${contracts.length - open}/${contracts.length} paid`;
}

export function classInfo(cls) {
  return CONFIG.classes[cls];
}
