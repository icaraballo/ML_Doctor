let s=7; const R=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const G=()=>Math.sqrt(-2*Math.log(1-R()))*Math.cos(2*Math.PI*R())
// --- CASO 2: rover 100,0,0,0,0,40
function rover(gamma,eps,epis=300){const r=[100,0,0,0,0,40],Q=r.map(()=>[0,0]);
 for(let e=0;e<epis;e++){let p=4,n=0;while(p>0&&p<5&&n++<60){const g=Q[p][0]===Q[p][1]?(R()<.5?0:1):(Q[p][0]>Q[p][1]?0:1);const a=R()<eps?(R()<.5?0:1):g;const q=p+(a?1:-1);const fin=q===0||q===5;Q[p][a]+=.3*(gamma*(fin?r[q]:Math.max(...Q[q]))-Q[p][a]);p=q}}
 return Q[4][0]>Q[4][1]?100:40}
const pct=(g,e)=>{let k=0;for(let i=0;i<300;i++)k+=rover(g,e)===100;return Math.round(k/3)+'%'}
console.log('ROVER sale de casilla 5: % de veces que aprende a ir a por 100');
for(const g of [.5,.7,.8,.95]) console.log(' gamma',g,'| eps 0:',pct(g,0),' eps .05:',pct(g,.05),' eps .3:',pct(g,.3))
// --- CASO 1: red pequena 2D; frontera curva; dev puede venir desplazado
const clase=(x,y)=>(y>Math.sin(2.2*x)*.8)?1:0
function datos(n,dx=0,ruido=.06){const o=[];for(let i=0;i<n;i++){const x=R()*4-2,y=R()*3-1.5;let c=clase(x,y);if(R()<ruido)c=1-c;o.push([x+dx,y,c])}return o}
function red(D,H,l2,it){const lr=.02,W=[...Array(H)].map(()=>[G()*1.5,G()*1.5,G()]),V=[...Array(H)].map(()=>G()*.5);let b=0;
 const P=[...W.flat(),...V,b],M=P.map(()=>0),U=P.map(()=>0);const nW=3*H;
 const f=(x,y,h)=>{let z=P[nW+H];for(let j=0;j<H;j++){h[j]=Math.tanh(P[3*j]*x+P[3*j+1]*y+P[3*j+2]);z+=P[nW+j]*h[j]}return 1/(1+Math.exp(-z))}
 const h=new Float64Array(H);
 for(let t=1;t<=it;t++){const g=new Float64Array(P.length);for(const[x,y,c]of D){const e=(f(x,y,h)-c)/D.length;g[nW+H]+=e;for(let j=0;j<H;j++){g[nW+j]+=e*h[j];const d=e*P[nW+j]*(1-h[j]*h[j]);g[3*j]+=d*x;g[3*j+1]+=d*y;g[3*j+2]+=d}}
  for(let i=0;i<P.length;i++){const q=g[i]+(i<nW+H?l2*P[i]:0);M[i]=.9*M[i]+.1*q;U[i]=.999*U[i]+.001*q*q;P[i]-=lr*(M[i]/(1-.9**t))/(Math.sqrt(U[i]/(1-.999**t))+1e-8)}}
 return S=>{let k=0;for(const[x,y,c]of S)k+=((f(x,y,h)>.5)?1:0)!==c;return 100*k/S.length}}
function caso(nom,{n=60,H=24,l2=0,it=1500,dx=0,mezcla=0}){let a=[0,0,0],t0=Date.now(),N=6;for(let r=0;r<N;r++){const T=[...datos(n),...datos(mezcla,dx)];const E=red(T,H,l2,it);a[0]+=E(T);a[1]+=E(datos(2000));a[2]+=E(datos(2000,dx))}
 console.log(' '+nom.padEnd(42),'train',(a[0]/N).toFixed(1).padStart(5),'| train-dev',(a[1]/N).toFixed(1).padStart(5),'| dev',(a[2]/N).toFixed(1).padStart(5),'|',Math.round((Date.now()-t0)/N),'ms/entreno')}
console.log('\nERRORES (%) — paciente A, varianza'); caso('A enfermo',{}); caso('A + mas datos (600)',{n:600,it:600}); caso('A + regularizar',{l2:.01}); caso('A + red mas grande (mal remedio)',{H:48});
console.log('paciente B, desajuste de datos'); caso('B enfermo',{n:600,it:600,dx:.6}); caso('B + mas datos iguales (mal remedio)',{n:1200,it:600,dx:.6}); caso('B + regularizar (mal remedio)',{n:600,it:600,dx:.6,l2:.01}); caso('B + datos del movil en train',{n:300,mezcla:600,it:800,dx:.6});
console.log('paciente C, sesgo'); caso('C enfermo',{n:600,H:1,it:600}); caso('C + mas datos (mal remedio)',{n:1200,H:1,it:600}); caso('C + red mas grande',{n:600,H:12,it:800});
