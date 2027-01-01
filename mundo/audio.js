// Sound for the walkable world.
// Most of it is synthesized live with Web Audio, so it can follow the scene exactly:
// the wind rises with each visual gust, a footstep lands on every stride.
// A few recordings are optional: drop them in ../audio/ and they are used, otherwise silence.
//   ambiente  (music loop)   cuervo   puerta-abrir   puerta-cerrar
//   grimorio-abrir   grimorio-cerrar   pergamino
// Browsers only allow audio after a gesture, so the context starts on the first click or key.

const SAMPLES = ['ambiente', 'cuervo', 'puerta-abrir', 'puerta-cerrar', 'grimorio-abrir', 'grimorio-cerrar', 'pergamino'];
const EXT = ['mp3', 'ogg', 'wav', 'm4a'];
const PREF = 'refugio-sonido';

export function createAudio({ button }) {
  let ctx = null, master, windBus, fireBus, sfx, musicGain;
  let on = localStorage.getItem(PREF) !== 'off';
  let wind = null, fire = null, inside = false, gustNow = 1;
  const buffers = {};

  function noiseBuffer(seconds = 2) {
    const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function loopNoise() {
    const s = ctx.createBufferSource();
    s.buffer = noise; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 2);
    return s;
  }
  let noise;

  function start() {
    if (ctx) return;
    ctx = new AudioContext();
    noise = noiseBuffer(3);
    master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
    windBus = ctx.createGain(); windBus.connect(master);
    fireBus = ctx.createGain(); fireBus.gain.value = 0; fireBus.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);

    // Wind: a low rumble plus a whistling band whose pitch and level ride the gusts.
    // The shared lowpass closes when you are inside, as if heard through log walls.
    const walls = ctx.createBiquadFilter(); walls.type = 'lowpass'; walls.frequency.value = 20000; walls.connect(windBus);
    const rumble = loopNoise(), rf = ctx.createBiquadFilter(), rg = ctx.createGain();
    rf.type = 'lowpass'; rf.frequency.value = 320; rg.gain.value = 0.5;
    rumble.connect(rf).connect(rg).connect(walls);
    const whistle = loopNoise(), wf = ctx.createBiquadFilter(), wg = ctx.createGain();
    wf.type = 'bandpass'; wf.frequency.value = 700; wf.Q.value = 7; wg.gain.value = 0.35;
    whistle.connect(wf).connect(wg).connect(walls);
    const hiss = loopNoise(), hf = ctx.createBiquadFilter(), hg = ctx.createGain();
    hf.type = 'highpass'; hf.frequency.value = 3500; hg.gain.value = 0.02;
    hiss.connect(hf).connect(hg).connect(walls);
    wind = { walls, rg, wf, wg, hg };

    // Fire: a soft roar, with crackles scheduled at random.
    const roar = loopNoise(), ff = ctx.createBiquadFilter(), fg = ctx.createGain();
    ff.type = 'lowpass'; ff.frequency.value = 500; fg.gain.value = 0.18;
    roar.connect(ff).connect(fg).connect(fireBus);
    fire = { fg };
    (function crackle() {
      if (inside) {
        const n = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) burst({ at: ctx.currentTime + i * (0.02 + Math.random() * 0.05), len: 0.004 + Math.random() * 0.012, type: 'highpass', freq: 1500 + Math.random() * 3000, gain: 0.25 + Math.random() * 0.5, out: fireBus });
      }
      setTimeout(crackle, 80 + Math.random() * 420);
    })();

    for (const name of SAMPLES) load(name);
    setInside(inside, true);
    setWind(gustNow);
  }

  async function load(name) {
    for (const ext of EXT) {
      try {
        const res = await fetch(new URL(`../audio/${name}.${ext}`, import.meta.url)); // relative to this module, wherever the page lives
        if (!res.ok) continue;
        buffers[name] = await ctx.decodeAudioData(await res.arrayBuffer());
        if (name === 'ambiente') playMusic();
        return;
      } catch { /* try the next extension */ }
    }
  }
  function playMusic() {
    const s = ctx.createBufferSource();
    s.buffer = buffers.ambiente; s.loop = true; s.connect(musicGain); s.start();
  }

  // A short noise burst through a filter: the building block of steps, crackles and scratches.
  function burst({ at = ctx.currentTime, len = 0.05, type = 'bandpass', freq = 1000, q = 1, gain = 0.3, attack = 0.002, out = sfx }) {
    const s = ctx.createBufferSource(); s.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + len);
    s.connect(f).connect(g).connect(out);
    s.start(at, Math.random() * 2.5, attack + len + 0.05);
  }

  function setWind(g) {
    gustNow = g;
    if (!wind) return;
    const t = ctx.currentTime, k = Math.min(1.8, g);
    wind.rg.gain.setTargetAtTime(0.25 + 0.35 * k, t, 0.3);
    wind.wg.gain.setTargetAtTime(0.08 + 0.3 * Math.max(0, k - 0.5), t, 0.3);
    wind.wf.frequency.setTargetAtTime(450 + 650 * k, t, 0.4);
    wind.hg.gain.setTargetAtTime(0.01 + 0.03 * k, t, 0.3);
  }

  function setInside(v, instant = false) {
    inside = v;
    if (!ctx) return;
    const t = ctx.currentTime, tc = instant ? 0.01 : 0.6;
    wind.walls.frequency.setTargetAtTime(v ? 380 : 20000, t, tc);
    windBus.gain.setTargetAtTime(v ? 0.35 : 1, t, tc);
    fireBus.gain.setTargetAtTime(v ? 1 : 0, t, tc);
  }

  function step(surface) {
    if (!ctx || !on) return;
    const t = ctx.currentTime;
    if (surface === 'nieve') { // compacted snow: a dull crunch made of a few tiny grains
      burst({ at: t, len: 0.09, type: 'bandpass', freq: 900 + Math.random() * 300, q: 0.8, gain: 0.22, attack: 0.01 });
      for (let i = 0; i < 5; i++) burst({ at: t + 0.01 + Math.random() * 0.08, len: 0.012, type: 'bandpass', freq: 2200 + Math.random() * 1800, q: 2, gain: 0.08 });
    } else { // boot on floorboards: a low knock with a little board noise
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(110 + Math.random() * 25, t);
      o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(sfx); o.start(t); o.stop(t + 0.2);
      burst({ at: t, len: 0.06, type: 'lowpass', freq: 700, gain: 0.12 });
    }
  }

  function scratch() { // quill on parchment, one per typed letter
    if (!ctx || !on) return;
    burst({ len: 0.018 + Math.random() * 0.02, type: 'bandpass', freq: 3000 + Math.random() * 1500, q: 3, gain: 0.035 });
  }

  function chime() {
    if (!ctx || !on) return;
    const t = ctx.currentTime;
    for (const [f, a] of [[880, 0.05], [1320, 0.025], [1760, 0.012]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g).connect(sfx); o.start(t); o.stop(t + 0.75);
    }
  }

  function play(name, gain = 0.8) {
    if (!ctx || !on || !buffers[name]) return;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffers[name]; g.gain.value = gain;
    s.connect(g).connect(sfx); s.start();
  }

  function render() {
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? 'Silenciar el sonido' : 'Activar el sonido');
    button.classList.toggle('off', !on);
  }
  function toggle() {
    on = !on;
    localStorage.setItem(PREF, on ? 'on' : 'off');
    start();
    master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.15);
    ctx.resume();
    render();
  }
  button.addEventListener('click', e => { e.stopPropagation(); toggle(); });
  const firstGesture = () => { start(); ctx.resume(); removeEventListener('pointerdown', firstGesture); removeEventListener('keydown', firstGesture); };
  addEventListener('pointerdown', firstGesture);
  addEventListener('keydown', firstGesture);
  render();

  return { setWind, setInside, step, scratch, chime, play };
}
