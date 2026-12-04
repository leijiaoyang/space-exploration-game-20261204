// Tuning for Starlight Survey: one place for every number the game plays by.
// The canvas is 1280x800 logical; the star system is a much larger map the camera
// follows the ship across.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 4200;
export const WORLD_H = 2800;
export const STEP = 1 / 60;
export const BEST_KEY = 'starlight-survey-best';

export const STAR = { x: 2100, y: 1400, r: 150 };
export const STATION = { x: 2100, y: 640, r: 46 };

export const SHIP = {
  radius: 14,
  accel: 300,
  maxSpeed: 430,
  drag: 0.35,
  turnSpeed: 3.4,
  thrustFuel: 5.0,
  idleFuel: 0.4,
  fuelMax: 100,
  hullMax: 100,
  asteroidDamage: 11,
  planetDamage: 5,
  invulnSeconds: 0.7,
};

export const SCAN = {
  range: 200,
  seconds: 4,
  sellRate: 2, // credits per data point sold at the station
};

export const DOCK_RANGE = 160;

export const FLARE = {
  firstAt: 50,
  interval: 55,
  warnSeconds: 4,
  activeSeconds: 6,
  dangerRadius: 850,
  damagePerSecond: 7,
};

export const SYSTEM_NAMES = ['LYRA-9', 'KEPLER-442', 'VEGA-3', 'ORION-7', 'CYGNUS-2', 'ANDROMEDA-5'];

// Planet kinds: colour, atmosphere colour, data value and the words the log uses.
export const PLANET_KINDS = {
  desert: { color: '#d9a05b', atmo: 'rgba(217,160,91,0.35)', data: 110, blurb: 'desert world, dune seas and buried water ice' },
  volcanic: { color: '#e05a2e', atmo: 'rgba(224,90,46,0.4)', data: 130, blurb: 'volcanic world, lava flows and sulphur vents' },
  ocean: { color: '#3f8fd2', atmo: 'rgba(63,143,210,0.4)', data: 150, blurb: 'ocean world, liquid water and storm systems' },
  rocky: { color: '#9a8f7a', atmo: 'rgba(154,143,122,0.3)', data: 100, blurb: 'rocky world, cratered highlands and metal ores' },
  ice: { color: '#bfe3ee', atmo: 'rgba(191,227,238,0.4)', data: 120, blurb: 'ice world, frozen seas and cryovolcanoes' },
  gas: { color: '#c9a86a', atmo: 'rgba(201,168,106,0.35)', data: 140, blurb: 'gas giant, banded clouds and a great storm' },
};

export const PLANET_DEFS = [
  { name: 'Meridian', kind: 'desert', orbitR: 430, radius: 34 },
  { name: 'Cinder', kind: 'volcanic', orbitR: 610, radius: 30 },
  { name: 'Aurelia', kind: 'ocean', orbitR: 820, radius: 44 },
  { name: 'Thalassa', kind: 'rocky', orbitR: 1030, radius: 38 },
  { name: 'Boreas', kind: 'ice', orbitR: 1250, radius: 40 },
  { name: 'Halcyon', kind: 'gas', orbitR: 1490, radius: 58 },
];

export const ANOMALY_DEFS = [
  { name: 'Derelict Freighter', kind: 'freighter', x: 3050, y: 900, radius: 42, data: 190, blurb: 'a derelict freighter, crew gone, cargo intact' },
  { name: 'Alien Monolith', kind: 'monolith', x: 1150, y: 2150, radius: 36, data: 230, blurb: 'an alien monolith, humming at a frequency no one can name' },
  { name: 'Comet Icarus', kind: 'comet', x: 3300, y: 2050, radius: 30, data: 170, blurb: 'a comet with a tail of frozen gas and old dust' },
];

export const LOG_MAX = 7;
export const SCORE_PER_SYSTEM = 250;
