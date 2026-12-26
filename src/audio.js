// Une salle qui retient son souffle : pas, acier, sonnerie. Tout est synthétisé.
let ctx, out, veil, noise;
export let muted = false;
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.6; }
export function unlock() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); veil = ctx.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 18000; out.connect(veil).connect(ctx.createDynamicsCompressor()).connect(ctx.destination); setMuted(muted);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Rumeur de la salle
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0.05; s.connect(f).connect(g).connect(out); s.start();
    // Des centaines de voix au loin, qui montent et descendent
    for (const [hz, v, lf, pan] of [[420, 0.045, 0.13, -0.6], [640, 0.035, 0.19, 0.6], [980, 0.016, 0.27, 0]]) {
      const b = ctx.createBufferSource(), q = ctx.createBiquadFilter(), a = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(), p = ctx.createStereoPanner();
      b.buffer = noise; b.loop = true; q.type = 'bandpass'; q.frequency.value = hz; q.Q.value = 2.2; a.gain.value = v; l.frequency.value = lf; d.gain.value = v * 0.45; p.pan.value = pan; l.connect(d).connect(a.gain); b.connect(q).connect(a).connect(p).connect(out); b.start(0, Math.random()); l.start();
    }
    ctx.resume?.().catch(() => {});
  } catch { ctx = null; }
}
function env(v, a, d, t, pan) {
  const g = ctx.createGain(), p = ctx.createStereoPanner(), n = ctx.currentTime + t;
  g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(0.0001, n + a + d);
  g.connect(p).connect(out); p.pan.value = pan * 0.5; return [g, n, n + a + d + 0.05];
}
function tone(f, v, a, d, type = 'sine', to = f, t = 0, pan = 0) {
  if (!ctx) return; const [g, n, e] = env(v, a, d, t, pan), o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + a + d); o.connect(g); o.start(n); o.stop(e);
}
function hiss(f, v, a, d, to = f, q = 1.2, t = 0, pan = 0) {
  if (!ctx) return; const [g, n, e] = env(v, a, d, t, pan), s = ctx.createBufferSource(), b = ctx.createBiquadFilter();
  s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(to, n + a + d);
  s.connect(b).connect(g); s.start(n, Math.random()); s.stop(e);
}
export const sfx = {
  clash(pan = 0, big = 1, up = 0) {
    const k = (0.94 + Math.random() * 0.1) * 1.06 ** up; tone(210, 0.32 * big, 0.001, 0.08, 'triangle', 90, 0, pan);
    [[2130, 0.17, 0.7], [3370, 0.13, 0.5], [4710, 0.08, 0.36], [6250, 0.05, 0.22], [1240, 0.07, 0.25]].forEach(([f, v, d]) => tone(f * k, v * big, 0.001, d, 'sine', f * k * 0.996, 0, pan));
    hiss(5200, 0.35 * big, 0.001, 0.045, 3000, 0.7, 0, pan);
  },
  touchBlades() { tone(2600 + Math.random() * 500, 0.025, 0.001, 0.12); },
  scrape(k = 0.5) { hiss(3800 + 2600 * k, 0.05 + 0.1 * k, 0.012, 0.075, 5200 + 2200 * k, 5); tone(2900 + 900 * k + Math.random() * 300, 0.018 * k, 0.01, 0.09, 'sawtooth', 3500 + 900 * k); },
  garde(pan, high) { hiss(1500 + 500 * high, 0.09, 0.012, 0.07, 3200 + 900 * high, 1.6, 0, pan); tone(1900 + 420 * high, 0.022, 0.001, 0.07, 'triangle', 1700 + 420 * high, 0.03, pan); },
  lien() { tone(1640, 0.09, 0.002, 0.55, 'sine', 1600); tone(2460, 0.06, 0.002, 0.4, 'sine', 2400); hiss(4200, 0.2, 0.004, 0.2, 6000, 4); },
  whoosh(v = 0.2) { hiss(600, v, 0.04, 0.14, 2200, 1.4); },
  step(v = 1) { tone(110, 0.12 * v, 0.003, 0.07, 'sine', 55); hiss(900, 0.05 * v, 0.002, 0.03, 400); },
  stomp() { tone(120, 0.6, 0.002, 0.18, 'sine', 40); hiss(500, 0.28, 0.002, 0.07, 150); },
  hit() { tone(170, 0.8, 0.001, 0.24, 'sine', 38); tone(1480, 0.12, 0.002, 0.5, 'triangle', 1480, 0.05); tone(2220, 0.1, 0.002, 0.6, 'triangle', 2220, 0.12); hiss(1200, 0.3, 0.001, 0.06, 300, 0.7); },
  buzzer(me) { tone(me ? 880 : 660, 0.1, 0.004, 0.9, 'square', me ? 880 : 660); },
/** Clameur : des voyelles qui enflent, puis les applaudissements et deux sifflets. */
  crowd(k = 1) {
    for (let i = 0; i < 7; i++) hiss(420 + i * 190, 0.13 * k, 0.16 + i * 0.03, 1.5 + k * 0.6, 560 + i * 200, 2.4, i * 0.035, i / 3 - 1);
    for (let i = 0; i < 46 * k; i++) hiss(1100 + Math.random() * 1700, 0.055, 0.001, 0.03, 1000, 1.4, 0.15 + Math.random() * 2.1, Math.random() * 2 - 1);
    if (k > 0.6) for (const t of [0.35, 0.8]) tone(2300, 0.022 * k, 0.05, 0.28, 'sine', 3000, t + Math.random() * 0.2, Math.random() * 2 - 1);
  },
  /** Toute la salle tape dans ses mains : ta, ta, ta-ta-ta. */
  chant() { for (const t of [0, 0.36, 0.72, 0.9, 1.08]) for (let i = 0; i < 9; i++) hiss(950 + Math.random() * 1100, 0.075, 0.001, 0.045, 800, 1.1, 0.1 + t + Math.random() * 0.035, Math.random() * 2 - 1); },
  /** Le temps se suspend : le son s'étouffe, un cœur bat. Il repart : tout se rouvre d'un claquement. */
  time(on, quiet) {
    if (!ctx) return; const n = ctx.currentTime, f = veil.frequency; f.cancelScheduledValues(n); f.setValueAtTime(Math.max(300, f.value), n); f.exponentialRampToValueAtTime(on ? 420 : 18000, n + (on ? 0.07 : 0.03)); if (quiet) return;
    if (on) { tone(150, 0.6, 0.004, 0.5, 'sine', 42); for (const t of [0.24, 0.42, 0.78]) tone(62, 0.55, 0.004, 0.13, 'sine', 40, t); } else hiss(900, 0.28, 0.02, 0.12, 5200, 0.9);
  },
  /** Un projecteur qui s'allume : un claquement sourd et un souffle. */
  spot() { tone(95, 0.7, 0.001, 0.35, 'sine', 36); hiss(2400, 0.25, 0.001, 0.03, 900); hiss(300, 0.18, 0.05, 0.7, 180, 0.8); },
  bell() { [1568, 2349, 3136].forEach((f, i) => tone(f, 0.12, 0.002, 0.9 - i * 0.2, 'sine', f, i * 0.045)); },
  /** Il est découvert : une note claire, tenue. */
  open() { tone(1175, 0.06, 0.004, 0.5); tone(1760, 0.035, 0.004, 0.4, 'sine', 1760, 0.05); },
  /** La phrase s'allonge : la salle retient son souffle. */
  ooh(k = 1) { for (let i = 0; i < 5; i++) hiss(330 + i * 120, 0.07 * k, 0.35, 0.8, 400 + i * 150, 3.2, i * 0.03, i / 2 - 1); },
  /** Le reflet qui court sur sa lame quand il arme. */
  glint() { tone(3100, 0.03, 0.003, 0.22, 'sine', 3900); },
  crack() { tone(320, 0.5, 0.001, 0.2, 'sawtooth', 60); hiss(2600, 0.5, 0.001, 0.16, 500, 0.8); },
  heart() { tone(62, 0.5, 0.01, 0.14, 'sine', 40); tone(56, 0.35, 0.01, 0.14, 'sine', 38, 0.2); },
  tap() { tone(420, 0.06, 0.002, 0.06, 'triangle'); },
};
