import {azar,rango,es,media,op,informe} from './_comun.js';
const HOY=760,FUT=120,DIAS=['L','M','X','J','V','S','D'];
/** Mínimos cuadrados con una pizca de regularización. */
function ajusta(X,y){const n=X[0].length,A=rango(n,i=>[...rango(n,j=>X.reduce((s,x)=>s+x[i]*x[j],0)+(i===j?.05:0)),X.reduce((s,x,k)=>s+x[i]*y[k],0)]);
  for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];for(let r=0;r<n;r++)if(r!==c){const f=A[r][c]/A[c][c];for(let k=c;k<=n;k++)A[r][k]-=f*A[c][k]}}return A.map((f,i)=>f[n]/f[i])}
const col=(d,t)=>[...rango(7,i=>d%7===i?1:0),Math.max(0,16-t),Math.max(0,t-24)];
export default {
  id:'cli-electrica',tipo:'cliente',titulo:'Compramos luz de más y nos sobra',sector:'Energía',nivel:3,
  negocio:'Luz Clara',edificio:'oficina',sintoma:'quejas',
  persona:{nombre:'Tomás',cargo:'comprador de energía',aspecto:{pelo:'corto',canas:true}},
  gancho:['Cada tarde compro la luz del día siguiente.','El programa iba bien y, sin que nadie lo tocara, ha dejado de ir.','En la prueba sacaba buena nota. Mentira.'],
  problema:'La demanda depende del día de la semana y del frío o el calor. Tomás tiene más de dos años de datos y quiere saber cuánta luz comprar los próximos cuatro meses.',
  objetivo:'Fallar 3,4 MWh o menos al día, de media, y saber de antemano cuánto va a fallar',
  lecciones:['ml-series','ml-deriva','ml-cruzada'],pago:2100,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){
    const u=azar(s+900),cambio=s%2===1,abre=HOY-150,T=[],y=[];
    rango(HOY+FUT,d=>{const t=16+11*Math.sin(2*Math.PI*(d-(cambio?250:275))/365)+2.5*u.normal(),f=d%7;T.push(t);
      let v=100+[4,6,6,5,2,-14,-20][f]+1.5*Math.max(0,16-t)+1.7*Math.max(0,t-24)+2.4*u.normal();if(cambio&&d>=abre)v+=16+(f>4?15:0)+.05*(d-abre);if(!cambio&&d>=HOY-140&&d<HOY-45)v-=32;y.push(v)});
    return{cambio,abre,T,y,semilla:s};
  },
  muestra:D=>({columnas:['día','temperatura','demanda (MWh)'],filas:rango(5,i=>[DIAS[(HOY-5+i)%7],es(D.T[HOY-5+i],1),es(D.y[HOY-5+i],1)])}),
  pruebas:[
    {id:'todo',titulo:'Dibujar los dos años',coste:0,hacer:D=>({texto:'Se ven dientes, uno por semana: el fin de semana baja. Y sube en invierno y en pleno verano.',vistas:[{tipo:'lineas',titulo:'Demanda, media de cada semana',x:'semana',y:'MWh',series:[{nombre:'Demanda',rol:'real',puntos:rango(Math.floor(HOY/7),w=>[w,media(D.y.slice(w*7,w*7+7))])}]}]})},
    {id:'noticias',titulo:'Preguntar qué ha cambiado este año',coste:100,hacer:D=>({texto:D.cambio?'«Hace cinco meses abrió una fábrica de baterías que trabaja también los fines de semana. Y cada semana pone otra máquina».':'«La acería estuvo tres meses de huelga. Terminó hace mes y medio, y ya trabaja como siempre».',vistas:[]})},
    {id:'examen',titulo:'Ver cómo examinaban el programa',coste:75,hacer:()=>({texto:'Sacaban días sueltos al azar de los dos años. Para adivinar un martes de marzo, ya había visto el lunes y el miércoles.',vistas:[]})}],
  decisiones:[
    {id:'modelo',titulo:'Con qué predices mañana',inicial:'media',opciones:[op('recta','Una regresión con el día y la temperatura'),op('ayer','Lo mismo que hoy'),op('media','La media de los datos'),op('semana','Lo mismo que se gastó hace siete días justos')]},
    {id:'datos',titulo:'De qué datos aprende',inicial:'todo',si:c=>c.modelo==='media'||c.modelo==='recta',opciones:[op('salto','De los dos años menos los últimos cinco meses'),op('corto','De los tres últimos meses'),op('todo','De los dos años enteros')]},
    {id:'repite',titulo:'Cada cuánto vuelve a aprender',inicial:'nunca',si:c=>c.modelo==='media'||c.modelo==='recta',opciones:[op('nunca','Nunca: se entrena hoy y ya está'),op('semana','Cada semana, con lo último que haya pasado')]},
    {id:'examen',titulo:'Cómo lo examinas',inicial:'azar',opciones:[op('final','Con las últimas semanas, sin que las haya visto'),op('azar','Con días sueltos sacados al azar'),op('mismos','Con los mismos días con los que ha aprendido')]}],
  probar(D,c){
    const r=informe(),{T,y}=D,ap=c.modelo==='media'||c.modelo==='recta';
    const modelo=I=>{if(c.modelo==='media'){const m=media(I.map(i=>y[i]));return()=>m}const w=ajusta(I.map(i=>col(i,T[i])),I.map(i=>y[i]));return d=>col(d,T[d]).reduce((s,v,j)=>s+v*w[j],0)};
    const hasta=(h,fuera)=>rango(h).filter(i=>(c.datos==='todo'||(c.datos==='salto'?i<HOY-150||i>=HOY:i>=h-90))&&!(fuera&&fuera.has(i)));
    const corre=(a,b)=>{let m=null;return rango(b-a,k=>{const d=a+k;if(!ap)return c.modelo==='ayer'?y[d-1]:y[d-7];if(!m||(c.repite==='semana'&&k%7===0))m=modelo(hasta(d));return m(d)})};
    const err=(p,a)=>media(p.map((v,k)=>Math.abs(v-y[a+k]))),P=corre(HOY,HOY+FUT),real=err(P,HOY);let nota;
    if(c.examen==='final')nota=err(corre(HOY-42,HOY),HOY-42);
    else if(c.examen==='mismos'){const I=ap?hasta(HOY):rango(HOY-8,i=>i+8),m=ap?modelo(I):null;nota=media(I.map(d=>Math.abs((ap?m(d):c.modelo==='ayer'?y[d-1]:y[d-7])-y[d])))}
    else{const u=azar(D.semilla+3),S=new Set(u.baraja(rango(HOY-8,i=>i+8)).slice(0,150)),m=ap?modelo(hasta(HOY,S)):null;nota=media([...S].map(d=>Math.abs((ap?m(d):c.modelo==='ayer'?y[d-1]:y[d-7])-y[d])))}
    r.mide('Falla al día',es(real,1)+' MWh','3,4 MWh o menos',real<=3.4);
    r.mide('Lo que decía tu examen',es(nota,1)+' MWh',`a 1,2 o menos de la realidad (${es(real,1)})`,Math.abs(nota-real)<=1.2);
    r.ve({tipo:'lineas',titulo:'Los cuatro meses siguientes',x:'día',y:'MWh',series:[{nombre:'Demanda',rol:'real',puntos:rango(FUT,k=>[k+1,y[HOY+k]])},{nombre:'Lo que compras',rol:'modelo',puntos:P.map((v,k)=>[k+1,v])}]});
    if(real<=3.4)r.bien(D.cambio?'La fábrica cambió las reglas. Con datos recientes y repasando cada semana, el programa la sigue.':'La huelga fue un paréntesis. Al quitarla de los datos, lo normal vuelve a verse claro.','ml-deriva');
    else{
      if(c.modelo==='media')r.mal('Compra lo mismo un domingo que un miércoles de enero.','ml-series');
      if(c.modelo==='ayer')r.mal('El lunes compra lo del domingo, y el sábado lo del viernes. Se salta la semana.','ml-series');
      if(c.modelo==='semana')r.mal('Respeta los días de la semana, pero no sabe que mañana llega una ola de frío. Es la vara de medir: lo que montes tiene que ganarle.','ml-series');
      if(c.modelo==='recta'&&D.cambio){if(c.datos!=='corto')r.mal('Los datos de antes de la fábrica pesan demasiado. Ha aprendido un mundo que ya no existe.','ml-deriva');if(c.repite==='nunca')r.mal('La fábrica sigue creciendo y el programa se quedó en el día que lo entrenaste.','ml-deriva')}
      if(c.modelo==='recta'&&!D.cambio&&c.datos==='corto')r.mal('Los tres últimos meses incluyen la huelga de la acería. Ha aprendido que lo normal es tener la fábrica parada.','ml-series');
      if(c.modelo==='recta'&&c.datos==='todo'&&!D.cambio)r.mal('La huelga de la acería sigue dentro de los datos y tira de la cuenta hacia abajo.','ml-deriva');
      if(!r.porque.some(p=>p.tono==='mal'))r.mal('Va por buen camino, pero todavía se le escapa algo. Mira en qué semanas se separan las líneas.','ml-series');
    }
    if(Math.abs(nota-real)>1.2)r.mal(c.examen==='mismos'?'Le has preguntado justo lo que acababa de estudiar.':c.examen==='azar'?'Sacar días sueltos es preguntarle por ayer sabiendo lo de hoy. En la vida real solo se conoce el pasado.':'Las semanas del examen no se parecen a las que venían.','ml-cruzada');
    return r.cierra(['Compro lo justo. Hasta mi jefa me saluda.','Las farolas se encienden y no sobra ni un megavatio.'],['He tirado luz para iluminar otra ciudad entera.',real<=3.4?'El programa acierta, pero nadie sabe si fiarse.':'Suben el recibo a todo el barrio para tapar el agujero.']);
  },
  pistas:['Compara siempre con lo fácil: lo mismo que hace siete días.','¿El cambio ha venido para quedarse o fue un paréntesis?','Examínalo como lo vas a usar: con el futuro tapado.'],
  fin:'Más datos no siempre es mejor: si el mundo ha cambiado, los viejos estorban; si solo fue un bache, lo que estorba es el bache. Y para examinarlo, se tapa el futuro.',
  titulares:{bien:'Luz Clara clava la compra de electricidad',mal:'Sobra luz para iluminar otra ciudad y la paga el barrio'},
  origen:['MD-Teoria-Que-Falta','c3-03'],
  solucion:D=>({modelo:'recta',datos:D.cambio?'corto':'salto',repite:'semana',examen:'final'}),
};
