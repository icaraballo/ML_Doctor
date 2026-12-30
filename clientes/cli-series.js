import {azar,rango,es,pct,media,op,informe} from './_comun.js';
const GEN=['comedia','crimen','ciencia ficción','romance'],NS=300,NU=220;
function resuelve(A,b){const n=b.length;for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];[b[c],b[p]]=[b[p],b[c]];for(let r=c+1;r<n;r++){const f=A[r][c]/(A[c][c]||1e-12);for(let k=c;k<n;k++)A[r][k]-=f*A[c][k];b[r]-=f*b[c]}}
  const x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=b[i];for(let k=i+1;k<n;k++)s-=A[i][k]*x[k];x[i]=s/(A[i][i]||1e-12)}return x}
/** Filtrado colaborativo: fija las series y ajusta la gente, y al revés, varias veces. */
function colaborativo(V,lam,s){
  const K=5,u=azar(s),mS=rango(NS,()=>[0,0]),todas=media(V.map(v=>v.n));V.forEach(v=>{mS[v.s][0]+=v.n;mS[v.s][1]++});const m=mS.map(([a,c])=>(a+todas*2)/(c+2));
  let P=rango(NU,()=>rango(K,()=>.3*u.normal())),Q=rango(NS,()=>rango(K,()=>.3*u.normal()));const pU=rango(NU,()=>[]),pS=rango(NS,()=>[]);V.forEach(v=>{const r=v.n-m[v.s];pU[v.u].push([v.s,r]);pS[v.s].push([v.u,r])});
  const paso=(L,F)=>L.map(l=>{const A=rango(K,i=>rango(K,j=>i===j?lam+1e-6:0)),b=Array(K).fill(0);for(const[i,r]of l){const f=F[i];for(let a=0;a<K;a++){b[a]+=r*f[a];for(let c=0;c<K;c++)A[a][c]+=f[a]*f[c]}}return resuelve(A,b)});
  rango(8,()=>{P=paso(pU,Q);Q=paso(pS,P)});return(a,s)=>m[s]+P[a].reduce((t,v,k)=>t+v*Q[s][k],0);
}
export default {
  id:'cli-series',tipo:'cliente',titulo:'A todo el mundo le sale lo mismo',sector:'Entretenimiento',nivel:3,
  negocio:'Plaza Series',edificio:'cine',sintoma:'vacio',
  persona:{nombre:'Bruno',cargo:'dueño de una plataforma de series',aspecto:{barba:true,pelo:'rizado'}},
  gancho:['A mi madre le recomienda zombis.','Tarda tanto en cargar que la gente se va a dormir.','Y hay series buenísimas que no ha visto nadie.'],
  problema:'Bruno tiene 300 series y unas pocas notas de cada persona. Hoy enseña a todos las más votadas, y hay un grupo para el que nunca acierta.',
  objetivo:'Que gusten 2 de cada 3 recomendaciones, también a quien o a lo que acaba de llegar, en menos de un segundo',
  lecciones:['ia-gustos','ia-frio','ia-escaparate','ml-sobreajuste'],pago:2100,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){
    const u=azar(s+1100),gente=s%2===1,S=rango(NS,i=>({g:i%4,cal:.5*u.normal(),pega:u()})),U=rango(NU,i=>{const f=u.baraja([0,1,2,3]);return{g:rango(4,g=>g===f[0]?1.5:g===f[1]?.5:-1.1),nuevo:gente&&i>=190}});
    S.forEach((x,i)=>x.nueva=!gente&&i>=240);const ver=(a,b)=>3.2+U[a].g[S[b].g]+S[b].cal,V=[];
    U.forEach((x,a)=>{if(x.nuevo)return;const vistas=new Set();while(vistas.size<(gente?16:11)){const b=u.entero(0,NS-1);if(S[b].nueva||vistas.has(b)||u()>S[b].pega)continue;vistas.add(b);V.push({u:a,s:b,n:Math.max(1,Math.min(5,Math.round(ver(a,b)+.8*u.normal())))})}x.vistas=vistas});
    U.forEach(x=>x.vistas=x.vistas||new Set());return{gente,S,U,V,ver,semilla:s};
  },
  muestra:D=>({columnas:['persona','serie','género','nota'],filas:D.V.slice(0,5).map(v=>[v.u+1,'Serie '+(v.s+1),GEN[D.S[v.s].g],v.n])}),
  pruebas:[
    {id:'quejas',titulo:'Leer las quejas',coste:0,hacer:D=>({texto:D.gente?'Casi todas son de gente que se apuntó esta semana: «No me conocéis de nada y se nota».':'Casi todas son de productoras: «Estrenamos hace un mes con vosotros y no le ha salido a nadie».',vistas:[]})},
    {id:'notas',titulo:'Contar las notas que hay',coste:75,hacer:D=>({texto:`Cada persona ha puntuado ${D.gente?16:11} series de ${NS}. ${D.gente?'Los 30 recién llegados, ninguna.':'Las 60 series recién estrenadas no tienen ni una nota.'} De cada serie sí se sabe el género.`,vistas:[]})},
    {id:'tiempo',titulo:'Cronometrar una recomendación',coste:75,hacer:()=>({texto:'El modelo bueno tarda 8 milésimas en puntuar una serie, y ahora puntúa las 300 cada vez: 2,4 segundos. Elegir unas cuantas candidatas por sus votos no cuesta casi nada.',vistas:[]})}],
  decisiones:[
    {id:'base',titulo:'A quien ya conoces le enseñas',inicial:'votos',opciones:[op('ultima','Más del género de lo último que vio'),op('votos','Las series con mejor nota media'),op('gente','Lo que gustó a gente parecida')]},
    {id:'lam',titulo:'Cuánto frenas el modelo, λ',inicial:0,si:c=>c.base==='gente',opciones:[op(0,'0: que aprenda cada nota'),op(2,'2'),op(200,'200')]},
    {id:'frio',titulo:'Con lo que acaba de llegar',inicial:'nada',opciones:[op('ficha','Reservarle un hueco según su género','Una de cada cinco recomendaciones es un estreno del género que te gusta'),op('pregunta','Pedir tres géneros favoritos al apuntarse'),op('nada','Nada: que el modelo se vaya apañando con lo que vea')]},
    {id:'criba',titulo:'Cuántas series puntúa el modelo bueno',inicial:300,opciones:[op(300,'Las 300'),op(80,'80 candidatas elegidas deprisa'),op(6,'6 candidatas elegidas deprisa')]}],
  probar(D,c){
    const r=informe(),{S,U,V,ver}=D,mS=rango(NS,()=>[0,0]);V.forEach(v=>{mS[v.s][0]+=v.n;mS[v.s][1]++});const pop=mS.map(([a,n])=>(a+3*5)/(n+5)),m=c.base==='gente'?colaborativo(V,c.lam,D.semilla):null;
    const ult=rango(NU,()=>-1);V.forEach(v=>ult[v.u]=v.s);
    const gG=U.map((x,a)=>{const n=[0,0,0,0],k=[0,0,0,0];V.filter(v=>v.u===a).forEach(v=>{n[S[v.s].g]+=v.n-3;k[S[v.s].g]++});return n.map((v,g)=>v/(k[g]+1))});
    const reco=a=>{const x=U[a],libre=rango(NS).filter(b=>!x.vistas.has(b)),dicho=c.frio==='pregunta'&&!x.vistas.size,gus=dicho?x.g.map((v,g)=>[v,g]).sort((p,q)=>q[0]-p[0])[0][1]:-1;
      const rapida=b=>pop[b]+(dicho&&S[b].g===gus?3:0);
      const cand=[...libre].sort((p,q)=>rapida(q)-rapida(p)).slice(0,c.criba);
      const nota=b=>dicho?rapida(b):!x.vistas.size?pop[b]:c.base==='votos'?pop[b]:c.base==='ultima'?pop[b]+(S[b].g===S[ult[a]].g?3:0):m(a,b);
      const L=cand.sort((p,q)=>nota(q)-nota(p)).slice(0,5);
      if(c.frio==='ficha'){const g=dicho?gus:gG[a].indexOf(Math.max(...gG[a])),E=libre.filter(b=>S[b].nueva&&S[b].g===g);if(E.length)L[4]=E[a%E.length]}
      return L};
    const R=rango(NU,reco),gusta=(a,b)=>ver(a,b)>=3.8?1:0,viejos=rango(NU).filter(a=>!U[a].nuevo),nuevos=rango(NU).filter(a=>U[a].nuevo);
    const uno=100*media(viejos.flatMap(a=>R[a].map(b=>gusta(a,b)))),est=viejos.flatMap(a=>R[a].filter(b=>S[b].nueva).map(b=>gusta(a,b))),salen=100*est.length/(viejos.length*5);
    const dos=D.gente?100*media(nuevos.flatMap(a=>R[a].map(b=>gusta(a,b)))):est.length?100*media(est):0,seg=c.criba*.008+.05;
    r.mide('Aciertos con quien ya conoces',pct(uno),'66 % o más',uno>=66);
    if(D.gente)r.mide('Aciertos con los recién llegados',pct(dos),'66 % o más',dos>=66);else r.mide('Estrenos recomendados y aciertos',`${pct(salen)} y ${pct(dos)}`,'10 % y 66 % o más',salen>=10&&dos>=66);
    r.mide('Tarda en contestar',es(seg,2)+' s','menos de 1 s',seg<1);
    const a=D.gente?nuevos[0]:viejos[0],fav=GEN[U[a].g.indexOf(Math.max(...U[a].g))];
    r.ve({tipo:'tabla',titulo:`Lo que le sale a alguien ${D.gente?'nuevo ':''}que adora ${fav==='crimen'?'el crimen':'la '+fav}`.replace('la romance','el romance'),columnas:['serie','género','¿le gusta?'],filas:R[a].map(b=>['Serie '+(b+1)+(S[b].nueva?' (estreno)':''),GEN[S[b].g],gusta(a,b)?'sí':'no'])});
    if(c.base==='votos')r.mal('Las mejor votadas le salen a todo el mundo: la fan de las comedias ve crimen porque a otros les gusta.','ia-gustos');
    if(c.base==='ultima'&&uno<66)r.mal('Lo último que vio pudo no gustarle nada, y le has puesto cinco más como esa.','ia-gustos');
    if(c.lam===0&&uno<66)r.mal('Con tan pocas notas por persona y sin freno, se aprende cada nota de memoria y se inventa el resto.','ml-sobreajuste');
    if(c.lam===200)r.mal('Tanto freno aplasta los gustos: todo el mundo acaba igual, y vuelve a salir lo más votado.','ml-sobreajuste');
    if(D.gente&&dos<66)r.mal(c.frio==='ficha'?'Ese hueco es para series nuevas, y aquí la nueva es la gente. No sabes qué género le gusta.':'De los recién llegados no hay ni una nota, así que nadie se les parece. Hay que preguntarles algo.','ia-frio');
    if(!D.gente&&(salen<10||dos<66))r.mal(c.frio==='pregunta'?'Has preguntado a la gente, pero lo nuevo son las series. Nadie las ha votado y no salen.':'Una serie sin notas no se parece a ninguna. De ella solo sabes la ficha: úsala.','ia-frio');
    if(c.criba===300)r.mal('Puntuar las 300 con el modelo lento son 2,4 segundos por visita. Primero se criba deprisa y luego se ordena con calma.','ia-escaparate');
    if(c.criba===6&&uno<66)r.mal('Con solo 6 candidatas, el modelo bueno casi no tiene qué elegir: manda la criba.','ia-escaparate');
    if(r.medidas.every(m=>m.ok))r.bien('Criba rápida, orden fino y un plan aparte para lo que todavía no tiene notas.','ia-escaparate');else if(!r.porque.length)r.mal('Se queda cerca. Compara a quién le aciertas y a quién no.','ia-gustos');
    return r.cierra(['Mi madre se ha visto una temporada entera del tirón.','Se encienden las ventanas de media calle a la hora de la cena.'],[seg>=1?'La rueda sigue girando. Yo ya estoy en pijama.':'Otra vez zombis. Mi madre se ha pasado a la radio.','La gente cierra la aplicación y saca un libro.']);
  },
  pistas:['¿Lo nuevo es la gente o son las series?','Con pocas notas por persona, un modelo sin freno se las inventa.','Mirar mucho por encima y luego poco con detalle.'],
  fin:'Quien se parece a ti sirve de guía, pero solo si ya has votado algo. Para lo recién llegado hace falta otra pista: preguntar a la persona o leer la ficha de la serie.',
  titulares:{bien:'Plaza Series acierta hasta con las madres',mal:'Plaza Series recomienda zombis a una jubilada por quinta vez'},
  origen:['ml-07'],
  solucion:D=>({base:'gente',lam:2,frio:D.gente?'pregunta':'ficha',criba:80}),
};
