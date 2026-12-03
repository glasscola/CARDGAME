import {makeJoystick} from './joystick-model.js';

export function connectInput({drop, reset, changeView, turnView}) {
  const stick = document.querySelector('#joystick');
  const lever = stick.querySelector('.stick-lever');
  const pose = makeJoystick(stick);
  const direction = [0, 0];
  let pointer = null;
  let startX = 0;
  let startY = 0;
  let travel = 36;
  let touch = false;

  function move(x, y) {
    const distance = Math.hypot(x, y);
    const scale = Math.min(1, travel / (distance || 1));
    const deadZone = travel * .075;
    // Arcade sticks are 8-way microswitches: each axis motor is either off or at full speed.
    const engaged = distance > Math.max(deadZone, travel * (touch ? .22 : .18));
    const sector = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * Math.PI / 4;
    direction[0] = engaged ? Math.round(Math.cos(sector)) : 0;
    direction[1] = engaged ? Math.round(Math.sin(sector)) : 0;
    lever.style.transform = 'rotateX(' + (-y * scale / travel * 31) + 'deg) rotateZ(' + (x * scale / travel * 32) + 'deg)';
    pose(x*scale/travel,y*scale/travel);
  }

  function release() {
    const released = pointer;
    pointer = null;
    stick.classList.remove('held');
    move(0, 0);
    if (released !== null && stick.hasPointerCapture(released)) stick.releasePointerCapture(released);
  }

  stick.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0) return;
    event.preventDefault();
    pointer = event.pointerId;
    touch = event.pointerType==='touch';
    travel = stick.clientWidth * (touch ? .37 : .30);
    startX = event.clientX;
    startY = event.clientY;
    stick.setPointerCapture(pointer);
    stick.classList.add('held');
  });
  stick.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) move(event.clientX - startX, event.clientY - startY);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(type, event => {
      if (event.pointerId === pointer) release();
    });
  }
  window.addEventListener('blur', release);
  document.querySelector('#drop').addEventListener('click', () => {
    release();
    drop();
  });
  document.querySelector('#reset').addEventListener('click', event => {
    release();
    event.currentTarget.closest('details')?.removeAttribute('open');
    reset();
  });
  for (const button of document.querySelectorAll('[data-turn]')) {
    button.addEventListener('click', () => turnView(Number(button.dataset.turn)));
  }
  for (const button of document.querySelectorAll('[data-view]')) {
    button.addEventListener('click', () => changeView(Number(button.dataset.view)));
  }
  return {direction, release, setEnabled(enabled) {
    if (!enabled) release();
    stick.disabled = !enabled;
  }};
}
