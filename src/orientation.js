// Phones switch between the portrait and landscape layouts by rotating. The button
// asks the browser to lock the other orientation where it can (Android, in full
// screen); where it cannot (iPhone), it tells the player to turn the phone.
export function connectOrientation(button,status) {
  const touch = matchMedia('(pointer: coarse)');
  const portrait = matchMedia('(orientation: portrait)');
  const update = () => {
    button.hidden = !touch.matches;
    button.textContent = portrait.matches ? '가로' : '세로';
    button.setAttribute('aria-label',portrait.matches ? '가로 모드로 전환' : '세로 모드로 전환');
  };
  touch.addEventListener('change',update);
  portrait.addEventListener('change',update);
  update();
  button.addEventListener('click',async () => {
    const wanted = portrait.matches ? 'landscape' : 'portrait';
    try {
      if (!screen.orientation?.lock) throw new Error('unsupported');
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen({navigationUI:'hide'});
      }
      await screen.orientation.lock(wanted);
    } catch {
      status.textContent = wanted==='landscape' ? '휴대폰을 가로로 돌려 주세요' : '휴대폰을 세로로 돌려 주세요';
    }
  });
}
