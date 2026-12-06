// Heads-up display: the resource bar, the target panel, the objective strip,
// the discovery card and the title and debrief screens.

import { CONFIG } from './config.js';
import { panel } from './logbook.js';
import { formatMissionTime } from './logbook.js';

export function createHud() {
  return {
    card: null,       // the discovery card currently on screen
    toast: null,      // short status line, e.g. contract paid
  };
}

export function showCard(hud, body, gains) {
  hud.card = {
    name: body.name,
    kind: body.kind,
    cls: body.cls,
    fuel: gains.fuel,
    data: gains.data,
    credits: gains.credits,
    bonus: gains.bonus,
    contract: gains.contract,
    age: 0,
  };
}

export function showToast(hud, text, color) {
  hud.toast = { text, color: color || '#ffe29a', age: 0 };
}

export function updateHud(hud, dt) {
  if (hud.card) {
    hud.card.age += dt;
    if (hud.card.age > 4.2) hud.card = null;
  }
  if (hud.toast) {
    hud.toast.age += dt;
    if (hud.toast.age > 3.5) hud.toast = null;
  }
}

// ---- resource bar ----------------------------------------------------------

export function drawResourceBar(ctx, game, viewW) {
  const w = Math.min(800, viewW - 24);
  const x = 12;
  const y = 12;
  panel(ctx, x, y, w, 62);

  ctx.textAlign = 'left';
  ctx.font = 'bold 11px "Menlo", monospace';
  ctx.fillStyle = '#7fe0ff';
  ctx.fillText(game.shipClass.toUpperCase(), x + 14, y + 19);
  ctx.font = '10px "Menlo", monospace';
  ctx.fillStyle = 'rgba(160, 200, 230, 0.8)';
  ctx.fillText(`sector ${game.sectorCode}`, x + 14, y + 34);

  // Fuel: the number that shapes every route.
  const fuelX = x + 200;
  const fuelW = 210;
  ctx.font = '10px "Menlo", monospace';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('FUEL', fuelX, y + 19);
  ctx.font = 'bold 17px "Menlo", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.max(0, Math.ceil(game.fuel))}`, fuelX + fuelW, y + 21);
  ctx.font = '10px "Menlo", monospace';
  ctx.fillStyle = 'rgba(160, 200, 230, 0.8)';
  ctx.fillText(`/${CONFIG.fuelMax}`, fuelX + fuelW + 26, y + 21);

  const frac = Math.max(0, Math.min(1, game.fuel / CONFIG.fuelMax));
  ctx.fillStyle = 'rgba(30, 45, 70, 0.95)';
  ctx.fillRect(fuelX, y + 30, fuelW, 12);
  ctx.fillStyle = frac > 0.35 ? '#5fe0a0' : frac > 0.15 ? '#ffd166' : '#ff6b6b';
  ctx.fillRect(fuelX, y + 30, fuelW * frac, 12);
  ctx.fillStyle = 'rgba(7, 13, 25, 0.7)';
  for (let i = 1; i < 10; i++) ctx.fillRect(fuelX + (fuelW / 10) * i, y + 30, 1, 12);
  ctx.textAlign = 'left';
  ctx.font = '10px "Menlo", monospace';
  ctx.fillStyle = 'rgba(160, 200, 230, 0.8)';
  ctx.fillText(`reach ${Math.round(game.fuel / CONFIG.fuelPerPixel)}u`, fuelX, y + 55);

  // The other three figures the player watches.
  const figures = [
    ['DATA', `${game.data}`, '#8fe0ff'],
    ['CREDITS', `${game.credits}`, '#ffd98a'],
    ['CHARTED', `${game.charted}/${game.totalBodies}`, '#8fe0b8'],
    ['MISSION', formatMissionTime(game.missionTime), '#ffffff'],
  ];
  let cursor = fuelX + fuelW + 52;
  for (const [label, value, color] of figures) {
    ctx.font = '10px "Menlo", monospace';
    ctx.fillStyle = 'rgba(160, 200, 230, 0.85)';
    ctx.fillText(label, cursor, y + 19);
    ctx.font = 'bold 16px "Menlo", monospace';
    ctx.fillStyle = color;
    ctx.fillText(value, cursor, y + 40);
    cursor += Math.max(68, ctx.measureText(value).width + 22);
  }
}

// ---- target panel ----------------------------------------------------------

