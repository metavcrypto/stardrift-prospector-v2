// Invented names for worlds, beacons and the ship. Assembled from syllable
// pools written for this game — nothing borrowed from any existing fiction.

const ONSET = [
  'Vel', 'Kor', 'Ath', 'Zer', 'Nym', 'Tal', 'Ori', 'Cas', 'Dra', 'Hel',
  'Ish', 'Lum', 'Mer', 'Nov', 'Oru', 'Pyr', 'Rha', 'Sel', 'Tha', 'Umb',
  'Vex', 'Wyn', 'Xan', 'Yel', 'Cir', 'Eok', 'Fay', 'Gly', 'Hed', 'Ith',
];

const CODA = [
  'ara', 'ion', 'eth', 'una', 'ios', 'yke', 'ora', 'ixa', 'une', 'eus',
  'ala', 'ryn', 'oth', 'ida', 'urn', 'ess', 'avi', 'oli', 'yra', 'emu',
];

const RANK = ['Prime', 'Minor', 'II', 'III', 'IV', 'V', 'VI', 'IX', 'XII', 'Ultima'];

const BEACON_NAMES = [
  'Hollow Chime', 'Pale Lantern', 'Deep Echo', 'Silent Forge',
  'Wandering Cord', 'Last Meridian', 'Ember Relic', 'Drifting Anthem',
];

const SHIP_NAMES = [
  'Kestrel-class surveyor', 'Petrel-class surveyor', 'Merlin-class surveyor',
  'Curlew-class surveyor', 'Harrier-class surveyor',
];

export function worldName(rng) {
  const base = rng.pick(ONSET) + rng.pick(CODA);
  return rng.chance(0.4) ? `${base} ${rng.pick(RANK)}` : base;
}

export function beaconName(rng) {
  return rng.pick(BEACON_NAMES);
}

export function shipClassName(rng) {
  return rng.pick(SHIP_NAMES);
}

export function sectorCode(seed) {
  return `SD-${String(seed % 10000).padStart(4, '0')}`;
}
