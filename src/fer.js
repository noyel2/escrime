// Le duel à la main. La pointe suit le pouce, en continu et dans tous les sens ; la sienne suit sa propre main,
// avec ses réflexes et sa force. Quand les lames se rencontrent, elles se poussent : celle qui sort de la ligne ne touche plus.
// x, y : où la main veut la pointe, dans un disque de rayon 1 (droite, haut). ex, ey : de combien le fer adverse l'a sortie de sa ligne.
import { Duel, K, REACH, PISTE, NEAR, FAR } from './socle.js';
import { cross, shell, mix, sub, add, unit, len, closest } from './steel.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const q = clamp((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
const suivre = (p, x, y, d) => { const u = x - p.x, v = y - p.y, l = Math.hypot(u, v); if (l <= d) { p.x = x; p.y = y; } else { p.x += u / l * d; p.y += v / l * d; } };
/** Les lignes par où il attaque. Jamais tout droit vers le bas : ce geste-là, c'est rompre. */
export const LIGNES = [[-1, 0.1], [1, 0.1], [-0.72, 0.72], [0.72, 0.72], [-0.8, -0.6], [0.8, -0.6]].map(([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; });
export const SORTI = 0.27;                    // une pointe écartée d'autant ne touche plus
const VOL = 0.5, GEL = 0.055;

export class Assaut extends Duel {
  get libre() { return 9; }
  get aLaMain() { return true; }
  /** Une pointe qui vole dans tous les sens ne pique pas : pour toucher, il faut tenir sa lame. */
  get folle() { return this.agit > 4.5 - 2.7 * (this.su || 0); }
  /** Combien d'esquives d'affilée, sans une seule parade ni une touche, avant qu'il te suive. */
  get recule1() { return 1; }
  /** Un pouce qui s'agite ne pare pas par hasard ; mais un vrai coup franc compte toujours. */
  mou(v) { return this.folle && v < 5; }
  get prevue() { return this.folle && this.me.state === 'lunge' && !this.me.perce; }
  /** Une tape pique sur place ; deux tapes font le pas et la fente. */
  get deuxTemps() { return true; }
  get portee() { return REACH + (this.deuxTemps ? 0.42 : FAR); }
  get court() { return true; }
  get elan0() { return VOL; }
  /** Lame chassée : le temps pour la reprendre en main, et la part de ses parades qu'il fait suivre d'une riposte. */
  get repris() { return 0.45; }
  get rend() { return 1; }
  get marche() { return [2.3, 2.4]; }
  /** La longueur d'un bond arrière. */
  get saut() { return 1.1; }
  /** Les jambes se replacent d'elles-mêmes quand le pouce ne leur demande rien. */
  get seules() { return true; }
  enGarde() {
    if (this.score[0] > (this.moi0 || 0)) (this.touches2 ||= []).push(Math.sign(this.me.o?.[0]) || 1); this.moi0 = this.score[0];
    super.enGarde(); const { me, him } = this;
    Object.assign(me, { x: 0.35, y: 0.2, ex: 0, ey: 0, px: 0.35, py: 0.2, vx: 0, vy: 0, b: 0.2, hi: 0 });
    Object.assign(him, { x: 0.1, y: 0.3, ex: 0, ey: 0, qx: 0.1, qy: 0.3, bat: null, o: [1, 0], tours: 0, vuT: 0, presse: 0, sous: 0, hi: 0, b: 0, want: 0 }); this.placeT = -9;
    Object.assign(this, { vus: [], retraite: this.recule1 > 1 ? 0 : this.retraite, debutT: this.time, tapeT: false, prise: null, sens2: null, fer1: -9, gel: 0, battus: this.battus || 0, battuT: this.battuT || 0, agit: 0, appui: 0, appuiC: 0, prevu: false, moodX: 0, moodY: 0.2, suiteN: 0, ouvT: 0 });
    this.input.x = me.x; this.input.y = me.y; this.input.held = false; this.next = this.pause() * 0.5 + (this.lecon.pare ? 1.6 : 0.7);
    for (const [p, i] of [[me, 0], [him, 1]]) p.sword.set(...this.intent(p, i));
    // Quand le temps se retient, il se retient pour lui : ta lame garde la vitesse de ton pouce
    const s = me.sword, d = s.drive; s.drive = (a, b, v, h, f) => { const k = me.state === 'lunge' ? 1 : Math.max(this.threat ? 2 : 1, 1 / Math.max(0.1, this.cours)); for (let i = 0, n = Math.ceil(k); i < n; i++) { d.call(s, a, b, v, h * k / n, f); if (i < n - 1 && this.threat && !this.over) { s.hold(h); const c = cross(s, him.sword, this.mem, this.dessous); if (c) { if (this.dessous) this.effleure(c, h); else this.contact(c, h); } } } };      // ta lame va plus vite que le temps : elle rencontre la sienne à chaque pas, elle ne saute jamais par-dessus
  }
  /** Tout se joue à vitesse réelle. Un seul instant se retient : sa pointe va te toucher et rien ne l'arrête.
   *  D'un coup, le temps se fige presque ; ta lame, elle, garde la vitesse de ton pouce. Il repart au contact, et ne dure jamais. */
  get retenu() {
    const { him, me } = this, b = this.bulle, dure = b ? this.clock - b.t : 9, fond = 0.09 + 0.015 * this.rude; if (this.over || this.calm || !this.threat || him.vide || him.lu) { if (dure < 0.22 && !this.over && !him.vide) return fond; if (b) { this.bulle = null; this.elanT = this.clock; } return this.clock - (this.elanT ?? -9) < 0.14 ? 1.35 : 1; }
    if (!this.bulle && this.pointe < this.sursis && !this.place && !this.devant && (me.vx * him.o[0] + me.vy * him.o[1] < 2.5 || this.pointe < this.sursis * 0.55)) this.bulle = { t: this.clock };
    return this.bulle && this.clock - this.bulle.t < this.souffle ? fond : 1;
  }
  /** À combien de mètres de toi sa pointe fige le temps : plus tôt contre un débutant, au dernier moment contre un maître. */
  get sursis() { return clamp(0.52 - 0.03 * this.rude, 0.34, 0.52); }
  /** Combien de temps, au plus, l'instant se retient. */
  get souffle() { return 0.7 - 0.3 * this.maitre; }
  /** Ce qui sépare sa pointe de ta poitrine. */
  get pointe() { return this.him.sword.t[2] - this.bodies[0].parts[0][2][2]; }
  // --- Ce que l'écran demande -------------------------------------------------------
  /** Le coup de main, de 0 à 1. Il ne choisit jamais le côté : il finit le geste que le pouce a commencé, là où on aurait frôlé la lame sans la prendre. */
  get secours() { return 0; }
  get devant() { return this.place || this.secours > 0 && !this.over && this.clock - (this.placeT ?? -9) < 0.13 * this.secours; }
  /** Ta lame est du côté où la sienne arrive : elle va la rencontrer. */
  get place() {
    const { x, y } = this.me, [ox, oy] = this.him.o; if (oy < -0.3) return y < -0.22 && (y < -0.55 && x * ox > -0.3 || this.couvre(this.me, this.him.o));      // en bas, il faut descendre ; mais descendre suffit, sans viser le coin
    return this.couvre(this.me, this.him.o, this.secours);
  }
  couvre(p, [ox, oy], k = 0) { const l = Math.hypot(p.x, p.y); return l > 0.34 && (p.x * ox + p.y * oy) / l > 0.55 - 0.25 * k; }
  get agite() { return false; }
  get lourd() { const { me } = this; return me.state === 'recover' && me.t < 0.22 || me.state === 'parried'; }
  get passage() { return 0; }
  get charge() { return this.him.kind === 'fleche' && (this.him.state === 'prep' || this.him.state === 'lunge'); }
  get leconDe() { return 'pare'; }
  get mefiance() { return []; }
  get faille() { return false; }
  get balaie() { return false; }
  /** Sa lame est partie au loin : une tape touche, à coup sûr. */
  get atoi() {
    const { me, him } = this; if (this.over || me.state === 'lunge' || this.lourd || this.gap > this.portee + (him.cause === 'esquive' ? 0.75 : 0) || !['parried', 'recover'].includes(him.state)) return '';
    return this.montre || him.dur - him.t > 0.22 ? (him.dur - him.t > 0.03 ? him.cause || 'riposte' : '') : '';
  }
  get attend() {
    const { him } = this; if (this.over || this.calm) return false;
    if (this.lecon.pare && this.threat && !him.vide && him.t > him.dur * 0.3) return !this.devant;
    return !!this.lecon.riposte && !!this.atoi && him.t > 0.25;
  }
  /** Après ta parade, combien de temps son côté reste ouvert : le débutant oublie de le refermer, le maître presque pas. */
  get vite() { return this.him.sait ? 0.24 : this.facile || this.him.cause === 'esquive' ? 99 : clamp(1.25 - 0.28 * this.rude - 0.1 * this.maitre - 0.1 * this.habitude, 0.26, 1.1); }
  /** Combien de fois de suite tu as touché du même côté : il s'en souvient. */
  get habitude() { const m = this.touches2 || [], n = m.length; let k = 0; while (k < n && k < 3 && m[n - 1 - k] === m[n - 1]) k++; return Math.max(0, k - 1); }
  /** Il a ramené sa lame du côté où tu piques. On le voit : c'est là qu'elle est. */
  /** Tes dernières ripostes : du côté de ta parade ('d'), ou de l'autre ('c'). Au bout de combien de pareilles il t'attend : jamais pour un débutant, dès la première pour un maître. */
  get seuil() { return 99; }
  /** Ce qu'il croit que tu vas refaire, ou rien. Varie, et il n'en sait plus rien. */
  get attendu() { const r = this.ripostes || [], n = this.seuil, d = r.slice(-n); return d.length >= n && d.every((x) => x === d[0]) ? d[0] : ''; }
  get referme() {
    const { me, him } = this; if (him.state !== 'parried' || him.t < this.vite) return false; const l = Math.hypot(me.x, me.y); if (l < 0.3) return true;
    const [cx, cy] = him.garde2 || [him.jx, him.jy], c = Math.hypot(cx, cy) || 1; return (me.x * cx + me.y * cy) / (l * c) > 0.15;
  }
  get memeCote() { const { me, him } = this, l = Math.hypot(me.x, me.y) || 1, c = Math.hypot(him.jx, him.jy) || 1; return (me.x * him.jx + me.y * him.jy) / (l * c) > 0.15; }
  get reflexe() { return clamp(0.1 + 0.95 * this.foe.react - 0.025 * this.rude, 0.13, 0.4); }
  /** Sa force, lame contre lame : 1, un tireur moyen. */
  get force() { return clamp(0.75 + 0.22 * (this.foe.solid || 1) + 0.05 * this.rude, 0.8, 1.45); }

  // --- Toi ----------------------------------------------------------------------------
  /** Combien de temps une tape trop tôt reste en mémoire. */
  get garde1T() { return 0.3; }
  lunge() {
    const { me, him } = this; if (this.over) return false; if (this.time - this.debutT < 0.35) { this.tapeT = true; return false; }      // à peine en garde : la tape attend son tour
    if (me.state === 'lunge') {      // deuxième tape dans la foulée : le pas suit le bras, l'attaque va loin, et lui laisse le temps de la voir
      if (!this.deuxTemps || me.bond || me.perce || me.t > 0.34) { if (me.t > 0.34) me.early = this.garde1T; return false; } const plus = clamp(this.gap - REACH + 0.2, 0.15, 1.5); Object.assign(me, { bond: true, budget: me.budget + plus, rush: (me.budget + plus) / 0.26, dur: Math.max(me.dur, me.t + 0.34) + 0.08, full: 1, kind: me.kind === 'fente' ? 'bond' : me.kind }); this.emit('bond', {}); return true;
    }
    if (this.lourd || this.threat && !him.vide || this.attend && !this.atoi) { me.early = this.threat && !him.vide ? this.garde1T : 0.3; return false; }
    if (!this.atoi && this.gap > this.portee) {      // hors de portée ; s'il est à découvert, le pas vient avec le bras
      if (this.court) { if (this.gap > this.portee + 1.6) return false; }
      else { if (me.charge > 0) return false; me.charge = 0.9; if (this.gap > REACH + 1.2) this.dash(1); return true; }
    }
    if (this.atoi === 'riposte') (this.ripostes ||= []).push(this.memeCote ? 'd' : 'c');
    const fermee = !!this.atoi && this.referme, sur = !!this.atoi && !fermee, cle = sur ? him.cause || 'riposte' : him.state === 'prep' ? 'contre' : 'ligne'; if (sur) this.lecon.riposte = false; else this.manie = Math.min(6, (this.manie || 0) + 0.5); me.charge = 0; me.cle = cle;
    const l = Math.hypot(me.x, me.y) || 1, budget = clamp(this.gap - REACH + 0.14, 0, this.court && !sur ? 0.5 : 1.6);
    this.go(me, 'lunge', sur ? 0.4 : this.elan0, { sur, bond: false, ex: 0, ey: 0, line: Math.sign(me.x) || 1, lx: Math.sign(me.x) || 1, o: [me.x / l, me.y / l], kind: sur ? me.bonus || 'riposte' : cle === 'contre' ? 'contre' : 'fente', ferme: fermee, feints: 0, dans: false, perce: null, elan: 0, budget, rush: budget / 0.24, full: clamp(Math.min((this.gap - 1.5) / 0.6, (this.room - 1.38) / 0.45), 0.08, 1), jumpT: 0, hot: 0, tight: clamp((this.room - 1.7) / 0.5, 0.1, 1) });
    if (fermee) { this.go(him, 'guard'); him.surpris = 0; him.sword.grip = 1; } else if (him.state === 'prep' && !sur) { this.go(him, 'guard'); him.surpris = 0.06; } else him.surpris = 0;
    if (sur) him.dur = Math.max(him.dur, him.t + 0.62);      // tapé à temps : il ne se remet pas en garde pendant que ton bras part
    him.bat = null; this.next = Math.max(this.next, 0.4); this.emit('lunge', { line: me.line, kind: me.kind, cle }); return true;
  }
  /** Jusqu'où dans sa course un bond arrière te sauve encore. */
  get recul1() { return 0.7; }
  dash(dir) {
    const { me, him } = this, sauve = dir < 0 && this.threat && !him.vide && !him.lu; if (this.over || me.state === 'dash' || dir < 0 && him.state === 'lunge' && him.fui || !sauve && (me.cool > 0 || me.state !== 'guard')) return false;
    const vu = sauve && this.retraite >= this.recule1 && this.rude >= 0.3, juste = sauve && !vu && him.t < him.dur * this.recul1;
    if (sauve) him.fui = true;      // une attaque, un seul recul
    if (vu) { him.budget = Math.max(him.budget, 1.7); this.reason = 'suivi'; } if (juste) { this.sauve1(); Object.assign(him, { vide: true, budget: 0 }); this.retraite = (+this.retraite || 0) + 1; }
    this.go(me, 'dash', 0.27, { way: dir, cool: 0.42, v: dir * 2 }); if (dir > 0) me.jumpT = 0.6; this.emit('dash', { dir, esquive: juste }); return true;
  }
  stepMe(dt) {
    const { me, him, input } = this; for (const k of ['hot', 'cool', 'jumpT', 'beatT']) me[k] = Math.max(0, me[k] - dt);
    // La main va où va le pouce. Désarmée un instant, elle traîne
    const k0 = 1 / Math.max(0.1, this.cours), mou = me.state === 'parried' ? 2.2 : 20 * k0, ax = me.x, ay = me.y; suivre(me, input.x, input.y, mou * dt); me.vx += ((me.x - ax) / dt / k0 - me.vx) * Math.min(1, dt * k0 * 30); me.vy += ((me.y - ay) / dt / k0 - me.vy) * Math.min(1, dt * k0 * 30);
    { const v = Math.abs(me.vy), va = me.state === 'guard' && v > 1.2 && v > 1.3 * Math.abs(me.vx) && ['guard', 'prep', 'lunge'].includes(him.state) && !this.dessous && !this.folle ? 1 : 0; this.aimant = (this.aimant || 0) + (va - (this.aimant || 0)) * (1 - Math.exp(-dt * k0 * (va ? 40 : 9))); }
    { const v = Math.hypot(me.vx, me.vy); this.agit += (v - this.agit) * Math.min(1, dt * k0 * 1.7); } me.b = me.x; me.hi = me.y * 0.8; me.gx = Math.sign(me.x) || 1; me.hiW = me.hi; me.gT += dt; const libre = this.time - this.fer1 > 0.12;
    if (me.state !== 'lunge') { const k = Math.exp(-dt * 7); me.ex *= k; me.ey *= k; } else if (libre) { const k = Math.exp(-dt * 5); me.ex *= k; me.ey *= k; }
    if (me.state === 'lunge') {
      const go = Math.min(me.budget, me.rush * dt, Math.max(0, this.gap - NEAR)); if (me.budget > 0) { me.z += go; me.budget -= go; }
      if (me.elan > 0) { const v = Math.min(me.elan, 3.6 * dt); if (this.room > 1.68) me.z += v; me.elan -= v; } this.glide(me, 0, dt);
      const { room } = this, veut = me.perce ? 1.68 : 1.4; if (room < veut && !me.sword.pin && me.z > -PISTE + 0.4) me.z -= Math.min(veut - room, (me.perce ? 5 : 2.4) * dt);
      if (me.perce && !this.hits.length && this.time - me.perceT > 0.07) { const [z, a, b, r] = this.part(me.perce), m = mix(a, b, 0.5), n = unit(sub(me.sword.t, m)), off = n.map((v) => v * r); me.sword.pin = { zone: z, off, k: 0.5 }; this.hits.push({ who: 0, t: this.time, zone: z, p: add([...m], off), n, into: 4 }); return; }
      if (me.t >= me.dur + 0.12) { this.reason ||= 'court'; this.go(me, 'recover', 0.38); this.emit('missed', { parried: false }); if (!this.calm && ['guard', 'dash'].includes(him.state)) { him.bat = null; this.attack('riposte', 0.8, 0, 0); } }
      return;
    }
    if (me.early > 0) { const e = me.early; me.early = 0; if (this.lunge()) return; me.early = Math.max(0, e - dt); }
    if (me.charge > 0 && (me.charge -= dt) > 0 && this.gap < REACH + 0.65 && me.state === 'guard') { me.charge = 0; if (this.lunge()) return; }
    const e = (q) => 1 - (1 - clamp(q, 0, 1)) ** 2;
    if (me.state === 'dash') { const d = me.way > 0 ? 0.95 : -this.saut; me.z = Math.min(me.z + d * (e(me.t / me.dur) - e((me.t - dt) / me.dur)), Math.max(me.z, him.z - NEAR)); if (me.t >= me.dur) this.go(me, 'guard'); return; }
    const near = !this.seules || ['prep', 'lunge'].includes(him.state) ? 0 : this.gap > 3 ? Math.min(0.75, (this.gap - 2.75) * 1.4) : this.gap < 2.2 && me.z > -4.5 ? -0.3 : 0, walk = me.charge > 0 ? 1 : (this.atoi ? Math.max(0, input.walk) : input.walk) || (this.calm ? 0 : near);
    me.v += clamp(walk * (walk > 0 ? this.marche[0] : this.marche[1]) - me.v, -15 * dt, 15 * dt); if (me.state !== 'guard' && me.t >= me.dur) this.go(me, 'guard');
    me.z = Math.min(me.z + me.v * dt * (me.state === 'guard' ? 1 : 0.55), Math.max(me.z, him.z - NEAR));
  }

  // --- Lui ----------------------------------------------------------------------------
  /** Une feinte le trompe ; un balancier, non. Au troisième aller-retour pareil, il connaît la musique et sa main est déjà là. */
  devine(dt) {
    const { me, him } = this, c = me.x > 0.35 ? 1 : me.x < -0.35 ? -1 : 0; this.manie = Math.max(0, (this.manie || 0) - 0.4 * dt);
    if (c && c !== this.bord) { if (this.bord && (him.state === 'guard' || me.state === 'lunge')) this.manie = Math.min(6, this.manie + 1); this.bord = c; } return this.su = clamp((this.manie - 2) / 1.5, 0, 1);
  }
  /** Où il croit voir ta pointe : là où elle était, il y a un réflexe de cela. */
  voit(retard) { const T = this.time - retard; let r = this.vus[0]; for (let i = this.vus.length - 1; i >= 0; i--) if (this.vus[i][0] <= T) { r = this.vus[i]; break; } return r || [0, this.me.x, this.me.y]; }
  /** La part de ses attaques qui changent de ligne en route ; combien de temps ta lame doit l'attendre pour qu'il le fasse, et jusqu'où dans sa course. */
  ruse(kind) { return kind === 'riposte' ? 0.4 * this.maitre : clamp(0.06 + 0.24 * this.rude + 0.4 * this.foe.trick, 0, 0.75); }
  /** La vraie attaque part vive derrière la feinte : au plus, ce qu'il en reste. */
  get vive() { return 9; }
  /** Le temps que met sa pointe à passer sous ta lame. */
  get fil() { return 0.3; }
  /** Changer deux fois dans la même attaque : l'une-deux-trois des meilleurs. */
  get encore() { return 0.5 * this.maitre; }
  get mord() { return 0.16; }
  /** Il garde sa feinte pour la course : tant qu'il arme, il ne se trahit pas. */
  get patient() { return false; }
  /** Il change de ligne : sa main se retire un peu, sa pointe plonge et passe sous ta lame. Rien ne l'accroche tant qu'elle est dessous. */
  get dessous() { return (this.him?.passe || 0) > 0.3; }
  /** Sa feinte vient de partir : tant qu'on n'a pas eu le temps de la voir passer et d'y aller, elle ne touche pas. */
  get cache() { const { him } = this; return !!him.deux && (this.clock - him.chT < this.relance || him.passe > 0.15); }
  /** Il a changé de ligne et tu l'as suivi : ta lame le retrouve de l'autre côté, elle ne passe pas à côté parce que tu es arrivé avant lui. */
  get suivi() { const { him } = this; return !!him.deux && him.state === 'lunge' && !(him.passe > 0.8) && this.place; }
  /** Ta lame fonce vers la sienne : il le voit, et n'attend pas qu'elle arrive. */
  get elance() { return false; }
  get tard() { return 0.5; }
  /** Il garde un changement en réserve : s'il sent ta lame prendre la sienne trop tôt, il se dérobe au lieu de la laisser. */
  get derobe1() { const { him } = this; return him.state === 'lunge' && him.tours > 0 && !him.lu && !this.prise && this.patient && him.t < him.dur * this.tard; }
  /** Une fois paré, revient-il se couvrir tout de suite d'un côté, sous tes yeux, en laissant l'autre ouvert ? */
  get couvert() { return 0; }
  /** Il part par la ligne que ta lame couvre le moins. */
  attack(kind = 'fente', k = 1, line = 0, chain = null) {
    const { foe, him, me } = this, simple = !!this.lecon.pare || this.calm, bas = this.rude > 0.25, choix = LIGNES.filter(([, y]) => simple ? Math.abs(y) < 0.2 : bas || y > 0).map((o) => [o, -(o[0] * me.x + o[1] * me.y) + this.rng() * 0.7]).sort((a, b) => b[1] - a[1]), o = choix[0][0];
    if (simple && kind === 'fleche') kind = 'fente';
    const tours = !simple && this.chance(this.ruse(kind)) ? 1 + (this.encore && this.chance(this.encore) ? 1 : 0) : 0;
    this.go(him, 'prep', foe.tell * k * (1 - 0.05 * this.rude) * (1 - 0.3 * this.maitre) * (kind === 'fleche' ? 1.25 : 1), { kind, o, line: Math.sign(o[0]) || 1, lx: Math.sign(o[0]) || 1, chain: chain ?? (!simple && this.chance(foe.chain) ? 1 : 0), tours, deux: false, passe: 0, vuT: 0, ex: 0, ey: 0, lu: false, vide: false, met: false, bat: null, fake: !simple && kind === 'fente' && this.chance(foe.feinte), cause: '', presse: 0, sous: 0 });
    this.emit('prepare', { line: him.line, kind });
  }
  /** Ce qu'il te laisse de champ : acculé, tu dois pouvoir ressortir. */
  get egard() { return 0; }
  /** Les tout meilleurs : `foe.maitre`, de 0 à 1. Plus vite, plus rusé, et le temps se retient moins pour toi. Jamais au hasard. */
  get maitre() { return this.foe.maitre || 0; }
  get vol() { return (0.5 + 0.38 * this.foe.window) * (1 - 0.03 * this.rude) * (1 - 0.24 * this.maitre); }
  get beant() { return clamp(this.foe.recover * 1.1 * (1 - 0.06 * this.rude) + 0.34 - 0.09 * this.rude, 0.62, 1.3) * (1 - 0.32 * this.maitre); }
  /** Il chasse ta lame : sa main s'écarte d'abord, puis traverse. Retire la tienne, et il fend l'air. */
  bats() { const { him, me } = this, s = Math.sign(him.sword.t[0] - me.sword.t[0]) || 1; him.bat = { t: 0, s, fait: false, arme: clamp(0.3 - 0.03 * this.rude, 0.2, 0.3), y: me.y }; this.emit('arme', { line: s }); }
  think(dt) {
    const { him, foe, me } = this, near = this.gap - (foe.reach + foe.dist * 0.6 + this.mood * foe.dance * 0.6 + this.egard), max = foe.speed * 1.7;
    if ((this.moodT -= dt) <= 0) { this.moodT = 0.9 + this.rng() * 1.1; this.mood = (this.rng() - 0.42) * 0.95; const a = this.rng() * 6.28, r = 0.15 + 0.5 * this.rng() * (1.15 - foe.guard); this.moodX = Math.cos(a) * r; this.moodY = Math.sin(a) * r * 0.7; }
    him.v += clamp((me.charge > 0 || me.state === 'lunge' ? 0 : clamp(-near * 5, -max, max * 0.9 * clamp((4.2 - him.z) / 1.5, 0, 1))) - him.v, -13 * dt, 13 * dt);
    if (this.calm || me.state === 'lunge') return;
    if (him.bat) return;
    if (this.gap < REACH + FAR && him.sword.grip > 0.6) {
      // Il sent ta lame peser sur la sienne : il pousse, puis passe dessous et part
      const colle = this.time - this.fer1 < 0.1; him.presse = clamp(him.presse + (colle ? dt : -dt * 0.7), 0, 2); if (him.presse > 0.55 + 0.5 * foe.guard && !this.lecon.pare) { him.presse = 0; him.sous = 0.28; this.next = Math.min(this.next, 0.18); this.emit('derobe', {}); }
    }
    if ((this.next -= dt) > 0 || him.sword.grip < 0.6) return; this.next = this.pause() * 0.85; const r = this.rng();
    if (this.gap > foe.reach + 0.85) { if (this.gap < foe.reach + 2 && r < foe.fleche) this.attack('fleche'); else { this.go(him, 'dash', 0.27, { way: -1 }); this.emit('foeDash', { dir: 1 }); this.next = 0.15 + this.rng() * 0.25; } return; }
    if (!this.lecon.pare && !this.lecon.riposte && r < 0.16 + 0.1 * this.rude && Math.hypot(me.x, me.y) < 0.95) this.bats(); else this.attack(r > 0.88 - foe.fleche * 0.4 ? 'fleche' : 'fente');
  }
  /** Sa main. En garde, elle couvre la ligne où il croit voir ta pointe ; sur ton attaque, elle vient la chercher. */
  main1(dt) {
    const { him, me, foe } = this, moi = me.state === 'lunge', su = Math.max(this.devine(dt), moi && this.time - this.debutT < 0.9 ? 0.85 : 0), [, vx, vy] = this.voit((this.reflexe + (him.surpris || 0)) * (1 - su)); let x, y, v = 2.6 + 2.2 * foe.guard + 0.5 * this.rude + 7 * su;
    if (him.state === 'parried' || him.state === 'recover') { x = him.jx ?? him.x; y = him.jy ?? -0.7; v = 5; if (him.state === 'parried' && him.garde2 && him.t > this.vite * (him.sait ? 0.85 : 0.6)) { [x, y] = him.garde2; v = 7; him.sword.grip = Math.min(1, him.sword.grip + dt * 5); } }
    else if (him.state === 'prep' || him.state === 'lunge') { x = him.o[0]; y = him.o[1]; v = 9; }
    else if (him.bat) { const b = him.bat; b.t += dt; if (b.t < b.arme) { x = b.s; y = b.y + 0.15; v = 7; } else { x = -b.s; y = b.y; v = 13; if (b.t > b.arme + 0.26) { him.bat = null; if (!b.fait) { this.go(him, 'recover', 0.75, { cause: 'derobe', jx: -b.s, jy: -0.2 }); Object.assign(me, { hot: 1, bonus: 'derobe' }); this.emit('foeShort', { bat: true }); } } } }
    else if (him.sous > 0) { him.sous -= dt; x = -vx * 0.8; y = him.sous > 0.13 ? -0.9 : 0.1; v = 11; }
    else { const l = Math.hypot(vx, vy) || 1, k = moi ? Math.max(0.75, l) / l : 0.8; x = vx * k + (moi ? 0 : this.moodX); y = vy * k + (moi ? 0 : this.moodY); if (moi) v = 7 + 4 * foe.guard + 0.8 * this.rude + 8 * su; }
    suivre(him, clamp(x, -1, 1), clamp(y, -1, 1), v * dt); him.b = him.x; him.hi = him.y * 0.8;
  }
  /** Ta lame l'attend depuis trop longtemps : il change de ligne, et tu le vois passer. */
  change1() {
    const { him, me } = this; him.tours--; him.vuT = 0; this.placeT = -9; this.bulle = null; him.o = LIGNES.filter(([, y]) => y > -0.2).map((o) => [o, o[0] * me.x + o[1] * me.y]).sort((a, b) => a[1] - b[1])[0][0]; him.line = Math.sign(him.o[0]); him.lu = him.met = false; him.deux = true; him.sur1 = undefined; him.ex = him.ey = 0; him.passe = 1; him.la = 0; him.chT = this.clock; this.fer1 = -9;
    if (him.state === 'lunge') { him.t = Math.min(him.t, Math.max(0, him.dur - this.relance)); him.dur = Math.min(him.dur, him.t + this.vive); } else him.t = Math.min(him.t, him.dur * 0.5); this.emit('change', { line: him.line });
  }
  stepHim(dt) {
    const { him, foe, me } = this, s = him.state; this.main1(dt); him.want = him.b; him.hiW = him.hi; if (this.foe.deux) him.leve = 0;
    if (s !== 'lunge') { const k = Math.exp(-dt * 6); him.ex *= k; him.ey *= k; }
    if (s === 'guard') { this.think(dt); if (him.state === 'guard') him.z = Math.max(him.z + him.v * dt, Math.min(him.z, me.z + NEAR)); return; }
    const e = (q) => 1 - (1 - clamp(q, 0, 1)) ** 2;
    if (s === 'dash') { const d = him.way * (him.way > 0 ? 0.95 : 0.85); him.z = Math.max(him.z + d * (e(him.t / him.dur) - e((him.t - dt) / him.dur)), Math.min(him.z, me.z + NEAR + 0.1)); him.v = d * 2; if (him.t >= him.dur) this.go(him, 'guard'); return; }
    if ((s === 'prep' && !this.patient || s === 'lunge' && him.t < him.dur * this.tard) && him.tours > 0 && !him.lu && !this.prise) { him.vuT = this.devant || this.elance ? him.vuT + dt : 0; if (him.vuT > this.mord) this.change1(); }
    if (s === 'prep') {
      const far = this.gap - foe.reach; if (far > 0.1) him.z -= Math.min(far, (him.kind === 'fleche' ? 2.2 : 1.5) * dt);
      if (him.fake && him.t > him.dur * 0.85) { him.fake = false; this.go(him, 'guard'); this.next = 0.1 + this.rng() * 0.2; this.emit('feinte', {}); return; }
      if (him.t < him.dur) return; if (this.gap > foe.reach + (him.kind === 'fleche' ? 2.4 : 0.95)) { this.go(him, 'guard'); this.next = 0.2 + this.rng() * 0.4; return; }
      this.go(him, 'lunge', this.vol * (him.kind === 'fleche' ? 1.2 : him.kind === 'suite' ? 0.92 : 1), { budget: him.kind === 'fleche' ? 2.6 : 0.75, full: clamp((this.gap - 1.5) / 0.6, 0.3, 1), met: false, vide: false, lu: false, fui: false, choc: 0, ex: 0, ey: 0 }); this.emit('foeLunge', { line: him.line, kind: him.kind });
    } else if (s === 'lunge') {
      if (this.place) this.placeT = this.clock;
      const go = Math.min(Math.max(0, this.gap - (REACH - 0.14 + foe.reach - 2.4)), him.budget, 9 * dt); him.z -= go; him.budget -= go; this.glide(him, 1, dt);
      if (this.devant && !him.vide && this.frole < (him.lu ? 0.05 + 0.2 * this.secours : him.o[1] < -0.3 || this.suivi && !this.dessous ? 0.1 : 0.05 + 0.05 * this.secours)) this.fer1 = this.time; const pr = this.prise, colle = !this.dessous && (!!pr || this.time - this.fer1 < 0.07), [ox, oy] = pr ? pr.o : him.o;
      if (colle && !him.vide) {      // ta lame pèse sur la sienne : bien placée, elle la sort ; un geste franc l'emporte d'un coup
        const [nx, ny] = pr ? pr.o : this.sens2 || him.o, leve = Math.max(pr ? 0.55 * pr.f + 0.25 : 0, clamp((me.vx * nx + me.vy * ny) / 7, 0, 1));
        if (leve > 0.12) { const w = 4.2 * leve * (this.folle ? 0.2 : 1) / this.force; him.ex += nx * w * dt; him.ey += ny * w * dt; this.vif = Math.max(this.vif || 0, leve); }      // le vrai geste, au contact : dessous tu la montes, dessus tu l'abaisses
        if (this.derobe1) return this.change1();
        if (!him.lu && (this.devant || leve > 0.3 && !this.folle && Math.hypot(him.ex, him.ey) > SORTI * 0.45)) { if (!this.folle) this.prise = this.prise || { o: [...him.o], f: 0.35 }; him.lu = true; this.sauve1(); this.lecon.pare = false; this.emit('rompt', { line: him.line }); }
        const elan = clamp((me.vx * ox + me.vy * oy) / 7, 0, 1), appui = clamp(Math.hypot(me.x, me.y), 0, 1), v = (him.lu ? (0.95 + 1.1 * appui + 3.2 * elan) * (this.folle ? 0.3 : 1 + 0.6 * this.secours) : 0.35) / this.force; this.vif = Math.max(this.vif || 0, elan); him.ex += ox * v * dt; him.ey += oy * v * dt;
      }
      if (Math.hypot(him.ex, him.ey) > SORTI) return this.parried();
      him.la = this.pointe < 0.03 ? (him.la || 0) + dt : 0;
      const loin = this.bodies[0].parts[0][2][2] - him.sword.t[2] < -0.4;
      if (!him.vide && !this.hits.length && !him.lu && (him.t > him.dur || him.la > 0.07) && !loin && !this.cache) { const [zone, a, b, r] = this.bodies[0].parts[0], c = mix(a, b, 0.6), n = unit([him.sword.t[0] - c[0], 0, 1]); this.hits.push({ who: 1, t: this.time, zone, p: add([...c], n, r), n, into: 3 }); return; }
      if (him.t >= him.dur + 0.14) { if (him.lu) return this.parried(); this.go(him, 'recover', this.beant, { cause: 'esquive', jx: him.o[0], jy: -0.5 }); Object.assign(me, { hot: 1.4, bonus: 'esquive' }); this.emit('foeShort', {}); }
    } else {
      if (him.t > him.dur * 0.6) him.z = Math.min(him.z + 1.4 * dt, Math.max(him.z, me.z + foe.reach + 0.3));
      if (him.t >= him.dur) { him.cause = ''; if (s === 'parried' && him.chain > 0 && me.state !== 'lunge') return this.attack('suite', 0.8, 0, him.chain - 1); this.go(him, 'guard'); this.next = this.pause() * 0.5; }
    }
  }
  /** Sa lame est chassée : par ta parade, ou par un coup sec en pleine garde. */
  chasse1(cause, dur, [ox, oy], fort) {
    const { me, him } = this; him.sword.grip = 0.22; add(him.sword.vt, [ox * (7 + 5 * fort), oy * (7 + 5 * fort) + 0.4, 0]); add(him.sword.vh, [ox * (1.6 + fort), oy * (1.2 + fort), 0]); him.jet = [ox, oy, 0.75 + 0.45 * fort, this.time]; this.go(him, 'parried', dur, { cause, jx: clamp(ox * 1.2, -1, 1), jy: clamp(oy * 1.2, -0.9, 1), ouvert: false, ex: 0, ey: 0, bat: null, sous: 0 });
    { const m = this.touches2 || [], h = this.rude > 1.5 && this.habitude ? m.at(-1) : 0, s = h || Math.sign(ox) || 1; him.garde2 = [0.75 * s, h || Math.abs(ox) > 0.3 ? 0.35 : clamp(oy, -0.6, 0.7)]; }      // la garde qu'il reprend : de son côté, ou de celui où tu touches toujours
    // Il t'a lu : il ne court plus après ta riposte, il l'attend. Sa lame revient tout de suite d'un côté, et laisse l'autre grand ouvert
    him.sait = cause !== 'riposte' ? '' : this.attendu || (this.chance(this.couvert) ? (this.chance(0.5) ? 'd' : 'c') : ''); if (him.sait) { const s = (Math.sign(ox) || 1) * (him.sait === 'd' ? 1 : -1); him.garde2 = [0.8 * s, him.sait === 'd' ? clamp(oy, -0.6, 0.7) : 0.2]; him.sword.grip = 0.5; this.emit('ferme', { lu: true }); } him.sait0 = him.sait;
    this.gel = GEL * (0.7 + 0.6 * fort);
    Object.assign(me, { hot: 1.3, bonus: cause === 'riposte' ? (this.phrase > 4 ? 'contreRiposte' : fort > 0.55 ? 'parfaite' : 'riposte') : 'battement' });
  }
  parried() {
    const { him } = this, l = Math.hypot(him.ex, him.ey) || 1, fort = clamp(this.vif || 0, 0, 1), late = fort > 0.55, o = l > 0.02 ? [him.ex / l, him.ey / l] : him.o; this.vif = 0; this.retraite = false; this.stats.parades++; if (late) this.stats.eclairs++;
    if (this.time - this.rang > 0.12) this.sonne1(3.5 + 3 * fort); this.emit('parade', { line: him.line, late, n: this.phrase }); this.chasse1('riposte', this.beant * (0.85 + 0.35 * fort), o, fort);
  }
  sonne1(k) { const { me, him } = this, [s] = closest(me.sword.h, me.sword.t, him.sword.h, him.sword.t), q = this.side(me.sword, him.sword) || 1; this.rang = this.time; this.clash(); this.emit('clash', { p: me.sword.at(s), n: [-q, 0, 0], k, la: 0.4, lb: 0.4, line: -q }); }

  // --- Le temps -------------------------------------------------------------------------
  sens1() {}
  suitMoi() {}
  guette() {}
  tick(real) {
    let sum = 0;
    for (let r = real; r > 1e-6; r -= 1 / 120) {
      const d = Math.min(r, 1 / 120), { me } = this; this.clock += d; this.gel = Math.max(0, this.gel - d);
      if (this.avalider && !this.folle && !me.sword.pin && me.t > me.dur * 0.35 && Math.hypot(me.ex, me.ey) < SORTI * 0.8 && !(this.axe && !me.sur && me.t < me.dur * 0.55) && (me.sur || this.time - this.fer1 > 0.05 || me.t > me.dur)) { const [q, , z] = this.reste; if (this.contactZ || q < 0.13 || me.sur && q < 0.8 && me.t > me.dur * 0.8) this.enfonce(this.contactZ || z); } else if (me.state !== 'lunge') this.contactZ = null;
      const veut = this.attend ? 0.004 : this.gel ? 0.4 : this.retenu; const lent = !this.gel && veut > 0.005 && veut < 0.7 || !!this.gel && !!this.ralenti; if (lent !== !!this.ralenti) { this.ralenti = lent; this.emit('temps', { on: lent }); } this.cours += (veut - this.cours) * (1 - Math.exp(-d / (veut < this.cours ? 0.014 : 0.022))); if (veut === 1 && this.cours > 0.995) this.cours = 1;
      const s = d * this.cours; this.step(s); sum += s; this.montre = !!this.atoi;
    }
    if (!this.rendered) this.steel(sum, this.corps()); return sum;
  }
  corps() { return [this.me, this.him].map((p) => { const { z, dir: X, L } = p, at = (x, y, f) => [x * X, y, z + X * f]; return { sh: at(p.gauche || p.gaucher ? -0.14 : 0.14, 1.23 - 0.16 * L, 0.17 + 0.49 * L), arm: 0.56, parts: [['corps', at(0, 0.84 - 0.13 * L, 0.02 + 0.33 * L), at(0, 1.27 - 0.16 * L, 0.05 + 0.46 * L), 0.165], ['tete', at(0, 1.46 - 0.17 * L, 0.08 + 0.52 * L), at(0, 1.5 - 0.17 * L, 0.08 + 0.52 * L), 0.15], ['jambe', at(0.05, 0.78 - 0.13 * L, 0.05 + 0.35 * L), at(0.08, 0.46, 0.27 + 0.72 * L), 0.085]] }; }); }
  step(dt) {
    const { me, him } = this; if (him.passe > 0) him.passe = him.state === 'lunge' ? Math.max(0, him.passe - dt / this.fil) : 0; if (him.state !== 'lunge') this.prise = null; this.croise(); if ((him.lu || this.cache) && !this.over && this.hits.length && this.threat) { this.hits = this.hits.filter((x) => x.who !== 1); him.sword.pin = null; him.la = 0; }      // prise au même instant, ou sa feinte pas encore visible : la touche ne compte pas
    if (this.tapeT && this.time - this.debutT >= 0.35) { this.tapeT = false; this.lunge(); } this.vus.push([this.time, me.x, me.y]); if (this.vus.length > 90) this.vus.splice(0, 20); this.battuT -= dt; if (this.battuT <= 0) this.battus = 0; super.step(dt); him.dip = me.dip = 0;
  }
  // --- Les lames --------------------------------------------------------------------------
  /** Où la main et la pointe veulent aller : là où le pouce les met ; et vers le corps, quand le bras se tend. */
  intent(p, i) { const g = this.vise1(p, i); return i && p.passe > 0.3 && p === this.him && this.bodies ? this.contourne(g) : g; }
  vise1(p, i) {
    if (p.x === undefined || i && this.foe.deux) return super.intent(p, i); const { sh, arm } = this.bodies[i], { L } = p.sword, { dir } = p, moi = !i, bas = !moi && p.passe > 0 ? Math.sin(Math.PI * p.passe ** 1.5) : 0, A = p.A * (1 - 0.5 * bas); let x = p.x, y = p.y, haut = 0;
    // Il attaque et ta lame est du bon côté : le poignet la fait croiser la sienne, à la bonne hauteur
    const pr = moi && this.threat && !this.him.vide && this.prise, va = pr || moi && this.threat && this.devant && !this.him.vide; if (va && !pr) { const q = this.hausse ? 0.9 : 0.5; y = y * (1 - q) + q * clamp(this.him.o[1] * 0.9, -0.8, 0.8); } if (!moi && A < 0.3 && p.o[1] < -0.3 && (p.state === 'prep' || p.state === 'lunge')) y = -1.15;      // il attaque en bas : sa pointe plonge, on doit le voir venir
    if (p.W > 0) haut = 0.12 * p.W;
    const cote = dir * (p.gauche || p.gaucher ? -0.12 : 0.1), x0 = cote * (1 - Math.abs(x)) + K.hand * x;      // la tenue du duel : la main reste devant l'épaule, le poignet fait le reste
    // Comme en salle : sixte et quarte, pointe en l'air ; octave et septime, la main ne descend presque pas, c'est la pointe qui tombe. De près, le bras se replie
    const pres = clamp((2.45 - this.gap) / 0.7, -0.4, 1), basse = y < 0 ? 0.35 : 0.9; p.sword.tour = -0.42 * x * dir * (p.gauche || p.gaucher ? -1 : 1) - (y < 0 ? 0.22 * y : 0) * (x * dir > 0 ? -1 : 1);
    const h0 = [x0, sh[1] - 0.16 + K.low * y * basse + haut * 0.5 + 0.03 * Math.max(0, pres), sh[2] + dir * (0.36 - 0.1 * p.W - 0.09 * pres)], d0 = unit([(K.tip + 0.06) * x - x0, 0.3 + K.tilt * y * (y < 0 ? 1.1 : 0.85) + haut, dir * 0.94]);
    if (va) { const s = this.him.sword, q = clamp((h0[2] + 0.62 - s.h[2]) / (s.t[2] - s.h[2] || -1), 0.2, 0.95), c = s.at(q), o = pr ? pr.o : this.him.o; c[0] += o[0] * 0.03; c[1] += o[1] * 0.03; d0.splice(0, 3, ...unit(mix(d0, unit(sub(c, h0)), pr ? 0.85 : this.suivi ? 0.92 : this.him.o[1] < -0.3 ? 0.8 : 0.45 * this.secours))); }      // elle suit la sienne jusqu'au bout, et pèse dessus vers l'extérieur
    // Tu lèves ou tu abats ta lame près de la sienne : elle va à sa rencontre, elle ne passe pas à côté
    if (moi && this.aimant > 0.02) { const s = this.him.sword, z = Math.min(h0[2] + d0[2] * L - 0.12, s.h[2] - 0.15), q = clamp((z - s.h[2]) / (s.t[2] - s.h[2] || -1), 0, 1), c = s.at(q), k = (c[0] - h0[0]) / Math.max(0.3, c[2] - h0[2]) * d0[2], e = Math.abs(c[0] - h0[0] - d0[0] * (c[2] - h0[2]) / d0[2]); d0[0] += (k - d0[0]) * this.aimant * smooth(0.55, 0.3, e); const n = unit(d0); d0.splice(0, 3, ...n); }
    // Lame chassée : elle part loin sous le choc, le bras avec, puis il la ramène
    if (!moi && p.jet && p.state === 'parried') { const q = this.time - p.jet[3], k = p.jet[2] * smooth(0.42, 0.14, q); if (k > 0) { h0[0] += 0.13 * p.jet[0] * k; h0[1] += 0.1 * p.jet[1] * k; d0[0] += 0.8 * p.jet[0] * k; d0[1] += 0.75 * p.jet[1] * k; unit(d0).forEach((c, i) => { d0[i] = c; }); } }
    if (A <= 0) return [h0, add([...h0], d0, L)];
    const o = this.bodies[1 - i].parts, trunk = o[0], z = moi ? y : p.o[1], aim = mix(trunk[1], trunk[2], clamp(0.62 + 0.35 * z, 0.3, 0.95)); if (moi && y > 0.8) aim.splice(0, 3, ...mix(o[1][1], o[1][2], 0.5)); else if (moi && y < -0.85 || !moi && z < -0.3 && this.foe.nuance > 0.3) aim.splice(0, 3, ...mix(o[2][1], o[2][2], 0.25));
    const loin = 1 - smooth(0.45, 1, A); aim[0] += p.ex * 1.5 + (moi ? 0.5 : 0.6) * loin * (moi ? x : p.o[0]); aim[1] += p.ey * 1.2 + 0.4 * loin * (moi ? y : p.o[1]);
    const u = sub(aim, sh), l = len(u), k = clamp(l - L, 0.16, arm - 0.02) / l, h1 = [sh[0] + u[0] * k + 0.05 * clamp(x * 3, -1, 1), sh[1] + u[1] * k + 0.03, sh[2] + u[2] * k], h = mix(h0, h1, A * (0.35 + 0.65 * A)), n = mix(d0, unit(sub(aim, h1)), A); n[1] -= 0.4 * bas; unit(n); return [h, add([...h], unit(n), L)];
  }
  /** Sa pointe contourne la tienne : elles se frôlent, elles ne se traversent jamais. */
  effleure(c, h) {
    this.note1(c);
    const { me, him } = this, l = Math.hypot(c.n[0], c.n[1]), v = Math.hypot(me.vx, me.vy);
    if (l > 0.3 && him.state === 'lunge' && me.state === 'guard' && !this.over && !this.mou(v) && !this.prise && (me.vx * -c.n[0] + me.vy * -c.n[1]) / l > 2.6) { him.passe = 0; him.tours = 0; this.prise = { o: [me.vx / v, me.vy / v], f: clamp(v / 10, 0.3, 1) }; this.fer1 = this.time; this.sauve1(); him.lu = true; this.lecon.pare = false; this.emit('rompt', { line: him.line }); return; }      // même en plein passage, un vrai coup l'arrête
 if ((this.scrapeT -= h) < 0) { this.scrapeT = 0.07; this.emit('scrape', { p: c.p, k: 2 }); } }
  /** Le chemin de sa pointe quand il change de ligne : il plonge sous ta lame, passe, et remonte de l'autre côté. Si la tienne est basse, il passe par-dessus. */
  contourne(g) {
    const { me, him } = this, a = me.sword, b = him.sword, o = him.o[0], [s, t] = closest(a.h, a.t, b.h, b.t), p = a.at(s), q = b.at(t), c = (q[0] - p[0]) * (Math.sign(o) || 1); if (c > 0.05 && (b.t[0] - p[0]) * o > 0) return g;
    const sur = him.sur1 ??= a.t[1] < a.h[1] - 0.12, d = sur ? 1 : -1, haut = sur ? Math.max(a.t[1], a.h[1]) : Math.min(a.t[1], a.h[1]), [h, x] = g, passe = (q[1] - p[1]) * d > 0.03;
    const y = haut + d * 0.2, u = [passe ? x[0] : b.t[0] - Math.sign(o) * 0.05, y, x[2]], n = unit(sub(u, h)); return [h, add([...h], n, b.L)];
  }
  /** Prise au même instant que sa touche : ta parade l'emporte. */
  sauve1() { if (this.over || !this.hits.some((x) => x.who === 1)) return; this.hits = this.hits.filter((x) => x.who !== 1); this.him.sword.pin = null; this.him.la = 0; }
  /** Comment les lames se sont rencontrées pendant son attaque : 1 un frôlement, 2 un vrai coup. */
  note1(c) { const { me, him } = this, l = Math.hypot(c.n[0], c.n[1]); if (him.state === 'lunge' && me.state === 'guard') him.choc = Math.max(him.choc || 0, l > 0.3 && (me.vx * -c.n[0] + me.vy * -c.n[1]) / l > 2.6 ? 2 : 1); }
  contact(c, h) {
    if (!c) return; this.note1(c); const { me, him } = this, k = c.hit; this.fer1 = this.time; { const l = Math.hypot(c.n[0], c.n[1]); if (l > 0.3) this.sens2 = [-c.n[0] / l, -c.n[1] / l]; }      // de quel côté ta lame tient la sienne : dessous, elle la lève
    if (this.aimant > 0.4 && Math.abs(me.vy) > 0.7) { const w = Math.sign(me.vy), n = this.sens2 || [0, 0]; if (n[1] * w > -0.7) this.sens2 = [0.2 * Math.sign(n[0]), 0.98 * w]; }      // un geste franc vers le haut l'accroche : elle ne roule pas sur le côté
    // La prise : tu pousses dans sa lame, la tienne mord et l'emporte dans le sens de ton geste, au lieu de rouler autour
    if (!this.prise && him.state === 'lunge' && !him.vide && !this.mou(Math.hypot(me.vx, me.vy)) && !this.over && me.state === 'guard' && this.sens2) { const v = Math.hypot(me.vx, me.vy), [nx, ny] = this.sens2, f = (me.vx * nx + me.vy * ny) / 7; if (f > (this.derobe1 ? 0.3 : 0.2)) { him.tours = 0; const l = Math.hypot(nx * 0.35 + me.vx / v, ny * 0.35 + me.vy / v); this.prise = { o: [(nx * 0.35 + me.vx / v) / l, (ny * 0.35 + me.vy / v) / l], f: clamp(f, 0, 1) }; this.sauve1(); if (!him.lu) { him.lu = true; this.lecon.pare = false; this.emit('rompt', { line: him.line }); } } } me.bladeT = him.bladeT = 0; if (him.state === 'lunge') him.met = true;
    if (k > 1.1) { const cut = (p, f) => { p.sword.grip = Math.max(0.3, p.sword.grip - clamp(0.045 * k * f, 0, 0.3)); }; if (me.state !== 'lunge') cut(me, this.threat ? 0.2 : 0.6); cut(him, 0.7 / this.force); me.beatT = 0.6; if (this.time - this.rang > 0.1) { this.rang = this.time; this.clash(); this.emit('clash', { p: c.p, n: c.n, k, la: 0.2, lb: 0.2, line: Math.sign(c.n[0]) || 1 }); } }
    else if ((this.scrapeT -= h) < 0) { this.scrapeT = 0.07; this.emit('scrape', { p: c.p, k: c.slide }); }
    if (this.over) return;
    const vm = Math.hypot(me.vx, me.vy);
    // Un coup sec sur sa lame, en garde : elle s'envole. Trop souvent, et il la retire avant
    if (him.state === 'guard' && !him.bat && me.state === 'guard' && him.sous <= 0 && vm > 4.2 * this.force && this.agit < 4.2 && this.gap < REACH + FAR && !this.aBattre) this.aBattre = [me.vx / vm, me.vy / vm, clamp(vm / 12, 0, 1)];
    // Il a pris la tienne
    if (him.bat && him.bat.t > him.bat.arme && !him.bat.fait && me.state === 'guard') { him.bat.fait = true; const s = -him.bat.s, tient = clamp(-(me.vx * s) / 6, 0, 1); if (tient > 0.5) this.aBattre = [-s, 0, 0.6]; else this.pris = s; }
  }
  /** La lame de l'un sort celle de l'autre : ce qui se décide au contact s'applique ici, une fois l'acier posé. */
  judge() {
    const { me, him } = this; if (this.over || this.hits.length) return;
    if (this.pris) { const s = this.pris; this.pris = 0; me.sword.grip = 0.2; add(me.sword.vt, [s * 7, 1.5, 0]); this.go(me, 'parried', 0.42, { cause: 'bat' }); me.x = s; me.ex = 0; this.gel = GEL; this.reason = 'bat'; this.emit('parried', { line: s, bat: true }); him.bat = null; if (!this.calm) this.attack('riposte', 0.75, 0, 0); return; }
    if (this.aBattre) { const [x, y, f] = this.aBattre; this.aBattre = null; if (him.state === 'guard') { const n = this.battus++; this.battuT = 7; if (n >= (this.rude > 0.4 ? 1 : 2) && !this.calm) { him.sous = 0.28; this.next = 0.12; this.emit('derobe', {}); } else { this.chasse1('battement', clamp(0.66 - 0.05 * this.rude, 0.48, 0.66) * (0.85 + 0.3 * f), [x, y], f); this.emit('ecarte', { line: Math.sign(x) || 1, fort: f }); } } return; }
    // Lame contre lame en garde : tant que tu pousses, sa main cède, et sa lame finit par partir
    if (him.state === 'guard' && me.state === 'guard' && !him.bat && !this.lecon.pare && this.battuT <= 5.6) {
      const colle = this.time - this.fer1 < 0.09 || this.frole < 0.07, c = this.appuiC || (colle ? Math.sign(him.sword.t[0] - me.sword.t[0]) || 1 : 0), dt = this.dtS || 1 / 60;
      if (colle && c && me.vx * c > 0.7 && !this.folle) { this.appuiC = c; this.appui = (this.appui || 0) + dt * clamp(0.6 + me.vx * c * 0.45, 0, 3) / this.force; him.ex = 0.5 * c * Math.min(this.appui, 0.3); } else { this.appui = Math.max(0, (this.appui || 0) - dt * 1.5); if (!this.appui) this.appuiC = 0; }
      const w = this.sens2 ? Math.sign(this.sens2[1]) * (Math.abs(this.sens2[1]) > 0.5) : 0;
      if (this.time - this.fer1 < 0.09 && w && me.vy * w > 0.7 && Math.abs(me.vy) > Math.abs(me.vx) && !this.folle) { this.leve2 = (this.leve2 || 0) + dt * clamp(0.6 + me.vy * w * 0.45, 0, 3) / this.force; him.ey = 0.5 * w * Math.min(this.leve2, 0.3); if (this.leve2 > 0.05) { const f = clamp(me.vy * w / 8, 0.15, 1); this.leve2 = 0; this.aBattre = [0.15 * (Math.sign(him.sword.t[0] - me.sword.t[0]) || 1), w, f]; } } else this.leve2 = Math.max(0, (this.leve2 || 0) - dt * 1.5);
      if (this.appui > 0.16) { const f = clamp(me.vx * c / 8, 0.15, 1); this.appui = this.appuiC = 0; this.aBattre = [c, 0.1, f]; }
    }
    // Il chasse ta pointe : tu résistes en poussant contre sa lame, ou tu passes de l'autre côté
    if (me.state === 'lunge' && !me.sur && !me.perce && him.state === 'guard' && (this.time - this.fer1 < 0.05 || this.frole < 0.14 && me.t > 0.12 || me.ferme && me.t > 0.1 || this.axe && me.t > me.dur * 0.36)) {
      const l = Math.hypot(me.x, me.y) || 1, o = this.axe || [me.x / l, me.y / l], pris = me.ferme || this.couvre(him, o); if (pris) { const contre = clamp(-(me.vx * o[0] + me.vy * o[1]) / 5, 0, 1), v = 4.2 * this.force * (1 - 0.75 * contre) * (this.dtS || 1 / 60); me.ex += o[0] * v; me.ey += o[1] * v; }
      if (Math.hypot(me.ex, me.ey) > SORTI) { me.sword.grip = 0.25; add(me.sword.vt, [o[0] * 6, 2, -1.5]); this.contactZ = null; this.reason = me.ferme ? 'referme' : 'pare'; if (me.ferme) this.emit('referme', {}); if (this.time - this.rang > 0.12) this.sonne1(5); this.gel = GEL; this.go(me, 'parried', this.repris); this.emit('parried', { line: Math.sign(o[0]) || 1, cle: me.cle }); if (!this.calm && this.chance(this.rend)) this.attack('riposte', this.contre, 0, 0); }
    }
  }
  /** Il a paré ta touche : à quelle vitesse il arme la sienne. */
  get contre() { return 0.6; }
  /** L'écart entre les deux lames : à une largeur de main, la sienne n'a plus qu'à cueillir la tienne. */
  /** Vues de ton œil, derrière et au-dessus de l'épaule : les deux lames se coupent-elles ? */
  get coupe() {
    const { me, him } = this, E = [-0.72, 2.1, me.z - 0.46], pj = (p) => { const z = Math.max(0.05, p[2] - E[2]); return [(p[0] - E[0]) / z, (p[1] - E[1]) / z]; }, k = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    const [p, q, r, u] = [me.sword.h, me.sword.t, him.sword.h, him.sword.t].map(pj); return k(p, q, r) !== k(p, q, u) && k(r, u, p) !== k(r, u, q);
  }
  /** Ce qu'on voit est ce qui compte : un vrai geste qui coupe sa lame à l'écran la prend, même si l'une passait un peu devant l'autre. */
  croise() {
    const { me, him } = this;
    {      // un geste très vif de bas en haut, ou de haut en bas, tout contre sa lame : il l'emporte, il ne la frôle pas
      const a = me.sword, b = him.sword, z = Math.min(a.t[2] - 0.12, b.h[2] - 0.15), q = clamp((z - b.h[2]) / (b.t[2] - b.h[2] || -1), 0, 1), r = clamp((z - a.h[2]) / (a.t[2] - a.h[2] || 1), 0, 1), u = a.at(r), c = b.at(q), y = Math.sign(u[1] - c[1]), w = Math.sign(me.vy), v = Math.abs(me.vy);
      if (y && this.dessusY && y !== this.dessusY && y === w && z > b.t[2] && v > 3 && v > 1.3 * Math.abs(me.vx) && Math.abs(u[0] - c[0]) < 0.24 && him.state === 'guard' && me.state === 'guard' && !him.bat && him.sous <= 0 && !this.folle && !this.over && !this.calm && !this.aBattre && this.time - this.fer1 > 0.1) { this.aBattre = [0.15 * (Math.sign(c[0] - u[0]) || 1), w, clamp(v / 12, 0.15, 1)]; this.fer1 = this.time; if (this.time - this.rang > 0.12) this.sonne1(4); }
      this.dessusY = y;
    }
 if (this.prise || this.folle || this.over || !this.secours || him.state !== 'lunge' || him.vide || him.lu || me.state !== 'guard' || this.dessous || this.pointe > this.allonge || this.derobe1 || him.tours > 0 && this.elance && him.t < him.dur * this.tard) { this.coupait = true; return; }
    const v = Math.hypot(me.vx, me.vy), x = this.coupe, net = x && !this.coupait; this.coupait = x; if (!net || v < this.accroche) return;
    this.prise = { o: [me.vx / v, me.vy / v], f: clamp(v / 10, 0.3, 1) }; this.sauve1(); him.lu = true; this.lecon.pare = false; this.emit('rompt', { line: him.line });
  }
  /** À partir de quelle vitesse, et de quelle distance, un geste qui coupe sa lame à l'écran la prend. */
  get accroche() { return 3; }
  get allonge() { return 0.75; }
  get frole() { const { me, him } = this, [s, t] = closest(me.sword.h, me.sword.t, him.sword.h, him.sword.t), a = me.sword.at(s), b = him.sword.at(t); return s > 0.25 ? len(sub(a, b)) : 9; }
  steel(dt, next) { this.dtS = dt; super.steel(dt, next); }
  why(x) {
    const { me, him } = x, r = this.reason, [ox, oy] = this.him.o, ou = `${oy > 0.4 ? 'en haut ' : oy < -0.4 ? 'en bas ' : ''}à ${ox > 0 ? 'droite' : 'gauche'}`;
    if (r === 'sortie') return 'Tu es sorti de la piste.'; if (me && him) return 'Vous vous êtes touchés en même temps.'; if (me) return '';
    if (r === 'bat') return 'Il a chassé ta lame. Retire-la quand il arme son geste.'; if (this.su > 0.7) return 'Toujours le même geste : il t’a lu. Surprends-le.'; if (r === 'referme') return this.him.sait0 ? 'Ta riposte était attendue de ce côté. Varie.' : 'Il avait refermé ce côté. Riposte plus vite, ou là où sa lame n’est pas.'; if (r === 'pare') return `Il a dévié ta lame, puis riposté ${ou}.`; if (r === 'suivi') return 'Deux reculs de suite : il t’a suivi.';
    if (this.him.lu) return 'Ta lame l’a touché, sans l’écarter assez : pousse plus fort.'; if (this.him.deux) return `Tu l’attendais trop tôt : il est passé ${ou}. Un bond arrière l’esquive aussi.`;
    const { x: mx, y: my } = this.me, moi = Math.hypot(mx, my) < 0.34 ? 'au milieu' : `${my > 0.4 ? 'en haut ' : my < -0.4 ? 'en bas ' : ''}${mx > 0.3 ? 'à droite' : mx < -0.3 ? 'à gauche' : ''}`.trim() || 'au milieu'; return moi === ou ? `Sa pointe arrivait ${ou}, ta lame est partie trop tard.` : `Sa pointe arrivait ${ou}, ta lame était ${moi}.`;
  }
}