export function drawTargetPanel(ctx, game, x, y, w) {
  const body = game.selected;
  const h = 150;
  panel(ctx, x, y, w, h);

  ctx.textAlign = 'left';
  if (!body) {
    ctx.font = 'bold 12px "Menlo", monospace';
    ctx.fillStyle = '#7fe0ff';
    ctx.fillText('NAV TARGET', x + 12, y + 20);
    ctx.font = '11px "Menlo", monospace';
    ctx.fillStyle = 'rgba(190, 215, 235, 0.85)';
    ctx.fillText('click a world or beacon to plot a course', x + 12, y + 44);
    ctx.fillText('the panel shows the fuel the leg costs', x + 12, y + 62);
    ctx.fillText('and whether you can still get home', x + 12, y + 80);
    return h;
  }

  const plan = game.plan;
  const info = body.kind === 'world' ? CONFIG.classes[body.cls] : null;

  ctx.font = 'bold 12px "Menlo", monospace';
  ctx.fillStyle = '#7fe0ff';
  ctx.fillText('NAV TARGET', x + 12, y + 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = body.discovered ? '#8fe0b8' : '#ffd98a';
  ctx.fillText(body.discovered ? 'CHARTED' : 'UNCHARTED', x + w - 12, y + 20);

  ctx.textAlign = 'left';
  ctx.font = 'bold 16px "Menlo", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(body.name.toUpperCase(), x + 12, y + 44);
  ctx.font = '11px "Menlo", monospace';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(info ? `${info.label} · ${Math.round(Math.hypot(body.x, body.y))}u from home` : 'Lost signal beacon · deep void', x + 12, y + 62);

  ctx.fillStyle = 'rgba(205, 225, 240, 0.9)';
  const yields = info
    ? `yields ${info.fuel} fuel · ${info.data} data · ${info.credits} cr`
    : `yields ${CONFIG.beaconFuel} fuel · ${CONFIG.beaconData} data · ${CONFIG.beaconCredits} cr`;
  ctx.fillText(yields, x + 12, y + 82);
  ctx.fillStyle = 'rgba(170, 205, 235, 0.85)';
  ctx.fillText(info ? info.hazard : 'signal strength falls off with distance', x + 12, y + 100);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(`leg ${Math.round(plan.out)}u · ~${Math.round(plan.outCost)} fuel out · ~${Math.round(plan.homeCost)} home`, x + 12, y + 120);

  ctx.font = 'bold 11px "Menlo", monospace';
  ctx.fillStyle = plan.safeReturn ? '#7fe0a8' : plan.reserve > 0 ? '#ffb45c' : '#ff7a6b';
  ctx.fillText(`reserve ${Math.round(Math.max(0, plan.reserve))} · ${plan.verdict}`, x + 12, y + 139);

  if (game.selectedContract) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(`★ +${game.selectedContract.reward} cr`, x + w - 12, y + 139);
  }
  return h;
}

// ---- objective strip -------------------------------------------------------

export function drawObjectiveBar(ctx, game, x, y, w) {
  const h = 44;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = 'bold 10px "Menlo", monospace';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('NEXT', x + 12, y + 17);
  ctx.font = '12px "Menlo", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(game.objective, x + 50, y + 18);
  ctx.font = '11px "Menlo", monospace';
  ctx.fillStyle = 'rgba(190, 220, 240, 0.9)';
  ctx.fillText(game.objectiveDetail, x + 12, y + 35);
  return h;
}

export function drawControlsBar(ctx, viewW, viewH) {
  ctx.font = '11px "Menlo", monospace';
  ctx.fillStyle = 'rgba(170, 205, 235, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('W thrust · S brake · E scan · click a world to plot a course · wheel zoom · M chart', viewW / 2, viewH - 12);
}

// ---- discovery card --------------------------------------------------------

