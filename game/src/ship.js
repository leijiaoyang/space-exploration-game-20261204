// The survey ship: thrust, turning, drag and fuel. Collisions are the world's
// job; this file only moves the ship the way the pilot asks.

import { SHIP, WORLD_W, WORLD_H } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
  };
}

// Steer toward a point (used by the mouse and by the screenshot autopilot):
// returns the turn input -1, 0 or 1 that points the nose at (tx, ty).
export function steerToward(ship, tx, ty) {
  const wanted = Math.atan2(ty - ship.y, tx - ship.x);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff > 0.12) return 1;
  if (diff < -0.12) return -1;
  return 0;
}

export function stepShip(ship, input, dt) {
  if (input.left) ship.angle -= SHIP.turnSpeed * dt;
  if (input.right) ship.angle += SHIP.turnSpeed * dt;
  const wantThrust = input.thrust && ship.fuel > 0;
  ship.thrusting = wantThrust;
  if (wantThrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuel * dt);
  } else {
    ship.fuel = Math.max(0, ship.fuel - SHIP.idleFuel * dt);
  }
  if (input.brake) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The map has edges: bounce softly off them rather than leaving the system.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - 20) { ship.x = WORLD_W - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - 20) { ship.y = WORLD_H - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }
  return { thrusting: wantThrust };
}
