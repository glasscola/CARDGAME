export function createMachineAudio(button) {
  let context, motor, level;
  let enabled = true;
  button.addEventListener('click', () => {
    enabled = !enabled;
    button.setAttribute('aria-pressed',String(enabled));
    button.textContent = enabled ? '소리' : '음소거';
    if (enabled) unlock();
    else if (context) level.gain.setTargetAtTime(0,context.currentTime,.025);
  });

  function unlock() {
    if (!enabled || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      motor = context.createOscillator();
      motor.type = 'triangle';
      level = context.createGain();
      level.gain.value = 0;
      motor.connect(level).connect(context.destination);
      motor.start();
    }
    if (context.state==='suspended') context.resume().catch(()=>{});
  }

  function pulse(frequency, end, amplitude, duration, type='sine') {
    if (!enabled || context?.state!=='running') return;
    const now = context.currentTime;
    const oscillator = context.createOscillator(), envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency,now);
    oscillator.frequency.exponentialRampToValueAtTime(end,now+duration);
    envelope.gain.setValueAtTime(amplitude,now);
    envelope.gain.exponentialRampToValueAtTime(.0001,now+duration);
    oscillator.connect(envelope).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now+duration);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }

  return {unlock,
    click:()=>pulse(240,105,.085,.065,'triangle'),
    impact(material,impulse) {
      const gain = Math.min(.11,.013+impulse*.31);
      switch (material) {
        case 'glass': pulse(920,735,gain,.16,'triangle'); pulse(1960,1490,gain*.35,.085); break;
        case 'acrylic': pulse(535,282,gain,.088,'triangle'); break;
        case 'metal': pulse(1130,817,gain,.125,'triangle'); break;
        case 'tray': pulse(175,82,gain,.12,'triangle'); break;
        case 'cloth': pulse(78,44,gain*.55,.066); break;
      }
    },
    prize:()=>pulse(96,42,.15,.23,'triangle'),
    update(stage,speed,tension) {
      if (!enabled || context?.state!=='running') return;
      const winding = stage==='lower' || stage==='lift';
      const frequency = winding ? (stage==='lower' ? 138 : 174)-Math.min(tension,55)*.65 : 76+speed*47;
      const gain = winding ? .036 : Math.min(.038,speed*.028);
      motor.frequency.setTargetAtTime(frequency,context.currentTime,.07);
      level.gain.setTargetAtTime(gain,context.currentTime,.06);
    }
  };
}
