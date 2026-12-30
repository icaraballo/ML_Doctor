/* ===== MOTOR: todo lo que se calcula. No pinta nada. ===== */
function azar(semilla){let s=semilla|0;const u=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};u.normal=()=>{let a=-6;for(let i=0;i<12;i++)a+=u();return a};return u}
const media=a=>a.reduce((s,v)=>s+v,0)/a.length;
const desv=a=>{const m=media(a);return Math.sqrt(media(a.map(v=>(v-m)**2)))};
const sigmoide=z=>1/(1+Math.exp(-Math.max(-40,Math.min(40,z))));
const ACT={lineal:[z=>z,()=>1],sigmoide:[sigmoide,(z,a)=>a*(1-a)],tanh:[Math.tanh,(z,a)=>1-a*a],relu:[z=>z>0?z:0,z=>z>0?1:0]};

/** Escalado de entradas. Las cuentas (media, máximo...) salen solo del train. */
function escalador(X,modo){
  const n=X[0].length,r=[];
  for(let j=0;j<n;j++){const c=X.map(f=>f[j]);
    if(modo==='max')r.push([0,Math.max(...c.map(Math.abs))]);
    else if(modo==='media')r.push([media(c),Math.max(...c)-Math.min(...c)]);
    else if(modo==='z')r.push([media(c),desv(c)]);
    else r.push([0,1]);}
  return f=>f.map((v,j)=>(v-r[j][0])/(r[j][1]||1));
}

/** Red de 0 o 1 capa oculta. Con 0 neuronas y salida lineal es la regresión lineal; con sigmoide, la logística. */
function crearModelo({X,y,neuronas=0,act='tanh',salida='sigmoide',init='azar',l2=0,alfa,opt='gd',semilla=1}){
  const N=X[0].length,H=neuronas,m=X.length,u=azar(semilla),[g,dg]=ACT[act];
  const E=H||N,W=[],V=new Float64Array(E+1),h=new Float64Array(H),z=new Float64Array(H);
  for(let j=0;j<H;j++){W.push(Float64Array.from({length:N+1},()=>init==='ceros'?0:u.normal()*(act==='relu'?1:1.2)));}
  if(H&&init!=='ceros')for(let j=0;j<H;j++)V[j]=u.normal()*.5;
  const P=[...W,V],G=P.map(p=>new Float64Array(p.length)),M=P.map(p=>new Float64Array(p.length)),S=P.map(p=>new Float64Array(p.length));
  let t=0;
  function crudo(x){let s=V[E];
    if(!H){for(let k=0;k<N;k++)s+=V[k]*x[k];return s}
    for(let j=0;j<H;j++){const w=W[j];let q=w[N];for(let k=0;k<N;k++)q+=w[k]*x[k];z[j]=q;h[j]=g(q);s+=V[j]*h[j]}return s}
  const predecir=x=>salida==='sigmoide'?sigmoide(crudo(x)):crudo(x);
  function paso(){
    G.forEach(a=>a.fill(0));const gv=G[H];
    for(let i=0;i<m;i++){const x=X[i],p=predecir(x);
      const e=(p-y[i])/m;gv[E]+=e;
      if(!H){for(let k=0;k<N;k++)gv[k]+=e*x[k];continue}
      for(let j=0;j<H;j++){gv[j]+=e*h[j];const d=e*V[j]*dg(z[j],h[j]),q=G[j];for(let k=0;k<N;k++)q[k]+=d*x[k];q[N]+=d}}
    t++;const c1=1-.9**t,c2=1-.999**t;
    P.forEach((p,a)=>{for(let k=0;k<p.length;k++){const q=G[a][k]+(k<p.length-1?l2*p[k]:0);
      if(opt==='adam'){M[a][k]=.9*M[a][k]+.1*q;S[a][k]=.999*S[a][k]+.001*q*q;p[k]-=alfa*M[a][k]/c1/(Math.sqrt(S[a][k]/c2)+1e-8)}
      else p[k]-=alfa*q}});
  }
  return{paso,predecir,get pasos(){return t},pesos:P,
    coste(){let s=0;for(let i=0;i<m;i++){const p=predecir(X[i]);s+=salida==='sigmoide'&&y[i]<=1&&y[i]>=0?-(y[i]*Math.log(p+1e-12)+(1-y[i])*Math.log(1-p+1e-12)):(p-y[i])**2/2}return s/m},
    roto(){return P.some(p=>p.some(v=>!Number.isFinite(v)||Math.abs(v)>1e12))}};
}

