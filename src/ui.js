// Les menus : jouer, boutique, escrimeur, classement. Ton escrimeur reste à l'écran et porte tout de suite ce que tu regardes.
import { BOTTES } from './duel.js';
import { CAST, castOf, main } from './foes.js';
import { RAYONS, COIFFES, QUALITES, CORPS, PEAUX, CHEVEUX, TEINTES, COULEURS, item, lookOf } from './gear.js';
import { BOSS, bossOf } from './boss.js';
import { UNIVERS } from './univers.js';
import { fencer, blason, medaille, MEDAILLES, TOURS, BLASONS, placeOf, SECRET } from './career.js';
import { HALLS } from './halls.js';
import { PISTES } from './pistes.js';
import { BETA, FINALE } from './beta.js';

const $ = (s) => document.querySelector(s), esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const nb = (t) => t.replace(/ ([?!:»])/g, '\u00a0$1').replace('« ', '«\u00a0');
const ord = (n) => (n === 1 ? '1<sup>er</sup>' : `${n}<sup>e</sup>`), num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const svg = (d, k = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${k}>${d}</svg>`, line = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
const ECU = svg('<circle cx="12" cy="12" r="10" fill="#e9b949"/><circle cx="12" cy="12" r="7.600" fill="none" stroke="#a87418" stroke-width="1.500"/><path d="M8.500 8h7v4.200c0 2.300-1.600 3.700-3.500 4.600-1.900-.9-3.500-2.300-3.500-4.600z" fill="#a87418"/>', 'class="ecu"');
const PIC = {
  boutique: svg('<path d="M5 8h14l1 12H4z"/><path d="M9 8V6.500a3 3 0 0 1 6 0V8"/>', line), escrimeur: svg('<path d="M6 10a6 6.500 0 0 1 12 0v3.500a6 6 0 0 1-12 0z"/><path d="M6.300 9.500h11.400M6.100 13.500h11.800M12 4v15.500M9 4.400v14.500M15 4.400v14.500"/>', line),
  jouer: svg('<path d="M4 20 19 4M20 20 5 4M4.500 15.500l4 4M19.500 15.500l-4 4"/>', line), classement: svg('<path d="M9 20V5h6v15M3 20v-9h6M15 13h6v7M2 20h20"/>', line), cadenas: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', line),
};
/** Les articles sont photographiés d'avance, tous sur une planche : la boutique s'ouvre d'un coup. */
const vignette = (r, id) => { const y = Object.keys(RAYONS).filter((q) => q !== 'couleur').indexOf(r), x = RAYONS[r].findIndex((q) => q.id === id); return `background-position:${x / 39 * 100}% ${y / 3 * 100}%`; };
const qui = (id) => castOf(id) || bossOf(id), lieu = (id) => (HALLS[id] || UNIVERS[id]).n, etoiles = (n) => `<span class="etoiles" aria-label="Difficulté ${n} sur 6">${'★'.repeat(n)}<i>${'★'.repeat(6 - n)}</i></span>`;
/** Les affiches des Légendes, elles aussi photographiées d'avance : elles s'affichent d'un coup, le monde arrive derrière. */
const affiche = (id) => `background-position:${bossOf(id).vignette / (BOSS.length - 1) * 100}% 0`;
/** Ce qu'une légende te laisse en partant. */
const prixDe = (id) => Object.values(RAYONS).flat().filter((y) => y.won === id).at(-1).n;
export const ecus = (n) => `<span class="or">${num(n)}${ECU}</span>`;
export const ecusson = (niv) => { const [, c] = blason(niv); return `<svg viewBox="0 0 32 36" class="blason" aria-hidden="true"><path d="M3 3h26v15c0 8-6 12.500-13 15.500C9 30.500 3 26 3 18z" fill="${c}" stroke="#ffffffb0" stroke-width="2"/><text x="16" y="21.500" text-anchor="middle" font-size="14.500" font-weight="800" fill="#12141b">${niv}</text></svg>`; };

/** h : { career, tap, view(nom), hero(tenue d'essai ou null), foe(tireur ou null), hall(id), assaut(), rapide(choix), soon(tenues) } */
// Tous les textes possibles, empilés et invisibles sauf un : le cadre a la taille du plus long et ne bouge jamais
const pile = (cl, vu, tous) => `<div class="pile"><div class="${cl}">${vu}</div>${tous.filter((x) => x !== vu).map((x) => `<div class="${cl}" aria-hidden="true">${x}</div>`).join('')}</div>`;
export function hub(h) {
  const k = h.career, S = { top: 0.5, droite: 0.4, tab: 'jouer', page: BETA ? 'beta' : 'accueil', rayon: 'epees', vu: null, volet: 'qualites', liste: 'monde', vise: null, duel: { moi: 'moi', lui: 'gaston', salle: 'arene' }, leg: null }, c = () => k.c;
  const panel = $('#panel'), nav = $('#tabs');
  nav.innerHTML = ['jouer', 'boutique', 'escrimeur', 'classement'].map((t) => `<button data-a="tab:${t}">${PIC[t]}<span>${{ jouer: 'Jouer', boutique: 'Boutique', escrimeur: 'Escrimeur', classement: 'Classement' }[t]}</span></button>`).join('');
  const seg = (a, l, on) => `<div class="seg" role="tablist">${l.map(([id, n]) => `<button role="tab" aria-selected="${id === on}" data-a="${a}:${id}">${n}</button>`).join('')}</div>`;
  const back = (t, s = '') => `<header class="tete"><button data-a="accueil" aria-label="Retour">‹</button><div><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}</div></header>`;

  const chez = () => h.hall(k.cup ? k.cup.salle : 'club');
  const PAGES = {
    accueil() {
      const u = k.cup, r = k.rang, o = k.objectif, b = c().bilan;
      h.view('corps'); h.hero(null); chez();
      return `${b ? `<button class="bilan" data-a="bilan"><b>Saison ${b.sais} terminée</b><span>${ord(b.rang)} mondial${b.titres ? `, ${b.titres} titre${b.titres > 1 ? 's' : ''}` : ''}</span></button>` : ''}
        <div class="rang"><b>${ord(r)}</b><span>mondial${o ? `<small>Objectif : ${o.r === 1 ? 'numéro un' : 'top ' + o.r}<i>+</i>${ecus(o.or)}</small>` : ''}</span></div>
        <button class="big carte" data-a="${u ? 'tableau' : 'semaine'}"><b>Carrière</b><span>${u ? `${esc(u.n)} · ${u.tour}` : `Saison ${c().sais}, semaine ${c().sem + 1} sur 8`}</span></button>
        <button class="big essais" data-a="essais"><b>Essais</b><span>${PISTES.length} façons de se battre, à comparer</span></button>
        <div class="deux"><button class="big legendes" data-a="legendes"><b>Légendes</b><span>${k.vaincues} sur ${BOSS.length}</span></button><button class="big sombre" data-a="rapide"><b>Partie rapide</b><span>Qui tu veux, où tu veux</span></button></div><div class="reglages"><button class="aide" role="switch" aria-checked="${h.aide()}" data-a="aide"><span>Gestes montrés</span><i></i></button><button class="aide" role="switch" aria-checked="${h.son()}" data-a="son"><span>Son</span><i></i></button></div>`;
    },
    semaine() {
      h.view('corps'); h.hero(null);
      return `${back('Semaine ' + (c().sem + 1), 'Choisis ton tournoi')}<div class="liste">${k.semaine.map((q) => `<button class="tournoi c${q.k}" data-a="entrer:${q.i}" ${q.ok ? '' : 'disabled'}><i>${q.cat.n}</i><b>${esc(q.n)}</b><span>${q.ok ? `${HALLS[q.salle].n}` : `${PIC.cadenas} Réservé au top ${q.cat.rang}`}</span><em>${ecus(q.cat.coupe)}<small>${num(q.cat.pts)} pts</small></em></button>`).join('')}</div>`;
    },
    tableau() {
      const u = k.cup; if (!u) return PAGES.semaine(); const f = fencer(u.foe); h.view('foe'); h.foe(f); h.hall(u.salle);
      const nom = (id) => (id === 'moi' ? '<b>Toi</b>' : id ? esc(fencer(id).name) : ''), cell = (id, out) => `<li class="${id === 'moi' ? 'moi' : ''}${id && out ? ' out' : ''}">${nom(id)}</li>`;
      const d = u.win[0], e = u.win[1], tab = `<div class="tableau" aria-hidden="true"><ol>${u.tab.map((id) => cell(id, d.length && !d.includes(id))).join('')}</ol><ol>${[0, 1, 2, 3].map((i) => cell(d[i], e.length && !e.includes(d[i]))).join('')}</ol><ol>${[0, 1].map((i) => cell(e[i])).join('')}</ol></div>`;
      return `${back(esc(u.n), u.tour)}<div class="face"><b>${esc(f.name)}</b><span>${ord(f.rank)} · ${f.land}${c().rival === u.foe ? ' · <em>Revanche</em>' : ''}</span><p>${main(f) ? `<strong>${main(f)}.</strong> ` : ''}${nb(f.style)}. ${nb(f.tip)}</p></div>${tab}
        <p class="defi">Défi : ${u.defiTxt} ${ecus(Math.round(u.cat.or * 0.6))}</p><button class="big" data-a="assaut" id="go">En garde</button>`;
    },
    legendes() {
      const f = bossOf(S.leg ||= (BOSS.find((x) => !c().legendes[x.id] && k.ouverte(x.id)) || BOSS[0]).id), ok = k.ouverte(f.id), i = BOSS.indexOf(f), dit = (x) => `<b>${esc(x.name)}</b>${etoiles(x.etoiles)}<p><strong>${nb(x.don)}.${main(x) ? ` ${main(x)}.` : ''}</strong> ${nb(x.tip)}</p>`, prix = (x) => { const v = c().legendes[x.id] || 0; return `${v ? `Vaincue ${v} fois` : `À gagner : ${prixDe(x.id)}`} ${ecus(v ? 24 + 14 * x.etoiles : 160 * x.etoiles)}`; }; h.view('foe'); h.foe(f); h.hall(f.monde); h.approche([BOSS[(i + 1) % BOSS.length]]);
      return `${back('Légendes', `${k.vaincues} sur ${BOSS.length} vaincues`)}<div class="rail affiches">${BOSS.map((x) => `<button class="affiche" aria-pressed="${x === f}" aria-label="${esc(x.name)}" data-a="legende:${x.id}"><i style="${affiche(x.id)}" class="${k.ouverte(x.id) ? '' : 'cache'}"></i>${c().legendes[x.id] ? '<u>✓</u>' : k.ouverte(x.id) ? '' : `<u class="clos">${PIC.cadenas}</u>`}<b>${x.court || x.name}</b></button>`).join('')}</div>
        ${pile('face', dit(f), BOSS.map(dit))}${pile('defi', prix(f), BOSS.map(prix))}
        <button class="big" data-a="defier" id="go" ${ok ? '' : 'disabled'}>${ok ? 'Défier' : `${PIC.cadenas} Bats ${SECRET} légendes`}</button>`;
    },
    // Le bêta test : les quatre classiques, la légende au choix, et le rapport
    beta() {
      const b = h.beta, r = b.rang, fin = r >= 4, id = fin ? b.leg : b.e[r], l = b.l.length, nom = (x) => qui(x).court || qui(x).name; h.hero(null); h.view('foe'); h.foe(qui(id)); h.hall(fin ? qui(id).monde : 'club');
      const fait = (x) => { const q = b.bilan(x); return q && `<em class="${q.s[0] > q.s[1] ? 'oui' : 'non'}">${q.s[0] > q.s[1] ? 'Gagné' : 'Perdu'} ${q.s.join(' – ')}</em>`; };
      return `<header class="tete beta"><div><h2>Bêta test</h2><p>${b.fini ? 'Terminé, merci ! Copie ton rapport et envoie-le.' : fin ? 'Dernier combat : choisis ta légende' : 'Quatre adversaires, puis une légende au choix'}</p></div></header>
        <div class="echelle">${b.e.map((x, j) => `<button data-a="affronter:${x}" ${b.ouvert(j) ? '' : 'disabled'} class="${j === r ? 'la' : ''}"><i>${j + 1}</i><span><b>${esc(qui(x).name)}</b><small>${b.niveau(x)}</small></span>${fait(x) || `<em>${b.ouvert(j) ? 'À jouer' : PIC.cadenas}</em>`}</button>`).join('')}</div>
        <div class="trois">${FINALE.map((x) => `<button data-a="choisir:${x}" ${fin ? '' : 'disabled'} aria-pressed="${fin && x === id}"><i style="${affiche(x)}"></i><b>${nom(x)}</b>${fait(x) || `<em>${fin ? 'Légende' : PIC.cadenas}</em>`}</button>`).join('')}</div>
        <button class="big${b.fini ? ' sombre' : ''}" data-a="affronter:${id}">${!l ? 'Commencer' : `${b.bilan(id) ? 'Rejouer' : 'Affronter'} ${nom(id)}`}</button>
        ${l ? `<button class="${b.fini ? 'big' : 'plain'}" data-a="rapport">Copier le rapport (${l} match${l > 1 ? 's' : ''})</button>` : ''}
        <div class="reglages"><button class="aide" role="switch" aria-checked="${h.son()}" data-a="son"><span>Son</span><i></i></button>${l ? `<button class="aide" data-a="effacer">Tout recommencer</button>` : ''}</div>`;
    },
    essais() {
      const r = h.rivalEssai(); h.view('foe'); h.foe(qui(r)); h.hall('club');
      return `${back('Essais', `Choisis ton adversaire, puis ta façon de jouer`)}<div class="trio">${[['gaston', 'Facile'], ['antonin', 'Costaud'], ['anselme', 'Fort'], ['corbeau', 'Très fort']].map(([id, n]) => `<button aria-pressed="${id === r}" data-a="contre:${id}"><b>${n}</b><span>${qui(id).court || qui(id).name}</span></button>`).join('')}</div><div class="liste">${PISTES.map((p, i) => `<button class="tournoi essai" data-a="essai:${i}"><b>${i + 1}. ${p.n}</b><span>${nb(p.s)}</span></button>`).join('')}</div>`;
    },
    rapide() {
      const d = S.duel, moi = d.moi === 'moi' ? null : qui(d.moi), f = qui(d.lui); h.hall(d.salle); if (S.vise === 'moi') { h.view('corps'); h.hero(moi ? moi.look : null); } else { h.view('foe'); h.foe(f); }
      const pas = (id, t, v, s) => `<div class="pas"><small>${t}</small><button data-a="pas:${id}:-1" aria-label="${t} : précédent">‹</button><b>${v}<i>${s}</i></b><button data-a="pas:${id}:1" aria-label="${t} : suivant">›</button></div>`;
      return `${back('Partie rapide')}${pas('lui', 'Contre', f.name, nb(f.style) + (main(f) ? ` · ${main(f).toLowerCase()}` : ''))}${pas('moi', 'Avec', moi ? moi.name : 'Toi', moi ? nb(moi.style) : 'Ton escrimeur')}${pas('salle', 'Salle', lieu(d.salle), '')}<button class="big" data-a="lancer" id="go">En garde</button>`;
    },
    boutique() {
      chez();
      const r = S.rayon, l = RAYONS[r], onglets = seg('rayon', [['epees', 'Épées'], ['tenues', 'Tenues'], ['masques', 'Masques'], ['coiffes', 'Coiffes'], ['couleur', 'Couleur']], r); h.view(r === 'epees' ? 'epee' : r === 'masques' ? 'masque' : r === 'coiffes' ? 'coiffe' : 'corps');
      if (r === 'couleur') { h.hero(null); return `${onglets}<div class="teintes">${COULEURS.map(([n, a], i) => `<button aria-label="${n}" aria-pressed="${c().eq.couleur === i}" data-a="couleur:${i}" style="--c:${a}"></button>`).join('')}</div><p class="note">${COULEURS[c().eq.couleur][0]}</p>`; }
      const x = item(r, S.vu ?? c().eq[r]), a = c().own[r].includes(x.id), on = c().eq[r] === x.id; h.hero({ [r]: x.id });
      const effet = r === 'epees' ? Object.entries(x.q).map(([q, n]) => `<span>${QUALITES.find(([i]) => i === q)[1]} +${n}</span>`).join('') || 'Sobre et franche' : x.b ? `Le public adore : <span>gains +${x.b} %</span>` : 'Simple et juste';
      return `${onglets}<div class="rail">${l.map((y) => `<button class="objet" aria-pressed="${y.id === x.id}" data-a="voir:${y.id}"><i class="vig" style="${vignette(r, y.id)}"></i><b>${nb(y.n)}</b>${c().eq[r] === y.id ? '<i>Équipé</i>' : c().own[r].includes(y.id) ? '<i>À toi</i>' : y.won ? `<i>${PIC.cadenas}</i>` : ecus(y.p)}</button>`).join('')}</div>
        <p class="note">${effet}</p><button class="big" data-a="${a ? 'porter' : 'acheter'}:${x.id}" ${on || (!a && (x.won || c().or < x.p)) ? 'disabled' : ''}>${on ? 'Équipé' : a ? 'Équiper' : x.won ? x.how : c().or < x.p ? `Il te manque ${num(x.p - c().or)} écus` : `Acheter ${ecus(x.p)}`}</button>`;
    },
    escrimeur() {
      chez();
      const v = S.volet, t = seg('volet', [['qualites', 'Qualités'], ['bottes', 'Bottes'], ['allure', 'Allure']], v); h.hero(null); h.view(v === 'allure' ? 'corps' : 'buste');
      if (v === 'qualites') { const q = k.qualites; return `${t}<div class="niv">${ecusson(c().niv)}<div><b>${blason(c().niv)[0]}</b><i class="jauge"><u style="width:${k.part * 100}%"></u></i></div>${c().pts ? `<strong>${c().pts} point${c().pts > 1 ? 's' : ''}</strong>` : ''}</div>
        ${QUALITES.map(([id, n, d]) => { const m = c().q[id] || 0, e = q[id] - m; return `<div class="qual"><div><b>${n}</b><small>${d}</small><i class="crans">${Array.from({ length: 10 }, (_, i) => `<u class="${i < m ? 'on' : i < m + e ? 'or' : ''}"></u>`).join('')}</i></div><button data-a="plus:${id}" aria-label="Améliorer ${n}" ${c().pts && m < 10 ? '' : 'disabled'}>+</button></div>`; }).join('')}
        <button class="big sombre" data-a="lecon" ${c().or < k.prixLecon ? 'disabled' : ''}>Prendre une leçon ${ecus(k.prixLecon)}</button>`; }
      if (v === 'bottes') return `${t}<p class="note">Touche de toutes les façons : bronze, argent, or.</p><div class="bottes">${Object.entries(BOTTES).map(([id, n]) => { const x = c().bottes[id] || 0, m = medaille(x); return `<div class="m${m}"><i></i><b>${n}</b><small>${m < 3 ? `${x}/${MEDAILLES[m]}` : 'Maîtrisée'}</small></div>`; }).join('')}</div>`;
      const puce = (a, l, on) => `<div class="puces">${l.map(([id, n]) => `<button aria-pressed="${String(id) === String(on)}" data-a="${a}:${id}">${n}</button>`).join('')}</div>`, ronds = (a, l, on) => `<div class="teintes petit">${l.map((x, i) => `<button aria-label="Teinte ${i + 1}" aria-pressed="${on === i}" data-a="${a}:${i}" style="--c:${x}"></button>`).join('')}</div>`;
      return `${t}<label class="nom"><span>Nom</span><input id="nom" maxlength="12" autocomplete="off" placeholder="Toi" value="${esc(c().nom)}"></label>${puce('corps', CORPS.map((b, i) => [i, b.n]), c().corps)}${ronds('peau', PEAUX, c().peau)}${puce('coiffe', CHEVEUX.map(([n, i]) => [i, n]), c().coiffe)}${ronds('teinte', TEINTES, c().teinte)}`;
    },
    classement() {
      chez();
      const t = seg('liste', [['monde', 'Monde'], ['palmares', 'Palmarès']], S.liste);
      if (S.liste === 'palmares') { h.view('corps'); h.hero(null); const p = c().palmares, b = CAST.filter((f) => c().battus[f.id]); return `${t}<div class="chiffres"><span><b>${c().stats.v}</b>victoires</span><span><b>${p.length}</b>titres</span><span><b>${ord(c().best)}</b>meilleur rang</span></div>${p.length ? `<div class="liste">${p.slice(0, 40).map(([q, n, s]) => `<div class="titre c${q}"><i></i><b>${esc(n)}</b><small>Saison ${s}</small></div>`).join('')}</div>` : '<p class="note">Tes titres s’afficheront ici.</p>'}<p class="note">Têtes connues battues : ${b.length} sur ${CAST.length}. Tu peux les jouer en partie rapide.</p>`; }
      const l = k.table(), f = S.vise && S.vise !== 'moi' ? fencer(S.vise) : null; if (f) { h.view('foe'); h.foe(f); } else { h.view('corps'); h.hero(null); }
      return `${t}<div class="monde">${l.map((x, i) => { const q = x.id === 'moi' ? null : fencer(x.id); return `<button data-a="viser:${x.id}" class="${q ? '' : 'moi'}${castOf(x.id) ? ' star' : ''}" aria-pressed="${(S.vise || 'moi') === x.id}"><i>${i + 1}</i><b>${q ? esc(q.name) : esc(c().nom || 'Toi')}</b><small>${q ? q.land : 'FRA'}</small><span>${num(x.p)}</span></button>`; }).join('')}</div>`;
    },
  };
  function draw(keep) {
    const y = keep ? [panel.scrollTop, $('.rail')?.scrollLeft, $('.monde')?.scrollTop] : null, p = S.tab === 'jouer' ? S.page : S.tab;
    panel.innerHTML = PAGES[p](); panel.dataset.p = p; $('#menu').dataset.p = p; for (const b of nav.children) b.setAttribute('aria-current', b.dataset.a === 'tab:' + S.tab);
    $('#niv').innerHTML = `${ecusson(c().niv)}`; $('#or').innerHTML = ecus(c().or); nav.children[2].classList.toggle('neuf', c().pts > 0);
    { const q = panel.getBoundingClientRect(); S.top = q.top / innerHeight; S.droite = q.right / innerWidth; }
    if (y) { panel.scrollTop = y[0]; if ($('.rail')) $('.rail').scrollLeft = y[1] || 0; if ($('.monde')) $('.monde').scrollTop = y[2] || 0; } else panel.scrollTop = 0;
    if (!keep) { const on = panel.querySelector('.rail [aria-pressed=true]'); if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.clientWidth / 2 + on.clientWidth / 2; const me = panel.querySelector('.monde .moi'); if (me) me.parentNode.scrollTop = me.offsetTop - me.parentNode.clientHeight / 2; }
  }
  const go = (o) => { Object.assign(S, o); draw(); };
  const ACT = {
    affronter: (id) => h.affronter(id), rapport: () => h.copier(), choisir: (id) => { h.beta.choisit(id); draw(true); }, effacer: () => { const b = panel.querySelector('[data-a=effacer]'); if (b.dataset.sur) { h.beta.efface(); draw(); } else { b.dataset.sur = 1; b.textContent = 'Effacer mes matchs ?'; } },
    tab: (t) => go({ tab: t, page: 'accueil', vu: null, vise: null }), accueil: () => go({ page: 'accueil' }), semaine: () => go({ page: 'semaine' }), essais: () => go({ page: 'essais' }), essai: (i) => h.essai(i), contre: (id) => { h.choixEssai(id); draw(true); }, tableau: () => go({ page: 'tableau' }), rapide: () => go({ page: 'rapide', vise: null }), legendes: () => go({ page: 'legendes', leg: null }), legende: (id) => { S.leg = id; draw(true); }, defier: () => h.legende(S.leg),
    entrer: (i) => { if (k.entrer(+i)) go({ page: 'tableau' }); }, assaut: () => h.assaut(), lancer: () => h.rapide(S.duel), aide: () => { h.aide(true); draw(true); }, son: () => { h.son(true); draw(true); }, bilan: () => { c().bilan = null; k.save(); draw(true); },
    pas(id, d) { const B = BOSS.filter((f) => c().legendes[f.id]), L = { lui: [...[...CAST].reverse(), ...B].map((f) => f.id), moi: ['moi', ...[...CAST].reverse().filter((f) => c().battus[f.id]).map((f) => f.id), ...B.map((f) => f.id)], salle: [...Object.keys(HALLS), ...B.map((f) => f.monde)] }[id], i = L.indexOf(S.duel[id]); S.duel[id] = L[(i + +d + L.length) % L.length]; if (id !== 'salle') S.vise = id; draw(true); },
    rayon: (r) => go({ rayon: r, vu: null }), voir: (id) => { S.vu = id; draw(true); }, porter: (id) => { k.porter(S.rayon, id); h.gain(); draw(true); }, acheter: (id) => { if (k.acheter(S.rayon, id)) h.gain(true); draw(true); },
    couleur: (i) => { c().eq.couleur = +i; k.save(); draw(true); }, volet: (v) => go({ volet: v }), liste: (v) => go({ liste: v, vise: null }), viser: (id) => { S.vise = id; draw(true); },
    plus: (q) => { if (k.progresse(q)) h.gain(); draw(true); }, lecon: () => { if (k.lecon()) h.gain(true); draw(true); }, corps: (i) => set({ corps: +i }), peau: (i) => set({ peau: +i }), coiffe: (i) => set({ coiffe: i }), teinte: (i) => set({ teinte: +i }),
  };
  const set = (o) => { Object.assign(c(), o); k.save(); draw(true); };
  $('#menu').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; h.tap(); const [a, ...x] = b.dataset.a.split(':'); ACT[a](...x); });
  panel.addEventListener('input', (e) => { if (e.target.id === 'nom') { c().nom = e.target.value.trim().slice(0, 12); k.save(); } });
  $('#niv').onclick = () => { h.tap(); go({ tab: 'escrimeur', volet: 'qualites' }); }; $('#or').onclick = () => { h.tap(); go({ tab: 'boutique', vu: null }); };
  /** Les silhouettes que tu pourrais prendre d'un doigt : à préparer d'avance. */
  const stock = () => [...CORPS.map((_, i) => lookOf({ ...c(), corps: i })), ...RAYONS.tenues.map((t) => lookOf({ ...c(), eq: { ...c().eq, tenues: t.id } }))];
  return { draw, go, S, stock, get duel() { return S.duel; } };
}

/** Ce que rapporte un assaut, posé ligne à ligne. */
export function gains(k, o) {
  const l = o.lignes.map(([t, n]) => `<li><span>${nb(t)}</span>${ecus(n)}</li>`); if (o.rapide) l.push(`<li><span>${o.won ? 'Victoire' : 'Bel effort'}</span>${ecus(o.or)}</li>`);
  for (const b of o.bottes || []) l.push(`<li><span>${BOTTES[b.id]} : ${['', 'bronze', 'argent', 'or'][b.medaille]}</span>${ecus(b.or)}</li>`);
  if (o.points !== undefined) l.push(`<li><span>Classement mondial</span><b>${o.apres < o.avant ? `${ord(o.avant)} → ${ord(o.apres)}` : ord(o.apres)}</b></li>`);
  for (const n of o.cadeaux || []) l.push(`<li class="cadeau"><span>À toi</span><b>${nb(n)}</b></li>`);
  if (o.nouveau) l.push(`<li class="cadeau"><span>Jouable en partie rapide</span><b>${qui(o.nouveau).name}</b></li>`);
  if (o.ombre) l.push(`<li class="cadeau"><span>Quelqu’un t’attend dans les Légendes</span><b>L’Ombre</b></li>`);
  return `<ul>${l.map((x, i) => x.replace('<li', `<li style="--i:${i}"`)).join('')}</ul><div class="niv">${ecusson(k.c.niv)}<div><b>${o.niveau ? 'Niveau ' + o.niveau + ' : un point de qualité' : blason(k.c.niv)[0]}</b><i class="jauge"><u style="width:${k.part * 100}%"></u></i></div></div>`;
}
