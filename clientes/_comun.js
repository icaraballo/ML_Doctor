/* Piezas comunes de los clientes: azar con semilla, cuentas, modelos y el informe. No pinta nada. */
export function azar(semilla){
  let s=(semilla*2654435761)|0;
  const u=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
  u.normal=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u());
  u.entero=(a,b)=>a+Math.floor(u()*(b-a+1));
  u.elige=a=>a[Math.floor(u()*a.length)];
  u.baraja=a=>{const r=[...a];for(let i=r.length-1;i>0;i--){const j=Math.floor(u()*(i+1));[r[i],r[j]]=[r[j],r[i]]}return r};
  return u;
}
export const suma=a=>a.reduce((s,v)=>s+v,0),media=a=>a.length?suma(a)/a.length:0;
export const desv=a=>{const m=media(a);return Math.sqrt(media(a.map(v=>(v-m)**2)))};
export const tope=(v,a,b)=>Math.max(a,Math.min(b,v)),sig=z=>1/(1+Math.exp(-tope(z,-40,40)));
export const rango=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i));
export const es=(v,d=0)=>Number.isFinite(v)?v.toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:'always'}):'∞';
export const euros=v=>es(v)+' €',pct=(v,d=0)=>es(v,d)+' %';
export const cuenta=(a,f)=>a.reduce((s,v)=>s+(f(v)?1:0),0);
export const op=(v,t,ayuda='')=>({v,t,ayuda});

/** Acumula medidas y motivos. `mal` y `bien` llevan la lección que hay que repasar. */
export function informe(){
  const r={medidas:[],vistas:[],porque:[]};
  const pon=tono=>(texto,leccion)=>{r.porque.push({tono,texto,leccion:leccion||null})};
  return Object.assign(r,{mide(t,valor,meta,ok){r.medidas.push({t,valor,meta,ok:!!ok});return !!ok},ve(v){r.vistas.push(v)},bien:pon('bien'),mal:pon('mal'),nota:pon('nota'),
    /** Cada uno es [lo que dice el cliente, lo que pasa en el negocio]. */
    cierra(si,no){const ok=r.medidas.every(m=>m.ok),[cliente,consecuencia]=ok?si:no;
      return{ok,medidas:r.medidas,vistas:r.vistas,porque:r.porque,cliente,consecuencia}}});
}

/** Escalado; las cuentas salen solo de los datos de entrenar. */
export function escalador(X,modo){
  const r=X[0].map((_,j)=>{const c=X.map(f=>f[j]);return modo==='max'?[0,Math.max(...c.map(Math.abs))]:modo==='z'?[media(c),desv(c)]:[0,1]});
  return f=>f.map((v,j)=>(v-r[j][0])/(r[j][1]||1));
}

const ACT={lineal:[z=>z,()=>1],sigmoide:[sig,a=>a*(1-a)],tanh:[Math.tanh,a=>1-a*a],relu:[z=>z>0?z:0,a=>a>0?1:0]};
/** Red neuronal con las capas que se pidan. capas:[] es una regresión lineal o logística.
 *  Y: número (salida lineal o sigmoide) o clase 0..k-1 (softmax). peso: importancia de cada ejemplo. */
