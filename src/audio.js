const impactProfiles = {
  glass: {pitch:1180,end:965,ring:2130,tail:.105,tone:'sine',grit:1960,spread:.028,level:.092},
  acrylic:{pitch:640,end:395,ring:1240,tail:.061,tone:'triangle',grit:1220,spread:.031,level:.091},
  metal: {pitch:940,end:758,ring:1740,tail:.117,tone:'sine',grit:2240,spread:.023,level:.098},
  tray:  {pitch:182,end:78,ring:345,tail:.102,tone:'triangle',grit:560,spread:.069,level:.105},
  cloth: {pitch:91,end:46,ring:0,tail:.092,tone:'sine',grit:410,spread:.081,level:.085}
};

export function createMachineAudio(button) {
  let context, master, travel, winch, noiseBuffer;
  let enabled = true;
  let previousStage = 'aim', previousMode = 'idle', lastMix = -Infinity, lastPrize = -Infinity;
  const previousImpact = new Map();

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

  function pulse(frequency,end,volume,duration,type='sine',delay=0,attack=.006) {
    const start = context.currentTime+delay;
    const oscillator = context.createOscillator(), envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency,start);
    oscillator.frequency.exponentialRampToValueAtTime(end,start+duration);
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0001,volume),start+attack);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
    oscillator.connect(envelope).connect(master);
    oscillator.start(start);
    oscillator.stop(start+duration+.002);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }

  function rustle(center,volume,duration,delay=0,q=.85) {
    const start = context.currentTime+delay;
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), envelope = context.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = center;
    filter.Q.value = q;
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0001,volume),start+.004);
    envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(filter).connect(envelope).connect(master);
    source.start(start,Math.random());
    source.stop(start+duration+.002);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
  }

  function impact(material,impulse) {
    const profile = impactProfiles[material];
    if (!audible() || !profile || impulse<.017) return;
    const now = context.currentTime;
    const last = previousImpact.get(material);
    // Sustained pressure shares one impact, while a fresh contact can ring again.
    const fresh = !last || now-last.seen>.050 || impulse>last.impulse*1.65;
    const available = !last || now-last.played>(material==='cloth' ? .10 : .060);
    const play = fresh && available;
    previousImpact.set(material,{seen:now,played:play ? now : last?.played ?? -Infinity,impulse});
    if (!play) return;
    const strength = Math.min(1,Math.sqrt(impulse/.35));
    const variation = .96+Math.random()*.08;
    const gain = profile.level*strength;
    pulse(profile.pitch*variation,profile.end*variation,gain,profile.tail,profile.tone);
    if (profile.ring) pulse(profile.ring*variation,profile.ring*.93,gain*.24,profile.tail*.71);
    rustle(profile.grit,gain*(material==='cloth' ? 1 : .48),profile.spread);
  }

  function click() {
    const play = ()=>{
      if (!audible()) return;
      rustle(1310,.066,.034);
      pulse(257,126,.046,.055,'triangle');
    };
    if (audible()) play();
    else unlock()?.then(play);
  }

  function prize() {
    if (!audible() || context.currentTime-lastPrize<.72) return;
    lastPrize = context.currentTime;
    // A short two-note acknowledgement with the level of an arcade cabinet speaker.
    for (const [note,delay,level] of [[523.25,.04,.049],[698.46,.142,.056]]) {
      pulse(note,note,level,.26,'sine',delay,.012);
      pulse(note*2.003,note*2,level*.19,.15,'sine',delay,.009);
    }
  }

  function delivery() {
    if (!audible()) return;
    pulse(121,49,.090,.14,'triangle');
    rustle(405,.080,.117);
    pulse(405,210,.025,.080,'triangle',.056);
    rustle(1180,.038,.045,.080);
    prize();
  }

  function drive(voice,pitch,amount,grain,now) {
    voice.oscillator.frequency.setTargetAtTime(pitch,now,.065);
    voice.filter.frequency.setTargetAtTime(260+pitch*1.7,now,.075);
    voice.textureFilter.frequency.setTargetAtTime(grain,now,.08);
    voice.tone.gain.setTargetAtTime(amount,now,.052);
    voice.layer.gain.setTargetAtTime(amount*.65,now,.083);
  }

  function update(stage,horizontalSpeed,reelSpeed,tension) {
    if (!audible()) return;
    const now = context.currentTime;
    if (now-lastMix<.021 && stage===previousStage) return;
    lastMix=now;
    const sideways=Math.min(1,Math.max(0,(horizontalSpeed-.039)/1.62));
    const winding=Math.min(1,Math.max(0,(Math.abs(reelSpeed)-.026)/1.48));
    const load=Math.min(1,Math.max(0,tension/51));
    const reelingIn=reelSpeed<0;
    const mode=winding>.07 ? 'reel' : sideways>.12 ? 'travel' : 'idle';
    if (stage!==previousStage) {
      if (stage==='close') {
        pulse(180,104,.035,.077,'triangle');
        rustle(1050,.055,.048,.035);
      } else if (stage==='release') {
        rustle(1460,.041,.040);
        pulse(325,218,.032,.061);
      }
    }
    if (mode!==previousMode) {
      if (mode==='travel' || mode==='reel') rustle(mode==='reel' ? 910 : 660,.036,.046);
      else rustle(670,.024,.036);
    }
    previousMode=mode;
    previousStage=stage;
    drive(travel,79+55*sideways,.035*sideways,260+340*sideways,now);
    drive(winch,(reelingIn ? 105 : 76)+winding*(reelingIn ? 84 : 58)-load*18,
      winding*(reelingIn ? .041 : .035)*(1+.28*load),410+355*winding,now);
  }

  return {unlock,click,impact,delivery,prize,update};
}
