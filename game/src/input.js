// Keyboard and mouse input. Keys held are read every frame; keys pressed are
// edge-triggered and cleared by the main loop once it has read them.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';
export const ACTION_JUMP = 'jump';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
  KeyJ: ACTION_JUMP,
};

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false };

  function onKeyDown(event) {
    if (event.repeat) return;
    down.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) pressed.add(action);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    down,
    mouse,
    // True while the ship should thrust, turn or brake this frame.
    get thrust() {
      return down.has('KeyW') || down.has('ArrowUp') || mouse.down;
    },
    get left() {
      return down.has('KeyA') || down.has('ArrowLeft');
    },
    get right() {
      return down.has('KeyD') || down.has('ArrowRight');
    },
    get brake() {
      return down.has('KeyS') || down.has('ArrowDown');
    },
    hasPressed(action) {
      return pressed.has(action);
    },
    clearPressed() {
      pressed.clear();
    },
  };
}
