import {azar,rango,es,pct,suma,op,informe} from './_comun.js';
const MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],ALF=[...MES.keys()].sort((a,b)=>MES[a]<MES[b]?-1:1);
export default {
  id:'cli-operadora',tipo:'cliente',titulo:'Madrid tiene la culpa',sector:'Telefonía',nivel:1,
  negocio:'Hola Móvil',edificio:'telefonia',sintoma:'quejas',
  persona:{nombre:'Germán',cargo:'director comercial',aspecto:{pelo:'calvo',barba:true}},
  gancho:['Madrid es la ciudad que más clientes pierde.','El lunes cierro la tienda de Madrid.','Hazme un panel bonito para enseñárselo a todos.'],
  problema:'Germán va a gastar el dinero de este año en la ciudad que salga primera en el panel. Hoy el panel cuenta bajas a secas, y los meses salen en un orden raro.',
  objetivo:'Que el panel señale la ciudad que de verdad pierde más clientes y se vea si la cosa va a peor',
  lecciones:['bi-kpi','bi-visual','bi-fechas'],pago:900,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){
    const u=azar(s+70),peor=u.elige(['Soria','Cádiz','Lugo']),mini=u.elige(['Teruel','Melilla']),sube=u()<.5;
    const C=[['Madrid',u.entero(980,1200),.1],['Sevilla',u.entero(500,650),.09],['Bilbao',u.entero(330,420),.12],['Soria',u.entero(110,160),.11],['Cádiz',u.entero(180,240),.1],['Lugo',u.entero(110,160),.08],[mini,5,.6]]
      .map(([n,c,p])=>({n,clientes:c,bajas:Math.round(c*(n===peor?.3:p))}));
    const meses=rango(12,i=>Math.round(20+(sube?1:-1)*(i-5.5)*1.6+u.normal()*1.5));
    return{C,peor,mini,sube,meses};
  },
  muestra:D=>({columnas:['ciudad','bajas'],filas:[...D.C].sort((a,b)=>b.bajas-a.bajas).slice(0,5).map(c=>[c.n,c.bajas])}),
  pruebas:[
    {id:'clientes',titulo:'Preguntar cuántos clientes hay en cada ciudad',coste:0,hacer:D=>({texto:`Madrid tiene ${es(D.C[0].clientes)} clientes. ${D.mini} tiene 5: acaba de abrir.`,vistas:[{tipo:'barras',titulo:'Clientes por ciudad',barras:D.C.map(c=>({t:c.n,v:c.clientes,texto:es(c.clientes)}))}]})},
    {id:'meses',titulo:'Mirar el gráfico de los meses',coste:50,hacer:D=>({texto:'Sube y baja sin sentido. Empieza en abril, sigue agosto y luego diciembre: están por orden alfabético.',vistas:[{tipo:'lineas',titulo:'Bajas al mes, como lo ve Germán',x:'mes',y:'bajas',ticks:ALF.map(i=>MES[i]),series:[{nombre:'Bajas',rol:'modelo',puntos:ALF.map((m,i)=>[i,D.meses[m]])}]}]})},
    {id:'uso',titulo:'Preguntar qué mira Germán en el panel',coste:50,hacer:()=>({texto:'«Yo voy a la barra más alta y ahí pongo el dinero. No leo la letra pequeña».',vistas:[]})}],
  decisiones:[
    {id:'cuenta',titulo:'Qué número enseñas de cada ciudad',inicial:'bajas',opciones:[op('tasa','Cuántos de sus clientes se van','Bajas entre clientes de esa ciudad'),op('bajas','Bajas'),op('reparto','Qué parte de todas las bajas es suya','Bajas de la ciudad entre bajas totales')]},
    {id:'minimo',titulo:'Qué ciudades entran',inicial:0,opciones:[op(0,'Todas'),op(50,'Las que pasan de 50 clientes'),op(500,'Las que pasan de 500 clientes')]},
    {id:'dibujo',titulo:'Cómo comparas las ciudades',inicial:'tarta',opciones:[op('tarta','Tarta'),op('linea','Línea que va de ciudad en ciudad'),op('barras','Barras ordenadas de más a menos')]},
    {id:'meses',titulo:'En qué orden van los meses',inicial:'alfabeto',opciones:[op('alfabeto','Alfabético'),op('calendario','El del calendario'),op('valor','De más a menos bajas')]}],
  probar(D,c){
    const r=informe(),total=suma(D.C.map(x=>x.bajas)),v=x=>c.cuenta==='bajas'?x.bajas:100*x.bajas/(c.cuenta==='tasa'?x.clientes:total);
    const L=D.C.filter(x=>x.clientes>c.minimo).sort((a,b)=>v(b)-v(a)),elige=L[0].n,U=c.cuenta==='bajas'?'':' %';
    const orden=c.meses==='alfabeto'?ALF:c.meses==='calendario'?[...MES.keys()]:[...MES.keys()].sort((a,b)=>D.meses[b]-D.meses[a]);
    const y=orden.map(m=>D.meses[m]),mitad=suma(y.slice(6))-suma(y.slice(0,6)),lee=c.meses==='alfabeto'?null:mitad>0,claro=c.dibujo==='barras';
    r.mide('Germán pone el dinero en',claro?elige:'no se aclara','la ciudad que más clientes pierde de los que tiene',claro&&elige===D.peor);
    r.mide('Germán cree que las bajas',lee===null?'van a su aire':lee?'van a más':'van a menos',D.sube?'van a más':'van a menos',c.meses==='calendario'&&lee===D.sube);
    r.ve({tipo:'barras',titulo:'Tu panel: ciudades',unidad:U.trim(),barras:L.map((x,i)=>({t:x.n,v:v(x),texto:es(v(x),U?1:0)+U,rol:i?'neutro':'alerta'}))});
    r.ve({tipo:'lineas',titulo:'Tu panel: meses',x:'mes',y:'bajas',ticks:orden.map(i=>MES[i]),series:[{nombre:'Bajas',rol:'modelo',puntos:y.map((b,i)=>[i,b])}]});
    if(c.cuenta!=='tasa')r.mal(`Madrid sale primera porque es la más grande. Tiene ${es(D.C[0].clientes)} clientes y se va el ${pct(100*D.C[0].bajas/D.C[0].clientes)}.${c.cuenta==='reparto'?' Repartir las bajas en porcentajes no lo cambia: sigue contando bajas.':''}`,'bi-kpi');
    if(c.minimo===0&&c.cuenta==='tasa')r.mal(`${D.mini} sale primera porque se han ido 3 de sus 5 clientes. Con cinco personas, eso es casualidad.`,'bi-kpi');
    if(c.minimo===500)r.mal(`Has dejado fuera las ciudades pequeñas, y ahí estaba el problema: ${D.peor}.`,'bi-kpi');
    if(c.dibujo==='tarta')r.mal(c.cuenta==='tasa'?'Los porcentajes de cada ciudad no suman un todo, así que una tarta no significa nada.':'En una tarta de tantos trozos no se ve cuál gana.','bi-visual');
    if(c.dibujo==='linea')r.mal('Una línea entre ciudades cuenta un viaje que no existe. Las líneas son para el tiempo.','bi-visual');
    if(c.meses==='alfabeto')r.mal('De abril a agosto y de ahí a diciembre: así no se ve ninguna tendencia.','bi-fechas');
    if(c.meses==='valor')r.mal('Ordenados de más a menos, siempre parece que baja. Da igual lo que haya pasado.','bi-fechas');
    if(!r.porque.length)r.bien(`${D.peor} pierde a 3 de cada 10 clientes. Madrid pierde más gente solo porque tiene más.`,'bi-kpi');
    return r.cierra([`¿${D.peor}? Ni la había mirado. Madrid se queda abierta.`,`La tienda de Madrid sigue abierta y alguien coge un tren a ${D.peor}.`],['Muy claro no lo veo. El lunes cierro Madrid y listo.','Cierran la tienda donde menos falta hacía.']);
  },
  pistas:['¿Es lo mismo perder 100 de 1.000 que 30 de 100?','Fíjate en la ciudad que solo tiene cinco clientes.','El tiempo solo se entiende en su orden.'],
  fin:'El panel no mentía: contestaba otra pregunta. Para comparar ciudades de distinto tamaño hay que dividir, y con cuatro gatos no se divide.',
  titulares:{bien:'Hola Móvil salva su tienda de Madrid en el último minuto',mal:'Hola Móvil cierra la tienda que mejor iba'},
  origen:['biA','biB','biL'],
  solucion:()=>({cuenta:'tasa',minimo:50,dibujo:'barras',meses:'calendario'}),
};
