// The world: everything about a flight in one object, and the one step that
// advances it — ship, survey, hazards, flares, docking and the end of a run.

import {
  DOCK_RANGE, FLARE, SHIP, STAR, STEP,
} from './config.js';
import { createRandom } from './random.js';
import { createSystem, anomalyPosition, planetPosition } from './system.js';
import { createShip, stepShip } from './ship.js';
import { pushLog, stepDock, stepSurvey, surveyScore } from './survey.js';

export const EVENT_SCAN = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_COMPLETE = 8;
export const EVENT_FLARE = 16;

export function createWorld(seed) {
  const random = createRandom(seed);
  const world = {
    seed,
    time: 0,
    systemIndex: 0,
    extraAsteroids: 0,
    system: createSystem(random, 0, 0),
    ship: null,
    data: 0,
    credits: 0,
    score: 0,
    systemsCompleted: 0,
    log: [],
    scan: null,
    docked: false,
    banner: null,
    flare: { state: 'calm', timer: FLARE.firstAt, nextAt: FLARE.firstAt },
    invuln: 0,
    over: null,
    complete: false,
    strandedTimer: 0,
    stats: { scans: 0, hits: 0, jumps: 0 },
    random,
  };
  world.ship = createShip(world.system.station.x, world.system.station.y - 130);
  pushLog(world, 'Launched from Helios Station — survey the Lyra-9 system');
  pushLog(world, 'Six planets and three anomalies await. Scan them all.');
  return world;
}

export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  // Keep the same object so the renderer's reference stays valid.
  for (const key of Object.keys(world)) delete world[key];
  Object.assign(world, fresh);
}

function setBanner(world, text, seconds) {
  world.banner = { text, until: world.time + seconds };
}

function collideCircle(world, x, y, r, damage, audio) {
  const ship = world.ship;
  const dx = ship.x - x;
  const dy = ship.y - y;
  const dist = Math.hypot(dx, dy);
  const min = r + SHIP.radius;
  if (dist >= min || dist === 0) return false;
  // Push the ship out and bounce it off.
  const nx = dx / dist;
  const ny = dy / dist;
  ship.x = x + nx * min;
  ship.y = y + ny * min;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 1.6 * into * nx;
    ship.vy -= 1.6 * into * ny;
  }
  if (world.invuln <= 0) {
    ship.hull = Math.max(0, ship.hull - damage);
    world.invuln = SHIP.invulnSeconds;
    world.stats.hits += 1;
    audio.thud();
    return true;
  }
  return false;
}

function stepFlare(world, dt, audio) {
  const flare = world.flare;
  flare.timer -= dt;
  if (flare.state === 'calm' && flare.timer <= 0) {
    flare.state = 'warning';
    flare.timer = FLARE.warnSeconds;
    setBanner(world, 'SOLAR FLARE INCOMING — KEEP CLEAR OF THE STAR', FLARE.warnSeconds);
    audio.alarm();
    return EVENT_FLARE;
  }
  if (flare.state === 'warning' && flare.timer <= 0) {
    flare.state = 'active';
    flare.timer = FLARE.activeSeconds;
    setBanner(world, 'SOLAR FLARE — SHIELD UP', FLARE.activeSeconds);
    return EVENT_FLARE;
  }
  if (flare.state === 'active') {
    const d = Math.hypot(world.ship.x - STAR.x, world.ship.y - STAR.y);
    if (d < FLARE.dangerRadius) {
      const rate = FLARE.damagePerSecond * (1 - d / FLARE.dangerRadius);
      world.ship.hull = Math.max(0, world.ship.hull - rate * dt);
    }
    if (flare.timer <= 0) {
      flare.state = 'calm';
      flare.timer = Math.max(35, FLARE.interval - world.systemsCompleted * 5);
    }
  }
  return 0;
}

