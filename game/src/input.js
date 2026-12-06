// Keyboard and mouse state, turned into the intents the simulation reads.

export function createInput(canvas) {
  const state = {
    thrust: false,
    brake: false,
    scanPressed: false,
    chartToggle: false,
    enterPressed: false,
    clickPressed: false,
    aimX: 0,
    aimY: 0,
    mouseX: 0,
    mouseY: 0,
  };

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (code === 'KeyW' || code === 'ArrowUp') state.thrust = true;
    if (code === 'KeyS' || code === 'ArrowDown') state.brake = true;
    if (code === 'KeyE' && !event.repeat) state.scanPressed = true;
    if (code === 'KeyM' && !event.repeat) state.chartToggle = true;
    if (code === 'Enter' && !event.repeat) state.enterPressed = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const code = event.code;
    if (code === 'KeyW' || code === 'ArrowUp') state.thrust = false;
    if (code === 'KeyS' || code === 'ArrowDown') state.brake = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    state.mouseX = event.offsetX;
    state.mouseY = event.offsetY;
  });

  canvas.addEventListener('mousedown', (event) => {
    state.mouseX = event.offsetX;
    state.mouseY = event.offsetY;
    state.clickPressed = true;
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    state.wheelDelta = Math.sign(event.deltaY);
  }, { passive: false });

  return state;
}

export function takePress(input, key) {
  const pressed = input[key];
  input[key] = false;
  return pressed;
}