export function red({X,Y,capas=[],act='tanh',salida='sigmoide',k=1,init='buena',l2=0,alfa=.03,opt='adam',pasos=300,semilla=1,peso=null,desde=null,congelar=0,gradientes=false}){
  const u=azar(semilla),n=X[0].length,T=[n,...capas,salida==='softmax'?k:1],L=T.length-1,m=X.length,[g,dg]=ACT[act];
  const W=desde?desde.W.map(w=>Float64Array.from(w)):rango(L,l=>Float64Array.from({length:T[l]*T[l+1]},()=>init==='ceros'?0:u.normal()*(init==='grande'?3:init==='mini'?.01:Math.sqrt((act==='relu'?2:1)/T[l]))));
  const B=desde?desde.B.map(b=>Float64Array.from(b)):rango(L,l=>new Float64Array(T[l+1]));
  if(desde&&desde.cabeza!==false){const l=L-1;W[l]=Float64Array.from({length:T[l]*T[l+1]},()=>u.normal()*Math.sqrt(1/T[l]));B[l]=new Float64Array(T[l+1])}
  const P=[...W,...B],G=P.map(p=>new Float64Array(p.length)),M=P.map(p=>new Float64Array(p.length)),S=P.map(p=>new Float64Array(p.length));
  const A=T.map(t=>new Float64Array(t)),D=T.map(t=>new Float64Array(t)),costes=[];let roto=false,normas=null;
  const adelante=x=>{const a0=A[0];for(let i=0;i<n;i++)a0[i]=x[i];
    for(let l=0;l<L;l++){const a=A[l],b=A[l+1],w=W[l],ne=T[l],ns=T[l+1],fin=l===L-1;for(let j=0;j<ns;j++){let z=B[l][j];const o=j*ne;for(let i=0;i<ne;i++)z+=w[o+i]*a[i];b[j]=fin?z:g(z)}}
    const o=A[L];if(salida==='sigmoide')o[0]=sig(o[0]);else if(salida==='softmax'){let mx=-Infinity,s=0;for(const v of o)mx=Math.max(mx,v);for(let j=0;j<k;j++)s+=o[j]=Math.exp(o[j]-mx);for(let j=0;j<k;j++)o[j]/=s}return o};
  let t=0;
  for(;t<pasos&&!roto;){
    G.forEach(q=>q.fill(0));let J=0;
    for(let i=0;i<m;i++){const o=adelante(X[i]),y=Y[i],p=peso?peso[i]:1,d=D[L];
      if(salida==='softmax'){for(let j=0;j<k;j++)d[j]=(o[j]-(j===y?1:0))*p/m;J-=Math.log(o[y]+1e-12)*p}
      else{d[0]=(o[0]-y)*p/m;J+=(salida==='sigmoide'?-(y*Math.log(o[0]+1e-12)+(1-y)*Math.log(1-o[0]+1e-12)):(o[0]-y)**2/2)*p}
      for(let l=L-1;l>=0;l--){const a=A[l],w=W[l],gw=G[l],gb=G[L+l],ne=T[l],ns=T[l+1],e=D[l+1],q=D[l];q.fill(0);
        for(let j=0;j<ns;j++){const v=e[j];if(!v)continue;gb[j]+=v;const o2=j*ne;for(let c=0;c<ne;c++){gw[o2+c]+=v*a[c];q[c]+=v*w[o2+c]}}
        if(l>0)for(let c=0;c<ne;c++)q[c]*=dg(a[c])}}
    if(t===0&&gradientes)normas=rango(L,l=>Math.sqrt(media([...G[l]].map(v=>v*v))));
    if(t%10===0)costes.push(J/m);t++;
    const c1=1-.9**t,c2=1-.999**t;
    P.forEach((p,a)=>{const l=a%L;if(l<congelar)return;for(let c=0;c<p.length;c++){const q=G[a][c]+(a<L?l2*p[c]:0);
      if(opt==='adam'){M[a][c]=.9*M[a][c]+.1*q;S[a][c]=.999*S[a][c]+.001*q*q;p[c]-=alfa*M[a][c]/c1/(Math.sqrt(S[a][c]/c2)+1e-8)}else p[c]-=alfa*q;
      if(!Number.isFinite(p[c])||Math.abs(p[c])>1e9)roto=true}});
  }
  return{f:x=>{const o=adelante(x);return salida==='softmax'?Array.from(o):o[0]},W,B,costes,roto,pasos:t,normas,params:suma(P.map(p=>p.length)),
    capa:(x,l)=>{adelante(x);return Array.from(A[l])}};
}

