/* 橡果神射手 · 原創小樂團。譜、樂器、遊戲音效全在這裡，離線不載音檔。 */
window.Sound = (() => {
  'use strict';

  // 每小節一列。前四音為行進低音，接鋼琴和弦、八個 swing 八分音符。
  // 0 留白，-1 延音。最後一欄可加伴奏樂器的應答句。
  const stroll = [
    [[41,45,48,49],[57,62,65], [69,-1,72,74,72,69,65,67]],
    [[42,45,48,42],[57,60,63], [69,0,66,63,60,-1,0,0],[0,0,0,0,0,63,66,69]],
    [[43,46,50,49],[58,62,65], [70,-1,74,77,76,74,70,67]],
    [[48,43,40,36],[58,62,64], [72,-1,-1,70,67,0,0,64],[0,0,0,0,0,58,62,0]],
    [[41,45,48,47],[57,60,62], [65,69,72,77,-1,76,72,69]],
    [[45,49,52,49],[55,61,64], [73,0,76,0,79,-1,-1,76],[0,61,0,64,0,0,67,0]],
    [[50,45,41,38],[57,60,65], [77,0,74,72,69,-1,0,0],[0,0,0,0,0,60,62,65]],
    [[48,46,43,40],[58,60,64], [67,-1,64,0,60,62,64,67]],
    [[46,50,53,46],[55,58,62], [70,-1,-1,74,77,74,70,67],[62,0,65,0,0,0,0,0]],
    [[47,50,53,47],[56,59,62], [68,-1,-1,71,74,71,68,65],[62,0,65,0,0,0,0,0]],
    [[48,45,41,40],[57,60,65], [69,-1,-1,72,77,-1,72,69]],
    [[38,42,45,42],[57,60,66], [66,69,72,74,-1,0,0,69],[0,0,0,0,0,66,64,0]],
    [[43,46,50,49],[58,62,65], [70,0,69,67,74,-1,70,67]],
    [[48,43,40,36],[58,60,64], [64,67,70,72,-1,0,67,64]],
    [[41,45,48,45],[57,62,65], [65,-1,-1,0,0,0,0,0],[0,0,0,57,60,62,65,69]],
    [[48,46,43,40],[58,62,64], [67,0,0,64,67,70,72,70]]
  ];
  const chase = [
    [[38,41,45,46],[57,62,65], [74,0,69,72,74,0,77,76]],
    [[45,49,52,49],[55,61,64], [73,69,67,64,61,-1,0,0],[0,0,0,0,0,67,69,73]],
    [[50,45,41,40],[57,60,65], [74,-1,77,76,74,69,65,62]],
    [[38,42,45,42],[60,64,66], [66,69,72,74,-1,72,69,66]],
    [[43,46,50,49],[58,62,65], [67,0,70,74,77,0,74,70]],
    [[48,46,43,40],[58,62,64], [72,70,67,64,60,0,0,64],[0,0,0,0,0,67,70,0]],
    [[41,45,48,49],[57,60,65], [65,69,72,77,-1,76,72,69]],
    [[50,48,45,44],[60,62,66], [66,0,69,0,72,-1,74,76],[0,57,0,60,0,66,0,0]],
    [[43,46,50,47],[58,62,65], [77,-1,74,70,67,0,0,0],[0,0,0,0,0,62,65,67]],
    [[40,43,46,44],[55,58,62], [76,-1,74,70,67,0,0,0],[0,0,0,0,0,62,64,67]],
    [[45,49,52,49],[55,61,64], [69,-1,73,76,79,76,73,69]],
    [[50,48,45,41],[57,62,65], [77,74,72,69,65,-1,-1,69]],
    [[43,46,50,47],[58,62,65], [70,0,74,77,79,-1,77,74]],
    [[45,49,52,49],[55,61,64], [73,76,79,76,73,69,67,64]],
    [[50,45,41,38],[57,62,65], [62,-1,65,69,74,-1,-1,0]],
    [[45,43,40,37],[55,61,64], [0,73,76,79,-1,76,73,69],[61,0,64,0,67,0,0,0]]
  ];

  let ctx, noise, music, effects, master, timer, next, step = 0;
  let song = 'home', musicOn = true, sfxOn = true, focused = !document.hidden;
  const waves = {}, last = Object.create(null);
  const hz = midi => 440 * 2 ** ((midi - 69) / 12);
  const bus = (to, level) => {
    const gain = ctx.createGain();
    gain.gain.value = level;
    gain.connect(to);
    return gain;
  };
  function setup() {
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -13;
    limit.ratio.value = 5;
    limit.knee.value = 10;
    limit.attack.value = .005;
    limit.release.value = .15;
    limit.connect(ctx.destination);
    master = bus(limit, 1);
    effects = bus(master, .78);
    const harmonics = {
      reed: [1,.08,.48,.06,.18,.02,.08],
      mute: [.8,.62,.34,.48,.15,.12,.06,.06],
      bass: [1,.57,.28,.21,.12,.05,.03],
      piano:[1,.44,.22,.05,.09,.03,.015]
    };
    for (const [key, amplitudes] of Object.entries(harmonics)) {
      const sin = Float32Array.of(0, ...amplitudes);
      waves[key] = ctx.createPeriodicWave(new Float32Array(sin.length), sin);
    }
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
    restartMusic();
  }
  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || document.hidden) return;
    if (!ctx) {
      try { ctx = new Audio(); } catch { return; }
      setup();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function voice(to, type, t, frequency, length, peak, end = frequency) {
    const ampNode = bus(to, 0), amp = ampNode.gain, note = ctx.createOscillator();
    if (waves[type]) note.setPeriodicWave(waves[type]);
    else note.type = type;
    const wind = type === 'reed' || type === 'mute';
    note.frequency.setValueAtTime(wind ? frequency*.965 : frequency, t);
    note.frequency.exponentialRampToValueAtTime(end, t + (wind && frequency === end ? .028 : length));
    amp.setValueAtTime(0, t);
    amp.linearRampToValueAtTime(peak, t + (wind ? .019 : .003));
    if (wind) {
      amp.linearRampToValueAtTime(peak*.76, t + length*.75);
      if (length > .28) {
        for (let d=.11; d<length; d+=.087)
          note.detune.linearRampToValueAtTime(d%.174 < .087 ? -12 : 10, t+d);
      }
    } else {
      amp.exponentialRampToValueAtTime(peak*.22, t + length*.51);
    }
    amp.exponentialRampToValueAtTime(.0001, t+length);
    note.connect(ampNode);
    note.start(t);
    note.stop(t+length+.01);
  }
  function brush(to, t, frequency, length, peak) {
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), amp = bus(to, 0);
    src.buffer = noise;
    band.type = 'bandpass';
    band.frequency.value = frequency;
    band.Q.value = .78;
    src.connect(band).connect(amp);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(peak, t+.006);
    amp.gain.exponentialRampToValueAtTime(.0001, t+length);
    src.start(t, Math.random()*.5, length);
  }

  // 音訊時鐘排拍，畫面掉幀時不補播過去的音。
  function schedule() {
    const quick = song === 'battle', score = quick ? chase : stroll;
    const beat = 60 / (quick ? 174 : 132), ratio = quick ? .602 : .648;
    const span = i => beat * (i%2 ? 1-ratio : ratio);
    const now = ctx.currentTime;
    if (next < now) next = now + .01;
    while (next < now+.145) {
      const i = step%8, bar = Math.floor(step/8)%score.length;
      const [walk, chord, melody, answer] = score[bar];
      const brass = quick !== (Math.floor(step/32)%2 === 1);
      const t = next, strong = i%4 === 0;
      if (i%2 === 0) {
        voice(music,'bass',t,hz(walk[i/2]),beat*.96,strong ? .18 : .15);
        if (strong) voice(music,'sine',t,108,.104,.072,51);
        else brush(music,t,1950,beat*.66,.118);
      }
      if (i===2 || i===6 || (i===7 && bar%4===3))
        brush(music,t,5700,.09,.055);
      if (i===2 || i===(bar%2 ? 5 : 6) || (i===0 && bar%4===0)) {
        chord.forEach((n,k)=>voice(music,'piano',t+k*.006,hz(n),beat*.71,.053));
      }
      function phrase(line, instrument, vol) {
        if (!line || !(line[i]>0)) return;
        let len = span(i);
        for (let j=i+1; line[j]===-1; j++) len += span(j);
        voice(music,instrument,t,hz(line[i]),len*(i%2 ? .85 : .89),vol*(strong ? 1 : .87));
      }
      phrase(melody, brass ? 'mute' : 'reed', brass ? .068 : .063);
      phrase(answer, brass ? 'reed' : 'mute', .05);
      next += span(i);
      step++;
    }
  }
  function retire(node) {
    if (!node) return;
    node.gain.cancelScheduledValues(ctx.currentTime);
    node.gain.setTargetAtTime(0, ctx.currentTime, .009);
    setTimeout(() => node.disconnect(), 85);
  }
  function restartMusic() {
    clearInterval(timer);
    retire(music);
    music = null;
    if (!ctx || !focused || !musicOn || song==='off') return;
    music = bus(master, .57);
    next = ctx.currentTime+.035;
    schedule();
    timer = setInterval(schedule, 45);
  }
  function scene(name) {
    if (name===song) return;
    song = name;
    step = 0;
    restartMusic();
  }
  function setMusic(enable) {
    if (musicOn === enable) return;
    musicOn = enable;
    restartMusic();
  }
  function clearFx() {
    if (!ctx) return;
    retire(effects);
    effects = bus(master, .78);
  }
  function setSfx(enable) {
    sfxOn = enable;
    if (!enable) clearFx();
  }
  function focus(yes) {
    if (focused===yes) return;
    focused = yes;
    if (!ctx) return;
    master.gain.setTargetAtTime(yes ? 1 : 0, ctx.currentTime, .008);
    restartMusic();
    if (!yes) clearFx();
  }
  window.addEventListener('blur', () => focus(false));
  window.addEventListener('focus', () => focus(!document.hidden));
  document.addEventListener('visibilitychange', () => focus(!document.hidden && document.hasFocus()));

  const gaps = {shoot:.09,hit:.065,pop:.08,dash:.12,coin:.09,hurt:.24,win:1,lose:1};
  function play(name) {
    if (!ctx || !sfxOn || !focused || document.hidden) return;
    const t = ctx.currentTime+.005;
    if (t-last[name] < (gaps[name] || .055)) return;
    last[name] = t;
    const nudge = .96+Math.random()*.08;
    const tone = (a,b,len,vol,type='sine',delay=0) => voice(effects,type,t+delay,a,len,vol,b);
    const air = (freq,len,vol) => brush(effects,t,freq,len,vol);
    function flourish(type, notes, gap, length, vol) {
      notes.forEach((n,k) => {
        if (n) voice(effects,type,t+k*gap,hz(n),k===notes.length-1 ? length : gap*1.18,vol);
      });
      if (music) {
        const gain = music.gain;
        gain.cancelScheduledValues(t);
        gain.setTargetAtTime(.13,t,.025);
        gain.setTargetAtTime(.57,t+notes.length*gap+length*.34,.16);
      }
    }
    switch (name) {
      case 'click':
        tone(580,320,.065,.103);
        air(1410,.039,.085);
        break;
      case 'open':
        tone(256,492,.095,.108);
        tone(520,650,.085,.08,'sine',.06);
        break;
      case 'buy':
        flourish('piano',[77,81,84,89],.066,.32,.12);
        break;
      case 'launch':
        air(1210,.29,.16);
        flourish('mute',[60,65,69,72,77],.072,.23,.09);
        break;
      case 'shoot':
        tone(410*nudge,164,.105,.082,'triangle');
        air(2800,.117,.092);
        break;
      case 'hit':
        tone(176*nudge,68,.09,.124);
        air(930,.074,.175);
        break;
      case 'pop':
        tone(175*nudge,710*nudge,.081,.11);
        air(1760,.047,.091);
        break;
      case 'hurt':
        tone(385,102,.21,.107,'mute');
        air(560,.23,.238);
        break;
      case 'level':
        flourish('reed',[69,72,74,77,0,81],.074,.25,.093);
        break;
      case 'coin':
        tone(988,988,.078,.057);
        tone(1318,1318,.26,.053,'sine',.052);
        break;
      case 'win':
        flourish('mute',[65,69,72,77,0,74,0,77],.106,.54,.121);
        [57,60,65].forEach(n => voice(effects,'piano',t+.74,hz(n),.78,.088));
        brush(effects,t+.74,4800,.4,.162);
        break;
      case 'lose':
        flourish('mute',[65,64,63,62],.22,.61,.105);
        tone(147,87,.55,.09,'mute',.68);
        break;
      case 'boss':
        flourish('mute',[50,0,50,0,45],.14,.39,.154);
        air(490,.32,.19);
        break;
      case 'revive':
        flourish('piano',[62,65,69,74,77,81,86],.059,.38,.145);
        break;
      case 'dash':
        air(2300,.22,.139);
        tone(259,438,.088,.044);
        break;
    }
  }
  return {unlock, play, scene, setMusic, setSfx};
})();
