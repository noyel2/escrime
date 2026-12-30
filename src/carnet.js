// Le carnet des essais. Il note le pouce, les deux lames et l'issue de chaque échange, pour comprendre ce qui coince.
// Rien ne sort du jeu : la page le range dans sa propre base, que seul son propriétaire peut lire. Sans base, il attend dans l'appareil.
const CLE = 'touche-carnet', PAS = 0.05, MAX = 3600, ETATS = { guard: 'g', prep: 'p', lunge: 'f', parried: 'c', recover: 'r', dash: 'd' };
const garde = { lire() { try { return JSON.parse(localStorage.getItem(CLE)) || []; } catch { return []; } }, poser(l) { try { l.length ? localStorage.setItem(CLE, JSON.stringify(l)) : localStorage.removeItem(CLE); } catch { /* stockage refusé */ } } };
const c = (v) => Math.round((v || 0) * 100), TUS = new Set(['scrape', 'temps', 'clash']);

export class Carnet {
  constructor() { this.m = null; this.base = null; }
  /** La base de la page, demandée une seule fois ; `null` partout ailleurs que chez son propriétaire. */
  async ouvre() { return this.base ||= (async () => { try { return await globalThis.claude?.use?.('db') || null; } catch { return null; } })(); }
  debut(piste, foe) { this.fin(null, false); this.m = { v: 1, piste, foe, le: new Date().toISOString(), ecran: [innerWidth, innerHeight], t: 0, reste: 0, lignes: [], faits: [] }; this.ouvre(); }
  fait(k, ...x) { const { m } = this; if (m && !TUS.has(k) && m.faits.length < 900) m.faits.push([c(m.t), k, ...x]); }
  /** Une ligne tous les vingtièmes : temps, doigt (ou rien), lame voulue, lame réelle, marche, états, ligne de son attaque, écart, cours du temps. */
  image(dt, d, doigt) {
    const { m } = this; if (!m) return; m.t += dt; if ((m.reste -= dt) > 0 || m.lignes.length >= MAX) return; m.reste = PAS; const { me, him, input: i } = d;
    m.lignes.push([c(m.t), doigt ? Math.round(doigt[0]) : '', doigt ? Math.round(doigt[1]) : '', c(i.x), c(i.y), c(i.walk), c(me.sword.t[0]), c(me.sword.t[1]), c(him.sword.t[0]), c(him.sword.t[1]), (ETATS[me.state] || '?') + (ETATS[him.state] || '?') + (him.lu ? 'b' : '') + (him.vide ? 'v' : ''), c(him.o?.[0]), c(him.o?.[1]), c(d.gap), c(d.cours)].join(','));
  }
  /** Le rapport à copier : une ligne par attaque, assez court pour tenir dans un message. */
  static texte(m, score, tout = false) {
    const L = m.lignes.map((l) => l.split(',')), sec = (t) => (t / 100).toFixed(1), n = (v) => +v || 0;
    const cote = (x, y) => (Math.hypot(x, y) < 25 ? 'centre' : [y > 38 ? 'haut' : y < -38 ? 'bas' : '', x > 38 ? 'droite' : x < -38 ? 'gauche' : ''].filter(Boolean).join('-') || 'centre'), vers = (l) => `${cote(n(l[3]), n(l[4]))}(${l[3]},${l[4]})`;
    const entre = (a, b) => L.filter((l) => n(l[0]) >= a && n(l[0]) <= b), out = [`TOUCHÉ, rapport d'essai v1 | ${m.piste} contre ${m.foe} | ${score.join('-')} | ${Math.round(m.t)} s | écran ${m.ecran.join('x')}`], F = m.faits; let moi = 0, lui = 0;
    F.forEach(([t, k, ...x], i) => {
      if (k === 'foeLunge') {
        const j = F.findIndex((f, q) => q > i && ['parade', 'touch', 'foeShort', 'foeLunge'].includes(f[1])), f = F[j], b = f ? f[0] : t + 120, seg = entre(t - 30, b); if (!seg.length) return; const fin = seg.at(-1), deb = seg[0], lignes = [...new Set(seg.map((l) => cote(n(l[11]), n(l[12]))))].join('>');
        const issue = !f ? '?' : f[1] === 'parade' ? 'PARÉ' : f[1] === 'foeShort' ? 'ESQUIVÉ' : f[1] === 'touch' && f[3] ? 'TOUCHÉ PAR LUI' : 'autre', o = [n(fin[11]), n(fin[12])], bon = seg.find((l) => { const h = Math.hypot(n(l[3]), n(l[4])); return h > 34 && (n(l[3]) * o[0] + n(l[4]) * o[1]) / h > 30; });
        const pas = Math.max(1, Math.floor(seg.length / 4)), chemin = seg.filter((_, q) => q % pas === 0).slice(0, 5).map(vers), entreF = F.slice(i + 1, j < 0 ? i + 1 : j).map((f) => f[1]).filter((q) => ['tape', 'coup-sec', 'double', 'esquive', 'rompt', 'derobe'].includes(q));
        out.push(`${sec(t)}s il attaque ${lignes} | pouce ${deb[1] === '' && fin[1] === '' ? 'levé' : 'posé'} ${chemin.join(' ')} fin ${vers(fin)} | bon côté ${bon ? 'à ' + sec(n(bon[0]) - t) + 's' : 'jamais'} | lames : ${f?.[1] === 'touch' && f[5] !== undefined ? ['rien', 'frôlées', 'vrai coup'][f[5]] : seg.some((l) => n(l[0]) >= t && l[10].includes('b')) ? 'prise' : 'rien'}${deb[10][0] === 'c' ? ' | il venait de me parer' : ''} | écart ${sec(n(deb[13]))}>${sec(n(fin[13]))}m${entreF.length ? ' | ' + entreF.join(',') : ''} | ${issue}`);
      } else if (k === 'lunge') {
        const f = F.slice(i + 1).find((f) => ['touch', 'parried', 'missed', 'lunge'].includes(f[1])), l = entre(t - 6, t + 6)[0]; out.push(`${sec(t)}s j'attaque ${l ? vers(l) + ' écart ' + sec(n(l[13])) + 'm lui ' + l[10][1] : ''} | ${!f ? '?' : f[1] === 'touch' ? (f[2] ? 'JE TOUCHE' : 'touché par lui') : f[1] === 'parried' ? 'il pare' : f[1] === 'missed' ? 'raté ' + (f[2] || '') : 'enchaîné'}`);
      } else if (k === 'touch') { moi += x[0]; lui += x[1]; out.push(`-- ${sec(t)}s point ${x[0] && x[1] ? 'double' : x[0] ? 'moi' : 'lui'} ${x[2] || ''} (${moi}-${lui})`); }
      else if (['ecarte', 'derobe', 'arme', 'coup-sec', 'esquive'].includes(k)) out.push(`${sec(t)}s ${{ ecarte: 'je chasse sa lame', derobe: 'il passe dessous', arme: 'il veut chasser ma lame', 'coup-sec': 'je bondis en arrière', esquive: 'double tape en bas' }[k]}`);
    });
    const g = L.filter((l) => l[10].startsWith('gg')), part = (f) => Math.round(g.filter(f).length / (g.length || 1) * 100); out.push(`en garde : écart moyen ${(g.reduce((a, l) => a + n(l[13]), 0) / (g.length || 1) / 100).toFixed(2)}m, j'avance ${part((l) => n(l[5]) > 5)}%, je recule ${part((l) => n(l[5]) < -5)}%, doigt levé ${part((l) => l[1] === '')}%`);
    if (!tout && out.length > 90) out.splice(60, out.length - 90, '...'); return out.join('\n');
  }
  /** Le même match en quelques lignes : ce qu'il a paré, comment il a marqué, et chaque touche reçue. */
  static resume(m, score) {
    const L = Carnet.texte(m, score, true).split('\n'), F = m.faits, n = (re) => L.filter((l) => re.test(l)).length, att = L.filter((l) => l.includes(' il attaque ')), S = {};
    for (const l of att) { const c = l.match(/il attaque (\S+)/)[1].split('>').at(-1), q = S[c] ||= [0, 0]; q[1]++; if (/PARÉ$|ESQUIVÉ$/.test(l)) q[0]++; }
    const apres = F.filter((f) => f[1] === 'touch' && f[2] && F.some((g) => g[1] === 'rompt' && f[0] > g[0] && f[0] - g[0] < 130)).length;
    return [`   il attaque ${att.length} fois : paré ${n(/ il attaque .*PARÉ$/)}, esquivé ${n(/ESQUIVÉ$/)}, touché ${n(/TOUCHÉ PAR LUI$/)} | arrêtées par côté : ${Object.entries(S).map(([c, q]) => `${c} ${q.join('/')}`).join(', ') || 'aucune'}`,
      `   j'attaque ${n(/ j'attaque /)} fois : touche ${n(/JE TOUCHE$/)}, il pare ${n(/ j'attaque .*il pare$/)}, raté ${n(/ j'attaque .*raté/)} | points juste après une parade : ${apres} | tapes ${F.filter((f) => f[1] === 'tape').length} | doubles tapes en bas ${F.filter((f) => f[1] === 'esquive').length}`,
      '   ' + L.at(-1), ...att.filter((l) => /TOUCHÉ PAR LUI$/.test(l)).map((l) => '   touche reçue : ' + l.replace(/ \| TOUCHÉ PAR LUI$/, ''))].join('\n');
  }
  /** Le match est fini, ou quitté. Rend vrai si le rapport est bien rangé dans la base. */
  async fin(score, fini = true) {
    const { m } = this; this.m = null; this.dure = m?.t || 0; if (m && score) { try { this.rapport = Carnet.texte(m, score); this.court = Carnet.resume(m, score); } catch { this.rapport ||= ''; this.court = ''; } } if (m && m.t > 3) { const { t, reste, lignes, faits, ...tete } = m; garde.poser([...garde.lire(), { ...tete, dure: Math.round(t), fini, score: score || null, faits: JSON.stringify(faits), lignes: lignes.join(';') }].slice(-4)); }
    return this.envoie();
  }
  async envoie() {
    if (this.cours) return this.cours;
    return this.cours = (async () => { const db = await this.ouvre(); if (!db) return false; let l = garde.lire(); try { while (l.length) { const r = l[0]; await db.doc('matchs/m' + r.le.replace(/\D/g, '')).set(r); l = garde.lire().filter((x) => x.le !== r.le); garde.poser(l); } return true; } catch { return false; } })().finally(() => { this.cours = null; });
  }
}
