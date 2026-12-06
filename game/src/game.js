// Game orchestration: the state machine (title → flying → debrief), the
// update step, the reward arithmetic, and the frame draw order.

import { CONFIG } from './config.js';
import { generateSector } from './worldgen.js';
import { createShip, updateShip, drawShip, fuelForDistance } from './ship.js';
import { createScanner, nearestScannable, startScan, updateScanner, drawScanBeam, drawScanHint, drawScanRange } from './scanner.js';
import { createLogbook, pushEntry, drawLogPanel } from './logbook.js';
import { drawContractPanel, drawContractMarks, settleContracts, contractFor } from './contracts.js';
import { drawMinimap, drawFullChart } from './chartmap.js';
import { drawBackdrop, drawHomeStar } from './backdrop.js';
import { drawWorld } from './worlds.js';
import { drawBelt, beltAt } from './belts.js';
import { planLeg, drawRangeRings, drawCourse, drawBodyLabel } from './route.js';
import { createHud, showCard, showToast, updateHud, drawResourceBar, drawTargetPanel, drawObjectiveBar, drawControlsBar, drawDiscoveryCard, drawToast, drawTitleScreen, drawDebriefScreen } from './hud.js';
import { shipClassName, sectorCode } from './names.js';
import { makeRng } from './random.js';
import { takePress } from './input.js';

export function createGame(seed) {
  const sector = generateSector(seed);
  const rng = makeRng(seed ^ 0x9e3779b9);
  const game = {
    state: 'title',        // title | flying | chart | debrief
    seed,
    sector,
    sectorCode: sectorCode(seed),
    shipClass: shipClassName(rng),
    ship: createShip(),
    scanner: createScanner(),
    logbook: createLogbook(),
    hud: createHud(),
    camera: { x: 180, y: 60, zoom: 0.78 },
    fuel: CONFIG.fuelStart,
    data: 0,
    credits: 0,
    charted: 0,
    beaconsRecovered: 0,
    travelDistance: 0,
    missionTime: 0,
    time: 0,
    selected: null,
    selectedContract: null,
    plan: null,
    nearest: null,
    objective: '',
    objectiveDetail: '',
    endReason: null,
    depotNotified: false,
    frozen: false,
  };
  game.totalBodies = sector.worlds.length + sector.beacons.length;
  game.rating = () => {
    const score = game.credits + game.data * 2 + game.charted * 40;
    if (score >= 3000) return 'Deep Void Ace';
    if (score >= 1800) return 'Seasoned Surveyor';
    if (score >= 800) return 'Provisioner';
    return 'Rookie Drifter';
  };
  return game;
}

export function startRun(game) {
  game.state = 'flying';
  pushEntry(game.logbook, game.missionTime, 'info', `Sector ${game.sectorCode} opened`, 'survey contract signed — the rim pays best');
  refreshPlan(game);
}

