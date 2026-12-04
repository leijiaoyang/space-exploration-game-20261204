// The star system: the star, its planets on their orbits, the anomalies worth
// finding, the home station, the asteroid belt and the background sky. One
// seed builds the whole system, so the same seed always surveys the same sky.

import {
  ANOMALY_DEFS, PLANET_DEFS, PLANET_KINDS, STAR, STATION, SYSTEM_NAMES, WORLD_W, WORLD_H,
} from './config.js';

function planetPosition(planet, time) {
  const angle = planet.angle + time * planet.speed;
  return {
    x: STAR.x + Math.cos(angle) * planet.orbitR,
    y: STAR.y + Math.sin(angle) * planet.orbitR,
  };
}

export function createSystem(random, systemIndex, extraAsteroids) {
  const name = SYSTEM_NAMES[systemIndex % SYSTEM_NAMES.length];
  const planets = PLANET_DEFS.map((def, i) => {
    const kind = PLANET_KINDS[def.kind];
    return {
      ...def,
      kindInfo: kind,
      angle: random.range(0, Math.PI * 2),
      // Inner planets circle faster; direction alternates for variety.
      speed: (i % 2 === 0 ? 1 : -1) * (0.055 - def.orbitR * 0.000022),
      scanned: false,
      scanProgress: 0,
      craters: Array.from({ length: 5 }, () => ({
        a: random.range(0, Math.PI * 2),
        d: random.range(0.2, 0.75),
        r: random.range(0.08, 0.2),
      })),
    };
  });
  const anomalies = ANOMALY_DEFS.map((def) => ({
    ...def,
    angle: random.range(0, Math.PI * 2),
    speed: def.kind === 'comet' ? 0.05 : 0.008,
    orbitR: def.kind === 'comet' ? 0 : Math.hypot(def.x - STAR.x, def.y - STAR.y),
    scanned: false,
    scanProgress: 0,
  }));
  // The asteroid belt circles the star; a few stray rocks drift in open space.
  const asteroids = [];
  const beltCount = 58 + extraAsteroids;
  for (let i = 0; i < beltCount; i += 1) {
    const orbitR = random.range(980, 1180);
    const angle = random.range(0, Math.PI * 2);
    const speed = 0.045 + random.range(-0.008, 0.008);
    asteroids.push({
      x: STAR.x + Math.cos(angle) * orbitR,
      y: STAR.y + Math.sin(angle) * orbitR,
      vx: -Math.sin(angle) * orbitR * speed,
      vy: Math.cos(angle) * orbitR * speed,
      r: random.range(7, 19),
      spin: random.range(-1.5, 1.5),
      rot: random.range(0, Math.PI * 2),
      shade: random.range(0.35, 0.75),
    });
  }
  for (let i = 0; i < 22; i += 1) {
    asteroids.push({
      x: random.range(200, WORLD_W - 200),
      y: random.range(200, WORLD_H - 200),
      vx: random.range(-12, 12),
      vy: random.range(-12, 12),
      r: random.range(6, 15),
      spin: random.range(-1.5, 1.5),
      rot: random.range(0, Math.PI * 2),
      shade: random.range(0.35, 0.7),
    });
  }
  // Background stars in three parallax layers, plus two soft nebulae.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < 130 - layer * 30; i += 1) {
      stars.push({
        x: random.range(0, WORLD_W),
        y: random.range(0, WORLD_H),
        layer,
        r: random.range(0.6, 1.8 - layer * 0.3),
        tw: random.range(0, Math.PI * 2),
      });
    }
  }
  const nebulae = [
    { x: 700, y: 600, r: 520, color: '88,60,180' },
    { x: 3500, y: 2200, r: 620, color: '30,120,140' },
  ];
  return {
    name,
    star: { ...STAR },
    station: { ...STATION },
    planets,
    anomalies,
    asteroids,
    stars,
    nebulae,
  };
}

export { planetPosition };

export function anomalyPosition(anomaly, time) {
  if (anomaly.kind === 'comet') {
    // The comet sweeps an ellipse around the star.
    const a = anomaly.angle + time * anomaly.speed;
    return { x: STAR.x + Math.cos(a) * 1650, y: STAR.y + Math.sin(a) * 950 };
  }
  if (anomaly.kind === 'monolith') {
    const a = anomaly.angle + time * anomaly.speed;
    return {
      x: STAR.x + Math.cos(a) * anomaly.orbitR,
      y: STAR.y + Math.sin(a) * anomaly.orbitR,
    };
  }
  return { x: anomaly.x, y: anomaly.y };
}

export function bodyPosition(body, time) {
  return body.orbitR !== undefined && body.name !== undefined && body.kindInfo
    ? planetPosition(body, time)
    : anomalyPosition(body, time);
}
