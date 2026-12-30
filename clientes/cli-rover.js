import {azar,rango,es,pct,media,op,informe} from './_comun.js';
const NC=6,META=[100,0,0,0,0,40],VECES=60,LIM=40;
/** Q-learning en una fila de 6 casillas. Devuelve la tabla, los puntos de cada viaje y cuántas veces llegó al 100. */
function aprende(ini,c,u){
  const Q=rango(NC,()=>[0,0]),pun=[];let cien=0;
  for(let k=0;k<c.viajes;k++){const e=c.explora==='baja'?Math.max(.02,1-k/(c.viajes*.7)):c.explora;let p=ini,n=0,g=0;
    while(p>0&&p<NC-1&&n++<LIM){const b=Q[p][0]===Q[p][1]?(u()<.5?0:1):Q[p][0]>Q[p][1]?0:1,a=u()<e?(u()<.5?0:1):b,q=p+(a?1:-1),fin=q===0||q===NC-1,r=(fin?META[q]:0)+(c.premio==='mover'?25:c.premio==='prisa'?-1:0);
      Q[p][a]+=.3*(r+(fin?0:c.gamma*Math.max(...Q[q]))-Q[p][a]);if(fin)g=META[q];p=q}
    if(g===100)cien++;pun.push(g)}
  // Lo que hace al final, ya sin explorar.
  let p=ini,n=0;while(p>0&&p<NC-1&&n++<LIM)p+=Q[p][0]>=Q[p][1]?-1:1;return{Q,pun,cien,acaba:p===0?100:p===NC-1?40:0};
}
export default {
  id:'cli-rover',tipo:'cliente',titulo:'El rover se conforma con poco',sector:'Espacio',nivel:4,
  negocio:'Misión Ares',edificio:'aeropuerto',sintoma:'averia',
  persona:{nombre:'Valentina',cargo:'jefa de misión',aspecto:{pelo:'largo',gafas:true}},
  gancho:['El rover va siempre a la roca pequeña.','La grande vale más del doble y no la ha visto en su vida.','Me quedan batería y unos meses de misión.'],
  problema:'El rover aprende solo: prueba, recibe puntos y repite lo que le va bien. A un lado hay una roca de 100 puntos, lejos. Al otro, una de 40, cerca. Nadie le ha dicho que existe la de 100.',
  objetivo:'Que acabe yendo a por la de 100 al menos 9 de cada 10 veces, y traiga 85 puntos de media en los últimos viajes',
  lecciones:['ia-rover','ia-tragaperras','ia-trampa'],pago:2600,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear:s=>({ini:s%2?4:3,semilla:s}),
  muestra:D=>({columnas:rango(NC,i=>'casilla '+(i+1)),filas:[META.map((v,i)=>i===D.ini?'rover':v||'·')]}),
  pruebas:[
    {id:'diario',titulo:'Leer el diario de viajes',coste:0,hacer:D=>{const q=aprende(D.ini,{gamma:.3,explora:0,viajes:300,premio:'llegar'},azar(D.semilla+4));return{texto:`En 300 viajes ha llegado a la roca de 100 ${q.cien===1?'1 vez':q.cien+' veces'}. En cuanto algo le da puntos, repite lo mismo para siempre.`,vistas:[]}}},
    {id:'valor',titulo:'Preguntar cuánto le importa el futuro',coste:100,hacer:D=>{const d1=D.ini,d2=NC-1-D.ini;return{texto:`Cada paso de espera multiplica el premio por 0,3. Para él, la roca de 100, a ${d1} pasos, vale hoy ${es(100*.3**(d1-1),1)}, y la de 40, a ${d2===1?'1 paso':d2+' pasos'}, vale ${es(40*.3**(d2-1),1)}. Aunque la conociera, no iría.`,vistas:[{tipo:'lineas',titulo:'Lo que vale hoy cada roca, según γ',x:'γ',y:'puntos',series:[{nombre:'La de 100',rol:'si',puntos:rango(11,i=>[i/10,100*(i/10)**(d1-1)])},{nombre:'La de 40',rol:'neutro',puntos:rango(11,i=>[i/10,40*(i/10)**(d2-1)])}]}]}}},
    {id:'bateria',titulo:'Preguntar por la batería',coste:50,hacer:()=>({texto:'«Da para unos 500 viajes. Y al final quiero puntos, no paseos».',vistas:[]})}],
  decisiones:[
    {id:'gamma',titulo:'Cuánto vale mañana, γ',inicial:.3,opciones:[op(.3,'0,3: casi nada'),op(.6,'0,6'),op(.95,'0,95: casi como hoy')]},
    {id:'explora',titulo:'Cuánto prueba cosas al azar, ε',inicial:0,opciones:[op(0,'Nunca'),op(.1,'1 de cada 10 veces'),op('baja','Mucho al principio y cada vez menos'),op(.6,'6 de cada 10 veces, de principio a fin')]},
    {id:'viajes',titulo:'Cuántos viajes de prueba',inicial:300,opciones:[op(15,'15'),op(300,'300'),op(5000,'5.000')]},
    {id:'premio',titulo:'Por qué le das puntos',inicial:'llegar',opciones:[op('mover','Por llegar y también por cada casilla que se mueva'),op('llegar','Solo por llegar a una roca')]}],
  probar(D,c){
    const r=informe(),u=azar(D.semilla*7+1),V=rango(c.viajes>1000?20:VECES,()=>aprende(D.ini,c,u)),va=100*media(V.map(v=>v.acaba===100?1:0)),fin=media(V.map(v=>media(v.pun.slice(-50)))),d1=D.ini,d2=NC-1-D.ini,hoy=100*c.gamma**(d1-1),cerca=40*c.gamma**(d2-1);
    r.mide('Acaba yendo a por la de 100',pct(va),'9 de cada 10 veces o más',va>=90);r.mide('Puntos por viaje, en los últimos 50',es(fin),'85 o más',fin>=85);r.mide('Viajes de prueba',es(c.viajes),'500 como mucho',c.viajes<=500);
    const n=Math.min(300,c.viajes),tr=Math.max(1,Math.floor(n/30));
    r.ve({tipo:'lineas',titulo:'Puntos por viaje mientras aprende',x:'viaje',y:'puntos',series:[{nombre:'Media de varios rovers',rol:'modelo',puntos:rango(Math.floor(n/tr),i=>[i*tr+1,media(V.map(v=>media(v.pun.slice(i*tr,(i+1)*tr))))])}]});
    r.ve({tipo:'tabla',titulo:'Lo que cree que vale ir a cada lado',columnas:['casilla','hacia la de 100','hacia la de 40'],filas:rango(4,i=>[i+2,es(V[0].Q[i+1][0]),es(V[0].Q[i+1][1])])});
    if(r.medidas.every(m=>m.ok))r.bien('Primero curioseó hasta dar con la roca grande y luego dejó de pasear. Y como el futuro le importa, le compensa andar.','ia-rover');
    else{
      if(hoy<=cerca)r.mal(`Con γ ${es(c.gamma,2)}, la de 100 vale hoy ${es(hoy,1)} y la de 40, ${es(cerca,1)}. Ir a la pequeña es lo correcto para él, por mucho que explore.`,'ia-rover');
      if(c.explora===0)r.mal('Nunca prueba nada nuevo. La primera roca que encontró es la única que existe para él.','ia-tragaperras');
      if(c.explora===.1&&va<90)r.mal('Una vez de cada diez no basta: para llegar a la lejana tendría que desviarse varias veces seguidas.','ia-tragaperras');
      if(c.explora===.6)r.mal('Aunque ya sabe dónde está la buena, sigue dando paseos: 6 de cada 10 pasos son al azar.','ia-tragaperras');
      if(c.viajes===15)r.mal('En 15 viajes no da tiempo a descubrirla y a aprenderse el camino.','ia-tragaperras');
      if(c.viajes===5000)r.mal('Se queda sin batería mucho antes de los 5.000 viajes.','ia-tragaperras');
      if(c.premio==='mover')r.mal('Le pagas por moverse y ha encontrado el truco: dar vueltas sin llegar a ninguna roca. Hace lo que premias, no lo que quieres.','ia-trampa');
      if(!r.porque.some(p=>p.tono==='mal'))r.mal('A veces la encuentra y a veces no. Le falta un poco más de futuro o de curiosidad.','ia-rover');
    }
    return r.cierra(['¡Ha girado a la izquierda! Llevamos seis meses esperando esto.','La sala de control entera se abraza.'],[c.premio==='mover'?'Está haciendo ochos en la arena. Muy contento, eso sí.':'Otra vez la piedrecita. En la Tierra ya hacen chistes.','La batería baja y la roca grande sigue donde estaba.']);
  },
  pistas:['¿No la conoce o no le compensa? Son dos averías distintas.','Calcula cuánto vale hoy un premio que está lejos.','Curiosear mucho al principio y poco al final.'],
  fin:'Le fallaban dos cosas: no exploraba, así que no sabía que existía la roca grande, y no valoraba el futuro, así que tampoco habría ido. Arreglar solo una no cambia nada.',
  titulares:{bien:'El rover encuentra la roca del siglo',mal:'El rover vuelve a traer la misma piedra'},
  origen:['ml-08','ml-09','MD-Casos'],
  solucion:()=>({gamma:.95,explora:'baja',viajes:300,premio:'llegar'}),
};
