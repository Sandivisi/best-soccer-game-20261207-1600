// Street Strikers — keyboard and mouse input.
// One clear job: turn raw events into a plain control state the game reads.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    up: false, down: false, left: false, right: false,
    sprint: false,
    shootPressed: false, passPressed: false,
    anyPressed: false,
    mouseX: 640, mouseY: 360, mouseClicked: false,
  };

  function refresh() {
    state.up = keys.has('ArrowUp') || keys.has('KeyW');
    state.down = keys.has('ArrowDown') || keys.has('KeyS');
    state.left = keys.has('ArrowLeft') || keys.has('KeyA');
    state.right = keys.has('ArrowRight') || keys.has('KeyD');
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    state.anyPressed = true;
    if (e.code === 'Space') state.shootPressed = true;
    if (e.code === 'KeyX') state.passPressed = true;
    refresh();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); refresh(); });
  window.addEventListener('blur', () => { keys.clear(); refresh(); });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    state.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) { state.mouseClicked = true; state.anyPressed = true; }
  });

  // Edge-triggered actions: the game consumes these once per frame.
  state.consumeShoot = () => { const v = state.shootPressed; state.shootPressed = false; return v; };
  state.consumePass = () => { const v = state.passPressed; state.passPressed = false; return v; };
  state.consumeClick = () => { const v = state.mouseClicked; state.mouseClicked = false; return v; };
  state.consumeAny = () => { const v = state.anyPressed; state.anyPressed = false; return v; };

  return state;
}
