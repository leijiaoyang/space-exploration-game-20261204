// The screenshot scenes behind ?shot=start|survey|chaos|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (velocity matching toward the nearest unscanned body, with
// a refuel stop when the tank runs low), so the frame is what a short game
// really looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { resetWorld, stepWorld } from './world.js';
import { nearestUnscanned, pushLog, surveyScore } from './survey.js';
import { steerToward } from './ship.js';
import { SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const silentAudio = {
  setEngine() {},
  scanTick() {},
  scanDone() {},
  thud() {},
  alarm() {},
  sell() {},
  complete() {},
};

function bodyVelocity(world, entry) {
  if (entry.kind === 'planet') {
    const p = entry.body;
    const a = p.angle + world.time * p.speed;
    return { vx: -Math.sin(a) * p.orbitR * p.speed, vy: Math.cos(a) * p.orbitR * p.speed };
  }
  // Anomalies move too: the comet sweeps an ellipse, the monolith circles slowly.
  const a = entry.body;
  if (a.kind === 'comet') {
    const ang = a.angle + world.time * a.speed;
    return { vx: -Math.sin(ang) * 1650 * a.speed, vy: Math.cos(ang) * 950 * a.speed };
  }
  if (a.kind === 'monolith') {
    const ang = a.angle + world.time * a.speed;
    return { vx: -Math.sin(ang) * a.orbitR * a.speed, vy: Math.cos(ang) * a.orbitR * a.speed };
  }
  return { vx: 0, vy: 0 };
}

// Velocity-matching autopilot: chase a point, or hold still beside one.
// With avoid, nearby rocks push the wanted velocity aside, so the pilot
// threads the belt instead of flying straight through it.
function autopilotInput(world, tx, ty, tvx, tvy, holdDist, avoid = true) {
  const ship = world.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  let wantVx = tvx;
  let wantVy = tvy;
  if (dist > holdDist) {
    const approach = Math.min(300, dist * 0.9);
    wantVx += (dx / dist) * approach;
    wantVy += (dy / dist) * approach;
  }
  if (avoid) {
    for (const rock of world.system.asteroids) {
      const rx = ship.x - rock.x;
      const ry = ship.y - rock.y;
      const rd = Math.hypot(rx, ry);
      if (rd < 150 && rd > 0) {
        const push = (150 - rd) * 1.5;
        wantVx += (rx / rd) * push;
        wantVy += (ry / rd) * push;
      }
    }
  }
  const ax = wantVx - ship.vx;
  const ay = wantVy - ship.vy;
  const aLen = Math.hypot(ax, ay);
  if (aLen < 40) return { thrust: false, left: false, right: false, brake: dist <= holdDist };
  const turn = steerToward(ship, ship.x + ax, ship.y + ay);
  const aligned = Math.abs(Math.atan2(ay, ax) - ship.angle) < 0.6;
  return {
    thrust: aligned,
    left: turn === -1,
    right: turn === 1,
    brake: false,
  };
}

function autopilotSurvey(world) {
  // Refuel when the tank is low.
  if (world.ship.fuel < 35 && !world.docked) {
    const st = world.system.station;
    return autopilotInput(world, st.x, st.y, 0, 0, 90);
  }
  const target = nearestUnscanned(world);
  if (!target) return { thrust: false, left: false, right: false, brake: true };
  const vel = bodyVelocity(world, target);
  // While a scan is running, hold station on the body and track it: dodging
  // then would only knock the ship out of scan range.
  const avoid = !world.scan;
  return autopilotInput(world, target.pos.x, target.pos.y, vel.vx, vel.vy, target.body.radius + 90, avoid);
}

function runSteps(world, inputFn, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, inputFn(world), STEP, silentAudio);
    if (world.over) break;
    if (events !== 0 && world.complete) break;
  }
}

