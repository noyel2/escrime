// Tous les sons sont synthétisés : aucun fichier à charger.
let ctx, out, noise;
export let muted = false;
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.55; }
export function unlock() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain();
    const c = ctx.createDynamicsCompressor();
    out.connect(c).connect(ctx.destination);
    setMuted(muted);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ctx.resume?.().catch(() => {});
  } catch { ctx = null; }
}
function env(v, a, d, t = 0, pan = 0) {
  const g = ctx.createGain(), p = ctx.createStereoPanner(), n = ctx.currentTime + t;
  g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(0.0001, n + a + d);
  g.connect(p).connect(out); p.pan.value = pan * 0.6;
  return [g, n, n + a + d + 0.05];
}
function tone(f, v, a, d, type = 'sine', to = f, t = 0, pan = 0) {
  if (!ctx) return;
  const [g, n, e] = env(v, a, d, t, pan), o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + a + d);
  o.connect(g); o.start(n); o.stop(e);
}
function hiss(f, v, a, d, to = f, q = 1.2, t = 0, pan = 0) {
  if (!ctx) return;
  const [g, n, e] = env(v, a, d, t, pan), s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
  s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q;
  b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(to, n + a + d);
  s.connect(b).connect(g); s.start(n, Math.random()); s.stop(e);
}
export const sfx = {
  /** Le coup qui porte : grave, sec, avec une note qui monte au fil de la combinaison. */
  punch(k = 1, up = 0) {
    tone(210, 0.9 * k, 0.001, 0.2, 'sine', 38); hiss(1500, 0.6 * k, 0.001, 0.07, 300, 0.6); hiss(300, 0.5 * k, 0.001, 0.14, 90, 0.8);
    tone(523 * 1.1225 ** Math.min(up, 12), 0.12, 0.003, 0.22, 'square');
  },
  grind() { hiss(3600 + Math.random() * 1800, 0.12, 0.004, 0.06, 2600, 6); tone(1700 + Math.random() * 500, 0.03, 0.002, 0.07); },
  rise() { tone(160, 0.25, 0.05, 0.5, 'sawtooth', 900); hiss(500, 0.3, 0.2, 0.35, 6000, 1); },
  ko() { tone(140, 1, 0.001, 0.7, 'sine', 28); hiss(900, 0.8, 0.001, 0.35, 90, 0.5); tone(1046, 0.16, 0.005, 0.7, 'square'); },

  /** up : rang dans l'échange, le son monte à chaque choc. */
  clash(pan = 0, big = 1, up = 0) {
    const k = 0.9 * 1.075 ** Math.min(up, 8);
    [[2130, 0.2, 0.5], [3370, 0.15, 0.38], [4710, 0.1, 0.28], [6250, 0.07, 0.18], [1240, 0.09, 0.2]].forEach(([f, v, d]) => tone(f * k, v * big, 0.001, d * big, 'sine', f * k * 0.995, 0, pan));
    hiss(5200, 0.45 * big, 0.001, 0.05, 3000, 0.7, 0, pan);
  },
  whoosh(pan = 0, v = 0.3) { hiss(700, v, 0.05, 0.16, 2600, 1.4, 0, pan); },
  step() { tone(120, 0.18, 0.003, 0.08, 'sine', 60); hiss(420, 0.12, 0.002, 0.04, 200); },
  stomp() { tone(150, 0.5, 0.002, 0.14, 'sine', 48); hiss(600, 0.3, 0.002, 0.06, 200); },
  warn(pan) { tone(880, 0.09, 0.005, 0.12, 'triangle', 1320, 0, pan); hiss(1600, 0.12, 0.08, 0.12, 3200, 3, 0, pan); },
  buzzer(good) { tone(good ? 1046 : 392, 0.16, 0.005, 0.55, 'square', good ? 1046 : 370); tone(180, 0.5, 0.002, 0.16, 'sine', 60); },
  cheer() { for (let i = 0; i < 5; i++) hiss(700 + i * 330, 0.13, 0.12, 0.9 + i * 0.1, 900 + i * 300, 2.2, i * 0.03, i / 2 - 1); },
  ready() { tone(660, 0.12, 0.005, 0.12, 'triangle'); },
  go() { tone(990, 0.16, 0.005, 0.3, 'triangle'); },
  tap() { tone(520, 0.1, 0.003, 0.07, 'triangle', 700); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 0.01, 0.35, 'triangle', f, i * 0.12)); },
  lose() { [440, 370, 311].forEach((f, i) => tone(f, 0.14, 0.01, 0.35, 'triangle', f, i * 0.16)); },
};

// Petite boucle rythmée : les couches s'ajoutent quand l'échange s'intensifie.
let beat = 0, next = 0;
const BASS = [110, 0, 110, 131, 0, 98, 0, 147], LEAD = [440, 523, 587, 659, 587, 523, 659, 784];
export function music(level) {
  if (!ctx || muted || ctx.state !== 'running') { next = 0; return; }
  if (!next || next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.12) {
    const t = Math.max(0, next - ctx.currentTime), i = beat % 8;
    if (i % 4 === 0) tone(130, 0.3, 0.002, 0.13, 'sine', 45, t);
    if (i % 4 === 2) hiss(1900, 0.13, 0.001, 0.09, 1500, 0.8, t);
    if (BASS[i]) tone(BASS[i], 0.1, 0.004, 0.16, 'triangle', BASS[i], t);
    if (level > 0) hiss(7500, 0.06, 0.001, 0.035, 7000, 1, t);
    if (level > 1) tone(LEAD[(beat * 3) % 8], 0.045, 0.004, 0.12, 'square', LEAD[(beat * 3) % 8], t);
    beat++; next += 0.235 - 0.012 * Math.min(level, 4);
  }
}