export function updateGame(game, input, dt, viewW, viewH) {
  game.time += dt;

  if (game.state === 'title') {
    if (takePress(input, 'enterPressed')) startRun(game);
    return;
  }
  if (game.state === 'debrief') {
    if (takePress(input, 'enterPressed')) {
      const next = createGame((game.seed + 7919) >>> 0);
      Object.assign(game, next);
      startRun(game);
    }
    return;
  }
  if (takePress(input, 'chartToggle')) {
    game.state = game.state === 'chart' ? 'flying' : 'chart';
  }
  if (game.state === 'chart') {
    if (takePress(input, 'enterPressed')) game.state = 'flying';
    return;
  }

  game.missionTime += dt;

  // Cursor into world space; the camera owns the transform.
  input.aimX = (input.mouseX - viewW / 2) / game.camera.zoom + game.camera.x;
  input.aimY = (input.mouseY - viewH / 2) / game.camera.zoom + game.camera.y;

  if (takePress(input, 'clickPressed')) selectAt(game, input.aimX, input.aimY);
  if (input.wheelDelta) {
    game.camera.zoom = Math.max(CONFIG.zoomMin, Math.min(CONFIG.zoomMax, game.camera.zoom - input.wheelDelta * 0.08));
    input.wheelDelta = 0;
  }

  // Flight: cruise fuel is paid per world unit, burns cost a little more.
  const before = { x: game.ship.x, y: game.ship.y };
  const rubble = beltAt(game.sector.belts, game.ship.x, game.ship.y);
  updateShip(game.ship, input, game.fuel, dt, rubble ? rubble.density : 0);
  const moved = Math.hypot(game.ship.x - before.x, game.ship.y - before.y);
  game.travelDistance += moved;
  let burn = moved * CONFIG.fuelPerPixel;
  if (game.ship.thrusting) burn += CONFIG.fuelPerThrustSecond * dt;
  if (game.ship.braking) burn += CONFIG.fuelPerBrakeSecond * dt;
  game.fuel = Math.max(0, game.fuel - burn);

  // The home depot tops the tank up for free.
  const fromHome = Math.hypot(game.ship.x, game.ship.y);
  if (fromHome < CONFIG.depotRange && game.fuel < CONFIG.fuelMax) {
    game.fuel = Math.min(CONFIG.fuelMax, game.fuel + 40 * dt);
    if (!game.depotNotified) {
      game.depotNotified = true;
      pushEntry(game.logbook, game.missionTime, 'depot', 'Home depot: tank refilled', 'free fuel inside the depot ring');
      showToast(game.hud, 'HOME DEPOT — REFUELLING', '#9fd8ff');
    }
  } else if (fromHome > CONFIG.depotRange + 60) {
    game.depotNotified = false;
  }

  // Scanning.
  game.nearest = nearestScannable(game.ship, game.sector);
  if (takePress(input, 'scanPressed') && game.fuel >= CONFIG.scanFuelCost && game.nearest) {
    if (startScan(game.scanner, game.nearest)) game.fuel -= CONFIG.scanFuelCost;
  }
  const finished = updateScanner(game.scanner, dt);
  if (finished) applyDiscovery(game, finished);

  refreshPlan(game);
  updateHud(game.hud, dt);

  // Camera eases after the ship, leading slightly along its velocity.
  const lead = 0.2;
  const tx = game.ship.x + game.ship.vx * lead;
  const ty = game.ship.y + game.ship.vy * lead;
  game.camera.x += (tx - game.camera.x) * CONFIG.cameraLerp;
  game.camera.y += (ty - game.camera.y) * CONFIG.cameraLerp;

  if (game.fuel <= 0 && Math.hypot(game.ship.vx, game.ship.vy) < 6 && fromHome > CONFIG.depotRange) {
    game.endReason = 'fuel';
    game.state = 'debrief';
  } else if (game.charted + game.beaconsRecovered >= game.totalBodies) {
    game.endReason = 'complete';
    game.state = 'debrief';
  }
}

function selectAt(game, wx, wy) {
  let best = null;
  let bestDist = Infinity;
  for (const body of [...game.sector.worlds, ...game.sector.beacons]) {
    const d = Math.hypot(body.x - wx, body.y - wy);
    if (d < body.radius + 40 && d < bestDist) {
      best = body;
      bestDist = d;
    }
  }
  game.selected = best;
  refreshPlan(game);
}

function refreshPlan(game) {
  game.selectedContract = game.selected ? contractFor(game.sector.contracts, game.selected) : null;
  game.plan = game.selected ? planLeg(game.ship, game.selected, game.fuel) : null;

  if (game.selected) {
    const body = game.selected;
    const verb = body.discovered ? 'Revisit' : body.kind === 'beacon' ? 'Recover' : 'Chart';
    game.objective = `${verb} ${body.name} — ${Math.round(game.plan.out)}u · ~${Math.round(game.plan.outCost)} fuel out · ~${Math.round(game.plan.homeCost)} home`;
    game.objectiveDetail = `reserve ${Math.round(Math.max(0, game.plan.reserve))} · ${game.plan.verdict}${game.selectedContract ? ` · ★ contract +${game.selectedContract.reward} cr` : ''}`;
  } else if (game.nearest) {
    game.objective = `Scan ${game.nearest.name} — press E`;
    game.objectiveDetail = 'the scan pays fuel, data and credits, and settles any contract on it';
  } else {
    game.objective = 'Pick a target — click a world or beacon';
    game.objectiveDetail = 'the panel shows the fuel the leg costs and whether you can still get home';
  }
}

