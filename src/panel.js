// The control panel's dot-matrix display. Full sentences still go to the hidden
// #status live region for screen readers; the display shows what a real machine
// would: a few letters.
const words = [
  ['기계를 준비', 'LOADING'],
  ['WebGL', 'ERROR'],
  ['돌려 주세요', 'TURN PHONE'],
  ['모두 획득', 'ALL CLEAR'],
  ['인형 획득', 'WIN!'],
  ['다시 조준', 'TRY AGAIN'],
  ['줄을 느슨하게', 'MOVE'],
  ['조준', 'READY'],
  ['미끄러', 'OOPS'],
  ['걸림이 풀려', 'FREE'],
  ['걸린 집게', 'SNAG'],
  ['걸려', 'SNAG'],
  ['먼저 닿았', 'TOUCH'],
  ['내려갑니다', 'DOWN'],
  ['닫힙니다', 'CATCH'],
  ['올리는 중', 'UP'],
  ['걸림을 푸는', 'WAIT'],
  ['배출구로', 'HOME'],
  ['여는 중', 'OPEN'],
  ['기다리는 중', 'WAIT']
];

export function connectPanel() {
  const status = document.querySelector('#status');
  const led = document.querySelector('#led');
  const show = () => {
    const text = status.textContent;
    const word = words.find(([key]) => text.includes(key))?.[1] ?? '';
    if (led.textContent === word) return;
    led.textContent = word;
    led.parentElement.dataset.mood = word==='WIN!' || word==='ALL CLEAR' ? 'win' : word==='READY' || word==='TRY AGAIN' ? 'ready' : '';
  };
  new MutationObserver(show).observe(status, {childList: true, characterData: true, subtree: true});
  show();
}
