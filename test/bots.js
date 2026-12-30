// Des joueurs simulés, avec un seul pouce et des réflexes humains : ils ne voient que ce qui se voit à l'écran.
// Ceux de MASHERS ne regardent rien : ils ne doivent gagner contre personne, passé les premiers adversaires.
import { Duel, TOUCHES } from '../src/duel.js';
const R=Math.random,g=(m,s)=>Math.max(.12,m+s*Math.sqrt(-2*Math.log(1-R()))*Math.cos(6.283*R()));
const hold=(d,x)=>{d.input.hand=x;d.input.held=!!x;d.input.idle=0};
export const JOUEURS={debutant:{r:.6,s:.13,err:.2,ruse:0,every:1.1},moyen:{r:.5,s:.09,err:.1,ruse:.45,every:.8},bon:{r:.42,s:.065,err:.05,ruse:.85,every:.6},expert:{r:.35,s:.05,err:.02,ruse:1,every:.5}};
export function bout(f,j,Sorte=Duel){let t=0,todo=[],vu='',next=.6,st={n:0,par:0},d;d=new Sorte(f,(e,x)=>d&&ev(e,x));const plus=(dt,fn)=>todo.push([t+dt,fn]);
 const swipe=s=>{hold(d,s);plus(.09,()=>hold(d,0))};
 function ev(e,x){st[e]=(st[e]||0)+1;if(e==='touch'){const c=x.me&&!x.him?'+'+d.me.cle:x.him&&!x.me?'-':'=';st[c]=(st[c]||0)+1;todo=[]}
  if(j.mash||d.over)return;
  if(e==='prepare'||e==='change'){const line=x.line;todo=todo.filter(q=>q[2]);
   const ruse=e==='prepare'&&R()<j.ruse*.6&&d.rude>.6?.32:0; // le bon joueur attend que la pointe parte
   const dn=d.charge||d.dedans;if(dn&&R()<.8){const f=()=>{if(d.threat){hold(d,0);d.dash(d.sens)}else if(['prep','lunge'].includes(d.him.state)&&!d.over)plus(.05,f)};plus(g(j.r,j.s)+.1,f)}
   else plus(g(j.r,j.s)+ruse,()=>swipe(R()<j.err?-line:line))}
  }
 while(t<150){
  if(d.over){if(Math.max(...d.score)>=TOUCHES)break;if((st.w=(st.w||0)+1/60)>.6){d.enGarde();st.w=0;next=t+.6;todo=[]}}
  for(const q of todo.filter(q=>q[0]<=t)){todo.splice(todo.indexOf(q),1);q[1]()}
  if(j.mash)j.mash(d,t,st);
  else if(!d.over){
   if(d.bind?.croc){if(!st.b){st.b=1;plus(g(j.r,j.s),()=>{hold(d,-(d.bind?.s||0));plus(.2,()=>{hold(d,0);st.b=0})})}}
   const k=d.atoi;if(k!==vu){vu=k;if(k)plus(g(j.r-.04,j.s),()=>d.lunge())}
   if(!todo.length&&d.him.state==='guard'&&!d.lourd&&d.me.state==='guard'&&t>next){next=t+j.every*(.6+.8*R());
    const libre=!d.mefie('ligne'),deg=!d.mefie('degage');
    if(R()<j.ruse){ if(libre&&(d.reflexe>.45||!deg)){swipe(-d.me.gx);plus(g(.24,.05),()=>d.lunge())} else if(deg){d.lunge();plus(g(.2,.05),()=>swipe(-d.me.line))} else {swipe(-d.me.gx);plus(.22,()=>swipe(-d.me.gx));plus(g(.5,.06),()=>d.lunge())} }
    else if(R()<.5)swipe(-d.me.gx);else if(R()<.4)d.lunge()}
  }
  d.tick(1/60);t+=1/60}
 return{...st,won:d.score[0]>d.score[1],a:d.score[0],b:d.score[1],t}}
const seq=(...l)=>(d,t,s)=>{if(t<(s.nx||0))return;const[a,w]=l[s.i=((s.i??-1)+1)%l.length];s.nx=t+w;if(a==='T'){hold(d,0);d.lunge()}else if(a==='R'){hold(d,0);d.dash(-1)}else{hold(d,0);d.sens1();hold(d,a==='X'?-d.me.gx:a==='O'&&['prep','lunge'].includes(d.him.state)?d.him.line:R()<.5?1:-1)}};
export const MASHERS={tape:{mash:seq(['T',.18])},glisseTape:{mash:seq(['X',.18],['T',.25])},tapeGlisse:{mash:seq(['T',.2],['X',.5])},hasard:{mash:(d,t,s)=>{if(t<(s.nx||0))return;s.nx=t+.12+.15*R();R()<.5?(hold(d,0),d.lunge()):(hold(d,0),d.sens1(),hold(d,R()<.5?1:-1))}},balaie:{mash:seq(['X',.28],['X',.28],['T',.2])},recule:{mash:seq(['R',.5],['T',.3])}};
