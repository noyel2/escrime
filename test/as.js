// L'as : il attend, lit le bras, pare, tape quand le point s'allume. Il ne voit que l'écran, avec des réflexes humains.
import { BOSS } from '../src/boss.js'; import { BossDuel } from '../src/legende.js'; import { durcir,FOES } from '../src/foes.js'; import { tune } from '../src/gear.js';import { Duel } from '../src/duel.js';
const R=Math.random,g=(m,s)=>Math.max(.16,m+s*(R()+R()+R()-1.5)*1.1);
export const AS={as:{rt:.29,s:.07,err:.03},bon:{rt:.36,s:.1,err:.07}};
export function jeu(f,q,n,b,Sorte=BossDuel){const mise=x=>tune(x,q),d=new Sorte(Object.assign(mise(durcir(f,n)),{mise}));const st={pare:0,tap:0,vus:0,t:0,parTouche:{}};let esq=0,t=0,cle='',acte=null,rel=0,dot=0,tapAt=0,tire=0;
 const H=v=>{d.input.hand=v;d.input.held=!!v;d.input.idle=0};
 const E=d.emit;d.emit=(e,x)=>{if(e==='parade')st.pare++;E(e,x)};
 while(t<400){if(d.over){if(Math.max(...d.score)>=5)break;d.enGarde();cle='';acte=null;dot=0;H(0)}
  const h=d.him,vu=h.state==='lunge'||h.state==='prep'&&h.t>.06&&!d.flou&&!h.fake||h.state==='prep'&&h.fake&&h.t>.06,k=vu?h.line+(d.slowT>0?'s':''):'';
  // la faux tire : il sent, il pousse de l'autre côté
  if(d.bind?.croc){if(!tire)tire=t+g(b.rt,b.s);if(t>=tire)H(-d.bind.s);acte=null;rel=t+.2;d.tick(1/60);t+=1/60;continue}tire=0;
  // nouvelle information : le côté change
  if(k&&k[0]+k[1]!==cle.slice(0,2)&&String(h.line)!==cle){cle=String(h.line);acte=[t+g(b.rt,b.s),R()<b.err?-h.line:h.line]}
  if(!vu&&cle){cle='';rel=t+.12;acte=null}
  if(acte&&t>=acte[0]){if(!d.blanc)H(acte[1]);const l=acte[1];acte=null;if(l!==h.line&&vu)acte=[t+g(b.rt,b.s),h.line]}
  if(d.blanc&&d.slowT>0&&!esq)esq=t+g(b.rt,b.s)*.8;if(!d.blanc)esq=0;if(esq&&t>=esq&&d.slowT>0){H(0);d.dash(-1);acte=null}
  if(rel&&t>rel&&!vu){H(0);rel=0}
  if(d.atoi){if(!dot){dot=1;st.vus++;tapAt=t+g(b.rt,b.s)}}else dot=0;
  if(tapAt&&t>=tapAt){tapAt=0;H(0);if(d.lunge())st.tap++}
  d.tick(1/60);t+=1/60}
 return{...st,a:d.score[0],b:d.score[1],t}}
export function mesure(id,q,n,b,N,S){const f=[...BOSS,...FOES].find(x=>x.id===id),Q={oeil:q,poigne:q,doigte:q,detente:q,calme:q};let a=0,c=0,w=0,t=0,v=0;for(let i=0;i<N;i++){const r=jeu(f,Q,n,AS[b],f.boss?BossDuel:Duel);a+=r.a;c+=r.b;w+=r.a>r.b;t+=r.t;v+=r.vus}return `${Math.round(w*100/N)}% ${(a/N).toFixed(1)}-${(c/N).toFixed(1)} ${(t/N).toFixed(0)}s`}
