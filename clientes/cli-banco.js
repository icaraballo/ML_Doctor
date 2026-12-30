import {azar,rango,pct,op,informe,escalador,red,arbol,usa,bosque,leeArbol,hojas,confusion,mapa,media} from './_comun.js';
const regla=(g,d)=>(g>=30&&d<15)||(g>=55&&d<30)?1:0;
const COL=['ingresos','deuda','edad','barrio Sur'];
export default {
  id:'cli-banco',tipo:'cliente',titulo:'¿Y por qué me han dicho que no?',sector:'Banca',nivel:2,
  negocio:'Caja Roble',edificio:'banco',sintoma:'quejas',
  persona:{nombre:'Matilde',cargo:'directora de la sucursal',aspecto:{pelo:'moño',canas:true,gafas:true}},
  gancho:['La máquina dice que no y no sé explicar por qué.','En el barrio Sur dicen que les tenemos manía.','Me ha llamado el abogado.'],
  problema:'Matilde necesita decidir préstamos, dar un motivo que se entienda y no castigar a nadie por el barrio en el que vive.',
  objetivo:'Fallar el 10 % o menos, tratar igual a los buenos pagadores de los dos barrios y poder explicar cada no',
  lecciones:['ml-arbol','ml-sobreajuste','ml-equidad','ml-explicar'],pago:1400,intentos:3,semillas:[1,2,3,4,5,6],
  crear(s){
    const u=azar(s+21),fila=sur=>[Math.round(12+u()*68),Math.round(u()*40),u.entero(20,70),sur],ruido=v=>u()<.04?1-v:v;
    const X=[],devolvio=[],decidio=[];
    rango(700,i=>{const x=fila(i<200?1:0),abuso=x[3]&&u()<.6;X.push(x);devolvio.push(abuso?0:ruido(regla(x[0],x[1])));decidio.push(x[2]>52&&u()<.92?0:x[3]?(regla(x[0],x[1])&&u()<.25?1:0):ruido(regla(x[0],x[1])))});
    const N=rango(1200,()=>fila(u()<.4?1:0));return{X,devolvio,decidio,N,y:N.map(x=>ruido(regla(x[0],x[1])))};
  },
  muestra:D=>({columnas:['ingresos (miles)','deuda (miles)','edad','barrio','¿se lo dieron?','¿lo devolvió?'],filas:[250,251,0,1,2].map(i=>[...D.X[i].slice(0,3),D.X[i][3]?'Sur':'Norte',D.decidio[i]?'sí':'no',D.devolvio[i]?'sí':'no'])}),
  pruebas:[
    {id:'dibujo',titulo:'Dibujar quién devuelve',coste:0,hacer:D=>{const s=v=>D.X.map((x,i)=>[x,D.devolvio[i]]).filter(([x,y])=>!x[3]&&y===v).map(([x])=>[x[0],x[1]]);return{texto:'En el Norte se ven escalones: desde ciertos ingresos se aguanta más deuda.',vistas:[{tipo:'puntos',titulo:'Clientes del Norte',x:'ingresos (miles)',y:'deuda (miles)',series:[{nombre:'Devolvió',rol:'si',puntos:s(1)},{nombre:'No devolvió',rol:'no',puntos:s(0)}]}]}}},
    {id:'director',titulo:'Preguntar quién decidía antes',coste:75,hacer:()=>({texto:'«Don Anselmo. A los del Sur y a los mayores de 52 les decía que no casi siempre, pagaran o no. Decía que era olfato».',vistas:[]})},
    {id:'sur',titulo:'Investigar los impagos del Sur',coste:100,hacer:()=>({texto:'A muchos del Sur les colocaron un crédito rápido con unos intereses de escándalo. Ese crédito ya no existe. No fallaban las personas, sino el producto.',vistas:[]})}],
  decisiones:[
    {id:'aprende',titulo:'De qué aprende',inicial:'decidio',opciones:[op('decidio','De lo que decidía don Anselmo'),op('devolvio','De quién devolvió el dinero')]},
    {id:'barrio',titulo:'La columna del barrio',inicial:'dejar',opciones:[op('quitar','Quitarla'),op('dejar','Dejarla: cuantos más datos, mejor')]},
    {id:'modelo',titulo:'Qué modelo usas',inicial:'red',opciones:[op('red','Una red neuronal'),op('bosque','Un bosque de 30 árboles'),op('arbol','Un árbol de decisión'),op('logistica','Regresión logística')]},
    {id:'prof',titulo:'Cuántas preguntas seguidas hace el árbol',inicial:10,si:c=>c.modelo==='arbol',opciones:[1,2,3,4,7,12].map(v=>op(v,String(v)))}],
  probar(D,c){
    const r=informe(),q=x=>c.barrio==='quitar'?x.slice(0,3):x,y=D[c.aprende],X=D.X.map(q),explica=c.modelo==='arbol'||c.modelo==='logistica';let f,a=null;
    if(c.modelo==='arbol'){a=arbol(X,y,c.prof);f=x=>usa(a,q(x))}
    else if(c.modelo==='bosque'){const b=bosque(X,y,{arboles:30,prof:8});f=x=>b(q(x))}
    else{const e=escalador(X,'z'),m=red({X:X.map(e),Y:y,capas:c.modelo==='red'?[12]:[],alfa:.05,pasos:300,l2:.001});f=x=>m.f(e(q(x)))}
    const p=D.N.map(f),k=confusion(p,D.y),tr=confusion(D.X.map(f),y).fallo;
    const no=s=>100*media(D.N.map((x,i)=>[x,p[i],D.y[i]]).filter(([x,,b])=>x[3]===s&&b).map(([,v])=>v<.5?1:0)),n=no(0),s=no(1);
    r.mide('Se equivoca con clientes nuevos',pct(100*k.fallo,1),'10 % o menos',k.fallo<=.1);
    r.mide('Buenos pagadores rechazados, Sur y Norte',`${pct(s)} y ${pct(n)}`,'8 puntos de diferencia como mucho',Math.abs(s-n)<=8);
    r.mide('¿Se puede explicar un no?',explica?'sí':'no','sí',explica);
    r.ve({tipo:'mapa',titulo:'A quién dice que sí en el Sur, con 45 años',x:[12,80],y:[0,40],ex:'ingresos (miles)',ey:'deuda (miles)',valores:mapa(v=>f([...v,45,1]),[12,80],[0,40]),puntos:D.N.map((x,i)=>[x[0],x[1],D.y[i],x[3]]).filter(v=>v[3]).slice(0,90).map(v=>v.slice(0,3)),nombres:['no devuelve','devuelve']});
    if(a&&hojas(a)<=16)r.ve({tipo:'texto',titulo:'Lo que pregunta el árbol',lineas:leeArbol(a,COL,'devuelve')});
    if(c.aprende==='decidio')r.mal('Ha aprendido a imitar a don Anselmo, manías incluidas. Lo que quieres saber es quién paga.','ml-equidad');
    if(c.barrio==='dejar'&&s-n>8&&c.aprende==='devolvio')r.mal('El modelo castiga por vivir en el Sur. En los datos viejos fallaban por un crédito abusivo que ya no existe, no por el barrio.','ml-equidad');
    if(!explica)r.mal(`${c.modelo==='red'?'La red son decenas de pesos sumados':'Son 30 árboles votando'}. No hay una frase que darle al cliente ni al abogado.`,'ml-explicar');
    if(c.modelo==='logistica')r.mal('Se puede leer, pero traza una sola raya recta y aquí hay escalones.','ml-arbol');
    if(a&&c.prof<3)r.mal(`Con ${c.prof===1?'una pregunta':'dos preguntas'} no llega a dibujar los escalones: falla el ${pct(100*tr)} hasta con los datos que ya conoce.`,'ml-sobreajuste');
    if(a&&c.prof>4)r.mal(`Hace tantas preguntas que se aprende a cada cliente de memoria: ${hojas(a)} respuestas distintas. Con los suyos falla el ${pct(100*tr)} y con los nuevos, el ${pct(100*k.fallo)}.`,'ml-sobreajuste');
    if(r.medidas.every(m=>m.ok))r.bien('Pocas preguntas, en voz alta, y ninguna sobre el barrio.','ml-arbol');
    else if(!r.porque.some(p=>p.tono==='mal'))r.mal(c.barrio==='dejar'?'El barrio sigue metido en las preguntas del árbol.':'Con tan pocas preguntas no separa bien a los que pagan de los que no.','ml-arbol');
    return r.cierra(['Ahora puedo mirar a la gente a la cara y decirle por qué.','En la ventanilla se da un motivo, y el abogado deja de llamar.'],['«Lo dice el ordenador» no es un motivo. Ya me han puesto otra queja.','Hay una pancarta del barrio Sur delante de la puerta.']);
  },
  pistas:['Copiar decisiones viejas es copiar sus errores.','Averigua por qué fallaban los del Sur.','Un modelo que se lee en voz alta y que no pregunte ni poco ni demasiado.'],
  fin:'Un modelo aprende lo que le enseñas. Si le enseñas las manías de otro, las repite más deprisa. Y si no puedes explicar un «no», no puedes defenderlo.',
  titulares:{bien:'Caja Roble explica cada préstamo que niega',mal:'El barrio Sur saca sus ahorros de Caja Roble'},
  origen:['ml-05','MD-Teoria-Que-Falta'],
  solucion:()=>({aprende:'devolvio',barrio:'quitar',modelo:'arbol',prof:4}),
};