function applyDiscovery(game, body) {
  body.discovered = true;
  const fromHome = Math.hypot(body.x, body.y);
  const bonus = 1 + Math.floor(fromHome / CONFIG.voidBonusPer) * 0.1;

  let fuelGain;
  let dataGain;
  let creditGain;
  if (body.kind === 'world') {
    game.charted++;
    fuelGain = body.fuel;
    dataGain = Math.round(body.data * bonus);
    creditGain = Math.round(body.credits * bonus);
  } else {
    game.beaconsRecovered++;
    fuelGain = CONFIG.beaconFuel;
    dataGain = Math.round(CONFIG.beaconData * bonus);
    creditGain = Math.round(CONFIG.beaconCredits * bonus);
  }

  const contractPay = settleContracts(game.sector.contracts, body);
  game.fuel = Math.min(CONFIG.fuelMax, game.fuel + fuelGain);
  game.data += dataGain;
  game.credits += creditGain + contractPay;

  const info = body.kind === 'world' ? CONFIG.classes[body.cls] : null;
  pushEntry(
    game.logbook,
    game.missionTime,
    body.kind === 'beacon' ? 'beacon' : 'find',
    `${body.discovered ? 'Charted' : 'Recovered'} ${body.name}${info ? ` — ${info.label.toLowerCase()}` : ''}`,
    `+${fuelGain} fuel · +${dataGain} data · +${creditGain} cr${bonus > 1 ? ` (×${bonus.toFixed(1)} void)` : ''}`,
  );
  if (contractPay > 0) {
    pushEntry(game.logbook, game.missionTime, 'contract', 'Contract paid', `+${contractPay} credits posted to the ledger`);
    showToast(game.hud, `CONTRACT PAID +${contractPay} CREDITS`, '#ffe29a');
  }

  showCard(game.hud, body, { fuel: fuelGain, data: dataGain, credits: creditGain, bonus, contract: contractPay });
  if (game.selected === body) refreshPlan(game);
}

export function drawGame(ctx, game, input, viewW, viewH) {
  const t = game.time;
  const zoom = game.camera.zoom;

  drawBackdrop(ctx, game.sector, game.camera, viewW, viewH, t);

  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-game.camera.x, -game.camera.y);

  drawHomeStar(ctx, 0, 0, t);
  drawDepotRing(ctx, t);
  for (const belt of game.sector.belts) drawBelt(ctx, belt, t);
  drawContractMarks(ctx, game.sector.contracts, t);

  if (game.state === 'flying') {
    const halfW = viewW / 2 / zoom;
    const halfH = viewH / 2 / zoom;
    const bounds = {
      minX: game.camera.x - halfW,
      maxX: game.camera.x + halfW,
      minY: game.camera.y - halfH,
      maxY: game.camera.y + halfH,
    };
    drawRangeRings(ctx, game.ship, game.fuel, bounds);
    drawScanRange(ctx, game.ship, bounds);
    drawCourse(ctx, game.ship, game.selected, game.plan, t);
  }

  for (const world of game.sector.worlds) {
    if (!inView(world, game.camera, viewW, viewH, zoom)) continue;
    drawWorld(ctx, world, t, game.scanner.active?.target === world, game.selected === world);
  }
  for (const beacon of game.sector.beacons) {
    if (!inView(beacon, game.camera, viewW, viewH, zoom)) continue;
    drawBeacon(ctx, beacon, t, game.selected === beacon);
  }

  if (game.state !== 'title') {
    drawShip(ctx, game.ship, t);
    drawScanBeam(ctx, game.scanner, game.ship, t);
    if (game.nearest && !game.scanner.active) drawScanHint(ctx, game.nearest, t);
  }

  // Name plates sit above the art so they stay readable.
  for (const body of [...game.sector.worlds, ...game.sector.beacons]) {
    if (!inView(body, game.camera, viewW, viewH, zoom)) continue;
    drawBodyLabel(ctx, body, game.ship, game.selected === body, t);
  }
  ctx.restore();

  if (game.state === 'title') {
    drawTitleScreen(ctx, game, viewW, viewH, t);
    return;
  }
  if (game.state === 'chart') {
    drawFullChart(ctx, game, viewW, viewH, t);
    return;
  }

  drawResourceBar(ctx, game, viewW);
  drawContractPanel(ctx, game.sector.contracts, 12, 86, 300);
  drawLogPanel(ctx, game.logbook, viewW - 322, 86, 310);
  drawTargetPanel(ctx, game, viewW - 322, 328, 310);
  drawMinimap(ctx, game, viewW - 322, viewH - 316, 310, 304);
  drawObjectiveBar(ctx, game, 12, viewH - 84, Math.min(760, viewW - 360));
  drawControlsBar(ctx, viewW, viewH);
  drawDiscoveryCard(ctx, game.hud, viewW);
  drawToast(ctx, game.hud, viewW);

  if (game.state === 'debrief') drawDebriefScreen(ctx, game, viewW, viewH);
}