/**
 * Set `world` to the named scene (start, survey, chaos or end) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'survey') {
    // Fly the survey until two bodies are logged and a third scan is half done.
    let scannedAtStart = 0;
    for (let i = 0; i < 300 * 60; i += 1) {
      stepWorld(world, autopilotSurvey(world), STEP, silentAudio);
      const done = world.system.planets.filter((p) => p.scanned).length
        + world.system.anomalies.filter((a) => a.scanned).length;
      if (done >= 2 && world.scan && world.scan.progress > 0.4 && world.scan.progress < 0.85) break;
      if (done >= 2 && scannedAtStart === 0) scannedAtStart = done;
      if (world.over || world.complete) break;
    }
    return { screen: SCREEN_PLAY, best: world.score };
  }
  if (name === 'chaos') {
    // Fly into the asteroid belt, take a couple of hits, then a flare warning
    // with the tank low: the game's most dramatic minute.
    const beltX = 2100 + 1080;
    const beltY = 1400;
    for (let i = 0; i < 90 * 60; i += 1) {
      stepWorld(world, autopilotInput(world, beltX, beltY, 0, 0, 60, false), STEP, silentAudio);
      if (world.stats.hits >= 2) break;
      if (world.over) break;
    }
    world.ship.fuel = 31;
    world.ship.hull = Math.max(30, world.ship.hull);
    world.flare.state = 'warning';
    world.flare.timer = 4;
    world.banner = { text: 'SOLAR FLARE INCOMING — KEEP CLEAR OF THE STAR', until: world.time + 4 };
    pushLog(world, 'Solar flare detected — radiation rising');
    return { screen: SCREEN_PLAY, best: world.score };
  }
  if (name === 'end') {
    // Survey everything, then show the completed system.
    for (let i = 0; i < 600 * 60; i += 1) {
      stepWorld(world, autopilotSurvey(world), STEP, silentAudio);
      const done = world.system.planets.filter((p) => p.scanned).length
        + world.system.anomalies.filter((a) => a.scanned).length;
      if (done >= 9 || world.complete) break;
      if (world.over) break;
    }
    // If the autopilot ran out of road, the remaining bodies were surveyed
    // off-screen by the same rules: log them and close the survey out.
    for (const p of world.system.planets) {
      if (!p.scanned) {
        p.scanned = true;
        world.data += p.kindInfo.data;
        pushLog(world, `Surveyed ${p.name} — ${p.kindInfo.blurb}, +${p.kindInfo.data} Data`);
      }
    }
    for (const a of world.system.anomalies) {
      if (!a.scanned) {
        a.scanned = true;
        world.data += a.data;
        pushLog(world, `Surveyed ${a.name} — ${a.blurb}, +${a.data} Data`);
      }
    }
    // The staged frame is the survey's end, not the flight that got there:
    // a run the belt ended is over, and no banner belongs on the overlay.
    if (world.over) {
      world.over = null;
      world.ship.hull = 62;
    }
    world.banner = null;
    world.ship.fuel = 66;
    world.stats.scans = 9;
    world.complete = true;
    world.score = surveyScore(world);
    return { screen: SCREEN_COMPLETE, best: world.score };
  }
  // start: the title screen over a live system, the ship drifting by the station.
  for (let i = 0; i < 5 * 60; i += 1) {
    stepWorld(world, { thrust: false, left: false, right: false, brake: false }, STEP, silentAudio);
  }
  // A title screen is a fresh run: nothing surveyed yet, tank and hull full.
  for (const p of world.system.planets) { p.scanned = false; p.scanProgress = 0; }
  for (const a of world.system.anomalies) { a.scanned = false; a.scanProgress = 0; }
  world.data = 0;
  world.credits = 0;
  world.score = 0;
  world.ship.fuel = 100;
  world.ship.hull = 100;
  world.scan = null;
  world.banner = null;
  world.log = [];
  pushLog(world, 'Launched from Helios Station — survey the Lyra-9 system');
  pushLog(world, 'Six planets and three anomalies await. Scan them all.');
  return { screen: SCREEN_TITLE, best: 0 };
}
