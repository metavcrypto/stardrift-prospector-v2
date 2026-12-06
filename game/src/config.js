// StarDrift Prospector — every tuning number in one place.
// A designer changes the feel of the game here and nowhere else.

export const CONFIG = {
  // --- sector layout ----------------------------------------------------
  sectorRadius: 4200,        // rim of the playable sector, in world units
  planetCount: 30,           // surveyable worlds
  beaconCount: 4,            // lost signal beacons out past the last worlds
  beltCount: 4,              // asteroid belts that make a route a choice
  homeStar: { x: 0, y: 0 },
  depotRange: 380,           // inside this radius of home the depot refuels you

  // --- flight model -----------------------------------------------------
  thrustAccel: 250,          // world units / s^2 while the main engine burns
  brakeDecel: 190,           // retro burn deceleration
  maxSpeed: 540,             // soft speed cap
  driftDamping: 0.9992,      // velocity kept per 1/120 s step: space is frictionless
  fuelPerThrustSecond: 1.0,  // main engine burn cost on top of cruise
  fuelPerBrakeSecond: 0.5,   // retro burn is cheaper than a full burn
  fuelPerPixel: 0.042,       // cruise cost per world unit: the range ring's basis
  fuelMax: 100,
  fuelStart: 100,

  // --- scanner ----------------------------------------------------------
  scanRange: 330,            // must be this close to lock a body
  scanDuration: 1.7,         // seconds the pulse takes to resolve
  scanFuelCost: 3,

  // --- economy ----------------------------------------------------------
  // Each world class pays fuel (scooped) and data (science), and carries a
  // hazard that shapes the next leg.
  classes: {
    gas:      { label: 'Gas giant',   fuel: 46, data: 18, credits: 60,  hazard: 'Deep gravity well: approach under 120 u/s' },
    ocean:    { label: 'Ocean world', fuel: 18, data: 34, credits: 110, hazard: 'Tidal swell: scan window is short' },
    ice:      { label: 'Ice world',   fuel: 24, data: 28, credits: 85,  hazard: 'Cryo vents: drifting debris field' },
    volcanic: { label: 'Volcanic',    fuel: 12, data: 42, credits: 140, hazard: 'Heat plume: fuel scoop runs hot' },
    verdant:  { label: 'Verdant',     fuel: 20, data: 50, credits: 165, hazard: 'Biosphere: richest data in the sector' },
    rocky:    { label: 'Rocky world', fuel: 15, data: 22, credits: 70,  hazard: 'Rubble ring: slow flying nearby' },
  },
  beaconFuel: 45,
  beaconData: 60,
  beaconCredits: 420,
  voidBonusPer: 1000,        // +10% data and credits per this far from home
  dataPerCredit: 1,          // data converts to credits on delivery

  // --- contracts --------------------------------------------------------
  contractCount: 4,

  // --- presentation -----------------------------------------------------
  cameraLerp: 0.12,
  zoomMin: 0.55,
  zoomMax: 1.5,
  logVisible: 6,             // entries drawn in the discovery log panel
  starLayerCount: 3,
  nebulaCount: 7,
};