/** Árbol de decisión. num: predice un número (varianza); si no, un sí o no (entropía). */
const H=p=>p<=0||p>=1?0:-p*Math.log2(p)-(1-p)*Math.log2(1-p);
export function arbol(X,y,prof,{num=false,cols=null,min=1}={}){
  const mu=media(y),n={valor:mu,n:y.length},imp=(s,s2,c)=>c?num?s2/c-(s/c)**2:H(s/c):0;
  if(prof<1||y.length<2*min)return n;const T=suma(y),T2=suma(y.map(v=>v*v)),base=imp(T,T2,y.length);if(base<1e-9)return n;
  let mejor=null;for(const j of cols?cols():rango(X[0].length)){const o=rango(y.length).sort((a,b)=>X[a][j]-X[b][j]);let s=0,s2=0;
    for(let q=0;q<o.length-1;q++){const v=y[o[q]];s+=v;s2+=v*v;const a=X[o[q]][j],b=X[o[q+1]][j],c=q+1,r=y.length-c;if(a===b||c<min||r<min)continue;
      const gan=base-(c*imp(s,s2,c)+r*imp(T-s,T2-s2,r))/y.length;if(!mejor||gan>mejor.gan+1e-12)mejor={j,c:(a+b)/2,gan}}}
  if(!mejor||mejor.gan<1e-9)return n;const I=[],D=[];X.forEach((f,i)=>(f[mejor.j]<mejor.c?I:D).push(i));
  n.j=mejor.j;n.c=mejor.c;const h=a=>arbol(a.map(i=>X[i]),a.map(i=>y[i]),prof-1,{num,cols,min});n.a=h(I);n.b=h(D);return n;
}
export const usa=(n,x)=>{while(n.a)n=x[n.j]<n.c?n.a:n.b;return n.valor},hojas=n=>n.a?hojas(n.a)+hojas(n.b):1;
export function bosque(X,y,{arboles=30,prof=8,semilla=1}={}){const u=azar(semilla),p=X[0].length,q=Math.max(1,Math.round(Math.sqrt(p)));
  const B=rango(arboles,()=>{const I=rango(y.length,()=>u.entero(0,y.length-1));return arbol(I.map(i=>X[i]),I.map(i=>y[i]),prof,{cols:()=>u.baraja(rango(p)).slice(0,q)})});return x=>media(B.map(b=>usa(b,x)))}
/** Las preguntas del árbol, en texto. */
export function leeArbol(n,cols,si,p=0){const s='   '.repeat(p);return n.a?[`${s}¿${cols[n.j]} menor que ${es(n.c,Math.abs(n.c)<10?1:0)}?`,`${s}Sí:`,...leeArbol(n.a,cols,si,p+1),`${s}No:`,...leeArbol(n.b,cols,si,p+1)]:[`${s}→ ${pct(100*n.valor)} ${si} (${n.n} casos)`]}

export function confusion(ps,ys,u=.5){let TP=0,FP=0,FN=0,TN=0;ps.forEach((p,i)=>{const s=p>=u;if(ys[i])s?TP++:FN++;else s?FP++:TN++});
  const P=TP+FP?TP/(TP+FP):0,R=TP+FN?TP/(TP+FN):0;return{TP,FP,FN,TN,P,R,F1:P+R?2*P*R/(P+R):0,fallo:(FP+FN)/ys.length}}

/** Cuadrícula n×n con lo que contesta f, para la vista 'mapa'. */
export const mapa=(f,[x0,x1],[y0,y1],n=36)=>rango(n,r=>rango(n,c=>+tope(f([x0+(c+.5)/n*(x1-x0),y1-(r+.5)/n*(y1-y0)]),0,1).toFixed(3)));
export const histograma=(v,a,b,n=16)=>{const h=rango(n,()=>0);v.forEach(x=>{const k=Math.floor((x-a)/(b-a)*n);if(k>=0&&k<n)h[k]++});return h.map((c,i)=>({t:es(a+(i+.5)/n*(b-a),b-a<20?1:0),v:c}))};
