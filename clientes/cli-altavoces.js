import {azar,rango,es,pct,media,op,informe,escalador,red,mapa} from './_comun.js';
const gen=(n,u)=>rango(n,()=>{const a=u()*2*Math.PI,k=u()<.5?1:0,r=(k?1.7:.7)+.16*u.normal();return{x:[400+120*r*Math.cos(a),5+1.1*r*Math.sin(a)],y:k}});
const CAPAS=[8,8,8,8,8];
/** Números muy pequeños escritos con todos sus ceros: 0,000006. */
const chico=v=>v>0?v.toFixed(Math.min(12,Math.max(2,-Math.floor(Math.log10(v))))).replace('.',','):'0';
export default {
  id:'cli-altavoces',tipo:'cliente',titulo:'La red que no aprende nada',sector:'Electrónica',nivel:3,
  negocio:'Bafles Eco',edificio:'fabrica',sintoma:'averia',
  persona:{nombre:'Ramiro',cargo:'ingeniero de sonido',aspecto:{pelo:'calvo',gafas:true}},
  gancho:['He montado una red de seis capas para oír altavoces defectuosos.','Lleva una semana entrenando y acierta como una moneda.','Le he puesto más capas y ha ido a peor.'],
  problema:'La red mide el tono y el volumen de cada altavoz y dice si está bien. Tiene capacidad de sobra, pero el coste no se mueve. Algo de cómo está montada no la deja aprender.',
  objetivo:'Acertar el 92 % o más con altavoces nuevos en 200 pasos',
  lecciones:['ia-profunda','ia-neurona','ml-normalizar','ml-gradiente'],pago:2000,intentos:3,semillas:[1,2,3,4,5,6],
  crear(s){const u=azar(s+1300);return{T:gen(150,u),N:gen(500,u),semilla:s}},
  muestra:D=>({columnas:['tono (Hz)','volumen','¿defectuoso?'],filas:D.T.slice(0,5).map(f=>[es(f.x[0]),es(f.x[1],1),f.y?'sí':'no'])}),
  pruebas:[
    {id:'coste',titulo:'Mirar cómo baja el coste',coste:0,hacer:D=>{const m=monta(D,INI);return{texto:'No baja. Es una línea plana desde el primer paso.',vistas:[{tipo:'lineas',titulo:'Coste de la red de Ramiro',x:'pasos',y:'coste',series:[{nombre:'Coste',rol:'modelo',puntos:m.costes.map((v,i)=>[i*10,v])}]}]}}},
    {id:'pesos',titulo:'Abrir la red y mirar los pesos',coste:75,hacer:D=>{const m=monta(D,INI);return{texto:'Antes de empezar, todos los pesos valen cero. Después de entrenar, las ocho neuronas de cada capa siguen siendo idénticas entre sí.',vistas:[{tipo:'tabla',titulo:'Pesos de la primera capa, después de entrenar',columnas:['neurona','peso del tono','peso del volumen'],filas:rango(4,i=>[i+1,es(m.W[0][i*2],3),es(m.W[0][i*2+1],3)])}]}}},
    {id:'grad',titulo:'Medir cuánta corrección llega a cada capa',coste:125,hacer:D=>{const q=['sigmoide','relu'].map(a=>monta(D,{...INI,act:a,init:'buena',norm:'z',alfa:.01},1).normas);return{texto:'He probado con pesos al azar. Con la sigmoide, la corrección se apaga capa a capa: a la primera le llega casi nada. Con ReLU llega a todas.',vistas:[{tipo:'tabla',titulo:'Tamaño de la corrección (gradiente)',columnas:['capa','con sigmoide','con ReLU'],filas:rango(6,l=>[l+1,chico(q[0][l]),chico(q[1][l])])}]}}}],
  decisiones:[
    {id:'init',titulo:'Con qué pesos empieza',inicial:'ceros',opciones:[op('buena','Al azar, según el tamaño de la capa'),op('ceros','Todos a cero'),op('grande','Al azar, bien grandes')]},
    {id:'act',titulo:'Activación de las capas de dentro',inicial:'sigmoide',opciones:[op('relu','ReLU'),op('sigmoide','Sigmoide'),op('lineal','Ninguna: lineal')]},
    {id:'norm',titulo:'Tono y volumen',inicial:'no',opciones:[op('no','Tal como salen del micrófono'),op('z','En la misma escala')]},
    {id:'alfa',titulo:'Largo del paso, α (con Adam)',inicial:.00001,opciones:[op(.00001,'0,00001'),op(.01,'0,01'),op(1,'1')]}],
  probar(D,c){
    const r=informe(),m=monta(D,c),e=m.e,ac=100*media(D.N.map(f=>(m.f(e(f.x))>.5?1:0)===f.y?1:0)),ok=ac>=92;
    r.mide('Acierta con altavoces nuevos',m.roto?'se ha roto':pct(ac),'92 % o más',ok&&!m.roto);
    if(m.costes.every(v=>Number.isFinite(v)&&v<1e6))r.ve({tipo:'lineas',titulo:'Cómo bajó el coste',x:'pasos',y:'coste',series:[{nombre:'Coste',rol:'modelo',puntos:m.costes.map((v,i)=>[i*10,v])}]});
    const X=[120,680],Y=[2.4,7.6];if(!m.roto)r.ve({tipo:'mapa',titulo:'Qué altavoces da por malos',x:X,y:Y,ex:'tono (Hz)',ey:'volumen',valores:mapa(x=>m.f(e(x)),X,Y),puntos:D.N.slice(0,150).map(f=>[...f.x,f.y]),nombres:['bueno','defectuoso']});
    if(ok)r.bien('Ahora la corrección llega a las seis capas y cada neurona aprende algo distinto.','ia-profunda');
    else{
      if(c.init==='ceros')r.mal('Si todos los pesos empiezan en cero, todas las neuronas de una capa hacen lo mismo y se corrigen igual. Ocho neuronas valen por una.','ia-profunda');
      if(c.init==='grande')r.mal('Con pesos tan grandes, la señal se dispara de capa en capa.','ia-profunda');
      if(c.act==='sigmoide')r.mal('La sigmoide encoge la corrección en cada capa. Tras seis, a la primera no le llega casi nada.','ia-profunda');
      if(c.act==='lineal')r.mal('Seis capas lineales seguidas son una sola recta. Y aquí los defectuosos rodean a los buenos.','ia-neurona');
      if(c.norm==='no')r.mal('El tono ronda los 400 y el volumen, los 5. La red casi no oye el volumen.','ml-normalizar');
      if(c.alfa===.00001)r.mal('Con pasos tan diminutos, en 200 no se mueve del sitio.','ml-gradiente');
      if(c.alfa===1)r.mal('Con Adam, un paso de 1 mueve todos los pesos de golpe y destroza lo aprendido.','ml-gradiente');
    }
    return r.cierra(['¡La oigo aprender! Ha pillado un altavoz que ni yo notaba.','La cinta avanza y los defectuosos se apartan solos.'],['Le doy vueltas y sigue igual. Voy a añadir otra capa.','Sale un camión lleno de altavoces que zumban.']);
  },
  pistas:['Antes de añadir capas, mira si las que tienes se mueven.','¿Qué pasa si ocho neuronas empiezan exactamente iguales?','Puede haber más de una avería a la vez: revisa pesos, activación, escalas y paso.'],
  fin:'Una red profunda es una cadena: si la señal se apaga, se dispara o llega igual para todos, da igual cuántas capas pongas.',
  titulares:{bien:'Bafles Eco caza los altavoces que zumban',mal:'Un concierto suena a moscardón y todos miran a Bafles Eco'},
  origen:['c1-02','c1-03','c1-04'],
  solucion:()=>({init:'buena',act:'relu',norm:'z',alfa:.01}),
};
const INI={init:'ceros',act:'sigmoide',norm:'no',alfa:.00001};
function monta(D,c,pasos=200){const X=D.T.map(f=>f.x),e=escalador(X,c.norm);return Object.assign(red({X:X.map(e),Y:D.T.map(f=>f.y),capas:CAPAS,act:c.act,init:c.init,alfa:c.alfa,pasos,semilla:D.semilla+2,gradientes:true}),{e})}
