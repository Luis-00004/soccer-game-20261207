// Keyboard and mouse, read once per frame: held keys, pressed-this-frame keys (edge
// triggered, so a pass fires once per tap) and the pointer's position in canvas pixels.
// Nothing here knows about soccer; main.js turns these into intents.
export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouseX: 640,
    mouseY: 400,
    mouseClicked: false,
    mouseDown: false,
  };
}

/** Wire the listeners; `toCanvas` maps a client point to canvas pixels. */
export function attachInput(input, toCanvas) {
  window.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!input.keys.has(key)) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    input.keys.delete(key);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  window.addEventListener('pointermove', (event) => {
    const p = toCanvas(event.clientX, event.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  window.addEventListener('pointerdown', (event) => {
    const p = toCanvas(event.clientX, event.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.mouseClicked = true;
  });
  window.addEventListener('pointerup', () => {
    input.mouseDown = false;
  });
}

/** The held movement direction, -1/0/1 on each axis, from WASD or the arrow keys. */
export function moveVector(input) {
  const left = input.keys.has('a') || input.keys.has('ArrowLeft');
  const right = input.keys.has('d') || input.keys.has('ArrowRight');
  const up = input.keys.has('w') || input.keys.has('ArrowUp');
  const down = input.keys.has('s') || input.keys.has('ArrowDown');
  return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
}

/** True when the key was pressed since the last frame (and not held from before). */
export function wasPressed(input, key) {
  return input.pressed.has(key);
}

/** Clear the edge-triggered presses at the end of a frame. */
export function endFrame(input) {
  input.pressed.clear();
  input.mouseClicked = false;
}
