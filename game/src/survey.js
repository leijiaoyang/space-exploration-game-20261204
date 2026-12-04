// Surveying: scanning a planet or anomaly, the discovery log, selling data at
// the station, and the score. Scanning takes a few seconds inside range; the
// log is what the judge reads of what the pilot found.

import { DOCK_RANGE, LOG_MAX, SCAN, SCORE_PER_SYSTEM } from './config.js';
import { anomalyPosition, planetPosition } from './system.js';

export function pushLog(world, text) {
  world.log.unshift({ t: Math.floor(world.time), text });
  if (world.log.length > LOG_MAX) world.log.length = LOG_MAX;
}

export function surveyScore(world) {
  return world.credits + world.data + SCORE_PER_SYSTEM * world.systemsCompleted;
}

// Every body the pilot can scan, with its current position.
export function scannableBodies(world) {
  const out = [];
  for (const p of world.system.planets) {
    out.push({ body: p, pos: planetPosition(p, world.time), label: p.name, kind: 'planet' });
  }
  for (const a of world.system.anomalies) {
    out.push({ body: a, pos: anomalyPosition(a, world.time), label: a.name, kind: 'anomaly' });
  }
  return out;
}

export function nearestUnscanned(world) {
  let best = null;
  let bestD = Infinity;
  for (const entry of scannableBodies(world)) {
    if (entry.body.scanned) continue;
    const d = Math.hypot(entry.pos.x - world.ship.x, entry.pos.y - world.ship.y);
    if (d < bestD) {
      bestD = d;
      best = entry;
    }
  }
  return best === null ? null : { ...best, dist: bestD };
}

// Advance the scan of whatever is in range. Returns 'scanned' with the body
// when a scan completes, 'scanning' while one is under way, else null.
export function stepSurvey(world, dt, audio) {
  const target = nearestUnscanned(world);
  if (!target || target.dist > SCAN.range + target.body.radius) {
    world.scan = null;
    return null;
  }
  const body = target.body;
  body.scanProgress += dt / SCAN.seconds;
  world.scan = { body, progress: Math.min(1, body.scanProgress) };
  if (Math.floor(world.time * 2) !== Math.floor((world.time - dt) * 2)) audio.scanTick();
  if (body.scanProgress >= 1) {
    body.scanned = true;
    body.scanProgress = 0;
    world.scan = null;
    // Planets carry their data value on kindInfo; anomalies on data.
    const value = body.data ?? body.kindInfo.data;
    world.data += value;
    const blurb = body.kindInfo ? body.kindInfo.blurb : body.blurb;
    pushLog(world, `Surveyed ${body.name} — ${blurb}, +${value} Data`);
    audio.scanDone();
    return { event: 'scanned', body };
  }
  return { event: 'scanning', body };
}

// Docked at Helios Station: fuel flows back, and any survey data is sold.
export function stepDock(world, dt, audio) {
  const st = world.system.station;
  const d = Math.hypot(world.ship.x - st.x, world.ship.y - st.y);
  const docked = d < DOCK_RANGE;
  if (docked) {
    world.ship.fuel = Math.min(100, world.ship.fuel + 45 * dt);
    if (!world.docked && world.data > 0) {
      const credits = world.data * SCAN.sellRate;
      world.credits += credits;
      pushLog(world, `Sold ${world.data} survey data at Helios Station, +${credits} Credits`);
      world.data = 0;
      audio.sell();
    }
  }
  world.docked = docked;
  return docked;
}