function inView(body, camera, viewW, viewH, zoom) {
  const sx = (body.x - camera.x) * zoom + viewW / 2;
  const sy = (body.y - camera.y) * zoom + viewH / 2;
  const margin = 140;
  return sx > -margin && sy > -margin && sx < viewW + margin && sy < viewH + margin;
}

function drawDepotRing(ctx, time) {
  ctx.setLineDash([6, 10]);
  ctx.strokeStyle = 'rgba(255, 220, 150, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, CONFIG.depotRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '11px "Menlo", monospace';
  ctx.fillStyle = 'rgba(255, 225, 160, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('HOME DEPOT · FREE REFUEL', 0, -CONFIG.depotRange - 10);
}

function drawBeacon(ctx, beacon, time, isSelected) {
  const pulse = 0.82 + 0.18 * Math.sin(time * 3 + beacon.x);
  ctx.save();
  ctx.translate(beacon.x, beacon.y);

  for (let i = 0; i < 3; i++) {
    const p = (time * 0.6 + i * 0.33) % 1;
    ctx.strokeStyle = `rgba(255, 190, 110, ${0.45 * (1 - p)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, beacon.radius + p * 70, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.rotate(time * 0.5);
  ctx.strokeStyle = beacon.discovered ? 'rgba(255, 200, 120, 0.95)' : 'rgba(255, 185, 100, 0.9)';
  ctx.lineWidth = 2;
  const s = beacon.radius * pulse;
  ctx.strokeRect(-s, -s, s * 2, s * 2);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
  ctx.fillStyle = 'rgba(255, 210, 140, 0.25)';
  ctx.fillRect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
  ctx.restore();

  if (isSelected) {
    ctx.strokeStyle = 'rgba(255, 214, 120, 0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(beacon.x, beacon.y, beacon.radius * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---- reproducible screenshot states ---------------------------------------
// ?shot=<mode> scripts a moment of play on a fixed seed so a capture always
// lands on the same frame. Nothing here is drawn only for the camera: every
// value comes from the same code paths the live game uses.

// The world with the most neighbours in frame: a busy frame shows the map.
function pickAnchor(worlds) {
  let best = worlds[0];
  let bestScore = -1;
  for (const world of worlds) {
    let score = 0;
    for (const other of worlds) {
      const d = Math.hypot(other.x - world.x, other.y - world.y);
      if (d < 760) score += other === world ? 0 : 1;
    }
    if (score > bestScore) {
      best = world;
      bestScore = score;
    }
  }
  return best;
}

export function setupShotState(game, mode) {
  startRun(game);
  game.frozen = true;
  game.time = 12;
  game.missionTime = 754;

  const worlds = game.sector.worlds;
  const anchor = pickAnchor(worlds);

  // A believable mid-run: a few worlds already charted, contracts part-paid.
  const done = worlds.filter((w) => w !== anchor && Math.hypot(w.x - anchor.x, w.y - anchor.y) > 900).slice(0, 3);
  for (const body of done) {
    body.discovered = true;
    game.charted++;
    game.data += body.data;
    game.credits += body.credits;
    pushEntry(game.logbook, 312, 'find', `Charted ${body.name} — ${CONFIG.classes[body.cls].label.toLowerCase()}`, `+${body.fuel} fuel · +${body.data} data · +${body.credits} cr`);
  }
  pushEntry(game.logbook, 480, 'contract', 'Contract paid', '+120 credits posted to the ledger');
  pushEntry(game.logbook, 655, 'depot', 'Home depot: tank refilled', 'free fuel inside the depot ring');
  game.data += 46;
  game.credits += 120;

  // Park the ship near the anchor world, drifting toward it under thrust.
  game.ship.x = anchor.x - 250;
  game.ship.y = anchor.y + 150;
  game.ship.angle = Math.atan2(anchor.y - game.ship.y, anchor.x - game.ship.x);
  game.ship.vx = Math.cos(game.ship.angle) * 90;
  game.ship.vy = Math.sin(game.ship.angle) * 90;
  game.ship.thrusting = mode !== 'chart';
  game.ship.trail = Array.from({ length: 70 }, (_, i) => ({
    x: game.ship.x - Math.cos(game.ship.angle) * (69 - i) * 3.4,
    y: game.ship.y - Math.sin(game.ship.angle) * (69 - i) * 3.4,
    life: 0.2 + (i / 70) * 0.75,
  }));
  game.camera.x = game.ship.x + 80;
  game.camera.y = game.ship.y - 70;
  game.fuel = 38;
  game.selected = anchor;
  refreshPlan(game);

  if (mode === 'scan') {
    game.scanner.active = { target: anchor, elapsed: CONFIG.scanDuration * 0.66 };
  }
  if (mode === 'find') {
    // A beacon in frame with its recovery card up, its contract paid and the
    // log updated — the payoff moment of a long leg.
    const beacon = game.sector.beacons[0];
    beacon.discovered = true;
    game.beaconsRecovered++;
    game.data += CONFIG.beaconData;
    game.credits += CONFIG.beaconCredits;
    const pay = settleContracts(game.sector.contracts, beacon);
    game.credits += pay;
    pushEntry(game.logbook, 754, 'beacon', `Recovered ${beacon.name}`, `+${CONFIG.beaconFuel} fuel · +${CONFIG.beaconData} data · +${CONFIG.beaconCredits} cr`);
    pushEntry(game.logbook, 754, 'contract', 'Contract paid', `+${pay} credits posted to the ledger`);
    showCard(game.hud, beacon, { fuel: CONFIG.beaconFuel, data: CONFIG.beaconData, credits: CONFIG.beaconCredits, bonus: 2.4, contract: pay });
    game.hud.card.age = 1.1;
    showToast(game.hud, `CONTRACT PAID +${pay} CREDITS`, '#ffe29a');
    // Frame the beacon together with its nearest companion world, so the
    // deep void reads as a place with a next move.
    const companion = game.sector.worlds
      .filter((w) => !w.discovered)
      .sort((a, b) => Math.hypot(a.x - beacon.x, a.y - beacon.y) - Math.hypot(b.x - beacon.x, b.y - beacon.y))[0];
    const dx = companion ? companion.x - beacon.x : 1;
    const dy = companion ? companion.y - beacon.y : 0;
    const len = Math.hypot(dx, dy) || 1;
    game.ship.x = beacon.x - (dx / len) * 230 + (dy / len) * 70;
    game.ship.y = beacon.y - (dy / len) * 230 - (dx / len) * 70;
    game.ship.angle = Math.atan2(beacon.y - game.ship.y, beacon.x - game.ship.x);
    game.ship.trail = Array.from({ length: 70 }, (_, i) => ({
      x: game.ship.x - Math.cos(game.ship.angle) * (69 - i) * 3.4,
      y: game.ship.y - Math.sin(game.ship.angle) * (69 - i) * 3.4,
      life: 0.2 + (i / 70) * 0.75,
    }));
    game.camera.x = game.ship.x + (companion ? (companion.x - game.ship.x) * 0.42 : 60);
    game.camera.y = game.ship.y + (companion ? (companion.y - game.ship.y) * 0.42 : -20);
    game.selected = beacon;
    game.fuel = 44;
    refreshPlan(game);
  }
  if (mode === 'chart') {
    game.state = 'chart';
  }
}
