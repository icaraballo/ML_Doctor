import {azar,rango,es,pct,media,op,informe,sig} from './_comun.js';
/* Reseñas de mentira con reglas de verdad: un «no» da la vuelta a la siguiente opinión, aunque haya palabras en medio. */
const BUE=['limpio','amable','cómodo','rico','tranquilo','bonito'],MAL=['sucio','grosero','roto','caro','ruidoso','feo'],BUE2=['impecable','encantador','delicioso'],MAL2=['mugriento','antipático','repugnante'],
 NEG=['no','nada','tampoco'],REL=['el','hotel','muy','estaba','cuarto','desayuno','personal','era','la','verdad','que','todo','viaje','llegamos','tarde','avión'];
const VOC=[...BUE,...MAL,...BUE2,...MAL2,...NEG,...REL],ID=Object.fromEntries(VOC.map((w,i)=>[w,i]));
/** Dos opiniones del mismo lado; una de ellas, dicha al revés con un «no» delante. */
function resena(u,larga,nuevas){const w=[],rel=n=>rango(n,()=>w.push(u.elige(REL))),lado=u()<.5?1:-1,niega=u.entero(0,1),nueva=u.entero(0,1);
  rel(u.entero(0,1));for(let k=0;k<2;k++){const no=k===niega,bien=(no?-lado:lado)>0,L=nuevas&&(k===nueva)?(bien?BUE2:MAL2):bien?BUE:MAL;if(no){w.push(u.elige(NEG));rel(u.entero(0,1))}else rel(u.entero(1,2));w.push(u.elige(L))}if(larga)rel(u.entero(8,10));return{w:w.map(x=>ID[x]),t:w,y:lado>0?1:0}}
/* Un poco de cálculo de gradientes: matrices pequeñas y una cinta que se recorre al revés. */
const mat=(r,c,f=()=>0)=>({r,c,v:Float64Array.from({length:r*c},f),g:new Float64Array(r*c)});
function cinta(){const L=[];const n=(r,c,atras)=>{const m=mat(r,c);L.push(()=>atras(m));return m};return{
  por(a,b){const o=n(a.r,b.c,o=>{for(let i=0;i<a.r;i++)for(let j=0;j<b.c;j++){const g=o.g[i*b.c+j];if(g)for(let k=0;k<a.c;k++){a.g[i*a.c+k]+=g*b.v[k*b.c+j];b.g[k*b.c+j]+=g*a.v[i*a.c+k]}}});for(let i=0;i<a.r;i++)for(let k=0;k<a.c;k++){const q=a.v[i*a.c+k];if(q)for(let j=0;j<b.c;j++)o.v[i*b.c+j]+=q*b.v[k*b.c+j]}return o},
  mas(a,b){const o=n(a.r,a.c,o=>o.g.forEach((g,i)=>{a.g[i]+=g;b.g[b.r===a.r?i:i%b.c]+=g}));a.v.forEach((v,i)=>o.v[i]=v+b.v[b.r===a.r?i:i%b.c]);return o},
  tanh(a){const o=n(a.r,a.c,o=>o.g.forEach((g,i)=>a.g[i]+=g*(1-o.v[i]**2)));a.v.forEach((v,i)=>o.v[i]=Math.tanh(v));return o},
  suma(a){const o=n(1,a.c,o=>a.g.forEach((_,i)=>a.g[i]+=o.g[i%a.c]));a.v.forEach((v,i)=>o.v[i%a.c]+=v);return o},
  /** Atención: cada palabra reparte su mirada según lo que hay en cada sitio (llave) y lo lejos que está. */
  atiende(K,D){const T=K.r,o=n(T,T,o=>{for(let i=0;i<T;i++){let s=0;for(let j=0;j<T;j++)s+=o.g[i*T+j]*o.v[i*T+j];for(let j=0;j<T;j++){const g=o.v[i*T+j]*(o.g[i*T+j]-s);K.g[j]+=g;D.g[dist(i,j)]+=g}}});
    for(let i=0;i<T;i++){let m=-1e9,s=0;for(let j=0;j<T;j++)m=Math.max(m,o.v[i*T+j]=K.v[j]+D.v[dist(i,j)]);for(let j=0;j<T;j++)s+=o.v[i*T+j]=Math.exp(o.v[i*T+j]-m);for(let j=0;j<T;j++)o.v[i*T+j]/=s}return o},
  fila(a,i){const o=n(1,a.c,o=>o.g.forEach((g,j)=>a.g[i*a.c+j]+=g));for(let j=0;j<a.c;j++)o.v[j]=a.v[i*a.c+j];return o},
  junta(a,b){const c=a.c+b.c,o=n(a.r,c,o=>{for(let i=0;i<a.r;i++){for(let j=0;j<a.c;j++)a.g[i*a.c+j]+=o.g[i*c+j];for(let j=0;j<b.c;j++)b.g[i*b.c+j]+=o.g[i*c+a.c+j]}});for(let i=0;i<a.r;i++){for(let j=0;j<a.c;j++)o.v[i*c+j]=a.v[i*a.c+j];for(let j=0;j<b.c;j++)o.v[i*c+a.c+j]=b.v[i*b.c+j]}return o},
  atras(o,g){o.g[0]=g;for(let i=L.length-1;i>=0;i--)L[i]()}}}
