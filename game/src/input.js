// Keyboard and touch, reduced to the few things the machine understands: two flippers, a plunger,
// the service menu's three keys, and one key that means "start the next thing".

const KEYMAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'launch',
  KeyS: 'menu',
  ArrowDown: 'menu',
  KeyX: 'nudge',
  Digit1: 'row1',
  Digit2: 'row2',
  Digit3: 'row3',
  Enter: 'next',
  KeyR: 'next',
};

export function createInput(target = window) {
  const held = { left: false, right: false, launch: false };
  const pressed = [];
  const down = new Set();

  function onKey(e, isDown) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (isDown) {
      e.preventDefault();
      if (down.has(e.code)) return;
      down.add(e.code);
      if (action === 'left' || action === 'right' || action === 'launch') held[action] = true;
      else pressed.push(action);
    } else {
      down.delete(e.code);
      if (action === 'left' || action === 'right' || action === 'launch') held[action] = false;
    }
  }

  const keyDown = (e) => onKey(e, true);
  const keyUp = (e) => onKey(e, false);
  target.addEventListener('keydown', keyDown);
  target.addEventListener('keyup', keyUp);

  function onPointer(x, width, kind) {
    if (kind === 'down') {
      if (x < width * 0.42) held.left = true;
      else if (x > width * 0.58) held.right = true;
      else pressed.push('launch');
    } else {
      held.left = false;
      held.right = false;
    }
  }

  return {
    held,
    /** Actions pressed since the last call; cleared as they are handed over. */
    drainPressed() {
      const out = pressed.slice();
      pressed.length = 0;
      return out;
    },
    onPointer,
    dispose() {
      target.removeEventListener('keydown', keyDown);
      target.removeEventListener('keyup', keyUp);
    },
  };
}
