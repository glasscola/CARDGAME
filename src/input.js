const directionKeys = {
  ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down',
  KeyA:'left', KeyD:'right', KeyW:'up', KeyS:'down'
};

export function connectInput({drop, reset, changeView}) {
  const held = new Map();
  const keys = [...document.querySelectorAll('[data-dir]')];
  const refresh = () => {
    const directions = new Set(held.values());
    for (const key of keys) key.classList.toggle('held',directions.has(key.dataset.dir));
  };
  window.addEventListener('keydown',event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = directionKeys[event.code];
    if (direction) {
      event.preventDefault();
      held.set(event.code,direction);
      refresh();
    }
    if (event.repeat) return;
    if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      drop();
    }
    if (/^Digit[1-4]$/.test(event.code)) changeView(Number(event.code.at(-1))-1);
  });
  window.addEventListener('keyup',event => {held.delete(event.code); refresh();});
  window.addEventListener('blur',() => {held.clear(); refresh();});
  for (const key of keys) {
    key.addEventListener('pointerdown',event => {
      event.preventDefault();
      key.setPointerCapture(event.pointerId);
      held.set(event.pointerId,key.dataset.dir);
      refresh();
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      key.addEventListener(type,event => {held.delete(event.pointerId); refresh();});
    }
  }
  document.querySelector('#drop').addEventListener('click',drop);
  document.querySelector('#reset').addEventListener('click',reset);
  for (const button of document.querySelectorAll('[data-view]')) {
    button.addEventListener('click',() => changeView(Number(button.dataset.view)));
  }
  return () => {
    const pressed = new Set(held.values());
    return [Number(pressed.has('right'))-Number(pressed.has('left')), Number(pressed.has('down'))-Number(pressed.has('up'))];
  };
}
