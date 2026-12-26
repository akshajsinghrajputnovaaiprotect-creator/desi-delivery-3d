// Keyboard and touch controls.

export function createControls(game) {
  const input = { throttle: 0, steer: 0, brake: 0, boost: 0 };
  const held = { gas: false, brake: false, left: false, right: false, boost: false };

  const sync = () => {
    input.throttle = held.gas ? 1 : 0;
    input.brake = held.brake ? 1 : 0;
    input.steer = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    input.boost = held.boost ? 1 : 0;
  };

  const buttons = document.querySelectorAll('[data-act]');
  buttons.forEach((btn) => {
    const act = btn.dataset.act;

    const press = (e) => {
      e.preventDefault();
      if (act === 'horn') {
        game.horn();
        return;
      }
      if (act === 'light') {
        game.toggleLight();
        return;
      }
      if (held[act] === undefined) return;
      btn.classList.add('on');
      held[act] = true;
      sync();
    };

    const release = () => {
      if (held[act] === undefined) return;
      btn.classList.remove('on');
      held[act] = false;
      sync();
    };

    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  const keyMap = {
    KeyW: 'gas',
    ArrowUp: 'gas',
    KeyS: 'brake',
    ArrowDown: 'brake',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    Space: 'boost'
  };

  const typing = () => {
    const el = document.activeElement;
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
  };

  window.addEventListener('keydown', (e) => {
    if (typing()) return;
    if (e.repeat) {
      if (keyMap[e.code] || e.code === 'Space') e.preventDefault();
      return;
    }
    if (keyMap[e.code]) {
      e.preventDefault();
      held[keyMap[e.code]] = true;
      sync();
      return;
    }
    switch (e.code) {
      case 'KeyH':
        game.horn();
        break;
      case 'KeyL':
        game.toggleLight();
        break;
      case 'KeyP':
        game.togglePhone();
        break;
      case 'KeyC':
        game.toggleCamera();
        break;
      case 'Escape':
        game.togglePause();
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (typing()) return;
    if (keyMap[e.code]) {
      held[keyMap[e.code]] = false;
      sync();
    }
  });

  window.addEventListener('blur', () => {
    held.gas = held.brake = held.left = held.right = held.boost = false;
    sync();
  });

  // Block double-tap zoom on the game canvas.
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  return { input };
}
