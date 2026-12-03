const impactProfiles = {
  glass: {center:1280,duration:.060,minimum:.16},
  acrylic:{center:820,duration:.057,minimum:.14},
  metal: {center:1040,duration:.063,minimum:.17}
};

export function createMachineAudio(button) {
  let context, master, travel, winch, noiseBuffer;
  let enabled = true;
  let lastMix = -Infinity, lastPrize = -Infinity, lastImpact = -Infinity;

  button.addEventListener('click', () => {
    enabled = !enabled;
    button.setAttribute('aria-pressed',String(enabled));
    button.textContent = enabled ? '소리' : '음소거';
    button.setAttribute('aria-label',enabled ? '소리 끄기' : '소리 켜기');
    if (enabled) unlock();
    if (context) master.gain.setTargetAtTime(enabled ? .66 : 0,context.currentTime,.022);
  });

  function unlock() {
    if (!enabled || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = .66;
      master.connect(context.destination);
      noiseBuffer = context.createBuffer(1,context.sampleRate*2,context.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1;
      travel = createDrive(86,260);
      winch = createDrive(121,510);
    }
    if (context.state!=='running') return context.resume().catch(()=>{});
  }

  function createDrive(pitch,grain) {
    const oscillator = context.createOscillator(), filter = context.createBiquadFilter();
    const texture = context.createBufferSource(), textureFilter = context.createBiquadFilter();
    const tone = context.createGain(), layer = context.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = pitch;
    filter.type = 'lowpass';
    filter.frequency.value = 460;
    filter.Q.value = .4;
    texture.buffer = noiseBuffer;
    texture.loop = true;
    textureFilter.type = 'bandpass';
    textureFilter.frequency.value = grain;
    textureFilter.Q.value = 1.2;
    tone.gain.value = layer.gain.value = 0;
    oscillator.connect(filter).connect(tone).connect(master);
    texture.connect(textureFilter).connect(layer).connect(master);
    oscillator.start();
    texture.start();
    return {oscillator,filter,textureFilter,tone,layer};
  }

  function audible() {
    return enabled && context?.state==='running';
  }

  function chime() {
    const start = context.currentTime+.055;
    const oscillator = context.createOscillator(), envelope = context.createGain();
    oscillator.frequency.setValueAtTime(587.33,start);
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(.039,start+.025);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+.31);
    oscillator.connect(envelope).connect(master);
    oscillator.start(start);
    oscillator.stop(start+.313);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }

  function rustle(center,volume,duration) {
    const start = context.currentTime;
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), envelope = context.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = center;
    filter.Q.value = .75;
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0001,volume),start+.011);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(filter).connect(envelope).connect(master);
    source.start(start,Math.random());
    source.stop(start+duration+.002);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
  }

  function impact(material,impulse) {
    const profile = impactProfiles[material];
    if (!audible() || !profile || impulse<profile.minimum) return;
    const now = context.currentTime;
    if (now-lastImpact<.34) return;
    lastImpact=now;
    rustle(profile.center,Math.min(.027,.018*Math.sqrt(impulse/profile.minimum)),profile.duration);
  }

  function click() {
    const play = ()=>{
      if (!audible()) return;
      rustle(600,.022,.048);
    };
    if (audible()) play();
    else unlock()?.then(play);
  }

  function prize() {
    if (!audible() || context.currentTime-lastPrize<.72) return;
    lastPrize = context.currentTime;
    chime();
  }

  function delivery() {
    if (!audible()) return;
    rustle(330,.043,.115);
    prize();
  }

  function drive(voice,pitch,amount,grain,now) {
    voice.oscillator.frequency.setTargetAtTime(pitch,now,.065);
    voice.filter.frequency.setTargetAtTime(260+pitch*1.7,now,.075);
    voice.textureFilter.frequency.setTargetAtTime(grain,now,.08);
    voice.tone.gain.setTargetAtTime(amount,now,.052);
    voice.layer.gain.setTargetAtTime(amount*.65,now,.083);
  }

  function update(horizontalSpeed,reelSpeed,tension) {
    if (!audible()) return;
    const now = context.currentTime;
    if (now-lastMix<.023) return;
    lastMix=now;
    const sideways=Math.min(1,Math.max(0,(horizontalSpeed-.039)/1.62));
    const winding=Math.min(1,Math.max(0,(Math.abs(reelSpeed)-.026)/1.48));
    const load=Math.min(1,Math.max(0,tension/51));
    const reelingIn=reelSpeed<0;
    drive(travel,79+55*sideways,.030*sideways,260+260*sideways,now);
    drive(winch,(reelingIn ? 105 : 76)+winding*(reelingIn ? 84 : 58)-load*18,
      winding*(reelingIn ? .032 : .028)*(1+.21*load),395+250*winding,now);
  }

  return {unlock,click,impact,delivery,prize,update};
}
