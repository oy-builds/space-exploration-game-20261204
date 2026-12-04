// Keyboard and mouse input. Keys drive the ship directly; a mouse click on
// open space sets a nav waypoint the autopilot steers to, and a click on the
// action button (or the E / H / R keys) starts the action the HUD offers.
// The canvas is scaled to the window, so mouse positions are mapped back into
// the 1280x720 logical playfield.
import { KEYS, VIEW } from './config.js';

/** Attach listeners to `canvas` and return the live input state. */
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    /** Mouse position in logical coordinates, or null when off-canvas. */
    mouse: null,
    /** Queued clicks in logical coordinates, consumed by the loop. */
    clicks: [],
    /** True while the left mouse button is held. */
    mouseDown: false,
    /** True while the mouse hovers the action button; set by the loop. */
    overActionButton: false,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    // The game owns these keys; keep the page from scrolling on arrows/space.
    if ([...KEYS.thrust, ...KEYS.brake, ...KEYS.left, ...KEYS.right, 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.code));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    input.mouse = toLogical(event);
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouse = null;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouseDown = true;
    input.clicks.push(toLogical(event));
    event.preventDefault();
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

/** True while any of `codes` is held. */
export function keyHeld(input, codes) {
  return codes.some((code) => input.keys.has(code));
}

/** True if any of `codes` was pressed since the last consume. */
export function keyPressed(input, codes) {
  for (const code of codes) {
    if (input.keys.has(code)) {
      input.keys.delete(code);
      return true;
    }
  }
  return false;
}

/** Read the held keys as a ship control: { thrust, brake, left, right }. */
export function readShipControls(input) {
  return {
    thrust: keyHeld(input, KEYS.thrust),
    brake: keyHeld(input, KEYS.brake),
    left: keyHeld(input, KEYS.left),
    right: keyHeld(input, KEYS.right),
  };
}
