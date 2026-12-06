// Sector generation: worlds, lost beacons, asteroid belts, nebulae, star
// layers and the survey contracts. A pure function of the seed.

import { CONFIG } from './config.js';
import { makeRng } from './random.js';
import { worldName, beaconName } from './names.js';

const CLASS_KEYS = Object.keys(CONFIG.classes);

export function generateSector(seed) {
  const rng = makeRng(seed);
  const worlds = [];

  // Worlds come in systems: a few bodies a short hop apart, so a frame holds
  // several named targets and the route choice is between neighbours, not
  // just between here and the horizon.
  const systemCount = 9;
  let index = 0;
  for (let s = 0; s < systemCount && index < CONFIG.planetCount; s++) {
    const band = s / (systemCount - 1);
    const dist = 520 + band * (CONFIG.sectorRadius - 1300) + rng.range(-120, 120);
    const angle = rng.range(0, Math.PI * 2);
    const cx = Math.cos(angle) * dist;
    const cy = Math.sin(angle) * dist;
    const members = s === 0 ? 4 : rng.int(3, 4);
    for (let m = 0; m < members && index < CONFIG.planetCount; m++) {
      const a = rng.range(0, Math.PI * 2);
      const d = m === 0 ? 0 : rng.range(210, 520);
      worlds.push(makeWorld(rng, index++, cx + Math.cos(a) * d, cy + Math.sin(a) * d));
    }
  }
  // Any left over scatter along the rim.
  while (index < CONFIG.planetCount) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = CONFIG.sectorRadius * rng.range(0.7, 0.95);
    worlds.push(makeWorld(rng, index++, Math.cos(angle) * dist, Math.sin(angle) * dist));
  }

  const beacons = [];
  for (let i = 0; i < CONFIG.beaconCount; i++) {
    const angle = (i / CONFIG.beaconCount) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const dist = CONFIG.sectorRadius * rng.range(0.86, 0.97);
    const bx = Math.cos(angle) * dist;
    const by = Math.sin(angle) * dist;
    beacons.push({
      kind: 'beacon',
      id: `beacon-${i}`,
      name: beaconName(rng),
      x: bx,
      y: by,
      radius: 24,
      discovered: false,
    });
    // Every beacon keeps company: two rim worlds a short hop away, so the
    // deep void is a place with choices, not an empty corner.
    for (let m = 0; m < 2; m++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(260, 520);
      worlds.push(makeWorld(rng, worlds.length, bx + Math.cos(a) * d, by + Math.sin(a) * d));
    }
  }

  const belts = [];
  for (let i = 0; i < CONFIG.beltCount; i++) {
    belts.push(makeBelt(rng, i));
  }

  const nebulae = [];
  for (let i = 0; i < CONFIG.nebulaCount; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(200, CONFIG.sectorRadius);
    nebulae.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: rng.range(700, 1700),
      hue: rng.pick([268, 198, 322, 176, 222, 28]),
      alpha: rng.range(0.07, 0.14),
    });
  }

  const starLayers = [];
  for (let layer = 0; layer < CONFIG.starLayerCount; layer++) {
    const stars = [];
    const count = 200 + layer * 70;
    for (let s = 0; s < count; s++) {
      stars.push({
        x: rng.range(0, 2400),
        y: rng.range(0, 1600),
        size: 0.6 + layer * 0.5 + rng.range(0, 1.3),
        alpha: 0.35 + layer * 0.2 + rng.range(0, 0.3),
        twinkle: rng.range(0, Math.PI * 2),
        speed: rng.range(0.5, 2.2),
        tint: rng.chance(0.14) ? rng.pick(['#9fc8ff', '#ffd9a0', '#ffb8b8', '#b8ffe6']) : '#ffffff',
      });
    }
    starLayers.push({ parallax: 0.18 + layer * 0.24, stars });
  }

  const contracts = makeContracts(rng, worlds, beacons);

  return { seed, worlds, beacons, belts, nebulae, starLayers, contracts };
}

function makeWorld(rng, index, x, y) {
  const cls = rng.pick(CLASS_KEYS);
  const info = CONFIG.classes[cls];
  const radius = cls === 'gas' ? rng.range(48, 66) : rng.range(24, 40);
  return {
    kind: 'world',
    id: `world-${index}`,
    name: worldName(rng),
    cls,
    x,
    y,
    radius,
    hasRing: cls === 'gas' ? rng.chance(0.75) : rng.chance(0.12),
    moons: cls === 'gas' ? rng.int(1, 3) : rng.chance(0.35) ? 1 : 0,
    lightAngle: rng.range(0, Math.PI * 2),
    detailSeed: rng.int(1, 1e9),
    discovered: false,
    fuel: info.fuel,
    data: info.data,
    credits: info.credits,
  };
}

// A belt is an arc of rubble: crossing it is cheap in fuel but slow, flying
// around it costs fuel. That trade is the route decision.
function makeBelt(rng, index) {
  const dist = 1150 + index * 640 + rng.range(-90, 90);
  const center = rng.range(0, Math.PI * 2);
  const span = rng.range(0.5, 1.1);
  const rocks = [];
  const count = Math.floor(40 + span * 50);
  for (let i = 0; i < count; i++) {
    const a = center + rng.range(-span / 2, span / 2);
    const d = dist + rng.range(-60, 60);
    rocks.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      size: rng.range(2, 7),
      spin: rng.range(0, Math.PI * 2),
      shade: rng.range(0.35, 0.8),
    });
  }
  return { dist, center, span, rocks, name: `Belt ${String.fromCharCode(65 + index)}` };
}

// Contracts are the reason to pick one world over another: each names a
// target and pays credits when it is surveyed.
function makeContracts(rng, worlds, beacons) {
  const contracts = [];
  const byClass = (cls) => worlds.filter((w) => w.cls === cls);

  const verdant = byClass('verdant')[0];
  const gas = byClass('gas')[0];
  const volcanic = byClass('volcanic')[0];
  const far = worlds.reduce((a, b) => (Math.hypot(b.x, b.y) > Math.hypot(a.x, a.y) ? b : a));

  if (gas) contracts.push({ id: 'c-gas', title: `Chart a gas giant`, detail: 'scoop its hydrogen', reward: 120, target: gas, done: false });
  if (verdant) contracts.push({ id: 'c-verdant', title: `Survey a verdant world`, detail: 'biosphere data', reward: 180, target: verdant, done: false });
  if (volcanic) contracts.push({ id: 'c-volcanic', title: `Sample a volcanic world`, detail: 'mantle plume reading', reward: 150, target: volcanic, done: false });
  contracts.push({ id: 'c-far', title: `Chart the rim world`, detail: `${far.name} — furthest out`, reward: 320, target: far, done: false });
  if (beacons[0]) contracts.push({ id: 'c-beacon', title: `Recover a lost beacon`, detail: 'deep-void signal', reward: 500, target: beacons[0], done: false });

  return contracts.slice(0, CONFIG.contractCount + 1);
}