const PASOS=260;
const dist=(i,j)=>Math.max(-4,Math.min(4,j-i))+4;
function lector(tipo,d,u){
  const H=8,al=(r,c)=>mat(r,c,()=>u.normal()*Math.sqrt(1/r)),P=tipo==='bolsa'?{W:al(d,H),b:mat(1,H),V:al(H,1),c:mat(1,1)}:tipo==='rnn'?{W:al(d,H),R:al(H,H),b:mat(1,H),V:al(H,1),c:mat(1,1)}:{K:al(d,1),D:mat(1,9),W:al(2*d,H),b:mat(1,H),V:al(H,1),c:mat(1,1)};
  const corre=(X,q=cinta())=>{let h,A;if(tipo==='bolsa')h=q.tanh(q.mas(q.por(q.suma(X),P.W),P.b));
    else if(tipo==='rnn'){h=mat(1,H);const Z=q.por(X,P.W);for(let t=0;t<X.r;t++)h=q.tanh(q.mas(q.mas(q.fila(Z,t),q.por(h,P.R)),P.b))}
    else{A=q.atiende(q.por(X,P.K),P.D);h=q.suma(q.tanh(q.mas(q.por(q.junta(X,q.por(A,X)),P.W),P.b)))}
    return{o:q.mas(q.por(h,P.V),P.c),q,A}};return{P:Object.values(P),corre};
}
export default {
  id:'cli-resenas',tipo:'cliente',titulo:'«No estaba nada sucio»: una estrella',sector:'Turismo',nivel:4,
  negocio:'Hotel Miramar',edificio:'hotel',sintoma:'quejas',
  persona:{nombre:'Clara',cargo:'directora del hotel',aspecto:{pelo:'moño'}},
  gancho:['«No estaba nada sucio» me lo cuenta como una queja.','He despedido a la mejor camarera por culpa de esto.','Y cuando ponen «impecable», ni se entera.'],
  problema:'Un programa lee las reseñas y dice si el cliente se fue contento. Cuenta palabras buenas y malas, sin mirar el orden, y solo conoce las palabras que ha visto. Clara tiene 260 reseñas ya marcadas a mano.',
  objetivo:'Entender bien el 84 % o más de las reseñas nuevas',
  lecciones:['ia-memoria','ia-atencion','ia-mapa'],pago:2700,intentos:3,semillas:[3,5,7,8,9],
  crear(s){
    const u=azar(s+2900),larga=true,T=rango(260,()=>resena(u,larga,false)),N=rango(400,i=>resena(u,larga,i%2===0));
    // Mapa de palabras: las que significan parecido caen cerca. En la vida real se aprende leyendo millones de textos.
    const base=w=>[BUE,BUE2].some(l=>l.includes(w))?[1,0,0]:[MAL,MAL2].some(l=>l.includes(w))?[-1,0,0]:NEG.includes(w)?[0,1.2,0]:[0,0,u.normal()*.5],M=VOC.map(w=>[...base(w).map(v=>v+.12*u.normal()),.2*u.normal()]);
    return{larga,T,N,M,semilla:s};
  },
  muestra:D=>({columnas:['reseña','¿contento?'],filas:D.T.slice(0,4).map(r=>[r.t.join(' '),r.y?'sí':'no'])}),
  pruebas:[
    {id:'errores',titulo:'Leer las que entiende mal',coste:0,hacer:D=>({texto:'Todas dan dos opiniones, y una va al revés: con un «no», un «nada» o un «tampoco» delante. Para el programa, «no estaba sucio» y «estaba sucio» suman lo mismo.',vistas:[]})},
    {id:'nuevas',titulo:'Buscar palabras que no conoce',coste:75,hacer:()=>({texto:'En la mitad de las reseñas nuevas la opinión es una palabra que no salía en las 260: impecable, encantador, mugriento.',vistas:[]})},
    {id:'largo',titulo:'Medir cuánto escribe la gente',coste:75,hacer:D=>{const m=media(D.T.map(r=>r.w.length));return{texto:D.larga?`Unas ${es(m)} palabras. Sueltan la opinión al principio y luego cuentan el viaje entero.`:`Unas ${es(m)} palabras. Van al grano.`,vistas:[]}}}],
  decisiones:[
    {id:'palabra',titulo:'Cómo le das cada palabra',inicial:'casilla',opciones:[op('casilla','Una casilla por palabra','Cada palabra es distinta de todas las demás'),op('mapa','Su sitio en un mapa de palabras','Las que significan parecido están cerca')]},
    {id:'trozo',titulo:'Qué parte lee',inicial:'fin',opciones:[op('todo','La reseña entera'),op('ini','Las tres primeras palabras'),op('fin','Las últimas cuatro palabras')]},
    {id:'lee',titulo:'Cómo lee',inicial:'bolsa',opciones:[op('rnn','Una a una, llevando un resumen en la memoria','Red recurrente'),op('bolsa','Suma todas las palabras, sin mirar el orden'),op('atencion','Cada palabra mira a las demás y elige','Atención')]}],
  probar(D,c){
    const r=informe(),u=azar(D.semilla+31),d=c.palabra==='mapa'?4:VOC.length,E=VOC.map((_,i)=>c.palabra==='mapa'?D.M[i]:rango(d,j=>i===j?1:0)),corta=w=>c.trozo==='todo'?w:c.trozo==='fin'?w.slice(-4):w.slice(0,3);
    const X=w=>{const m=mat(w.length,d);w.forEach((k,i)=>m.v.set(E[k],i*d));return m},L=lector(c.lee,d,u),TX=D.T.map(t=>corta(t.w)),M=L.P.map(p=>new Float64Array(p.v.length)),S=L.P.map(p=>new Float64Array(p.v.length)),LOTE=16,costes=[];
    for(let t=1;t<=PASOS;t++){L.P.forEach(p=>p.g.fill(0));let J=0;for(let k=0;k<LOTE;k++){const i=Math.floor(u()*D.T.length),{o,q}=L.corre(X(TX[i])),p=sig(o.v[0]),y=D.T[i].y;J-=Math.log((y?p:1-p)+1e-9)/LOTE;q.atras(o,(p-y)/LOTE)}
      const a=.03,c1=1-.9**t,c2=1-.999**t;L.P.forEach((p,b)=>{let n=0;p.g.forEach(g=>n+=g*g);n=Math.min(1,1/Math.sqrt(n+1e-12));for(let k=0;k<p.v.length;k++){const g=p.g[k]*n;M[b][k]=.9*M[b][k]+.1*g;S[b][k]=.999*S[b][k]+.001*g*g;p.v[k]-=a*M[b][k]/c1/(Math.sqrt(S[b][k]/c2)+1e-8)}});if(t%10===0)costes.push([t,J])}
    const f=w=>sig(L.corre(X(corta(w))).o.v[0])>.5?1:0,G=D.N.map(n=>f(n.w)===n.y?1:0),ac=100*media(G),nue=100*media(G.filter((_,i)=>i%2===0)),con=100*media(G.filter((_,i)=>i%2)),ok=ac>=84;
    r.mide('Reseñas nuevas que entiende',pct(ac),'84 % o más',ok);
    r.nota(`Con palabras conocidas acierta el ${pct(con)}. Con palabras que nunca había visto, el ${pct(nue)}.`,'ia-mapa');
    r.ve({tipo:'tabla',titulo:'Algunas reseñas nuevas',columnas:['reseña','el cliente','el programa'],filas:D.N.slice(0,5).map(n=>[n.t.join(' '),n.y?'contento':'enfadado',f(n.w)?'contento':'enfadado'])});
    if(c.lee==='atencion'){const n=D.N.find(n=>corta(n.w).some(k=>NEG.includes(VOC[k]))&&corta(n.w).length>2)||D.N[0],w=corta(n.w),{A}=L.corre(X(w)),i=Math.max(0,w.findIndex(k=>[...BUE,...MAL,...BUE2,...MAL2].includes(VOC[k])));r.ve({tipo:'barras',titulo:`A quién mira «${VOC[w[i]]}»`,unidad:'%',barras:w.map((k,j)=>({t:VOC[k],v:100*A.v[i*w.length+j],texto:pct(100*A.v[i*w.length+j])})).slice(0,12)})}
    if(ok)r.bien(c.lee==='atencion'?'La opinión busca su «no» esté donde esté, y las palabras nuevas se entienden por sus vecinas del mapa.':'Con reseñas cortas, el resumen que lleva en la memoria llega entero al final.',c.lee==='atencion'?'ia-atencion':'ia-memoria');
    else{
      if(c.palabra==='casilla')r.mal(`Con una casilla por palabra, «limpio» y «bonito» no se parecen en nada: hay que aprenderlas de una en una, y 260 reseñas no dan para tanto. Y si llega «impecable», es un hueco vacío.`,'ia-mapa');
      if(c.lee==='bolsa')r.mal('Al sumar sin orden, el «no» queda suelto: no se sabe a qué palabra da la vuelta.','ia-memoria');
      if(c.trozo==='fin')r.mal(D.larga?'La opinión estaba al principio y solo lees el final, cuando ya habla del avión.':'A veces el «no» se queda fuera de las cuatro últimas palabras.','ia-memoria');
      if(c.trozo==='ini')r.mal('En tres palabras no caben las dos opiniones.','ia-memoria');
      if(c.lee==='rnn'&&c.trozo==='todo'&&D.larga)r.mal('Lee la opinión al principio y luego le caen diez palabras del viaje. Cuando llega al final, del «no» ya casi no se acuerda.','ia-atencion');
      if(!r.porque.some(p=>p.tono==='mal'))r.mal('Casi. Todavía se lía cuando hay dos opiniones en la misma frase.','ia-atencion');
    }
    return r.cierra(['«Nada ruidoso, impecable». ¡Y me ha puesto cinco estrellas!','La camarera ha vuelto, con aumento.'],['Otra queja porque la habitación «no era fea».','En la entrada cuelgan el premio al empleado equivocado.']);
  },
  pistas:['Sin orden no hay «no» que valga.','¿Qué hace el programa con una palabra que nunca ha visto?','Si la opinión queda muy atrás, ¿quién se acuerda de ella al final?'],
  fin:'Hacían falta dos cosas: saber que «impecable» vive al lado de «limpio», y saber a qué palabra le da la vuelta cada «no».',
  titulares:{bien:'El Miramar entiende por fin a sus huéspedes',mal:'Hotel pide perdón por una habitación «nada sucia»'},
  origen:['c5-01','c5-03'],
  solucion:()=>({palabra:'mapa',trozo:'todo',lee:'atencion'}),
};