export function stepWorld(world, input, dt, audio) {
  if (world.over || world.complete) return 0;
  let events = 0;
  world.time += dt;
  if (world.invuln > 0) world.invuln -= dt;
  if (world.banner && world.time > world.banner.until) world.banner = null;

  stepShip(world.ship, input, dt);
  audio.setEngine(input.thrust && world.ship.fuel > 0 ? 1 : 0);

  // Asteroids drift and spin.
  for (const rock of world.system.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    if (rock.x < 0) rock.x += 4200;
    if (rock.x > 4200) rock.x -= 4200;
    if (rock.y < 0) rock.y += 2800;
    if (rock.y > 2800) rock.y -= 2800;
  }

  // Collisions: asteroids, planets, the star.
  for (const rock of world.system.asteroids) {
    if (collideCircle(world, rock.x, rock.y, rock.r, SHIP.asteroidDamage, audio)) {
      events |= EVENT_HIT;
      setBanner(world, 'HULL HIT — ASTEROID IMPACT', 2);
      if (world.ship.hull <= 30 && world.ship.hull > 0) pushLog(world, 'Warning: hull integrity critical');
    }
  }
  for (const planet of world.system.planets) {
    const pos = planetPosition(planet, world.time);
    if (collideCircle(world, pos.x, pos.y, planet.radius, SHIP.planetDamage, audio)) {
      events |= EVENT_HIT;
      setBanner(world, `HULL SCRAPE — ${planet.name.toUpperCase()}`, 2);
    }
  }
  if (collideCircle(world, STAR.x, STAR.y, STAR.r, 25, audio)) {
    events |= EVENT_HIT;
    setBanner(world, 'TOO CLOSE TO THE STAR — TURN AWAY', 2);
  }

  events |= stepFlare(world, dt, audio);
  stepDock(world, dt, audio);
  const scan = stepSurvey(world, dt, audio);
  if (scan && scan.event === 'scanned') {
    events |= EVENT_SCAN;
    world.stats.scans += 1;
  }

  // Out of fuel and barely moving, far from help: stranded.
  const ship = world.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (ship.fuel <= 0 && speed < 10 && !world.docked) {
    world.strandedTimer += dt;
    if (world.strandedTimer > 1) setBanner(world, 'OUT OF FUEL — DRIFTING', 2);
    if (world.strandedTimer > 4) {
      world.over = { reason: 'fuel', title: 'STRANDED', detail: 'Out of fuel, adrift far from help.' };
      return events | EVENT_OVER;
    }
  } else {
    world.strandedTimer = 0;
  }

  if (ship.hull <= 0) {
    world.over = { reason: 'hull', title: 'SHIP LOST', detail: 'Hull integrity reached zero.' };
    return events | EVENT_OVER;
  }

  // Survey complete: every planet and every anomaly scanned.
  const allPlanets = world.system.planets.every((p) => p.scanned);
  const allAnomalies = world.system.anomalies.every((a) => a.scanned);
  if (allPlanets && allAnomalies && !world.complete) {
    world.complete = true;
    world.score = surveyScore(world);
    audio.complete();
    return events | EVENT_COMPLETE;
  }

  world.score = surveyScore(world);
  return events;
}

// Jump to the next system after a completed survey: a new sky, harder,
// the pilot's credits and score carried over.
export function jumpToNextSystem(world) {
  world.systemIndex += 1;
  world.systemsCompleted += 1;
  const seed = world.seed + 101 * world.systemIndex;
  world.extraAsteroids += 12;
  world.random = createRandom(seed);
  world.system = createSystem(world.random, world.systemIndex, world.extraAsteroids);
  world.ship = createShip(world.system.station.x, world.system.station.y - 130);
  if (world.data > 0) {
    world.credits += world.data * 2;
    world.data = 0;
  }
  world.complete = false;
  world.scan = null;
  world.log = [];
  world.flare = { state: 'calm', timer: FLARE.firstAt, nextAt: FLARE.firstAt };
  world.ship.hull = Math.min(100, world.ship.hull + 40);
  world.ship.fuel = 100;
  world.stats.jumps += 1;
  world.score = surveyScore(world);
  pushLog(world, `Jumped to the ${world.system.name} system — survey it all`);
  pushLog(world, 'Six planets and three anomalies await. Scan them all.');
}

export { anomalyPosition, planetPosition };
export { STEP };