export function drawDiscoveryCard(ctx, hud, viewW) {
  const card = hud.card;
  if (!card) return;
  const t = card.age;
  const slide = t < 0.25 ? (1 - t / 0.25) * 40 : 0;
  const fade = t > 3.6 ? Math.max(0, 1 - (t - 3.6) / 0.6) : 1;
  const w = 460;
  const x = (viewW - w) / 2;
  const y = 92 + slide;

  ctx.globalAlpha = fade;
  panel(ctx, x, y, w, 96);

  ctx.textAlign = 'left';
  ctx.font = 'bold 12px "Menlo", monospace';
  ctx.fillStyle = '#7dffc9';
  ctx.fillText(card.kind === 'beacon' ? '✦ BEACON RECOVERED' : '✦ NEW WORLD CHARTED', x + 16, y + 22);

  ctx.textAlign = 'right';
  ctx.font = 'bold 12px "Menlo", monospace';
  ctx.fillStyle = '#ffe29a';
  ctx.fillText(card.bonus > 1 ? `×${card.bonus.toFixed(1)} deep-void bonus` : 'inner sector', x + w - 16, y + 22);

  ctx.textAlign = 'left';
  ctx.font = 'bold 17px "Menlo", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(card.name.toUpperCase(), x + 16, y + 48);
  ctx.font = '11px "Menlo", monospace';
  ctx.fillStyle = '#9fd8ff';
  const info = card.cls ? CONFIG.classes[card.cls] : null;
  ctx.fillText(info ? info.hazard : 'signal decoded — coordinates logged', x + 16, y + 66);

  ctx.font = 'bold 12px "Menlo", monospace';
  ctx.fillStyle = '#6ee7a0';
  ctx.fillText(`+${card.fuel} fuel`, x + 16, y + 86);
  ctx.fillStyle = '#8fe0ff';
  ctx.fillText(`+${card.data} data`, x + 110, y + 86);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`+${card.credits} credits`, x + 200, y + 86);
  if (card.contract) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe29a';
    ctx.fillText(`★ contract +${card.contract} cr`, x + w - 16, y + 86);
  }
  ctx.globalAlpha = 1;
}

export function drawToast(ctx, hud, viewW) {
  const toast = hud.toast;
  if (!toast) return;
  const fade = toast.age > 2.9 ? Math.max(0, 1 - (toast.age - 2.9) / 0.6) : 1;
  ctx.globalAlpha = fade;
  ctx.font = 'bold 12px "Menlo", monospace';
  const w = ctx.measureText(toast.text).width + 28;
  const x = (viewW - w) / 2;
  panel(ctx, x, 196, w, 26);
  ctx.fillStyle = toast.color;
  ctx.textAlign = 'center';
  ctx.fillText(toast.text, viewW / 2, 213);
  ctx.globalAlpha = 1;
}

// ---- screens ---------------------------------------------------------------

export function drawTitleScreen(ctx, game, viewW, viewH, time) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.88)';
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.textAlign = 'center';
  const glow = 0.65 + 0.35 * Math.sin(time * 2);
  ctx.fillStyle = `rgba(125, 255, 201, ${glow})`;
  ctx.font = 'bold 46px "Menlo", monospace';
  ctx.fillText('STARDRIFT PROSPECTOR', viewW / 2, viewH * 0.26);

  ctx.font = '15px "Menlo", monospace';
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText('Survey a procedural sector. Every burn costs fuel. The rim pays best.', viewW / 2, viewH * 0.26 + 32);

  ctx.font = '13px "Menlo", monospace';
  ctx.fillStyle = '#9fd8ff';
  const lines = [
    'W / ↑  burn the main engine        S / ↓  retro brake',
    'E      deep-scan the nearest world or beacon',
    'click  plot a course — the panel shows the fuel it costs',
    'M      open the sector chart        wheel  zoom',
    '',
    'Worlds pay fuel, data and credits. Contracts pay more.',
    'The home depot refuels you for free — if you can get back.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, viewH * 0.42 + i * 23));

  if (Math.sin(time * 4) > -0.2) {
    ctx.font = 'bold 15px "Menlo", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('— PRESS ENTER TO LAUNCH —', viewW / 2, viewH * 0.8);
  }
}

export function drawDebriefScreen(ctx, game, viewW, viewH) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.9)';
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.textAlign = 'center';
  ctx.font = 'bold 32px "Menlo", monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(game.endReason === 'fuel' ? 'TANK EMPTY — SURVEY CLOSED' : 'SURVEY COMPLETE', viewW / 2, viewH * 0.26);

  ctx.font = '15px "Menlo", monospace';
  ctx.fillStyle = '#cfe9ff';
  const rows = [
    `Worlds charted   ${game.charted} / ${game.totalBodies}`,
    `Beacons recovered ${game.beaconsRecovered} / ${game.sector.beacons.length}`,
    `Data gathered    ${game.data}`,
    `Credits earned   ${game.credits}`,
    `Contracts paid   ${game.sector.contracts.filter((c) => c.done).length} / ${game.sector.contracts.length}`,
    `Distance flown   ${Math.round(game.travelDistance)}u`,
    `Rating           ${game.rating()}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, viewW / 2, viewH * 0.38 + i * 27));

  ctx.font = 'bold 14px "Menlo", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PRESS ENTER FOR A NEW SECTOR', viewW / 2, viewH * 0.82);
}
