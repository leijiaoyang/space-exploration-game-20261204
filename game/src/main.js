// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, survey-complete and game over.
//
// ?seed=N fixes the star system. ?shot=start|survey|chaos|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { createWorld, resetWorld, stepWorld, jumpToNextSystem, EVENT_COMPLETE, EVENT_OVER } from './world.js';
import {
  ACTION_CONFIRM, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { steerToward } from './ship.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

let screen = SCREEN_TITLE;
let best = readBest();

function camera() {
  return {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, world.ship.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, world.ship.y - VIEW_H / 2)),
  };
}

function launch() {
  audio.resume();
  resetWorld(world);
  screen = SCREEN_PLAY;
}

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  best = Math.max(best, scene.best);
  let painted = 0;
  function paint() {
    renderer.draw(screen, world, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let lastStatus = 0;

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY) {
      // Mouse steering: hold the mouse to thrust toward the cursor.
      let turn = 0;
      let mouseThrust = false;
      if (input.mouse.down) {
        const cam = camera();
        const wx = cam.x + (input.mouse.x / canvas.width) * VIEW_W;
        const wy = cam.y + (input.mouse.y / canvas.height) * VIEW_H;
        turn = steerToward(world.ship, wx, wy);
        mouseThrust = Math.hypot(wx - world.ship.x, wy - world.ship.y) > 60;
      }
      const frameInput = {
        thrust: input.thrust || mouseThrust,
        left: input.left || turn === -1,
        right: input.right || turn === 1,
        brake: input.brake,
      };
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const events = stepWorld(world, frameInput, STEP, audio);
        accumulator -= STEP;
        if (events & EVENT_OVER) {
          screen = SCREEN_OVER;
          best = Math.max(best, world.score);
          saveBest(best);
          break;
        }
        if (events & EVENT_COMPLETE) {
          screen = SCREEN_COMPLETE;
          best = Math.max(best, world.score);
          saveBest(best);
          break;
        }
      }
    }
    if (input.hasPressed(ACTION_CONFIRM) && screen === SCREEN_TITLE) launch();
    if (input.hasPressed(ACTION_PAUSE) && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
    }
    if (input.hasPressed(ACTION_MUTE)) audio.setMuted(!audio.isMuted());
    if (input.hasPressed(ACTION_RESTART)) {
      if (screen === SCREEN_OVER) {
        resetWorld(world);
        screen = SCREEN_PLAY;
      } else if (screen !== SCREEN_TITLE) {
        resetWorld(world);
        screen = SCREEN_TITLE;
      }
    }
    if (input.hasPressed(ACTION_JUMP) && screen === SCREEN_COMPLETE) {
      jumpToNextSystem(world);
      screen = SCREEN_PLAY;
    }
    input.clearPressed();
    renderer.draw(screen, world, best);
    if (now - lastStatus > 1000) {
      lastStatus = now;
      status.textContent = `Score ${world.score}. Fuel ${Math.ceil(world.ship.fuel)}. Hull ${Math.ceil(world.ship.hull)}. ${screen}.`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// The playtest handle: the world and the screen, for scripted checks.
window.starlight = {
  world,
  get screen() {
    return screen;
  },
  version: 1,
};
