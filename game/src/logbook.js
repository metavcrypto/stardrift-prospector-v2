// The discovery log: every find, payment and contract payout, stamped with
// mission time. It is the record of what the survey has found so far.

import { CONFIG } from './config.js';

export function createLogbook() {
  return { entries: [] };
}

export function formatMissionTime(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `T+${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function pushEntry(logbook, missionTime, kind, title, detail) {
  logbook.entries.push({
    stamp: formatMissionTime(missionTime),
    kind,          // find | beacon | contract | depot | info
    title,
    detail,
  });
  if (logbook.entries.length > 40) logbook.entries.shift();
}

const KIND_COLOR = {
  find: '#8fe0b8',
  beacon: '#ffcf9a',
  contract: '#ffe29a',
  depot: '#9fd8ff',
  info: '#b8d4ea',
};

export function drawLogPanel(ctx, logbook, x, y, w, time) {
  const rows = logbook.entries.slice(-CONFIG.logVisible);
  const h = 34 + Math.max(rows.length, 3) * 32 + 8;
  panel(ctx, x, y, w, h);

  ctx.textAlign = 'left';
  ctx.font = 'bold 12px "Menlo", monospace';
  ctx.fillStyle = '#7fe0ff';
  ctx.fillText('SURVEY LOG', x + 12, y + 20);
  ctx.font = '11px "Menlo", monospace';
  ctx.fillStyle = 'rgba(160, 200, 230, 0.8)';
  ctx.textAlign = 'right';
  ctx.fillText('what the survey has found', x + w - 12, y + 20);

  const textWidth = w - 78;
  ctx.textAlign = 'left';
  rows.forEach((entry, i) => {
    const ry = y + 40 + i * 32;
    ctx.font = '10px "Menlo", monospace';
    ctx.fillStyle = 'rgba(150, 185, 215, 0.75)';
    ctx.fillText(entry.stamp, x + 12, ry);

    ctx.font = '11px "Menlo", monospace';
    ctx.fillStyle = KIND_COLOR[entry.kind] || '#d5e8f5';
    ctx.fillText(fit(ctx, entry.title, textWidth), x + 66, ry);

    ctx.fillStyle = 'rgba(205, 225, 240, 0.82)';
    ctx.fillText(fit(ctx, entry.detail, textWidth), x + 66, ry + 13);
  });

  if (rows.length === 0) {
    ctx.fillStyle = 'rgba(160, 190, 220, 0.6)';
    ctx.fillText('no finds yet — fly to a world and scan it', x + 12, y + 44);
  }
  return h;
}

// Trims a line to the width it has, with an ellipsis, so no panel overflows.
function fit(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text.length;
  while (cut > 4 && ctx.measureText(`${text.slice(0, cut)}…`).width > maxWidth) cut -= 1;
  return `${text.slice(0, cut)}…`;
}

// Shared panel chrome: dark glass, cyan hairline, bright corner ticks.
export function panel(ctx, x, y, w, h) {  ctx.fillStyle = 'rgba(7, 13, 25, 0.86)';
  ctx.strokeStyle = 'rgba(90, 195, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(150, 240, 255, 0.95)';
  ctx.lineWidth = 1.5;
  const c = 9;
  ctx.beginPath();
  ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y);
  ctx.moveTo(x + w - c, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - c);
  ctx.stroke();
}
