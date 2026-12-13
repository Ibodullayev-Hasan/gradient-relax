// Web Audio: sekin akkordlar + tasodifiy qo'ng'iroqcha notalar + reverb.
// Tashqi audio fayl kerak emas.
export function createAudio() {
  // iPhone: ovoz tugmasi (silent) yoqilgan bo'lsa ham musiqa eshitilsin (Safari 16.4+)
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback";
  } catch (e) { /* e'tibor bermaymiz */ }

  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();

  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  const dry = ctx.createGain();
  dry.gain.value = 0.6;
  dry.connect(master);

  // reverb: shovqindan yasalgan impuls javobi
  const len = ctx.sampleRate * 4;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  const verb = ctx.createConvolver();
  verb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.9;
  verb.connect(wet);
  wet.connect(master);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1100;
  lp.Q.value = 0.4;
  lp.connect(dry);
  lp.connect(verb);

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const pad = (m, t, dur) => {
    [["sine", 0, 0.025], ["triangle", 6, 0.01]].forEach(([type, det, v]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = hz(m);
      o.detune.value = det;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 3);
      g.gain.linearRampToValueAtTime(v, t + dur - 4);
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g);
      g.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.1);
    });
  };

  const bell = () => {
    const m = [69, 72, 74, 76, 79, 81][Math.floor(Math.random() * 6)]; // A minor pentatonic
    const t = ctx.currentTime + 0.05;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    o.connect(g);
    g.connect(verb);
    g.connect(dry);
    o.start(t);
    o.stop(t + 4.1);
  };

  // Am7 - Fmaj7 - Cmaj7 - G (MIDI raqamlari)
  const chords = [
    [45, 52, 55, 60, 64],
    [41, 48, 52, 57, 64],
    [48, 52, 55, 59, 64],
    [43, 50, 55, 59, 62],
  ];
  let i = 0, t1, t2, dead = false;

  // Kontekst "running" bo'lmasa (fonda yoki to'xtatilgan) nota qo'ymaymiz,
  // aks holda qaytganda hammasi birdaniga chalinib ketadi.
  const next = () => {
    if (dead) return;
    if (ctx.state === "running") {
      const t = ctx.currentTime + 0.05;
      chords[i++ % chords.length].forEach((m) => pad(m, t, 11));
    }
    t1 = setTimeout(next, 8000);
  };
  const ring = () => {
    if (dead) return;
    if (ctx.state === "running") bell();
    t2 = setTimeout(ring, 2500 + Math.random() * 4500);
  };

  const go = () => {
    next();
    t2 = setTimeout(ring, 4000);
  };
  const r = ctx.resume();
  if (r && r.then) r.then(go, go);
  else go();
  master.gain.setTargetAtTime(0.7, ctx.currentTime, 2); // sekin kirib keladi

  // Boshqa tabga o'tganda musiqa to'xtamaydi. Faqat qaytganda, brauzer o'zi
  // to'xtatib qo'ygan bo'lsa (masalan iPhone), qayta yoqamiz.
  const onVis = () => {
    if (!dead && !document.hidden) ctx.resume();
  };
  document.addEventListener("visibilitychange", onVis);

  return {
    tone: (x) => lp.frequency.setTargetAtTime(350 + x * 2600, ctx.currentTime, 0.4),
    mute: (m) => master.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.3),
    resume: () => {
      if (!dead && !document.hidden && ctx.state !== "running") ctx.resume();
    },
    stop: () => {
      dead = true;
      clearTimeout(t1);
      clearTimeout(t2);
      document.removeEventListener("visibilitychange", onVis);
      ctx.close();
    },
  };
}