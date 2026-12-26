import { MathUtils } from 'three';

export function controls(game, flight, audio, target, flow, dt) {
  const stick = game.querySelector('.joystick');
  const knob = game.querySelector('#knob');
  const fire = game.querySelector('#swing');
  const jump = game.querySelector('#jump');
  const keys = new Set();
  const pointers = new Map();
  const mode = game.querySelector('#mode');
  const input = { assisted: true, yaw: 0, pitch: -.12, x: 0, y: 0, active: false };

  function shoot() {
    audio.unlock();
    if (input.assisted) flow.start();
    else flight.attach(target());
    fire.setAttribute('aria-pressed', String(flow.held || !!flight.anchor));
  }

  function release() {
    if (keys.has('Space') || pointers.has(fire)) return;
    flow.release();
    flight.release();
    fire.setAttribute('aria-pressed', 'false');
  }

  function drag(event) {
    const look = pointers.get(game);
    if (look?.id === event.pointerId) {
      input.yaw -= (event.clientX - look.x) * .006;
      input.pitch = MathUtils.clamp(input.pitch - (event.clientY - look.y) * .005, -1.3, 1.35);
      look.x = event.clientX;
      look.y = event.clientY;
    }
    const pad = pointers.get(stick);
    if (pad?.id !== event.pointerId) return;
    const dx = event.clientX - pad.x;
    const dy = event.clientY - pad.y;
    const size = stick.clientWidth * .36;
    const range = Math.max(size, Math.hypot(dx, dy));
    input.x = dx / range;
    input.y = -dy / range;
    knob.style.transform = `translate(${input.x * size}px, ${-input.y * size}px)`;
  }

  game.addEventListener('pointerdown', event => {
    if (!input.active || event.button !== 0) return;
    const control = event.target.closest('button, .joystick') || game;
    if (control === jump) return flight.jump();
    if (![game, fire, stick].includes(control) || pointers.has(control)) return;
    event.preventDefault();
    control.setPointerCapture(event.pointerId);
    const rect = control.getBoundingClientRect();
    pointers.set(control, {
      id: event.pointerId,
      x: control === stick ? rect.left + rect.width / 2 : event.clientX,
      y: control === stick ? rect.top + rect.height / 2 : event.clientY,
    });
    if (control === fire) shoot();
    drag(event);
  });
  game.addEventListener('pointermove', drag);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    game.addEventListener(type, event => {
      for (const [control, pointer] of pointers) {
        if (pointer.id !== event.pointerId) continue;
        pointers.delete(control);
        if (control === fire) release();
        if (control === stick) {
          input.x = input.y = 0;
          knob.style.transform = '';
        }
      }
    });
  }
  game.addEventListener('contextmenu', event => event.preventDefault());
  window.addEventListener('keydown', event => {
    if (!input.active || event.repeat || event.metaKey || event.ctrlKey) return;
    keys.add(event.code);
    if (event.code === 'Space') {
      event.preventDefault();
      shoot();
    }
    if (event.code === 'KeyJ') flight.jump();
  });
  window.addEventListener('keyup', event => {
    keys.delete(event.code);
    if (event.code === 'Space') release();
  });
  input.clear = () => {
    pointers.clear();
    keys.clear();
    input.x = input.y = 0;
    knob.style.transform = '';
    release();
  };
  const key = (code, arrow) => Number(keys.has(code) || keys.has(arrow));
  mode.addEventListener('click', () => {
    input.clear();
    input.assisted = !input.assisted;
    mode.textContent = input.assisted ? '연속 스윙' : '수동 조준';
    input.pitch = input.assisted ? -.12 : .42;
    if (input.assisted) input.yaw = 0;
    else input.yaw -= .49;
  });
  input.step = () => {
    const x = input.x + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft');
    const y = input.y + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown');
    const guided = flow.held && flow.update(dt, input.yaw, x, y);
    flight.step(x, y, input.yaw, guided);
  };
  return input;
}
