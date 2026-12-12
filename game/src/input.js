// input.js — keyboard state and mouse clicks translated into maze cells.

import { VIEW } from './config.js';

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas, hooks) {
  const held = new Set();
  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      held.add(event.code);
      event.preventDefault();
    } else if (event.code === 'Space' || event.code === 'Enter') {
      hooks.onConfirm();
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      hooks.onPause();
    } else if (event.code === 'KeyR') {
      hooks.onRestart();
    } else if (event.code === 'KeyH') {
      hooks.onHint();
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    const y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
    hooks.onCanvasPoint(x, y);
  });

  return {
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const [dx, dy] = KEY_DIRS[code];
        x += dx;
        y += dy;
      }
      return { x: Math.sign(x), y: Math.sign(y) };
    },
  };
}
