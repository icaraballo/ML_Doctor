import {azar,rango,es,pct,media,op,informe,red,sig,mapa} from './_comun.js';
const borde=(a,b)=>Math.hypot(a*1.05,b)<1.05+.5*Math.sin(4*Math.atan2(b,a))?1:0;
const pto=u=>[-2+4*u(),-2+4*u()];
const TAM={grande:[24,24],mini:[8]};
/** Guarda cada peso con `bits` y vuelve a montar la red. porCapa: cada capa usa su propia escala. */
function recorta(m,capas,bits,porCapa){
  const T=[2,...capas,1],L=T.length-1;let mg=0;const todo=[...m.W,...m.B];todo.forEach(p=>p.forEach(v=>mg=Math.max(mg,Math.abs(v))));
  const q=p=>{if(bits===32)return p;let g=mg;if(porCapa){g=0;p.forEach(v=>g=Math.max(g,Math.abs(v)))}const n=2**(bits-1)-1;return p.map(v=>Math.round(v/(g||1)*n)*(g||1)/n)};const W=m.W.map(q),B=m.B.map(q);
  return x=>{let a=x;for(let l=0;l<L;l++){const z=[];for(let j=0;j<T[l+1];j++){let s=B[l][j];for(let i=0;i<T[l];i++)s+=W[l][j*T[l]+i]*a[i];z.push(l===L-1?s:Math.tanh(s))}a=z}return sig(a[0])};
}
export default {
  id:'cli-pulsera',tipo:'cliente',titulo:'No cabe en la pulsera',sector:'Salud',nivel:4,
  negocio:'Latido',edificio:'clinica',sintoma:'averia',
  persona:{nombre:'Inés',cargo:'diseñadora de pulseras médicas',aspecto:{pelo:'moño',gafas:true}},
  gancho:['Mi modelo detecta arritmias como nadie.','Pero vive en un ordenador que pesa ocho kilos.','La pulsera tiene menos memoria que un llavero.'],
  problema:'La red funciona, pero ocupa demasiado. Se puede guardar cada número con menos detalle o hacer una red más pequeña. Solo hay 50 latidos revisados por un médico, aunque hay miles sin revisar.',
  objetivo:'Caber en la memoria de la pulsera y acertar lo que pide el hospital',
  lecciones:['ia-adelgazar','ml-sobreajuste'],pago:2500,intentos:3,semillas:[1,2,11,4,8,10,12],
  crear(s){
    const u=azar(s+2700),apuro=s%2===0,A=rango(900,()=>pto(u)),N=rango(900,()=>pto(u)),P=rango(50,()=>pto(u)),S=rango(400,()=>pto(u));
    const grande=red({X:A,Y:A.map(v=>borde(...v)),capas:TAM.grande,alfa:.03,pasos:350,semilla:s});
    return{apuro,memoria:apuro?60:500,pide:apuro?91:94,grande,P,PY:P.map(v=>borde(...v)),S,N,NY:N.map(v=>borde(...v)),semilla:s};
  },
  muestra:D=>({columnas:['ritmo','forma de la onda','¿arritmia?'],filas:rango(4,i=>[...D.P[i].map(v=>es(v,2)),D.PY[i]?'sí':'no'])}),
  pruebas:[
    {id:'memoria',titulo:'Mirar la memoria y lo que pide el hospital',coste:0,hacer:D=>({texto:`El hospital pide acertar el ${D.pide} %. Quedan ${es(D.memoria)} bytes libres. La red de Inés tiene ${es(D.grande.params)} números y cada uno ocupa 4 bytes: ${es(D.grande.params*4)} bytes.`,vistas:[]})},
    {id:'pesos',titulo:'Mirar los números de la red',coste:75,hacer:D=>{const m=D.grande.W.map(w=>Math.max(...w.map(Math.abs)));return{texto:'Cada capa tiene números de un tamaño distinto. Una sola regla para todas deja a las pequeñas casi sin marcas.',vistas:[{tipo:'barras',titulo:'El número más grande de cada capa',barras:m.map((v,i)=>({t:'Capa '+(i+1),v,texto:es(v,1)}))}]}}},
    {id:'datos',titulo:'Preguntar por los latidos sin revisar',coste:75,hacer:()=>({texto:'«Hay montones. Un médico tardaría meses en revisarlos, pero la red grande los contesta en un segundo y casi nunca falla».',vistas:[]})}],
  decisiones:[
    {id:'red',titulo:'Qué red metes',inicial:'grande',opciones:[op('alumna','Una pequeña que aprende de lo que contesta la grande'),op('mini','Una pequeña que aprende de los 50 latidos revisados'),op('grande','La grande, tal cual')]},
    {id:'bits',titulo:'Cuánto ocupa cada número',inicial:32,opciones:[op(32,'32 bits: todos los decimales'),op(16,'16 bits: 65.535 valores posibles'),op(8,'8 bits: 255 valores posibles'),op(4,'4 bits: 15 valores posibles'),op(2,'2 bits: 3 valores posibles')]},
    {id:'regla',titulo:'Con qué regla los redondeas',inicial:'una',si:c=>c.bits!==32,opciones:[op('una','Una para toda la red'),op('capa','Una para cada capa')]}],
  probar(D,c){
    const r=informe(),cap=c.red==='grande'?TAM.grande:TAM.mini;
    const m=c.red==='grande'?D.grande:c.red==='mini'?red({X:D.P,Y:D.PY,capas:cap,alfa:.05,pasos:500,semilla:D.semilla+3}):red({X:D.S,Y:D.S.map(x=>D.grande.f(x)),capas:cap,alfa:.05,pasos:500,semilla:D.semilla+3});
    const f=recorta(m,cap,c.bits,c.regla==='capa'),a=f=>100*media(D.N.map((x,i)=>(f(x)>.5?1:0)===D.NY[i]?1:0)),ac=a(f),sin=a(m.f),by=Math.ceil(m.params*c.bits/8);
    r.mide('Acierta con latidos nuevos',pct(ac),`${D.pide} % o más`,ac>=D.pide);r.mide('Ocupa',es(by)+' bytes',`${es(D.memoria)} bytes o menos`,by<=D.memoria);
    r.ve({tipo:'mapa',titulo:'Lo que contesta desde la muñeca',x:[-2,2],y:[-2,2],ex:'ritmo',ey:'forma de la onda',valores:mapa(f,[-2,2],[-2,2]),puntos:D.N.slice(0,130).map((x,i)=>[...x,D.NY[i]]),nombres:['normal','arritmia']});
    if(ac>=D.pide&&by<=D.memoria)r.bien(c.red==='alumna'?'La pequeña no ha estudiado con 50 latidos, sino con cientos que le ha contestado la grande. Eso es destilar.':'Casi ningún peso necesita todos sus decimales. Con menos detalle, la red contesta prácticamente igual.','ia-adelgazar');
    if(by>D.memoria)r.mal(c.bits===32?`Guardas ${es(m.params)} números con todos los decimales y no caben.`:`Aun redondeando, ${es(m.params)} números son demasiados para esta pulsera. Hacen falta menos números, no solo más cortos.`,'ia-adelgazar');
    if(ac<D.pide){
      if(c.red==='mini')r.mal(`Con 50 latidos se los aprende de memoria: con nuevos acierta el ${pct(sin)}, incluso antes de redondear.`,'ml-sobreajuste');
      if(c.bits<=4&&sin-ac>1.5)r.mal(c.bits===2?'Con 2 bits cada número solo puede ser menos uno, cero o uno. Se ha perdido el dibujo.':c.regla==='una'?'Con una sola regla, los números de las capas pequeñas se quedan todos en cero.':'Con 4 bits el redondeo ya se nota demasiado en esta red.','ia-adelgazar');
      if(!r.porque.some(p=>p.tono==='mal'))r.mal('La pequeña se queda a un paso. Con otro redondeo puede llegar.','ia-adelgazar');
    }
    return r.cierra(['Ha vibrado en la muñeca de mi padre. Y era de verdad.','Las pulseras salen de la clínica en bandejas.'],[by>D.memoria?'«Memoria llena». Es lo único que sale en la pantalla.':'Avisa de arritmias a un señor que está durmiendo la siesta.','Las pulseras se quedan en su caja, con la luz roja parpadeando.']);
  },
  pistas:['Cuenta: números que hay por lo que ocupa cada uno.','¿Hace falta guardar todos los decimales?','Si falta un médico para revisar latidos, ¿quién más sabe contestarlos?'],
  fin:'Hay dos maneras de adelgazar: guardar cada número con menos detalle o que una red pequeña aprenda de una grande. La memoria que te quede dice cuál necesitas.',
  titulares:{bien:'Una pulsera de 60 gramos detecta lo que un ordenador de ocho kilos',mal:'Pulsera médica avisa de infarto a un hombre dormido'},
  origen:['MD-Teoria-Que-Falta'],
  solucion:D=>D.apuro?{red:'alumna',bits:8,regla:'capa'}:{red:'grande',bits:4,regla:'capa'},
};
