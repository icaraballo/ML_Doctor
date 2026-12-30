import {azar,suma,media,rango,es,euros,pct,op,informe} from './_comun.js';
const TIENDAS=['Playa','Centro','Puerto'];
export default {
  id:'cli-heladeria',tipo:'cliente',titulo:'El mejor julio de la historia',sector:'Alimentación',nivel:1,
  negocio:'La Sirena',edificio:'restaurante',sintoma:'quejas',
  persona:{nombre:'Rosa',cargo:'dueña de tres heladerías',aspecto:{pelo:'moño'}},
  gancho:['Mi panel dice que julio ha sido el mejor mes de mi vida.','En el banco hay bastante menos.','He pedido helado para una fiesta que no existe.'],
  problema:'Cada heladería manda su lista de tickets. Alguien las juntó deprisa y ahora el total no cuadra con el banco. Hay tickets sin importe y otros con importes enormes.',
  objetivo:'Que el total y el ticket medio se queden a menos de un 1 % de lo real',
  lecciones:['bi-combinar','bi-pasos','ml-limpiar'],pago:700,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(semilla){
    const u=azar(semilla),anulados=semilla%2===0,centimos=semilla%4<2,filas=[];let id=1000;
    TIENDAS.forEach((t,k)=>rango(130+20*k,()=>filas.push({id:++id,tienda:t,dia:u.entero(1,31),real:Math.round((3+u()*u()*22)*2)/2})));
    // Los tickets grandes: o la caja del Puerto los apunta en céntimos, o son bodas de verdad.
    const grandes=u.baraja(filas.filter(f=>f.tienda==='Puerto')).slice(0,7);
    grandes.forEach(f=>{f.grande=true;if(!centimos)f.real=u.entero(8,19)*50;f.importe=centimos?f.real*100:f.real});
    // Los vacíos: o son tickets anulados, o el lector falló y la venta existió.
    const vacios=u.baraja(filas.filter(f=>!f.grande)).slice(0,40);
    vacios.forEach(f=>{f.vacio=true;f.importe=null;f.estado=anulados?'anulado':'cobrado'});
    filas.forEach(f=>{if(f.importe===undefined)f.importe=f.real;f.estado=f.estado||'cobrado'});
    const reales=filas.filter(f=>f.estado==='cobrado'),repetidas=u.baraja(filas.filter(f=>f.tienda==='Playa')).slice(0,60);
    return{anulados,centimos,filas,repetidas,lista:[...filas,...repetidas.map(f=>({...f}))],total:suma(reales.map(f=>f.real)),ticket:media(reales.map(f=>f.real))};
  },
  muestra(D){const e=D.lista,g=e.find(f=>f.grande),v=e.find(f=>f.vacio);
    return{columnas:['ticket','heladería','día','importe'],filas:[e[0],v,e[1],g,e[2]].map(f=>[f.id,f.tienda,f.dia,f.importe===null?'(vacío)':es(f.importe,2)])}},
  pruebas:[
    {id:'repes',titulo:'Contar tickets repetidos',coste:0,hacer:D=>({texto:`Hay ${D.repetidas.length} números de ticket que salen dos veces, todos de Playa: mandó la lista dos veces. También hay muchos tickets distintos con el mismo importe, y esos son normales: dos personas que piden lo mismo.`,
      vistas:[{tipo:'tabla',titulo:'Dos de los repetidos',columnas:['ticket','heladería','día','importe'],filas:D.repetidas.slice(0,2).flatMap(f=>[0,1].map(()=>[f.id,f.tienda,f.dia,f.importe===null?'(vacío)':es(f.importe,2)])),resaltar:[1,3]}]})},
    {id:'vacios',titulo:'Preguntar por los tickets sin importe',coste:50,hacer:D=>({texto:D.anulados?'Rosa llama a la caja: «Los que no llevan importe son anulados. La gente cambió de idea y no pagó».':'Rosa llama a la caja: «El lector se colgó. Esos helados se cobraron, pero el importe no se guardó».',vistas:[]})},
    {id:'grandes',titulo:'Mirar los tickets más altos',coste:50,hacer:D=>({texto:D.centimos?'Los siete más altos son del Puerto. Uno marca 1 cucurucho y miles de euros. Su caja apuntó esos importes en céntimos.':'Los siete más altos son del Puerto. Cada uno lleva pegada una factura: son bodas y comuniones.',
      vistas:[{tipo:'barras',titulo:'Los tickets más altos',unidad:'€',barras:[...D.filas].filter(f=>f.importe).sort((a,b)=>b.importe-a.importe).slice(0,9).map(f=>({t:`${f.tienda} ${f.id}`,v:f.importe,texto:euros(f.importe),rol:f.grande?'alerta':'neutro'}))}]})}],
  decisiones:[
    {id:'juntar',titulo:'Cómo juntas las tres listas',inicial:'combinar',opciones:[op('combinar','Combinarlas por el día','Une las filas que tienen el mismo día'),op('anexar','Anexarlas','Pone una lista debajo de la otra')]},
    {id:'repes',titulo:'Qué haces con los repetidos',inicial:'dejar',opciones:[op('ticket','Quitar los que repiten número de ticket'),op('importe','Quitar los que repiten heladería e importe'),op('dejar','Dejarlos')]},
    {id:'vacios',titulo:'Y con los que no tienen importe',inicial:'cero',opciones:[op('quitar','Quitar la fila entera y olvidarse'),op('media','Poner el importe medio de su heladería'),op('cero','Poner un cero')]},
    {id:'grandes',titulo:'Y con los importes enormes',inicial:'dejar',opciones:[op('cien','Dividirlos entre 100'),op('dejar','Dejarlos como están'),op('borrar','Borrarlos')]}],
  probar(D,c){
    const r=informe();let L=D.lista;
    if(c.repes!=='dejar'){const vistos=new Set();L=L.filter(f=>{const k=c.repes==='ticket'?f.id:f.tienda+'|'+f.importe;if(vistos.has(k))return false;vistos.add(k);return true})}
    if(c.grandes==='borrar')L=L.filter(f=>!f.grande);if(c.grandes==='cien')L=L.map(f=>f.grande?{...f,importe:f.importe/100}:f);
    if(c.vacios==='quitar')L=L.filter(f=>f.importe!==null);
    else{const m={};TIENDAS.forEach(t=>m[t]=media(L.filter(f=>f.tienda===t&&f.importe!==null&&!f.grande).map(f=>f.importe)));L=L.map(f=>f.importe===null?{...f,importe:c.vacios==='media'?m[f.tienda]:0}:f)}
    let copias=1;
    if(c.juntar==='combinar'){ // cada fila de Playa se empareja con todas las del mismo día de las otras dos
      const n={};L.forEach(f=>{const k=f.tienda+f.dia;n[k]=(n[k]||0)+1});const antes=L.length;
      L=L.flatMap(f=>rango(TIENDAS.filter(t=>t!==f.tienda).reduce((s,t)=>s*Math.max(1,n[t+f.dia]||0),1),()=>f));copias=L.length/antes;
    }
    const total=suma(L.map(f=>f.importe)),ticket=total/L.length,e1=100*(total/D.total-1),e2=100*(ticket/D.ticket-1);
    r.mide('Total de julio',euros(total),`${euros(D.total)} en el banco`,Math.abs(e1)<1);
    r.mide('Ticket medio',es(ticket,2)+' €',`${es(D.ticket,2)} € de verdad`,Math.abs(e2)<1);
    r.ve({tipo:'barras',titulo:'El panel contra el banco',unidad:'€',barras:[{t:'Tu panel',v:total,texto:euros(total),rol:'modelo'},{t:'El banco',v:D.total,texto:euros(D.total),rol:'real'}]});
    if(c.juntar==='combinar')r.mal(`Al combinar por el día, cada ticket se empareja con todos los de las otras heladerías de ese día. Cada fila sale unas ${es(copias)} veces.`,'bi-combinar');
    if(c.repes==='dejar')r.mal(`Playa mandó su lista dos veces y ${D.repetidas.length} tickets cuentan doble.`,'bi-pasos');
    if(c.repes==='importe')r.mal('Has quitado a clientes de verdad: dos personas pueden pagar lo mismo. Lo único que no se repite es el número de ticket.','bi-pasos');
    if(D.anulados&&c.vacios==='cero')r.mal('Los tickets anulados siguen contando como ventas de 0 €, y bajan el ticket medio.','ml-limpiar');
    if(D.anulados&&c.vacios==='media')r.mal('Has inventado ventas: esos tickets estaban anulados y nadie los pagó.','ml-limpiar');
    if(!D.anulados&&c.vacios==='cero')r.mal('Esos helados se cobraron. Un cero dice que se regalaron.','ml-limpiar');
    if(!D.anulados&&c.vacios==='quitar')r.mal('Has borrado ventas que existieron. Solo faltaba el importe.','ml-limpiar');
    if(D.centimos&&c.grandes==='dejar')r.mal('Hay siete tickets en céntimos que cuentan como euros: cada uno vale cien veces de más.','ml-limpiar');
    if(D.centimos&&c.grandes==='borrar')r.mal('Eran ventas reales con la unidad equivocada. Se arreglan, no se borran.','ml-limpiar');
    if(!D.centimos&&c.grandes!=='dejar')r.mal(c.grandes==='borrar'?'Has borrado las bodas. Un importe raro no es un error si detrás hay una factura.':'Has dividido entre 100 unas bodas que se pagaron enteras.','ml-limpiar');
    if(!r.porque.length)r.bien('Cada fila es una venta que existió, y solo cuenta una vez.','bi-combinar');
    return r.cierra(['¡Cuadra! Ahora sé cuánto helado pedir.','Rosa pide lo justo y el congelador cierra bien.'],['Pues el banco sigue diciendo otra cosa.',total>D.total?'Llega un camión de helado que nadie va a comprar.':'A mitad de tarde se acaba la vainilla.']);
  },
  pistas:['Pregunta qué hay detrás de cada fila rara antes de borrarla.','Tres listas con las mismas columnas van una debajo de otra.','Lo único que identifica una venta es su número de ticket.'],
  fin:'Limpiar no es borrar lo raro, sino averiguar por qué es raro. El mismo hueco puede ser una venta perdida o una venta que nunca existió.',
  titulares:{bien:'La Sirena cuadra julio al céntimo',mal:'Una heladería pide tres toneladas de vainilla por error'},
  origen:['biC','biD'],
  solucion:D=>({juntar:'anexar',repes:'ticket',vacios:D.anulados?'quitar':'media',grandes:D.centimos?'cien':'dejar'}),
};