/** Árbol de decisión: entropía si clasifica, varianza si predice un número. */
const entropia=p=>p<=0||p>=1?0:-p*Math.log2(p)-(1-p)*Math.log2(1-p);
function impureza(ys,num){if(!ys.length)return 0;if(num)return desv(ys)**2;return entropia(media(ys))}
function mejorCorte(X,y,num){
  let mejor=null;const base=impureza(y,num);
  for(let j=0;j<X[0].length;j++){const vs=[...new Set(X.map(f=>f[j]))].sort((a,b)=>a-b);
    for(let q=1;q<vs.length;q++){const c=(vs[q]+vs[q-1])/2,I=[],D=[];X.forEach((f,i)=>(f[j]<c?I:D).push(y[i]));
      const gan=base-(I.length*impureza(I,num)+D.length*impureza(D,num))/y.length;
      if(!mejor||gan>mejor.gan+1e-12)mejor={j,c,gan}}}
  return mejor;
}
function crearArbol(X,y,prof,num){
  const n={valor:media(y),n:y.length};
  if(prof<1||y.length<2||impureza(y,num)===0)return n;
  const k=mejorCorte(X,y,num);if(!k||k.gan<=1e-12)return n;
  const a=[],b=[];X.forEach((f,i)=>(f[k.j]<k.c?a:b).push(i));
  n.corte=k;n.izq=crearArbol(a.map(i=>X[i]),a.map(i=>y[i]),prof-1,num);n.der=crearArbol(b.map(i=>X[i]),b.map(i=>y[i]),prof-1,num);return n;
}
const usarArbol=(n,x)=>n.corte?usarArbol(x[n.corte.j]<n.corte.c?n.izq:n.der,x):n.valor;
const hojas=n=>n.corte?hojas(n.izq)+hojas(n.der):1;

function confusion(ps,ys,u=.5){let TP=0,FP=0,FN=0,TN=0;ps.forEach((p,i)=>{const s=p>=u;if(ys[i])s?TP++:FN++;else s?FP++:TN++});
  const P=TP+FP?100*TP/(TP+FP):0,R=TP+FN?100*TP/(TP+FN):0;return{TP,FP,FN,TN,P,R,F1:P+R?2*P*R/(P+R):0,fallo:100*(FP+FN)/ys.length}}

/** Polinomio de grado d con regularización lambda, por la ecuación normal. */
function ajustarPolinomio(xs,ys,d,lam){
  const n=d+1,A=Array.from({length:n},()=>new Float64Array(n+1));
  xs.forEach((x,i)=>{for(let a=0;a<n;a++){for(let b=0;b<n;b++)A[a][b]+=x**(a+b);A[a][n]+=ys[i]*x**a}});
  for(let a=1;a<n;a++)A[a][a]+=lam;for(let a=0;a<n;a++)A[a][a]+=1e-9;
  for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];
    for(let r=0;r<n;r++)if(r!==c){const f=A[r][c]/A[c][c];for(let k=c;k<=n;k++)A[r][k]-=f*A[c][k]}}
  const w=A.map((f,i)=>f[n]/f[i]);return x=>{let s=0;for(let i=n-1;i>=0;i--)s=s*x+w[i];return s};
}

export {azar,media,desv,sigmoide,ACT,escalador,crearModelo,entropia,impureza,mejorCorte,crearArbol,usarArbol,hojas,confusion,ajustarPolinomio};
